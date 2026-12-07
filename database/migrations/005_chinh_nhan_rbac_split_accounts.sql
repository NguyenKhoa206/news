-- ============================================================================
-- Migration: 005_chinh_nhan_rbac_split_accounts.sql
-- Project:   Newsup News Portal
-- Purpose:   Chuyen doi tu mo hinh users don bang sang tach admin (CMS) & members
--            (Doc gia) + 5 bang phan quyen dong theo cong_nghe_chinh_nhan:
--            roles, group_permissions, permissions, role_permission, admin_role
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';
SET FOREIGN_KEY_CHECKS = 0;

-- 1. Tao bang tai khoan quan tri CMS (admin)
CREATE TABLE IF NOT EXISTS admin (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username      VARCHAR(50)     NOT NULL,
  email         VARCHAR(150)    NOT NULL,
  password_hash VARCHAR(255)    NOT NULL,
  display_name  VARCHAR(120)    NOT NULL,
  avatar        VARCHAR(500)    NULL,
  phone         VARCHAR(50)     NULL,
  bio           VARCHAR(500)    NULL,
  status        ENUM('active', 'locked', 'pending') NOT NULL DEFAULT 'active',
  last_login_at DATETIME        NULL,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_username (username),
  UNIQUE KEY uq_admin_email (email),
  KEY idx_admin_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Tai khoan nhan su quan tri CMS (Admin / Bien tap vien / Tac gia)';

-- 2. Tao bang doc gia / thanh vien ngoai web (members)
CREATE TABLE IF NOT EXISTS members (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  username      VARCHAR(80)     NOT NULL,
  mem_code      VARCHAR(32)     NOT NULL,
  email         VARCHAR(150)    NOT NULL,
  password_hash VARCHAR(255)    NOT NULL,
  full_name     VARCHAR(120)    NOT NULL,
  avatar        VARCHAR(500)    NULL,
  phone         VARCHAR(50)     NULL,
  gender        VARCHAR(20)     NULL,
  bio           VARCHAR(500)    NULL,
  status        ENUM('active', 'locked', 'pending') NOT NULL DEFAULT 'active',
  last_login_at DATETIME        NULL,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_members_username (username),
  UNIQUE KEY uq_members_code (mem_code),
  UNIQUE KEY uq_members_email (email),
  KEY idx_members_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  COMMENT='Tai khoan doc gia / thanh vien cong tin tuc';

-- 3. Di tru du lieu tu users cu (neu co) sang admin va members
INSERT INTO admin (id, username, email, password_hash, display_name, avatar, bio, status, last_login_at, created_at, updated_at)
SELECT u.id, u.username, u.email, u.password_hash, u.full_name, u.avatar_url, u.bio, u.status, u.last_login_at, u.created_at, u.updated_at
FROM users u
JOIN roles r ON r.id = u.role_id
WHERE r.code IN ('admin', 'editor', 'author')
ON DUPLICATE KEY UPDATE
  display_name = VALUES(display_name),
  status = VALUES(status);

INSERT INTO members (username, mem_code, email, password_hash, full_name, avatar, bio, status, last_login_at, created_at, updated_at)
SELECT u.username, CONCAT('NU', LPAD(u.id, 6, '0')), u.email, u.password_hash, u.full_name, u.avatar_url, u.bio, u.status, u.last_login_at, u.created_at, u.updated_at
FROM users u
JOIN roles r ON r.id = u.role_id
WHERE r.code = 'reader'
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  status = VALUES(status);

-- 4. Nang cap bang roles theo cau truc cong_nghe_chinh_nhan (id, title, name, slug, description)
CREATE TABLE roles_v2 (
  id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title       VARCHAR(150)    NOT NULL COMMENT 'Ten hien thi nhom quyen',
  name        VARCHAR(64)     NOT NULL COMMENT 'Ma nhom quyen (admin, editor, author...)',
  slug        VARCHAR(100)    NOT NULL,
  description VARCHAR(255)    NULL,
  created_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_name (name),
  UNIQUE KEY uq_roles_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO roles_v2 (id, title, name, slug, description, created_at, updated_at)
SELECT id, name, code, code, description, created_at, created_at
FROM roles
WHERE code IN ('admin', 'editor', 'author');

DROP TABLE roles;
RENAME TABLE roles_v2 TO roles;

-- 5. Cay nhom chuc nang phan quyen (group_permissions)
CREATE TABLE IF NOT EXISTS group_permissions (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(150)    NOT NULL,
  slug          VARCHAR(150)    NOT NULL,
  description   VARCHAR(255)    NULL,
  parentId      BIGINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '0 = Nhom cha; >0 = Chuc nang con',
  display_order INT UNSIGNED    NOT NULL DEFAULT 0,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_group_perm_slug (slug),
  KEY idx_group_perm_parent (parentId, display_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Bang quyen chi tiet (permissions) - moi module gom 5 action: manage, add, edit, del, update
CREATE TABLE IF NOT EXISTS permissions (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name            VARCHAR(32)     NOT NULL COMMENT 'manage | add | edit | del | update',
  slug            VARCHAR(150)    NOT NULL COMMENT 'Vi du: articles.manage',
  description     VARCHAR(255)    NULL,
  groupPermission BIGINT UNSIGNED NOT NULL COMMENT 'FK -> group_permissions.id',
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_permissions_slug (slug),
  KEY idx_permissions_group (groupPermission, name),
  CONSTRAINT fk_permissions_group
    FOREIGN KEY (groupPermission) REFERENCES group_permissions (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Bang trung gian N-N Vai tro <-> Quyen (role_permission)
CREATE TABLE IF NOT EXISTS role_permission (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_id       BIGINT UNSIGNED NOT NULL,
  permission_id BIGINT UNSIGNED NOT NULL,
  created_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_role_permission (role_id, permission_id),
  KEY idx_rp_permission (permission_id),
  CONSTRAINT fk_rp_role
    FOREIGN KEY (role_id) REFERENCES roles (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_rp_permission
    FOREIGN KEY (permission_id) REFERENCES permissions (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Bang trung gian N-N Nhan su CMS <-> Vai tro (admin_role)
CREATE TABLE IF NOT EXISTS admin_role (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  role_id    BIGINT UNSIGNED NOT NULL,
  admin_id   BIGINT UNSIGNED NOT NULL,
  created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_role (role_id, admin_id),
  KEY idx_ar_admin (admin_id),
  CONSTRAINT fk_ar_role
    FOREIGN KEY (role_id) REFERENCES roles (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE,
  CONSTRAINT fk_ar_admin
    FOREIGN KEY (admin_id) REFERENCES admin (id)
    ON UPDATE CASCADE
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Gan vai tro mac dinh cho nhan su CMS tu users cu
INSERT INTO admin_role (role_id, admin_id)
SELECT u.role_id, u.id
FROM users u
JOIN admin a ON a.id = u.id
JOIN roles r ON r.id = u.role_id
ON DUPLICATE KEY UPDATE role_id = VALUES(role_id);

-- 9. Cap nhat khoa ngoai cua articles (author_id -> admin.id) va comments (member_id -> members.id, admin_id -> admin.id)
ALTER TABLE articles DROP FOREIGN KEY fk_articles_author;
ALTER TABLE articles
  ADD CONSTRAINT fk_articles_author
    FOREIGN KEY (author_id) REFERENCES admin (id)
    ON UPDATE CASCADE
    ON DELETE RESTRICT;

ALTER TABLE comments DROP FOREIGN KEY fk_comments_user;
ALTER TABLE comments DROP INDEX idx_comments_user;
ALTER TABLE comments
  CHANGE COLUMN user_id member_id BIGINT UNSIGNED NULL COMMENT 'NULL neu khach vang lai hoac admin tra loi',
  ADD COLUMN admin_id BIGINT UNSIGNED NULL COMMENT 'ID nhan su CMS khi tra loi binh luan' AFTER member_id,
  ADD KEY idx_comments_member (member_id),
  ADD KEY idx_comments_admin (admin_id),
  ADD CONSTRAINT fk_comments_member
    FOREIGN KEY (member_id) REFERENCES members (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL,
  ADD CONSTRAINT fk_comments_admin
    FOREIGN KEY (admin_id) REFERENCES admin (id)
    ON UPDATE CASCADE
    ON DELETE SET NULL;

-- Don token cu thuoc App\Models\User & xoa bang users cu
TRUNCATE TABLE personal_access_tokens;
DROP TABLE users;

-- 10. Nap cay nhom chuc nang (3 nhom cha + 9 chuc nang con) & 45 quyen chi tiet
INSERT INTO group_permissions (id, name, slug, description, parentId, display_order) VALUES
(1, 'QUẢN LÝ NỘI DUNG',        'content-management',    'Quản lý tin bài, chuyên mục và thẻ', 0, 1),
(2, 'TƯƠNG TÁC & TRUYỀN THÔNG','engagement-media',      'Kiểm duyệt bình luận, banner và bản tin', 0, 2),
(3, 'QUẢN TRỊ HỆ THỐNG',       'system-administration', 'Phân quyền, tài khoản CMS và độc giả', 0, 3),
(4,  'Quản lý bài viết',         'articles',   'Soạn thảo, sửa, xóa và xuất bản bài viết', 1, 1),
(5,  'Quản lý chuyên mục',       'categories', 'Cây chuyên mục tin tức', 1, 2),
(6,  'Quản lý thẻ bài viết',     'tags',       'Từ khóa phân loại bài viết', 1, 3),
(7,  'Quản lý bình luận',        'comments',   'Kiểm duyệt, trả lời và xóa bình luận', 2, 1),
(8,  'Quản lý banner quảng cáo', 'banners',    'Vị trí quảng cáo trên cổng tin', 2, 2),
(9,  'Quản lý Newsletter',       'newsletter', 'Danh sách email đăng ký và xuất CSV', 2, 3),
(10, 'Quản lý nhóm quyền',       'roles',      'Nhóm vai trò và ma trận phân quyền', 3, 1),
(11, 'Tài khoản quản trị (CMS)', 'admins',     'Nhân sự viết bài, biên tập và quản trị', 3, 2),
(12, 'Tài khoản độc giả',        'members',    'Thành viên đăng ký trên cổng đọc báo', 3, 3);

INSERT INTO permissions (name, slug, description, groupPermission) VALUES
-- articles (groupPermission = 4)
('manage', 'articles.manage', 'Xem danh sách bài viết', 4),
('add',    'articles.add',    'Tạo bài viết mới', 4),
('edit',   'articles.edit',   'Chỉnh sửa bài viết', 4),
('del',    'articles.del',    'Xóa bài viết', 4),
('update', 'articles.update', 'Xuất bản, ẩn, ghim Hero / Tin hot', 4),
-- categories (groupPermission = 5)
('manage', 'categories.manage', 'Xem danh sách chuyên mục', 5),
('add',    'categories.add',    'Thêm chuyên mục mới', 5),
('edit',   'categories.edit',   'Chỉnh sửa chuyên mục', 5),
('del',    'categories.del',    'Xóa chuyên mục', 5),
('update', 'categories.update', 'Bật/tắt hiển thị chuyên mục', 5),
-- tags (groupPermission = 6)
('manage', 'tags.manage', 'Xem danh sách thẻ', 6),
('add',    'tags.add',    'Thêm thẻ mới', 6),
('edit',   'tags.edit',   'Chỉnh sửa thẻ', 6),
('del',    'tags.del',    'Xóa thẻ', 6),
('update', 'tags.update', 'Cập nhật thẻ', 6),
-- comments (groupPermission = 7)
('manage', 'comments.manage', 'Xem danh sách bình luận', 7),
('add',    'comments.add',    'Trả lời bình luận độc giả', 7),
('edit',   'comments.edit',   'Chỉnh sửa ghi chú bình luận', 7),
('del',    'comments.del',    'Xóa bình luận', 7),
('update', 'comments.update', 'Duyệt, từ chối, ẩn bình luận', 7),
-- banners (groupPermission = 8)
('manage', 'banners.manage', 'Xem danh sách banner', 8),
('add',    'banners.add',    'Thêm banner mới', 8),
('edit',   'banners.edit',   'Chỉnh sửa banner', 8),
('del',    'banners.del',    'Xóa banner', 8),
('update', 'banners.update', 'Bật/tắt banner', 8),
-- newsletter (groupPermission = 9)
('manage', 'newsletter.manage', 'Xem danh sách đăng ký nhận tin', 9),
('add',    'newsletter.add',    'Xuất danh sách CSV Newsletter', 9),
('edit',   'newsletter.edit',   'Chỉnh sửa thông tin đăng ký', 9),
('del',    'newsletter.del',    'Xóa email đăng ký', 9),
('update', 'newsletter.update', 'Bật/hủy trạng thái nhận tin', 9),
-- roles (groupPermission = 10)
('manage', 'roles.manage', 'Xem nhóm quyền và ma trận phân quyền', 10),
('add',    'roles.add',    'Tạo nhóm quyền mới', 10),
('edit',   'roles.edit',   'Chỉnh sửa thông tin nhóm quyền', 10),
('del',    'roles.del',    'Xóa nhóm quyền', 10),
('update', 'roles.update', 'Cập nhật tick quyền cho nhóm vai trò', 10),
-- admins (groupPermission = 11)
('manage', 'admins.manage', 'Xem danh sách nhân sự CMS', 11),
('add',    'admins.add',    'Tạo tài khoản nhân sự CMS', 11),
('edit',   'admins.edit',   'Chỉnh sửa tài khoản và gán vai trò CMS', 11),
('del',    'admins.del',    'Xóa tài khoản nhân sự CMS', 11),
('update', 'admins.update', 'Khóa/mở khóa tài khoản nhân sự CMS', 11),
-- members (groupPermission = 12)
('manage', 'members.manage', 'Xem danh sách độc giả', 12),
('add',    'members.add',    'Tạo tài khoản độc giả', 12),
('edit',   'members.edit',   'Chỉnh sửa thông tin độc giả', 12),
('del',    'members.del',    'Xóa tài khoản độc giả', 12),
('update', 'members.update', 'Khóa/mở khóa tài khoản độc giả', 12);

-- Gan quyen mac dinh cho 3 nhom vai tro:
-- 1) Admin (role_id = 1): Toan bo 45 quyen
INSERT INTO role_permission (role_id, permission_id)
SELECT 1, id FROM permissions;

-- 2) Bien tap vien (role_id = 2): Toan quyen Bai viet, Chuyen muc, The, Binh luan
INSERT INTO role_permission (role_id, permission_id)
SELECT 2, id FROM permissions
WHERE slug LIKE 'articles.%'
   OR slug LIKE 'categories.%'
   OR slug LIKE 'tags.%'
   OR slug LIKE 'comments.%';

-- 3) Tac gia (role_id = 3): Quan ly/Tao/Sua/Xoa bai nhap cua chinh minh (KHONG co articles.update), xem chuyen muc & the
INSERT INTO role_permission (role_id, permission_id)
SELECT 3, id FROM permissions
WHERE slug IN ('articles.manage', 'articles.add', 'articles.edit', 'articles.del', 'categories.manage', 'tags.manage');

SET FOREIGN_KEY_CHECKS = 1;
