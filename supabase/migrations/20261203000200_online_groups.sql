-- Online groups: join by QR code, itemised bills where each person claims
-- their own items, and a per-user log used to rate-limit receipt scanning.
--
-- Joining uses Supabase anonymous sign-in: the person types their name and the
-- app gets a guest session (role `authenticated`, `is_anonymous` claim).

-- ------------------------------------------------------- itemised expenses
alter table public.expenses drop constraint expenses_split_method_check;
alter table public.expenses
  add constraint expenses_split_method_check check (split_method in ('equal', 'exact', 'shares', 'itemized'));

-- Items, add-ons and charges. Who had which item lives in receipt_claims.
alter table public.expenses add column receipt jsonb;
alter table public.expenses
  add constraint expenses_receipt_matches_method check (
    (split_method = 'itemized') = (receipt is not null)
    and (receipt is null or (jsonb_typeof(receipt -> 'items') = 'array' and pg_column_size(receipt) < 200000))
  );

create table public.receipt_claims (
  group_id uuid not null,
  expense_id uuid not null,
  item_id text not null check (char_length(item_id) between 1 and 64),
  member_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (expense_id, item_id, member_id),
  foreign key (group_id, expense_id) references public.expenses (group_id, id) on delete cascade,
  foreign key (group_id, member_id) references public.group_members (group_id, id) on delete cascade
);
create index receipt_claims_group_idx on public.receipt_claims (group_id);

-- ------------------------------------------------------------ helper: me
-- The caller's member id in a group (null if not a member).
create or replace function private.my_member_id(target_group uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.group_members m
  where m.group_id = target_group and m.user_id = auth.uid()
  limit 1;
$$;
revoke execute on function private.my_member_id(uuid) from public, anon;
grant execute on function private.my_member_id(uuid) to authenticated;

-- ---------------------------------------------------------------- policies
alter table public.receipt_claims enable row level security;

create policy "claims: members read" on public.receipt_claims
  for select to authenticated using (private.is_group_member(group_id));

-- You can claim items for yourself; whoever added the bill can assign anyone.
create policy "claims: claim own or bill author" on public.receipt_claims
  for insert to authenticated with check (
    private.is_group_member(group_id)
    and (
      member_id = private.my_member_id(group_id)
      or exists (select 1 from public.expenses e where e.id = expense_id and e.created_by = (select auth.uid()))
    )
  );
create policy "claims: unclaim own or bill author" on public.receipt_claims
  for delete to authenticated using (
    private.is_group_member(group_id)
    and (
      member_id = private.my_member_id(group_id)
      or exists (select 1 from public.expenses e where e.id = expense_id and e.created_by = (select auth.uid()))
    )
  );

-- The group's organiser can remove any bill, not only their own.
create policy "expenses: group owner deletes" on public.expenses
  for delete to authenticated using (
    exists (select 1 from public.groups g where g.id = group_id and g.created_by = (select auth.uid()))
  );

grant select, insert, delete on public.receipt_claims to authenticated;

-- ---------------------------------------------------------- create_group
-- Creates a group, its owner (named p_owner_name), placeholder members and an
-- invite code in one transaction. Runs with the caller's rights (RLS applies).
-- Returns {group_id, owner_member_id, member_ids[] (same order as p_member_names), invite_code}.
create or replace function public.create_group(
  p_name text,
  p_emoji text,
  p_currency text,
  p_owner_name text,
  p_member_names text[] default '{}'
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_group uuid;
  v_owner uuid;
  v_ids uuid[] := '{}';
  v_id uuid;
  v_name text;
  v_code text;
begin
  if v_uid is null then raise exception 'Not signed in' using errcode = '28000'; end if;
  if coalesce(array_length(p_member_names, 1), 0) > 50 then raise exception 'Too many members'; end if;

  insert into public.profiles (id, display_name) values (v_uid, btrim(p_owner_name))
  on conflict (id) do update set display_name = excluded.display_name;

  insert into public.groups (name, emoji, currency) values (btrim(p_name), p_emoji, p_currency)
  returning id into v_group;

  -- groups_add_owner trigger inserted the owner row using the profile name.
  select m.id into v_owner from public.group_members m where m.group_id = v_group and m.user_id = v_uid;

  foreach v_name in array coalesce(p_member_names, '{}') loop
    insert into public.group_members (group_id, display_name) values (v_group, btrim(v_name))
    returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;

  loop
    v_code := private.new_invite_code();
    begin
      insert into public.group_invites (code, group_id, expires_at)
      values (v_code, v_group, now() + interval '90 days');
      exit;
    exception when unique_violation then
      -- try another code
    end;
  end loop;

  return jsonb_build_object('group_id', v_group, 'owner_member_id', v_owner, 'member_ids', to_jsonb(v_ids), 'invite_code', v_code);
end;
$$;

-- Random "XXXX-XXXX" code from an alphabet without 0/O/1/I.
create or replace function private.new_invite_code()
returns text
language sql
volatile
set search_path = ''
as $$
  select string_agg(
           substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 32), 1)
           || case when i = 3 then '-' else '' end, '' order by i)
  from (select extensions.gen_random_bytes(8) as b) r, generate_series(0, 7) as i;
$$;
grant execute on function private.new_invite_code() to authenticated;

revoke execute on function public.create_group(text, text, text, text, text[]) from public, anon;
grant execute on function public.create_group(text, text, text, text, text[]) to authenticated;

