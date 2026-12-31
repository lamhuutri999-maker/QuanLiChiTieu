-- ============================================================
-- Giai doan 2: NHOM (2-10 nguoi)
-- Chay sau 0001_init.sql + seed.sql
-- ============================================================

-- ---------- mo rong transactions cho "phan chiu khoan chi nhom" ----------
alter table public.transactions
  add column if not exists is_group_share boolean not null default false,
  add column if not exists group_id uuid,
  add column if not exists group_expense_id uuid;

alter table public.transactions drop constraint if exists transactions_check;
alter table public.transactions drop constraint if exists transactions_kind_check;
alter table public.transactions
  add constraint transactions_kind_check check (
    (kind = 'transfer' and not is_group_share and wallet_id is not null and to_wallet_id is not null)
    or (kind = 'income' and not is_group_share and wallet_id is not null and to_wallet_id is null)
    or (kind = 'expense' and to_wallet_id is null and (
          (not is_group_share and wallet_id is not null)
          or (is_group_share and wallet_id is null and group_expense_id is not null)))
  );
create index if not exists tx_group_idx on public.transactions(group_id) where group_id is not null;

-- ---------- groups ----------
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.groups enable row level security;
-- insert/update/delete groups: qua RPC/RLS owner; insert bat buoc qua create_group()
create policy "groups_update_owner" on public.groups
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- ---------- group_members ----------
create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  display_name text not null default '',
  bank_code text,
  account_no text,
  account_name text,
  joined_at timestamptz not null default now(),
  left_at timestamptz
);
create unique index if not exists group_members_active_uniq
  on public.group_members(group_id, user_id) where left_at is null;
create index if not exists group_members_group_idx on public.group_members(group_id) where left_at is null;

alter table public.group_members enable row level security;

-- ============================================================
-- HELPER: kiem tra member dang hoat dong
-- ============================================================
create or replace function public.is_group_member(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members
    where group_id = p_group and user_id = auth.uid() and left_at is null);
$$;

create or replace function public.is_group_owner(p_group uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.group_members
    where group_id = p_group and user_id = auth.uid() and role = 'owner' and left_at is null);
$$;

create policy "groups_select_member" on public.groups
  for select using (public.is_group_member(id));
create policy "members_select" on public.group_members
  for select using (public.is_group_member(group_id));
-- KHONG co policy insert: chi qua RPC join_group (gioi han 10 nguoi)
create policy "members_update_own" on public.group_members
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "members_update_owner" on public.group_members
  for update using (public.is_group_owner(group_members.group_id));

-- chi cho phep sua thong tin nhan tien cua chinh minh o muc cot;
-- role/left_at chi thay doi qua RPC security definer
revoke update on public.group_members from authenticated;
grant update (bank_code, account_no, account_name) on public.group_members to authenticated;

