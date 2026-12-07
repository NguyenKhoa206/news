-- 010_article_category_order.sql
-- Adds deterministic per-category ordering (`category_order`) on `articles`
-- so Admin CMS can reorder/replace slots in every homepage & subpage category
-- and keep Public Portal (/home & /{category}) 100% synchronized.

SET @col_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'articles'
    AND COLUMN_NAME = 'category_order'
);
SET @sql_add_col := IF(
  @col_exists = 0,
  "ALTER TABLE `articles` ADD COLUMN `category_order` int(10) unsigned NOT NULL DEFAULT 9999 COMMENT 'Thu tu ghim trong chuyen muc (so nho uu tien truoc; 9999 = tu dong theo ngay xuat ban)' AFTER `featured_order`",
  "SELECT 'category_order already exists' AS info"
);
PREPARE stmt_col FROM @sql_add_col;
EXECUTE stmt_col;
DEALLOCATE PREPARE stmt_col;

SET @idx_exists := (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'articles'
    AND INDEX_NAME = 'idx_articles_cat_order'
);
SET @sql_add_idx := IF(
  @idx_exists = 0,
  "ALTER TABLE `articles` ADD KEY `idx_articles_cat_order` (`category_id`,`status`,`category_order`,`published_at` DESC)",
  "SELECT 'idx_articles_cat_order already exists' AS info"
);
PREPARE stmt_idx FROM @sql_add_idx;
EXECUTE stmt_idx;
DEALLOCATE PREPARE stmt_idx;
