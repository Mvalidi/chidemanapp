# سرور لایسنس روی هاست اشتراکی (PHP + MySQL)

نسخه‌ی PHP همان API نسخه‌ی Node را ارائه می‌دهد (همان قالب توکن HMAC-SHA256)، پس برنامه‌ی کارفرما
**بدون هیچ تغییری** با آن کار می‌کند؛ فقط در بخش «حساب کاربری» آدرس همین پوشه را وارد کنید.

## راه‌اندازی گام‌به‌گام روی هاست اشتراکی (cPanel)

فرض: دامنه‌ی `example.com` است و می‌خواهیم سرویس در `https://example.com/licensing` بالا بیاید.

1. **دیتابیس بسازید** — cPanel → *MySQL Databases*
   - Database name: `licensing` → cPanel اسم کاربر را جلویش می‌گذارد، مثل `user_licensing`
   - User: `licuser` + رمز قوی → `user_licuser`
   - در *Add User To Database* کاربر را به دیتابیس اضافه کنید و **ALL PRIVILEGES** بدهید.
   - این سه مقدار را یادداشت کنید: نام دیتابیس، نام کاربر، رمز.
2. **نسخه PHP را روی 8.2 یا 8.3 بگذارید** — cPanel → *MultiPHP Manager* → دامنه → PHP 8.2.
3. **آپلود فایل‌ها** — cPanel → *File Manager* → `public_html` → New Folder با نام `licensing`
   - محتوای پوشه‌ی `server/php/` (همین پوشه، بدون پوشه‌ی والد) را آپلود و باز کنید (unzip).
   - بعد از آپلود: `config.php`، `lib.php`، `license.php`، `admin.php`، `install.php`، `selftest.php`،
     پوشه‌ی `api/` و فایل `.htaccess` باید مستقیم داخل `licensing/` باشند.
4. **فایل تنظیمات (راه دستی، اختیاری)** — `config.sample.php` را Rename کنید به `config.php` و Edit بزنید:
   ```php
   'db_host' => 'localhost',
   'db_name' => 'user_licensing',
   'db_user' => 'user_licuser',
   'db_pass' => 'رمز-دیتابیس',
   'secret' => 'zaribaf-cabinet-license-2026',   // باید با LICENSE_SECRET برنامه یکی باشد
   'admin_password' => 'یک-رمز-قوی-برای-پنل-مدیر',
   'cookie_secure' => true,
   ```
5. **نصب با فرم (پیشنهادی)** — `https://example.com/licensing/install.php` را باز کنید و مقادیر دیتابیس
   (میزبان `localhost`، نام دیتابیس، کاربر، رمز)، `secret` و رمز پنل مدیر را بزنید. همین صفحه اتصال را تست
   می‌کند، `config.php` را می‌سازد (نسخه‌ی قبلی را با پسوند `.bak-تاریخ` بکاپ می‌کند) و جدول `licenses` را
   می‌سازد؛ اگر جدول/اتصال ایراد داشته باشد، پیام دقیق MySQL را همان‌جا نشان می‌دهد. اگر پوشه اجازه‌ی نوشتن
   نداشت، محتوای `config.php` را در کادر می‌دهد تا دستی ذخیره کنید (دسترسی پوشه 755، فایل 644).
6. **تست سلامت** — `https://example.com/licensing/selftest.php` را باز کنید؛ همه‌ی ردیف‌ها باید سبز باشند
   (PHP، pdo_mysql، mbstring، اتصال DB، تعداد ردیف، ساخت توکن).
7. **SSL** — cPanel → *SSL/TLS Status* → AUTO SSL / Run AutoSSL و صبر کنید تا گواهی فعال شود؛
   سپس مطمئن شوید `https://example.com/licensing/license.php?key=test` پاسخ JSON می‌دهد (پیام «چنین لایسنسی ثبت نشده»).
8. **پنل مدیر** — `https://example.com/licensing/admin.php` → ورود با `admin_password`
   → «صدور لایسنس»: نام مجموعه + ۳۶۵ روز → کلید ساخته می‌شود، کپی کنید.
9. **وصل کردن برنامه** — در برنامه: بخش «۸. حساب کاربری» → آدرس سرور: `https://example.com/licensing`
   (بدون اسلش آخر و بدون `/api`) → کلید لایسنس → «ذخیره و بررسی لایسنس».
   باید نام مجموعه، تاریخ اعتبار و روزهای باقی‌مانده بیاید و پیام «امضا تأیید شد» نمایش داده شود.
10. **تمدید** — پنل مدیر → دکمه‌ی `+۳۰/+۹۰/+۳۶۵` روی همان لایسنس؛ بعد در برنامه «بررسی دوباره».
11. **امنیت و پاک‌سازی**
    - `install.php` و `selftest.php` را **حذف** کنید.
    - پنل مدیر را با cPanel → *Directory Privacy* (htpasswd) روی پوشه‌ی `licensing` یا فقط فایل `admin.php` ببندید،
      یا IP خودتان را مجاز کنید.
    - از دیتابیس بکاپ بگیرید: cPanel → *phpMyAdmin* → Export، یا *Backup Wizard*.
    - رمزها را جایی خارج از پوشه‌ی وب نگه دارید.

