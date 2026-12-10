# NewsUp — Hệ thống Cổng Tin tức Điện tử & Quản trị CMS

**NewsUp** là hệ thống cổng tin tức điện tử hoàn chỉnh xây dựng theo kiến trúc **3 tầng tách biệt** (**Laravel 12 REST API** + **Next.js 16 User Portal** + **React 19 Vite Admin CMS**), sử dụng **MySQL/MariaDB (`newsup_db`)**, **Redis** (cache & bộ đệm lượt xem), **Laravel Reverb WebSocket** (chat hỗ trợ thời gian thực) và **Meilisearch** (tìm kiếm tiếng Việt kèm fallback MySQL).

---

## 1. Tính năng nổi bật

### Cổng độc giả (`frontend-user`)
- **Giao diện báo chí hiện đại & tối ưu tốc độ:** Xây dựng theo đặc tả [DESIGN.md](./DESIGN.md) và bộ quy chuẩn [design-system/newsup/MASTER.md](./design-system/newsup/MASTER.md); hiệu ứng chuyển trang mượt, thanh menu tối đa 5 chuyên mục gốc kèm nút trượt `‹` / `›`, menu thả xuống chuyên mục con mượt mà (hỗ trợ `:hover` & `:focus-within`), trang `/gioi-thieu`, hỗ trợ **SSG/ISR** (`revalidate = 60` + `/api/revalidate`), `generateStaticParams` tuần tự (`staticGenerationMaxConcurrency: 1`) và tải ảnh `fetchPriority="high"` / `loading="lazy"`.
- **Hệ thống chuyên mục đa cấp (6 chuyên mục gốc + 12 chuyên mục con):** Thời sự (*Pháp luật, Dân sinh*), Thế giới (*Quân sự, Kinh tế thế giới*), Kinh doanh (*Bất động sản, Chứng khoán*), Công nghệ (*Khoa học, Sản phẩm số*), Thể thao (*Bóng đá Việt Nam, Bóng đá Quốc tế*), Du lịch (*Khám phá, Ẩm thực - Điểm đến*).
- **Chống mất ảnh & chống tràn khung bài viết:** Thành phần `<SafeImg />` (`referrerPolicy="no-referrer"` + SVG fallback tự động) kết hợp `enhanceArticleHtml` và CSS `.article-rte` giữ ảnh, bảng biểu, video/iframe hiển thị trọn vẹn trong khung ở mọi kích thước màn hình.
- **Trang chủ & Tin mới nhất:** Khối Hero (`8/4`: 5 slide + 2 bài phụ), khối **Tin mới nhất** ngay dưới Hero (kèm trang `/tin-moi`), các phân khu chuyên mục (lưới 4 cột, bất đối xứng `1+4`, danh sách dọc cột trái, lưới 2 cột), Sidebar `Tin hot`, tab `ĐỌC NHIỀU | MỚI NHẤT`, banner quảng cáo 2×2 và đăng ký bản tin Newsletter.
- **Tìm kiếm tức thì & toàn trang:** Ô tìm kiếm ở header hiện dropdown gợi ý bài viết trùng từ khóa ngay khi gõ (highlight tiếng Việt có dấu/không dấu), kết hợp trang `/search` dùng **Meilisearch** và tự động fallback sang MySQL xếp hạng khi Meilisearch tắt.
- **Tài khoản, Bảo mật & Cookie chuẩn thương mại:**
  - Xác thực bằng cookie **`HttpOnly`** thời hạn 1 ngày (`1440` phút) kèm cookie dấu hiệu phiên (`newsup_user_logged_in`) tránh request thừa.
  - Hỗ trợ đăng nhập **Google & Facebook OAuth** (`Socialite`), **Google reCAPTCHA v2** ở đăng nhập / đăng ký / bình luận khách, trang Quên mật khẩu tách riêng (`/account/forgot-password`), và ràng buộc số điện thoại chuẩn **10 chữ số bắt đầu bằng `0`**.
  - Bảng **Cookie Consent** (chỉ lưu cookie chức năng/thống kê khi người dùng đồng ý, kèm nút **Cài đặt Cookie** ở Footer).
