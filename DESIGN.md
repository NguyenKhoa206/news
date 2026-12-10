# NewsUp — Design System Reference (Modern Editorial · UI/UX Pro Max)

> **Single Source of Truth:** Hệ thống thiết kế hoàn chỉnh được khởi tạo bằng **UI/UX Pro Max** và hiệu chỉnh theo đúng bản sắc thương hiệu **NewsUp** (Emerald Mint `#32C997` / `#169C70` + Editorial Slate `#0F172A` / `#1E293B` + `Be Vietnam Pro` & `Source Serif 4`):
> - **Master Tokens & Rules:** `design-system/newsup/MASTER.md`
> - **Page Overrides:**
>   - `design-system/newsup/pages/homepage.md` (Trang chủ Hero-Centric & Editorial Feed)
>   - `design-system/newsup/pages/article-reading.md` (Trang đọc bài viết dài, thanh tiến độ đọc, bình luận)
>   - `design-system/newsup/pages/admin-cms.md` (Cổng quản trị CMS mật độ cao)
>
> *(Bên dưới là bảng đối chiếu di sản từ giao diện NewsUp gốc dùng để giữ tính nhất quán thương hiệu và cấu trúc chuyên mục.)*

---

## Tokens — Colors

| Role | Token | Exact CSS Value | Where it is used on NewsUp |
|---|---|---|---|
| Brand / Accent Primary | `--color-accent` | `#32c997` / `rgb(50, 201, 151)` | Menu active & hover nền kín `96px`, chữ `.category` trên Hero, nền nhãn `.category` trên thẻ tin (`Chuyện lạ`, `Thể thao`, Chuyên mục), tab Sidebar active/hover (`ĐỌC NHIỀU`, `NỔI BẬT`), hover liên kết/tiêu đề/pagination/breadcrumb/nút `ĐỌC THÊM`/`ĐĂNG KÝ`, nút `.btn-primary` (`Gửi bình luận`, `Tìm kiếm`, `Đăng nhập`, `Đăng ký`), dấu dot slider active, tên tác giả `BỞI ...`, link footer `Avent Team` / `Sapo` |
| Page Canvas | `--color-bg` | `#ffffff` / `rgb(255, 255, 255)` | Nền toàn trang (`body`), nền Header, nền thẻ tin, nền dropdown menu, nền tab bar, nền input, nền Footer |
| Lazy Image Placeholder | `--color-lazy-bg` | `#ebebeb` | Nền chờ tải ảnh (`img.lazyload`), viền đường phân tách danh sách `.loop-blog` / `.aside-content` |
| Border Subtle / Card | `--color-border-subtle` | `#e8ecf0` / `rgb(232, 236, 240)` | Viền đáy Topbar (`.htop`), viền đỉnh Copyright Footer, viền hộp nội dung thẻ `Chuyện lạ` & Chuyên mục (`.blog-content`), viền nút `.more` (`ĐỌC THÊM`), `.loadmore`, input/button `Đăng ký nhận tin` (`.upfor`), viền dot slider chưa chọn |
| Border Section / Divider | `--color-border-section` | `#ebebea` / `rgb(235, 235, 234)` | Đường kẻ chân `2px` dưới tiêu đề khối (`.title_module_main h2`, `.header-blog`, `.article-title`, `h3` trong tab Sidebar), đường kẻ đỉnh `2px` của Footer (`.mid-footer .border-top`), đường kẻ phân cách `1px` dưới từng mục `Tin hot` và từng bài tab Sidebar |
| Border Subpage / Pager | `--color-border-sub` | `#f3f3f3` / `rgb(243, 243, 243)` | Viền trên & dưới thanh `.breadcrumb`, viền nút `.pagination .page-link` |
| Border Form / Article | `--color-border-input` | `#eaebf3` / `rgb(234, 235, 243)` | Viền input & textarea form bình luận (`.form-control`), viền đáy vùng `.tag-share` và từng dòng `#article-comments .article-comment` |
| Border Dropdown | `--color-border-menu` | `#e5e6ec` | Đường kẻ đáy từng mục trong menu xổ xuống (`.item_small li a`) |
| Text Primary Ink | `--color-ink` | `#0c0c0c` / `rgb(12, 12, 12)` | Màu chữ mặc định (`body`), chữ tiêu đề khối `span/a`, chữ tab chưa chọn (`MỚI NHẤT`), tiêu đề chi tiết bài `H1` (`.article-title`), nội dung bài viết (`.rte`), tên & nội dung bình luận (`#article-comments`), nút `ĐĂNG KÝ` newsletter |
| Text Heading | `--color-heading` | `#2f3e42` / `rgb(47, 62, 66)` | Tiêu đề thẻ bài `.blog-full h3 a`, chữ `H1` trang Chuyên mục (`.header-blog h1`), tiêu đề cột Footer (`.footer .title-menu`), chữ `BỞI` metadata bài chi tiết (`.post-time`) |
| Text Card Body / List | `--color-body` | `#1b1b1b` / `rgb(27, 27, 27)` | Đoạn sapo thẻ tin (`.summary_item_blog`), liên kết tiêu đề `Tin hot` (`.blog_hot p a`), tiêu đề bài nhỏ trong tab Sidebar (`.blog-tab .blog-content h3 a`) |
| Text Nav / Pager / Hover Alt | `--color-nav` | `#333333` / `rgb(51, 51, 51)` | Liên kết menu chính khi chưa active, chữ nút phân trang (`.page-link`), hover của nhãn `.entry .category` trên Hero và hover link `.copyright a` |
| Text Button Secondary | `--color-btn-dark` | `#223040` | Chữ nút `ĐỌC THÊM` (`.more span`), nút `.loadmore` dưới khối `Thể thao`, input email trong `.upfor` |
| Text Topbar Muted | `--color-muted-topbar` | `#90979f` / `rgb(144, 151, 159)` | Liên kết Topbar trái (`.topbar-mn`) và liên kết tài khoản Topbar phải (`.accoutlink a, span`) |
| Text Footer Link | `--color-muted-footer` | `#a9acb0` / `rgb(169, 172, 176)` | Danh sách liên kết 6 cột trong Footer (`.li_menu a`) |
| Text Breadcrumb / Label | `--color-muted-crumb` | `#898989` | Liên kết cha trong `.breadcrumb` |
| Text Card Timestamp | `--color-muted-date` | `#d4d4d4` / `rgb(212, 212, 212)` | Ngày đăng (`dd/mm/yyyy`) trên thẻ tin `.blog-full .time` ở Trang chủ và Trang Chuyên mục |
| Text Comment Counter | `--color-muted-cmt` | `#dfe2e6` | Số & icon bình luận (`.more .comment`) trên thẻ bài khối `Thể thao` |
| Text Share / Icon / Meta | `--color-muted-share` | `#7b7b7b` / `#b1b1b1` / `#acacac` / `#bbbdc9` | Nhãn `.tag-share` (`#7b7b7b`), icon MXH mặc định (`#b1b1b1`), ngày bình luận (`#acacac`), cụm đếm bình luận đầu bài chi tiết (`#bbbdc9`) |
| Placeholder / Slider Icon | `--color-placeholder-ui` | `#cdcfdd` | Placeholder trong input/textarea form và màu mũi tên SVG Slider Hero |
| Hero Text On Photo | `--color-white` | `#ffffff` / `rgb(255, 255, 255)` | Chữ tiêu đề Hero Slider (`40px`), tiêu đề Hero Side (`20px`), ngày đăng trên ảnh Hero (`.entry .time`), chữ trên badge `.category`, tab active, nút `.btn-primary`, menu active/hover |

