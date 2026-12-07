<?php
// نصب سرور لایسنس روی هاست اشتراکی، همه‌چیز از همین صفحه:
// ۱) مقادیر دیتابیس MySQL را وارد می‌کنید ۲) config.php ساخته می‌شود ۳) جدول licenses ساخته می‌شود.
// بعد از موفقیت، این فایل را پاک کنید.
declare(strict_types=1);
require __DIR__ . '/lib.php';

$h = static fn (string $s): string => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');

// ── خواندن تنظیمات فعلی (اگر config.php هست و سالم است) ─────────────────────
$cfg = [];
$configError = '';
if (file_exists(config_path())) {
    try {
        $cfg = config_read() ?? [];
    } catch (Throwable $e) {
        $configError = $e instanceof LicenseError ? trim($e->getMessage() . ' ' . $e->detail) : $e->getMessage();
    }
}
$hasConfig = $cfg !== [];

$error = '';
$detail = '';
$manualContent = '';   // اگر نوشتن فایل ممکن نبود، محتوای config.php برای کپی دستی
$available = [];       // دیتابیس‌هایی که این کاربر می‌تواند استفاده کند
$autoFix = '';         // نام دیتابیسی که خودکار اصلاح شد

// مقدارهای فرم؛ پیش‌فرض‌ها برای هاست اشتراکی cPanel
$form = [
    'db_host' => (string) ($cfg['db_host'] ?? 'localhost'),
    'db_port' => isset($cfg['db_port']) ? (string) $cfg['db_port'] : '',
    'db_name' => (string) ($cfg['db_name'] ?? ''),
    'db_user' => (string) ($cfg['db_user'] ?? ''),
    'db_pass' => '',
    'secret' => (string) ($cfg['secret'] ?? 'zaribaf-cabinet-license-2026'),
    'admin_password' => '',
    'admin_email' => (string) ($cfg['admin_email'] ?? ''),
];
$cookieSecure = (bool) ($cfg['cookie_secure'] ?? true);

// محتوای فایل config.php
function config_content(array $data): string
{
    $out = "<?php\n// ساخته‌شده با install.php — " . date('Y-m-d H:i') . "\n";
    $out .= "// این فایل با .htaccess از دسترس وب بسته شده است.\nreturn [\n";
    foreach ($data as $k => $v) {
        $out .= "    '" . $k . "' => " . var_export($v, true) . ",\n";
    }
    return $out . "];\n";
}