-- ---------- invite_codes ----------
create table if not exists public.invite_codes (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  code text not null unique,
  created_by uuid not null references auth.users(id),
  expires_at timestamptz not null,
  max_uses int not null default 1 check (max_uses > 0),
  uses int not null default 0,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.invite_codes enable row level security;
create policy "invite_select_member" on public.invite_codes
  for select using (exists (
    select 1 from public.group_members gm
    where gm.group_id = invite_codes.group_id and gm.user_id = auth.uid() and gm.left_at is null));
-- insert: bat ky member nao. update: member (created_by) hoac owner. delete(thu hoi): chi owner.
create policy "invite_insert_member" on public.invite_codes
  for insert with check (exists (
    select 1 from public.group_members gm
    where gm.group_id = invite_codes.group_id and gm.user_id = auth.uid() and gm.left_at is null));
create policy "invite_update_member" on public.invite_codes
  for update using (exists (
    select 1 from public.group_members gm
    where gm.group_id = invite_codes.group_id and gm.user_id = auth.uid() and gm.left_at is null))
  with check (exists (
    select 1 from public.group_members gm
    where gm.group_id = invite_codes.group_id and gm.user_id = auth.uid() and gm.left_at is null));
create policy "invite_delete_owner" on public.invite_codes
  for delete using (public.is_group_owner(invite_codes.group_id));

-- ---------- group_expenses + chi tiet ----------
create table if not exists public.group_expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  note text not null default '',
  amount bigint not null check (amount > 0),
  category_id uuid references public.categories(id) on delete set null,
  occurred_on date not null default current_date,
  created_by uuid not null references auth.users(id),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists gexp_group_idx on public.group_expenses(group_id, occurred_on desc) where deleted_at is null;
alter table public.group_expenses enable row level security;
create policy "gexp_select_member" on public.group_expenses
  for select using (exists (
    select 1 from public.group_members gm
    where gm.group_id = group_expenses.group_id and gm.user_id = auth.uid() and gm.left_at is null));
-- insert/update/delete CHI qua RPC (kiem tra server)

create table if not exists public.expense_payers (
  expense_id uuid not null references public.group_expenses(id) on delete cascade,
  member_id uuid not null references public.group_members(id) on delete cascade,
  amount bigint not null check (amount > 0),
  primary key (expense_id, member_id)
);
alter table public.expense_payers enable row level security;
create policy "ep_select_member" on public.expense_payers
  for select using (exists (
    select 1 from public.group_expenses ge join public.group_members gm on gm.group_id = ge.group_id
    where ge.id = expense_payers.expense_id and gm.user_id = auth.uid() and gm.left_at is null));

create table if not exists public.expense_participants (
  expense_id uuid not null references public.group_expenses(id) on delete cascade,
  member_id uuid not null references public.group_members(id) on delete cascade,
  primary key (expense_id, member_id)
);
alter table public.expense_participants enable row level security;
create policy "ept_select_member" on public.expense_participants
  for select using (exists (
    select 1 from public.group_expenses ge join public.group_members gm on gm.group_id = ge.group_id
    where ge.id = expense_participants.expense_id and gm.user_id = auth.uid() and gm.left_at is null));

create table if not exists public.expense_shares (
  expense_id uuid not null references public.group_expenses(id) on delete cascade,
  member_id uuid not null references public.group_members(id) on delete cascade,
  amount bigint not null check (amount >= 0),
  primary key (expense_id, member_id)
);
alter table public.expense_shares enable row level security;
create policy "es_select_member" on public.expense_shares
  for select using (exists (
    select 1 from public.group_expenses ge join public.group_members gm on gm.group_id = ge.group_id
    where ge.id = expense_shares.expense_id and gm.user_id = auth.uid() and gm.left_at is null));

-- ---------- debt_payments ----------
create table if not exists public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  from_member_id uuid not null references public.group_members(id),
  to_member_id uuid not null references public.group_members(id),
  amount bigint not null check (amount > 0),
  note text not null default '',
  status text not null default 'pending' check (status in ('pending','confirmed','rejected')),
  created_at timestamptz not null default now(),
  confirmed_at timestamptz,
  check (from_member_id <> to_member_id)
);
create index if not exists dp_group_idx on public.debt_payments(group_id, status);
alter table public.debt_payments enable row level security;
create policy "dp_select_member" on public.debt_payments
  for select using (exists (
    select 1 from public.group_members gm
    where gm.group_id = debt_payments.group_id and gm.user_id = auth.uid() and gm.left_at is null));
create policy "dp_insert_payer" on public.debt_payments
  for insert with check (
    status = 'pending' and
    exists (select 1 from public.group_members gm
      where gm.id = from_member_id and gm.group_id = debt_payments.group_id and gm.user_id = auth.uid() and gm.left_at is null)
    and exists (select 1 from public.group_members gm
      where gm.id = to_member_id and gm.group_id = debt_payments.group_id and gm.left_at is null));
create policy "dp_update_payee" on public.debt_payments
  for update using (exists (
    select 1 from public.group_members gm
    where gm.id = to_member_id and gm.user_id = auth.uid() and gm.left_at is null))
  with check (status in ('confirmed','rejected'));
