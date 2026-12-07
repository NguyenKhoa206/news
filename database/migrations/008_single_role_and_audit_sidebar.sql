-- ============================================================================
-- Migration: 008_single_role_and_audit_sidebar.sql
-- Project:   NewsUp News Portal
-- Purpose:   1) Rang buoc moi tai khoan admin chi co duy nhat 1 vai tro (UNIQUE admin_id)
--            2) Dam bao tai khoan quan tri vien toi cao danh dau is_default = 1
--            3) Bo sung muc sidebar 'Lich su thay doi' (/logs) gan quyen logs.manage
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';

-- 1. Dam bao tai khoan quan tri vien toi cao (avent_team) co is_default = 1
UPDATE admin SET is_default = 1 WHERE username = 'avent_team';

-- 2. Xoa cac dong trung admin_id trong admin_role neu co (giu lai ban ghi dau tien)
DELETE ar1 FROM admin_role ar1
INNER JOIN admin_role ar2
  ON ar1.admin_id = ar2.admin_id
 AND ar1.id > ar2.id;

-- 3. Them UNIQUE KEY tren admin_role(admin_id) de rang buoc moi admin chi co 1 vai tro duy nhat
SET @has_uq_admin := (
  SELECT COUNT(*)
  FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'admin_role'
    AND INDEX_NAME = 'uq_admin_role_admin'
);
SET @sql_uq_admin := IF(
  @has_uq_admin = 0,
  'ALTER TABLE admin_role ADD UNIQUE KEY uq_admin_role_admin (admin_id)',
  'SELECT 1'
);
PREPARE stmt FROM @sql_uq_admin;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 4. Them muc Sidebar 'Lich su thay doi' (/logs) gan voi quyen logs.manage
INSERT IGNORE INTO sidebar_items (id, parent_id, name, icon, route, sort_order, is_active)
VALUES (12, NULL, 'Lịch sử thay đổi', 'History', '/logs', 12, 1);

INSERT IGNORE INTO sidebar_item_permissions (sidebar_item_id, permission_id)
SELECT 12, id FROM permissions WHERE slug = 'logs.manage';
