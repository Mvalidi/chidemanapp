<?php
// تست سلامت سرور لایسنس روی هاست (بعد از نصب، یک بار باز کنید و بعد پاک کنید).
// بررسی می‌کند: نسخه‌ی PHP، افزونه‌های لازم، اتصال دیتابیس، وجود جدول و کارکرد امضای توکن.
declare(strict_types=1);

$checks = [];
$checks[] = ['نسخه‌ی PHP (حداقل 8.0)', PHP_VERSION, version_compare(PHP_VERSION, '8.0.0', '>=')];
$checks[] = ['افزونه‌ی pdo_mysql', extension_loaded('pdo_mysql') ? 'فعال' : 'غیرفعال', extension_loaded('pdo_mysql')];
$checks[] = ['افزونه‌ی mbstring', extension_loaded('mbstring') ? 'فعال' : 'غیرفعال', extension_loaded('mbstring')];
$checks[] = ['فایل config.php', file_exists(__DIR__ . '/config.php') ? 'موجود' : 'وجود ندارد', file_exists(__DIR__ . '/config.php')];

$tokenInfo = '';
$rowCount = null;
$dbError = '';

if (file_exists(__DIR__ . '/config.php')) {
    try {
        require __DIR__ . '/lib.php';
        $c = license_config();
        $checks[] = ['طول کلید امضا (حداقل ۱۶ کاراکتر)', (string) strlen((string) $c['secret']), strlen((string) $c['secret']) >= 16];
        $rowCount = (int) db()->query('SELECT COUNT(*) FROM licenses')->fetchColumn();
        $checks[] = ['اتصال دیتابیس و جدول licenses', 'OK · ' . $rowCount . ' ردیف', true];
        $sample = sign_token(['k' => 'ZB-TEST-0000', 'n' => 'تست', 'exp' => date('Y-m-d', strtotime('+30 days')), 'iat' => date('Y-m-d')]);
        $tokenInfo = $sample;
        $checks[] = ['ساخت توکن امضاشده', 'طول ' . strlen($sample) . ' کاراکتر', strpos($sample, '.') !== false];
    } catch (Throwable $e) {
        $dbError = $e instanceof LicenseError ? trim($e->getMessage() . ' ' . $e->detail) : $e->getMessage();
        $checks[] = ['اتصال دیتابیس', 'خطا', false];
    }
}

$allOk = !in_array(false, array_column($checks, 2), true);
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>تست سلامت سرور لایسنس</title>
  <style>
    body { font-family: Tahoma, sans-serif; background:#0f172a; color:#e2e8f0; margin:0; padding:24px; line-height:1.9; }
    .card { max-width:820px; margin:0 auto; background:#1e293b; border:1px solid #334155; border-radius:12px; padding:20px; }
    h1 { font-size:18px; margin:0 0 12px; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    td { padding:7px 8px; border-bottom:1px solid #334155; }
    .ok { color:#86efac; } .bad { color:#fca5a5; }
    code { background:#0b1220; padding:2px 6px; border-radius:6px; direction:ltr; display:inline-block; word-break:break-all; }
    p { font-size:13px; color:#94a3b8; }
  </style>
</head>
<body>
  <div class="card">
    <h1>تست سلامت سرور لایسنس</h1>
    <table>
      <?php foreach ($checks as [$label, $value, $ok]): ?>
        <tr>
          <td><?= htmlspecialchars($label, ENT_QUOTES, 'UTF-8') ?></td>
          <td class="<?= $ok ? 'ok' : 'bad' ?>"><?= htmlspecialchars($value, ENT_QUOTES, 'UTF-8') ?></td>
        </tr>
      <?php endforeach; ?>
    </table>
    <?php if ($dbError !== ''): ?><p class="bad">خطای دیتابیس: <?= htmlspecialchars($dbError, ENT_QUOTES, 'UTF-8') ?></p><?php endif; ?>
    <?php if ($tokenInfo !== ''): ?>
      <p>نمونه توکن (برای آزمایش امضا در برنامه؛ نباید خطا بدهد):</p>
      <p><code><?= htmlspecialchars($tokenInfo, ENT_QUOTES, 'UTF-8') ?></code></p>
    <?php endif; ?>
    <p class="<?= $allOk ? 'ok' : 'bad' ?>">
      <?= $allOk ? 'همه‌چیز درست است؛ آدرس این پوشه را در «حساب کاربری» برنامه بگذارید.' : 'یکی از موارد بالا مشکل دارد؛ پیام خطا را ببینید.' ?>
    </p>
    <p class="note">اگر اتصال یا جدول مشکل داشت، صفحه‌ی <a href="install.php" style="color:#38bdf8">install.php</a> را باز کنید؛ آنجا مقادیر دیتابیس را می‌زنید و پیام خطای دقیق MySQL را می‌بینید.</p>
    <p>پس از اطمینان، این فایل را پاک کنید.</p>
  </div>
</body>
</html>
