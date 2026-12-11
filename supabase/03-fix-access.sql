-- Sharing a Brain Cell: let the app read its tables
--
-- Run this if the app shows a "permission denied" or "table" error, or says
-- "You're already in a pair" but never shows your pair code.
-- Safe to run more than once.
--
-- Some Supabase projects don't let the app reach new tables until you allow
-- it. This allows it. The row level security rules in schema.sql still decide
-- WHICH rows each person sees, so nobody can see another pair's data.

grant usage on schema public to authenticated;
grant select on public.couples, public.members, public.answers to authenticated;
grant insert on public.answers to authenticated;

-- The PIN table stays locked. No access at all from the app.
revoke all on public.member_secrets from anon, authenticated;

-- The AI check function saves scores using Supabase's server role.
-- Some projects don't give it table access by default either.
grant usage on schema public to service_role;
grant all on public.couples, public.members, public.answers, public.member_secrets to service_role;

-- Tell Supabase's API to pick up the new tables right away.
notify pgrst, 'reload schema';