- **Chat hỗ trợ trực tuyến (Realtime WebSocket):** Trao đổi 2 chiều chữ & hình ảnh (chọn file hoặc dán ảnh) qua Laravel Reverb, hiển thị số tin chưa đọc trên nút chat nổi.

### Hệ thống Quản trị CMS (`frontend-admin`)
- **Phân quyền động RBAC 5 hành động:** Tách biệt tài khoản quản trị (`admin`) và độc giả (`members`), phân quyền theo ma trận `manage / add / edit / del / update`, hỗ trợ cookie `HttpOnly` (`newsup_cms_token`) và Google reCAPTCHA v2 khi đăng nhập.
- **Quản lý Bài viết, Vị trí hiển thị & Media:**
  - Sơ đồ **Phân khu hiển thị** (`PlacementWorkspace`) đồng bộ 1:1 với 6 tầng giao diện trang chủ thực tế (ghim 7 vị trí Hero, Tin Hot, lưới 4 cột, bất đối xứng `1+4`, danh sách dọc, mục thêm 2 cột), xem trước theo từng trang chuyên mục cha/con, đổi logo ở Banner quảng cáo và cấu hình Footer.
  - Trình soạn thảo bài viết (`.cms-rte-body`) chống tràn khung, tích hợp chỉnh kích thước/căn lề ảnh và **Trình chỉnh sửa ảnh** (cắt, xoay, lật, làm nét, chọn định dạng).
- **Chuẩn hóa HTML & Tự động lấy tin từ nguồn khác (`/rss-sources`):**
  - Hỗ trợ **RSS 2.0 / Atom** với **20 nguồn gợi ý sẵn** (VnExpress, Tuổi Trẻ, Thanh Niên, Dân Trí cho cả chuyên mục gốc lẫn chuyên mục con) hoặc thêm URL tùy chỉnh; tự động làm sạch wrapper crawler (`<picture>`, `.fig-picture`, `position: absolute`, nâng ảnh lazy `/thumb_w/30/` → `/thumb_w/990/`), chống SSRF và chống trùng qua `source_hash` (SHA-256).
  - Bấm lấy ngay trên CMS hoặc chạy tự động mỗi **15 phút** qua `php artisan news:fetch-rss` (`schedule:work`).
- **Kiểm duyệt & Tin nhắn hỗ trợ realtime:** Quản lý Chuyên mục đa cấp (hiển thị cây cha → con thống nhất), Thẻ, Bình luận, Banner, Độc giả, Nhân sự, Newsletter, Nhật ký kiểm toán (`adminlogs`) và **Tin nhắn hỗ trợ** (`/chats`) có **badge đỏ báo số tin chưa đọc realtime** ngay trên thanh sidebar.

---

## 2. Công nghệ sử dụng

| Thành phần | Công nghệ & Phiên bản |
|---|---|
| **Backend API** | PHP `8.2+`, Laravel `12`, Laravel Sanctum `4`, Laravel Reverb, Laravel Scout, `predis/predis`, `laravel/socialite`, `meilisearch/meilisearch-php` |
| **User Portal** | Next.js `16.4.6` (App Router, Turbopack, ISR/SSG), React `19`, TypeScript `5`, Tailwind CSS `4`, `laravel-echo` + `pusher-js` |
| **Admin CMS** | React `19`, Vite `8`, TypeScript, React Router `7`, Lucide React, `laravel-echo` + `pusher-js`, Oxlint |
| **CSDL & Bộ đệm** | MySQL / MariaDB (`newsup_db`, 27 bảng, `InnoDB`, `utf8mb4_unicode_ci`) + Redis (`CACHE_STORE=redis`, đếm view đệm qua Redis) |
| **Tìm kiếm** | Meilisearch (`v1.12` qua Docker Compose) + MySQL `FULLTEXT` / Ranked fallback |
| **Gửi Email** | Laravel Mail SMTP (tương thích Mailtrap / Gmail SMTP) |

