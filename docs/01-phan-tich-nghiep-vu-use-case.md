# 01. Phân tích Nghiệp vụ, Layout Newsup & Sơ đồ Use Case

## 1. Bối cảnh & Kết quả Khảo sát Trực tiếp trên Trình duyệt

- **Đối tượng khảo sát:** Mẫu giao diện **Newsup** trên nền tảng Sapo Web (`https://themes.sapo.vn/demo/news-01-newsup`, khung nội dung thực tế bên trong `<iframe id="frame">` tại `https://newsup-theme.mysapo.net/`, đơn vị phát triển: *Avent Theme*).
- **Phạm vi đã kiểm chứng trực tiếp bằng trình duyệt:**
  1. **Trang chủ (`/`):** Đã cuộn kiểm tra toàn bộ chiều dài trang (5 sections nội dung + topbar + header + footer):
     - **Topbar (`.htop`):** Liên kết nhanh bên trái (`TRANG CHỦ`, `TIN TỨC`, `THỂ THAO`); bên phải có cụm `Đăng nhập / Đăng ký` (hoặc `Tài khoản / Đăng xuất` khi đã đăng nhập).
       > *Ghi chú phạm vi:* Nút giỏ hàng `/cart` là thành phần thừa kế từ nền tảng thương mại điện tử Sapo Web; khi triển khai cổng tin tức thuần túy đã loại bỏ giỏ hàng và giữ phân hệ tài khoản thành viên (`members`) / quản trị (`admin`).
     - **Header & Thanh điều hướng chính:** Logo `NewsUp.` (`118×21px`) bên trái; menu ngang 6 mục (`Trang chủ`, `Tin tức`, `Thể thao`, `Du lịch`, `Sức mạnh số`, `Chuyện lạ`) bên phải, **không đặt ô tìm kiếm trên Header desktop** (tìm kiếm đặt tại `/search`). Thiết kế CSDL hỗ trợ **menu đa cấp** (`categories.parent_id`) thông qua dropdown `.item_small` theo đúng CSS của theme.
     - **Khối 1 — Hero / Tin nổi bật (`awe-section-1`):** Bố cục 2 cột `8/4`. Cột trái là Slider 5 bài viết (nút điều hướng trái/phải + 5 chấm chỉ báo); cột phải xếp dọc 2 thẻ bài viết. Tổng cộng **7 vị trí tin nổi bật** (mỗi thẻ hiển thị ảnh, nhãn chuyên mục chữ `#32c997` không nền, tiêu đề, ngày đăng).
     - **Khối 2 — Chuyên mục `Chuyện lạ` (`awe-section-2`):** Lưới 4 cột ngang (4 bài: ảnh có badge `#32c997`, `.blog-content` viền `#e8ecf0`, tiêu đề, ngày đăng, mô tả ngắn/sapo).
     - **Khối 3 — Chuyên mục `Sức mạnh số` (`awe-section-3`):** Bố cục bất đối xứng `1 lớn + 4 nhỏ` không badge, không viền hộp (1 bài nổi bật bên trái có ảnh lớn, ngày đăng trước tiêu đề, sapo; 4 bài bên phải xếp dọc gồm ảnh vuông nhỏ, tiêu đề, ngày đăng, sapo).
     - **Khối 4 — Chuyên mục `Du lịch` & Banner giữa trang (`awe-section-4`):** Bố cục `1 lớn + 4 nhỏ` giống khối 3; ngay bên dưới có **1 banner quảng cáo ngang toàn chiều rộng** (`home_adv1.jpg`, vị trí `home_middle`).
     - **Khối 5 — Chuyên mục `Thể thao` & Sidebar Trang chủ (`awe-section-5`):** Bố cục `8/4`:
       - *Cột trái (`Thể thao`):* Danh sách dọc các thẻ bài kèm ảnh, badge chuyên mục `#32c997`, tiêu đề, ngày đăng, sapo, nút ghép `.more` (`ĐỌC THÊM` | `comment_count`) và nút `.loadmore` toàn chiều rộng.
       - *Cột phải (Sidebar):* Gồm 3 widget theo thứ tự: (1) **`Tin hot`** (carousel 8 bài / 2 slide × 4 dòng tiêu đề ngắn gọn không kèm ảnh), (2) **Tab `ĐỌC NHIỀU` | `MỚI NHẤT`** (mỗi tab hiển thị 6 bài gồm ảnh nhỏ, tiêu đề, ngày đăng), (3) **`Quảng cáo`** (lưới **2x2 gồm 4 ô banner vuông** vị trí `sidebar_top`).
       > *Dữ liệu thật chuẩn hóa:* Website NewsUp vận hành với **5 chuyên mục gốc thật** (`Tin tức` 10 bài, `Chuyện lạ` 5 bài, `Sức mạnh số` 5 bài, `Du lịch` 5 bài, `Thể thao` `/tin-the-thao` 5 bài = **30 bài viết thật** của 3 nhân sự `admin`: `Avent Team`, `Nguyễn Định`, `Nguyễn Tùng`), **5 banner thật** (`home_adv1.jpg`, `banner_1.jpg`..`banner_4.jpg`), **5 thẻ `tags`** (30 liên kết `article_tags`) và 1 video YouTube (`rsCD_XoMLQE`).
     - **Footer:** 6 cột liên kết (`Về chúng tôi`, `Hỗ trợ`, `Dịch vụ`, `Hướng dẫn`, `Điều khoản`, `Tin mới`) + thanh bản quyền.
  2. **Trang Chuyên mục (`/tin-tuc`, `/tin-the-thao`, `/du-lich`, `/suc-manh-so`, `/chuyen-la`):**
     - Breadcrumb (`Trang chủ > Tên chuyên mục`), tiêu đề `H1`, lưới 2 cột hộp viền `#e8ecf0` (6 bài/trang), phân trang (`?page=2`).
     - **Sidebar trang chuyên mục & chi tiết bài viết** gồm 4 widget: (1) **Tab `NỔI BẬT` | `MỚI NHẤT`** (6 bài/tab), (2) **`Quảng cáo`** (lưới 2x2 gồm 4 banner), (3) **`Video`** (khung nhúng YouTube `iframe` `370×315`), (4) **`Đăng ký nhận tin`** (form Newsletter gồm ô nhập `EMAIL` và nút `Đăng ký`).
  3. **Trang Chi tiết bài viết (`/{slug}`):**
     - Breadcrumb (`Trang chủ > Chuyên mục > Tiêu đề`), tiêu đề `H1`, dòng metadata (`comment_count` + `BỞI <Tác giả>`), đoạn sapo, nội dung HTML kèm ảnh minh họa và thông tin SEO meta.
     - Vùng `.tag-share` đặt vị trí hiển thị `tags` của bài viết cùng nút chia sẻ mạng xã hội.
     - Khối **`Viết bình luận của bạn`** với các trường `Họ và tên`, `Email`, `Viết bình luận`, nút `Gửi bình luận` (tự động gắn `member_id` nếu thành viên `members` đã đăng nhập, hoặc nhập `guest_name`/`guest_email` khi là khách vãng lai).
  4. **Các trang phụ trợ khác:**
     - **Tìm kiếm (`/search?query=...`):** Giao diện tìm kiếm bài viết theo từ khóa (ô nhập + nút `#32c997` `Tìm kiếm` và lưới kết quả bài viết hỗ trợ `FULLTEXT` tiếng Việt).
     - **Tài khoản độc giả (`/account`, `/account/login`, `/account/register`):** Quản lý phiên đăng nhập bảng `members`, mã thành viên `mem_code`, đổi mật khẩu và theo dõi bình luận cá nhân.

