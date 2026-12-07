-- ============================================================================
-- Migration: 009_audit_all_actors_and_clean_modules.sql
-- Project:   NewsUp News Portal
-- Purpose:   Mo rong bang adminlogs de luu thay doi cua ca nguoi dung (members),
--            khach (guest), quan tri vien va moi vai tro khac kem snapshot vai tro & tom tat.
-- ============================================================================

SET NAMES utf8mb4;
SET time_zone = '+07:00';

ALTER TABLE adminlogs
  ADD COLUMN IF NOT EXISTS member_id BIGINT UNSIGNED NULL AFTER admin_id,
  ADD COLUMN IF NOT EXISTS actor_type ENUM('admin', 'member', 'guest', 'system') NOT NULL DEFAULT 'admin' AFTER member_id,
  ADD COLUMN IF NOT EXISTS actor_name VARCHAR(150) NULL AFTER actor_type,
  ADD COLUMN IF NOT EXISTS actor_role VARCHAR(100) NULL AFTER actor_name,
  ADD COLUMN IF NOT EXISTS summary VARCHAR(255) NULL AFTER entity_id,
  ADD INDEX IF NOT EXISTS idx_adminlogs_actor_type (actor_type, created_at DESC),
  ADD INDEX IF NOT EXISTS idx_adminlogs_member (member_id, created_at DESC);

SET @fk_adminlogs_member := (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'adminlogs'
        AND CONSTRAINT_NAME = 'fk_adminlogs_member'
    ),
    'SELECT 1',
    'ALTER TABLE adminlogs ADD CONSTRAINT fk_adminlogs_member FOREIGN KEY (member_id) REFERENCES members (id) ON UPDATE CASCADE ON DELETE SET NULL'
  )
);
PREPARE stmt FROM @fk_adminlogs_member;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Backfill actor_name, actor_role cho cac ban ghi cu
UPDATE adminlogs l
JOIN admin a ON a.id = l.admin_id
LEFT JOIN admin_role ar ON ar.admin_id = a.id
LEFT JOIN roles r ON r.id = ar.role_id
SET l.actor_type = 'admin',
    l.actor_name = COALESCE(l.actor_name, CONCAT(a.display_name, ' (@', a.username, ')')),
    l.actor_role = COALESCE(l.actor_role, r.title, 'Quản trị viên')
WHERE l.admin_id IS NOT NULL;
