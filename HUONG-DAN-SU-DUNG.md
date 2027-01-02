# Hướng dẫn sử dụng — Quản Lý Chi Tiêu (đầy đủ 3 giai đoạn)

Ứng dụng quản lý thu chi **cá nhân và nhóm 2–10 người**: ví, giao dịch,
danh mục, ngân sách tháng, nhóm chia chi, quỹ chung, công nợ, VietQR,
khoản định kỳ, mục tiêu tiết kiệm, sổ vay/cho vay, nhập/xuất dữ liệu,
offline, gợi ý danh mục.
Giao diện tiếng Việt, tiền VND, dùng tốt trên điện thoại (PWA cài được ra màn hình chính).

---

## 1. Cài đặt & chạy dự án (dành cho người phát triển)

### Yêu cầu
- Node.js ≥ 20.9
- Một project Supabase miễn phí: https://supabase.com

### Các bước

```bash
# 1. Cài thư viện
npm install

# 2. Tạo project Supabase -> chạy SQL trong thư mục supabase/
#    - Vào Supabase Dashboard -> SQL Editor
#    - Chạy lần lượt: supabase/migrations/0001_init.sql,
#      supabase/migrations/0002_groups.sql,
#      supabase/migrations/0003_phase3.sql,
#      supabase/migrations/0004_profile.sql,
#      supabase/migrations/0005_ledger_wallet.sql, rồi supabase/seed.sql
#    (seed.sql tạo sẵn danh mục; 0002 = schema nhóm GĐ2; 0003 = GĐ3;
#     0004 = hồ sơ người dùng: ảnh đại diện/bìa, ghi chú, giới thiệu;
#     0005 = sổ vay gắn ví + lịch sử từng lần thu (bảng ledger_payments,
#            tránh trùng debt_payments của công nợ nhóm)
#    Tùy chọn dữ liệu mẫu nhóm 4 người: supabase/seed-demo.sql

# 3. Cấu hình env
cp .env.example .env.local
# Điền NEXT_PUBLIC_SUPABASE_URL và NEXT_PUBLIC_SUPABASE_ANON_KEY
# (Supabase Dashboard -> Project Settings -> API)

# 4. Chạy dev
npm run dev
# Mo http://localhost:3000

# 5. Test unit (chia tien, cong no, ngan sach)
npm test

# 6. Build production
npm run build && npm start
```

### Triển khai Vercel (miễn phí)
1. Đẩy code lên GitHub.
2. Vào https://vercel.com -> Import project -> chọn repo.
3. Thêm 2 biến môi trường `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Deploy -> có ngay link HTTPS công khai.

### Cấu hình Google OAuth (tùy chọn)
Supabase Dashboard -> Authentication -> Providers -> Google:
- Tạo OAuth client ở Google Cloud Console, redirect URI:
  `https://<project>.supabase.co/auth/v1/callback`
- Điền Client ID/Secret vào Supabase.

---

## 2. Hướng dẫn sử dụng app

### Đăng ký / Đăng nhập
- Email + mật khẩu, hoặc nút **Đăng nhập bằng Google**.
- Quên mật khẩu: trang **Quên mật khẩu** → email nhận link đặt lại.

### Onboarding — tạo ví
Sau đăng ký lần đầu app hỏi tạo ví: Tiền mặt, Ngân hàng, Ví điện tử, Tiết kiệm.
Mỗi ví có **số dư đầu kỳ**. Chuyển tiền giữa ví **không** tính là thu/chi.

### Ghi giao dịch (< 10 giây)
- Nút **+** nổi ở giữa thanh dưới → chọn Chi/Thu/Chuyển → nhập số tiền
  (bàn phím số) → chọn danh mục, ví, ngày, ghi chú → **Lưu**.
- Ảnh hóa đơn: nút "Chụp / chọn ảnh" (lưu riêng tư, chỉ bạn thấy).

### Giao dịch
- Tab **Giao dịch**: tìm kiếm, lọc theo loại/ví, nhóm theo ngày.
- Bấm vào 1 dòng → Chi tiết → **Sửa** hoặc **Xóa** (xóa có **Hoàn tác** 4 giây).
- Sửa: đổi số tiền, danh mục, ví, ngày, ghi chú.

### Danh mục
- 14 danh mục hệ thống có sẵn (Ăn uống, Đi lại, Nhà ở, Điện nước,
  Học tập, Sức khỏe, Giải trí, Mua sắm, Thu: Lương/Thưởng/...).
