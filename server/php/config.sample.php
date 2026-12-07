<?php
// تنظیمات سرور لایسنس — این فایل را به config.php کپی و مقادیر را پر کنید.
// هشدار: config.php را بیرون از پوشه‌ی عمومی (public_html) بگذارید یا با .htaccess ببندید.
return [
    // ── دیتابیس MySQL هاست ─────────────────────────────────────────────
    'db_host' => 'localhost',
    'db_name' => 'cpaneluser_license',
    'db_user' => 'cpaneluser_lic',
    'db_pass' => 'رمز-دیتابیس',

    // ── امنیت ──────────────────────────────────────────────────────────
    // همان مقدار LICENSE_SECRET در src/lib/license.js برنامه (پیش‌فرض هر دو یکی است)
    'secret' => 'zaribaf-cabinet-license-2026',
    // رمز ورود پنل مدیر؛ حتماً عوض کنید
    'admin_password' => 'رمز-قوی-مدیر',
    // اگر از HTTPS استفاده می‌کنید true بماند
    'cookie_secure' => true,
    // ایمیل مدیر برای نمایش در پنل (اختیاری)
    'admin_email' => '',
];
