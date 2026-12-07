# 03. Báo cáo Kiến trúc Dữ liệu & Kết quả Chốt Kiến trúc Hệ thống

## 1. Tóm tắt Kiến trúc Đã Chuẩn hóa

Hệ thống cơ sở dữ liệu **NewUp (`newsup_db`)** được vận hành trên **MySQL / MariaDB (`InnoDB`, `utf8mb4_unicode_ci`)** gồm **23 bảng** chia làm **6 phân hệ**, đối chiếu trực tiếp với giao diện chuẩn `newsup-theme.mysapo.net` ([DESIGN.md](../DESIGN.md)) và kế thừa chuẩn quản trị phân quyền động 5 hành động từ `cong_nghe_chinh_nhan`:

1. **Tài khoản & Xác thực (5 bảng):** `admin` (gắn `depart_id`, `is_default`), `members` (gắn `mem_code`), `departments`, `personal_access_tokens` (Sanctum đa hình `Admin` / `Member`), `password_reset_tokens`.
2. **Phân quyền RBAC Động & Menu CMS (7 bảng):** `roles` (`admin`, `editor`, `author`), `group_permissions` (`16` dòng gồm `3` nhóm cha `parentId=0` + `13` module con `parentId>0`), `permissions` (`65` quyền `<module>.{manage,add,edit,del,update}`), `role_permission`, `admin_role`, `sidebar_items` (`11` mục), `sidebar_item_permissions`.
3. **Nhật ký Audit Trail (1 bảng):** `adminlogs`.
4. **Nội dung & Phân loại (4 bảng):** `categories` (`SoftDeletes` + SEO), `articles` (`SoftDeletes` + SEO + `updated_by` + `FULLTEXT`), `tags`, `article_tags`.
5. **Tương tác Độc giả (2 bảng):** `comments` (`member_id`, `admin_id`, `parent_id`, `guest_name`, `guest_email`), `newsletter_subscribers`.
6. **Hạ tầng Media, Quảng cáo & Cấu hình (4 bảng):** `media`, `ad_positions` (`5` vị trí), `banners` (`position_id`), `site_settings` (gồm `setting_value`).

Liên kết nhanh tài liệu & script:
- Phân tích nghiệp vụ & Use Case `UC01`–`UC15`: [01-phan-tich-nghiep-vu-use-case.md](./01-phan-tich-nghiep-vu-use-case.md)
- Sơ đồ ERD 23 bảng & chỉ mục MySQL: [02-thiet-ke-erd-mysql.md](./02-thiet-ke-erd-mysql.md)
- Migrations SQL (`001`, `003`–`007`): [database/migrations/](../database/migrations/)
- Dữ liệu chuẩn thật (`002`): [002_seed_newsup_data.sql](../database/seeds/002_seed_newsup_data.sql)

---

## 2. Giải thích Luồng Dữ liệu (Data Flow)

### 2.1. Luồng tổng thể từ CMS (RBAC 5 hành động) đến Cổng Độc giả NewsUp

```mermaid
flowchart TD
    Author["Tác giả (admin + role author)"] -->|"Tạo/sửa nháp (articles.add/edit, status=draft)"| DB[("MySQL newsup_db (23 bảng)")]
    Editor["Biên tập viên (admin + role editor)"] -->|"Xuất bản, ghim Hero/Hot (articles.update) + Audit adminlogs"| DB
    Admin["Quản trị viên (admin + role admin)"] -->|"Cấu hình RBAC 65 quyền, ad_positions, media, site_settings"| DB
    DB -->|"Query Menu (categories)"| HomeMenu["Header Menu NewsUp (6 mục)"]
    DB -->|"Query Hero (is_featured=1 ORDER BY featured_order LIMIT 7)"| HomeHero["Khối Hero: 5 Slide + 2 Bài phải"]
    DB -->|"Query 4 Khối chuyên mục (Chuyện lạ, Sức mạnh số, Du lịch, Thể thao)"| HomeCat["4 Khối Tin theo chuyên mục"]
    DB -->|"Query Tin hot (is_hot=1 LIMIT 8) & Video (video_url IS NOT NULL)"| HomeHotVid["Sidebar: Tin hot & Video"]
    DB -->|"Query Tab (view_count DESC / published_at DESC)"| HomeTabs["Sidebar: Tab Đọc nhiều | Mới nhất"]
    DB -->|"Query Banner (banners JOIN ad_positions: home_middle + sidebar_top)"| HomeBanner["Banner giữa trang & Lưới Quảng cáo 2x2"]
    Reader["Độc giả (Guest / members)"] -->|"INSERT newsletter_subscribers / comments"| DB
```

