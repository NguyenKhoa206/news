# AGENTS.md — NewsUp News Portal

> Hướng dẫn làm việc cho mọi AI agent và lập trình viên tham gia dự án **NewsUp News Portal** (`d:\Thuctap`). Đọc kỹ file này cùng [DESIGN.md](./DESIGN.md) và [docs/01-phan-tich-nghiep-vu-use-case.md](./docs/01-phan-tich-nghiep-vu-use-case.md) trước khi chỉnh sửa bất kỳ module nào.

---

## 1. Kiến trúc & Ngăn xếp Công nghệ

| Thành phần | Thư mục | Công nghệ | Cổng mặc định (`0.0.0.0`) |
|---|---|---|---|
| **Backend API** | `backend/` | PHP `8.2.12`, Laravel `11` + Sanctum Auth + RBAC | `:8000` |
| **User Portal** | `frontend-user/` | Next.js (App Router, TypeScript, Tailwind CSS) | `:3000` |
| **Admin CMS** | `frontend-admin/` | React.js + Vite + TypeScript + React Router + Tailwind CSS | `:5173` |
| **Database** | `database/` | XAMPP MariaDB / MySQL (`newsup_db`), SQL, `phpMyAdmin` | `:3306` / `:80` |

### Tài liệu Nguồn Sự thật (Source of Truth)
- **Giao diện người dùng (100% Web Match):** [DESIGN.md](./DESIGN.md) — trích xuất trực tiếp từ `https://newsup-theme.mysapo.net/`.
- **Nghiệp vụ & Phân quyền `UC01`–`UC14`:** [docs/01-phan-tich-nghiep-vu-use-case.md](./docs/01-phan-tich-nghiep-vu-use-case.md).
- **Lược đồ & Chỉ mục MySQL:** [docs/02-thiet-ke-erd-mysql.md](./docs/02-thiet-ke-erd-mysql.md) & [database/migrations/001_init_newsup_schema.sql](./database/migrations/001_init_newsup_schema.sql).
- **Dữ liệu chuẩn:** [database/seeds/002_seed_newsup_data.sql](./database/seeds/002_seed_newsup_data.sql).

---

## 2. Quy tắc Bắt buộc (Non-Negotiable Rules)

### A. Không Dữ liệu Giả — Chạy CSDL Thật 100%
- **Cấm** hardcode dữ liệu giả (mock articles, fake JSON, fallback static lists) trong `frontend-user/` hay `frontend-admin/`. Mọi khối trên Trang chủ, Chuyên mục, Chi tiết bài, Video, Tag, Tìm kiếm, Bình luận, Banner, Newsletter và CMS phải đọc/ghi trực tiếp qua Laravel API kết nối MySQL `newsup_db`.
- Không tự ý thêm bài viết, danh mục hay bình luận bịa vào seed; mọi nội dung seed phải là dữ liệu thật của NewsUp, chỉ cập nhật `password_hash` chuẩn `bcrypt` cho tài khoản thật để đăng nhập hoạt động.

### B. Tuân thủ 100% Giao diện Web NewsUp (`frontend-user/`)
- Luôn đọc [DESIGN.md](./DESIGN.md) trước khi tạo/sửa UI độc giả.
- Bảng màu chuẩn web gốc: `#32c997` (accent & hover), `#ffffff` (canvas), `#ebebeb` (lazyload placeholder), `#0c0c0c` (ink), `#2f3e42` (card/footer headings), `#1b1b1b` (summary/`Tin hot`), `#333333` (nav), `#223040` (`ĐỌC THÊM`/`.loadmore`), `#d4d4d4` (ngày đăng trên thẻ), `#e8ecf0` / `#ebebea` / `#f3f3f3` / `#eaebf3` (viền).
- Bo góc **`0px`** thống nhất (trừ dot slider, avatar bình luận/mobile và icon share tròn), font `"Open Sans"` + `"Roboto Condensed"`, container `1200px`.
- Giữ đúng cấu trúc đặc thù từng khối:
  - Header `96px`: logo `NewsUp.` (`118×21px`) + **6 mục menu**, **không** tự thêm ô tìm kiếm trên Header desktop; tìm kiếm đặt tại `/search`.
  - Topbar `.htop` (`52px`): 3 link trái (`TRANG CHỦ`, `TIN TỨC`, `THỂ THAO`) + `Đăng nhập / Đăng ký` (hoặc `Tài khoản / Đăng xuất`) bên phải; loại bỏ `/cart`.
  - Hero: `8/4` (`785×628` + `313.5px × 2`), không scrim CSS, nhãn `.category` chữ `#32c997` không nền, 5 dot trên đỉnh.
  - `Chuyện lạ` (4 cột) và lưới 2 cột Chuyên mục: có badge `#32c997` đè ảnh + hộp `.blog-content` viền `1px solid #e8ecf0`.
  - `Sức mạnh số` & `Du lịch` (`1+4`): không badge, không viền hộp; bài lớn trái hiển thị ngày **trước** tiêu đề.
  - `Thể thao` (danh sách dọc `8/4`): có badge `#32c997`, nút ghép `.more` (`ĐỌC THÊM` | `comment_count`) và nút `.loadmore` toàn chiều rộng.
  - Sidebar Trang chủ: `Tin hot` carousel (8 bài / 2 slide × 4 dòng), Tab `ĐỌC NHIỀU | MỚI NHẤT` (`60px`), `Quảng cáo` 2×2. Sidebar Trang con: Tab `NỔI BẬT | MỚI NHẤT`, `Quảng cáo` 2×2, `Video` YouTube (`370×315`), `Đăng ký nhận tin`.

