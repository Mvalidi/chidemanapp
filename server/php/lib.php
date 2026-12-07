<?php
// توابع مشترک سرور لایسنس: اتصال دیتابیس، ساخت/امضای توکن، احراز هویت مدیر.
// این فایل فقط include می‌شود و مستقیم باز نمی‌شود.
declare(strict_types=1);

// خطای قابل نمایش: نوع خطا (config | db | table) + پیام فارسی + جزئیات فنی برای عیب‌یابی
class LicenseError extends RuntimeException
{
    public string $kind;
    public string $detail;

    public function __construct(string $kind, string $message, string $detail = '')
    {
        parent::__construct($message);
        $this->kind = $kind;
        $this->detail = $detail;
    }
}

function config_path(): string
{
    return __DIR__ . '/config.php';
}

// تنظیمات کامل config.php؛ اگر فایل نبود یا کلید لازم نداشت، خطا می‌دهد (بدون قطع ناگهانی صفحه)
function license_config(): array
{
    static $config = null;
    if ($config !== null) return $config;
    date_default_timezone_set('Asia/Tehran');
    $data = config_read();
    if ($data === null) {
        throw new LicenseError('config', 'فایل config.php ساخته نشده است.', 'برای ساخت آن، install.php را باز کنید.');
    }
    $config = $data;
    return $config;
}

// خواندن config.php بدون پرتاب خطا (null = فایل نیست)
function config_read(): ?array
{
    $file = config_path();
    if (!file_exists($file)) return null;
    $data = require $file;
    if (!is_array($data)) {
        throw new LicenseError('config', 'فایل config.php ساختار درستی ندارد (باید یک آرایه return کند).');
    }
    return $data;
}

// ساخت اتصال با مقادیر داده‌شده (برای تست تنظیمات در install.php هم استفاده می‌شود)
function pdo_from(array $c): PDO
{
    $host = trim((string) ($c['db_host'] ?? '')) ?: 'localhost';
    $name = trim((string) ($c['db_name'] ?? ''));
    $user = (string) ($c['db_user'] ?? '');
    $pass = (string) ($c['db_pass'] ?? '');
    $port = (int) ($c['db_port'] ?? 0);
    if (!extension_loaded('pdo_mysql')) {
        throw new LicenseError('db', 'افزونه‌ی pdo_mysql روی هاست فعال نیست.', 'از پشتیبانی هاست بخواهید pdo_mysql را فعال کند.');
    }
    // نام دیتابیس در هاست اشتراکی معمولاً پیشوند نام کاربری cPanel دارد (مثل user_db)
    $dsn = sprintf('mysql:host=%s;dbname=%s;charset=utf8mb4', $host, $name);
    if ($port > 0) $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $host, $port, $name);
    try {
        return new PDO($dsn, $user, $pass, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
        ]);
    } catch (Throwable $e) {
        $msg = $e->getMessage();
        $hint = '';
        if (str_contains($msg, '[1044]')) {
            // رایج‌ترین اشتباه: نام دیتابیس بدون پیشوند نام کاربری cPanel وارد شده است
            $hint = 'نام دیتابیس باید همان چیزی باشد که در cPanel ساخته‌اید (معمولاً با پیشوند نام کاربری، مثل chidmanv_ )؛ فهرست دیتابیس‌های مجاز را در install.php ببینید.';
        } elseif (str_contains($msg, '[1045]')) {
            $hint = 'نام کاربری یا رمز دیتابیس اشتباه است.';
        }
        throw new LicenseError(
            'db',
            'اتصال به دیتابیس برقرار نشد.',
            $msg . ' — میزبان: ' . $host . ' · دیتابیس: ' . $name . ' · کاربر: ' . $user . ($hint !== '' ? ' — ' . $hint : ''),
        );
    }
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) return $pdo;
    $pdo = pdo_from(license_config());
    return $pdo;
}