### 2.2. Luồng tương tác Đọc bài - Tăng lượt xem - Bình luận & Kiểm duyệt + Audit Log

```mermaid
sequenceDiagram
    actor R as Độc giả (Guest / members)
    participant Web as Next.js Portal / Laravel API
    participant DB as MySQL newsup_db
    actor E as Biên tập viên (admin)

    R->>Web: Truy cập chi tiết bài viết (/{slug})
    Web->>DB: SELECT articles + categories + admin WHERE slug=? AND status='published' AND deleted_at IS NULL
    Web->>DB: UPDATE articles SET view_count = view_count + 1 WHERE id=?
    Web->>DB: SELECT tags JOIN article_tags WHERE article_id=?
    Web->>DB: SELECT comments LEFT JOIN members LEFT JOIN admin WHERE article_id=? AND status='approved'
    Web-->>R: Trả về nội dung bài, video, tags, bài liên quan & cây bình luận

    R->>Web: Gửi bình luận (member_id từ Token hoặc guest_name/guest_email)
    Web->>DB: INSERT INTO comments (..., status='pending')
    Web-->>R: Thông báo "Bình luận đang chờ kiểm duyệt"

    E->>Web: Đăng nhập CMS (/api/v1/admin/auth/login) -> kiểm tra quyền comments.manage / comments.update
    Web->>DB: SELECT comments WHERE status='pending' ORDER BY created_at DESC
    E->>Web: Bấm Duyệt / Trả lời bình luận
    Web->>DB: TRANSACTION: UPDATE comments status='approved' + COUNT(*) cập nhật articles.comment_count + INSERT adminlogs
```

---

## 3. Bộ Truy vấn SQL Chuẩn 23 Bảng Cho Các Khối NewsUp

```sql
-- 1) Kiểm tra tập quyền của một nhân sự CMS (admin -> admin_role -> role_permission -> permissions)
SELECT DISTINCT p.slug AS permission_slug
FROM admin a
JOIN admin_role ar ON a.id = ar.admin_id
JOIN roles r ON ar.role_id = r.id
JOIN role_permission rp ON r.id = rp.role_id
JOIN permissions p ON rp.permission_id = p.id
WHERE a.id = ? AND a.status = 'active';

-- 2) Menu đa cấp (Header)
SELECT id, parent_id, name, slug, display_order
FROM categories
WHERE is_active = 1 AND show_on_menu = 1 AND deleted_at IS NULL
ORDER BY COALESCE(parent_id, 0) ASC, display_order ASC;

-- 3) Khối Hero / Tin nổi bật (5 slide trái + 2 bài phải = Top 7)
SELECT a.id, a.title, a.slug, a.summary, a.thumbnail_url, a.published_at,
       c.name AS category_name, c.slug AS category_slug, adm.full_name AS author_name
FROM articles a
JOIN categories c ON a.category_id = c.id
JOIN admin adm ON a.author_id = adm.id
WHERE a.status = 'published' AND a.deleted_at IS NULL
  AND c.is_active = 1 AND c.deleted_at IS NULL
  AND a.is_featured = 1
ORDER BY a.featured_order ASC, a.published_at DESC
LIMIT 7;

-- 4) Khối Tin theo chuyên mục trang chủ (gom cả bài ở chuyên mục con nếu có)
SELECT a.id, a.title, a.slug, a.summary, a.thumbnail_url, a.comment_count, a.published_at,
       c.name AS category_name, c.slug AS category_slug
FROM articles a
JOIN categories c ON a.category_id = c.id
WHERE a.status = 'published' AND a.deleted_at IS NULL
  AND c.is_active = 1 AND c.deleted_at IS NULL
  AND (c.id = 3 OR c.parent_id = 3)
ORDER BY a.published_at DESC
LIMIT 5;

-- 5) Widget Sidebar: Tin hot (8 bài) & Tab Đọc nhiều / Mới nhất (6 bài)
SELECT id, title, slug, published_at
FROM articles
WHERE status = 'published' AND deleted_at IS NULL AND is_hot = 1
ORDER BY published_at DESC
LIMIT 8;

SELECT id, title, slug, thumbnail_url, view_count, published_at
FROM articles
WHERE status = 'published' AND deleted_at IS NULL
ORDER BY view_count DESC, published_at DESC
LIMIT 6;

-- 6) Banner theo vị trí chuẩn hóa (banners JOIN ad_positions)
SELECT b.id, b.title, b.image_url, b.target_url, ap.code AS position_code, b.display_order
FROM banners b
JOIN ad_positions ap ON b.position_id = ap.id
WHERE b.is_active = 1 AND ap.is_active = 1
  AND ap.code IN ('home_middle', 'sidebar_top')
  AND (b.start_at IS NULL OR b.start_at <= NOW())
  AND (b.end_at IS NULL OR b.end_at >= NOW())
ORDER BY ap.code ASC, b.display_order ASC;

-- 7) Hiển thị bình luận đã duyệt trên trang chi tiết bài viết (hỗ trợ cả thành viên members, nhân sự admin và khách)
SELECT cm.id, cm.parent_id, cm.content, cm.created_at,
       COALESCE(adm.full_name, mem.full_name, cm.guest_name) AS commenter_name,
       CASE
           WHEN adm.id IS NOT NULL THEN 'admin'
           WHEN mem.id IS NOT NULL THEN 'member'
           ELSE 'guest'
       END AS commenter_type
FROM comments cm
LEFT JOIN members mem ON cm.member_id = mem.id
LEFT JOIN admin adm ON cm.admin_id = adm.id
WHERE cm.article_id = ? AND cm.status = 'approved'
ORDER BY cm.created_at ASC;

-- 8) Tìm kiếm toàn văn (Full-Text Search) trên articles
SELECT id, title, slug, summary, published_at,
       MATCH(title, summary, content) AGAINST ('Chevrolet Colorado' IN NATURAL LANGUAGE MODE) AS relevance
FROM articles
WHERE status = 'published' AND deleted_at IS NULL
  AND MATCH(title, summary, content) AGAINST ('Chevrolet Colorado' IN NATURAL LANGUAGE MODE)
ORDER BY relevance DESC, published_at DESC;

-- 9) Mẫu đăng ký nhận bản tin (Newsletter)
INSERT INTO newsletter_subscribers (email, status)
VALUES ('user@example.com', 'active')
ON DUPLICATE KEY UPDATE status = 'active', unsubscribed_at = NULL;
```

