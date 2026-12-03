-- Follow-up to the initial schema.
--
-- 1. Table privileges: this project grants no DML to API roles by default.
--    Grant `authenticated` exactly the operations its RLS policies allow;
--    `anon` gets nothing. RLS still decides which rows are visible.
-- 2. Move SECURITY DEFINER helpers out of the API-exposed `public` schema
--    (Supabase security advisor). Policies and the trigger reference the
--    functions by OID, so they keep working after the move.

revoke all on all tables in schema public from anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.groups to authenticated;
grant select, insert on public.group_members to authenticated;
grant select, insert, delete on public.expenses to authenticated;
grant select, insert on public.expense_shares to authenticated;
grant select, insert on public.settlements to authenticated;
grant select, insert on public.group_invites to authenticated;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter function public.is_group_member(uuid) set schema private;
alter function public.add_group_owner() set schema private;

revoke execute on function private.is_group_member(uuid) from public, anon;
grant execute on function private.is_group_member(uuid) to authenticated;
revoke execute on function private.add_group_owner() from public, anon, authenticated;
