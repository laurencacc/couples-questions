-- Sharing a Brain Cell: database setup
-- Paste this whole file into Supabase > SQL Editor > New query, then click Run.
-- It's safe to run on a brand-new project. It creates the tables and
-- the rules that decide who can see what.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- A pair of two people.
create table public.couples (
  id          uuid primary key default gen_random_uuid(),
  code        text unique not null,
  timezone    text not null default 'UTC',
  start_date  date not null,
  created_at  timestamptz not null default now()
);

-- Who is in which pair. One pair per person.
create table public.members (
  user_id    uuid primary key references auth.users on delete cascade,
  couple_id  uuid not null references public.couples on delete cascade,
  nickname   text not null check (char_length(nickname) between 1 and 30),
  joined_at  timestamptz not null default now()
);

-- One row per person per day: their own answer and their guess
-- about their partner.
create table public.answers (
  id           uuid primary key default gen_random_uuid(),
  couple_id    uuid not null references public.couples on delete cascade,
  user_id      uuid not null references auth.users on delete cascade,
  day          date not null,
  question_id  text not null,
  self_answer  text not null check (char_length(self_answer) between 1 and 300),
  guess        text not null check (char_length(guess) between 1 and 300),
  ai_score     int check (ai_score between 0 and 100),   -- how close this person's GUESS was
  ai_reason    text,
  verdict      text check (verdict in ('match', 'close', 'miss')),  -- set by the partner
  created_at   timestamptz not null default now(),
  unique (couple_id, user_id, day)
);

create index answers_couple_day on public.answers (couple_id, day);

-- ---------------------------------------------------------------------------
-- Helper: which pair am I in?
-- ---------------------------------------------------------------------------

create or replace function public.my_couple_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select couple_id from public.members where user_id = auth.uid()
$$;

-- ---------------------------------------------------------------------------
-- Row level security: the rules for who can see and change what
-- ---------------------------------------------------------------------------

alter table public.couples enable row level security;
alter table public.members enable row level security;
alter table public.answers enable row level security;

-- You can see your own pair and its two members.
create policy "see my couple" on public.couples
  for select using (id = public.my_couple_id());

create policy "see my couple's members" on public.members
  for select using (couple_id = public.my_couple_id());

-- Did I answer on this day? (A function, so the rule below doesn't
-- trip over itself by checking the same table it protects.)
create or replace function public.i_answered(p_couple uuid, p_day date)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from answers
    where couple_id = p_couple and day = p_day and user_id = auth.uid()
  )
$$;

-- You can always see your own answers.
-- You can see your partner's answer for a day ONLY after you've answered
-- that day too. This is what stops peeking.
create policy "see answers fairly" on public.answers
  for select using (
    user_id = auth.uid()
    or (
      couple_id = public.my_couple_id()
      and public.i_answered(couple_id, day)
    )
  );

-- You can add your own answer, for your own pair, once per day.
-- No editing after you lock it in.
create policy "add my answer" on public.answers
  for insert with check (
    user_id = auth.uid()
    and couple_id = public.my_couple_id()
    and ai_score is null
    and verdict is null
  );

-- Pairs and members are only created through the functions below.

-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------

-- Start a new pair. Returns the 6-character code to share.
create or replace function public.create_couple(p_nickname text, p_timezone text)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_code text;
  v_couple uuid;
  v_letters text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_tz text := coalesce(nullif(p_timezone, ''), 'UTC');
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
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

  insert into members (user_id, couple_id, nickname)
  values (auth.uid(), v_couple, trim(p_nickname));

  return v_code;
end;
$$;

-- Join your partner's pair with their code.
create or replace function public.join_couple(p_code text, p_nickname text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_couple uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if exists (select 1 from members where user_id = auth.uid()) then
    raise exception 'You are already in a pair.';
  end if;

  select id into v_couple from couples where code = upper(trim(p_code)) for update;
  if v_couple is null then raise exception 'No pair with that code.'; end if;
  if (select count(*) from members where couple_id = v_couple) >= 2 then
    raise exception 'That pair already has two people.';
  end if;

  insert into members (user_id, couple_id, nickname)
  values (auth.uid(), v_couple, trim(p_nickname));
end;
$$;

-- Has my partner answered today? Yes or no only. Never their actual answer.
create or replace function public.partner_has_answered(p_day date)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from answers
    where couple_id = public.my_couple_id()
      and day = p_day
      and user_id <> auth.uid()
  )
$$;

-- Judge your partner's guess about you: 'match', 'close' or 'miss'.
create or replace function public.set_verdict(p_answer_id uuid, p_verdict text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_row answers;
begin
  if p_verdict not in ('match', 'close', 'miss') then
    raise exception 'Unknown verdict.';
  end if;

  select * into v_row from answers where id = p_answer_id;
  if v_row.id is null or v_row.couple_id is distinct from public.my_couple_id() then
    raise exception 'Answer not found.';
  end if;
  if v_row.user_id = auth.uid() then
    raise exception 'You can only judge your partner''s guess.';
  end if;
  if not exists (
    select 1 from answers
    where couple_id = v_row.couple_id and day = v_row.day and user_id = auth.uid()
  ) then
    raise exception 'Answer the question yourself first.';
  end if;

  update answers set verdict = p_verdict where id = p_answer_id;
end;
$$;

-- Only signed-in users can call these.
revoke execute on function public.create_couple(text, text) from public, anon;
revoke execute on function public.join_couple(text, text) from public, anon;
revoke execute on function public.partner_has_answered(date) from public, anon;
revoke execute on function public.set_verdict(uuid, text) from public, anon;
revoke execute on function public.my_couple_id() from public, anon;
revoke execute on function public.i_answered(uuid, date) from public, anon;
grant execute on function public.i_answered(uuid, date) to authenticated;
grant execute on function public.create_couple(text, text) to authenticated;
grant execute on function public.join_couple(text, text) to authenticated;
grant execute on function public.partner_has_answered(date) to authenticated;
grant execute on function public.set_verdict(uuid, text) to authenticated;
grant execute on function public.my_couple_id() to authenticated;

-- Let the app reach these tables. (Some projects don't allow this by default.)
-- The row level security rules above still decide which rows each person sees.
grant usage on schema public to authenticated;
grant select on public.couples, public.members, public.answers to authenticated;
grant insert on public.answers to authenticated;
grant usage on schema public to service_role;
grant all on public.couples, public.members, public.answers to service_role;
