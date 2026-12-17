# وضعیت کار: architect-cabinet-app

## هدف
نرم‌افزار طراحی و تولید کابینت (React + Vite + Three.js، دسکتاپ Electron با لایسنس). خروجی نصبی ویندوز از تگ `v*` ساخته می‌شود؛ آخرین انتشار `v1.2.2` (منتشر شده — روی هاست است).

## انتشار v1.2.2 (منتشر شد — ۱۸ دسامبر ۲۰۲۶)
- لوگوی تازه (PNG ۱۲۵۴ ارسالی کاربر) جایگزین همه‌ی فایل‌های لوگو شد: `build/icon.png` (۱۰۲۴)، `src/assets/logo.png` (۵۱۲)، `public/icon-192.png` (۱۹۲)، `public/apple-touch-icon.png` (۱۸۰)، `public/favicon.png` (۶۴)، `public/favicon-32.png` (۳۲).
- کامیت `4534e63` + تگ `v1.2.2`؛ ایویشن اول: بیلد سبز شد ولی مرحله‌ی deploy وسط آپلود exe با `--max-time 600` قطع شد (curl exit 28؛ فایل کامل رفته بود ولی latest.yml قدیمی ماند). **رفع**: در `.github/workflows/build-windows.yml` سقف آپلود `--max-time 1800` + `--speed-time 120 --speed-limit 1024` + دو بار تلاش (کامیت `ab977bb`). تگ حذف/دوباره پوش شد؛ ایویشن دوم موفق: **`latest.yml` روی هاست `version: 1.2.2` و `Chideman-1.2.2-setup.exe` با ۱۲۵٬۶۲۷٬۶۱۰ بایت** (`https://chidmanvalidi.ir/chidmanvalidi.ir/ChidemanHv/`).
- این نسخه شامل همه‌ی کارهای کامیت‌نشده‌ی این دوره است: کنترل سریع (review/ReviewCard)، بدنه اضافه (`extra-panel`)، ماژول‌های باکس فر روی کابینت زمینی، نوار جلوی بغل باکس ظرفشویی/لباسشویی، قاب یخچال (`fridgeFrame.js`).
- **سایت `chidemanapp.ir`** (پوشه‌ی جدا `../chidemanapp-site`، خلاصه‌ی خودش را دارد): محتوا برای ۱٫۲٫۲ به‌روز شد (بخش «تازه‌ها»، ۱۸ ویژگی، ۱۵ پرسش، لوگوی تازه، JSON-LD `softwareVersion: 1.2.2`) و `site-upload.zip` ساخته شد؛ **آپلود روی هاست هنوز انجام نشده** (سایت زنده نسخه‌ی قدیمی است — دسترسی FTP/SSH نداریم؛ کاربر باید zip را در cPanel Extract کند).

## آخرین کار: کنترل سریع برای بازبینی آنالیست (انجام شد — در v1.2.2 کامیت شد)
- `lib/review.js` (تازه): `REVIEW_FLAGS`، `partStates(parts, freshParts)` (`generated`/`edited`+فیلدهای تغییرکرده/`manual`، تطبیق مثل `mergeParts`)، `revertPart`، `reviewParts(parts, {freshParts, layout, sheetMap, nest})` → `{flags (count/partIds/names), partFlags, states, totals (rows/pieces/area/band), oversized}`، `flaggedRows`؛ پرچم‌ها: oversized، module-missing-parts، orphan-part، no-grain (ورق طرح‌دار و رگه آزاد؛ back مستثنا)، edited، manual، duplicate (هم‌ماژول+هم‌قطعه+هم‌مشخصات)، no-edge (فقط facade/top).
- `components/ReviewCard.jsx` (تازه): کارت مشترک «کنترل سریع» با اعداد خلاصه و پرچم‌های قابل کلیک (`no-print`).
- `Parts.jsx`: پروپ‌های تازه `freshParts/layout/sheetMap`؛ کارت کنترل؛ ابزار جدول (جست‌وجو، فیلتر جنس، مرتب‌سازی، گروه‌بندی با جمع هر گروه)؛ نشان «ویرایش دستی» + «بازگشت به چیدمان»، «افزوده‌ی دستی»، چیپ پرچم‌ها؛ ستون «عملیات برش» جدا از نام قطعه؛ جدول `parts-table`.
- `CutList.jsx`: پروپ‌های `layout/freshParts`؛ کارت کنترل + جدول موارد (فیلترشده با علت)؛ هایلایت دوطرفه `pick/activeCodes` ↔ `SheetSvg` (`activeCodes`/`onPickPiece`) و ردیف‌های تجمیعی/جزئیات؛ برگ کنترل چاپی `.print-only.print-check`؛ دکمه‌ی «خروجی CSV برگ کنترل» (`controlSummaryCsvRows` تازه در `cutListExport.js`).
- `DesignPack.jsx`: جدول متریال به تفکیک نوع ورق + بخش «۵. ریز قطعات (خلاصه‌ی ابعاد)» با `aggregateParts`؛ یراق‌آلات «۶».
- `App.jsx`: پاس‌دادن `layout`/`sheetMap`/`freshParts` به Parts و `layout`/`freshParts` به CutList. CSS تازه انتهای `index.css` (بخش «کنترل سریع و ابزارهای جدول قطعات/لیست برش»).
- بررسی: **۹۷ تست (۹۶ سبز؛ فقط خطای قدیمی `~/Desktop/cabinet-backup.json`)** + تست تازه «کنترل سریع…» + lint ۰ خطا + build سبز + رندر SSR سه بخش Parts/CutList/DesignPack بدون خطا. بازبینی مرورگری انجام نشد. README به‌روز شد.

