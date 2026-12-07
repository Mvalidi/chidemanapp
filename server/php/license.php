<?php
// API عمومی برای برنامه‌ی کارفرما:  GET license.php?key=ZB-XXXX-XXXX-XXXX
// (با .htaccess مسیر تمیز /api/license/status?key=... هم به همین فایل می‌رسد)
// پاسخ موفق: { token, license: { key, businessName, createdAt, expiresAt, active, daysLeft, note } }
declare(strict_types=1);
require __DIR__ . '/lib.php';

header('access-control-allow-origin: *');
header('access-control-allow-methods: GET, OPTIONS');
header('access-control-allow-headers: accept, content-type');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// ── خطاها ──────────────────────────────────────────────────────────────────
// هاست‌های اشتراکی بدنه‌ی پاسخ‌های ۴xx/۵xx را با صفحه‌ی خطای Apache عوض می‌کنند، پس خطاها
// با کد ۲۰۰ و کلید error برگردانده می‌شوند و برنامه پیام message را نشان می‌دهد.
$key = isset($_GET['key']) ? (string) $_GET['key'] : '';

try {
    $license = find_license($key);
} catch (LicenseError $e) {
    json_error($e->kind, $e->getMessage(), $e->detail);
}

if (!$license) {
    json_error('not-found', 'چنین لایسنسی ثبت نشده است.');
}
if (((int) $license['active']) !== 1) {
    json_error('revoked', 'این لایسنس غیرفعال شده است.');
}

json_out(200, [
    'token' => sign_token(token_payload($license)),
    'license' => public_license($license),
]);
