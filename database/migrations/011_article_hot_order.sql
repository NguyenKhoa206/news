-- 011_article_hot_order.sql
-- Adds `hot_order` on `articles` so Tin hot defaults to auto-sorting by `view_count DESC`
-- (`hot_order = 9999`) while allowing Admin CMS to manually reorder slots #1..#8 or reset back to auto.
-- Also resets initial `featured_order` to 9999 once so Nổi bật (Hero) auto-sorts by `view_count DESC` by default.

SET @col_exists := (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'articles'
    AND COLUMN_NAME = 'hot_order'
);
SET @sql_add_col := IF(
  @col_exists = 0,
  "ALTER TABLE `articles` ADD COLUMN `hot_order` int(10) unsigned NOT NULL DEFAULT 9999 COMMENT 'Thu tu ghim trong khoi Tin hot (so nho uu tien truoc; 9999 = tu dong theo luot xem)' AFTER `category_order`",
  "SELECT 'hot_order already exists' AS info"
);
PREPARE stmt_col FROM @sql_add_col;
EXECUTE stmt_col;
DEALLOCATE PREPARE stmt_col;

SET @sql_reset_featured := IF(
  @col_exists = 0,
  "UPDATE `articles` SET `featured_order` = 9999 WHERE `featured_order` <> 9999",
  "SELECT 'featured_order untouched' AS info"
);
PREPARE stmt_reset FROM @sql_reset_featured;
EXECUTE stmt_reset;
DEALLOCATE PREPARE stmt_reset;

SET @idx_exists := (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'articles'
    AND INDEX_NAME = 'idx_articles_hot_order'
);
SET @sql_add_idx := IF(
  @idx_exists = 0,
  "ALTER TABLE `articles` ADD KEY `idx_articles_hot_order` (`is_hot`,`status`,`hot_order`,`view_count` DESC,`published_at` DESC)",
  "SELECT 'idx_articles_hot_order already exists' AS info"
);
PREPARE stmt_idx FROM @sql_add_idx;
EXECUTE stmt_idx;
DEALLOCATE PREPARE stmt_idx;