- Tự thêm ở **Cài đặt → Danh mục tùy chỉnh** (tên, icon, màu, thu/chi).

### Ngân sách tháng
- **Cài đặt → Ngân sách**: đặt cho "Tổng chi" hoặc từng danh mục.
- Cảnh báo vàng ở **80%**, đỏ ở **100%** (hiện ở Tổng quan và Báo cáo).

### Tổng quan
- Tổng số dư mọi ví, Thu/Chi/Còn lại trong tháng (số chạy animation).
- Biểu đồ tròn chi theo danh mục, cột thu-chi theo ngày, so với tháng trước.
- Thẻ ví + giao dịch gần đây.

### Báo cáo
- Chọn tháng (← →), xem Thu/Chi/Còn lại, chi theo danh mục (thanh %),
  tiến độ ngân sách.

### Nhóm (Giai đoạn 2)

#### Tạo nhóm & mời thành viên
- Tab **Nhóm** → **Tạo nhóm** → đặt tên (tối đa **10 người**, chặn ở server).
- Vào nhóm → **Thành viên** → **Mời thành viên**: chọn hạn dùng (giờ) + số lần
  dùng → **Tạo mã mời** → bấm **Chia sẻ** (Zalo/Messenger…) hoặc **Copy link**.
  Có cả **mã QR** để quét. Người được mời mở link `/invite/<mã>` → đăng nhập
  → vào thẳng nhóm.
- **Thu hồi**: danh sách mã mời trong sheet Mời → nút thu hồi (chỉ trưởng nhóm).
- Vai trò: **trưởng nhóm** (quản lý thành viên, đổi vai trò, xóa, cài đặt)
  và **thành viên** (thêm/sửa khoản chi mình tạo, rời nhóm khi hết nợ).
  Không xóa được thành viên còn nợ; lịch sử giữ nguyên khi họ rời.

#### Khoản chi nhóm
- **Chi tiêu** → **+**: nhập số tiền, ngày, danh mục nhóm, ghi chú.
- **Người trả**: một hoặc nhiều người (chia số tiền ứng theo từng người).
- **Người tham gia**: tick chọn ai chịu khoản này.
- **Cách chia**: Chia đều / Theo số tiền / Phần trăm / Số suất.
  Tổng phần chia luôn = tổng tiền (phần dư phân deterministic).
- **Sửa**: người tạo hoặc trưởng nhóm. **Xóa**: soft-delete, ghi audit log.

#### Quỹ chung
- **Quỹ**: tạo quỹ (tên + mục tiêu ₫), đóng góp, chi từ quỹ (ghi người chi,
  người hưởng, ghi chú). Hiển thị đã đóng / đã chi / số dư / ai chưa đóng.

#### Công nợ & thanh toán VietQR
- **Công nợ**: số dư từng người (dương = được nhận, âm = phải trả),
  **gợi ý thanh toán ít lần chuyển nhất** (thuật toán rút gọn nợ).
- Người được nhận khai báo **thông tin nhận tiền** (ngân hàng + STK + tên CH)
  ngay trong trang Công nợ → người trả thấy **mã VietQR** đúng số tiền +
  nội dung chuyển khoản, quét bằng app ngân hàng.
- Người trả bấm **"Tôi đã chuyển"** → tạo payment `pending` → người nhận
  bấm **Nhận** (xác nhận) thì nợ mới được trừ; có thể **Từ chối**.

#### Ngân sách nhóm, báo cáo, nhật ký
- **Ngân sách**: đặt hạn mức tháng cho nhóm (tổng chi nhóm).
- **Nhật ký**: mọi thao tác thêm/sửa/xóa chi, đổi vai trò, mời/thu hồi mã
  đều ghi actor + thời gian.
- Mọi trang nhóm **đồng bộ realtime** (Supabase Realtime).

#### Phần chi nhóm trong báo cáo cá nhân
- Khoản chi nhóm ghi vào `transactions` cá nhân với `group_id` +
  `group_expense_id`: mỗi người chỉ thấy **phần mình chịu**, không tính
  trùng tiền ứng trước hay tiền được trả lại.

### Tiện ích (Giai đoạn 3) — vào từ Cài đặt → Tiện ích

#### Khoản định kỳ & nhắc hạn
- **Cài đặt → Tiện ích → Khoản định kỳ → +**: chọn Chi/Thu, số tiền, danh mục,
  ví, tần suất (tuần/tháng/năm), ngày trong tháng (nếu hàng tháng), ghi chú.