### C. Bảo vệ CSDL XAMPP & Toàn vẹn Dữ liệu (`backend/`)
- Tuyệt đối **không** xóa hoặc ghi đè các database khác đang có trong `C:\xampp\mysql\data`. Chỉ thao tác trên database `newsup_db`.
- Tuân thủ lược đồ tách tài khoản **`admin`** (Nhân sự CMS) và **`members`** (Độc giả cổng tin), cùng **5 bảng phân quyền động** học theo mô hình `cong_nghe_chinh_nhan`: `roles`, `group_permissions`, `permissions`, `role_permission`, `admin_role` (kèm `personal_access_tokens` đa hình và `password_reset_tokens`).
- Mọi thao tác đa bảng phải bọc trong `DB::transaction(...)`:
  - Lưu/cập nhật bài viết + đồng bộ `article_tags`.
  - Tạo/cập nhật vai trò + đồng bộ `role_permission`; cập nhật nhân sự CMS + đồng bộ `admin_role`.
  - Duyệt/trả lời/ẩn/xóa bình luận + tính lại `articles.comment_count` theo cây bình luận `approved` hiển thị thực tế.
- Kiểm tra vòng lặp cha-con khi sửa `categories.parent_id` và chặn xóa chuyên mục/tác giả (`admin`) đang có bài viết (`ON DELETE RESTRICT`).

### D. Phân quyền Chi tiết (`cong_nghe_chinh_nhan` RBAC) & Bảo mật API
- Public endpoints chỉ trả bài `status = 'published'` thuộc chuyên mục `is_active = 1`.
- Tách hai nhóm tài khoản với Sanctum đa hình:
  - **`Member` (`members`):** Đăng ký/đăng nhập ở cổng độc giả (`/api/v1/auth/*`), sửa hồ sơ, đổi mật khẩu/OTP, gửi và xem bình luận của chính mình (`status === 'active'`). Bị chặn `403` khỏi toàn bộ `/api/v1/admin/*`.
  - **`Admin` (`admin`):** Đăng nhập CMS qua `/api/v1/admin/auth/login` (hoặc `/api/v1/auth/login` trả `account_type = 'admin'`), kiểm tra `admin.status === 'active'` và quyền chi tiết theo slug (`<module>.<action>` với 5 hành động chuẩn `manage`, `add`, `edit`, `del`, `update`) thông qua `admin_role` → `role_permission` → `permissions`.
- Nếu tài khoản `Admin` không có quyền `articles.update` (ví dụ Tác giả), chỉ được xem/tạo/sửa/xóa bài viết nháp của chính mình (`author_id === admin.id && status === 'draft'`); bị chặn `403` nếu gửi `published`/`hidden`/`is_featured`/`is_hot`.
- Không cho phép tự khóa/xóa tài khoản đang đăng nhập hoặc gỡ toàn bộ quyền quản trị viên (`roles.manage` / `admins.manage`) khỏi admin đang `active` cuối cùng; thu hồi Sanctum token ngay khi khóa tài khoản.
- Chống XSS (sanitize nội dung bình luận/HTML nguy hiểm) và SQL Injection (100% Eloquent / query binding).

### E. Cấu hình Localhost + Mạng LAN
- Hỗ trợ chạy đồng thời trên `localhost` và IP LAN của máy chủ (bind `--host 0.0.0.0`).
- CORS Laravel đọc danh sách origin từ `.env` (`FRONTEND_URL`, `ADMIN_URL`, `CORS_ALLOWED_ORIGINS` hỗ trợ wildcard/nhiều IP LAN).
- Ảnh upload lưu tại `backend/storage/app/public/uploads` (qua `php artisan storage:link`), API trả URL ảnh tương thích với origin hiện tại hoặc đường dẫn chuẩn cấu hình qua `.env` để không bị gãy ảnh khi mở từ máy khác trong LAN.

---

## 3. Lệnh Kiểm chứng Bắt buộc trước khi Kết thúc Task

1. **Database (`XAMPP MySQL`):** Xác nhận **23 bảng** + seed thật (`5` chuyên mục, `30` bài viết, `5` banner, `3` vai trò, `3` nhân sự `admin`, `1` độc giả `members`, `65` quyền trong `13` module con / `3` nhóm cha, `0` lệch `comment_count`).
2. **Backend API (`backend/`):** Chạy `php artisan test` — 100% Feature tests pass (Public API, Fulltext/Like search, Comment pending + `comment_count` sync, RBAC 403/200, Upload ảnh, Newsletter upsert).
3. **Frontend Typecheck & Build:**
   - `frontend-user/`: `npm run lint && npm run build` (0 lỗi TypeScript/Next).
   - `frontend-admin/`: `npm run build` (0 lỗi TypeScript/Vite).
4. **Kiểm tra Thực tế trên Trình duyệt (Desktop `1440px` & Mobile `390px`):** Chụp & kiểm tra trực tiếp Trang chủ, Chuyên mục, Chi tiết bài + Bình luận, Tìm kiếm `/search`, Đăng nhập/Đăng ký và luồng tạo/duyệt bài từ React Admin sang Next.js User với MySQL thật.
