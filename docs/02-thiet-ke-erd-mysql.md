# 02. Thiết kế ERD & Lược đồ Bảng MySQL / MariaDB (23 Bảng Chuẩn hóa)

## 1. Kiến trúc Tổng thể (`InnoDB`, `utf8mb4_unicode_ci`)

Cơ sở dữ liệu `newsup_db` áp dụng mô hình phân quyền động (`cong_nghe_chinh_nhan`) kết hợp quản trị doanh nghiệp và tinh gọn **23 bảng** (đã gỡ bỏ 7 bảng đa ngôn ngữ dư thừa do cổng tin tức NewsUp vận hành thuần tiếng Việt), chia thành **6 phân hệ**:

1. **Tài khoản tách biệt & Tổ chức (5 bảng):** `admin`, `members`, `departments`, `personal_access_tokens`, `password_reset_tokens`.
2. **Phân quyền RBAC động 5 hành động & Sidebar (7 bảng):** `roles`, `group_permissions` (cây 2 cấp: 3 nhóm cha + 13 module con), `permissions` (`manage`, `add`, `edit`, `del`, `update` = 65 quyền), `role_permission`, `admin_role`, `sidebar_items`, `sidebar_item_permissions`.
3. **Nhật ký kiểm toán — Audit Trail (1 bảng):** `adminlogs` (lưu `old_values`/`new_values` JSON, IP, User-Agent).
4. **Nội dung & Phân loại Tin tức (4 bảng):** `categories` (đa cấp + SEO + SoftDeletes), `articles` (SEO + `updated_by` + `FULLTEXT` + SoftDeletes), `tags`, `article_tags`.
5. **Tương tác độc giả & Bản tin (2 bảng):** `comments` (`member_id` / `admin_id` / guest, nested `parent_id`), `newsletter_subscribers`.
6. **Hạ tầng CMS, Media & Cấu hình động (4 bảng):** `media` (tích hợp `alt_text`, `caption`), `ad_positions`, `banners` (`position_id`), `site_settings` (lưu trực tiếp `setting_value`).

## 2. Sơ đồ ERD Cốt lõi

```mermaid
erDiagram
    departments |o--o{ admin : "thuộc phòng ban"
    admin ||--o{ admin_role : "gán vai trò"
    roles ||--o{ admin_role : "thuộc nhân sự"
    roles ||--o{ role_permission : "cấp quyền"
    permissions ||--o{ role_permission : "gán vào vai trò"
    group_permissions ||--o{ permissions : "gom nhóm 5 hành động"
    sidebar_items ||--o{ sidebar_item_permissions : "yêu cầu quyền"
    permissions ||--o{ sidebar_item_permissions : "mở menu"
    admin |o--o{ adminlogs : "ghi nhật ký"
    admin ||--o{ articles : "tạo bài viết"
    admin |o--o{ media : "tải lên tệp"

    categories |o--o{ categories : "cha-con"
    categories ||--o{ articles : "chứa bài viết"
    articles ||--o{ article_tags : "gắn thẻ"
    tags ||--o{ article_tags : "liên kết bài"
    articles ||--o{ comments : "có bình luận"
    members |o--o{ comments : "độc giả bình luận"
    admin |o--o{ comments : "BTV phản hồi"
    comments |o--o{ comments : "trả lời lồng nhau"

    ad_positions |o--o{ banners : "quy định kích thước"
```

## 3. Chi tiết Nhóm bảng & Chỉ mục Trọng tâm

- **Tài khoản & RBAC (`admin`, `members`, `departments`, `roles`, `group_permissions`, `permissions`, `role_permission`, `admin_role`, `sidebar_items`, `sidebar_item_permissions`):**
  - Tách hoàn toàn `admin` (nhân sự CMS, gắn `depart_id`, `is_default`, `admin_role`) khỏi `members` (độc giả cổng tin, có `mem_code`, `phone`, `gender`).
  - `permissions` sử dụng chuẩn `<module>.<action>` với 5 hành động chuẩn (`manage`, `add`, `edit`, `del`, `update`) qua **3 nhóm cha / 13 module con** (`16` nhóm trong `group_permissions`, tổng **`65` quyền** đang seed trong `permissions`).
- **Nội dung & Tương tác (`categories`, `articles`, `tags`, `article_tags`, `comments`, `newsletter_subscribers`):**
  - Lưu trực tiếp tiêu đề, `slug`, `summary`, `content` và metadata SEO (`seo_title`, `seo_description`, `seo_keywords`) ngay trên bảng chính; `articles` dùng `FULLTEXT idx_articles_fulltext (title, summary, content)` và `SoftDeletes` (`deleted_at`).
  - `comments` hỗ trợ thành viên `members` (`member_id`), nhân sự `admin` phản hồi (`admin_id`) và khách vãng lai (`guest_name`, `guest_email`) thông qua ràng buộc `chk_comments_author_present`.
- **Audit, Media & Hạ tầng (`adminlogs`, `media`, `ad_positions`, `banners`, `site_settings`):**
  - `adminlogs`: lưu vết thao tác CMS (`module`, `action`, `entity_type`, `entity_id`, JSON `old_values`/`new_values`, `ip_address`).
  - `media`: quản lý file upload (`disk`, `path`, `mime_type`, `size`, `width`, `height`, `alt_text`, `caption`, `uploaded_by`).
  - `ad_positions` + `banners.position_id`: quản lý 5 vị trí quảng cáo chuẩn (`header_top`, `home_middle`, `sidebar_top`, `sidebar_bottom`, `article_bottom`).
  - `site_settings`: lưu trực tiếp cấu hình động (`setting_key`, `group_name`, `data_type`, `setting_value`, `is_public`).

## 4. Tệp Migration & Seed liên quan

1. [001_init_newsup_schema.sql](../database/migrations/001_init_newsup_schema.sql) — Lược đồ khởi tạo chuẩn **23 bảng**.
2. [002_seed_newsup_data.sql](../database/seeds/002_seed_newsup_data.sql) — Dữ liệu NewsUp thật (5 chuyên mục, 30 bài viết, 5 banner, phòng ban, vị trí quảng cáo, cấu hình site).
3. [003_laravel_sanctum_tokens.sql](../database/migrations/003_laravel_sanctum_tokens.sql) & [004_laravel_password_reset_tokens.sql](../database/migrations/004_laravel_password_reset_tokens.sql) — Token Sanctum đa hình & OTP khôi phục mật khẩu.
4. [005_chinh_nhan_rbac_split_accounts.sql](../database/migrations/005_chinh_nhan_rbac_split_accounts.sql) — Chuyển đổi tài khoản tách biệt & ma trận RBAC 5 hành động.
5. [006_standardize_newsup_enterprise_schema.sql](../database/migrations/006_standardize_newsup_enterprise_schema.sql) — Mở rộng bảng hạ tầng CMS (`media`, `adminlogs`, `departments`, `ad_positions`, `site_settings`, `sidebar_items`).
6. [007_remove_multilang_tables.sql](../database/migrations/007_remove_multilang_tables.sql) — Xóa 7 bảng đa ngôn ngữ dư thừa (`languages` & 6 bảng `*_translations`) và đưa `setting_value` về `site_settings`.