create policy "dp_delete_payer_pending" on public.debt_payments
  for delete using (exists (
    select 1 from public.group_members gm
    where gm.id = from_member_id and gm.user_id = auth.uid() and gm.left_at is null)
    and status = 'pending');

-- ---------- group_funds ----------
create table if not exists public.group_funds (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null default 'Quỹ chung',
  target_amount bigint check (target_amount is null or target_amount > 0),
  created_at timestamptz not null default now()
);
alter table public.group_funds enable row level security;
create policy "gf_select_member" on public.group_funds
  for select using (exists (
    select 1 from public.group_members gm
    where gm.group_id = group_funds.group_id and gm.user_id = auth.uid() and gm.left_at is null));
create policy "gf_write_member" on public.group_funds
  for all using (exists (
    select 1 from public.group_members gm
    where gm.group_id = group_funds.group_id and gm.user_id = auth.uid() and gm.left_at is null))
  with check (exists (
    select 1 from public.group_members gm
    where gm.group_id = group_funds.group_id and gm.user_id = auth.uid() and gm.left_at is null));

create table if not exists public.fund_contributions (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.group_funds(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  member_id uuid not null references public.group_members(id),
  amount bigint not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table public.fund_contributions enable row level security;
create policy "fc_select_member" on public.fund_contributions
  for select using (exists (
    select 1 from public.group_funds f join public.group_members gm on gm.group_id = f.group_id
    where f.id = fund_contributions.fund_id and gm.user_id = auth.uid() and gm.left_at is null));
create policy "fc_insert_own" on public.fund_contributions
  for insert with check (exists (
    select 1 from public.group_funds f join public.group_members gm on gm.group_id = f.group_id and gm.id = member_id
    where f.id = fund_contributions.fund_id and gm.user_id = auth.uid() and gm.left_at is null
      and f.group_id = fund_contributions.group_id));

create table if not exists public.fund_expenses (
  id uuid primary key default gen_random_uuid(),
  fund_id uuid not null references public.group_funds(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  payer_id uuid not null references public.group_members(id),
  beneficiary_id uuid references public.group_members(id),
  amount bigint not null check (amount > 0),
  note text not null default '',
  created_at timestamptz not null default now()
);
alter table public.fund_expenses enable row level security;
create policy "fe_select_member" on public.fund_expenses
  for select using (exists (
    select 1 from public.group_funds f join public.group_members gm on gm.group_id = f.group_id
    where f.id = fund_expenses.fund_id and gm.user_id = auth.uid() and gm.left_at is null));
create policy "fe_insert_member" on public.fund_expenses
  for insert with check (exists (
    select 1 from public.group_funds f join public.group_members gm on gm.group_id = f.group_id and gm.id = payer_id
    where f.id = fund_expenses.fund_id and gm.user_id = auth.uid() and gm.left_at is null
      and f.group_id = fund_expenses.group_id));

-- ---------- group_budgets ----------
create table if not exists public.group_budgets (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  month date not null,
  category_id uuid references public.categories(id) on delete cascade,
  amount bigint not null check (amount >= 0),
  created_at timestamptz not null default now()
);
alter table public.group_budgets enable row level security;
create policy "gb_own" on public.group_budgets
  for all using (exists (
    select 1 from public.group_members gm
    where gm.group_id = group_budgets.group_id and gm.user_id = auth.uid() and gm.left_at is null))
  with check (exists (
    select 1 from public.group_members gm
    where gm.group_id = group_budgets.group_id and gm.user_id = auth.uid() and gm.left_at is null));
create unique index if not exists group_budgets_unique
  on public.group_budgets(group_id, month, coalesce(category_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- ---------- audit_log ----------
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  actor_id uuid references auth.users(id),
  action text not null,
  entity text not null,
  entity_id uuid,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists audit_group_idx on public.audit_log(group_id, created_at desc);
alter table public.audit_log enable row level security;
create policy "audit_select_member" on public.audit_log
  for select using (exists (
    select 1 from public.group_members gm
    where gm.group_id = audit_log.group_id and gm.user_id = auth.uid() and gm.left_at is null));
-- insert chi qua security definer functions

-- ============================================================
-- RPC: tao nhom
-- ============================================================
create or replace function public.create_group(p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_gid uuid;
  v_name text;
begin
  if auth.uid() is null then raise exception 'Chua dang nhap'; end if;
  v_name := trim(p_name);
  if v_name = '' then raise exception 'Ten nhom khong duoc de trong'; end if;

  insert into public.groups (name, owner_id) values (v_name, auth.uid()) returning id into v_gid;
  insert into public.group_members (group_id, user_id, role, display_name)
    select v_gid, auth.uid(), 'owner', coalesce(p.display_name, split_part(u.email, '@', 1), 'Toi')
    from auth.users u left join public.profiles p on p.id = u.id
    where u.id = auth.uid();
  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (v_gid, auth.uid(), 'create_group', 'group', v_gid, jsonb_build_object('name', v_name));
  return v_gid;
end $$;

-- ============================================================
-- RPC: tham gia bang ma moi (gioi han 10 nguoi, check server)
-- ============================================================
create or replace function public.join_group(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_inv public.invite_codes%rowtype;
  v_count int;
begin
  if auth.uid() is null then raise exception 'Chua dang nhap'; end if;

  select * into v_inv from public.invite_codes
    where code = upper(trim(p_code)) and revoked_at is null
      and expires_at > now() and uses < max_uses;
  if not found then raise exception 'Ma moi khong hop le, het han hoac da bi thu hoi'; end if;

  -- da la member?
  if exists (select 1 from public.group_members
    where group_id = v_inv.group_id and user_id = auth.uid() and left_at is null) then
    return v_inv.group_id;
  end if;

  select count(*) into v_count from public.group_members
    where group_id = v_inv.group_id and left_at is null;
  if v_count >= 10 then raise exception 'Nhom da du 10 thanh vien'; end if;

  insert into public.group_members (group_id, user_id, role, display_name)
    select v_inv.group_id, auth.uid(), 'member', coalesce(p.display_name, split_part(u.email, '@', 1), 'Toi')
    from auth.users u left join public.profiles p on p.id = u.id
    where u.id = auth.uid();

  update public.invite_codes set uses = uses + 1 where id = v_inv.id;
  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (v_inv.group_id, auth.uid(), 'join', 'member', auth.uid(), '{}'::jsonb);
  return v_inv.group_id;
end $$;

-- ============================================================
-- RPC: tao / huy ma moi
-- ============================================================
create or replace function public.create_invite(p_group uuid, p_hours int default 72, p_max_uses int default 10)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_code text;
begin
  if not public.is_group_member(p_group) then raise exception 'Ban khong thuoc nhom nay'; end if;
  -- ma 8 ky tu de doc
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.invite_codes (group_id, code, created_by, expires_at, max_uses)
    values (p_group, v_code, auth.uid(), now() + make_interval(hours => greatest(p_hours, 1)), greatest(p_max_uses, 1));
  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (p_group, auth.uid(), 'create_invite', 'invite', null, jsonb_build_object('code', v_code));
  return v_code;
end $$;

create or replace function public.revoke_invite(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.invite_codes ic set revoked_at = now()
  from public.group_members gm
  where ic.code = upper(trim(p_code)) and ic.group_id = gm.group_id
    and gm.user_id = auth.uid() and gm.left_at is null and gm.role = 'owner';
  if not found then raise exception 'Khong tim thay ma hoac ban khong phai truong nhom'; end if;
end $$;

-- ============================================================
-- Helper: tinh so du cong no cua 1 member trong nhom
--   balance > 0 = duoc nhan ; < 0 = phai tra
-- ============================================================
create or replace function public.member_balance(p_group uuid, p_member uuid)
returns bigint language sql stable security definer set search_path = public as $$
  with exp as (
    -- payer: +amount da ung ; participant: -share phai chiu
    select ep.member_id as mid, sum(ep.amount)::bigint as delta
    from public.expense_payers ep
    join public.group_expenses ge on ge.id = ep.expense_id and ge.deleted_at is null
    where ge.group_id = p_group group by ep.member_id
    union all
    select es.member_id, -sum(es.amount)::bigint
    from public.expense_shares es
    join public.group_expenses ge on ge.id = es.expense_id and ge.deleted_at is null
    where ge.group_id = p_group group by es.member_id
  ),
  pay as (
    -- confirmed payment: from +amount (da tra no), to -amount (da nhan)
    select from_member_id as mid, amount::bigint as delta
    from public.debt_payments
    where group_id = p_group and status = 'confirmed'
    union all
    select to_member_id, -amount::bigint
    from public.debt_payments
    where group_id = p_group and status = 'confirmed'
  )
  select coalesce((select sum(delta) from exp where mid = p_member), 0)::bigint
       + coalesce((select sum(delta) from pay where mid = p_member), 0)::bigint;
$$;

-- ============================================================
-- RPC: tao khoan chi nhom (validate server-side)
--   p_payers: jsonb [{"member_id": uuid, "amount": int}]
--   p_participants: jsonb [uuid]
--   p_shares: jsonb [{"member_id": uuid, "amount": int}]
-- ============================================================
create or replace function public.create_group_expense(
  p_group uuid,
  p_note text,
  p_amount bigint,
  p_category_id uuid,
  p_occurred_on date,
  p_payers jsonb,
  p_participants jsonb,
  p_shares jsonb
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_eid uuid;
  v_payer_total bigint;
  v_share_total bigint;
  v_part_count int;
begin
  if not public.is_group_member(p_group) then raise exception 'Ban khong thuoc nhom nay'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'So tien khong hop le'; end if;

  select coalesce(sum((x->>'amount')::bigint), 0) into v_payer_total
    from jsonb_array_elements(p_payers) x;
  select coalesce(sum((x->>'amount')::bigint), 0) into v_share_total
    from jsonb_array_elements(p_shares) x;
  select count(*) into v_part_count from jsonb_array_elements_text(p_participants);

  if jsonb_array_length(p_payers) = 0 then raise exception 'Can it nhat 1 nguoi tra'; end if;
  if v_part_count = 0 then raise exception 'Can it nhat 1 nguoi tham gia'; end if;
  if v_payer_total <> p_amount then raise exception 'Tong nguoi tra (% dong) phai bang tong tien (% dong)', v_payer_total, p_amount; end if;
  if v_share_total <> p_amount then raise exception 'Tong phan chia (% dong) phai bang tong tien (% dong)', v_share_total, p_amount; end if;

  -- moi member trong payers/participants/shares phai la member dang hoat dong cua nhom
  if exists (
    select 1 from (
      select (x->>'member_id')::uuid as mid from jsonb_array_elements(p_payers) x
      union select (x->>'member_id')::uuid from jsonb_array_elements(p_shares) x
      union select value::uuid from jsonb_array_elements_text(p_participants)
    ) t
    where not exists (select 1 from public.group_members gm
      where gm.group_id = p_group and gm.id = t.mid and gm.left_at is null)
  ) then raise exception 'Co thanh vien khong thuoc nhom'; end if;

  insert into public.group_expenses (group_id, note, amount, category_id, occurred_on, created_by)
    values (p_group, coalesce(trim(p_note), ''), p_amount, p_category_id,
            coalesce(p_occurred_on, current_date), auth.uid())
    returning id into v_eid;

  insert into public.expense_payers (expense_id, member_id, amount)
    select v_eid, (x->>'member_id')::uuid, (x->>'amount')::bigint
    from jsonb_array_elements(p_payers) x;

  insert into public.expense_participants (expense_id, member_id)
    select v_eid, value::uuid from jsonb_array_elements_text(p_participants);

  insert into public.expense_shares (expense_id, member_id, amount)
    select v_eid, (x->>'member_id')::uuid, (x->>'amount')::bigint
    from jsonb_array_elements(p_shares) x;

  -- tao giao dich ca nhan "phan chiu" cho tung participant (khong tru vi)
  insert into public.transactions (user_id, kind, amount, category_id, occurred_on, note,
                                   is_group_share, group_id, group_expense_id)
    select gm.user_id, 'expense', s.amount, p_category_id, coalesce(p_occurred_on, current_date),
           '[Nhom] ' || coalesce(trim(p_note), 'Khoan chi nhom'), true, p_group, v_eid
    from public.expense_shares s
    join public.group_members gm on gm.id = s.member_id
    where s.expense_id = v_eid and s.amount > 0;

  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (p_group, auth.uid(), 'create_expense', 'group_expense', v_eid,
            jsonb_build_object('amount', p_amount, 'note', p_note));
  return v_eid;
end $$;

-- ============================================================
-- RPC: cap nhat khoan chi nhom (ghi de payers/participants/shares)
-- ============================================================
create or replace function public.update_group_expense(
  p_expense uuid,
  p_note text,
  p_amount bigint,
  p_category_id uuid,
  p_occurred_on date,
  p_payers jsonb,
  p_participants jsonb,
  p_shares jsonb
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_group uuid;
  v_creator uuid;
  v_new uuid;
begin
  select group_id, created_by into v_group, v_creator
    from public.group_expenses where id = p_expense and deleted_at is null;
  if v_group is null then raise exception 'Khong tim thay khoan chi'; end if;
  if auth.uid() <> v_creator and not public.is_group_owner(v_group) then
    raise exception 'Chi nguoi tao hoac truong nhom moi duoc sua';
  end if;

  -- soft-delete ban cu + giao dich ca nhan lien quan, roi tao ban moi
  update public.group_expenses set deleted_at = now() where id = p_expense;
  update public.transactions set deleted_at = now()
    where group_expense_id = p_expense and is_group_share and deleted_at is null;

  v_new := public.create_group_expense(v_group, p_note, p_amount, p_category_id, p_occurred_on,
                                       p_payers, p_participants, p_shares);
  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (v_group, auth.uid(), 'update_expense', 'group_expense', v_new,
            jsonb_build_object('old_id', p_expense));
  return v_new;
end $$;

-- ============================================================
-- RPC: xoa mem (soft delete) khoan chi nhom
-- ============================================================
create or replace function public.delete_group_expense(p_expense uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_group uuid;
  v_creator uuid;
begin
  select group_id, created_by into v_group, v_creator
    from public.group_expenses where id = p_expense and deleted_at is null;
  if v_group is null then raise exception 'Khong tim thay khoan chi'; end if;
  if auth.uid() <> v_creator and not public.is_group_owner(v_group) then
    raise exception 'Chi nguoi tao hoac truong nhom moi duoc xoa';
  end if;

  update public.group_expenses set deleted_at = now() where id = p_expense;
  update public.transactions set deleted_at = now()
    where group_expense_id = p_expense and is_group_share and deleted_at is null;
  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (v_group, auth.uid(), 'delete_expense', 'group_expense', p_expense, '{}'::jsonb);
end $$;

-- ============================================================
-- RPC: roi nhom / truong nhom xoa thanh vien (chan khi con no)
-- ============================================================
create or replace function public.leave_group(p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_member uuid;
  v_bal bigint;
begin
  select id into v_member from public.group_members
    where group_id = p_group and user_id = auth.uid() and left_at is null;
  if v_member is null then raise exception 'Ban khong thuoc nhom nay'; end if;

  v_bal := public.member_balance(p_group, v_member);
  if v_bal <> 0 then
    raise exception 'Ban con cong no trong nhom (so du % dong). Hay thanh toan truoc khi roi.', v_bal;
  end if;

  update public.group_members set left_at = now() where id = v_member;
  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (p_group, auth.uid(), 'leave', 'member', v_member, '{}'::jsonb);
end $$;

create or replace function public.remove_member(p_group uuid, p_member uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_bal bigint;
begin
  if not public.is_group_owner(p_group) then raise exception 'Chi truong nhom moi xoa thanh vien'; end if;
  if exists (select 1 from public.group_members where id = p_member and user_id = auth.uid()) then raise exception 'Truong nhom khong the tu xoa minh'; end if;

  v_bal := public.member_balance(p_group, p_member);
  if v_bal <> 0 then
    raise exception 'Thanh vien con cong no (% dong), khong the xoa khoi nhom.', v_bal;
  end if;

  update public.group_members set left_at = now() where id = p_member and group_id = p_group;
  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (p_group, auth.uid(), 'remove_member', 'member', p_member, '{}'::jsonb);
end $$;

create or replace function public.set_member_role(p_group uuid, p_member uuid, p_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_owner(p_group) then raise exception 'Chi truong nhom moi doi vai tro'; end if;
  if p_role not in ('owner','member') then raise exception 'Vai tro khong hop le'; end if;
  -- khong cho phep 2 owner? cho phep nhieu owner de don gian; nhung it nhat giu nguyen
  update public.group_members set role = p_role where id = p_member and group_id = p_group and left_at is null;
  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (p_group, auth.uid(), 'set_role', 'member', p_member, jsonb_build_object('role', p_role));
end $$;

create or replace function public.transfer_ownership(p_group uuid, p_new_owner uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_group_owner(p_group) then raise exception 'Chi truong nhom moi chuyen quyen'; end if;
  update public.group_members set role = 'member'
    where group_id = p_group and role = 'owner' and left_at is null;
  update public.group_members set role = 'owner'
    where id = p_new_owner and group_id = p_group and left_at is null;
  update public.groups set owner_id = p_new_owner where id = p_group;
  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (p_group, auth.uid(), 'transfer_ownership', 'group', p_group, jsonb_build_object('new_owner', p_new_owner));
end $$;

-- xem truoc thong tin loi moi (ten nhom) - an toan vi chi tra ten khi ma con hieu luc
create or replace function public.invite_info(p_code text)
returns table(group_id uuid, group_name text, member_count int)
language plpgsql security definer set search_path = public as $$
begin
  return query
    select ic.group_id, g.name,
      (select count(*)::int from public.group_members gm
        where gm.group_id = ic.group_id and gm.left_at is null)
    from public.invite_codes ic
    join public.groups g on g.id = ic.group_id
    where ic.code = upper(trim(p_code)) and ic.revoked_at is null
      and ic.expires_at > now() and ic.uses < ic.max_uses;
end $$;

-- cap nhat thong tin nhan tien (VietQR) cua chinh minh
create or replace function public.set_payout_info(p_group uuid, p_bank_code text, p_account_no text, p_account_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.group_members
    set bank_code = nullif(trim(p_bank_code), ''),
        account_no = nullif(trim(p_account_no), ''),
        account_name = nullif(trim(p_account_name), '')
    where group_id = p_group and user_id = auth.uid() and left_at is null;
  if not found then raise exception 'Ban khong thuoc nhom nay'; end if;
end $$;

-- ============================================================
-- Grants: goi RPC tu client
-- ============================================================
grant execute on function public.is_group_member(uuid) to authenticated;
grant execute on function public.is_group_owner(uuid) to authenticated;
grant execute on function public.create_group(text) to authenticated;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.create_invite(uuid, int, int) to authenticated;
grant execute on function public.revoke_invite(text) to authenticated;
grant execute on function public.member_balance(uuid, uuid) to authenticated;
grant execute on function public.create_group_expense(uuid, text, bigint, uuid, date, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.update_group_expense(uuid, text, bigint, uuid, date, jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.delete_group_expense(uuid) to authenticated;
grant execute on function public.leave_group(uuid) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.set_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.transfer_ownership(uuid, uuid) to authenticated;
grant execute on function public.set_payout_info(uuid, text, text, text) to authenticated;
grant execute on function public.invite_info(text) to authenticated;