- App **tự ghi giao dịch** khi bạn mở app và kỳ đã đến (tối đa 1 lần/ngày
  tự động + nút "Chạy ngay" để chạy thủ công). Khoản trễ nhiều kỳ sẽ ghi
  bù từng kỳ (tối đa 60 kỳ/quy tắc).
- Nút **Tạm dừng** ngừng ghi mới; **Xóa** chỉ xóa quy tắc, giao dịch đã ghi giữ nguyên.
- Ngày 31 hàng tháng tự động kep về ngày cuối tháng ngắn (VD: 31/1 → 28/2 → 31/3).

#### Mục tiêu tiết kiệm
- **Tiện ích → Mục tiêu tiết kiệm → +**: tên, số tiền mục tiêu, hạn (tùy chọn),
  icon/màu. Nút **Nạp tiền** / **Rút** cập nhật số đã tiết kiệm (qua RPC,
  không cho rút vượt số hiện có). Thanh tiến độ % + **pháo giấy** khi đạt 100%.
- Lưu ý: mục tiêu là "sổ theo dõi" — tiền vẫn nằm trong ví của bạn,
  app không tự trừ ví khi nạp mục tiêu.

#### Sổ vay / cho vay
- **Tiện ích → Sổ vay/cho vay → +**: tên người, **Tôi cho vay** hay **Tôi đi vay**,
  số tiền gốc, hạn trả, ghi chú, và **Chọn ví** (tùy chọn).
- **Ví chỉ là nhãn theo dõi**: gắn ví KHÔNG trừ số dư ví và KHÔNG tạo giao
  dịch chi; khi thu nợ cũng KHÔNG cộng vào số dư ví.
- **Ghi nhận trả**: nhập số tiền vừa thu/trả + ngày thu → tự trừ vào số còn
  lại, đủ thì tự đánh dấu **Đã tất toán**. Không cho nhập quá số còn lại.
  Mỗi lần thu được **lưu lịch sử** (số tiền, ngày) — xem lại trong form ghi
  nhận hoặc trong chi tiết ví.
- **Khoản cũ chưa có ví** vẫn hiển thị bình thường; trên mỗi khoản "cho vay"
  có ô **Chọn ví** để gán sau.
- **Xem ví**: ở trang **Tổng quan**, bấm vào một thẻ ví → mở chi tiết gồm số
  dư hiện tại và mục **"Đang cho vay"**: tổng còn phải thu + từng khoản
  (tên người, gốc, đã thu, còn lại, hạn, lịch sử thu). Mỗi khoản có 2 nút:
  - **Thu đủ**: hỏi xác nhận → đánh dấu "Đã tất toán".
  - **Thu một phần**: nhập số tiền đã thu, app hiện ngay số nợ còn lại trước
    khi lưu; tự chặn khi nhập quá số còn lại.
- Tổng quan đầu trang sổ: tổng đang cho vay (phải thu) / đang vay (phải trả).

#### Gợi ý danh mục (AI-lite, offline)
- Khi nhập **ghi chú** ở form giao dịch, app tự gợi ý danh mục theo từ khóa
  (VD: "com trua" → Ăn uống, "xang" → Đi lại). Chạm vào gợi ý để chọn —
  bạn luôn xác nhận trước khi lưu. Không cần API key, chạy hoàn toàn offline.

#### Nhập CSV
- **Tiện ích → Nhập CSV**: tải **file mẫu**, điền dữ liệu, chọn file →
  xem trước các dòng hợp lệ/lỗi → **Nhập**. Định dạng cột:
  `Ngay,Loai,So_tien,Danh_muc,Vi,Vi_den,Ghi_chu`
  (ngày dd/mm/yyyy, loại Chi/Thu/Chuyen, danh mục & ví khớp theo tên,
  không phân biệt hoa thường/dấu).

#### Xuất dữ liệu
- **Cài đặt → Dữ liệu**: **CSV** (tương thích Excel/Google Sheets),
  **Excel .xls**, **PDF** (mở hộp thoại in → "Save as PDF").

#### Offline
- Mất mạng vẫn **ghi được giao dịch mới**: app xếp vào hàng đợi localStorage,
  hiện thông báo "Đã lưu offline", tự **đồng bộ** khi có mạng lại
  (sự kiện `online` + mỗi lần mở app). Giao dịch offline chưa có ảnh hóa đơn.

