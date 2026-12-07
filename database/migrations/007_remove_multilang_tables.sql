-- ============================================================================
-- Migration: 007_remove_multilang_tables.sql
-- Project:   NewsUp News Portal
-- Purpose:   Bo 7 bang da ngon ngu khong can thiet (languages va 6 bang *_translations),
--            dong thoi giu lai bang site_settings voi cot setting_value truc tiep.
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- 1) Bo sung cot setting_value vao site_settings neu chua co
SET @has_setting_value := (
    SELECT COUNT(*) FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'site_settings'
      AND COLUMN_NAME = 'setting_value'
);
SET @sql_add_col := IF(
    @has_setting_value = 0,
    'ALTER TABLE `site_settings` ADD COLUMN `setting_value` LONGTEXT NULL AFTER `data_type`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_add_col;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2) Di tru gia tri mac dinh Tieng Viet (language_id = 1) tu site_setting_translations -> site_settings.setting_value
SET @has_setting_trans := (
    SELECT COUNT(*) FROM information_schema.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'site_setting_translations'
);
SET @sql_copy_settings := IF(
    @has_setting_trans > 0,
    'UPDATE `site_settings` s JOIN `site_setting_translations` st ON st.site_setting_id = s.id AND st.language_id = 1 SET s.setting_value = COALESCE(s.setting_value, st.value)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_copy_settings;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3) Xoa 7 bang da ngon ngu du thua
DROP TABLE IF EXISTS `category_translations`;
DROP TABLE IF EXISTS `article_translations`;
DROP TABLE IF EXISTS `tag_translations`;
DROP TABLE IF EXISTS `banner_translations`;
DROP TABLE IF EXISTS `media_translations`;
DROP TABLE IF EXISTS `site_setting_translations`;
DROP TABLE IF EXISTS `languages`;

SET FOREIGN_KEY_CHECKS = 1;