// ── پردازش فرم نصب ─────────────────────────────────────────────────────────
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    foreach (array_keys($form) as $k) {
        if (isset($_POST[$k]) && is_string($_POST[$k])) $form[$k] = trim((string) $_POST[$k]);
    }
    $cookieSecure = isset($_POST['cookie_secure']);

    // عوض کردن تنظیمات یک نصبِ سالم، فقط با رمز مدیر فعلی؛ اگر اتصال/جدول هنوز درست نشده
    // (یعنی نصب کامل نشده) اجازه می‌دهیم تنظیمات اصلاح شود تا کاربر در بن‌بست نماند.
    $pre = status_check();
    $needsAuth = (string) ($cfg['admin_password'] ?? '') !== '' && $pre['db'] === true && $pre['table'] === true;
    if ($needsAuth && !hash_equals((string) $cfg['admin_password'], (string) ($_POST['current_password'] ?? ''))) {
        $error = 'برای تغییر تنظیمات، رمز مدیر فعلی را وارد کنید.';
    } else {
        $data = ['db_host' => $form['db_host'] !== '' ? $form['db_host'] : 'localhost'];
        if ((int) $form['db_port'] > 0) $data['db_port'] = (int) $form['db_port'];
        $data['db_name'] = $form['db_name'];
        $data['db_user'] = $form['db_user'];
        // خالی گذاشتن رمز دیتابیس/رمز مدیر = همان مقدار قبلی
        $data['db_pass'] = $form['db_pass'] !== '' ? $form['db_pass'] : (string) ($cfg['db_pass'] ?? '');
        $data['secret'] = $form['secret'] !== '' ? $form['secret'] : (string) ($cfg['secret'] ?? '');
        $data['admin_password'] = $form['admin_password'] !== '' ? $form['admin_password'] : (string) ($cfg['admin_password'] ?? '');
        $data['cookie_secure'] = $cookieSecure;
        $data['admin_email'] = $form['admin_email'];

        if ($data['db_name'] === '' || $data['db_user'] === '') {
            $error = 'نام دیتابیس و نام کاربری دیتابیس لازم است.';
        } elseif (strlen($data['secret']) < 16) {
            $error = 'کلید امضا (secret) باید حداقل ۱۶ کاراکتر باشد.';
        } elseif (strlen($data['admin_password']) < 6) {
            $error = 'رمز مدیر باید حداقل ۶ کاراکتر باشد.';
        } else {
            try {
                // ۱) تست اتصال  ۲) ساخت جدول  ۳) نوشتن config.php
                // اگر نام دیتابیس بدون پیشوند cPanel وارد شده باشد، یک بار خودکار اصلاح می‌شود
                try {
                    $pdo = pdo_from($data);
                } catch (LicenseError $e) {
                    $guess = db_name_guess($data);
                    if ($guess === null || $guess === $data['db_name']) throw $e;
                    $data['db_name'] = $guess;
                    $autoFix = $guess;
                    $form['db_name'] = $guess;
                    $pdo = pdo_from($data);
                }
                try {
                    ensure_schema($pdo);
                } catch (Throwable $e) {
                    throw new LicenseError('table', 'ساخت جدول licenses انجام نشد.', $e->getMessage());
                }
                if (!table_exists($pdo)) {
                    throw new LicenseError('table', 'جدول licenses ساخته نشد.', 'کاربر دیتابیس باید اجازه‌ی CREATE داشته باشد.');
                }
                $content = config_content($data);
                $file = config_path();
                if (file_exists($file)) @copy($file, $file . '.bak-' . date('Ymd-His'));
                $tmp = $file . '.tmp';
                $written = @file_put_contents($tmp, $content, LOCK_EX) !== false;
                if ($written && !@rename($tmp, $file)) {
                    $written = false;
                    @unlink($tmp);
                }
                if ($written) {
                    @chmod($file, 0640);
                    header('location: install.php?done=1');
                    exit;
                }
                // پوشه اجازه‌ی نوشتن ندارد: محتوا برای کپی دستی نشان داده می‌شود
                $manualContent = $content;
                $error = 'اتصال و ساخت جدول انجام شد، ولی اجازه‌ی نوشتن فایل config.php نبود.';
                $detail = 'این محتوا را در فایل ' . $file . ' بگذارید (دسترسی پوشه 755 و فایل 644).';
            } catch (LicenseError $e) {
                $error = $e->getMessage();
                $detail = $e->detail;
                // فهرست دیتابیس‌های مجاز این کاربر، برای اینکه نام درست را از آن بردارید
                if ($e->kind === 'db') $available = db_candidates($data ?? []);
            } catch (Throwable $e) {
                $error = 'ساخت جدول ناموفق بود.';
                $detail = $e->getMessage();
            }
        }
    }
}

// ── وضعیت فعلی سرور (همیشه از فایل config.php تازه خوانده می‌شود) ────────────
function status_check(): array
{
    static $cache = null;
    if ($cache !== null) return $cache;
    $out = [
        'php' => PHP_VERSION,
        'phpOk' => version_compare(PHP_VERSION, '8.0.0', '>='),
        'pdo' => extension_loaded('pdo_mysql'),
        'mb' => extension_loaded('mbstring'),
        'config' => file_exists(config_path()),
        'db' => null,
        'table' => null,
        'rows' => null,
        'error' => '',
    ];
    if ($out['config']) {
        try {
            $pdo = pdo_from(config_read() ?? []);
            $out['db'] = true;
            $out['table'] = table_exists($pdo);
            if ($out['table']) $out['rows'] = (int) $pdo->query('SELECT COUNT(*) FROM licenses')->fetchColumn();
        } catch (Throwable $e) {
            $out['db'] = false;
            $out['error'] = $e instanceof LicenseError ? trim($e->getMessage() . ' ' . $e->detail) : $e->getMessage();
        }
    }
    $cache = $out;
    return $out;
}