## کار قبلی (در v1.2.2 کامیت شد): ماژول «بدنه اضافه» (`extra-panel`)
- ماژول تازه در `modules.js` (گروه کابینت و بدنه، ۱۶×۷۲۰×۵۶۰، آیکون `extraPanel` در `Icon.jsx`): یک ورق ایستاده **۱۶mm هم‌جهت بغل راست/چپ یونیت**؛ عرض ثابت ۱۶ (`EXTRA_PANEL_IDS`/`EXTRA_PANEL_THICKNESS`/`isExtraPanel`/`syncExtraPanels` در `syncLayout`)، عمق و ارتفاع قابل تغییر. در `BUILT_MODULE_IDS`.
- `boxPanels` برایش `{sides:false, top:false, bottom:false}`؛ `hasTopPanel`/`hasBottomPanel`/`hasBackSheet` false. `scene3d.addExtraPanel` (از `addBodyOnly`): یک باکس ۱۶×H×D هم‌رنگ بدنه با نام خود ماژول → در نقشه‌ی انفجاری یک قطعه.
- `parts.js`: ردیف واحد «بدنه اضافه» (طول = ارتفاع، عرض = عمق، جنس body، بدون بغل/کف/سقف/درب/قید، بدون برش ستون). `Layout.jsx`: فیلد عرض قفل روی ۱۶ + راهنما؛ `LayoutPreview`: دسته‌ی تغییر عرض ندارد؛ `PlanViews` خودکار توپُر.
- `estimate.js` (متراژ بدنه‌ها)، `hardware.js` (شمارش اتصالات/اسبی) و `checklist.js` (عمق پایه) این ماژول را استثنا می‌کنند. تست تازه: عرض→۱۶ بعد از sync، یک ردیف قطعه، مش ۱۶×۷۲۰×۵۶۰، انفجاری یک قطعه، چک‌لیست بدون هشدار. بررسی: **۹۶ تست (۹۵ سبز؛ فقط خطای قدیمی `~/Desktop/cabinet-backup.json`)** + lint ۰ خطا + build سبز. بازبینی مرورگری انجام نشد. README به‌روز شد.