---

## Tokens — Typography

- **Font chính (`--font-sans`):** `"Open Sans", HelveticaNeue, "Helvetica Neue", sans-serif` (Google Fonts weights `400, 700` thực nạp từ CSS; stylesheet dùng `400`, `600`, `700`).
- **Font phụ nạp kèm:** `"Roboto Condensed", sans-serif` (`400, 700`) được link sẵn trong HTML gốc; Topbar `.accoutlink a/span` dùng `Arial, sans-serif`.

| Scale Role | CSS Class / Element | Size / Line-Height | Weight | Color | Where it is used |
|---|---|---|---|---|---|
| Hero Slider Title | `.entry h3 a` (desktop) | `40px` / `46px` | `600` (`500`–`600`) | `#ffffff` (hover `#32c997`) | Tiêu đề 5 bài trong Slider trái khối Hero (`max-width: 991px` thu về `20px / 24px`) |
| Hero Side Card Title | `.slider-banner-right .entry h3 a` | `20px` / `27px` | `600` | `#ffffff` (hover `#32c997`) | Tiêu đề 2 bài xếp dọc cột phải khối Hero |
| Section Heading / H1 | `.title_module_main h2`, `.header-blog h1`, `.article-title`, `.title-form-coment` | `24px` / `28px`–`30px` | `700` | `#2f3e42` / `#0c0c0c` | Tên 4 khối chuyên mục, `Tin hot`, `Quảng cáo`, tiêu đề Chuyên mục `H1`, tiêu đề bài chi tiết `H1`, tiêu đề form bình luận |
| Card Title (`H3`) & Footer Title | `.blog-full h3 a`, `.footer .title-menu` | `18px` / `27px` (`normal` ở Footer) | `600` (card), `700` (footer) | `#2f3e42` (hover `#32c997`) | Tiêu đề thẻ bài Trang chủ / Chuyên mục và tiêu đề 6 cột Footer |
| Footer Link | `.footer .list-menu .li_menu a` | `16px` / `32px` | `400` | `#a9acb0` (hover `#32c997`) | Liên kết trong 6 cột Footer |
| Body, Nav, Tab, Summary, Form | `body`, `.nav-item > a`, `.tabs-title li`, `.blog_hot p a`, `.blog-tab h3 a`, `.summary_item_blog`, `.breadcrumb`, `.page-link`, `.rte` | `14px` / `20.4px`–`30px` (`96px` nav desktop) | `400` (body/sapo/breadcrumb/rte), `600` (badge `.blog-image .category`), `700` (nav/tab/`Tin hot`/sidebar item/button) | `#0c0c0c`, `#1b1b1b`, `#333333` | Toàn bộ nội dung đọc, sapo (`24px` lh), menu ngang, tab, danh sách `Tin hot`, breadcrumb, phân trang |
| Topbar, Dates, Hero Cat, ĐỌC THÊM | `.htop .topbar-mn`, `.entry .category`, `.entry .time`, `.blog-full .time`, `.more span` | `12px` / `20.4px` (`50px` topbar) | `400` (topbar), `600` (Hero time), `700` (Hero category, `.time`, `.more span`) | `#90979f`, `#32c997`, `#ffffff`, `#d4d4d4`, `#223040` | Link topbar trái, nhãn chuyên mục trên Hero, ngày đăng, chữ nút `ĐỌC THÊM` |