---

## 2. Ánh xạ Layout Newsup sang Kiến trúc 23 Bảng Chuẩn hóa

| Khối giao diện trên Newsup | Nghiệp vụ hiển thị & Quản trị | Thực thể / Bảng & Cột liên quan (`newsup_db` — 23 bảng) |
|---|---|---|
| **Header & Menu đa cấp** | Cây danh mục cấp 1/con theo thứ tự cố định | `categories` (`parent_id`, `display_order`, `show_on_menu`, `is_active`, `deleted_at`) |
| **Thanh tìm kiếm (`/search?query=...`)** | Tìm kiếm toàn văn bài viết `published` theo tiêu đề, sapo, nội dung | `articles` (`FULLTEXT` trên `title`, `summary`, `content`) |
| **Khối Hero / Tin nổi bật** | 5 slide trái + 2 thẻ phải (**7 vị trí**) ghim đầu trang chủ | `articles` (`status = 'published'`, `is_featured = 1`, `featured_order`) |
| **4 Khối Tin theo chuyên mục & Trang con** | `Chuyện lạ` (4 cột), `Sức mạnh số` (`1+4`), `Du lịch` (`1+4`), `Thể thao` (danh sách dọc + `.loadmore`) | `categories` (`show_on_home`, `parent_id`), `articles` (`category_id`, `published_at`, `seo_*`) |
| **Sidebar: Tin hot, Tab & Video** | Carousel `Tin hot` (`is_hot=1`), Tab `Đọc nhiều`/`Nổi bật`/`Mới nhất`, Video `iframe` | `articles` (`is_hot`, `view_count`, `is_featured`, `video_url`, `published_at`) |
| **Banner & Vị trí Quảng cáo 2x2** | Quản lý 5 slot quảng cáo (`header_top`, `home_middle`, `sidebar_top`, `sidebar_bottom`, `article_bottom`) | `ad_positions`, `banners` (`position_id`, `position`, `display_order`, `is_active`, `start_at`, `end_at`) |
| **Sidebar: Đăng ký nhận tin** | Thu thập & quản lý email độc giả đăng ký bản tin định kỳ | `newsletter_subscribers` (`email`, `status`, `subscribed_at`, `unsubscribed_at`) |
| **Chi tiết bài, Thẻ, Media & Bình luận** | Nội dung chi tiết, tác giả `admin`, thư viện ảnh `media`, thẻ `.tag-share`, bình luận phân cấp | `articles` (`comment_count`), `admin`, `media` (`alt_text`, `caption`), `tags`, `article_tags`, `comments` (`member_id`, `admin_id`, `parent_id`, `guest_name`, `guest_email`, `status`) |
| **Tách tài khoản Độc giả & Nhân sự** | Độc giả đăng ký cổng ngoài (`members`); Nhân sự vận hành CMS (`admin` + `departments`) | `members` (`mem_code`), `admin` (`depart_id`, `is_default`), `departments`, `personal_access_tokens` (đa hình), `password_reset_tokens` |
| **Phân quyền RBAC Động & Menu CMS** | Mô hình 5 hành động (`manage`, `add`, `edit`, `del`, `update`) theo 13 module con / 3 nhóm cha | `roles`, `group_permissions`, `permissions`, `role_permission`, `admin_role`, `sidebar_items`, `sidebar_item_permissions` |
| **Cấu hình hệ thống & Nhật ký Audit** | Thiết lập thông số website và ghi vết mọi thao tác quản trị | `site_settings` (`setting_key`, `setting_value`), `adminlogs` (`admin_id`, `module`, `action`, `old_values`, `new_values`) |