-- --------------------------------------------------------- preview_invite
-- What the join screen shows before someone joins: group name and the people
-- added by name who haven't joined yet ("Are you one of these?").
-- Callable without signing in; knowing the 8-character code is the permission.
create or replace function public.preview_invite(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'group_id', g.id,
    'name', g.name,
    'emoji', g.emoji,
    'currency', g.currency,
    'member_count', (select count(*) from public.group_members m where m.group_id = g.id),
    'open_spots', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'name', m.display_name) order by m.joined_at, m.display_name)
      from public.group_members m where m.group_id = g.id and m.user_id is null
    ), '[]'::jsonb)
  )
  from public.group_invites i
  join public.groups g on g.id = i.group_id
  where i.code = upper(btrim(p_code)) and i.revoked_at is null and i.expires_at > now();
$$;
revoke execute on function public.preview_invite(text) from public;
grant execute on function public.preview_invite(text) to anon, authenticated;

-- ------------------------------------------------------------ join_group
-- Adds the caller to the invite's group. If p_member_id names someone added by
-- name who hasn't joined yet, the caller becomes that person (keeping their
-- bills); otherwise a new member called p_display_name is created.
create or replace function public.join_group(p_code text, p_display_name text, p_member_id uuid default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_group uuid;
  v_name text := btrim(coalesce(p_display_name, ''));
begin
  if v_uid is null then raise exception 'Not signed in' using errcode = '28000'; end if;

  select i.group_id into v_group from public.group_invites i
  where i.code = upper(btrim(p_code)) and i.revoked_at is null and i.expires_at > now();
  if v_group is null then raise exception 'This invite is not valid any more' using errcode = 'P0002'; end if;

  if exists (select 1 from public.group_members m where m.group_id = v_group and m.user_id = v_uid) then
    return v_group;
  end if;

  if p_member_id is not null then
    update public.group_members set user_id = v_uid
    where id = p_member_id and group_id = v_group and user_id is null;
    if not found then raise exception 'That person has already joined' using errcode = 'P0001'; end if;
    select m.display_name into v_name from public.group_members m where m.id = p_member_id;
  else
    if char_length(v_name) not between 1 and 40 then raise exception 'Please enter your name (1-40 characters)'; end if;
    insert into public.group_members (group_id, user_id, display_name) values (v_group, v_uid, v_name);
  end if;

  insert into public.profiles (id, display_name) values (v_uid, v_name)
  on conflict (id) do nothing;

  return v_group;
end;
$$;
revoke execute on function public.join_group(text, text, uuid) from public, anon;
grant execute on function public.join_group(text, text, uuid) to authenticated;

-- ----------------------------------------------------------- add_expense
-- Inserts an expense with its shares (or receipt + claims) atomically.
-- p_shares: [{member_id, amount_minor, shares?}], must sum to p_amount (not for itemised).
-- p_claims: [{item_id, member_id}] for itemised bills.
create or replace function public.add_expense(
  p_group uuid,
  p_description text,
  p_amount bigint,
  p_paid_by uuid,
  p_split_method text,
  p_shares jsonb default '[]',
  p_receipt jsonb default null,
  p_claims jsonb default '[]'
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_currency text;
  v_expense uuid;
begin
  select g.currency into v_currency from public.groups g where g.id = p_group;
  if v_currency is null then raise exception 'Group not found'; end if;

  if p_split_method <> 'itemized' then
    if (select coalesce(sum((s ->> 'amount_minor')::bigint), 0) from jsonb_array_elements(p_shares) s) <> p_amount then
      raise exception 'Shares must add up to the expense amount';
    end if;
  end if;

  insert into public.expenses (group_id, description, amount_minor, currency, paid_by, split_method, receipt)
  values (p_group, btrim(p_description), p_amount, v_currency, p_paid_by, p_split_method,
          case when p_split_method = 'itemized' then p_receipt end)
  returning id into v_expense;

  if p_split_method <> 'itemized' then
    insert into public.expense_shares (group_id, expense_id, member_id, amount_minor, shares)
    select p_group, v_expense, (s ->> 'member_id')::uuid, (s ->> 'amount_minor')::bigint, (s ->> 'shares')::int
    from jsonb_array_elements(p_shares) s
    where (s ->> 'amount_minor')::bigint > 0;
  else
    insert into public.receipt_claims (group_id, expense_id, item_id, member_id)
    select distinct p_group, v_expense, c ->> 'item_id', (c ->> 'member_id')::uuid
    from jsonb_array_elements(coalesce(p_claims, '[]')) c;
  end if;

  return v_expense;
end;
$$;
revoke execute on function public.add_expense(uuid, text, bigint, uuid, text, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.add_expense(uuid, text, bigint, uuid, text, jsonb, jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------- receipt scans
-- One row per automatic receipt read, so the scan endpoint can cap usage per user.
create table public.receipt_scans (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index receipt_scans_user_idx on public.receipt_scans (user_id, created_at desc);
alter table public.receipt_scans enable row level security;
create policy "scans: read own" on public.receipt_scans
  for select to authenticated using (user_id = (select auth.uid()));
create policy "scans: log own" on public.receipt_scans
  for insert to authenticated with check (user_id = (select auth.uid()));
grant select, insert on public.receipt_scans to authenticated;

-- ---------------------------------------------------------------- realtime
-- Lets other members' phones refresh when someone claims an item or pays.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.expenses, public.receipt_claims, public.settlements, public.group_members;
  end if;
end;
$$;
