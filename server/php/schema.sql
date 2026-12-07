-- جدول لایسنس‌ها برای هاست اشتراکی (MySQL / MariaDB)
-- در phpMyAdmin دیتابیس را انتخاب کنید و این فایل را Import کنید،
-- یا صفحه‌ی install.php را یک بار باز کنید.
CREATE TABLE IF NOT EXISTS `licenses` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `lic_key` VARCHAR(64) NOT NULL,
  `business_name` VARCHAR(190) NOT NULL,
  `created_at` DATETIME NOT NULL,
  `expires_at` DATE NOT NULL,
  `active` TINYINT(1) NOT NULL DEFAULT 1,
  `note` VARCHAR(255) NOT NULL DEFAULT '',
  `log_json` TEXT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_lic_key` (`lic_key`),
  KEY `idx_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