---

## 3. Phân tích Tác nhân (Actors) & Ca sử dụng (`UC01` – `UC15`)

### 3.1. Danh sách Tác nhân (Tách biệt bảng `members` và `admin`)
1. **Khách vãng lai (Guest):** Chưa đăng nhập; đọc tin công khai, tìm kiếm, lọc chuyên mục/thẻ, xem video, gửi bình luận khách (`guest_name`, `guest_email`) ở trạng thái `pending` và đăng ký nhận bản tin.
2. **Độc giả Thành viên (`members`):** Đăng ký/đăng nhập qua `/api/v1/auth/*` (cấp token Sanctum model `Member`, mã `mem_code`). Có toàn quyền của Guest, đồng thời tự động gắn `member_id` khi bình luận, sửa hồ sơ cá nhân, đổi mật khẩu. Bị chặn **`403`** với mọi route `/api/v1/admin/*`.
3. **Tác giả / Phóng viên (`admin` gán vai trò `author`):** Có các quyền tạo/xem/sửa/xóa bài nháp (không có quyền `articles.update`). Chỉ được thao tác bài của chính mình (`author_id === admin.id && status === 'draft'`).
4. **Biên tập viên (`admin` gán vai trò `editor`):** Có đầy đủ quyền biên tập nội dung (`articles.*` bao gồm `articles.update`, `categories.*`, `tags.*`, `comments.*`, `media.*`); xuất bản/ẩn bài, ghim Hero & Tin hot, kiểm duyệt bình luận, quản lý cây chuyên mục, thẻ và thư viện Media.
5. **Quản trị viên (`admin` gán vai trò `admin`):** Sở hữu toàn bộ `65` quyền của `13` module (`articles`, `categories`, `tags`, `comments`, `banners`, `newsletter`, `members`, `admins`, `roles`, `departments`, `media`, `settings`, `logs`); quản lý ma trận vai trò 5 hành động, nhân sự, phòng ban, vị trí quảng cáo, cấu hình hệ thống và nhật ký Audit Trail.

