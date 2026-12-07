<?php
// مسیر جایگزین (بدون نیاز به mod_rewrite):
// برنامه آدرس «https://دامنه/licensing/api/license/status?key=...» را صدا می‌زند؛
// این فایل آن مسیر را به license.php وصل می‌کند تا حتی اگر .htaccess اجرا نشود، API کار کند.
require __DIR__ . '/../../../license.php';