## آدرس‌هایی که برنامه صدا می‌زند
- `GET https://example.com/licensing/api/license/status?key=ZB-XXXX-XXXX-XXXX` → `{ token, license }`
  این مسیر با `.htaccess` به `license.php` می‌رسد؛ اگر هاست `mod_rewrite` را اجرا نکند، فایل
  `api/license/status/index.php` همین کار را می‌کند (بدون نیاز به تنظیم اضافه).
  توجه: در هاست‌هایی که `mod_rewrite` کار نمی‌کند، آدرس بدون اسلش با **۳۰۱** به `/api/license/status/`
  می‌رود و پاسخ ۳۰۱ هدر CORS ندارد؛ مرورگر درخواست cross-origin را بلاک می‌کند. برای همین برنامه‌ی
  کارفرما اگر مسیر اول به نتیجه نرسد، خودش `license.php?key=...` را صدا می‌زند (این مسیر مستقیم است و ۳۰۱ ندارد).
- `license.php?key=...` هم مستقیم کار می‌کند (برای تست با مرورگر و همین مسیر جایگزین برنامه).

## عیب‌یابی رایج
| نشانه | علت و راه‌حل |
|---|---|
| صفحه‌ی انگلیسی `Internal Server Error` + «ErrorDocument» | بعضی هاست‌ها بدنه‌ی پاسخ‌های ۴xx/۵xx را با صفحه‌ی خطای Apache عوض می‌کنند (ProxyErrorOverride)، پس خطای واقعی دیده نمی‌شود. `install.php` را باز کنید؛ همان‌جا وضعیت اتصال/جدول و پیام دقیق MySQL نوشته می‌شود. کد PHP هم از این نسخه خطاها را با کد ۲۰۰ و کلید `error` می‌فرستد. |
| خطای 500 | PHP قدیمی است (MultiPHP → 8.2) یا `config.php` غلط/ناقص است؛ `install.php` رمز و نام دیتابیس را تست و اصلاح می‌کند |
| «فایل config.php ساخته نشده است» | `install.php` را باز کنید و فرم را پر کنید (خودش فایل را می‌سازد) |
| «اتصال به دیتابیس برقرار نشد» | نام دیتابیس/کاربر/رمز یا پیشوند `user_` را چک کنید؛ `db_host` را `localhost` بگذارید؛ پیام دقیق زیر همان فرم install.php دیده می‌شود |
| «Access denied … to database» ([1044]) | نام دیتابیس با پیشوند cPanel یکی نیست؛ در `install.php` فهرست دیتابیس‌های مجاز همین کاربر زیر فرم نمایش داده می‌شود، یکی را انتخاب کنید (یا در cPanel → *MySQL Databases* → *Add User To Database* دسترسی بدهید) |
| «Access denied for user» ([1045]) | نام کاربری یا رمز دیتابیس اشتباه است |
| «جدول licenses ساخته نشد» | کاربر دیتابیس باید ALL PRIVILEGES داشته باشد، یا `schema.sql` را در phpMyAdmin ایمپورت کنید |
| «چنین لایسنسی ثبت نشده» در برنامه | کلید در پنل مدیر وجود ندارد یا حرف کوچک/بزرگ فرق دارد |
| «اتصال به سرور لایسنس برقرار نشد» | آدرس http است ولی برنامه https (mixed content)، یا اسلش انتهایی گذاشته‌اید، یا SSL/DNS هنوز آماده نیست |
| برنامه می‌گوید «امضای توکن تأیید نشد» | مقدار `secret` در `config.php` با `LICENSE_SECRET` در `src/lib/license.js` یکی نیست |
| روز باقی‌مانده اشتباه | منطقه‌ی زمانی: `lib.php` روی `Asia/Tehran` تنظیم است؛ ساعت هاست اهمیتی ندارد |

## نکات امنیتی و عملیاتی
- **HTTPS اجباری**: اگر برنامه از صفحه‌ی https استفاده می‌کند، آدرس http بلاک می‌شود. در `config.php`
  مقدار `cookie_secure` را `true` بگذارید.
- `config.php` با `.htaccess` از دسترس وب خارج می‌شود؛ اگر هاست `.htaccess` را اجرا نمی‌کند، `config.php` را
  یک پوشه بالاتر از `public_html` ببرید و مسیر `require` را در `lib.php` اصلاح کنید.
- بکاپ: از دیتابیس (جدول `licenses`) با قابلیت بکاپ cPanel یا `mysqldump` پشتیبان بگیرید.
- هیچ cron‌ای لازم نیست؛ تمدید دستی از پنل است.
- محدودیت ذاتی: هر کسی که کلید را داشته باشد می‌تواند وضعیتش را بگیرد (مثل نسخه‌ی Node)؛ کلیدها ۴۸ بیتی
  تصادفی‌اند و حدس زدنشان عملی نیست.