### 3.2. Ma trận Ca sử dụng chuẩn hóa (`UC01` – `UC15`)

| Mã UC | Tên Use Case | Tác nhân chính | Bảng & Quy tắc nghiệp vụ trọng tâm |
|---|---|---|---|
| **UC01** | Xem trang chủ Newsup | Guest, Độc giả (`members`) | Tải đồng thời Hero (7 bài `is_featured`), 4 khối chuyên mục, 8 Tin hot, Tab Đọc nhiều/Mới nhất, Banner `home_middle` + lưới `sidebar_top` |
| **UC02** | Xem tin theo chuyên mục | Guest, Độc giả (`members`) | Lọc `categories.slug` (gom bài của chuyên mục con `parent_id`, bỏ qua bản ghi `deleted_at`), phân trang 6 bài/trang |
| **UC03** | Lọc tin theo thẻ (Tag) | Guest, Độc giả (`members`) | Truy vấn `tags` qua `article_tags` (chỉ bài `published`) |
| **UC04** | Tìm kiếm bài viết | Guest, Độc giả (`members`) | `FULLTEXT` trên `articles` (`>= 3` ký tự) kèm fallback `LIKE` |
| **UC05** | Xem chi tiết bài viết & Video | Guest, Độc giả (`members`) | Tải bài `published`, tác giả (`admin`), `video_url`, `tags`, bài liên quan, bình luận `approved`; tăng `view_count` |
| **UC06** | Gửi / Trả lời bình luận | Guest, Độc giả (`members`) | Hỗ trợ `member_id` (đã đăng nhập) hoặc `guest_name`/`guest_email`; ép `status = 'pending'` |
| **UC07** | Đăng ký, Đăng nhập & Hồ sơ | Độc giả (`members`), Nhân sự (`admin`) | Độc giả qua `/api/v1/auth/*` (`members`); Nhân sự qua `/api/v1/admin/auth/login` (`admin`, kiểm tra `status = 'active'`) |
| **UC08** | Soạn & Sửa bài viết nháp | Author, Editor, Admin | Author chỉ sửa bài `draft` của chính mình; upload ảnh qua `media`, gắn `category_id`, `tags`, `seo_*` |
| **UC09** | Xuất bản / Ẩn & Ghim Hero / Tin hot | Editor, Admin (`articles.update`) | Đổi `status` (`published`/`hidden`/`draft`), gán `is_featured`, `featured_order`, `is_hot`, ghi `updated_by` & `adminlogs` |
| **UC10** | Quản lý Chuyên mục & Thẻ | Editor, Admin (`categories.*`, `tags.*`) | CRUD `categories` (chống vòng lặp `parent_id`, `SoftDeletes`, chặn xóa khi có bài) và `tags` |
| **UC11** | Kiểm duyệt & Trả lời Bình luận | Editor, Admin (`comments.*`) | Duyệt `approved`/`rejected`/`hidden` hoặc trả lời với `admin_id`; đồng bộ `articles.comment_count` trong DB Transaction |
| **UC12** | Quản lý Nhân sự, Vai trò & Độc giả | Admin (`admins.*`, `roles.*`, `members.*`) | Ma trận phân quyền 5 hành động (`role_permission`), gán nhiều vai trò (`admin_role`), phòng ban (`depart_id`), khóa/mở `members` & `admin` |
| **UC13** | Quản lý Banner & Vị trí Quảng cáo | Admin (`banners.*`) | CRUD `ad_positions` & `banners` theo `position_id` (5 vị trí), lịch chạy `start_at`/`end_at` |
| **UC14** | Đăng ký & Quản lý Bản tin (Newsletter) | Guest, Độc giả, Admin (`newsletter.*`) | Upsert email vào `newsletter_subscribers`; Admin xem, hủy đăng ký, lọc theo trạng thái |
| **UC15** | Media, Phòng ban, Cấu hình & Audit Log | Admin / Nhân sự được cấp quyền | Quản lý thư viện `media`, `departments`, `site_settings`, cấu hình `sidebar_items` động và tra cứu nhật ký `adminlogs` |

