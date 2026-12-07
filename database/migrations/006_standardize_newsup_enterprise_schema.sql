-- ============================================================================
-- Migration: 006_standardize_newsup_enterprise_schema.sql
-- Purpose:   Chuan hoa CSDL NewsUp theo he thong chuan server (192.168.245.190):
--            1) To chuc phong ban (departments) & nhat ky CMS (adminlogs)
--            2) Da ngon ngu chuan (languages + *_translations theo chinhnhan_service)
--            3) Thu vien Media tap trung (media + media_translations)
--            4) Vi tri quang cao chuan (ad_positions -> banners.position_id)
--            5) Cau hinh he thong da ngon ngu (site_settings + site_setting_translations)
--            6) Sidebar dong gan quyen (sidebar_items + sidebar_item_permissions)
--            7) SEO meta, soft deletes & du lieu that (tags, article_tags, members)
-- Engine:    MariaDB 10.11 / InnoDB / utf8mb4_unicode_ci
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- ----------------------------------------------------------------------------
-- 1. Phong ban toa soan (departments) & mo rong bang admin
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS departments (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(150)    NOT NULL,
  code        VARCHAR(50)     NOT NULL,
  description VARCHAR(255)    NULL,
  status      ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_departments_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Phong ban / To chuyen mon trong toa soan NewsUp';

INSERT IGNORE INTO departments (id, name, code, description, status) VALUES
  (1, 'Ban Biên tập', 'editorial-board', 'Điều phối xuất bản, kiểm duyệt nội dung và phân quyền tòa soạn', 'active'),
  (2, 'Phòng Tin tức & Thời sự', 'news-desk', 'Sản xuất tin bài thời sự, chuyện lạ, đời sống và thể thao', 'active'),
  (3, 'Phòng Công nghệ & Truyền thông', 'tech-media', 'Quản trị kỹ thuật, banner quảng cáo và hạ tầng số', 'active');

ALTER TABLE admin
  ADD COLUMN IF NOT EXISTS depart_id BIGINT UNSIGNED NULL AFTER bio,
  ADD COLUMN IF NOT EXISTS is_default TINYINT(1) NOT NULL DEFAULT 0 AFTER status,
  ADD INDEX IF NOT EXISTS idx_admin_depart (depart_id);

SET @fk_admin_dept = (
  SELECT IF(
    EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'admin' AND CONSTRAINT_NAME = 'fk_admin_department'),
    'SELECT 1',
    'ALTER TABLE admin ADD CONSTRAINT fk_admin_department FOREIGN KEY (depart_id) REFERENCES departments (id) ON UPDATE CASCADE ON DELETE SET NULL'
  )
);
PREPARE stmt FROM @fk_admin_dept; EXECUTE stmt; DEALLOCATE PREPARE stmt;

UPDATE admin SET depart_id = 1, is_default = 1 WHERE username = 'avent_team';
UPDATE admin SET depart_id = COALESCE(depart_id, 1) WHERE username = 'nguyen_dinh';
UPDATE admin SET depart_id = COALESCE(depart_id, 2) WHERE username = 'nguyen_tung';