---

## 3. Cấu trúc thư mục

```text
news/
├── backend/                     # Laravel 12 REST API (:8000) & Reverb WebSocket (:8080)
│   ├── app/
│   │   ├── Events/              # SupportChatUpdated (broadcast WebSocket)
│   │   ├── Http/Controllers/Api/V1/
│   │   │   ├── Admin/           # API CMS (Bài viết, RSS, Chat, RBAC, Media, Cài đặt...)
│   │   │   ├── AuthController.php
│   │   │   ├── PublicPortalController.php
│   │   │   └── SupportChatController.php
│   │   ├── Http/Middleware/     # AttachCookieBearerToken, EnsureAdminHasPermission, InvalidatePortalCache
│   │   ├── Models/              # Article (+Searchable), RssSource, Admin, Member, Role...
│   │   └── Support/             # ArticleSearchHelper, ArticleViewCounter, ContentHelper, PortalCache, RecaptchaVerifier, RssImporter
│   ├── config/                  # broadcasting.php, reverb.php, scout.php, sanctum.php, services.php...
│   ├── database/migrations/     # Laravel migrations (tokens, social auth, indexes, rss_sources)
│   ├── routes/                  # api.php, channels.php, console.php (scheduler)
│   ├── tests/Feature/           # Bộ kiểm thử tự động (Auth/RBAC, CMS, Public, Chat, Enterprise, RSS)
│   └── .env.example
├── frontend-user/               # Cổng độc giả Next.js App Router (:3000)
│   ├── public/images/           # Tài nguyên ảnh tĩnh & logo mặc định
│   └── src/
│       ├── app/                 # Trang chủ, /tin-moi, /gioi-thieu, /[slug], /bai-viet/[slug], /chuyen-muc/[slug], /search, /tag/[slug], /account/*, /api/revalidate
│       ├── components/          # SiteHeader, SafeImg, HeaderSearch, HeroSection, HomeSections, CategoryPageView, ArticleDetailView, CookieConsent, SupportChatWidget...
│       └── lib/                 # api.ts, auth-context.tsx, settings-context.tsx, cookies.ts, echo.ts, types.ts
├── frontend-admin/              # Trang quản trị CMS React + Vite (:5173)
│   └── src/
│       ├── components/          # AdminLayout, RichArticleEditor, ImageEditorModal, PlacementWorkspace, RecaptchaBox...
│       ├── pages/               # DashboardPage, ArticlesPage, RssSourcesPage, ChatsPage, UsersPage, MembersPage, RolesPage...
│       └── lib/                 # api.ts, auth.tsx, echo.ts, types.ts
├── database/
│   ├── migrations/              # 001 → 014 SQL tạo lược đồ & tối ưu chỉ mục
│   └── seeds/                   # 002_seed_newsup_data.sql (dữ liệu mẫu chuẩn NewsUp)
├── design-system/               # Design tokens & tài liệu UI/UX NewsUp
├── docs/                        # Tài liệu phân tích nghiệp vụ, ERD & báo cáo
├── docker-compose.yml           # Dịch vụ Meilisearch (:7700) & Redis (:6379)
├── DESIGN.md                    # Đặc tả giao diện NewsUp
└── AGENTS.md                    # Quy chuẩn phát triển dự án
```

---

## 4. Hướng dẫn cài đặt & khởi chạy chi tiết

### Bước 1: Yêu cầu môi trường
- **PHP** `>= 8.2` (khuyến nghị **XAMPP** gồm Apache + MySQL/MariaDB) với các extension `pdo_mysql`, `mbstring`, `fileinfo`, `simplexml`, `dom`, `curl`, `zip`.
- **Composer** `>= 2.x`
- **Node.js** `>= 20.x` và `npm`
- **Redis** (`6379`) và *(tùy chọn)* **Docker Desktop** để chạy Redis + Meilisearch (`7700`).

### Bước 2: Clone mã nguồn
```bash
git clone https://github.com/NguyenKhoa206/news.git
cd news
```