#### Chế độ tối & animation
- Sáng/Tối ở Cài đặt (tự nhớ lựa chọn). Số dư chạy tăng dần, sheet trượt
  từ dưới, hiệu ứng 150–300ms, tôn trọng "giảm chuyển động" của hệ điều hành.

### Giao diện & hiệu ứng
- **Màu chủ đạo** (Cài đặt → Giao diện): **Tím / Lá / Biển** (gốc) +
  **🌸 Sakura Nhật Bản** (ảnh nền Phú Sĩ + cành hoa, hoa rơi từ cành trái),
  **🍂 Rừng Thu** (ảnh nền rừng lá đỏ/cam/vàng, lá rơi từ tán cây),
  **❄ Mùa Đông** (ảnh cực quang + rừng tuyết, 2 bản ảnh nhẹ cho mobile/desktop,
  lớp cực quang trôi rất nhẹ). Mỗi theme có biến thể Sáng/Tối riêng.
- **Hiệu ứng mùa** (Cài đặt → Giao diện): **Tắt / ❄ Tuyết rơi / 🍂 Lá mùa thu /
  🌧 Mưa rơi / 🌸 Hoa anh đào**, mỗi loại 3 mức **Ít / Vừa / Nhiều** — độc lập
  với theme màu, tự nhớ lựa chọn.
  - Hiệu ứng chạy trên canvas phủ màn hình, **không cản bấm**; hạt/giọt/hoa
    có thể **đọng nhẹ trên mép trên nút** (đúng theo bo góc), bấm hoặc rê chuột
    thì văng/rơi tiếp; lá và hoa đọng sẽ bị **cơn gió mạnh cuốn đi**.
  - Mưa: 3 lớp độ sâu, vỡ tóe khi chạm nút/đáy màn hình, gợn nước + giọt
    nước đọng trượt về góc nút. Gió thổi nghiêng, thỉnh thoảng có cơn gió
    mạnh, **vòi xoáy** cuốn lá bay vòng; vuốt chuột nhanh tạo gió cục bộ.
  - Hoa anh đào: cánh vẽ Bezier có khía chữ V, chuyển màu hồng đậm→trắng,
    thỉnh thoảng có bông 5 cánh nhụy vàng; rơi chậm, lật 3D, đung đưa.
  - Tự giảm số hạt khi máy chậm, giảm một nửa trên điện thoại, dừng khi
    chuyển tab, tắt hẳn khi máy bật "giảm chuyển động".
- **Chó vàng** (Cài đặt → Giao diện): công tắc riêng, chạy được cùng hiệu ứng
  mùa. Chó con vàng mập tròn đi trên mép các nút/thẻ, nhảy giữa các nút,
  tự rơi khi nút biến mất; **bấm vào chó** → nhảy vui. Tự tắt khi máy bật
  "giảm chuyển động".
- **Liquid Glass**: kính mờ cho thẻ/nút, vẫn tương thích mọi theme + hiệu ứng.

### Hồ sơ người dùng
- **Cài đặt → Hồ sơ**: tên hiển thị (≤50 ký tự), ảnh đại diện (crop 1:1 →
  512×512), ảnh bìa (crop 3:1 → 1500×500, có gợi ý vùng avatar đè), ghi chú
  (≤100 ký tự), giới thiệu (≤500 ký tự). Ảnh chỉ nhận JPG/PNG/WebP ≤5MB,
  tự nén WebP sau khi cắt; Hủy giữ ảnh cũ.
- **Xem hồ sơ**: bấm avatar/tên của mình (góc app, sidebar) hoặc avatar/tên
  thành viên trong nhóm (trang Thành viên, chồng avatar đầu nhóm). Chỉ hiện
  ảnh bìa, avatar, tên, ghi chú, giới thiệu — không hiện email/số dư/giao dịch.
- Đổi tên sẽ đồng bộ sang tên hiển thị trong các nhóm đang tham gia.
- Ảnh lưu bucket `avatars` private, path `<user_id>/...`; chỉ chủ upload/xóa,
  người cùng nhóm xem được (signed URL). "Xóa toàn bộ dữ liệu" xóa cả ảnh.

### Cài đặt
- Đổi tên hiển thị, giao diện **Sáng/Tối**, màu chủ đạo **6 theme**
  (Tím/Lá/Biển/Sakura/Rừng Thu/Mùa Đông), hiệu ứng **mùa** (Tắt/Tuyết/Lá/
  Mưa/Hoa anh đào × 3 mức), **Chó vàng**, **Liquid Glass**, hướng dẫn
  **cài PWA**, quản lý ví (thêm/sửa/lưu trữ), xuất **CSV/Excel/PDF**,
  **xóa toàn bộ dữ liệu** (gồm cả định kỳ, mục tiêu, sổ vay + lịch sử thu,
  hồ sơ & ảnh).

