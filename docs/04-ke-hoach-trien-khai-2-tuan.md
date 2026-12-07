# 04. Kế hoạch Triển khai Dự án Website Tin tức NewsUp (2 Tuần & Trạng thái Nghiệm thu)

> **Trạng thái hiện tại:** Toàn bộ 5 giai đoạn trong kế hoạch đã được **triển khai hoàn chỉnh** theo kiến trúc CSDL **23 bảng (`newsup_db`)**, tách tài khoản **`admin` / `members`** và **RBAC động 5 hành động (`cong_nghe_chinh_nhan`)**.

**Goal:** Xây dựng hoàn chỉnh hệ thống Cổng Tin tức **NewsUp** gồm trang độc giả (**Next.js**) bám sát 100% giao diện & design system [DESIGN.md](../DESIGN.md), trang quản trị (**React.js + Vite**), API backend (**PHP Laravel 11**) kết nối cơ sở dữ liệu **MySQL/MariaDB trên XAMPP** (`phpMyAdmin`), chạy ổn định qua **localhost + mạng LAN (`0.0.0.0`)**.

**Architecture:** Kiến trúc tách 3 lớp rõ ràng: **Laravel 11 REST API** (PHP `8.2.12`, xác thực **Sanctum đa hình** cho `Admin` & `Member`, kiểm tra quyền chi tiết theo slug `<module>.<action>` bằng middleware `EnsureAdminHasPermission`, kết nối trực tiếp schema **`newsup_db` 23 bảng**) phục vụ đồng thời **Next.js App Router** (SSR/Client tối ưu SEO) và **React.js + Vite SPA** (CMS quản trị với ma trận phân quyền `13 × 5`).

**Tech Stack:**
- **Backend API:** PHP `8.2.12`, Composer, Laravel `11` + Laravel Sanctum (`backend/`)
- **Database:** XAMPP MariaDB `10.4.32` (`MySQL` protocol port `3306`) + `phpMyAdmin` (`http://localhost/phpmyadmin`)
- **User Portal (`frontend-user/`):** Next.js App Router, TypeScript, Tailwind CSS ánh xạ tokens từ `DESIGN.md`
- **Admin CMS (`frontend-admin/`):** React.js + Vite, TypeScript, React Router, Tailwind CSS
- **Design Spec:** [DESIGN.md](../DESIGN.md) (trích xuất trực tiếp từ `https://newsup-theme.mysapo.net/`)

---

## Global Constraints

- **Database Source of Truth:** Sử dụng lược đồ **23 bảng** hoàn chỉnh từ các file migrations ([001](../database/migrations/001_init_newsup_schema.sql), [003](../database/migrations/003_laravel_sanctum_tokens.sql), [004](../database/migrations/004_laravel_password_reset_tokens.sql), [005](../database/migrations/005_chinh_nhan_rbac_split_accounts.sql), [006](../database/migrations/006_standardize_newsup_enterprise_schema.sql), [007](../database/migrations/007_remove_multilang_tables.sql)) cùng dữ liệu thật trong [002_seed_newsup_data.sql](../database/seeds/002_seed_newsup_data.sql).
- **Visual Fidelity:** Trang người dùng Next.js tuân thủ **100%** CSS & DOM thực tế của web mẫu trong [DESIGN.md](../DESIGN.md) (`#ffffff`, `#32c997`, `#2f3e42`, `#0c0c0c`, `#1b1b1b`, `#d4d4d4`, `"Open Sans"`, bo góc `0px`, container `1200px`, Hero `5+2` không scrim & nhãn chữ `#32c997`, `Chuyện lạ` 4 cột có badge & viền hộp `#e8ecf0`, `Sức mạnh số`/`Du lịch` `1+4` không badge, `Thể thao` có badge + `.more` + `.loadmore`, Sidebar `Tin hot` carousel 2 slide × 4 dòng, Tab `ĐỌC NHIỀU | MỚI NHẤT` & `NỔI BẬT | MỚI NHẤT`, `Quảng cáo` 2x2, `Video`, `Đăng ký nhận tin`).
- **RBAC Enforcement (`cong_nghe_chinh_nhan`):** Mọi endpoint `/api/v1/admin/*` kiểm tra Sanctum model `Admin` (`Member` bị chặn `403`), `admin.status === 'active'`, và quyền `<module>.{manage,add,edit,del,update}` qua `EnsureAdminHasPermission`. Tài khoản thiếu `articles.update` (như `author`) chỉ thao tác bài `draft` của chính mình.
- **LAN Ready:** Bind `0.0.0.0` (Next.js `:3000`, React Admin `:5173`, Laravel API `:8000`, MySQL `:3306`) và cấu hình CORS động theo `.env`.
- **Scope Hygiene:** Loại bỏ hoàn toàn giỏ hàng `/cart` thừa kế từ demo thương mại điện tử Sapo.

