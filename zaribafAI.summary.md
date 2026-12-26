# وضعیت کار: architect-cabinet-app

## هدف
نرم‌افزار طراحی/تولید کابینت (React + Vite + Three.js، دسکتاپ Electron با لایسنس). آخرین نسخه‌ی منتشرشده `v2.1.0` (تگ → workflow `build-windows` → `Chideman-2.1.0-setup.exe` و `latest.yml` روی هاست).

## انتشار v2.1.0 (انجام شد)
- تگ `v2.1.0` (کامیت `6268bb6`) → workflow `build-windows` سبز شد؛ `latest.yml` روی هاست نسخه‌ی 2.1.0 را نشان می‌دهد و `Chideman-2.1.0-setup.exe` (۱۲۵٬۶۵۷٬۷۲۰ بایت) با HTTP 200 در دسترس است. مشتری‌های نصب‌شده در اجرای بعدی پیام آپدیت می‌بینند.

## آخرین کار: نام روی نقشه‌ی ورق‌ها + چینش بهینه‌تر
- **CutList.jsx `labelLayoutOf`**: نام قطعه روی هر قطعه‌ای که با اندازه‌ی خوانا (قلم ≥۱۹mm) جا شود + ابعاد (+ کمان)؛ قطعه‌ی کوچک بدون متن و با تولتیپ `<title>` روی کل `<g>` (کد · نام · ابعاد · ماژول · چرخیده ۹۰°). پراب واقعی: از ۲۳ قطعه ۱۷ نوشته دارند و ۲۳ تولتیپ.
- **`lib/nesting.js`**: `nestMaterial(material, items, sheet, { preferSwap, sortBy, fit, auto })` + `orientationsFor`, `SORT_ORDERS` (`NEST_ORDERS`), `findShelf` (first/best)، `bestNest` (۲۴ راهبرد = ۴ ترتیب × first/best × عادی/swap/auto) با `betterNest` (ورق، ضایعات، برش)؛ `orient/trimOffset/stripOk/cutsOf/leftoversOf` دست‌نخورده (مدل گیلوتینی). `verifyNest(nest)` جدید: مرز ناحیه‌ی برش، فاصله‌ی kerf، رگه، شمار قطعه/برش/totals.
- تست‌ها: **۱۳۲** (۱۳۱ سبز، ۱ skip) — سه تست تازه: verifyNest (ساده + ورق طرح‌دار با رگه)، کران پایین (۱۰۰۰×۱۰۰۰ و کاشی‌کاری دقیق با چرخش خودکار؛ نمونه‌ای که قدیمی ۲ ورق می‌داد الان ۱)، مقایسه با شبیه‌ساز الگوریتم قبلی روی ۳۰ نمونه (هیچ‌وقت بدتر، ۱۳ مورد بهتر). ۲۴۰ قطعه ≈ ۷ms.

## کارهای قبلی (روی main)
- خروجی DXF برای CNC (`cutListExport.nestDxf`) + QR روی برچسب‌ها (`lib/qr.js`، نسخه‌های ۱–۱۰، سطح L) — با دیکودر Vision تأیید شد.
- رندر واقع‌گرا: `lib/woodTextures.js` (۱۰ پریست ۱۰۲۴ + عکس کاربر، `WOOD_SLOTS`/`WOOD_TILE_MM=600`)، `scene3d.js` `materialFor/woodUVBox`، `View3D.jsx` RoomEnvironment+PMREM/ACES/`PCFShadowMap`، `snapshot3d.js`، `WoodFields.jsx` در نوار سبک پروژه.
- سبک کلاسیک فاز ۱/۲ (`profiles.js`، `classicDoor.js`، `styleConfigFor`) + دکور درب با حاشیه (`project.classic`).
- پیش‌فاکتور/لیست برش/برچسب‌ها/سند تأیید طرح، پل اسکچ‌آپ، پشتیبان دسکتاپ (بکاپ هر ۵ دقیقه)، محیط کار حرفه‌ای.

## دسترسی‌ها و نکات
- لایسنس: پنل روی `https://chidmanvalidi.ir/licensing/admin.php`؛ لوکال: `ADMIN_PASSWORD=... npm run server` → `http://localhost:4100/admin`. تست با `CABINET_STORE_DIR` جداسازی می‌شود؛ `--selftest` برای بررسی بوت.
- دستورها: `npm run lint`، `npm test`، `npm run build`، اجرای دسکتاپ: `CABINET_DEV=1 ./node_modules/.bin/electron .`.

## باقی‌مانده / باز
1. اسلایدر «قبل/بعد» (مقایسه‌ی دو رندر) هنوز ساخته نشده؛ چرخش فعلاً فقط GIF است (MP4/WebM نه).
2. فایل‌های بی‌استفاده‌ی `images/` پاک‌سازی خودکار ندارند.
3. سبک کلاسیک: فاز ۳ (کاتالوگ تزئینی/دستگیره) و فاز ۴ (پریست سبک)؛ Undo/Redo + پنل هشدار ساخت؛ snap/ابعاد زنده در دوبعدی.
4. کارهای باز قدیمی: آپلود `site-upload.zip`، حذف `install.php`/`selftest.php` از `public_html/licensing`، تصمیم ردیف قاب یخچال، code signing ویندوز.
