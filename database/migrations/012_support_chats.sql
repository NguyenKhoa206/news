-- 012_support_chats.sql
-- Real-time support chat tables linking readers (logged-in members or guest visitors)
-- with NewsUp Admin/Editor staff in newsup_db.

CREATE TABLE IF NOT EXISTS `support_conversations` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `member_id` bigint(20) unsigned DEFAULT NULL,
  `visitor_token` varchar(64) NOT NULL,
  `sender_name` varchar(120) NOT NULL,
  `sender_email` varchar(150) DEFAULT NULL,
  `status` enum('open','closed') NOT NULL DEFAULT 'open',
  `unread_admin_count` int(10) unsigned NOT NULL DEFAULT 0,
  `unread_user_count` int(10) unsigned NOT NULL DEFAULT 0,
  `last_message_preview` varchar(255) DEFAULT NULL,
  `last_message_at` datetime DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_support_visitor_token` (`visitor_token`),
  KEY `idx_support_status_last` (`status`,`last_message_at` DESC),
  KEY `idx_support_member` (`member_id`,`updated_at` DESC),
  CONSTRAINT `fk_support_conv_member` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `support_messages` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT,
  `conversation_id` bigint(20) unsigned NOT NULL,
  `sender_type` enum('user','admin') NOT NULL,
  `member_id` bigint(20) unsigned DEFAULT NULL,
  `admin_id` bigint(20) unsigned DEFAULT NULL,
  `sender_name` varchar(120) NOT NULL,
  `content` text NOT NULL,
  `image_url` varchar(500) DEFAULT NULL,
  `is_read_by_admin` tinyint(1) NOT NULL DEFAULT 0,
  `is_read_by_user` tinyint(1) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_support_msg_conv` (`conversation_id`,`id`),
  KEY `fk_support_msg_member` (`member_id`),
  KEY `fk_support_msg_admin` (`admin_id`),
  CONSTRAINT `fk_support_msg_conv` FOREIGN KEY (`conversation_id`) REFERENCES `support_conversations` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_support_msg_member` FOREIGN KEY (`member_id`) REFERENCES `members` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_support_msg_admin` FOREIGN KEY (`admin_id`) REFERENCES `admin` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