---

## Kiến trúc Tổng thể & Lộ trình 2 Tuần

```mermaid
flowchart LR
    subgraph LAN["Client trình duyệt (Localhost / LAN 0.0.0.0)"]
        U["Độc giả (members / Guest)\nNext.js (:3000)"]
        A["Nhân sự CMS (admin)\nReact.js Vite (:5173)"]
        PMA["Quản trị DB\nphpMyAdmin (:80/phpmyadmin)"]
    end

    subgraph Backend["PHP Laravel 11 REST API (:8000)"]
        PUB["Public API (/api/v1/home, articles,\ncategories, tags, search, comments, newsletter, settings)"]
        AUTH["Sanctum Auth Đa hình\n/api/v1/auth/* & /api/v1/admin/auth/login"]
        CMS["Admin API + EnsureAdminHasPermission\n/api/v1/admin/* (65 permissions)"]
    end

    DB[("XAMPP MariaDB / MySQL (:3306)\nnewsup_db (23 bảng chuẩn hóa)")]

    U -->|"SSR / Fetch JSON"| PUB
    U -->|"Auth (members) / Comment / Newsletter"| AUTH
    A -->|"Auth (admin) + Bearer Token"| AUTH
    A -->|"Bearer Token + RBAC 5 hành động"| CMS
    PUB --> DB
    AUTH --> DB
    CMS --> DB
    PMA --> DB
```

### Lịch trình 2 tuần (5 Giai đoạn — Đã Hoàn thành)

| Thời gian | Giai đoạn | Mục tiêu bàn giao & Trạng thái |
|---|---|---|
| **Ngày 1 – 2** | **Giai đoạn 1: Nền tảng DB 23 bảng & Design Spec** | Hoàn thiện [DESIGN.md](../DESIGN.md), nạp migrations + seed thật vào XAMPP `newsup_db` (23 bảng), tách `admin`/`members`, bổ sung 5 bảng RBAC động, media, phòng ban, cấu hình & audit log. |
| **Ngày 3 – 5** | **Giai đoạn 2: Backend PHP Laravel 11 API & Tests** | Hoàn thiện Models, Sanctum đa hình, `EnsureAdminHasPermission`, Public API, Admin CMS CRUD API (`articles`, `categories`, `tags`, `comments`, `banners`, `newsletter`, `roles`, `users`, `members`, `sidebar`, `departments`, `media`, `settings`, `logs`, `ad-positions`) + **17 PHPUnit tests PASS**. |
| **Ngày 6 – 9** | **Giai đoạn 3: Trang Độc giả Next.js (`frontend-user`)** | Hoàn thiện toàn bộ giao diện khớp 100% [DESIGN.md](../DESIGN.md) trên Desktop (`1440px`) & Mobile (`390px`), bình luận, tìm kiếm & tài khoản `members` — **build & lint PASS**. |
| **Ngày 10 – 12** | **Giai đoạn 4: Trang Quản trị React.js (`frontend-admin`)** | Hoàn thiện CMS SPA với `sidebar_items` động, `RolesPage` ma trận 5 hành động (`13 × 5`), `UsersPage` gán đa vai trò & phòng ban, `MembersPage` quản lý độc giả, cùng các module `Departments`, `Media`, `Settings`, `Logs` — **TypeScript & Vite build PASS**. |
| **Ngày 13 – 14** | **Giai đoạn 5: Tích hợp E2E, Chạy LAN & Nghiệm thu** | Kiểm chứng trực tiếp trên trình duyệt toàn bộ luồng Độc giả ↔ Admin ↔ MySQL thật qua localhost/LAN và chuẩn hóa bộ tài liệu/báo cáo PDF & Word. |

