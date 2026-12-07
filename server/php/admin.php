<?php
// پنل مدیر لایسنس‌ها روی هاست اشتراکی (PHP + MySQL).
// صدور، تمدید، ویرایش تاریخ، غیرفعال‌سازی و حذف لایسنس — همه از همین صفحه.
declare(strict_types=1);
require __DIR__ . '/lib.php';

try {
    $config = license_config();
} catch (LicenseError $e) {
    html_error('تنظیمات سرور لایسنس', $e->getMessage(), $e->detail);
}

// ── ورود / خروج ────────────────────────────────────────────────────────────
if (($_POST['action'] ?? '') === 'login') {
    if (hash_equals((string) $config['admin_password'], (string) ($_POST['password'] ?? ''))) {
        admin_session_start();
        session_regenerate_id(true);
        $_SESSION['admin_ok'] = true;
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
        header('location: admin.php');
        exit;
    }
    $loginError = 'رمز مدیر اشتباه است.';
}

if (($_POST['action'] ?? '') === 'logout') {
    admin_session_start();
    $_SESSION = [];
    session_destroy();
    header('location: admin.php');
    exit;
}

if (!admin_logged_in()) {
    ?>
    <!doctype html>
    <html lang="fa" dir="rtl">
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <title>ورود مدیر · لایسنس‌ها</title>
      <style>
        body { font-family: Tahoma, sans-serif; background: #0f172a; color: #e2e8f0; display: flex; min-height: 100vh; align-items: center; justify-content: center; margin: 0; }
        .card { background: #1e293b; border: 1px solid #334155; border-radius: 12px; padding: 24px; width: min(420px, 92vw); }
        h1 { font-size: 18px; margin: 0 0 8px; }
        p { color: #94a3b8; font-size: 13px; }
        input { width: 100%; padding: 9px 10px; border-radius: 8px; border: 1px solid #334155; background: #0b1220; color: #e2e8f0; font: inherit; box-sizing: border-box; }
        button { margin-top: 12px; width: 100%; padding: 10px; border: 0; border-radius: 8px; background: #38bdf8; color: #04222f; font: inherit; font-weight: 700; cursor: pointer; }
        .err { color: #fca5a5; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>پنل مدیر · لایسنس مجموعه‌ها</h1>
        <p>رمز مدیر همان مقدار <code>admin_password</code> در فایل <code>config.php</code> است.</p>
        <?php if (!empty($loginError)): ?><p class="err"><?= htmlspecialchars($loginError, ENT_QUOTES, 'UTF-8') ?></p><?php endif; ?>
        <form method="post">
          <input type="hidden" name="action" value="login" />
          <input type="password" name="password" placeholder="رمز مدیر" required autocomplete="current-password" />
          <button type="submit">ورود</button>
        </form>
      </div>
    </body>
    </html>
    <?php
    exit;
}

// ── عملیات پنل ────────────────────────────────────────────────────────────
$notice = '';
$error = '';
$action = (string) ($_POST['action'] ?? '');

try {

if ($action !== '' && $action !== 'login' && $action !== 'logout' && !csrf_ok($_POST['csrf'] ?? null)) {
    $error = 'درخواست معتبر نیست؛ صفحه را دوباره باز کنید.';
}

if ($error === '' && $action === 'create') {
    $name = trim((string) ($_POST['business_name'] ?? ''));
    $days = max(1, (int) ($_POST['days'] ?? 0));
    $key = strtoupper(trim((string) ($_POST['key'] ?? ''))) ?: make_key();
    $note = trim((string) ($_POST['note'] ?? ''));
    if ($name === '') {
        $error = 'نام مجموعه را وارد کنید.';
    } elseif (find_license($key)) {
        $error = 'این کلید لایسنس قبلاً ثبت شده است.';
    } else {
        $expires = (new DateTimeImmutable('today'))->modify("+{$days} days")->format('Y-m-d');
        $log = json_encode([['at' => gmdate('Y-m-d\TH:i:s.000\Z'), 'action' => "صدور لایسنس {$days} روزه"]], JSON_UNESCAPED_UNICODE);
        $st = db()->prepare('INSERT INTO licenses (lic_key, business_name, created_at, expires_at, active, note, log_json) VALUES (?, ?, ?, ?, 1, ?, ?)');
        $st->execute([$key, $name, gmdate('Y-m-d H:i:s'), $expires, $note, $log]);
        $notice = "لایسنس {$key} برای «{$name}» تا {$expires} ساخته شد.";
    }
}

if ($error === '' && in_array($action, ['renew', 'toggle', 'update', 'delete'], true)) {
    $license = find_license((string) ($_POST['key'] ?? ''));
    if (!$license) {
        $error = 'لایسنس پیدا نشد.';
    } elseif ($action === 'renew') {
        $days = max(1, (int) ($_POST['days'] ?? 0));
        $base = days_left($license) > 0 ? (string) $license['expires_at'] : (new DateTimeImmutable('today'))->format('Y-m-d');
        $expires = (new DateTimeImmutable($base))->modify("+{$days} days")->format('Y-m-d');
        $st = db()->prepare('UPDATE licenses SET expires_at = ?, active = 1, log_json = ? WHERE lic_key = ?');
        $st->execute([$expires, append_log($license, "تمدید {$days} روزه تا {$expires}"), $license['lic_key']]);
        $notice = "لایسنس {$license['lic_key']} تا {$expires} تمدید شد.";
    } elseif ($action === 'toggle') {
        $next = ((int) $license['active']) === 1 ? 0 : 1;
        $st = db()->prepare('UPDATE licenses SET active = ?, log_json = ? WHERE lic_key = ?');
        $st->execute([$next, append_log($license, $next ? 'فعال‌سازی' : 'غیرفعال‌سازی'), $license['lic_key']]);
        $notice = $next ? 'لایسنس فعال شد.' : 'لایسنس غیرفعال شد.';
    } elseif ($action === 'update') {
        $name = trim((string) ($_POST['business_name'] ?? $license['business_name']));
        $expires = (string) ($_POST['expires_at'] ?? $license['expires_at']);
        $note = (string) ($_POST['note'] ?? $license['note']);
        if ($name === '') {
            $error = 'نام مجموعه نمی‌تواند خالی باشد.';
        } elseif (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $expires)) {
            $error = 'تاریخ باید به شکل 2027-03-21 باشد.';
        } else {
            $st = db()->prepare('UPDATE licenses SET business_name = ?, expires_at = ?, note = ?, log_json = ? WHERE lic_key = ?');
            $st->execute([$name, $expires, $note, append_log($license, 'ویرایش دستی'), $license['lic_key']]);
            $notice = 'تغییرات ذخیره شد.';
        }
    } elseif ($action === 'delete') {
        $st = db()->prepare('DELETE FROM licenses WHERE lic_key = ?');
        $st->execute([$license['lic_key']]);
        $notice = "لایسنس {$license['lic_key']} حذف شد.";
    }
}

$licenses = db()->query('SELECT * FROM licenses ORDER BY business_name ASC')->fetchAll();
} catch (LicenseError $e) {
    // خطای دیتابیس/جدول به‌جای صفحه‌ی ۵۰۰، پیام خوانا بالای همان پنل نشان داده می‌شود
    $error = $e->getMessage() . ($e->detail !== '' ? ' — ' . $e->detail : '');
    $licenses = [];
}
$search = trim((string) ($_GET['q'] ?? ''));
if ($search !== '') {
    $needle = mb_strtolower($search, 'UTF-8');
    $licenses = array_values(array_filter($licenses, static function (array $l) use ($needle): bool {
        return mb_strpos(mb_strtolower((string) $l['business_name'], 'UTF-8'), $needle) !== false
            || mb_strpos(mb_strtolower((string) $l['lic_key'], 'UTF-8'), $needle) !== false;
    }));
}

$stats = ['active' => 0, 'expired' => 0];
foreach ($licenses as $l) {
    if (((int) $l['active']) === 0) continue;
    if (days_left($l) < 0) $stats['expired']++;
    else $stats['active']++;
}

$token = csrf_token();
$isHttps = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
$baseUrl = ($isHttps ? 'https' : 'http') . '://' . ($_SERVER['HTTP_HOST'] ?? 'localhost');
$dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/');
?>
<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>پنل مدیر · لایسنس مجموعه‌ها</title>
  <style>
    :root { --bg:#0f172a; --panel:#1e293b; --panel2:#273449; --text:#e2e8f0; --muted:#94a3b8; --border:#334155; --accent:#38bdf8; }
    * { box-sizing: border-box; }
    body { margin:0; font-family: Tahoma, sans-serif; background:var(--bg); color:var(--text); line-height:1.7; }
    header { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:14px 22px; background:var(--panel); border-bottom:1px solid var(--border); flex-wrap:wrap; }
    header h1 { font-size:17px; margin:0; }
    main { padding:18px 22px 60px; max-width:1150px; margin:0 auto; }
    .card { background:var(--panel); border:1px solid var(--border); border-radius:12px; padding:16px; margin-bottom:16px; }
    h2 { font-size:15px; margin:0 0 10px; }
    .hint { color:var(--muted); font-size:12px; margin:4px 0 10px; }
    .grid { display:grid; gap:10px; grid-template-columns:repeat(auto-fit, minmax(170px,1fr)); align-items:end; }
    label { display:flex; flex-direction:column; gap:4px; font-size:12px; color:var(--muted); }
    input, select { background:var(--panel2); border:1px solid var(--border); border-radius:8px; color:var(--text); padding:7px 9px; font:inherit; }
    button { background:var(--panel2); color:var(--text); border:1px solid var(--border); border-radius:8px; padding:6px 11px; font:inherit; cursor:pointer; }
    button:hover { border-color:var(--accent); }
    button.primary { background:var(--accent); border-color:var(--accent); color:#04222f; font-weight:700; }
    button.danger { color:#fecaca; border-color:#7f1d1d; }
    button.mini { padding:3px 8px; font-size:12px; }
    .row { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th, td { padding:8px; border-bottom:1px solid var(--border); text-align:right; vertical-align:middle; }
    th { color:var(--muted); font-weight:600; }
    tbody tr:hover td { background:rgba(56,189,248,.05); }
    .badge { border-radius:999px; padding:2px 10px; font-size:12px; border:1px solid var(--border); white-space:nowrap; }
    .badge.ok { color:#bbf7d0; border-color:#14532d; background:rgba(34,197,94,.15); }
    .badge.warn { color:#fde68a; border-color:#78350f; background:rgba(245,158,11,.15); }
    .badge.bad { color:#fecaca; border-color:#7f1d1d; background:rgba(239,68,68,.15); }
    .mono { font-family:ui-monospace, Menlo, monospace; direction:ltr; display:inline-block; }
    .msg { font-size:13px; padding:8px 10px; border-radius:8px; margin-bottom:12px; }
    .msg.ok { background:rgba(34,197,94,.12); color:#bbf7d0; border:1px solid #14532d; }
    .msg.err { background:rgba(239,68,68,.12); color:#fecaca; border:1px solid #7f1d1d; }
    details summary { cursor:pointer; color:var(--muted); font-size:12px; }
    .inline-form { display:flex; gap:4px; flex-wrap:wrap; }
    a { color: var(--accent); }
  </style>
</head>
<body>
<header>
  <h1>پنل مدیر · لایسنس مجموعه‌ها</h1>
  <div class="row">
    <span class="hint"><?= count($licenses) ?> لایسنس · <?= (int) $stats['active'] ?> فعال · <?= (int) $stats['expired'] ?> منقضی</span>
    <form method="post" style="margin:0">
      <input type="hidden" name="action" value="logout" />
      <button class="mini" type="submit">خروج</button>
    </form>
  </div>
</header>
<main>
  <?php if ($notice !== ''): ?><div class="msg ok"><?= htmlspecialchars($notice, ENT_QUOTES, 'UTF-8') ?></div><?php endif; ?>
  <?php if ($error !== ''): ?><div class="msg err"><?= htmlspecialchars($error, ENT_QUOTES, 'UTF-8') ?></div><?php endif; ?>

  <section class="card">
    <h2>صدور لایسنس جدید</h2>
    <p class="hint">آدرس سرور لایسنس برای مشتری همین دامنه است:
      <span class="mono"><?= htmlspecialchars($baseUrl . $dir, ENT_QUOTES, 'UTF-8') ?></span></p>
    <form method="post" class="grid">
      <input type="hidden" name="action" value="create" />
      <input type="hidden" name="csrf" value="<?= htmlspecialchars($token, ENT_QUOTES, 'UTF-8') ?>" />
      <label>نام مجموعه <input name="business_name" required placeholder="مثلاً کابینت‌سازان نمونه" /></label>
      <label>مدت اعتبار (روز) <input name="days" type="number" min="1" value="365" required /></label>
      <label>کلید دلخواه (اختیاری) <input name="key" class="mono" placeholder="خالی = ساخت خودکار" /></label>
      <label>یادداشت (اختیاری) <input name="note" placeholder="شماره تماس، شهر…" /></label>
      <div><button class="primary" type="submit">صدور لایسنس</button></div>
    </form>
  </section>


  <section class="card">
    <div class="row" style="justify-content:space-between; margin-bottom:8px">
      <h2 style="margin:0">لایسنس‌ها</h2>
      <form method="get" class="inline-form">
        <input name="q" value="<?= htmlspecialchars($search, ENT_QUOTES, 'UTF-8') ?>" placeholder="جست‌وجوی نام یا کلید…" />
        <button type="submit">جست‌وجو</button>
        <?php if ($search !== ''): ?><a href="admin.php" style="font-size:12px">پاک کردن</a><?php endif; ?>
      </form>
    </div>
    <p class="hint">تمدید از تاریخ انقضای فعلی حساب می‌شود؛ اگر لایسنس گذشته باشد از امروز. بعد از تمدید، مشتری در برنامه «بررسی دوباره» را می‌زند.</p>
    <div style="overflow-x:auto">
      <table>
        <thead>
          <tr>
            <th>مجموعه</th>
            <th>کلید لایسنس</th>
            <th>تاریخ اعتبار</th>
            <th>روز باقی‌مانده</th>
            <th>وضعیت</th>
            <th>تمدید</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
        <?php if (!$licenses): ?>
          <tr><td colspan="7" class="hint">لایسنسی ثبت نشده است.</td></tr>
        <?php endif; ?>
        <?php foreach ($licenses as $l):
            $left = days_left($l);
            $isActive = ((int) $l['active']) === 1;
            $badge = !$isActive ? 'bad' : ($left < 0 ? 'bad' : ($left <= 14 ? 'warn' : 'ok'));
            $badgeText = !$isActive ? 'غیرفعال' : ($left < 0 ? 'منقضی' : ($left <= 14 ? 'در آستانه‌ی انقضا' : 'فعال'));
            $keyAttr = htmlspecialchars((string) $l['lic_key'], ENT_QUOTES, 'UTF-8');
            $log = json_decode((string) ($l['log_json'] ?? '[]'), true) ?: [];
        ?>
          <tr>
            <td>
              <?= htmlspecialchars((string) $l['business_name'], ENT_QUOTES, 'UTF-8') ?>
              <?php if ((string) $l['note'] !== ''): ?><div class="hint"><?= htmlspecialchars((string) $l['note'], ENT_QUOTES, 'UTF-8') ?></div><?php endif; ?>
              <?php if ($log): ?>
                <details><summary>تاریخچه (<?= count($log) ?>)</summary>
                  <div class="hint"><?php foreach (array_slice($log, -5) as $entry): ?>
                    <?= htmlspecialchars(substr((string) $entry['at'], 0, 10) . ' · ' . (string) $entry['action'], ENT_QUOTES, 'UTF-8') ?><br />
                  <?php endforeach; ?></div>
                </details>
              <?php endif; ?>
            </td>
            <td><span class="mono"><?= $keyAttr ?></span></td>
            <td><?= htmlspecialchars((string) $l['expires_at'], ENT_QUOTES, 'UTF-8') ?></td>
            <td><?= $left < 0 ? '−' . (int) abs($left) : (int) $left ?></td>
            <td><span class="badge <?= $badge ?>"><?= $badgeText ?></span></td>
            <td>
              <div class="inline-form">
                <?php foreach ([30, 90, 365] as $d): ?>
                  <form method="post" style="margin:0">
                    <input type="hidden" name="action" value="renew" />
                    <input type="hidden" name="key" value="<?= $keyAttr ?>" />
                    <input type="hidden" name="days" value="<?= (int) $d ?>" />
                    <input type="hidden" name="csrf" value="<?= htmlspecialchars($token, ENT_QUOTES, 'UTF-8') ?>" />
                    <button class="mini" type="submit">+<?= (int) $d ?></button>
                  </form>
                <?php endforeach; ?>
              </div>
            </td>
            <td>
              <div class="inline-form">
                <form method="post" style="margin:0">
                  <input type="hidden" name="action" value="toggle" />
                  <input type="hidden" name="key" value="<?= $keyAttr ?>" />
                  <input type="hidden" name="csrf" value="<?= htmlspecialchars($token, ENT_QUOTES, 'UTF-8') ?>" />
                  <button class="mini" type="submit"><?= $isActive ? 'غیرفعال' : 'فعال' ?></button>
                </form>
                <details>
                  <summary>ویرایش</summary>
                  <form method="post" class="grid" style="margin-top:6px">
                    <input type="hidden" name="action" value="update" />
                    <input type="hidden" name="key" value="<?= $keyAttr ?>" />
                    <input type="hidden" name="csrf" value="<?= htmlspecialchars($token, ENT_QUOTES, 'UTF-8') ?>" />
                    <label>نام <input name="business_name" value="<?= htmlspecialchars((string) $l['business_name'], ENT_QUOTES, 'UTF-8') ?>" /></label>
                    <label>تاریخ (YYYY-MM-DD) <input name="expires_at" class="mono" value="<?= htmlspecialchars((string) $l['expires_at'], ENT_QUOTES, 'UTF-8') ?>" /></label>
                    <label>یادداشت <input name="note" value="<?= htmlspecialchars((string) $l['note'], ENT_QUOTES, 'UTF-8') ?>" /></label>
                    <div><button class="mini primary" type="submit">ذخیره</button></div>
                  </form>
                </details>
                <form method="post" style="margin:0" onsubmit="return confirm('این لایسنس حذف شود؟');">
                  <input type="hidden" name="action" value="delete" />
                  <input type="hidden" name="key" value="<?= $keyAttr ?>" />
                  <input type="hidden" name="csrf" value="<?= htmlspecialchars($token, ENT_QUOTES, 'UTF-8') ?>" />
                  <button class="mini danger" type="submit">حذف</button>
                </form>
              </div>
            </td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
  </section>
</main>
</body>
</html>

