-- ============================================================================
-- Migration: 001_init_newsup_schema.sql
-- Project:   NewsUp News Portal (Chuan hoa Enterprise Multi-DB Architecture)
-- Engine:    MySQL 8.0+ / MariaDB 10.11+ (InnoDB, utf8mb4_unicode_ci)
-- Tables:    23 tables (Auth/RBAC, Departments, AdminLogs,
--            Media, AdPositions, SiteSettings, Sidebar, Content & Comments)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS newsup_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE newsup_db;

SET NAMES utf8mb4;
SET time_zone = '+07:00';
SET FOREIGN_KEY_CHECKS = 0;
CREATE TABLE IF NOT EXISTS `ad_positions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `name` varchar(150) NOT NULL,
  `width` int(10) unsigned DEFAULT NULL,
  `height` int(10) unsigned DEFAULT NULL,
  `max_items` int(10) unsigned NOT NULL DEFAULT 4,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ad_positions_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Danh muc vi tri & kich thuoc khung banner quang cao';
CREATE TABLE IF NOT EXISTS `admin` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(50) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `display_name` varchar(120) NOT NULL,
  `avatar` varchar(500) DEFAULT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `bio` varchar(500) DEFAULT NULL,
  `depart_id` bigint(20) unsigned DEFAULT NULL,
  `status` enum('active','locked','pending') NOT NULL DEFAULT 'active',
  `is_default` tinyint(1) NOT NULL DEFAULT 0,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_username` (`username`),
  UNIQUE KEY `uq_admin_email` (`email`),
  KEY `idx_admin_status` (`status`),
  KEY `idx_admin_depart` (`depart_id`),
  CONSTRAINT `fk_admin_department` FOREIGN KEY (`depart_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tai khoan nhan su quan tri CMS (Admin / Bien tap vien / Tac gia)';
CREATE TABLE IF NOT EXISTS `admin_role` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `role_id` bigint(20) unsigned NOT NULL,
  `admin_id` bigint(20) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_admin_role` (`role_id`,`admin_id`),
  KEY `idx_ar_admin` (`admin_id`),
  CONSTRAINT `fk_ar_admin` FOREIGN KEY (`admin_id`) REFERENCES `admin` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_ar_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `adminlogs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `admin_id` bigint(20) unsigned DEFAULT NULL,
  `module` varchar(64) NOT NULL COMMENT 'articles, categories, tags, comments, banners, roles, admins, members, media, settings, auth',
  `action` varchar(64) NOT NULL COMMENT 'login, create, update, delete, publish, moderate, upload, lock',
  `entity_type` varchar(100) DEFAULT NULL,
  `entity_id` bigint(20) unsigned DEFAULT NULL,
  `old_values` longtext DEFAULT NULL COMMENT 'JSON snapshot truoc khi thay doi',
  `new_values` longtext DEFAULT NULL COMMENT 'JSON snapshot sau khi thay doi',
  `ip_address` varchar(45) DEFAULT NULL,
  `user_agent` varchar(500) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_adminlogs_admin_time` (`admin_id`,`created_at` DESC),
  KEY `idx_adminlogs_module_action` (`module`,`action`,`created_at` DESC),
  KEY `idx_adminlogs_entity` (`entity_type`,`entity_id`),
  CONSTRAINT `fk_adminlogs_admin` FOREIGN KEY (`admin_id`) REFERENCES `admin` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Nhat ky kiem toan (Audit Trail) moi thao tac cua nhan su CMS';
CREATE TABLE IF NOT EXISTS `article_tags` (
  `article_id` bigint(20) unsigned NOT NULL,
  `tag_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`article_id`,`tag_id`),
  KEY `idx_article_tags_tag` (`tag_id`,`article_id`),
  CONSTRAINT `fk_article_tags_article` FOREIGN KEY (`article_id`) REFERENCES `articles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_article_tags_tag` FOREIGN KEY (`tag_id`) REFERENCES `tags` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Lien ket nhieu-nhieu giua bai viet va the';
CREATE TABLE IF NOT EXISTS `articles` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `category_id` bigint(20) unsigned NOT NULL COMMENT 'Chuyen muc chinh cua bai viet',
  `author_id` bigint(20) unsigned NOT NULL COMMENT 'Tac gia tao bai viet',
  `updated_by` bigint(20) unsigned DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `slug` varchar(255) NOT NULL,
  `summary` text DEFAULT NULL COMMENT 'Doan mo dau (Sapo) hien thi tren card trang chu',
  `content` longtext NOT NULL COMMENT 'Noi dung chi tiet bai viet (HTML/Markdown)',
  `thumbnail_url` varchar(500) DEFAULT NULL COMMENT 'Anh dai dien bai viet',
  `video_url` varchar(500) DEFAULT NULL COMMENT 'URL video nhung (YouTube/MP4) cho bai video & widget Video sidebar',
  `seo_title` varchar(255) DEFAULT NULL,
  `seo_description` varchar(500) DEFAULT NULL,
  `seo_keywords` varchar(255) DEFAULT NULL,
  `status` enum('draft','published','hidden') NOT NULL DEFAULT 'draft' COMMENT 'draft: Nhap | published: Xuat ban | hidden: An',
  `is_featured` tinyint(1) NOT NULL DEFAULT 0 COMMENT '1: Bai viet noi bat (hien thi khoi Hero/Slide trang chu)',
  `featured_order` int(10) unsigned NOT NULL DEFAULT 9999 COMMENT 'Thu tu ghim noi bat (so nho uu tien truoc; 9999 = khong ghim vi tri co dinh)',
  `is_hot` tinyint(1) NOT NULL DEFAULT 0 COMMENT '1: Ghim vao khoi Tin hot tren Sidebar trang chu',
  `view_count` bigint(20) unsigned NOT NULL DEFAULT 0 COMMENT 'Tong luot xem phuc vu khoi Tin xem nhieu/Sidebar',
  `comment_count` int(10) unsigned NOT NULL DEFAULT 0 COMMENT 'Bo dem cache so binh luan da duyet',
  `published_at` datetime DEFAULT NULL COMMENT 'Thoi diem xuat ban chinh thuc',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_articles_slug` (`slug`),
  KEY `idx_articles_featured` (`status`,`is_featured`,`featured_order`,`published_at` DESC),
  KEY `idx_articles_hot` (`status`,`is_hot`,`published_at` DESC),
  KEY `idx_articles_status_published` (`status`,`published_at` DESC),
  KEY `idx_articles_cat_status_pub` (`category_id`,`status`,`published_at` DESC),
  KEY `idx_articles_status_views` (`status`,`view_count` DESC,`published_at` DESC),
  KEY `idx_articles_author_status` (`author_id`,`status`,`updated_at` DESC),
  KEY `idx_articles_deleted` (`deleted_at`),
  KEY `fk_articles_updated_by` (`updated_by`),
  FULLTEXT KEY `ft_articles_search` (`title`,`summary`,`content`),
  CONSTRAINT `fk_articles_author` FOREIGN KEY (`author_id`) REFERENCES `admin` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE,
  CONSTRAINT `fk_articles_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON UPDATE CASCADE,
  CONSTRAINT `fk_articles_updated_by` FOREIGN KEY (`updated_by`) REFERENCES `admin` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Bai viet tin tuc, trang thai xuat ban, tin noi bat va thong ke luot xem';
CREATE TABLE IF NOT EXISTS `banners` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(150) NOT NULL,
  `image_url` varchar(500) NOT NULL,
  `target_url` varchar(500) DEFAULT NULL,
  `position` enum('header_top','home_middle','sidebar_top','sidebar_bottom','article_bottom') NOT NULL DEFAULT 'sidebar_top' COMMENT 'Vi tri dat banner tren layout Newsup',
  `position_id` bigint(20) unsigned DEFAULT NULL,
  `display_order` int(10) unsigned NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `start_at` datetime DEFAULT NULL,
  `end_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_banners_active_pos` (`position`,`is_active`,`display_order`),
  KEY `idx_banners_pos_id` (`position_id`,`is_active`,`display_order`),
  CONSTRAINT `fk_banners_position` FOREIGN KEY (`position_id`) REFERENCES `ad_positions` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Banner quang cao / truyen thong theo vi tri tren giao dien Newsup';
CREATE TABLE IF NOT EXISTS `categories` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `parent_id` bigint(20) unsigned DEFAULT NULL COMMENT 'NULL neu la chuyen muc goc (cap 1)',
  `name` varchar(120) NOT NULL,
  `slug` varchar(140) NOT NULL,
  `description` varchar(500) DEFAULT NULL,
  `seo_title` varchar(255) DEFAULT NULL,
  `seo_description` varchar(500) DEFAULT NULL,
  `display_order` int(10) unsigned NOT NULL DEFAULT 0 COMMENT 'Thu tu sap xep tren menu & trang chu',
  `show_on_menu` tinyint(1) NOT NULL DEFAULT 1 COMMENT '1: Hien thi tren thanh menu chinh',
  `show_on_home` tinyint(1) NOT NULL DEFAULT 1 COMMENT '1: Hien thi khoi tin theo chuyen muc o trang chu',
  `is_active` tinyint(1) NOT NULL DEFAULT 1 COMMENT '1: Dang hoat dong, 0: Tam an',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `deleted_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_categories_slug` (`slug`),
  KEY `idx_categories_menu` (`is_active`,`show_on_menu`,`parent_id`,`display_order`),
  KEY `idx_categories_home` (`is_active`,`show_on_home`,`display_order`),
  KEY `fk_categories_parent` (`parent_id`),
  KEY `idx_categories_deleted` (`deleted_at`),
  CONSTRAINT `fk_categories_parent` FOREIGN KEY (`parent_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Chuyen muc tin tuc da cap va cau hinh hien thi menu';
CREATE TABLE IF NOT EXISTS `comments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `article_id` bigint(20) unsigned NOT NULL,
  `member_id` bigint(20) unsigned DEFAULT NULL COMMENT 'NULL neu khach vang lai hoac admin tra loi',
  `admin_id` bigint(20) unsigned DEFAULT NULL COMMENT 'ID nhan su CMS khi tra loi binh luan',
  `parent_id` bigint(20) unsigned DEFAULT NULL COMMENT 'NULL neu la binh luan goc; tro toi comments.id khi tra loi',
  `guest_name` varchar(100) DEFAULT NULL COMMENT 'Ten khach khi user_id IS NULL',
  `guest_email` varchar(150) DEFAULT NULL COMMENT 'Email khach khi user_id IS NULL',
  `content` text NOT NULL,
  `status` enum('pending','approved','rejected','hidden') NOT NULL DEFAULT 'pending' COMMENT 'Trang thai kiem duyet binh luan',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_comments_article_status` (`article_id`,`status`,`created_at`),
  KEY `idx_comments_parent` (`parent_id`),
  KEY `idx_comments_moderation` (`status`,`created_at` DESC),
  KEY `idx_comments_member` (`member_id`),
  KEY `idx_comments_admin` (`admin_id`),
  CONSTRAINT `fk_comments_admin` FOREIGN KEY (`admin_id`) REFERENCES `admin` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_comments_article` FOREIGN KEY (`article_id`) REFERENCES `articles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_comments_member` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_comments_parent` FOREIGN KEY (`parent_id`) REFERENCES `comments` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Binh luan duoi bai viet va quy trinh kiem duyet';
CREATE TABLE IF NOT EXISTS `departments` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `code` varchar(50) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `status` enum('active','inactive') NOT NULL DEFAULT 'active',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_departments_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Phong ban / To chuyen mon trong toa soan NewsUp';
CREATE TABLE IF NOT EXISTS `group_permissions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `slug` varchar(150) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `parentId` bigint(20) unsigned NOT NULL DEFAULT 0 COMMENT '0 = Nhom cha; >0 = Chuc nang con',
  `display_order` int(10) unsigned NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_group_perm_slug` (`slug`),
  KEY `idx_group_perm_parent` (`parentId`,`display_order`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `media` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `disk` varchar(40) NOT NULL DEFAULT 'public',
  `path` varchar(255) NOT NULL,
  `folder` varchar(100) NOT NULL DEFAULT 'uploads',
  `original_name` varchar(255) NOT NULL,
  `mime_type` varchar(120) NOT NULL,
  `extension` varchar(16) DEFAULT NULL,
  `size` bigint(20) unsigned NOT NULL DEFAULT 0,
  `width` int(10) unsigned DEFAULT NULL,
  `height` int(10) unsigned DEFAULT NULL,
  `alt_text` varchar(255) DEFAULT NULL,
  `caption` varchar(500) DEFAULT NULL,
  `uploaded_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_media_path` (`path`),
  KEY `idx_media_folder_time` (`folder`,`created_at` DESC),
  KEY `idx_media_uploader` (`uploaded_by`),
  CONSTRAINT `fk_media_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `admin` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Thu vien tep tin & hinh anh tap trung';
CREATE TABLE IF NOT EXISTS `members` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(80) NOT NULL,
  `mem_code` varchar(32) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `full_name` varchar(120) NOT NULL,
  `avatar` varchar(500) DEFAULT NULL,
  `phone` varchar(50) DEFAULT NULL,
  `gender` varchar(20) DEFAULT NULL,
  `bio` varchar(500) DEFAULT NULL,
  `status` enum('active','locked','pending') NOT NULL DEFAULT 'active',
  `last_login_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_members_username` (`username`),
  UNIQUE KEY `uq_members_code` (`mem_code`),
  UNIQUE KEY `uq_members_email` (`email`),
  KEY `idx_members_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tai khoan doc gia / thanh vien cong tin tuc';
CREATE TABLE IF NOT EXISTS `newsletter_subscribers` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `email` varchar(150) NOT NULL,
  `status` enum('active','unsubscribed') NOT NULL DEFAULT 'active',
  `subscribed_at` datetime NOT NULL DEFAULT current_timestamp(),
  `unsubscribed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_newsletter_email` (`email`),
  KEY `idx_newsletter_status` (`status`,`subscribed_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Danh sach doc gia dang ky nhan ban tin (widget Newsletter tren Sidebar)';
CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `email` varchar(150) NOT NULL,
  `token` varchar(255) NOT NULL,
  `attempts` tinyint(3) unsigned NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `permissions` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(32) NOT NULL COMMENT 'manage | add | edit | del | update',
  `slug` varchar(150) NOT NULL COMMENT 'Vi du: articles.manage',
  `description` varchar(255) DEFAULT NULL,
  `groupPermission` bigint(20) unsigned NOT NULL COMMENT 'FK -> group_permissions.id',
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_permissions_slug` (`slug`),
  KEY `idx_permissions_group` (`groupPermission`,`name`),
  CONSTRAINT `fk_permissions_group` FOREIGN KEY (`groupPermission`) REFERENCES `group_permissions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `personal_access_tokens` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `tokenable_type` varchar(255) NOT NULL,
  `tokenable_id` bigint(20) unsigned NOT NULL,
  `name` varchar(255) NOT NULL,
  `token` varchar(64) NOT NULL,
  `abilities` text DEFAULT NULL,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `expires_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
  KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`),
  KEY `personal_access_tokens_expires_at_index` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `role_permission` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `role_id` bigint(20) unsigned NOT NULL,
  `permission_id` bigint(20) unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_role_permission` (`role_id`,`permission_id`),
  KEY `idx_rp_permission` (`permission_id`),
  CONSTRAINT `fk_rp_permission` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `roles` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(150) NOT NULL COMMENT 'Ten hien thi nhom quyen',
  `name` varchar(64) NOT NULL COMMENT 'Ma nhom quyen (admin, editor, author...)',
  `slug` varchar(100) NOT NULL,
  `description` varchar(255) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_roles_name` (`name`),
  UNIQUE KEY `uq_roles_slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS `sidebar_item_permissions` (
  `sidebar_item_id` bigint(20) unsigned NOT NULL,
  `permission_id` bigint(20) unsigned NOT NULL,
  PRIMARY KEY (`sidebar_item_id`,`permission_id`),
  KEY `fk_sip_permission` (`permission_id`),
  CONSTRAINT `fk_sip_permission` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_sip_sidebar` FOREIGN KEY (`sidebar_item_id`) REFERENCES `sidebar_items` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Gan quyen hien thi cho tung muc Sidebar CMS';
CREATE TABLE IF NOT EXISTS `sidebar_items` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `parent_id` bigint(20) unsigned DEFAULT NULL,
  `name` varchar(150) NOT NULL,
  `icon` varchar(64) DEFAULT NULL,
  `route` varchar(150) NOT NULL,
  `sort_order` int(10) unsigned NOT NULL DEFAULT 0,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sidebar_route` (`route`),
  KEY `idx_sidebar_order` (`is_active`,`parent_id`,`sort_order`),
  KEY `fk_sidebar_parent` (`parent_id`),
  CONSTRAINT `fk_sidebar_parent` FOREIGN KEY (`parent_id`) REFERENCES `sidebar_items` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Danh muc menu CMS dieu khien tu DB';
CREATE TABLE IF NOT EXISTS `site_settings` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `setting_key` varchar(100) NOT NULL,
  `group_name` varchar(60) NOT NULL DEFAULT 'general',
  `data_type` enum('string','text','number','boolean','json') NOT NULL DEFAULT 'string',
  `setting_value` longtext DEFAULT NULL,
  `is_public` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_site_settings_key` (`setting_key`),
  KEY `idx_site_settings_group` (`group_name`,`is_public`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Cau hinh he thong dong (ten toa soan, SEO mac dinh, footer, MXH)';
CREATE TABLE IF NOT EXISTS `tags` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `slug` varchar(120) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_tags_slug` (`slug`),
  KEY `idx_tags_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='Tu khoa / The phan loai cheo cho bai viet';
SET FOREIGN_KEY_CHECKS = 1;