---

## Chi tiết Các Thành phần Hệ thống

### Component 1: Cơ sở dữ liệu XAMPP MySQL (`database/`)
- **Migrations (`database/migrations/`):**
  - `001_init_newsup_schema.sql` — Bảng cốt lõi (`categories`, `articles`, `tags`, `article_tags`, `comments`, `banners`, `newsletter_subscribers`).
  - `003_laravel_sanctum_tokens.sql` — `personal_access_tokens` (đa hình `Admin` / `Member`).
  - `004_laravel_password_reset_tokens.sql` — `password_reset_tokens`.
  - `005_chinh_nhan_rbac_split_accounts.sql` — Tách `admin` & `members` + 5 bảng RBAC (`roles`, `group_permissions`, `permissions`, `role_permission`, `admin_role`).
  - `006_standardize_newsup_enterprise_schema.sql` — Bổ sung `departments`, `sidebar_items`, `sidebar_item_permissions`, `adminlogs`, `media`, `ad_positions`, `site_settings`, `SoftDeletes`, SEO meta.
  - `007_remove_multilang_tables.sql` — Gỡ bỏ 7 bảng đa ngôn ngữ dư thừa (`languages` & `*_translations`), đưa `setting_value` trực tiếp vào `site_settings`.
- **Seed thật (`database/seeds/002_seed_newsup_data.sql`):** 5 chuyên mục gốc, 30 bài viết thật, 5 banner thật, 5 tag thật, 3 nhân sự `admin`, 1 độc giả `members` (`MEM00001`), 3 vai trò, 65 quyền (`13` module con / `3` nhóm cha), `11` mục sidebar, `3` phòng ban, `5` vị trí quảng cáo, `6` cấu hình.

### Component 2: Backend REST API — PHP Laravel 11 (`backend/`)
- **Models & Middleware (`backend/app/Models/`, `backend/app/Http/Middleware/`):**
  - Đầy đủ Eloquent Models cho các thực thể (`Admin`, `Member`, `Department`, `Role`, `GroupPermission`, `Permission`, `SidebarItem`, `AdminLog`, `Category`, `Article`, `Tag`, `Comment`, `Banner`, `AdPosition`, `Media`, `SiteSetting`, `NewsletterSubscriber`).
  - `EnsureAdminHasPermission` đăng ký alias `'permission'` trong `backend/bootstrap/app.php`, kiểm tra `auth:sanctum`, `Admin` model, `status === 'active'`, và quyền `<module>.<action>`.
- **Public Endpoints (`/api/v1/...` — `PublicPortalController`, `AuthController`):**
  - `GET /api/v1/home`, `/sidebar`, `/settings`
  - `GET /api/v1/categories/{slug}`, `/tags`, `/tags/{slug}`, `/articles/{slug}`, `/search?q=...`
  - `POST /api/v1/articles/{slug}/comments`, `POST /api/v1/newsletter/subscribe`
  - `POST /api/v1/auth/register`, `/auth/login`, `/auth/logout`, `GET /api/v1/auth/me`
