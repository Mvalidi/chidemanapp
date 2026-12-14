# وضعیت کار: architect-cabinet-app

## آخرین کار: لوگوی رسمی «چیدمان» (انجام شد)
- لوگوی پیوست (`~/Desktop/logo.png`، ۸۱۳×۸۹۸ با گوشه‌های شفاف) با یک اسکریپت کوتاه Swift/AppKit به نسخه‌ی مربع شفاف و اندازه‌های ۳۲/۶۴/۱۸۰/۱۹۲/۵۱۲/۱۰۲۴ تبدیل شد (بدون افزودن وابستگی).
- در برنامه: نشان سایدبار حالا `<img src={logoUrl}>` با `import logoUrl from './assets/logo.png'` است (ایمپورت Vite تا با `base: './'` داخل Electron هم درست باشد)؛ `.brand-mark` در `index.css` بدون گردکردن و بدون کراپ است (`object-fit: contain`، `border-radius: 0`، `overflow: visible`) تا گوشه‌های گِرد خودِ لوگو و حاشیه‌ی شفافش دست‌نخورده بماند.
- آیکون‌ها: `public/favicon-32.png`، `public/favicon.png` (۶۴)، `public/apple-touch-icon.png` (۱۸۰)، `public/icon-192.png`؛ `index.html` به همین‌ها لینک می‌دهد (`/favicon.svg` و خودِ فایل حذف شدند).
- بسته‌بندی: `build/icon.png` با نسخه‌ی ۱۰۲۴² شفاف جایگزین شد (electron-builder خودش ICO/ICNS می‌سازد) و `build/icon.svg` قدیمی حذف شد؛ README هم به‌روز شد.
- سایت معرفی (`../chidemanapp-site`) هم همان لوگو را گرفت: `assets/img/logo.png` در هدر (جای SVG دستی)، `favicon.png`/`apple-touch-icon.png` در ریشه، لینک آیکون در `index.html` و `404.html`، و `site-upload.zip` از نو ساخته شد.
- بررسی: `npm run build` سبز و `dist/index.html` مسیرهای نسبی و `dist/assets/logo-*.png` را دارد؛ favicon‌ها در `dist` کپی شدند. بازبینی مرورگری انجام نشد.

## انتشار 1.2.1 (انجام شد — 2026-12-14)
- نسخه در `package.json`/`package-lock.json` به **1.2.1** رفت؛ کامیت `انتشار نسخه 1.2.1` روی `main` و تگ `v1.2.1` push شد → ورک‌فلوی `build-windows` (jobهای build و deploy) **موفق**.
- روی هاست: `https://chidmanvalidi.ir/chidmanvalidi.ir/ChidemanHv/latest.yml` نسخه‌ی `1.2.1` و `Chideman-1.2.1-setup.exe` (۱۲۵٬۱۱۹٬۸۹۷ بایت، sha512 موجود، HTTP 200) قابل دانلود است. آیکون/لوگوی تازه داخل همین بیلد است.
- مرحله‌ی اختیاری «بررسی فایل آپدیت روی سرور» در ورک‌فلو skip شد چون متغیر `UPDATE_PUBLIC_URL` تعریف نشده؛ بررسی دستی با `curl` انجام شد.

## هدف
نرم‌افزار طراحی و تولید کابینت (React + Vite + Three.js، دسکتاپ Electron با لایسنس). نسخه‌ی وب تحویل نمی‌شود؛ خروجی نصبی ویندوز از تگ `v*` ساخته می‌شود.

