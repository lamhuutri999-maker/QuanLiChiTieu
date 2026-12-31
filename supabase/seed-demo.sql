-- ============================================================
-- DU LIEU MAU: 4 nguoi dung + 1 nhom "Team Lunch" co khoan chi,
-- quyen chung, cong no va 1 khoan thanh toan.
-- Chay trong Supabase SQL Editor SAU 0001 + seed + 0002.
-- MAT KHAU TAT CA: password123
-- LUU Y: chi chay 1 lan (co check ton tai).
-- ============================================================

-- ---------- 4 users mau ----------
do $$
declare
  u record;
begin
  for u in select * from (values
    ('11111111-1111-1111-1111-111111111111'::uuid, 'an@demo.com',   'An'),
    ('22222222-2222-2222-2222-222222222222'::uuid, 'binh@demo.com', 'Binh'),
    ('33333333-3333-3333-3333-333333333333'::uuid, 'chi@demo.com',  'Chi'),
    ('44444444-4444-4444-4444-444444444444'::uuid, 'duong@demo.com','Duong')
  ) as t(id, email, name)
  loop
    if not exists (select 1 from auth.users where id = u.id) then
      insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
        email_confirmed_at, created_at, updated_at,
        raw_app_meta_data, raw_user_meta_data)
      values ('00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated',
        u.email, crypt('password123', gen_salt('bf')), now(), now(), now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('display_name', u.name));
      insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
      values (gen_random_uuid(), u.id, u.id::text,
        jsonb_build_object('sub', u.id::text, 'email', u.email),
        'email', now(), now(), now());
    end if;
  end loop;
end $$;

-- profiles duoc tao boi trigger; dam bao display_name
update public.profiles set display_name = 'An'    where id = '11111111-1111-1111-1111-111111111111';
update public.profiles set display_name = 'Binh'  where id = '22222222-2222-2222-2222-222222222222';
update public.profiles set display_name = 'Chi'   where id = '33333333-3333-3333-3333-333333333333';
update public.profiles set display_name = 'Duong' where id = '44444444-4444-4444-4444-444444444444';

-- ---------- vi ca nhan ----------
insert into public.wallets (user_id, name, type, opening_balance) values
  ('11111111-1111-1111-1111-111111111111', 'Tiền mặt', 'cash', 500000),
  ('22222222-2222-2222-2222-222222222222', 'MB Bank', 'bank', 2000000),
  ('33333333-3333-3333-3333-333333333333', 'Ví MoMo', 'ewallet', 350000),
  ('44444444-4444-4444-4444-444444444444', 'Tiền mặt', 'cash', 1000000)
on conflict do nothing;

-- ---------- giao dich ca nhan mau (tuan nay) ----------
insert into public.transactions (user_id, kind, amount, category_id, wallet_id, occurred_on, note)
select '11111111-1111-1111-1111-111111111111', 'expense', 45000,
  (select id from public.categories where name = 'Ăn uống' and is_system limit 1),
  (select id from public.wallets where user_id = '11111111-1111-1111-1111-111111111111' limit 1),
  current_date - 1, 'Cơm trưa'
where not exists (select 1 from public.transactions where note = 'Cơm trưa' and user_id = '11111111-1111-1111-1111-111111111111');

insert into public.transactions (user_id, kind, amount, category_id, wallet_id, occurred_on, note)
select '11111111-1111-1111-1111-111111111111', 'income', 15000000,
  (select id from public.categories where name = 'Lương' and is_system limit 1),
  (select id from public.wallets where user_id = '11111111-1111-1111-1111-111111111111' limit 1),
  date_trunc('month', current_date)::date, 'Lương tháng'
where not exists (select 1 from public.transactions where note = 'Lương tháng' and user_id = '11111111-1111-1111-1111-111111111111');

-- ---------- nhom mau ----------
do $$
declare
  v_gid uuid;
  v_an uuid; v_binh uuid; v_chi uuid; v_duong uuid;