---

## Tokens — Spacing & Shapes

- **Container & Gutter:** `.container` rộng `1200px` trên desktop `>= 1200px` (`padding: 0 15px`, vùng nội dung `1170px`), lưới Bootstrap 12 cột (`gutter: 30px`, mỗi cột `padding-inline: 15px`). Khối `.slider` áp dụng `.sl-right { padding-right: 0 }` và `.banner-slider { padding-left: 7px/8px }`.
- **Vertical Rhythm:**
  - `.slider` (`margin-bottom: 30px`), `.section_strange` (`margin-bottom: 30px`), `.section_blog_power` & `.section_blog_travel` (`margin-bottom: 30px`, `.blog-full` `padding-bottom: 30px`).
  - `.title_module_main h2`: `padding-bottom: 15px; margin-bottom: 20px; border-bottom: 2px solid #ebebea`.
  - `.blog_hot`: `margin-bottom: 50px` (`p` `margin-bottom: 10px; padding-bottom: 10px`).
  - `.blog-tab`: `margin-bottom: 30px` (`tabs-title` `margin-bottom: 20px`; `.blog-full` `margin-bottom: 20px; padding-bottom: 15px`).
  - `.wrap_banner`: `padding-bottom: 30px`.
  - `.bread-crumb`: `margin-bottom: 30px`.