---

## 4. Sơ đồ Use Case tổng thể (Mermaid)

```mermaid
flowchart LR
    Guest["Khách & Độc giả (members)"]
    Author["Tác giả (admin + role author)"]
    Editor["Biên tập viên (admin + role editor)"]
    Admin["Quản trị viên (admin + role admin)"]

    subgraph System["Hệ thống NewsUp 23 Bảng (Portal + CMS RBAC 5 Hành động)"]
        UC_Home(["UC01: Xem trang chủ tổng hợp"])
        UC_Cat(["UC02: Xem bài theo chuyên mục"])
        UC_Tag(["UC03: Lọc bài theo thẻ Tag"])
        UC_Search(["UC04: Tìm kiếm Fulltext"])
        UC_Detail(["UC05: Chi tiết bài viết & Video"])
        UC_Comment(["UC06: Gửi & trả lời bình luận"])
        UC_Auth(["UC07: Đăng nhập / Đăng ký (members vs admin)"])
        UC_News(["UC14: Đăng ký nhận bản tin"])

        UC_Draft(["UC08: Soạn thảo & sửa bài nháp"])
        UC_Publish(["UC09: Xuất bản, ẩn & ghim Hero/Hot"])
        UC_Taxonomy(["UC10: Quản lý chuyên mục & thẻ"])
        UC_ModCmt(["UC11: Kiểm duyệt & trả lời bình luận"])

        UC_RBAC(["UC12: Quản lý admin, members & ma trận roles"])
        UC_Banner(["UC13: Quản lý ad_positions & banners"])
        UC_Ent(["UC15: Media, Phòng ban, Settings & Audit Log"])
    end

    Guest --> UC_Home
    Guest --> UC_Cat
    Guest --> UC_Tag
    Guest --> UC_Search
    Guest --> UC_Detail
    Guest --> UC_Auth
    Guest --> UC_News

    Author --> UC_Draft
    Editor --> UC_Publish
    Editor --> UC_Taxonomy
    Editor --> UC_ModCmt
    Admin --> UC_RBAC
    Admin --> UC_Banner
    Admin --> UC_Ent

    Editor -. "đầy đủ quyền biên tập" .-> Author
    Admin -. "toàn quyền 65 permissions" .-> Editor

    UC_Comment -. "<<extend>>" .-> UC_Detail
    UC_Home -. "<<include>>" .-> UC_Cat
    UC_Draft -. "<<include>>" .-> UC_Auth
    UC_Publish -. "<<include>>" .-> UC_Auth
    UC_Taxonomy -. "<<include>>" .-> UC_Auth
    UC_ModCmt -. "<<include>>" .-> UC_Auth
    UC_RBAC -. "<<include>>" .-> UC_Auth
    UC_Banner -. "<<include>>" .-> UC_Auth
    UC_Ent -. "<<include>>" .-> UC_Auth
```

---

## 5. Phân tích Nghiệp vụ Chi tiết từng Chức năng (`UC01` – `UC15`)

> Mọi quy tắc dữ liệu dưới đây ánh xạ trực tiếp tới **23 bảng MySQL** trong [database/migrations/](../database/migrations/) và giao diện chuẩn 100% Web Match trong [DESIGN.md](../DESIGN.md).

### Nhóm A: Chức năng Cổng Độc giả (`frontend-user`)