// لیست دیتابیس‌هایی که این کاربر به آن‌ها دسترسی دارد (اتصال بدون انتخاب دیتابیس + SHOW DATABASES)
function db_candidates(array $c): array
{
    $host = trim((string) ($c['db_host'] ?? '')) ?: 'localhost';
    $port = (int) ($c['db_port'] ?? 0);
    $dsn = $port > 0
        ? sprintf('mysql:host=%s;port=%d;charset=utf8mb4', $host, $port)
        : sprintf('mysql:host=%s;charset=utf8mb4', $host);
    try {
        $pdo = new PDO($dsn, (string) ($c['db_user'] ?? ''), (string) ($c['db_pass'] ?? ''), [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_TIMEOUT => 5,
        ]);
        $rows = $pdo->query('SHOW DATABASES')->fetchAll(PDO::FETCH_COLUMN);
        $skip = ['information_schema', 'performance_schema', 'mysql', 'sys'];
        return array_values(array_filter(array_map('strval', $rows), static fn (string $n): bool => !in_array($n, $skip, true)));
    } catch (Throwable) {
        return [];
    }
}

// حدس نام درست دیتابیس: cPanel به نام کاربری و دیتابیس یک پیشوند مشترک می‌دهد
// (مثلاً کاربر chidmanv_user_licensing و دیتابیس chidmanv_licensing)
function db_name_guess(array $c): ?string
{
    $entered = strtolower(trim((string) ($c['db_name'] ?? '')));
    if ($entered === '') return null;
    $available = db_candidates($c);
    if (!$available) return null;
    $user = strtolower(trim((string) ($c['db_user'] ?? '')));
    $prefix = str_contains($user, '_') ? substr($user, 0, strpos($user, '_') + 1) : '';
    // ۱) پیشوند نام کاربری + همان نامی که وارد شده
    if ($prefix !== '') {
        foreach ($available as $name) {
            if (strtolower((string) $name) === $prefix . $entered) return (string) $name;
        }
    }
    // ۲) همان بخش بعد از اولین زیرخط (مثل licensing_lic ⇄ chidmanv_licensing)
    $suffix = static function (string $n): string {
        $p = strpos($n, '_');
        return $p === false ? $n : substr($n, $p + 1);
    };
    $want = $suffix($entered);
    $matches = array_values(array_filter($available, static fn ($n): bool => $suffix(strtolower((string) $n)) === $want));
    return count($matches) === 1 ? (string) $matches[0] : null;
}

// آیا جدول licenses ساخته شده است؟ (بدون پرتاب خطا)
function table_exists(?PDO $pdo = null): bool
{
    try {
        ($pdo ?? db())->query('SELECT 1 FROM licenses LIMIT 1');
        return true;
    } catch (Throwable) {
        return false;
    }
}

// ساخت جدول لایسنس‌ها (اگر از قبل باشد کاری نمی‌کند)
function ensure_schema(PDO $pdo): void
{
    $pdo->exec(<<<SQL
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL);
}

// base64url مثل Buffer.toString('base64url') در Node
function b64url(string $bin): string
{
    return rtrim(strtr(base64_encode($bin), '+/', '-_'), '=');
}

