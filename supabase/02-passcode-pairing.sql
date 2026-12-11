-- Sharing a Brain Cell: pair code + PIN sign-in (no email needed)
--
-- Run this AFTER schema.sql. Paste it into Supabase > SQL Editor > New query
-- and click Run. It's safe to run more than once.
--
-- How it works:
-- - Each phone gets an "anonymous" Supabase account. No email, no password.
-- - When you start or join a pair, you pick a name and a PIN.
-- - On a new phone (or after clearing Safari), you sign back in with the
--   pair code, your name, and your PIN. Your old answers come with you.

create extension if not exists pgcrypto with schema extensions;

-- PINs live in their own table with no read rules at all, so nobody can
-- read them from the app, not even your partner. Only the functions below
-- can touch this table.
create table if not exists public.member_secrets (
  user_id       uuid primary key references public.members (user_id) on delete cascade on update cascade,
  pin_hash      text not null,
  failed_tries  int not null default 0,
  locked_until  timestamptz
);
alter table public.member_secrets enable row level security;
revoke all on public.member_secrets from anon, authenticated;

-- The old email-era versions take 2 inputs. Replace them with PIN versions.
drop function if exists public.create_couple(text, text);
drop function if exists public.join_couple(text, text);

create or replace function public.check_pin_format(p_pin text)
returns void
language plpgsql immutable
as $$
begin
  if p_pin is null or p_pin !~ '^[0-9]{4,8}$' then
    raise exception 'Your PIN needs 4 to 8 numbers.';
  end if;
end;
$$;

-- Start a new pair. Returns the 6-character code to share.
create or replace function public.create_couple(p_nickname text, p_timezone text, p_pin text)
returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_code text;
  v_couple uuid;
  v_letters text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_tz text := coalesce(nullif(p_timezone, ''), 'UTC');
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  perform check_pin_format(p_pin);
  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'You are already in a pair.';
  end if;
  if not exists (select 1 from pg_timezone_names where name = v_tz) then
    v_tz := 'UTC';
  end if;

  loop
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr(v_letters, 1 + floor(random() * length(v_letters))::int, 1);
    end loop;
    exit when not exists (select 1 from couples where code = v_code);
  end loop;

  insert into couples (code, timezone, start_date)
  values (v_code, v_tz, (now() at time zone v_tz)::date)
  returning id into v_couple;

  insert into members (user_id, couple_id, nickname) values (auth.uid(), v_couple, trim(p_nickname));
  insert into member_secrets (user_id, pin_hash) values (auth.uid(), crypt(p_pin, gen_salt('bf')));

  return v_code;
end;
$$;

-- Join your partner's pair with their code.
create or replace function public.join_couple(p_code text, p_nickname text, p_pin text)
returns void
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_couple uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  perform check_pin_format(p_pin);
  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'You are already in a pair.';
  end if;

  select id into v_couple from couples where code = upper(trim(p_code)) for update;
  if v_couple is null then raise exception 'No pair with that code.'; end if;
  if (select count(*) from members where couple_id = v_couple) >= 2 then
    raise exception 'That pair already has two people.';
  end if;
  if exists (select 1 from members where couple_id = v_couple
             and lower(nickname) = lower(trim(p_nickname))) then
    raise exception 'Your partner already uses that name. Pick a different one.';
  end if;

  insert into members (user_id, couple_id, nickname) values (auth.uid(), v_couple, trim(p_nickname));
  insert into member_secrets (user_id, pin_hash) values (auth.uid(), crypt(p_pin, gen_salt('bf')));
end;
$$;

-- Sign back in on a new phone. Moves your name, and all your answers,
-- over to this phone's account.
-- After 5 wrong PINs, that name is locked for 15 minutes.
--
-- Returns 'ok' or 'wrong_pin'. (A wrong PIN returns instead of raising an
-- error, because an error would undo the wrong-try counter.)
create or replace function public.sign_back_in(p_code text, p_nickname text, p_pin text)
returns text
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_member members;
  v_secret member_secrets;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;

  select m.* into v_member
  from members m join couples c on c.id = m.couple_id
  where c.code = upper(trim(p_code)) and lower(m.nickname) = lower(trim(p_nickname));
  if v_member.user_id is null then
    raise exception 'No one with that name in that pair.';
  end if;
  if v_member.user_id = auth.uid() then return 'ok'; end if;

  select * into v_secret from member_secrets where user_id = v_member.user_id for update;
  if v_secret.user_id is null then
    raise exception 'This name has no PIN set, so it can''t sign back in.';
  end if;
  if v_secret.locked_until is not null and v_secret.locked_until > now() then
    raise exception 'Too many wrong PINs. Try again in 15 minutes.';
  end if;

  if v_secret.pin_hash <> crypt(coalesce(p_pin, ''), v_secret.pin_hash) then
    update member_secrets
      set failed_tries = failed_tries + 1,
          locked_until = case when failed_tries + 1 >= 5 then now() + interval '15 minutes' end
      where user_id = v_member.user_id;
    return 'wrong_pin';
  end if;

  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'This phone is already in a pair. Sign out first.';
  end if;

  -- Move everything from the old account to this one.
  update answers set user_id = auth.uid() where user_id = v_member.user_id;
  update members set user_id = auth.uid() where user_id = v_member.user_id;  -- PIN row follows (on update cascade)
  update member_secrets set failed_tries = 0, locked_until = null where user_id = auth.uid();
  return 'ok';
end;
$$;

revoke execute on function public.create_couple(text, text, text) from public, anon;
revoke execute on function public.join_couple(text, text, text) from public, anon;
revoke execute on function public.sign_back_in(text, text, text) from public, anon;
grant execute on function public.create_couple(text, text, text) to authenticated;
grant execute on function public.join_couple(text, text, text) to authenticated;
grant execute on function public.sign_back_in(text, text, text) to authenticated;