#### UC01. Xem Trang chủ Tổng hợp (`/`)
- **Tác nhân:** Khách vãng lai / Thành viên `members`.
- **Điều kiện tiên quyết:** Hệ thống CSDL có `categories.is_active = 1`, `articles.status = 'published' AND deleted_at IS NULL`, `banners.is_active = 1`.
- **Luồng xử lý & Truy vấn dữ liệu:**
  1. **Điều hướng Header & Topbar:** Truy vấn `categories` (`is_active = 1 AND show_on_menu = 1 AND deleted_at IS NULL`), sắp xếp `display_order ASC` dựng menu 6 mục + cây con `parent_id`.
  2. **Khối Hero (7 bài nổi bật):** Lấy `articles` (`status = 'published' AND is_featured = 1 AND deleted_at IS NULL`), sắp xếp `featured_order ASC, published_at DESC`, `LIMIT 7` (5 bài slider trái + 2 bài dọc phải).
  3. **4 Khối chuyên mục trang chủ (`show_on_home = 1`):** Gom bài thuộc chuyên mục đó hoặc chuyên mục con đang `is_active = 1`:
     - `Chuyện lạ`: `LIMIT 4` (lưới 4 cột, badge `#32c997`, hộp `.blog-content` viền `#e8ecf0`).
     - `Sức mạnh số` & `Du lịch`: `LIMIT 5` mỗi khối (`1` bài lớn trái hiển thị ngày trước tiêu đề + `4` bài nhỏ phải, không badge, không viền hộp).
     - `Thể thao`: danh sách dọc kèm ảnh, badge `#32c997`, nút ghép `.more` (`ĐỌC THÊM` | `comment_count`) và nút `.loadmore`.
  4. **Banner giữa trang & Sidebar Trang chủ:**
     - `home_middle`: `1` banner hợp lệ từ `banners` JOIN `ad_positions` (`code = 'home_middle'`).
     - `Tin hot`: `8` bài `is_hot = 1` hiển thị dạng carousel `2` slide × `4` dòng.
     - Tab `ĐỌC NHIỀU | MỚI NHẤT`: `6` bài theo `view_count DESC` / `published_at DESC`.
     - `Quảng cáo` 2×2: tối đa `4` banner thuộc `ad_positions.code = 'sidebar_top'`.

#### UC02. Xem Tin theo Chuyên mục & Sidebar Trang con (`/[categorySlug]`)
- **Tác nhân:** Khách vãng lai / Độc giả `members`.
- **Luồng xử lý:**
  1. Tìm `categories` theo `slug` với `is_active = 1 AND deleted_at IS NULL`; nếu không tồn tại -> `404`.
  2. Xây dựng Breadcrumb (`Trang chủ > [Chuyên mục cha] > Tên chuyên mục`), gom ID chuyên mục hiện tại + chuyên mục con `is_active = 1`.
  3. Truy vấn **6 bài/trang** (`ORDER BY published_at DESC`), kèm Sidebar trang con 4 widget (`NỔI BẬT | MỚI NHẤT`, `Quảng cáo` 2×2, `Video` YouTube `370×315`, form `Đăng ký nhận tin`).

#### UC03. Lọc Tin theo Thẻ (`/tag/[slug]`)
- Truy vấn qua `tags` và `article_tags` liên kết `articles` (`status = 'published' AND deleted_at IS NULL`, `categories.is_active = 1`), phân trang 6 bài/trang.

#### UC04. Tìm kiếm Bài viết (`/search?query=...`)
- Cắt khoảng trắng hai đầu (`trim`), giới hạn độ dài an toàn, dùng Eloquent / Prepared Statement 100%:
  - Nếu từ khóa `>= 3` ký tự: ưu tiên chỉ mục toàn văn `MATCH(title, summary, content) AGAINST (? IN NATURAL LANGUAGE MODE)`.
  - Nếu `< 3` ký tự hoặc `FULLTEXT` trả `0` dòng: tự động fallback sang `LIKE` trên `title` và `summary`.
  - Nếu `0` kết quả -> hiển thị thông điệp `"KHÔNG TÌM THẤY BẤT KỲ KẾT QUẢ NÀO VỚI TỪ KHÓA TRÊN."`.

#### UC05. Xem Chi tiết Bài viết & Video (`/[slug]`)
- Truy vấn `articles` JOIN `categories` JOIN `admin` (tác giả) theo `slug` với điều kiện `articles.status = 'published' AND articles.deleted_at IS NULL AND categories.is_active = 1`.
- Tăng nguyên tử `articles.view_count = view_count + 1`.
- Tải kèm `tags` (`.tag-share`), khung `video_url` (nếu khác `NULL`), bài viết liên quan, cây bình luận `comments` (`status = 'approved'`) kết hợp tác giả bình luận từ `members` / `admin` / `guest_name`, và metadata `comment_count` + `BỞI <admin.full_name>`.

