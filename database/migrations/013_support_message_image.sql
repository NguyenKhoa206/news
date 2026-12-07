-- 013_support_message_image.sql
-- Add optional image attachment URL to support_messages for user and admin chat image uploads.

ALTER TABLE `support_messages`
  ADD COLUMN IF NOT EXISTS `image_url` varchar(500) DEFAULT NULL AFTER `content`;