$status = status_check();
// اگر اتصال فعلی خطا دارد، فهرست دیتابیس‌های مجاز را نشان بده تا نام درست انتخاب شود
if (!$available && $status['db'] === false && $status['config']) {
    try {
        $available = db_candidates(config_read() ?? []);
    } catch (Throwable) {
        $available = [];
    }
}
$ready = $status['db'] === true && $status['table'] === true;
// اگر نصب سالم است، تغییر تنظیمات رمز مدیر فعلی می‌خواهد (تا کسی از راه install.php تنظیمات را عوض نکند)
$needsAuth = $ready && (string) ($cfg['admin_password'] ?? '') !== '';
$done = isset($_GET['done']);

// آدرس این پوشه برای وارد کردن در «حساب کاربری» برنامه
$isHttps = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
$baseUrl = ($isHttps ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost')
    . rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
?>

<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex" />
  <title>نصب سرور لایسنس</title>
  <style>
    :root { --bg:#0f172a; --panel:#1e293b; --panel2:#273449; --text:#e2e8f0; --muted:#94a3b8; --border:#334155; --accent:#38bdf8; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: Tahoma, sans-serif; background:var(--bg); color:var(--text); line-height:1.8; padding:22px 14px 60px; }
    .wrap { max-width:720px; margin:0 auto; }
    .card { background:var(--panel); border:1px solid var(--border); border-radius:12px; padding:18px; margin-bottom:14px; }
    h1 { font-size:17px; margin:0 0 8px; }
    h2 { font-size:14px; margin:0 0 10px; color:var(--muted); }
    p { font-size:13px; color:var(--muted); margin:6px 0; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    td { padding:6px 4px; border-bottom:1px solid var(--border); }
    td:last-child { text-align:left; direction:ltr; }
    .ok { color:#86efac; } .bad { color:#fca5a5; }
    .msg { font-size:13px; padding:9px 11px; border-radius:8px; margin:0 0 12px; }
    .msg.ok { background:rgba(34,197,94,.12); color:#bbf7d0; border:1px solid #14532d; }
    .msg.err { background:rgba(239,68,68,.12); color:#fecaca; border:1px solid #7f1d1d; }
    .grid { display:grid; gap:10px; grid-template-columns:repeat(auto-fit, minmax(210px,1fr)); }
    label { display:flex; flex-direction:column; gap:4px; font-size:12px; color:var(--muted); }
    input { background:var(--panel2); border:1px solid var(--border); border-radius:8px; color:var(--text); padding:8px 10px; font:inherit; }
    button { margin-top:14px; width:100%; padding:11px; border:0; border-radius:8px; background:var(--accent); color:#04222f; font:inherit; font-weight:700; cursor:pointer; }
    code, textarea { background:#0b1220; color:#e2e8f0; border-radius:8px; border:1px solid var(--border); font-family:ui-monospace, Menlo, monospace; font-size:12px; direction:ltr; }
    code { padding:2px 6px; display:inline-block; word-break:break-all; }
    textarea { width:100%; height:190px; padding:10px; margin-top:8px; }
    a { color:var(--accent); }
    .chips { display:flex; flex-wrap:wrap; gap:6px; margin-top:8px; }
    .chip { margin:0; width:auto; padding:3px 9px; border-radius:999px; border:1px solid #0c4a6e; background:#0b1220; color:#bae6fd; font:inherit; font-size:12px; font-weight:400; cursor:pointer; }
    .note { font-size:12px; color:#fde68a; }
  </style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <h1>نصب سرور لایسنس روی هاست</h1>
    <p>این صفحه سه کار می‌کند: تست اتصال دیتابیس، ساخت فایل <code>config.php</code> و ساخت جدول <code>licenses</code>.</p>
    <table>
      <tr><td>نسخه‌ی PHP (حداقل ۸)</td><td class="<?= $status['phpOk'] ? 'ok' : 'bad' ?>"><?= $h($status['php']) ?></td></tr>
      <tr><td>افزونه‌ی pdo_mysql</td><td class="<?= $status['pdo'] ? 'ok' : 'bad' ?>"><?= $status['pdo'] ? 'فعال' : 'غیرفعال' ?></td></tr>
      <tr><td>افزونه‌ی mbstring</td><td class="<?= $status['mb'] ? 'ok' : 'bad' ?>"><?= $status['mb'] ? 'فعال' : 'غیرفعال' ?></td></tr>
      <tr><td>فایل config.php</td><td class="<?= $status['config'] ? 'ok' : 'bad' ?>"><?= $status['config'] ? 'موجود' : 'ساخته نشده' ?></td></tr>
      <tr>
        <td>اتصال دیتابیس</td>
        <td class="<?= $status['db'] === true ? 'ok' : ($status['db'] === false ? 'bad' : '') ?>"><?= $status['db'] === true ? 'OK' : ($status['db'] === false ? 'خطا' : '—') ?></td>
      </tr>
      <tr>
        <td>جدول licenses</td>
        <td class="<?= $status['table'] ? 'ok' : ($status['db'] === false ? 'bad' : '') ?>"><?= $status['table'] ? 'OK · ' . (int) $status['rows'] . ' ردیف' : ($status['db'] === false ? '—' : 'ساخته نشده') ?></td>
      </tr>
    </table>
    <?php if ($status['error'] !== ''): ?><p class="bad">خطای فعلی: <?= $h($status['error']) ?></p><?php endif; ?>
  </div>

  <?php if ($done): ?>
    <div class="card">
      <div class="msg ok">تنظیمات ذخیره شد، اتصال دیتابیس برقرار است و جدول <code>licenses</code> آماده است.</div>
      <p>آدرسی که در «حساب کاربری» برنامه وارد کنید: <code><?= $h($baseUrl) ?></code></p>
      <p>حالا <a href="admin.php">پنل مدیر</a> را باز کنید و لایسنس بسازید. برای آزمایش امضا: <a href="selftest.php">تست سلامت</a>.</p>
      <p class="note">پس از اطمینان، فایل‌های <code>install.php</code> و <code>selftest.php</code> را پاک کنید.</p>
    </div>
  <?php elseif ($ready): ?>
    <div class="card">
      <div class="msg ok">همه‌چیز آماده است: اتصال دیتابیس برقرار و جدول ساخته شده.</div>
      <p>آدرس سرور برای برنامه: <code><?= $h($baseUrl) ?></code></p>
      <p><a href="admin.php">پنل مدیر</a> · <a href="selftest.php">تست سلامت</a></p>
      <p class="note">این فایل‌ها را پاک کنید: <code>install.php</code> و <code>selftest.php</code>.</p>
    </div>
  <?php endif; ?>

  <div class="card">
    <h2><?= $ready ? 'ویرایش تنظیمات (اختیاری)' : 'تنظیمات دیتابیس و مدیر' ?></h2>
    <?php if ($configError !== ''): ?><div class="msg err">config.php فعلی معتبر نیست: <?= $h($configError) ?></div><?php endif; ?>
    <?php if ($error !== ''): ?>
      <div class="msg err"><?= $h($error) ?><?php if ($detail !== ''): ?><br /><span style="direction:ltr;display:inline-block"><?= $h($detail) ?></span><?php endif; ?></div>
    <?php endif; ?>

    <?php if ($autoFix !== ''): ?>
      <div class="msg ok">نام دیتابیس خودکار به <code><?= $h($autoFix) ?></code> اصلاح شد.</div>
    <?php endif; ?>
    <?php if ($available): ?>
      <div class="msg" style="background:rgba(56,189,248,.10);border:1px solid #0c4a6e;color:#bae6fd">
        دیتابیس‌هایی که کاربر <code><?= $h((string) $form['db_user']) ?></code> به آن‌ها دسترسی دارد — روی هرکدام بزنید تا در فیلد نام دیتابیس بنشیند:
        <div class="chips">
          <?php foreach ($available as $db): ?>
            <button type="button" class="chip" onclick="document.forms[0].db_name.value=this.textContent"><?= $h((string) $db) ?></button>
          <?php endforeach; ?>
        </div>
      </div>
    <?php endif; ?>

    <?php if ($manualContent !== ''): ?>
      <p>این محتوا را در فایل <code><?= $h(config_path()) ?></code> بگذارید و صفحه را دوباره باز کنید:</p>
      <textarea readonly><?= $h($manualContent) ?></textarea>
    <?php endif; ?>

    <form method="post">
      <div class="grid">
        <label>میزبان دیتابیس (معمولاً localhost)
          <input name="db_host" value="<?= $h($form['db_host']) ?>" placeholder="localhost" />
        </label>
        <label>پورت (اختیاری)
          <input name="db_port" value="<?= $h($form['db_port']) ?>" placeholder="3306" inputmode="numeric" />
        </label>
        <label>نام دیتابیس (با پیشوند cPanel)
          <input name="db_name" value="<?= $h($form['db_name']) ?>" placeholder="user_license" required />
        </label>
        <label>کاربر دیتابیس
          <input name="db_user" value="<?= $h($form['db_user']) ?>" placeholder="user_lic" required />
        </label>
        <label>رمز دیتابیس <?= $hasConfig ? '(خالی = بدون تغییر)' : '' ?>
          <input name="db_pass" type="password" autocomplete="new-password" placeholder="<?= $hasConfig ? 'بدون تغییر' : 'رمز دیتابیس' ?>" />
        </label>
        <label>کلید امضای لایسنس (secret — حداقل ۱۶ کاراکتر)
          <input name="secret" value="<?= $h($form['secret']) ?>" required />
        </label>
        <label>رمز پنل مدیر (حداقل ۶ کاراکتر) <?= $hasConfig ? '(خالی = بدون تغییر)' : '' ?>
          <input name="admin_password" type="password" autocomplete="new-password" placeholder="<?= $hasConfig ? 'بدون تغییر' : 'رمز مدیر' ?>" <?= $hasConfig ? '' : 'required' ?> />
        </label>
        <label>ایمیل مدیر (اختیاری)
          <input name="admin_email" value="<?= $h($form['admin_email']) ?>" placeholder="mail@example.com" />
        </label>
        <?php if ($needsAuth): ?>
          <label>رمز مدیر فعلی (برای تأیید تغییرات)
            <input name="current_password" type="password" autocomplete="current-password" placeholder="رمز فعلی" />
          </label>
        <?php endif; ?>
      </div>
      <label style="margin-top:10px;flex-direction:row;align-items:center;gap:8px">
        <input type="checkbox" name="cookie_secure" value="1" style="width:auto" <?= $cookieSecure ? 'checked' : '' ?> />
        <span>کوکی نشست مدیر فقط روی HTTPS (اگر سایت SSL دارد، تیک بماند)</span>
      </label>
      <button type="submit">تست اتصال، ذخیره‌ی config.php و ساخت جدول</button>
    </form>
    <p class="note">اگر ساخت جدول انجام نشد، پیام خطای دقیق MySQL بالای همین فرم نشان داده می‌شود (رمز اشتباه، نبودن دیتابیس یا نبودن اجازه‌ی CREATE).</p>
  </div>
</div>
</body>
</html>