-- ----------------------------------------------------------------------------
-- 2. Nhat ky thao tac quan tri (adminlogs) theo chungchi + nkc_work + pickle_ball
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS adminlogs (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id    BIGINT UNSIGNED NULL,
  module      VARCHAR(64)     NOT NULL COMMENT 'articles, categories, tags, comments, banners, roles, admins, members, media, settings, auth',
  action      VARCHAR(64)     NOT NULL COMMENT 'login, create, update, delete, publish, moderate, upload, lock',
  entity_type VARCHAR(100)    NULL,
  entity_id   BIGINT UNSIGNED NULL,
  old_values  LONGTEXT        NULL COMMENT 'JSON snapshot truoc khi thay doi',
  new_values  LONGTEXT        NULL COMMENT 'JSON snapshot sau khi thay doi',
  ip_address  VARCHAR(45)     NULL,
  user_agent  VARCHAR(500)    NULL,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_adminlogs_admin_time (admin_id, created_at DESC),
  KEY idx_adminlogs_module_action (module, action, created_at DESC),
  KEY idx_adminlogs_entity (entity_type, entity_id),
  CONSTRAINT fk_adminlogs_admin
    FOREIGN KEY (admin_id) REFERENCES admin (id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Nhat ky kiem toan (Audit Trail) moi thao tac cua nhan su CMS';

-- ----------------------------------------------------------------------------
-- 3. Bang ngon ngu he thong (languages) theo chinhnhan_service
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS languages (
  id           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code         VARCHAR(10)     NOT NULL COMMENT 'vi, en...',
  name         VARCHAR(100)    NOT NULL,
  native_name  VARCHAR(100)    NULL,
  flag         VARCHAR(255)    NULL,
  title        VARCHAR(120)    NOT NULL,
  friendly_url VARCHAR(120)    NULL,
  description  TEXT            NULL,
  is_active    TINYINT(1)      NOT NULL DEFAULT 1,
  is_default   TINYINT(1)      NOT NULL DEFAULT 0,
  sort_order   INT UNSIGNED    NOT NULL DEFAULT 0,
  created_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_languages_code (code),
  KEY idx_languages_active_order (is_active, is_default, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Danh muc ngon ngu ho tro cho he thong da ngon ngu *_translations';

INSERT IGNORE INTO languages (id, code, name, native_name, title, friendly_url, is_active, is_default, sort_order) VALUES
  (1, 'vi', 'Vietnamese', 'Tiếng Việt', 'Tiếng Việt', 'vi', 1, 1, 1),
  (2, 'en', 'English', 'English', 'English', 'en', 1, 0, 2);

-- ----------------------------------------------------------------------------
-- 4. Bo sung SEO, Soft Delete, Audit columns cho bang goc & bang *_translations
-- ----------------------------------------------------------------------------
ALTER TABLE categories
  ADD COLUMN IF NOT EXISTS seo_title VARCHAR(255) NULL AFTER description,
  ADD COLUMN IF NOT EXISTS seo_description VARCHAR(500) NULL AFTER seo_title,
  ADD COLUMN IF NOT EXISTS deleted_at DATETIME NULL AFTER updated_at,
  ADD INDEX IF NOT EXISTS idx_categories_deleted (deleted_at);

ALTER TABLE articles
  ADD COLUMN IF NOT EXISTS seo_title VARCHAR(255) NULL AFTER video_url,
  ADD COLUMN IF NOT EXISTS seo_description VARCHAR(500) NULL AFTER seo_title,
  ADD COLUMN IF NOT EXISTS seo_keywords VARCHAR(255) NULL AFTER seo_description,
  ADD COLUMN IF NOT EXISTS updated_by BIGINT UNSIGNED NULL AFTER author_id,
  ADD COLUMN IF NOT EXISTS deleted_at DATETIME NULL AFTER updated_at,
  ADD INDEX IF NOT EXISTS idx_articles_deleted (deleted_at);

SET @fk_art_upd = (
  SELECT IF(
    EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'articles' AND CONSTRAINT_NAME = 'fk_articles_updated_by'),
    'SELECT 1',
    'ALTER TABLE articles ADD CONSTRAINT fk_articles_updated_by FOREIGN KEY (updated_by) REFERENCES admin (id) ON UPDATE CASCADE ON DELETE SET NULL'
  )
);
PREPARE stmt FROM @fk_art_upd; EXECUTE stmt; DEALLOCATE PREPARE stmt;

ALTER TABLE tags
  ADD COLUMN IF NOT EXISTS updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

CREATE TABLE IF NOT EXISTS category_translations (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  category_id     BIGINT UNSIGNED NOT NULL,
  language_id     BIGINT UNSIGNED NOT NULL,
  name            VARCHAR(150)    NOT NULL,
  slug            VARCHAR(160)    NOT NULL,
  description     VARCHAR(500)    NULL,
  seo_title       VARCHAR(255)    NULL,
  seo_description VARCHAR(500)    NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_cat_trans_cat_lang (category_id, language_id),
  UNIQUE KEY uq_cat_trans_lang_slug (language_id, slug),
  CONSTRAINT fk_cat_trans_cat FOREIGN KEY (category_id) REFERENCES categories (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_cat_trans_lang FOREIGN KEY (language_id) REFERENCES languages (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Ban dich da ngon ngu & SEO cho chuyen muc';

CREATE TABLE IF NOT EXISTS article_translations (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  article_id      BIGINT UNSIGNED NOT NULL,
  language_id     BIGINT UNSIGNED NOT NULL,
  title           VARCHAR(255)    NOT NULL,
  slug            VARCHAR(255)    NOT NULL,
  summary         TEXT            NULL,
  content         LONGTEXT        NOT NULL,
  seo_title       VARCHAR(255)    NULL,
  seo_description VARCHAR(500)    NULL,
  seo_keywords    VARCHAR(255)    NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_art_trans_art_lang (article_id, language_id),
  UNIQUE KEY uq_art_trans_lang_slug (language_id, slug),
  FULLTEXT KEY ft_art_trans_search (title, summary, content),
  CONSTRAINT fk_art_trans_art FOREIGN KEY (article_id) REFERENCES articles (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_art_trans_lang FOREIGN KEY (language_id) REFERENCES languages (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Ban dich da ngon ngu & SEO cho bai viet';

CREATE TABLE IF NOT EXISTS tag_translations (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  tag_id      BIGINT UNSIGNED NOT NULL,
  language_id BIGINT UNSIGNED NOT NULL,
  name        VARCHAR(100)    NOT NULL,
  slug        VARCHAR(120)    NOT NULL,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tag_trans_tag_lang (tag_id, language_id),
  UNIQUE KEY uq_tag_trans_lang_slug (language_id, slug),
  CONSTRAINT fk_tag_trans_tag FOREIGN KEY (tag_id) REFERENCES tags (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_tag_trans_lang FOREIGN KEY (language_id) REFERENCES languages (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Ban dich da ngon ngu cho the bai viet';

CREATE TABLE IF NOT EXISTS banner_translations (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  banner_id   BIGINT UNSIGNED NOT NULL,
  language_id BIGINT UNSIGNED NOT NULL,
  title       VARCHAR(150)    NOT NULL,
  target_url  VARCHAR(500)    NULL,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_banner_trans_ban_lang (banner_id, language_id),
  CONSTRAINT fk_banner_trans_ban FOREIGN KEY (banner_id) REFERENCES banners (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_banner_trans_lang FOREIGN KEY (language_id) REFERENCES languages (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Ban dich da ngon ngu cho banner quang cao';

-- Backfill du lieu Tieng Viet (language_id = 1) tu cac bang goc
INSERT IGNORE INTO category_translations (category_id, language_id, name, slug, description, seo_title, seo_description)
SELECT id, 1, name, slug, description, COALESCE(seo_title, name), COALESCE(seo_description, description)
FROM categories;

INSERT IGNORE INTO article_translations (article_id, language_id, title, slug, summary, content, seo_title, seo_description, seo_keywords)
SELECT id, 1, title, slug, summary, content, COALESCE(seo_title, title), COALESCE(seo_description, LEFT(COALESCE(summary, ''), 500)), seo_keywords
FROM articles;

INSERT IGNORE INTO banner_translations (banner_id, language_id, title, target_url)
SELECT id, 1, title, target_url
FROM banners;

-- ----------------------------------------------------------------------------
-- 5. Thu vien Media tap trung (media + media_translations) theo chinhnhan_service
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS media (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  disk          VARCHAR(40)     NOT NULL DEFAULT 'public',
  path          VARCHAR(255)    NOT NULL,
  folder        VARCHAR(100)    NOT NULL DEFAULT 'uploads',
  original_name VARCHAR(255)    NOT NULL,
  mime_type     VARCHAR(120)    NOT NULL,
  extension     VARCHAR(16)     NULL,
  size          BIGINT UNSIGNED NOT NULL DEFAULT 0,
  width         INT UNSIGNED    NULL,
  height        INT UNSIGNED    NULL,
  alt_text      VARCHAR(255)    NULL,
  caption       VARCHAR(500)    NULL,
  uploaded_by   BIGINT UNSIGNED NULL,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_media_path (path),
  KEY idx_media_folder_time (folder, created_at DESC),
  KEY idx_media_uploader (uploaded_by),
  CONSTRAINT fk_media_uploader FOREIGN KEY (uploaded_by) REFERENCES admin (id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Thu vien tep tin & hinh anh tap trung';

CREATE TABLE IF NOT EXISTS media_translations (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  media_id    BIGINT UNSIGNED NOT NULL,
  language_id BIGINT UNSIGNED NOT NULL,
  alt_text    VARCHAR(255)    NULL,
  caption     VARCHAR(500)    NULL,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_media_trans_med_lang (media_id, language_id),
  CONSTRAINT fk_media_trans_media FOREIGN KEY (media_id) REFERENCES media (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_media_trans_lang FOREIGN KEY (language_id) REFERENCES languages (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Mo ta alt/caption da ngon ngu cho Media';

-- ----------------------------------------------------------------------------
-- 6. Vi tri quang cao chuan (ad_positions) & lien ket banners.position_id
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ad_positions (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code       VARCHAR(50)     NOT NULL,
  name       VARCHAR(150)    NOT NULL,
  width      INT UNSIGNED    NULL,
  height     INT UNSIGNED    NULL,
  max_items  INT UNSIGNED    NOT NULL DEFAULT 4,
  is_active  TINYINT(1)      NOT NULL DEFAULT 1,
  created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_ad_positions_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Danh muc vi tri & kich thuoc khung banner quang cao';

INSERT IGNORE INTO ad_positions (id, code, name, width, height, max_items, is_active) VALUES
  (1, 'header_top', 'Banner đầu trang (Header Top)', 728, 90, 1, 1),
  (2, 'home_middle', 'Banner giữa Trang chủ (Home Middle)', 1170, 180, 2, 1),
  (3, 'sidebar_top', 'Lưới quảng cáo Sidebar trên (2x2)', 180, 150, 4, 1),
  (4, 'sidebar_bottom', 'Banner Sidebar dưới', 370, 250, 2, 1),
  (5, 'article_bottom', 'Banner cuối bài viết', 780, 160, 2, 1);

ALTER TABLE banners
  ADD COLUMN IF NOT EXISTS position_id BIGINT UNSIGNED NULL AFTER position,
  ADD INDEX IF NOT EXISTS idx_banners_pos_id (position_id, is_active, display_order);

SET @fk_ban_pos = (
  SELECT IF(
    EXISTS(SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'banners' AND CONSTRAINT_NAME = 'fk_banners_position'),
    'SELECT 1',
    'ALTER TABLE banners ADD CONSTRAINT fk_banners_position FOREIGN KEY (position_id) REFERENCES ad_positions (id) ON UPDATE CASCADE ON DELETE SET NULL'
  )
);
PREPARE stmt FROM @fk_ban_pos; EXECUTE stmt; DEALLOCATE PREPARE stmt;

UPDATE banners b
JOIN ad_positions ap ON ap.code = b.position
SET b.position_id = ap.id
WHERE b.position_id IS NULL;

-- ----------------------------------------------------------------------------
-- 7. Cau hinh website dong da ngon ngu (site_settings + site_setting_translations)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS site_settings (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  setting_key VARCHAR(100)    NOT NULL,
  group_name  VARCHAR(60)     NOT NULL DEFAULT 'general',
  data_type   ENUM('string', 'text', 'number', 'boolean', 'json') NOT NULL DEFAULT 'string',
  is_public   TINYINT(1)      NOT NULL DEFAULT 1,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_site_settings_key (setting_key),
  KEY idx_site_settings_group (group_name, is_public)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Cau hinh he thong dong (ten toa soan, SEO mac dinh, footer, MXH)';

CREATE TABLE IF NOT EXISTS site_setting_translations (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  site_setting_id BIGINT UNSIGNED NOT NULL,
  language_id     BIGINT UNSIGNED NOT NULL,
  value           LONGTEXT        NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_setting_trans_key_lang (site_setting_id, language_id),
  CONSTRAINT fk_setting_trans_setting FOREIGN KEY (site_setting_id) REFERENCES site_settings (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_setting_trans_lang FOREIGN KEY (language_id) REFERENCES languages (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Gia tri cau hinh he thong theo ngon ngu';

INSERT IGNORE INTO site_settings (id, setting_key, group_name, data_type, is_public) VALUES
  (1, 'site_name', 'general', 'string', 1),
  (2, 'site_tagline', 'general', 'string', 1),
  (3, 'contact_email', 'contact', 'string', 1),
  (4, 'contact_phone', 'contact', 'string', 1),
  (5, 'footer_copyright', 'footer', 'string', 1),
  (6, 'default_seo_description', 'seo', 'text', 1);

INSERT IGNORE INTO site_setting_translations (site_setting_id, language_id, value) VALUES
  (1, 1, 'NewsUp.'),
  (1, 2, 'NewsUp.'),
  (2, 1, 'Cổng Tin tức Tổng hợp & Thời sự'),
  (2, 2, 'News & Current Affairs Portal'),
  (3, 1, 'contact@newsup.local'),
  (3, 2, 'contact@newsup.local'),
  (4, 1, '1900 6750'),
  (4, 2, '1900 6750'),
  (5, 1, '© Bản quyền thuộc về NewsUp Portal'),
  (5, 2, '© Copyright NewsUp Portal'),
  (6, 1, 'Cập nhật tin tức tổng hợp, chuyện lạ, sức mạnh số, du lịch và thể thao mới nhất.'),
  (6, 2, 'Latest news across world, technology, travel, lifestyle and sports.');

-- ----------------------------------------------------------------------------
-- 8. Sidebar dong gan quyen (sidebar_items + sidebar_item_permissions) theo nkc_work
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sidebar_items (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  parent_id  BIGINT UNSIGNED NULL,
  name       VARCHAR(150)    NOT NULL,
  icon       VARCHAR(64)     NULL,
  route      VARCHAR(150)    NOT NULL,
  sort_order INT UNSIGNED    NOT NULL DEFAULT 0,
  is_active  TINYINT(1)      NOT NULL DEFAULT 1,
  created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_sidebar_route (route),
  KEY idx_sidebar_order (is_active, parent_id, sort_order),
  CONSTRAINT fk_sidebar_parent FOREIGN KEY (parent_id) REFERENCES sidebar_items (id) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Danh muc menu CMS dieu khien tu DB';

CREATE TABLE IF NOT EXISTS sidebar_item_permissions (
  sidebar_item_id BIGINT UNSIGNED NOT NULL,
  permission_id   BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (sidebar_item_id, permission_id),
  CONSTRAINT fk_sip_sidebar FOREIGN KEY (sidebar_item_id) REFERENCES sidebar_items (id) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_sip_permission FOREIGN KEY (permission_id) REFERENCES permissions (id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Gan quyen hien thi cho tung muc Sidebar CMS';

-- ----------------------------------------------------------------------------
-- 9. Bo sung 4 module quyen moi (departments, media, settings, logs) -> 65 quyen
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO group_permissions (id, name, slug, description, parentId, display_order) VALUES
  (13, 'Phòng ban tòa soạn', 'departments', 'Quản lý phòng ban nhân sự CMS', 3, 4),
  (14, 'Thư viện Media', 'media', 'Quản lý tệp tin và hình ảnh upload', 2, 4),
  (15, 'Cấu hình Website', 'settings', 'Cấu hình thông tin site & ngôn ngữ', 3, 5),
  (16, 'Nhật ký hệ thống', 'logs', 'Tra cứu lịch sử thao tác quản trị', 3, 6);

INSERT IGNORE INTO permissions (name, slug, description, groupPermission) VALUES
  ('Xem danh sách phòng ban', 'departments.manage', 'departments - manage', 13),
  ('Thêm mới phòng ban', 'departments.add', 'departments - add', 13),
  ('Chỉnh sửa phòng ban', 'departments.edit', 'departments - edit', 13),
  ('Xóa phòng ban', 'departments.del', 'departments - del', 13),
  ('Cập nhật trạng thái phòng ban', 'departments.update', 'departments - update', 13),

  ('Xem thư viện Media', 'media.manage', 'media - manage', 14),
  ('Tải lên Media', 'media.add', 'media - add', 14),
  ('Chỉnh sửa thông tin Media', 'media.edit', 'media - edit', 14),
  ('Xóa Media', 'media.del', 'media - del', 14),
  ('Cập nhật trạng thái Media', 'media.update', 'media - update', 14),

  ('Xem cấu hình Website', 'settings.manage', 'settings - manage', 15),
  ('Thêm cấu hình / Ngôn ngữ', 'settings.add', 'settings - add', 15),
  ('Chỉnh sửa cấu hình Website', 'settings.edit', 'settings - edit', 15),
  ('Xóa cấu hình Website', 'settings.del', 'settings - del', 15),
  ('Cập nhật cấu hình Website', 'settings.update', 'settings - update', 15),

  ('Xem nhật ký hệ thống', 'logs.manage', 'logs - manage', 16),
  ('Xuất nhật ký hệ thống', 'logs.add', 'logs - add', 16),
  ('Chỉnh sửa ghi chú nhật ký', 'logs.edit', 'logs - edit', 16),
  ('Xóa nhật ký cũ', 'logs.del', 'logs - del', 16),
  ('Cập nhật cấu hình nhật ký', 'logs.update', 'logs - update', 16);

-- Cap toan bo quyen moi cho vai tro Quan tri vien (id = 1)
INSERT IGNORE INTO role_permission (role_id, permission_id)
SELECT 1, p.id FROM permissions p;

-- Gan Sidebar mac dinh va lien ket permission tuong ung
INSERT IGNORE INTO sidebar_items (id, parent_id, name, icon, route, sort_order, is_active) VALUES
  (1, NULL, 'Tổng quan', 'LayoutDashboard', '/', 1, 1),
  (2, NULL, 'Quản lý bài viết', 'FileText', '/articles', 2, 1),
  (3, NULL, 'Viết bài mới', 'PlusSquare', '/articles/new', 3, 1),
  (4, NULL, 'Chuyên mục', 'FolderTree', '/categories', 4, 1),
  (5, NULL, 'Thẻ bài viết (Tags)', 'Tag', '/tags', 5, 1),
  (6, NULL, 'Duyệt bình luận', 'MessageSquare', '/comments', 6, 1),
  (7, NULL, 'Banner quảng cáo', 'Image', '/banners', 7, 1),
  (8, NULL, 'Bản tin Newsletter', 'Mail', '/newsletter', 8, 1),
  (9, NULL, 'Vai trò & Phân quyền', 'ShieldCheck', '/roles', 9, 1),
  (10, NULL, 'Quản trị viên (CMS)', 'Users', '/users', 10, 1),
  (11, NULL, 'Độc giả (Members)', 'UserCheck', '/members', 11, 1);

INSERT IGNORE INTO sidebar_item_permissions (sidebar_item_id, permission_id)
SELECT 2, id FROM permissions WHERE slug = 'articles.manage'
UNION ALL SELECT 3, id FROM permissions WHERE slug = 'articles.add'
UNION ALL SELECT 4, id FROM permissions WHERE slug = 'categories.manage'
UNION ALL SELECT 5, id FROM permissions WHERE slug = 'tags.manage'
UNION ALL SELECT 6, id FROM permissions WHERE slug = 'comments.manage'
UNION ALL SELECT 7, id FROM permissions WHERE slug = 'banners.manage'
UNION ALL SELECT 8, id FROM permissions WHERE slug = 'newsletter.manage'
UNION ALL SELECT 9, id FROM permissions WHERE slug = 'roles.manage'
UNION ALL SELECT 10, id FROM permissions WHERE slug = 'admins.manage'
UNION ALL SELECT 11, id FROM permissions WHERE slug = 'members.manage';

-- ----------------------------------------------------------------------------
-- 10. Bo sung du lieu that con thieu neu bang dang rong (tags, article_tags, members)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO tags (id, name, slug) VALUES
  (1, 'Tin tức', 'tin-tuc'),
  (2, 'Công nghệ', 'cong-nghe'),
  (3, 'Chuyện lạ', 'chuyen-la'),
  (4, 'Du lịch', 'du-lich'),
  (5, 'Thể thao', 'the-thao');

INSERT IGNORE INTO tag_translations (tag_id, language_id, name, slug)
SELECT id, 1, name, slug FROM tags;

INSERT IGNORE INTO article_tags (article_id, tag_id)
SELECT a.id,
       CASE c.slug
         WHEN 'tin-tuc' THEN 1
         WHEN 'suc-manh-so' THEN 2
         WHEN 'chuyen-la' THEN 3
         WHEN 'du-lich' THEN 4
         WHEN 'tin-the-thao' THEN 5
         ELSE 1
       END
FROM articles a
JOIN categories c ON c.id = a.category_id;

-- Seed 1 tai khoan doc gia mau neu bang members dang rong
INSERT INTO members (username, mem_code, email, password_hash, full_name, status)
SELECT 'docgia_1', 'MEM00001', 'reader@newsup.local', '$2y$10$tVQEhGIcY5nMFdG5tjoTQekJeAFSVkuYsipGTOn/gj.ivFb32dbmy', 'Độc Giả', 'active'
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM members LIMIT 1);
