-- Danh muc he thong (user_id null). Chay sau migration.
insert into public.categories (user_id, name, kind, icon, color, is_system) values
  -- Chi
  (null, 'Ăn uống',        'expense', 'utensils',     '#f97316', true),
  (null, 'Đi lại',         'expense', 'car',          '#3b82f6', true),
  (null, 'Nhà ở',          'expense', 'home',         '#8b5cf6', true),
  (null, 'Điện nước',      'expense', 'zap',          '#eab308', true),
  (null, 'Học tập',        'expense', 'book-open',    '#10b981', true),
  (null, 'Sức khỏe',       'expense', 'heart-pulse',  '#ef4444', true),
  (null, 'Giải trí',       'expense', 'gamepad-2',    '#ec4899', true),
  (null, 'Mua sắm',        'expense', 'shopping-bag', '#6366f1', true),
  (null, 'Khác',           'expense', 'ellipsis',     '#6b7280', true),
  -- Thu
  (null, 'Lương',          'income',  'wallet',       '#10b981', true),
  (null, 'Thưởng',         'income',  'gift',         '#f59e0b', true),
  (null, 'Kinh doanh',     'income',  'store',        '#0ea5e9', true),
  (null, 'Được trả',       'income',  'hand-coins',   '#14b8a6', true),
  (null, 'Thu khác',       'income',  'plus-circle',  '#6b7280', true)
on conflict do nothing;