#### UC06. Gửi & Trả lời Bình luận (trên trang Chi tiết bài)
- **Đầu vào:** `article_slug`, `parent_id` (tùy chọn), `content`; khách chưa đăng nhập gửi thêm `guest_name`, `guest_email`.
- **Ràng buộc danh tính (`chk_comments_author_present` trong MySQL):**
  - Thành viên `members` đã đăng nhập: tự động gắn `member_id = auth_member.id` (`admin_id = NULL`, `guest_name = NULL`, `guest_email = NULL`).
  - Khách vãng lai: bắt buộc `guest_name` (2–100 ký tự) và `guest_email` hợp lệ (`<= 150` ký tự).
  - BTV/Admin trả lời từ CMS: gắn `admin_id = auth_admin.id`.
- Mọi bình luận gửi từ cổng độc giả ép trạng thái **`status = 'pending'`**, lọc XSS trước khi lưu và không tự tăng `comment_count` cho tới khi được duyệt.

#### UC07. Đăng ký, Đăng nhập & Quản lý Tài khoản (`members` vs `admin`)
- **Độc giả (`members`):**
  - Đăng ký qua `POST /api/v1/auth/register` -> kiểm tra duy nhất `email` (`uq_members_email`), `username` (`uq_members_username`), tự sinh mã `mem_code` (`MEMxxxxx`), băm mật khẩu `bcrypt`, gán `status = 'active'`.
  - Đăng nhập qua `POST /api/v1/auth/login` -> cấp Laravel Sanctum Token (`tokenable_type = 'App\Models\Member'`), cập nhật `members.last_login_at`. Quản lý hồ sơ & đổi mật khẩu tại `/account`.
- **Nhân sự CMS (`admin`):**
  - Đăng nhập qua `POST /api/v1/admin/auth/login` (hoặc `/api/v1/auth/login` xác nhận `account_type = 'admin'`) -> kiểm tra `admin.status = 'active'`, cập nhật `admin.last_login_at`, nạp danh sách `roles`, danh sách slug `permissions` và cây `sidebar_items` tương ứng.
  - Tài khoản `status = 'locked'` bị từ chối `403` và thu hồi toàn bộ token đang hoạt động.

#### UC14. Đăng ký Nhận Bản tin (`Newsletter`)
- Chuẩn hóa email lowercase (`trim`), thực hiện upsert trên `newsletter_subscribers` (`uq_newsletter_email`): chưa có -> `INSERT` (`active`), đã hủy -> khôi phục `active`, đang `active` -> trả xác nhận idempotent không lỗi trùng lặp.

---

### Nhóm B: Chức năng Quản trị CMS (`frontend-admin` & `/api/v1/admin/*`)

> **RBAC Gate (`EnsureAdminHasPermission`):** Mọi endpoint `/api/v1/admin/*` yêu cầu Sanctum Token thuộc model `App\Models\Admin` (chặn `403` tuyệt đối đối với tài khoản `Member`), kiểm tra `admin.status = 'active'`, và kiểm tra slug quyền `<module>.<action>` thông qua `admin_role` → `role_permission` → `permissions`. Mọi thay đổi dữ liệu quan trọng ghi vết vào `adminlogs`.

#### UC08. Soạn thảo & Chỉnh sửa Bài viết (`articles.manage`, `articles.add`, `articles.edit`, `articles.del`)
- **Giới hạn Tác giả (`!hasPermission('articles.update')`):** Chỉ được xem/tạo/sửa/xóa mềm các bài do chính mình viết ở trạng thái nháp (`author_id === admin.id && status === 'draft'`). Gửi `published`/`hidden` hoặc `is_featured`/`is_hot` bị chặn **`403`**.
- **Luồng lưu:** Kiểm tra `title`, `content` (lọc script độc hại), `category_id` hợp lệ, sinh `slug` duy nhất, lưu thumbnail (hỗ trợ chọn từ `media` hoặc upload mới), cập nhật `seo_title`, `seo_description`, `seo_keywords` và đồng bộ `article_tags` trong `DB::transaction(...)`.

#### UC09. Xuất bản, Ẩn bài & Ghim Tin nổi bật / Tin hot (`articles.update`)
- Chuyển vòng đời `draft` ↔ `published` ↔ `hidden`, ghi `published_at` và `updated_by = admin.id`.
- Bật/tắt `is_featured` (`featured_order = 1..7`) cho Hero và `is_hot` cho widget `Tin hot`.
- Bài xóa được đưa vào `deleted_at` (SoftDeletes) hoặc khôi phục an toàn.