## کار قبلی (در v1.2.2 کامیت شد): ماژول‌های باکس فر روی کابینت زمینی
- دو ماژول تازه در `modules.js`: `oven-microwave-box` («ماژول باکس فر و مایکروفر»، دو طبقه، ۶۵۰×۱۱۲۰×۴۶۰) و `oven-tower-box` («ماژول باکس فر»، یک طبقه، ۶۵۰×۷۳۰×۴۶۰)، آیکون‌های `ovenMicrowaveBox`/`ovenTowerBox` در `Icon.jsx`؛ `inserts: ['oven']` و برای دوطبقه `insertsTop: ['microwave']` + `boxInsertTopOptions`/`boxInsertTopDef`.
- `layout.js`: `TOWER_BOX_IDS`، `TOWER_DEPTH_CUTOFF = 100`، `TOWER_SPLIT_DEFAULT = 710`، `isTowerBox`؛ `hasTopPanel`/`hasBackSheet` برای این‌ها false؛ `towerBase`/`towerFit`/`syncTowerBoxes` (داخل `syncLayout`): عمق = عمق کابینت زمینی زیرش − ۱۰۰ و `setback` = ۱۰۰ (جلو هم‌تراز جلوی کابینت)؛ بدون کابینت زیرش عمق دستی می‌ماند. `towerCountertopSpans` + `subtractUSpans` صفحه‌ی کابینتی را در محدوده‌ی ماژول از ران می‌بُرند (هم در `countertopRuns` هم `countertopVisualRuns`). `towerCompartments`/`boxInsertShapes` (فر پایین، ماکروویو بالا؛ یک‌طبقه: یک فضا).
- `scene3d.js`: `addTowerBox` (از `addBodyOnly` با `ties`): کف تمام‌عرض (`u 0..W`، `v 0..t`) و دو بغل **روی کف** (`v t..H`؛ قطعه = ارتفاع − t)، دو قید بالا و در دوطبقه دو قید میانی؛ بدون سقف/پشت؛ لوازم داخل با `boxInsertShapes` (چندتکه).
- قیدهای این ماژول‌ها **خوابیده‌اند**: عرض نوار (۸۰) در امتداد عمق و ضخامت (۱۶) در امتداد ارتفاع؛ قید جلو `w = D−80..D` و عقب `w = 0..80`؛ قید بالا باند `H−t−16..H−t` و قید میانی `split−16..split`. `towerCompartments` فضای طبقه‌ها را با `tieThickness` (۱۶) کم می‌کند نه `tieWidth`.
- `parts.js`: بغل چپ/راست (طول = ارتفاع − ضخامت کف، عمق) و کف تمام‌عرض ۶۵۰×۴۶۰ (`depthPanelRows` پارامترهای `v0`/`len` گرفت)؛ برای دوطبقه «قید میانی (کف طبقه‌ی بالا)» ۲ عدد + «قید بالا (جلو و عقب)» ۲ عدد و برای یک‌طبقه «قید بالا (جلو و عقب)» ۲ عدد (عرض ۸۰، ضخامت ۱۶). `grooveOn` به `hasBackSheet` مشروط است.
- `checklist.js`: سنجش جدا‌ی ارتفاع هر طبقه (تیز `ties` اختیاری)؛ `Checklist.jsx`/`Layout.jsx`/`App.jsx`: پلامب `ties` به بخش چیدمان و `LayoutPreview`.
- `Layout.jsx`: فیلدهای «لوازم طبقه‌ی بالا» و «ارتفاع تراز قید میانی» (فقط ماژول دوطبقه)، `changeInsert` برای باکس‌های باکس فر ابعاد را عوض نمی‌کند، دکمه‌ی «روی این ماژول» ماژول باکس فر را هم‌عرض کابینت زمینی زیرش می‌سازد. `LayoutPreview`/`PlanViews`/`ModuleTable` برای چند شکل لوازم و برچسب `insertTop` به‌روز شد.
- بررسی: **۹۵ تست (۹۴ سبز، تنها خطای قدیمی نبودن `~/Desktop/cabinet-backup.json`)** + lint ۰ خطا + build سبز. تست‌های تازه: همگام‌سازی عمق/عقب‌نشینی (۵۶۰→۴۶۰/۱۰۰ و ۶۰۰→۵۰۰/۱۰۰)، `boxPanels`، طبقه‌ها و شکل لوازم، ردیف‌های ریز قطعات، برش صفحه‌ی کابینتی (ران ۰..۱۲۵۰ → فقط ۶۵۰..۶۰۰) و ۵ مش سه‌بعدی (بغل ۱۸×۷۱۲×۴۶۰، کف ۶۵۰×۱۸×۴۶۰، قید خوابیده ۶۱۴×۱۶×۸۰) + نقشه‌ی انفجاری. بازبینی مرورگری انجام نشد. README به‌روز شد.

## کار قبلی (در v1.2.2 کامیت شد): نوار جلوی بغل باکس ظرفشویی/لباسشویی بین دو ماژول
- `SIDELESS_BOX_SIDE_STRIP = 80`، `SIDELESS_BOX_SIDE_THICKNESS = 16`؛ `boxPanels` برای `SIDELESS_BOX_IDS` وقتی `boxFlanked` باشد `{sides:true, top:false, bottom:false, sideDepth:80, sideThickness:16}` می‌دهد؛ `addBodyOnly` پنل‌ها را از `boxPanels` می‌سازد (قبلاً بغل کامل ثابت می‌کشید)؛ ردیف‌های «بغل سمت چپ/راست» با عرض ۸۰؛ `boxCavity`/`checklist` از `sideThickness` (فضای داخلی ۶۰۰→۵۶۸).