### PWA — cài ra màn hình chính
- **Android/Chrome**: menu ⋮ → "Cài đặt ứng dụng" / "Thêm vào MH chính".
- **iPhone/Safari**: nút Chia sẻ → "Thêm vào MH chính".
- App chạy được offline ở mức xem cache; cần mạng để đồng bộ dữ liệu.

---

## 3. Quy tắc tính tiền
- Mọi số tiền là **số nguyên VND**, không dùng số thực.
- Chia lẻ: phần dư phân lần lượt +1đ theo thứ tự cố định → tổng luôn khớp.
- Unit test: `src/lib/money.test.ts`, `debt.test.ts`, `budget.test.ts`,
  `group.test.ts`, `phase3.test.ts` (định kỳ, sổ vay, CSV, gợi ý) — 51 test.
- Ràng buộc server-side (RPC + RLS): nhóm ≤ 10 người, tổng shares = tổng
  tiền, không xóa thành viên còn nợ, payment pending→confirmed mới trừ nợ,
  mục tiêu không rút âm, sổ vay tự tất toán khi remaining = 0.

## 4. Bảo mật
- RLS trên mọi bảng: ví/giao dịch/ngân sách/định kỳ/mục tiêu/sổ vay chỉ chủ
  nhân thấy; dữ liệu nhóm chỉ thành viên thấy; danh mục hệ thống đọc chung.
- Ảnh hóa đơn: bucket `receipts` private, path `user_id/...`, RLS storage.
- Không có secret nào trong code client; chỉ dùng anon key.
- Tải dữ liệu: nút Xuất CSV; xóa dữ liệu: Cài đặt → Xóa toàn bộ dữ liệu.

## 5. Cấu trúc thư mục
```
src/
  app/(auth)/        login, register, forgot, reset-password
  app/(app)/         overview, transactions, groups(+[id]: expenses,
                    members, debts, funds, budget, audit), reports, settings,
                    recurring, goals, ledger, import
  app/invite/[code]/  trang nhan loi moi nhom (deep-link)
  components/        AppShell, BackgroundTasks (recurring+offline), ui,
                    Charts, TransactionForm, GroupShell, GroupExpenseForm,
                    ThemeScript, SW
  lib/               money, debt, budget, group, vietqr, recurring, ledger,
                    csv, suggest, offlineQueue (+test), types, utils,
                    supabase, useFinance, useGroupData
supabase/
  migrations/0001_init.sql   schema + RLS + storage (GĐ1)
  migrations/0002_groups.sql schema nhóm + RPC + RLS (GĐ2)
  migrations/0003_phase3.sql định kỳ + mục tiêu + sổ vay + RPC (GĐ3)
  migrations/0004_profile.sql hồ sơ: avatar/cover/quote/about + bucket avatars + RLS
  seed.sql                   danh muc he thong
  seed-demo.sql              du lieu mau: 1 nhom 4 nguoi co khoan chi
scripts/gen-icons.mjs        sinh icon PWA
public/             manifest.webmanifest, sw.js, icons/
tests:               src/lib/*.test.ts (vitest)
```

## 6. Lộ trình
- **GĐ1**: auth, ví, giao dịch, danh mục, ngân sách, tổng quan/báo cáo, PWA.
- **GĐ2**: nhóm 2–10 người, mời link/mã QR có hạn, chia chi
  (đều/tiền/%/suất), quỹ chung, công nợ + gợi ý trả ít lần, VietQR,
  ngân sách nhóm, nhật ký, realtime.
- **GĐ3 (hiện tại)**: khoản định kỳ tự ghi, mục tiêu tiết kiệm + confetti,
  sổ vay/cho vay, nhập CSV (xem trước + bỏ dòng lỗi), xuất CSV/Excel/PDF,
  offline queue tự đồng bộ, gợi ý danh mục theo ghi chú, chế độ tối.
- **Tương lai / tùy chọn**: đọc hóa đơn bằng AI/OCR (cần API key ngoài —
  hiện chỉ có gợi ý danh mục offline), liên kết ngân hàng tự động,
  thông báo đẩy (push notification) cho nhắc hạn.