## فایل‌ها
| فایل | کار |
|---|---|
| `license.php` | API عمومی برنامه‌ی کارفرما |
| `admin.php` | پنل مدیر (صدور، تمدید +۳۰/+۹۰/+۳۶۵، ویرایش، فعال/غیرفعال، حذف، جست‌وجو، تاریخچه) |
| `lib.php` | اتصال دیتابیس، توکن، نشست و CSRF |
| `install.php` | نصب از مرورگر: تست دیتابیس، ساخت `config.php` و ساخت جدول (بعد از نصب حذف شود) |
| `selftest.php` | تست سلامت روی هاست (بعد از نصب حذف شود) |
| `api/license/status/index.php` | مسیر جایگزین API بدون نیاز به mod_rewrite |
| `schema.sql` | همان جدول برای ایمپورت دستی |
| `config.sample.php` | نمونه‌ی تنظیمات (کپی به `config.php`) |
| `.htaccess` | مسیر تمیز API/پنل و بستن فایل‌های حساس |


## پیش‌نیاز
- PHP 8.0 یا بالاتر با افزونه‌های `pdo_mysql` و `mbstring` (روی تقریباً همه‌ی هاست‌های cPanel فعال است)
- یک دیتابیس MySQL + کاربر آن

## نصب (۵ دقیقه)
1. در cPanel یک دیتابیس و کاربر بسازید و کاربر را به دیتابیس وصل کنید.
2. پوشه‌ی `php/` (همین پوشه) را با FTP در مثلاً `public_html/licensing/` آپلود کنید.
3. `config.sample.php` را به `config.php` تغییر نام دهید و مقادیر `db_*`، `admin_password` و `secret` را پر کنید.
   - `secret` باید با `LICENSE_SECRET` در `src/lib/license.js` یکی باشد
     (پیش‌فرض هر دو: `zaribaf-cabinet-license-2026`). اگر عوض کردید، برنامه را دوباره بسازید.
4. یک بار `https://دامنه/licensing/install.php` را باز کنید و رمز مدیر را بزنید تا جدول `licenses` ساخته شود
   (یا `schema.sql` را در phpMyAdmin ایمپورت کنید). بعد از نصب، `install.php` را پاک کنید.
5. پنل مدیر: `https://دامنه/licensing/admin.php` (یا `/licensing/admin` با .htaccess).

## آدرس‌هایی که برنامه صدا می‌زند
- `GET https://دامنه/licensing/api/license/status?key=ZB-XXXX-XXXX-XXXX` → `{ token, license }`
  (بدون mod_rewrite هم `license.php?key=...` کار می‌کند)
- آدرس کامل را در «حساب کاربری» برنامه، فیلد «آدرس سرور لایسنس» بگذارید؛ یعنی `https://دامنه/licensing`
  (بدون `/api/...`).

## نکات امنیتی و عملیاتی
- **HTTPS اجباری**: اگر برنامه از صفحه‌ی https استفاده می‌کند، آدرس http بلاک می‌شود. در `config.php`
  مقدار `cookie_secure` را `true` بگذارید.
- `config.php` با `.htaccess` از دسترس وب خارج می‌شود؛ اگر هاست اجازه‌ی `.htaccess` نمی‌دهد، آن را یک پوشه
  بالاتر از `public_html` بگذارید و مسیر `require` را اصلاح کنید. بهتر است پنل مدیر را هم با
  «Password Protected Directories» در cPanel یا محدودکردن IP ببندید.
- `install.php` بعد از نصب حذف شود.
- بکاپ: از دیتابیس (جدول `licenses`) با قابلیت بکاپ cPanel یا `mysqldump` پشتیبان بگیرید.
- هیچ cron‌ای لازم نیست؛ تمدید دستی از پنل است. اگر «تمدید خودکار» خواستید، یک کوئری
  `UPDATE licenses SET expires_at = DATE_ADD(expires_at, INTERVAL 30 DAY)...` در cron کافی است.
- محدودیت ذاتی: هر کسی که کلید را داشته باشد می‌تواند وضعیتش را بگیرد (مثل نسخه‌ی Node)؛ کلیدها ۴۸ بیتی
  تصادفی‌اند و حدس زدنشان عملی نیست.

## فایل‌ها
| فایل | کار |
|---|---|
| `license.php` | API عمومی برنامه‌ی کارفرما |
| `admin.php` | پنل مدیر (صدور، تمدید +۳۰/+۹۰/+۳۶۵، ویرایش، فعال/غیرفعال، حذف، جست‌وجو، تاریخچه) |
| `lib.php` | اتصال دیتابیس، توکن، نشست و CSRF |
| `install.php` | ساخت جدول (یک بار) |
| `schema.sql` | همان جدول برای ایمپورت دستی |
| `config.sample.php` | نمونه‌ی تنظیمات (کپی به `config.php`) |
| `.htaccess` | مسیر تمیز API/پنل و بستن فایل‌های حساس |