- **Corner Radius & Shadows:**
  - Giao diện báo chí phẳng (`box-shadow: none`) và **`border-radius: 0px`** cho thẻ bài, nhãn chuyên mục, ô menu active, nút `ĐỌC THÊM`/`.loadmore`/`Gửi bình luận`/`ĐĂNG KÝ`/`Tìm kiếm`/`Đăng nhập`, ô input/textarea và ô phân trang.
  - Ngoại lệ `border-radius: 50%` có trong CSS thật: chấm chỉ báo Slider Hero (`12px × 12px`), ảnh đại diện bình luận (`50px`), avatar drawer mobile (`50px`), icon chia sẻ MXH (`.social-media a`), badge đếm số trên icon giỏ hàng Topbar (nếu có).

---

## Components (Đo đúng theo HTML & CSS thực tế)

1. **Topbar (`.htop`):**
   - Cao `52px` (`line-height: 50px; border-bottom: 1px solid #e8ecf0`).
   - Trái: 3 liên kết `TRANG CHỦ` (`/`), `TIN TỨC` (`/tin-tuc`), `THỂ THAO` (`/tin-the-thao`), `12px`, `#90979f`, hover `#32c997`, `margin-right: 42px`.
   - Phải: `Đăng nhập / Đăng ký` (khi chưa đăng nhập) hoặc `Tài khoản / Đăng xuất`, `14px`, `#90979f`, hover `#32c997`. *(Demo Sapo có kèm `.top-cart-contain` `/cart` cạnh phải; khi chạy cổng tin tức thuần sẽ ẩn `/cart` và giữ đúng kích thước/căn phải của cụm tài khoản).*

2. **Header & Thanh điều hướng (`.header`):**
   - Cao `96px`, nền `#ffffff`. **Không có ô tìm kiếm hay nút kính lúp trên Header** (tính năng tìm kiếm mở tại route `/search`).
   - Trái: Ảnh logo `NewsUp.` (`118px × 21px`, `logo.png` căn giữa chiều dọc trong `96px`).
   - Phải (Desktop `>= 992px`): Menu ngang 6 mục (`Trang chủ`, `Tin tức`, `Thể thao`, `Du lịch`, `Sức mạnh số`, `Chuyện lạ`), `14px bold #333333`, `line-height: 96px`, `padding: 0 15px` (`padding: 0 7px` ở `<= 1199px`). Mục `.active > a` và `:hover > a` phủ nền kín `96px` màu `#32c997`, chữ `#ffffff`.
   - Submenu đa cấp (`.item_small`): nền `#ffffff`, rộng `200px`, mỗi mục `14px` `#0c0c0c`, `padding: 12px 10px 12px 0`, `border-bottom: 1px solid #e5e6ec`, hover `#32c997`.
   - Mobile/Tablet (`< 1200px`): Hiện nút hamburger `.nav-mobile-button` (`a[href="#nav-mobile"]`, `i.fa.fa-align-justify`, `26px`, `#333`), mở drawer `.menu_mobile` (`280px` trượt từ trái, khối `.acction` nền `#32c997` + danh sách chuyên mục nền `#fff`, viền `#e4ebf0`).

3. **Khối Hero (`awe-section-1`):**
   - Bố cục `8 / 4` (`785px × 628px` Slider trái + cột phải 2 thẻ xếp dọc, mỗi ảnh cao `313px`, tổng ~`628px`).
   - **Không có lớp phủ dark gradient scrim trong CSS** — chữ `.entry` đặt trực tiếp lên ảnh (`bottom: 38px; left: 30px; right: 30px` cho slide trái; `bottom: 13px` cho 2 thẻ phải).
   - Nhãn chuyên mục Hero `.entry .category`: **không có nền hộp**, chỉ là chữ `12px bold uppercase #32c997` (hover `#333`).
   - Tiêu đề `.entry h3 a`: `40px / 46px` (`600`, `#fff`, hover `#32c997`) trên slide trái; `20px / 27px` trên 2 thẻ phải. Ngày `.entry .time`: `12px`, `600`, `#fff`, `uppercase`.
   - Điều khiển Slider (`.home-slider`): 2 mũi tên `.swiper-button-prev` (`left: 25px`, `top: 60px`) & `.swiper-button-next` (`left: 50px`, `top: 60px`), icon SVG `20px #cdcfdd`, hover nền & viền `#32c997`; 5 chấm `.swiper-pagination-bullet` `12px × 12px` tròn, viền `1px solid #e8ecf0`, ở **góc trên giữa** (`top: 25px` trên desktop, chuyển xuống `bottom: -15px` ở `<= 767px`), dot active/hover nền & viền `#32c997`.

