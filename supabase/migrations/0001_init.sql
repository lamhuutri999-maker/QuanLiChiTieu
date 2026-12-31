-- ============================================================
-- Quan Li Chi Tieu - schema giai doan 1 (ca nhan)
-- Chay tren Supabase SQL Editor. Idempotent.
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- profiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1), ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- wallets (vi) ----------
create table if not exists public.wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  type text not null check (type in ('cash','bank','ewallet','saving')),
  opening_balance bigint not null default 0,
  created_at timestamptz not null default now(),
  archived_at timestamptz
);
create index if not exists wallets_user_idx on public.wallets(user_id);

alter table public.wallets enable row level security;
create policy "wallets_own" on public.wallets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ---------- categories ----------
-- user_id null = danh muc he thong (moi nguoi doc duoc, khong sua duoc)
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('expense','income')),
  icon text not null default 'tag',
  color text not null default '#6366f1',
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.categories enable row level security;
create policy "categories_read" on public.categories
  for select using (user_id is null or auth.uid() = user_id);
create policy "categories_insert_own" on public.categories
  for insert with check (auth.uid() = user_id and not is_system);
create policy "categories_update_own" on public.categories
  for update using (auth.uid() = user_id and not is_system)
  with check (auth.uid() = user_id and not is_system);
create policy "categories_delete_own" on public.categories
  for delete using (auth.uid() = user_id and not is_system);

-- ---------- transactions ----------
-- kind: expense | income | transfer (transfer: from_wallet_id -> to_wallet_id)
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('expense','income','transfer')),
  amount bigint not null check (amount > 0),
  category_id uuid references public.categories(id) on delete set null,
  wallet_id uuid references public.wallets(id) on delete set null,
  to_wallet_id uuid references public.wallets(id) on delete set null,
  occurred_on date not null default current_date,
  note text not null default '',
  receipt_path text,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (kind = 'transfer' and wallet_id is not null and to_wallet_id is not null)
    or (kind in ('expense','income') and wallet_id is not null and to_wallet_id is null)
  )
);
create index if not exists tx_user_date_idx on public.transactions(user_id, occurred_on desc)
  where deleted_at is null;
create index if not exists tx_wallet_idx on public.transactions(wallet_id)
  where deleted_at is null;

alter table public.transactions enable row level security;
create policy "tx_own" on public.transactions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists tx_touch on public.transactions;
create trigger tx_touch before update on public.transactions
  for each row execute function public.touch_updated_at();

-- ---------- budgets ----------
-- category_id null = ngan sach tong thang
create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null,           -- luon ngay 01
  category_id uuid references public.categories(id) on delete cascade,
  amount bigint not null check (amount >= 0),
  created_at timestamptz not null default now()
);
alter table public.budgets enable row level security;
create policy "budgets_own" on public.budgets
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create unique index if not exists budgets_unique
  on public.budgets(user_id, month, coalesce(category_id, '00000000-0000-0000-0000-000000000000'::uuid));

-- ---------- receipts storage (giai doan 1: private, path user_id/...) ----------
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false)
on conflict (id) do nothing;

create policy "receipts_insert_own" on storage.objects
  for insert with check (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "receipts_select_own" on storage.objects
  for select using (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "receipts_update_own" on storage.objects
  for update using (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);
create policy "receipts_delete_own" on storage.objects
  for delete using (bucket_id = 'receipts' and auth.uid()::text = (storage.foldername(name))[1]);