- **Admin Endpoints (`/api/v1/admin/...`):**
  - `POST /api/v1/admin/auth/login`
  - `GET /api/v1/admin/dashboard`, `GET /api/v1/admin/sidebar`
  - `CRUD /api/v1/admin/articles` + `PATCH .../publish`, `CRUD .../categories`, `.../tags`, `.../comments` (+ `PATCH .../moderate`), `.../banners`, `.../ad-positions`, `.../newsletter`
  - `CRUD /api/v1/admin/roles` (đồng bộ ma trận `role_permission`), `CRUD /api/v1/admin/users` (nhân sự `admin` + đa vai trò `admin_role` + `depart_id`), `GET/PATCH /api/v1/admin/members` (độc giả)
  - `CRUD /api/v1/admin/departments`, `.../media`, `GET/PUT /api/v1/admin/settings`, `GET /api/v1/admin/logs`

### Component 3: Trang Độc giả — Next.js App Router (`frontend-user/`)
- Thiết kế tokens chuẩn [DESIGN.md](../DESIGN.md) với Google Fonts `Open Sans` + `Roboto Condensed`.
- **Shared Components (`frontend-user/src/components/`):** `TopBar.tsx` (kèm chọn ngôn ngữ & auth `members`), `MainHeader.tsx` (6 mục, không ô search desktop), `HeroSection.tsx` (`5+2`), `CategoryGridSection.tsx`, `CategoryAsymmetricSection.tsx`, `CategoryListWithSidebar.tsx`, `SubpageSidebar.tsx`, `CommentSection.tsx`, `SiteFooter.tsx`.
- **Routes (`frontend-user/src/app/`):** `/`, `/[categorySlug]`, `/[slug]`, `/tag/[slug]`, `/search`, `/account/login`, `/account/register`, `/account`.

### Component 4: Trang Quản trị CMS — React.js + Vite (`frontend-admin/`)
- Giao diện đồng bộ màu NewsUp (`#2f3e42` & `#32c997`), menu trái render động từ `/api/v1/admin/sidebar` theo `hasPermission()`.
- **Pages (`frontend-admin/src/pages/`):** `LoginPage.tsx`, `DashboardPage.tsx`, `ArticlesPage.tsx` & `ArticleFormPage.tsx`, `CategoriesPage.tsx`, `TagsPage.tsx`, `CommentsPage.tsx`, `BannersPage.tsx`, `NewsletterPage.tsx`, `RolesPage.tsx` (ma trận `13 × 5`), `UsersPage.tsx` (nhân sự `admin`), `MembersPage.tsx` (độc giả `members`), cùng trang quản lý Phòng ban, Media, Cấu hình & Audit Log.

---

## Kết quả Kiểm chứng Thực tế (Verification)

1. **Database (`XAMPP MySQL`):** `newsup_db` đủ **23 bảng**, `5` chuyên mục gốc, `30` bài viết thật, `5` banner thật, `3` vai trò, `65` quyền (`13` module con / `3` nhóm cha), `3` nhân sự `admin`, `1` độc giả `members`, `0` lệch `comment_count`.
2. **Backend API (`backend/`):** `php artisan test` PASS — kiểm thử đầy đủ Public API, Fulltext/Like Search, Comment pending & đồng bộ `comment_count`, RBAC `403`/`200` (tách `Member` vs `Admin`, `Author` vs `Editor` vs `Admin`), Upload/Media, Newsletter upsert, Enterprise endpoints (`departments`, `sidebar`, `settings`, `logs`).
3. **Frontend Builds:**
   - `frontend-user/`: `npm run lint && npm run build` — **0 lỗi**.
   - `frontend-admin/`: `npm run build` — **0 lỗi**.
4. **Trình duyệt Thực tế (`Desktop 1440px` & `Mobile 390px`):** Đã kiểm chứng trực tiếp luồng đăng nhập CMS (`admin@newsup.local`), ma trận phân quyền `/roles`, quản lý độc giả `/members`, xuất bản bài và hiển thị đồng bộ sang cổng độc giả Next.js (`:3000`).