// توکن امضاشده: base64url(payload).base64url(HMAC-SHA256(payload, secret))
// قالب payload با نسخه‌ی Node یکی است تا برنامه‌ی کارفرما بدون تغییر کار کند.
function sign_token(array $payload): string
{
    $secret = (string) license_config()['secret'];
    $body = b64url(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    $mac = b64url(hash_hmac('sha256', $body, $secret, true));
    return $body . '.' . $mac;
}

function find_license(string $key): ?array
{
    $key = strtoupper(trim($key));
    if ($key === '') return null;
    $st = db()->prepare('SELECT * FROM licenses WHERE lic_key = ? LIMIT 1');
    $st->execute([$key]);
    $row = $st->fetch();
    return $row ?: null;
}

function days_left(array $license): int
{
    $today = new DateTimeImmutable('today');
    $exp = new DateTimeImmutable((string) $license['expires_at']);
    return (int) $today->diff($exp)->format('%r%a');
}

function public_license(array $l): array
{
    return [
        'key' => $l['lic_key'],
        'businessName' => $l['business_name'],
        // created_at در دیتابیس UTC است؛ خروجی با همان برچسب Z
        'createdAt' => gmdate('Y-m-d\TH:i:s.000\Z', strtotime((string) $l['created_at'] . ' UTC')),
        'expiresAt' => (string) $l['expires_at'],
        'active' => ((int) $l['active']) === 1,
        'daysLeft' => days_left($l),
        'note' => (string) $l['note'],
    ];
}

function token_payload(array $l): array
{
    return [
        'k' => $l['lic_key'],
        'n' => $l['business_name'],
        'exp' => (string) $l['expires_at'],
        'iat' => substr((string) $l['created_at'], 0, 10),
    ];
}

function make_key(): string
{
    $p = fn () => strtoupper(bin2hex(random_bytes(2)));
    return 'ZB-' . $p() . '-' . $p() . '-' . $p();
}

function append_log(array $l, string $action): string
{
    $log = json_decode((string) ($l['log_json'] ?? '[]'), true);
    if (!is_array($log)) $log = [];
    $log[] = ['at' => gmdate('Y-m-d\TH:i:s.000\Z'), 'action' => $action];
    if (count($log) > 100) $log = array_slice($log, -100);
    return json_encode($log, JSON_UNESCAPED_UNICODE);
}

function json_out(int $status, array $body): void
{
    http_response_code($status);
    header('content-type: application/json; charset=utf-8');
    header('cache-control: no-store');
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

// پاسخ خطای API با کد ۲۰۰: بعضی هاست‌ها بدنه‌ی پاسخ‌های ۴xx/۵xx را با صفحه‌ی خطای Apache
// عوض می‌کنند (ProxyErrorOverride)، پس خطا هم در بدنه و با کد ۲۰۰ فرستاده می‌شود.
// برنامه‌ی کارفرما کلید error را می‌خواند، پس با هر دو سرور (Node/PHP) یکسان کار می‌کند.
function json_error(string $kind, string $message, string $detail = ''): void
{
    $body = ['error' => $kind, 'message' => $message];
    if ($detail !== '') $body['detail'] = $detail;
    json_out(200, $body);
}

// صفحه‌ی خطای فارسی برای صفحات HTML (نصب، پنل مدیر، تست سلامت)
function html_error(string $title, string $message, string $detail = ''): void
{
    http_response_code(200);
    header('content-type: text/html; charset=utf-8');
    $h = static fn (string $s): string => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
    echo '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8" />'
        . '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>' . $h($title) . '</title>'
        . '<style>body{font-family:Tahoma,sans-serif;background:#0f172a;color:#e2e8f0;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0;padding:16px}'
        . '.card{background:#1e293b;border:1px solid #334155;border-radius:12px;padding:22px;width:min(520px,94vw)}'
        . 'h1{font-size:17px;margin:0 0 10px}p{font-size:13px;line-height:1.9;color:#94a3b8;margin:6px 0}'
        . 'code{background:#0b1220;padding:2px 6px;border-radius:6px;direction:ltr;display:inline-block;word-break:break-all;font-size:12px}'
        . 'a{color:#38bdf8}</style></head><body><div class="card"><h1>' . $h($title) . '</h1>'
        . '<p>' . $h($message) . '</p>';
    if ($detail !== '') echo '<p><code>' . $h($detail) . '</code></p>';
    echo '<p><a href="install.php">باز کردن صفحه‌ی نصب و تنظیم دیتابیس</a> · <a href="selftest.php">تست سلامت</a></p>'
        . '</div></body></html>';
    exit;
}

// ── نشست مدیر ─────────────────────────────────────────────────────────────
function admin_session_start(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    $c = license_config();
    session_set_cookie_params([
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => (bool) ($c['cookie_secure'] ?? false),
        'path' => '/',
    ]);
    session_name('cabinet_admin');
    @session_start();
}

function admin_logged_in(): bool
{
    admin_session_start();
    return !empty($_SESSION['admin_ok']);
}

function csrf_token(): string
{
    admin_session_start();
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
    return $_SESSION['csrf'];
}

function csrf_ok(?string $token): bool
{
    admin_session_start();
    return is_string($token) && !empty($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
}
