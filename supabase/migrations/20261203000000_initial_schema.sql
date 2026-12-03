-- SplitSmart initial schema — DRAFT, NOT YET APPLIED TO ANY PROJECT.
--
-- Mirrors the on-device model in src/domain/types.ts. Money is stored as
-- integer minor units (bigint) with an ISO 4217 currency code.
-- Row Level Security restricts every table to members of the group.
--
-- Still to design before going live:
--   * accept_invite(code) RPC for joining via QR code
--   * an add_expense RPC that inserts an expense and its shares atomically and
--     checks that shares sum to the amount
--   * claiming a placeholder member (added by name) when that person signs up

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  created_at timestamptz not null default now()
);

-- ------------------------------------------------------------------ groups
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  emoji text not null default '👥',
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now()
);

-- Members can be real users (user_id set) or people added by name only.
create table public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  display_name text not null check (char_length(display_name) between 1 and 40),
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  unique (group_id, user_id),
  unique (group_id, id)
);
create index group_members_user_idx on public.group_members (user_id);

-- ---------------------------------------------------------------- expenses
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  description text not null check (char_length(description) between 1 and 80),
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  paid_by uuid not null,
  split_method text not null check (split_method in ('equal', 'exact', 'shares')),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  foreign key (group_id, paid_by) references public.group_members (group_id, id),
  unique (group_id, id)
);
create index expenses_group_idx on public.expenses (group_id, created_at desc);

create table public.expense_shares (
  group_id uuid not null,
  expense_id uuid not null,
  member_id uuid not null,
  amount_minor bigint not null check (amount_minor >= 0),
  shares integer check (shares is null or shares > 0),
  primary key (expense_id, member_id),
  foreign key (group_id, expense_id) references public.expenses (group_id, id) on delete cascade,
  foreign key (group_id, member_id) references public.group_members (group_id, id)
);

-- ------------------------------------------------------------- settlements
-- A record that one member paid another outside the app. No money moves.
create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  from_member uuid not null,
  to_member uuid not null,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  check (from_member <> to_member),
  foreign key (group_id, from_member) references public.group_members (group_id, id),
  foreign key (group_id, to_member) references public.group_members (group_id, id)
);
create index settlements_group_idx on public.settlements (group_id, created_at desc);

-- ----------------------------------------------------------------- invites
create table public.group_invites (
  code text primary key check (code ~ '^[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  group_id uuid not null references public.groups (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  revoked_at timestamptz
);

-- ----------------------------------------------------------------- helpers
create or replace function public.is_group_member(target_group uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = target_group and m.user_id = auth.uid()
  );
$$;

-- The creator automatically becomes the group's owner.
create or replace function public.add_group_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.group_members (group_id, user_id, display_name, role)
  values (
    new.id,
    new.created_by,
    coalesce((select p.display_name from public.profiles p where p.id = new.created_by), 'Owner'),
    'owner'
  );
  return new;
end;
$$;

create trigger groups_add_owner
after insert on public.groups
for each row execute function public.add_group_owner();

-- ---------------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.expenses enable row level security;
alter table public.expense_shares enable row level security;
alter table public.settlements enable row level security;
alter table public.group_invites enable row level security;

create policy "profiles: read own" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: upsert own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid()));

create policy "groups: members read" on public.groups
  for select to authenticated using (public.is_group_member(id) or created_by = (select auth.uid()));
create policy "groups: create own" on public.groups
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "groups: owner updates" on public.groups
  for update to authenticated using (created_by = (select auth.uid()));
create policy "groups: owner deletes" on public.groups
  for delete to authenticated using (created_by = (select auth.uid()));

create policy "members: members read" on public.group_members
  for select to authenticated using (public.is_group_member(group_id));
create policy "members: members add placeholders" on public.group_members
  for insert to authenticated with check (public.is_group_member(group_id) and user_id is null and role = 'member');

create policy "expenses: members read" on public.expenses
  for select to authenticated using (public.is_group_member(group_id));
create policy "expenses: members add" on public.expenses
  for insert to authenticated with check (public.is_group_member(group_id) and created_by = (select auth.uid()));
create policy "expenses: author deletes" on public.expenses
  for delete to authenticated using (created_by = (select auth.uid()));

create policy "shares: members read" on public.expense_shares
  for select to authenticated using (public.is_group_member(group_id));
create policy "shares: members add" on public.expense_shares
  for insert to authenticated with check (public.is_group_member(group_id));

create policy "settlements: members read" on public.settlements
  for select to authenticated using (public.is_group_member(group_id));
create policy "settlements: members record" on public.settlements
  for insert to authenticated with check (public.is_group_member(group_id) and created_by = (select auth.uid()));

create policy "invites: members read" on public.group_invites
  for select to authenticated using (public.is_group_member(group_id));
create policy "invites: members create" on public.group_invites
  for insert to authenticated with check (public.is_group_member(group_id) and created_by = (select auth.uid()));
