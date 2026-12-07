# NewsUp — Cổng Thông tin Điện tử & Hệ thống Quản trị CMS

**NewsUp** là hệ thống cổng tin tức điện tử hoàn chỉnh xây dựng theo kiến trúc **3 tầng tách biệt** (**Laravel REST API** + **Next.js User Portal** + **React Vite Admin CMS**), sử dụng cơ sở dữ liệu **25 bảng MySQL/MariaDB (`newsup_db`)** chuẩn hóa kết hợp **Meilisearch** cho tìm kiếm tiếng Việt nhanh và chính xác.

---

## 1. Tính năng nổi bật

### Cổng độc giả (`frontend-user`)
- **Giao diện chuẩn báo chí NewsUp** (Desktop & Mobile responsive theo [DESIGN.md](./DESIGN.md)), thanh menu giới hạn tối đa 6 thẻ kèm nút điều hướng `‹` / `›` khi có thêm chuyên mục.
- **Trang chủ đa phân khu:** Khối Hero (`8/4`: 5 slide + 2 bài phụ), các chuyên mục dạng lưới 4 cột / bất đối xứng `1+4` / danh sách dọc, Sidebar `Tin hot`, tab `ĐỌC NHIỀU | MỚI NHẤT`, quảng cáo 2×2, Video YouTube và đăng ký bản tin (Newsletter).
- **Tìm kiếm thông minh:** Tích hợp **Meilisearch** (hỗ trợ tiếng Việt không dấu gồm cả `đ → d`, tìm đa từ không liền kề, dung sai chính tả) và tự động **fallback sang MySQL xếp hạng** nếu Meilisearch tạm tắt.
- **Tài khoản & Tương tác:** Đăng ký, đăng nhập, quên mật khẩu (OTP), bình luận bài viết (thành viên & khách, hỗ trợ trả lời lồng nhau), **Chat hỗ trợ trực tuyến** có gửi/dán ảnh trực tiếp và tự động khóa nhập liệu khi Quản trị viên đóng hội thoại.

### Hệ thống Quản trị CMS (`frontend-admin`)
- **Phân quyền động RBAC 5 hành động:** Tách hoàn toàn tài khoản nhân sự (`admin`) và độc giả (`members`), quản lý vai trò theo ma trận `manage / add / edit / del / update` (65 quyền trên 13 module) và điều khiển Sidebar từ CSDL.
- **Quản lý Bài viết & Vị trí hiển thị:**
  - Sơ đồ trực quan **Phân khu hiển thị** (ghim/đổi chỗ Hero 7 ô, Tin Hot, thứ tự bài trong chuyên mục, đổi logo & cấu hình Footer) kèm **thanh tìm kiếm dùng chung** ngay trên cả 2 tab.
  - Tự động lấy ngày giờ hiện tại khi xuất bản, tự ghim bài vừa đăng lên đầu bảng danh sách kèm nút xem ngay trên Web.
  - **Trình soạn thảo bài báo & Trình chỉnh sửa ảnh tích hợp:** Chỉnh kích thước hiển thị ảnh trực tiếp trong bài (`Gốc`, `25%–100%`, `±50px`, nhập `px`/`%`, căn lề) và mở **Trình chỉnh sửa ảnh (Cắt / Xoay / Lật / Kích thước xuất / Định dạng WebP–PNG–JPG / Làm nét nhẹ)** dùng chung cho cả ảnh đại diện lẫn ảnh trong nội dung bài.
- **Kiểm duyệt & Vận hành:** Quản lý Chuyên mục đa cấp (chống vòng lặp & chặn xóa khi còn bài), Thẻ, Bình luận (tự đồng bộ `comment_count`), Banner quảng cáo, Độc giả, Nhân sự, Phòng ban, Thư viện Media, Bản tin Newsletter (tự động gửi email thông báo khi xuất bản bài mới), **Tin nhắn hỗ trợ** (gửi/xem ảnh 2 chiều, đóng/mở hội thoại) và Nhật ký kiểm toán (`adminlogs`).

---

## 2. Công nghệ sử dụng

| Thành phần | Công nghệ & Phiên bản |
|---|---|
| **Backend API** | PHP `8.2+`, Laravel `12`, Laravel Sanctum `4` (đa hình `Admin` & `Member`), Laravel Scout `11`, `meilisearch/meilisearch-php` |
| **User Portal** | Next.js `16.4.6` (App Router, Turbopack), React `19`, TypeScript `5`, Tailwind CSS `4` |
| **Admin CMS** | React `19`, Vite `8`, TypeScript, React Router `7`, Lucide React, Oxlint |
| **Cơ sở dữ liệu** | MySQL / MariaDB (XAMPP, 25 bảng, `InnoDB`, `utf8mb4_unicode_ci`) |
| **Tìm kiếm** | Meilisearch (`v1.12+` qua Docker Compose hoặc bản native Windows) + MySQL `FULLTEXT` / Ranked fallback |
| **Gửi Email** | Laravel Mail SMTP (tương thích Mailtrap / Gmail SMTP) |

---

## 3. Cấu trúc thư mục

