# وضعیت کار: architect-cabinet-app

## هدف
نرم‌افزار طراحی/تولید کابینت (React + Vite + Three.js، دسکتاپ Electron با لایسنس). آخرین نسخه‌ی منتشرشده `v1.2.3`؛ کارهای این دور روی `main` کامیت و push شده ولی هنوز تگ/نسخه نخورده.

## آخرین کار: فروش و بازاریابی + عکس‌ها بیرون از store.json
- **عکس‌ها در فایل** (`electron/main.cjs`، `preload.cjs`، `src/lib/storage.js`): در دسکتاپ `woodImages[].data` و `packImages` دیگر داخل `cabinet-data.json` نیستند؛ در `images/` کنار داده نوشته می‌شوند (`w_<id>` و `p_<هش FNV>`؛ IPC همگام `image:read/write` + `image:remove`). `dehydrateImages` در `saveData` و `hydrateImages` در `loadData`/`parseBackup` و `saveBackup` → حافظه همان شکل قبلی (dataURL)؛ داده‌ی قدیمی خودکار مهاجرت می‌کند؛ خروجی/ورودی JSON کامل است، بکاپ خودکار به فایل‌های `images/` تکیه دارد؛ نسخه‌ی وب مثل قبل localStorage. تست: `dehydrate/hydrate` با پل ساختگی.
- **محیط‌های رندر** (`src/lib/renderEnvs.js` + `View3D.jsx`): `ENV_PRESETS` = روشن (استودیو) / شب (نور گرم) / گالری (تیره)؛ `engine.setEnvironment`/`applyLighting` پس‌زمینه+رنگ/شدت نورها+env+exposure را با `realistic` ترکیب می‌کند؛ انتخابگر «محیط رندر» در نوار سه‌بعدی.
- **نماهای ذخیره‌شده** (`project.view3dViews`، `savedViews`/`onSavedViewsChange` در View3D): «ذخیره‌ی این نما» (prompt نام) — `{ id, name, position, target, env }`؛ چیپ‌های نما در نوار با یک کلیک برمی‌گردانند، `×` حذف.
- **چرخش ۳۶۰° ویدیو** (`src/lib/spinVideo.js` + `exportSpin` در View3D): ضبط بلادرنگ با MediaRecorder از بوم سه‌بعدی؛ ۱۲ ثانیه/۳۰fps، MP4 (H.264) اول و WebM جایگزین (`pickSpinVideoMime`/`spinVideoExt`)، انتخاب خودکار کیفیت با زمان‌گیری رندر (`spinQualityFor`: 1080p/9Mbps، 720p/6Mbps، 540p/4Mbps)، `engine.suspend` برای توقف حلقه‌ی رندر اصلی، پنهان/آشکار دیوارها با `hiddenWallsOf`/`rebuild`. `lib/gif.js` و تست‌هایش حذف شد. پروب واقعی: MP4 1920×1080، 12.04s، 356 فریم (میانه 33ms، max 83ms)، 12.8MB. تست: انتخاب فرمت/کیفیت.
- **کاتالوگ پروژه‌ها** (`src/lib/projectSummary.js` + `components/Catalog.jsx`، بخش تازه `catalog` در گروه «تولید و چاپ»): خلاصه‌ی هر پروژه (قطعه‌ها/ورق‌ها/یراق/مبلغ `estimateRows`) + عکس iso واقع‌گرای همان پروژه (`renderLayoutViews`)، سند دو‌ستونی، فیلتر مشتری، کلید قیمت، «چاپ/PDF»، جمع تخمینی؛ کلیک روی کارت → همان پروژه در نمای سه‌بعدی (`onOpenProject`).
- تست‌ها: **۱۲۹** (۱۲۸ سبز، ۱ skip)؛ lint ۰/۰؛ build سبز؛ selftest الکترون OK؛ اسکرین‌شات‌های پراب: کاتالوگ، نمای سه‌بعدی (محیط شب/استودیو، چیپ نماها).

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