---

## 4. Các Quyết định Kiến trúc Đã Chốt & Hiện thực hóa

5 câu hỏi kiến trúc ban đầu đã được nhóm thống nhất và triển khai hoàn chỉnh trong mã nguồn & CSDL 23 bảng:

1. **Quan hệ Bài viết – Chuyên mục (`1-N` kèm cây cha-con):** Mỗi bài gắn 1 chuyên mục chính (`articles.category_id`), trang chuyên mục gom tự động cả các bài thuộc chuyên mục con `(c.id = ? OR c.parent_id = ?)`. Cách làm này giữ giao diện thẻ tin và breadcrumb chuẩn 100% NewsUp mà không phát sinh dư thừa bảng trung gian.
2. **Bình luận Hỗ trợ đồng thời Khách vãng lai & Thành viên (`members`):** Giữ đúng UI form bình luận NewsUp gồm `Họ và tên` + `Email` cho khách, đồng thời tự động điền thông tin khi độc giả `members` đăng nhập (và gắn `admin_id` khi biên tập viên trả lời). Mọi bình luận từ cổng độc giả mặc định qua hàng đợi `pending`.
3. **Tách biệt hoàn toàn `admin` và `members` + RBAC Động 5 hành động (`cong_nghe_chinh_nhan`):** Không gộp chung bảng `users`; tách riêng nhân sự (`admin` + `departments`) và độc giả (`members` với `mem_code`), kết hợp 5 bảng phân quyền (`roles`, `group_permissions`, `permissions`, `role_permission`, `admin_role`) với 65 quyền và `sidebar_items` động.
4. **Thư viện Media, Cấu hình & Audit Trail (tinh gọn bỏ đa ngôn ngữ dư thừa):** Giữ `media`, `ad_positions`, `site_settings` (`setting_value`) và `adminlogs` ghi vết thao tác quản trị; đã xóa 7 bảng đa ngôn ngữ (`languages` và 6 bảng `*_translations`) để schema 23 bảng gọn nhẹ cho cổng tin tức tiếng Việt.
5. **Tìm kiếm tại `/search` & Ô Search chuẩn `DESIGN.md`:** Header desktop giữ nguyên 6 mục điều hướng không nhồi ô input để khớp 100% bản gốc `newsup-theme.mysapo.net`; tìm kiếm đặt tại `/search?query=...` với `FULLTEXT` + fallback `LIKE` tiếng Việt trên `articles`.