4. **4 Khối Chuyên mục Trang chủ (Mỗi khối khác nhau rõ rệt về cấu trúc & vị trí badge):**
   - **Khối 2 — `Chuyện lạ` (`.section_strange`, lưới 4 cột `col-lg-3 col-md-3 col-sm-6`):**
     - Ảnh chữ nhật trên (`height: 225px`), **CÓ nhãn `.category` nền `#32c997` chữ `#fff` `14px` `600` `uppercase` `padding: 4px 9px` đè góc dưới-trái (`bottom: 20px; left: 20px`)**.
     - Khối chữ `.blog-content` bên dưới có **viền hộp `border: 1px solid #e8ecf0; padding: 16px 20px 23px`** gồm: Tiêu đề `h3 a` (`18px/27px #2f3e42`, hover `#32c997`) -> Ngày `.time` (`12px bold #d4d4d4`) -> Sapo `.summary_item_blog` (`14px/24px #1b1b1b`). Không có nút `ĐỌC THÊM`.
   - **Khối 3 & 4 — `Sức mạnh số` (`.section_blog_power`) & `Du lịch` (`.section_blog_travel`, bố cục `6 / 6` = `1 lớn + 4 nhỏ`):**
     - **KHÔNG có nhãn `.category` đè ảnh và KHÔNG có viền hộp `.blog-content`.**
     - Thẻ lớn bên trái: Ảnh lớn (`height: 456px`) -> Ngày `.time` (**nằm trên tiêu đề**) -> Tiêu đề `h3 a` -> Sapo.
     - 4 thẻ nhỏ bên phải xếp dọc (`padding-bottom: 30px`): Ảnh trái `.blog-small` (`width: 30%`, `height: 136px`) + nội dung phải `.content-small` (`width: 70%; padding-left: 20px`) theo thứ tự Tiêu đề `h3 a` -> Ngày `.time` -> Sapo.
     - Ngay cuối khối `Du lịch`: Banner ngang toàn chiều rộng `.banner img` (`width: 100%; height: 149px`).
   - **Khối 5 trái — `Thể thao` (`.blog_sport`, cột `col-lg-8 col-md-8`):**
     - Danh sách dọc các bài (`padding-bottom: 30px`), mỗi bài chia 50/50:
       - Trái `.blog-image` (`50%`, ảnh `height: 308px`) **CÓ nhãn `.category` nền `#32c997` góc dưới-trái (`bottom: 20px; left: 20px`)**.
       - Phải `.blog-content` (`50%; padding-left: 30px`, không viền hộp): Tiêu đề `h3 a` -> Ngày `.time` -> Sapo -> Cụm nút ghép `.more` (`display: inline-block; border: 1px solid #e8ecf0; margin-top: 8px`) gồm `ĐỌC THÊM` (`12px bold #223040; padding: 10px 20px 10px 19px; border-right: 1px solid #e8ecf0`) + bộ đếm bình luận `.comment` (`#dfe2e6; font-size: 18px; padding: 0 15px` + icon bình luận). Khi hover `.more`, cả viền, chữ và icon chuyển `#32c997`.
     - Cuối danh sách: Nút `.loadmore` toàn chiều rộng cột 8 (`ĐỌC THÊM`, `border: 1px solid #e8ecf0; padding: 10px 0; color: #223040; font-weight: 700; text-transform: uppercase`), hover nền & viền `#32c997`, chữ `#fff`.