### Bước 3: Khởi tạo cơ sở dữ liệu MySQL (`newsup_db`)
1. Bật **MySQL** trong XAMPP (cổng `3306`).
2. Tạo database `newsup_db` (`utf8mb4_unicode_ci`) và import SQL theo thứ tự:
   ```powershell
   C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE IF NOT EXISTS newsup_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/001_init_newsup_schema.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/seeds/002_seed_newsup_data.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/010_article_category_order.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/011_article_hot_order.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/012_support_chats.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/013_support_message_image.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/014_performance_indexes.sql
   ```
   *(Nếu nâng cấp từ bản cũ hơn, chạy thêm `003` → `009` trước `010` → `014`.)*

### Bước 4: Khởi chạy Redis & Meilisearch (Docker Compose)
```powershell
docker compose up -d
```
*(Nếu chạy bản Redis/Meilisearch cài trực tiếp trên Windows, đảm bảo Redis lắng nghe cổng `6379` và Meilisearch lắng nghe cổng `7700`.)*

### Bước 5: Cài đặt & chạy Backend (`:8000`), Reverb (`:8080`) và Scheduler
```powershell
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan storage:link
php artisan migrate --path=database/migrations/2026_12_08_000001_add_social_auth_columns_to_members_table.php --force
php artisan migrate --path=database/migrations/2026_12_10_000002_create_rss_sources_table.php --force
```
Cập nhật các khóa cấu hình trong `backend/.env` (MySQL, Redis, Reverb, Mailtrap, Google/Facebook OAuth, Google reCAPTCHA v2, `FRONTEND_REVALIDATE_SECRET`) rồi chạy đồng bộ Meilisearch (nếu bật Meilisearch):
```powershell
php artisan config:clear
php artisan scout:sync-index-settings
php artisan scout:import "App\Models\Article"
```
Mở 3 tiến trình cho Backend (hoặc tab terminal riêng):
```powershell
# 1. API Server (:8000)
php artisan serve --host=127.0.0.1 --port=8000

# 2. Reverb WebSocket Server (:8080) cho Chat realtime
php artisan reverb:start --host=127.0.0.1 --port=8080

# 3. Scheduler chạy nền (xả view Redis mỗi phút & lấy tin RSS mỗi 15 phút)
php artisan schedule:work
```

### Bước 6: Cài đặt & chạy Frontend Độc giả (`:3000`)
```powershell
cd frontend-user
npm install
npm run build
npm run start
```
*(Khi phát triển có thể dùng `npm run dev -- -H 0.0.0.0 -p 3000`.)*  
Truy cập cổng độc giả tại: `http://localhost:3000`

### Bước 7: Cài đặt & chạy Frontend Admin CMS (`:5173`)
```powershell
cd frontend-admin
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```
Truy cập trang quản trị CMS tại: `http://localhost:5173`

---

## 5. Tài khoản mẫu mặc định (sau khi seed)

| Khu vực | Vai trò | Email | Mật khẩu mặc định |
|---|---|---|---|
| **Admin CMS** (`:5173`) | Quản trị viên (`admin`) | `avent.team@newsup.local` | `Newsup@2026` |
| **Admin CMS** (`:5173`) | Biên tập viên (`editor`) | `nguyen.dinh@newsup.local` | `Editor@2026` |
| **Admin CMS** (`:5173`) | Tác giả (`author`) | `nguyen.tung@newsup.local` | `Author@2026` |
| **Cổng Độc giả** (`:3000`) | Thành viên (`members`) | `reader@newsup.local` | `Reader@2026` |

---

## 6. Kiểm thử & Build kiểm chứng

- **Backend** (yêu cầu database test `newsup_test` có cùng cấu trúc `newsup_db`; hiện đạt **33 passed / 558 assertions**):
  ```powershell
  cd backend
  php artisan test --compact
  ```
- **Frontend Độc giả:**
  ```powershell
  cd frontend-user
  npm run lint
  npm run build
  ```
- **Frontend Admin CMS:**
  ```powershell
  cd frontend-admin
  npm run lint
  npm run build
  ```
