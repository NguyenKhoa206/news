-- 014_performance_indexes.sql
-- Composite indexes for portal hot queries, user profile comments, active banners, support chat, and audit logs.

ALTER TABLE `articles`
  ADD INDEX `idx_articles_status_del_pub` (`status`, `deleted_at`, `published_at`),
  ADD INDEX `idx_articles_cat_del_order` (`category_id`, `status`, `deleted_at`, `category_order`, `view_count`),
  ADD INDEX `idx_articles_video_pub` (`status`, `deleted_at`, `published_at`, `video_url`(64));

ALTER TABLE `categories`
  ADD INDEX `idx_categories_active_del_parent` (`is_active`, `deleted_at`, `parent_id`, `display_order`);

ALTER TABLE `banners`
  ADD INDEX `idx_banners_active_order` (`is_active`, `display_order`, `id`, `start_at`, `end_at`);

ALTER TABLE `comments`
  ADD INDEX `idx_comments_member_created` (`member_id`, `created_at`);

ALTER TABLE `support_conversations`
  ADD INDEX `idx_support_member_last` (`member_id`, `last_message_at`, `id`);

ALTER TABLE `support_messages`
  ADD INDEX `idx_support_msg_unread` (`conversation_id`, `sender_type`, `is_read_by_admin`, `is_read_by_user`);

ALTER TABLE `adminlogs`
  ADD INDEX `idx_adminlogs_created` (`created_at`, `id`);