5. **Sidebar Trang chủ vs Sidebar Trang con (`col-lg-4 col-md-4`):**
   - **Sidebar Trang chủ (`.awe-section-5` phải):**
     1. *`Tin hot` (`.blog_hot`):* Tiêu đề `24px bold #2f3e42` (`border-bottom: 2px solid #ebebea; padding-bottom: 15px; margin-bottom: 20px`). Carousel đa hàng `.swiper_hot` gồm `8` bài chia **2 slide ngang × 4 dòng dọc** (hiển thị 4 dòng chữ đậm không ảnh mỗi slide); mỗi dòng `p` (`border-bottom: 1px solid #ebebea; margin-bottom: 10px; padding-bottom: 10px`), link `14px/24px bold #1b1b1b`, hover `#32c997`.
     2. *Tab `ĐỌC NHIỀU | MỚI NHẤT` (`.blog-tab`):* `ul.tabs.tabs-title` nền `#fff`, viền đáy `1px solid #ebebeb !important`, `margin-bottom: 20px`. Tab `li` cao `60px` (`padding: 15px; line-height: 30px; font-size: 14px bold uppercase`); tab `.current` (hoặc `:hover`) nền `#32c997`, chữ `#fff`; tab còn lại nền trong suốt, chữ `#0c0c0c`. Danh sách bên dưới tối đa 6 bài/tab: ảnh trái `30%`, phải `70%` (`padding-left: 20px`), `h3` có `border-bottom: 2px solid #ebebea` với link `14px/22px bold #1b1b1b`, bên dưới là ngày đăng; mỗi `.blog-full` ngăn cách bằng `border-bottom: 1px solid #ebebea; padding-bottom: 15px; margin-bottom: 20px`.
     3. *`Quảng cáo` (`.wrap_banner`):* Tiêu đề `Quảng cáo` (`24px`), lưới **2×2** gồm 4 ảnh vuông `170px × 170px` (khoảng cách `30px` dọc / gutter cột, `padding-bottom: 30px`).
   - **Sidebar Trang Chuyên mục & Chi tiết bài viết (`.left-content`, `370px`):**
     1. Tab **`NỔI BẬT | MỚI NHẤT`** (cấu trúc & CSS giống tab Trang chủ).
     2. **`Quảng cáo`** (lưới 2×2).
     3. **`Video`** (`.sidebar-video`): Tiêu đề `24px` + khung `iframe` YouTube `370px × 315px`.
     4. **`Đăng ký nhận tin`** (`.upfor`): Tiêu đề `24px` + `<form>` gồm `<input placeholder="Nhập email của bạn...">` (`padding: 14px 130px 14px 15px; border: 1px solid #e8ecf0; color: #223040; 14px`) ghép liền nút `<button>ĐĂNG KÝ</button>` đặt tuyệt đối góc phải (`border: 1px solid #e8ecf0; background: transparent; padding: 14px 31px; font-weight: 700; text-transform: uppercase`), hover nền & viền `#32c997`, chữ `#fff`.