#### UC10. Quản lý Chuyên mục & Thẻ (`categories.*`, `tags.*`)
- **Chuyên mục (`categories`):** Quản lý tên, `slug`, cây cha-con `parent_id` (chặn vòng lặp cha-con), `display_order`, `show_on_menu`, `show_on_home`, `is_active`, SEO meta. Chặn xóa chuyên mục đang có bài viết (`ON DELETE RESTRICT`).
- **Thẻ (`tags`):** CRUD thẻ; xóa thẻ tự dọn `article_tags` (`ON DELETE CASCADE`).

#### UC11. Kiểm duyệt & Trả lời Bình luận (`comments.*`)
- Lọc hàng đợi theo `status` (`pending`, `approved`, `rejected`, `hidden`).
- Trong `DB::transaction(...)`: đổi `comments.status` và tính lại chính xác `articles.comment_count = COUNT(*)` từ các bình luận `status = 'approved'`.
- Khi nhân sự bấm **Trả lời**, tạo bình luận con (`parent_id`, `admin_id = current_admin.id`, `status = 'approved'`) và cập nhật `comment_count`.

#### UC12. Quản lý Nhân sự, Vai trò & Độc giả (`roles.*`, `admins.*`, `members.*`)
- **Quản lý Vai trò (`/roles`):** Ma trận checkbox **13 module con × 5 hành động** (`manage`, `add`, `edit`, `del`, `update` = `65` quyền, nhóm theo 3 nhóm cha `Nội dung & Tương tác`, `Phân quyền & Thành viên`, `Hạ tầng & Hệ thống`). Đồng bộ bảng `role_permission` trong transaction.
- **Quản lý Nhân sự CMS (`/users`):** CRUD tài khoản `admin`, gán phòng ban `depart_id`, gán nhiều vai trò (`admin_role`), khóa/mở khóa (tự động thu hồi Sanctum token khi khóa). **Bảo vệ an toàn:** không cho tự khóa/xóa chính mình hoặc gỡ hết quyền quản trị (`roles.manage` / `admins.manage`) khỏi admin `active` cuối cùng; chặn xóa nhân sự đang đứng tên bài viết (`ON DELETE RESTRICT`).
- **Quản lý Độc giả (`/members`):** Xem danh sách `members` (`mem_code`, email, SĐT, ngày đăng nhập cuối), lọc trạng thái và khóa/mở khóa (thu hồi token ngay khi khóa).

#### UC13. Quản lý Banner & Vị trí Quảng cáo (`banners.*`)
- Quản lý danh mục 5 vị trí quảng cáo `ad_positions` (`header_top`, `home_middle`, `sidebar_top`, `sidebar_bottom`, `article_bottom`).
- CRUD `banners` gắn `position_id`, ảnh, URL đích, `display_order`, `is_active`, hiệu lực `start_at` – `end_at` (`end_at >= start_at`).

#### UC15. Quản lý Media, Phòng ban, Cấu hình & Nhật ký Audit
- **Thư viện Media (`media.*`):** Quản lý tập trung ảnh đã upload (`storage/app/public/uploads`), kích thước, MIME type, `alt_text`, `caption`.
- **Phòng ban (`departments.*`):** Quản lý cơ cấu phòng ban biên tập/kỹ thuật (`Ban Biên tập`, `Phóng viên Tin tức`, `Quản trị Hệ thống`) gắn với `admin.depart_id`.
- **Cấu hình hệ thống (`settings.*`):** Cấu hình tên site, mô tả, footer, thông số liên hệ & SEO qua `site_settings.setting_value`.
- **Menu Sidebar động (`sidebar_items`, `sidebar_item_permissions`):** API `/api/v1/admin/sidebar` tự động lọc `11` mục menu trái CMS theo tập quyền thực tế của `admin` đang đăng nhập.
- **Nhật ký Audit (`logs.*`):** Tra cứu `adminlogs` ghi nhận người thực hiện, module, hành động, đối tượng (`entity_type`/`entity_id`), giá trị trước/sau (`old_values`/`new_values`), IP và User-Agent.