```text
news/
├── backend/                     # Laravel REST API (:8000)
│   ├── app/
│   │   ├── Http/Controllers/Api/V1/
│   │   │   ├── Admin/           # API CMS (Bài viết, Chuyên mục, RBAC, Chat, Media, Cài đặt...)
│   │   │   ├── AuthController.php
│   │   │   ├── PublicPortalController.php
│   │   │   └── SupportChatController.php
│   │   ├── Models/              # Eloquent Models (Article + Searchable, Admin, Member, Role...)
│   │   └── Support/             # ContentHelper, ArticleSearchHelper, NewsletterMailer
│   ├── config/                  # scout.php, sanctum.php, cors.php...
│   ├── routes/api.php           # Toàn bộ route /api/v1/*
│   ├── tests/Feature/           # 23 bộ kiểm thử tự động (Auth/RBAC, CMS, Public, Chat, Enterprise)
│   └── .env.example
├── frontend-user/               # Cổng độc giả Next.js App Router (:3000)
│   ├── public/images/           # Tài nguyên ảnh tĩnh & logo mặc định
│   └── src/
│       ├── app/                 # Trang chủ, Chuyên mục, Chi tiết bài, Tìm kiếm, Thẻ, Tài khoản
│       ├── components/          # SiteHeader, HeroSection, HomeSections, SupportChatWidget...
│       └── lib/                 # API client, AuthContext, SettingsContext, Types
├── frontend-admin/              # Trang quản trị CMS React + Vite (:5173)
│   └── src/
│       ├── components/          # RichArticleEditor, ImageEditorModal, PlacementWorkspace, AdminLayout...
│       ├── pages/               # Dashboard, ArticlesPage, ArticleFormPage, ChatsPage, RolesPage...
│       └── lib/                 # adminApi, AuthProvider, Types
├── database/
│   ├── migrations/              # 001 → 013 SQL tạo & nâng cấp lược đồ 25 bảng
│   └── seeds/                   # 002_seed_newsup_data.sql (dữ liệu mẫu chuẩn NewsUp)
├── docs/                        # Tài liệu phân tích nghiệp vụ, ERD & báo cáo
├── docker-compose.yml           # Chạy Meilisearch bằng Docker
├── setup-meilisearch.ps1        # Script bật Meilisearch Docker + đồng bộ & import index
├── start-meilisearch.bat        # Script chạy Meilisearch native Windows (không cần Docker)
├── DESIGN.md                    # Đặc tả giao diện & Design Tokens NewsUp
└── AGENTS.md                    # Quy chuẩn phát triển & kiểm chứng dự án
```

---

## 4. Hướng dẫn cài đặt & khởi chạy chi tiết

### Bước 1: Yêu cầu môi trường
- **PHP** `>= 8.2` (khuyến nghị cài sẵn **XAMPP** gồm Apache + MySQL/MariaDB) và bật extension `zip`, `pdo_mysql`, `mbstring`, `fileinfo`.
- **Composer** `>= 2.x`
- **Node.js** `>= 20.x` và `npm`
- *(Tùy chọn)* **Docker Desktop** hoặc file thực thi **Meilisearch** cho Windows để bật tìm kiếm Meilisearch (nếu chưa bật, hệ thống vẫn chạy ổn định nhờ fallback MySQL).

### Bước 2: Clone mã nguồn
```bash
git clone https://github.com/NguyenKhoa206/news.git
cd news
```

### Bước 3: Khởi tạo cơ sở dữ liệu MySQL (`newsup_db`)
1. Mở **XAMPP Control Panel** và bấm **Start** cho **MySQL** (cổng `3306`).
2. Tạo database `newsup_db` (Collation: `utf8mb4_unicode_ci`) qua phpMyAdmin hoặc dòng lệnh:
   ```powershell
   C:\xampp\mysql\bin\mysql.exe -u root -e "CREATE DATABASE IF NOT EXISTS newsup_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
   ```
3. Import lược đồ và dữ liệu mẫu theo đúng thứ tự:
   ```powershell
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/001_init_newsup_schema.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/seeds/002_seed_newsup_data.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/010_article_category_order.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/011_article_hot_order.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/012_support_chats.sql
   C:\xampp\mysql\bin\mysql.exe -u root newsup_db < database/migrations/013_support_message_image.sql
   ```
   *(Nếu nâng cấp từ bản cũ hơn, chạy lần lượt các file `003` → `009` trước khi chạy `010` → `013`.)*

### Bước 4: Cài đặt & chạy Backend API (`:8000`)
```powershell
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan storage:link
```
Cập nhật thông tin kết nối trong `backend/.env`:
```env
APP_URL=http://127.0.0.1:8000
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=newsup_db
DB_USERNAME=root
DB_PASSWORD=

SCOUT_DRIVER=meilisearch
SCOUT_QUEUE=false
MEILISEARCH_HOST=http://127.0.0.1:7700
MEILISEARCH_KEY=newsup_meili_master_key_2026
```
Khởi chạy Backend (hỗ trợ cả Localhost và mạng LAN):
```powershell
php artisan serve --host=0.0.0.0 --port=8000
```

### Bước 5: Cài đặt & đồng bộ Meilisearch (`:7700`)
Chọn **1 trong 2 cách**:

- **Cách A — Chạy trực tiếp trên Windows (không cần Docker):**
  1. Tải file `meilisearch-windows-amd64.exe` từ [Meilisearch GitHub Releases](https://github.com/meilisearch/meilisearch/releases/latest) và đặt vào `tools/meilisearch/meilisearch.exe`.
  2. Chạy file `start-meilisearch.bat` ở thư mục gốc.
- **Cách B — Chạy bằng Docker Compose:**
  ```powershell
  docker compose up -d
  ```

Sau khi Meilisearch chạy tại `http://127.0.0.1:7700`, đồng bộ cấu hình index và nạp bài viết:
```powershell
cd backend
php artisan config:clear
php artisan scout:sync-index-settings
php artisan scout:import "App\Models\Article"
```

### Bước 6: Cài đặt & chạy Frontend Độc giả (`:3000`)
```powershell
cd frontend-user
npm install
npm run dev -- -H 0.0.0.0 -p 3000
```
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

- **Backend (tạo thêm DB `newsup_test` cùng cấu trúc `newsup_db`):**
  ```powershell
  cd backend
  php artisan test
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