## آخرین کار: دستگیره‌ی مخفی L (انجام شد)
- تنظیم پروژه: `data.handleProfile` با پیش‌فرض `DEFAULT_HANDLE_PROFILE` = `{baseHeight:50, projection:20, baseDoorReduction:30, wallDoorReduction:20, thickness:16}`؛ سازنده‌ی امن `handleProfileOf` در `storage.js` (صفر برای برش درب مجاز است)؛ در `createDefaultData`/`normalizeData` اضافه شد. UI: انتهای `TieSettings.jsx` (بخش «دستگیره‌ی مخفی») با props جدید `handleProfile`/`onHandleProfileChange` از `Inventory.jsx` و `App.jsx`.
- انتخاب نوع دستگیره **برای هر کابینت** در `CabinetFloors.jsx` (`placement.handleType = 'standard' | 'hidden-l'`، پیش‌فرض standard)؛ در `Layout.handleSave` مقدار قبلی حفظ می‌شود. علاوه بر آن گزینه‌ی پروژه‌ای **`layout.handleAll`** در «چیدمان» (پیش‌فرض `false` در `createDefaultLayout`): با روشن‌شدن، `setHandleAll` نوع دستگیره‌ی همه‌ی کابینت‌های زمینی/هوایی را یک‌جا می‌گذارد و ماژول تازه (`handleSave`/`placeFromLibrary`/`stackModule`) و ماژول الگو (`usePreset`) هم همان را می‌گیرند؛ هر کابینت را می‌شود از فرم خودش استثنا کرد. `syncLayout`/`applyTemplate` کلید `handleAll` را حفظ می‌کنند.
- `cabinet.js`: `handleTypeOf`، `handleFit` (می‌دهد `baseRecess`/`wallRecess`/`topCut`/`bottomExtend`)؛ `cabinetPieces(p, t, gaps, profile)` لبه‌ی نمای بالاترین طبقه‌ی کابینت زمینی را به `H − baseDoorReduction` می‌آورد و لبه‌ی پایین نمای پایین‌ترین طبقه‌ی کابینت هوایی را به اندازه‌ی `wallDoorReduction` **پایین‌تر از کف بدنه** (`frontBottom` منفی) می‌برد تا لبه‌ی گرفتن از زیر ساخته شود؛ جعبه‌ی کشو و قفسه‌ها با مرزهای واقعی طبقه می‌مانند (فقط نما بلندتر می‌شود). `cabinetPartRows` هم پارامتر ششم `profile` گرفت.
- `parts.js`: با حالت مخفی زمینی، `topDepth = depth − projection − thickness` برای سقف و دو ردیف «دستگیره مخفی L (نوار عمودی) ۵۰» و «(برگشت افقی) ۲۰» با ورق بدنه و `edges:0`، طول `width − 2t`. `generateParts` پارامتر نهم `handleProfile` گرفت (همه‌ی فراخوانی‌ها در `App.jsx`).
- `scene3d.js`: `handleProfile` از `buildScene` → `addPlacement` (opts) → `addCarcass` → `addPlainCarcass` منتقل می‌شود؛ `setback = projection + thickness` برای قید جلو و `addHiddenHandle` یک **منشور یک‌تکه** با مقطع L می‌سازد (نوار `w:[D−P−t, D−P]`، برگشت `w:[D−P, D]`، ارتفاع `H−50..H`) با `offset: DEPTH_TIE`. صحت هندسه در بک‌س جهانی: L = x[18..582] y[770..820] z[524..560]، درب تا y=789، قید جلو z[508..524] — بدون تداخل.
- نقشه‌ی انفجاری پروفیل را یک قطعه می‌بیند (`ExplodedView` → `buildExplodedUnit` با `handleProfile`)؛ `snapshot3d.js`/`DesignPack.jsx`/`View3D.jsx`/`LayoutPreview.jsx`/`Layout.jsx` هم همین تنظیم را می‌گیرند. `hardwareMarkers`/`hardwareRows` پارامتر `profile` گرفتند تا لولا روی درب کوتاه‌شده بنشیند.
- یراق: با `handleType === 'hidden-l'` هیچ نقطه‌ی `handle` برای درب/کشو/درب بالابر آن کابینت ساخته نمی‌شود (`hiddenHandle` در `hardware.js`)، پس ردیف «دستگیره» از لیست یراق/قطعات و نقاط روی نقشه و نمای سه‌بعدی حذف می‌شود؛ لولا/ریل/پایه/جک دست‌نخورده می‌مانند. روی بکاپ واقعی: ۳۰ دستگیره → ۰ و ۲۴ ردیف L برای ۱۲ کابینت زمینی.
- صفحه‌ی کابینتی در سه‌بعدی با `addCountertopPiece` رسم می‌شود (جای `addSheetWithHoles` که حذف شد): چندضلعی افقی (طول، عمق) در جهت ارتفاع اکسترود می‌شود، حفره‌های سینک/گاز `THREE.Path` داخلش می‌نشینند و **دوربرش ستون** به شکل کندگی روی لبه‌ی عقب (عمق ستون) کنده می‌شود؛ بازه‌های روی‌هم ادغام و نقطه‌های تکراری حذف می‌شوند و جهت چندضلعی با `ShapeUtils.isClockWise` یکسان می‌شود (نرمال رو به بالا). در «نمای خام» (`onlyCountertop`) تکه‌ها از `countertopRuns` می‌آیند تا **دیوارهای جلوآمده** ورق را واقعاً به چند تکه بشکنند؛ در نمای معمول `countertopVisualRuns` پیوستگی بصری را نگه می‌دارد. تست مساحت وجه بالایی: ۱۲۰۰×۶۰۰−۲۰۰×۲۵۰ و دو تکه‌ی ۹۰۰×۶۰۰.
- تست‌های تازه در `tests/lib.test.js`: کوتاه‌شدن ۳۰mm درب زمینی و اثر تغییر تنظیمات، وجود دو ردیف L و نبود آن در کابینت استاندارد/هوایی، پایین‌آمدن ۲۰mm لبه‌ی پایین درب هوایی از کف بدنه (بالای درب ثابت)، حذف دستگیره از یراق در حالت مخفی (لولا/ریل ثابت) و باقی‌ماندن `handleAll` بعد از `syncLayout`، برش ستون/دیوار جلوآمده در نمای خام صفحه (مساحت وجه بالایی)، و نرمال‌سازی `handleProfileOf`. **۸۶ تست + lint + build سبز**. بازبینی مرورگری انجام نشده (سرور dev اجرا نشد)؛ داده‌ی واقعی `~/Desktop/cabinet-backup8.json` با `normalizeData(payload.data||payload)` چک شد (۲۰۵ قطعه در حالت همه‌مخفی، ۱۲ کابینت زمینی، بدون خطا). هندسه در بک‌س: درب هوایی y=1481..2219 برای بدنه‌ی 1500..2220 (۲۰mm پایین‌تر از کف) و درب زمینی y=101..689 برای بدنه‌ی 100..820.