begin
  select id into v_gid from public.groups where name = 'Team Lunch';
  if v_gid is null then
    insert into public.groups (name, owner_id)
      values ('Team Lunch', '11111111-1111-1111-1111-111111111111') returning id into v_gid;
  end if;

  v_an := '11111111-1111-1111-1111-111111111111';
  v_binh := '22222222-2222-2222-2222-222222222222';
  v_chi := '33333333-3333-3333-3333-333333333333';
  v_duong := '44444444-4444-4444-4444-444444444444';

  insert into public.group_members (group_id, user_id, role, display_name) values
    (v_gid, v_an, 'owner', 'An'),
    (v_gid, v_binh, 'member', 'Binh'),
    (v_gid, v_chi, 'member', 'Chi'),
    (v_gid, v_duong, 'member', 'Duong')
  on conflict do nothing;

  -- thanh toan info cho An (de test VietQR hien thi)
  update public.group_members set bank_code = 'MB', account_no = '0123456789', account_name = 'AN DEMO'
    where group_id = v_gid and user_id = v_an;
end $$;

-- (khoan chi mau duoc tao bang RPC ben duoi de dam bao dung luong)
-- Neu muon tao them: dang nhap an@demo.com / password123 -> Nhom -> Team Lunch
do $$
declare
  v_gid uuid;
  v_eid uuid;
  v_an uuid := '11111111-1111-1111-1111-111111111111';
  v_binh uuid := '22222222-2222-2222-2222-222222222222';
  v_chi uuid := '33333333-3333-3333-3333-333333333333';
  v_duong uuid := '44444444-4444-4444-4444-444444444444';
  v_man uuid; v_mbinh uuid; v_mchi uuid; v_mduong uuid;
begin
  select id into v_gid from public.groups where name = 'Team Lunch';
  if v_gid is null then return; end if;
  if exists (select 1 from public.group_expenses where group_id = v_gid) then return; end if;

  select id into v_man from public.group_members where group_id = v_gid and user_id = v_an;
  select id into v_mbinh from public.group_members where group_id = v_gid and user_id = v_binh;
  select id into v_mchi from public.group_members where group_id = v_gid and user_id = v_chi;
  select id into v_mduong from public.group_members where group_id = v_gid and user_id = v_duong;

  -- gia lap ket qua RPC create_group_expense (300k, An tra, chia deu 4)
  insert into public.group_expenses (group_id, note, amount, category_id, occurred_on, created_by)
    values (v_gid, 'Ăn tối team', 300000,
      (select id from public.categories where name = 'Ăn uống' and is_system limit 1),
      current_date, v_an)
    returning id into v_eid;

  insert into public.expense_payers (expense_id, member_id, amount) values (v_eid, v_man, 300000);
  insert into public.expense_participants (expense_id, member_id) values
    (v_eid, v_man), (v_eid, v_mbinh), (v_eid, v_mchi), (v_eid, v_mduong);
  insert into public.expense_shares (expense_id, member_id, amount) values
    (v_eid, v_man, 75000), (v_eid, v_mbinh, 75000), (v_eid, v_mchi, 75000), (v_eid, v_mduong, 75000);

  insert into public.transactions (user_id, kind, amount, category_id, occurred_on, note,
    is_group_share, group_id, group_expense_id)
  select gm.user_id, 'expense', 75000,
    (select id from public.categories where name = 'Ăn uống' and is_system limit 1),
    current_date, '[Nhom] An toi team', true, v_gid, v_eid
  from public.group_members gm
  where gm.id in (v_man, v_mbinh, v_mchi, v_mduong);

  -- quy chung mau: moi nguoi dong 100k
  insert into public.group_funds (group_id, name, target_amount)
    values (v_gid, 'Quỹ sinh nhật', 2000000);

  insert into public.fund_contributions (fund_id, group_id, member_id, amount, note)
    select f.id, v_gid, gm.id, 100000, 'Đợt 1'
    from public.group_funds f, public.group_members gm
    where f.group_id = v_gid and gm.group_id = v_gid and gm.left_at is null;

  insert into public.audit_log (group_id, actor_id, action, entity, entity_id, meta)
    values (v_gid, v_an, 'create_group', 'group', v_gid, '{"name":"Team Lunch"}'::jsonb);
end $$;
