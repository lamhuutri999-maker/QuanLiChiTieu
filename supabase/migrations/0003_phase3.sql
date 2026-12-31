-- ============================================================
-- Giai doan 3: khoan dinh ky, muc tieu tiet kiem, so vay/cho vay
-- ============================================================

-- ---------- recurring_rules: khoan dinh ky ----------
create table if not exists public.recurring_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('expense','income')),
  amount bigint not null check (amount > 0),
  category_id uuid references public.categories(id) on delete set null,
  wallet_id uuid not null references public.wallets(id) on delete cascade,
  freq text not null check (freq in ('weekly','monthly','yearly')),
  day_of_month int check (day_of_month is null or (day_of_month between 1 and 31)),
  next_due date not null,
  active boolean not null default true,
  note text not null default '',
  created_at timestamptz not null default now()
);

alter table public.recurring_rules enable row level security;

create policy "recurring_owner" on public.recurring_rules
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Xu ly cac khoan den han: tao transaction cho tung ky bi lo (toi da 60 lan/quy tac).
create or replace function public.process_recurring()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  r record;
  v_first date;
  v_last date;
  v_count int := 0;
  v_guard int;
begin
  for r in
    select * from public.recurring_rules
    where user_id = auth.uid() and active and next_due <= current_date
    order by next_due
  loop
    v_guard := 0;
    while r.next_due <= current_date and v_guard < 60 loop
      insert into public.transactions
        (user_id, kind, amount, category_id, wallet_id, occurred_on, note)
      values
        (r.user_id, r.kind, r.amount, r.category_id, r.wallet_id, r.next_due,
         case when r.note <> '' then r.note else 'Tu dong: khoan dinh ky' end);
      v_count := v_count + 1;
      v_guard := v_guard + 1;

      if r.freq = 'weekly' then
        r.next_due := r.next_due + 7;
      elsif r.freq = 'monthly' then
        -- giu nguyen day_of_month, kep vao ngay cuoi thang neu thang ngan hon
        v_first := (date_trunc('month', r.next_due) + interval '1 month')::date;
        v_last := (date_trunc('month', v_first) + interval '1 month' - interval '1 day')::date;
        if r.day_of_month is not null then
          r.next_due := least(v_first + (r.day_of_month - 1), v_last);
        else
          r.next_due := least(v_first + (extract(day from r.next_due)::int - 1), v_last);
        end if;
      else -- yearly
        r.next_due := (r.next_due + interval '1 year')::date;
      end if;
    end loop;
    update public.recurring_rules set next_due = r.next_due where id = r.id;
  end loop;
  return v_count;
end;
$$;

-- ---------- savings_goals: muc tieu tiet kiem ----------
create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_amount bigint not null check (target_amount > 0),
  saved_amount bigint not null default 0 check (saved_amount >= 0),
  deadline date,
  icon text not null default 'piggy-bank',
  color text not null default '#f97316',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.savings_goals enable row level security;

create policy "goals_owner" on public.savings_goals
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Cong/tru tien vao muc tieu. p_delta > 0 = nop, < 0 = rut. Khong cho am.
create or replace function public.goal_adjust(p_goal uuid, p_delta bigint)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.savings_goals%rowtype;
  v_saved bigint;
begin
  select * into v_row from public.savings_goals
   where id = p_goal and user_id = auth.uid();
  if v_row.id is null then
    raise exception 'Muc tieu khong ton tai';
  end if;
  if v_row.saved_amount + p_delta < 0 then
    raise exception 'So tien rut vuot qua so da tiet kiem';
  end if;
  update public.savings_goals
     set saved_amount = saved_amount + p_delta,
         updated_at = now()
   where id = p_goal
  returning saved_amount into v_saved;
  return v_saved;
end;
$$;

-- ---------- debt_ledger: so vay / cho vay ----------
create table if not exists public.debt_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  person_name text not null,
  direction text not null check (direction in ('lend','borrow')),
  principal bigint not null check (principal > 0),
  remaining bigint not null check (remaining >= 0 and remaining <= principal),
  due_date date,
  note text not null default '',
  settled_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.debt_ledger enable row level security;

create policy "ledger_owner" on public.debt_ledger
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Ghi nhan khoan tra: p_amount > 0. Tu dong danh dau tat toan khi remaining = 0.
create or replace function public.ledger_repay(p_id uuid, p_amount bigint)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_remaining bigint;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'So tien khong hop le';
  end if;
  update public.debt_ledger
     set remaining = greatest(0, remaining - p_amount),
         settled_at = case when remaining - p_amount <= 0 then now() else settled_at end
   where id = p_id and user_id = auth.uid() and settled_at is null
  returning remaining into v_remaining;
  if v_remaining is null then
    raise exception 'Khoan nay khong ton tai hoac da tat toan';
  end if;
  return v_remaining;
end;
$$;

-- ---------- index cho realtime/query ----------
create index if not exists idx_recurring_due on public.recurring_rules (user_id, next_due) where active;
create index if not exists idx_ledger_user on public.debt_ledger (user_id, settled_at);
create index if not exists idx_goals_user on public.savings_goals (user_id);