## نکته‌های کلیدی که نباید بشکند
- پنل‌های شیاردار (بغل/کف) باید **یک‌تکه** بمانند: `addPrism` با مقطع اکسترودشده، نه چند مکعب (شکستن، نقشه‌ی انفجاری را به‌هم می‌زند).
- `snapEdgeToBounds` محورمحور است (`'right'` = رو به افزایش، `'left'` = رو به کاهش)؛ باند عمودی ۱۲px و رها شدن ۷px (`HEIGHT_RELEASE_PX`/`VERTICAL_SNAP_PX`؛ زرد: `YELLOW_RELEASE_PX = 40`).
- `buildParts` وجود ندارد؛ تست با `npm test` (`node --test tests/*.test.js`) و برای قطعات `generateParts`.
- ترتیب پارامترها مهم است: `generateParts(layout, t, countertop, plinthSheet, crownSheet, gaps, ties, backGroove, handleProfile)` و `cabinetPieces(p, t, gaps, profile)`.
- `floorBands` عمداً بدون پروفیل است (ارتفاع فضای داخلی)؛ برش نما فقط داخل `cabinetPieces` انجام می‌شود.
- کابینت زمینی سقف ورقی ندارد (`hasTopPanel` false)؛ «سقف عقب‌تر» فقط برای ماژول‌هایی که سقف دارند اثر دارد و برای زمینی، قید جلو عقب می‌رود.

## انجام‌شده‌ی کلی (خلاصه)
- مشتریان/پروژه‌ها، انبار، قوانین برش، درز/قید/نوار، CNC، یراق، تخمین، لایسنس؛ ذخیره در `localStorage` و در دسکتاپ `cabinet-data.json`.
- چیدمان دوبعدی با کشیدن/تغییر عرض و ارتفاع با موس (مغناطیس تراز، دستگیره‌های تغییر اندازه)، اتاق چندضلعی با دیوار مستقل/مورب/ستون، زوم و پان، محدوده‌ی زرد دیوار مجاور.
- نمای سه‌بعدی، نقشه‌ی انفجاری، نمای خام صفحه‌ی کابینتی، سند تأیید طرح با عکس‌های خودکار، لیست برش/برچسب/CSV، چک‌لیست، نشستن سینک/گاز در صفحه با حاشیه‌ی ۲۰mm.
- شیار ورق پشت (بغل چپ/راست/کف، عمق ۸، ۲۰mm از لبه‌ی عقب) با قید پشتی تکیه‌دار به پشت ورق.
- قید: هر کابینت زمینی ۳ عدد (جلو بالا + دو پشتی) در یک ردیف با `quantity=3`.

## محیط و دستورها
- `npm run lint` (۰ خطا/۰ هشدار)، `npm test`، `npm run build`.
- selftest دسکتاپ: `env -u ELECTRON_RUN_AS_NODE CABINET_DEV=1 ./node_modules/.bin/electron . --selftest` (این ترمینال `ELECTRON_RUN_AS_NODE=1` دارد).
- انتشار: `git tag v1.2.0` → `.github/workflows/build-windows.yml` → `https://chidmanvalidi.ir/chidmanvalidi.ir/ChidemanHv/`؛ `gh` نصب نیست، بررسی با API گیت‌هاب و `curl`.
- `@media print` و واکنش‌گرا فقط انتهای `index.css`؛ قاعده‌ی باز، بلوک بعدی را می‌بلعد.

## باقی‌مانده / پیشنهادی
1. بازبینی مرورگری همین قابلیت (انتخاب «مخفی» در فرم کابینت، دیدن شیار و دو ردیف L).
2. جزیره‌ی آزاد با چرخش مستقل و دیوار منحنی انجام نشده؛ کنج کور برای زاویه‌ی غیر ۹۰ درجه فقط هشدار می‌دهد.
3. ساخت exe ویندوز نیاز به CI/ویندوز دارد؛ آیکون و code signing باقی است.