6. **Các trang phụ trợ (Đo từ ảnh chụp & DOM thật):**
   - **Breadcrumb (`.bread-crumb`):** Toàn chiều rộng giữa Header và nội dung (`margin-bottom: 30px`), danh sách `.breadcrumb` có `padding: 20px 0; border-top: 1px solid #f3f3f3; border-bottom: 1px solid #f3f3f3; font-size: 14px`; link cha `#898989`, dấu phân cách `>`, mục hiện tại `#32c997`.
   - **Trang Chuyên mục (`.header-blog` & `.blog-main`):** Tiêu đề `H1` `24px bold #2f3e42` gạch chân `2px solid #ebebea`; lưới 2 cột (`.col-sm-6:nth-child(2n+1) { clear: left }`, tối đa 6 bài/trang), mỗi thẻ dùng đúng kiểu `blog-full` (ảnh có badge `#32c997` + hộp `.blog-content` `border: 1px solid #e8ecf0; padding: 16px 20px 23px`); phân trang `.nav_pagi .pagination` căn phải (nút vuông `border: 1px solid #F3F3F3; padding: 8px 13px; margin: 0 4px; color: #333`, active/hover `#32c997` chữ `#fff`).
   - **Trang Chi tiết bài viết (`.article-main`):** Tiêu đề `.article-title` (`24px/30px bold #0c0c0c; border-bottom: 2px solid #ebebea; padding-bottom: 30px`) -> dòng `.date` (`margin: 30px 0`) gồm `<i class="fa fa-comment"></i> 0` (`#bbbdc9`) + `BỞI` (`#2f3e42`) `<Tác giả>` (`#32c997`) -> nội dung `.rte` (`14px #0c0c0c`, ảnh căn giữa) -> hàng `.tag-share` (`padding: 20px 0; border-bottom: 1px solid #EAEBF3`: khối tags nét đứt `#ddd` + `Chia sẻ:` `#7b7b7b` & icon MXH `#b1b1b1`, hover `#32c997`) -> danh sách `#article-comments` (avatar tròn `50px`, tên `14px bold`, ngày `#acacac`) -> form `Viết bình luận của bạn:` (`24px bold`): 2 cột `Họ và tên` & `Email` (`height: 40px; border: 1px solid #eaebf3; placeholder #cdcfdd`) + textarea `Viết bình luận` + nút `Gửi bình luận` (`.btn-primary`: `#32c997`, chữ `#fff`, `0px` radius; hover `#fff` viền/chữ `#32c997`).
   - **Trang Tìm kiếm (`/search`) & Tài khoản (`/account/login`, `/account/register`):**
     - `/search`: Ô input `Tìm kiếm ...` (`width: 300px` desktop) ghép liền nút `#32c997` `Tìm kiếm`, kết quả hiển thị lưới bài viết khớp mẫu NewsUp.
     - `/account/login`: `ĐĂNG NHẬP TÀI KHOẢN`, bố cục 2 cột (trái: `Email *`, `Mật khẩu *`, nút `#32c997` `Đăng nhập` + link `Đăng ký`; phải: khung `Lấy lại mật khẩu`), nút MXH `Facebook` / `Google` tùy cấu hình hệ thống.
     - `/account/register`: `ĐĂNG KÝ TÀI KHOẢN`, lưới 2 cột (`Họ*`, `Tên *`, `Email *`, `Mật khẩu *`, `Số điện thoại: *`), nút `#32c997` `Đăng ký` + link `Đăng nhập`.

7. **Footer (`footer.footer`):**
   - Nền trắng `#ffffff`. Trong `.container` có `.border-top` (`border-top: 2px solid #ebebea`) mở đầu **6 cột đều nhau** (`.col-lg-2 col-md-4 col-sm-4 col-xs-12`): `Về chúng tôi`, `Hỗ trợ`, `Dịch vụ`, `Hướng dẫn`, `Điều khoản`, `Tin mới`; mỗi cột tiêu đề `18px bold #2f3e42` (`padding-top: 30px; margin-bottom: 15px`) và 6 link `16px/32px #a9acb0` (hover `#32c997`); trên mobile `< 768px` gập thành accordion dấu `+`/`-`.
   - Thanh đáy `.copyright`: Cao `51px`, `line-height: 40px; padding: 5px 0; border-top: 1px solid #e8ecf0; font-size: 14px`, hiển thị `© Bản quyền thuộc về Avent Team | Cung cấp bởi Sapo` với `Avent Team` và `Sapo` màu `#32c997` (hover `#333`).

---

## Layout & Breakpoints

- **Grid & Width:** Bootstrap 12-column responsive grid (`max-width: 1200px` ở `>= 1200px`, padding mỗi bên `15px`):
  - Hero: `col-lg-8` (`785px`) + `col-lg-4` (`385px` / `392px`).
  - `Chuyện lạ`: `col-lg-3` (4 cột desktop, 2 cột tablet `>= 768px`, 1 cột mobile).
  - `Sức mạnh số`, `Du lịch`: `col-lg-6` + `col-lg-6` (2 cột 50/50).
  - Banner giữa trang: `col-lg-12` (toàn chiều rộng container).
  - `Thể thao` + Sidebar & toàn bộ Trang Chuyên mục / Chi tiết bài viết: `col-lg-8` (`770px`) + `col-lg-4` (`370px`).
  - Footer: 6 × `col-lg-2` trên desktop (`>= 1200px`), 3 × `col-sm-4 col-md-4` trên tablet (`768px–1199px`), accordion 1 cột trên mobile (`< 768px`).