## کار قبلی (در v1.2.2 کامیت شد): ماژول «باکس یخچال با قاب» (`fridge-box-frame`)
- ماژول در `modules.js`؛ بدنه عیناً «باکس یخچال» (بغل چپ/راست + سقف، بدون کف/پشت/طبقه). قاب در `lib/fridgeFrame.js` (`DEFAULT_FRAME_PROFILE = {width:50, overlap:34, protrusion:16, thickness:16}`، `frameProfileOf` مهاجرت داده‌ی نوار ۱۵۰). ۹ مش با `pieceKey: frame-<side>` → انفجاری ۳ قطعه‌ی قاب (رویه + برگشت + مهار داخلی)؛ ۳ ردیف قاب + ۳ ردیف مهار در لیست برش؛ UI در `TieSettings.jsx`.
- **باز**: سه «برگشت بیرونی» (۱۸۱۶×۶۵۰ چپ/راست و ۶۳۲×۱۰۰ بالا، MDF 16) در سه‌بعدی هست ولی ردیف لیست برش/ریز قطعات ندارد (۲٫۴۲ متر مربع کم می‌شود)؛ افزودن ردیف‌ها منتظر تأیید کاربر است.

## نکته‌های کلیدی که نباید بشکند
- پنل‌های شیاردار (بغل/کف) باید **یک‌تکه** بمانند: `addPrism` با مقطع اکسترودشده، نه چند مکعب.
- `snapEdgeToBounds` محورمحور است (`'right'` = رو به افزایش، `'left'` = رو به کاهش)؛ باند عمودی ۱۲px و رها شدن ۷px (`HEIGHT_RELEASE_PX`/`VERTICAL_SNAP_PX`؛ زرد: `YELLOW_RELEASE_PX = 40`).
- `buildParts` وجود ندارد؛ تست با `npm test` (`node --test tests/*.test.js`) و برای قطعات `generateParts`.
- ترتیب پارامترها مهم است: `generateParts(layout, t, countertop, plinthSheet, crownSheet, gaps, ties, backGroove, handleProfile, frameProfile)` و `cabinetPieces(p, t, gaps, profile)`.
- باکس‌های `SIDELESS_BOX_IDS` و `TOWER_BOX_IDS` در `addBodyOnly` رسم می‌شوند (نه `addPlainCarcass`)؛ `addCarcass` حالا `panels` و `ties` را به `addBodyOnly` هم می‌دهد.
- عمق/عقب‌نشینی ماژول‌های باکس فر در داده‌ی placement توسط `syncLayout` نوشته می‌شود؛ هر مسیری که چیدمان را عوض می‌کند باید از `syncLayout` (در `App.applyLayout`) بگذرد.
- `@media print` و واکنش‌گرا فقط انتهای `index.css`؛ قاعده‌ی باز، بلوک بعدی را می‌بلعد.

## محیط و دستورها
- `npm run lint` (۰ خطا/۰ هشدار)، `npm test`، `npm run build`.
- selftest دسکتاپ: `env -u ELECTRON_RUN_AS_NODE CABINET_DEV=1 ./node_modules/.bin/electron . --selftest` (این ترمینال `ELECTRON_RUN_AS_NODE=1` دارد).
- انتشار: تگ `v1.2.2` → `.github/workflows/build-windows.yml` (آپلود با `--max-time 1800` و دو بار تلاش) → `https://chidmanvalidi.ir/chidmanvalidi.ir/ChidemanHv/` (latest.yml + exe)؛ `gh` نصب نیست، بررسی با API گیت‌هاب و `curl`.

## باقی‌مانده / پیشنهادی
1. **آپلود سایت `chidemanapp.ir`** با `../chidemanapp-site/site-upload.zip` (cPanel File Manager؛ سایت زنده هنوز قدیمی است).
2. بازبینی مرورگری پنج قابلیت این دوره (با‌کس فر، نوار بغل باکس، بدنه اضافه، قاب یخچال، کنترل سریع) و selftest دسکتاپ.
3. تأیید کاربر برای افزودن ردیف برگشت بیرونی قاب یخچال به `parts.js` (و تأیید عرض ۶۵۰ برگشت‌های کنار).
4. جزیره‌ی آزاد با چرخش مستقل و دیوار منحنی انجام نشده؛ کنج کور برای زاویه‌ی غیر ۹۰ درجه فقط هشدار می‌دهد.
5. code signing ویندوز باقی است (ساخت exe در CI انجام می‌شود).
