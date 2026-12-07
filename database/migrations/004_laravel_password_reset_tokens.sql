-- ============================================================================
-- NewsUp Technical Table: Password Reset Tokens (XAMPP MySQL / MariaDB)
-- ============================================================================

USE newsup_db;

CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `email` VARCHAR(150) NOT NULL,
  `token` VARCHAR(255) NOT NULL,
  `attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