- **Breakpoints thực đo từ `module.scss.css` & `responsive.scss.css`:**
  - Desktop lớn: `>= 1200px` (hiện full nav ngang, ẩn `.nav-mobile-button`).
  - Desktop nhỏ / Tablet ngang: `992px – 1199px` (bật nút menu mobile `.nav-mobile-button` tại `<= 1199px`).
  - Tablet dọc: `768px – 991px` (`.sl-left`/`.sl-right` trả padding `15px`, Hero title thu còn `20px / 24px`, Footer 3 cột/hàng).
  - Mobile: `<= 767px` (Dots Slider Hero dời xuống `bottom: -15px`, thẻ `Sức mạnh số`/`Du lịch`/`Thể thao` xếp chồng 100%, `.topbar` căn giữa).

---

## Do's and Don'ts

- **Do:** Sao chép **100%** đúng mã màu, khoảng cách (`padding`/`margin`), cỡ chữ, trạng thái hover `#32c997` và hình dạng bo góc `0px` của từng khối trên website NewsUp (lưu ý chỉ khối `Chuyện lạ`, `Thể thao`, Chuyên mục mới có badge xanh đè ảnh; chỉ `Chuyện lạ` & Chuyên mục mới có viền hộp `1px solid #e8ecf0` quanh chữ; Hero dùng nhãn chữ `#32c997` không nền và không scrim CSS).
- **Don't:** Không tự ý thay `#d4d4d4` sang màu khác, không thêm hover `#28b083`, không tự thêm nền xám `#f8fafc` hay thanh tìm kiếm vào Header desktop vì website mẫu không có các thành phần này.
- **Don't:** Không đưa chức năng giỏ hàng `/cart` (thành phần thương mại thừa kế trên topbar Sapo) vào cổng tin tức nếu CSDL không có nghiệp vụ bán hàng.

---

## Agent Prompt Guide

Khi code giao diện `frontend-user` (Next.js), đối chiếu song song file `DESIGN.md` này với 4 ảnh chuẩn của web gốc (`Home`, `Category`, `Article Detail`, `Search`): font `"Open Sans"`, nền trắng `#ffffff`, nhấn duy nhất `#32c997`, chữ tối phân biệt đúng vai trò (`#0c0c0c` body, `#2f3e42` heading/footer-title, `#1b1b1b` summary/`Tin hot`, `#333333` nav, `#223040` `ĐỌC THÊM`, `#d4d4d4` ngày đăng), viền phân cấp (`#e8ecf0`, `#ebebea`, `#f3f3f3`, `#eaebf3`), bo góc `0px`, container `1200px` với đúng 5 khu vực Trang chủ và 4 widget Sidebar trang con.

---

## Ghi nhận Thực tế Khác biệt / Phạm vi

1. **Biểu tượng giỏ hàng (`/cart`) trên Topbar Sapo:** Demo `newsup-theme.mysapo.net` có hiện icon giỏ hàng `0` ở góc phải `.htop` (và trên mobile `< 400px` vòng số `0` bị đè lên chữ `Đăng ký`). Trong phạm vi cổng tin tức thuần túy không có giỏ hàng, giữ nguyên cấu trúc/kích thước `.htop` và bỏ khối `.top-cart-contain` (nếu muốn giữ 100% chỉ như trang tin).
2. **Dữ liệu 4 khối trang chủ trên Demo vs Thực tế hệ thống:** Trên demo Sapo, 4 khối trang chủ đều lấy cùng 1 nguồn `tin-tuc` và khối `Quảng cáo`/`Video`/`Home Banner` hiển thị khung placeholder/chờ embed; khi ghép API thật của hệ thống NewsUp, từng khối hiển thị bài viết đúng chuyên mục của mình nhưng vẫn giữ **100%** kiểu dáng & CSS của khối mẫu đó.
