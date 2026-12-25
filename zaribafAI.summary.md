# وضعیت کار: architect-cabinet-app

## هدف
نرم‌افزار طراحی/تولید کابینت (React + Vite + Three.js، دسکتاپ Electron با لایسنس). نسخه‌ی `v1.2.3` منتشر شد (تگ `v1.2.3`، اکشن `build-windows` سبز: exe ساخته و روی هاست آپلود شد؛ `latest.yml` سایت نسخه 1.2.3 را نشان می‌دهد).

## کارهای انجام‌شده (منتشرشده در `v1.2.3` — کامیت `875c7d2`)
1. **کافی بار** (`coffee-bar`، نیچ میانی، `createCoffeeFloors`/`coffeeInsertShapes`/`coffeeNicheSpace`).
2. **ارتفاع دستی طبقات/کشو/قفسه‌ها**: `fillCustomHeights`/`shelfSpaceHeights` در `cabinet.js` + UI `CabinetFloors.jsx`.
3. **پل اسکچ‌آپ**: `sketchup/chideman_sketchup.rb` + `src/lib/sketchupBridge.js` + `addCustomGeometry` در `scene3d.js` + خروجی/ورودی در `View3D.jsx`/`LayoutPreview.jsx`/`PlanViews.jsx`/`exportDae.js`. هندسه در مختصات محلی یونیت (u/v/w به mm).
4. **اصلاحات پس از تست کاربر**:
   - هر ورق دو مثلث بود → `mergeTrianglesToFaces` + روبی `fill_mesh`/`faces`.
   - «همه‌ی یونیت‌ها تغییرکرده» → امضای پچ‌کانونیک در `unitSignature` (رنگ+صفحه+رأس، مستقل از مثلث‌بندی)، `uniquePieceNames` («... ۱»، «... ۲»)، کلید قطعه در روبی `entityID`.
   - شیار روی دیوار قرینه: ضرب `space.sw` در `writeBox` + `repairLegacyCustomGrooves` برای هندسه‌ی قدیمی هنگام `openProject`/بعد از `applySketchupEdits`.
   - درب‌های هندسه‌ی دستی: `isDoor` از نام قطعه (`FACADE_PIECE_RE`) و کپی `isDoor` در `addUBox`/`addPrism`.
   - **ماژول‌های دارای هندسه‌ی دستی در نقشه‌ی دوبعدی قابل انتخاب/جابه‌جایی نبودند** (فرزندان `pointerEvents="none"` بودند): مستطیل نامرئی `pointerEvents="all"` زیر هر ماژول در `LayoutPreview.jsx`.
   - **قطعه‌ی تازه‌ی اضافه‌شده در اسکچ‌آپ در لیست برش نبود**: در `generateParts` (`parts.js`) قطعه‌های `customGeometry` که با ردیف‌های پارامتریک همان یونیت جور نشوند (نام/alias، بعد ابعاد جعبه‌ی محیطی) ردیف برش تازه با `sourceId` می‌گیرند (جنس از نام: درب/جلوی کشو/نما/کنج کور → نما، پشت... → پشت، وگرنه بدنه). قطعه‌های لوازم خانگی (« · »)، «پنل کنج کور» و یونیت‌های بدون ردیف پارامتریک کنار گذاشته می‌شوند.

5. **سبک کلاسیک — فاز ۱ و ۲ + انتخاب سبک مدرن/کلاسیک روی هر پروژه**: `src/lib/profiles.js` (فاز ۱: ۶ مقطع نرمال + `profileOutline`/`profileShapeOf`/`styleOf`/`styleConfigFor`/`PROJECT_STYLES`؛ `styleOf` دو حالت `modern`/`classic` برمی‌گرداند و `simple` قدیمی = مدرن؛ `styleConfigFor` → `{ crownProfile, plinthProfile, doorDecor }`)، `src/lib/classicDoor.js` (فاز ۲ — **دکور درب در ۵ حالت**: بدون دکور / قاب داخلی CNC / قاب خارجی روکار (ساده یا فارسی‌بر ۴۵°) / عمق داخلی CNC بدون قاب / عمق خارجی پنل برجسته؛ `doorDecorOf`/`doorDecorParts`/`doorDecorRows`/`doorDecorText`؛ جزئیات کامل در README). **تنظیمات دکور درب روی خود پروژه است (`project.classic`، نرمال‌شده با `classicStyleOf`/`DEFAULT_CLASSIC_STYLE` در `storage.js`)** و از انبار حذف شد (`ClassicStyleSettings.jsx` و `data.classicStyle` رفتند؛ `normalizeData` داده‌ی قدیمی گلوبال را یک‌بار به پروژه‌ها منتقل می‌کند)؛ انتخاب/ویرایش آن در فرم ساخت پروژه (مشتریان) و نوار «سبک پروژه» با `DoorDecorFields.jsx` و `setProjectStyle(style, patch)` است. `plinthProfileRuns` در `layout.js`، ردیف متری `profile` در `parts.js` (`profileMeters`) و `doorCncMeters` (متر مسیر فرز درب‌ها)، ردیف‌های متری پیش‌فاکتور در `estimate.js` (پروفیل تاج/پاخور + «کار CNC قاب داخلی/عمق داخلی درب‌ها» با `cnc.cncPerMeter`)، اکسترود مقطع در `scene3d.js` (`addProfileRun`) و دکور درب در سه‌بعدی (`addDecorDoorFace` + `addRingBox`: قاب داخلی/عمق داخلی حلقه‌ی یک‌تکه‌ی بدون درز، قاب روکار عیناً مثل عمق خارجی (درب تخت + یک قطعه‌ی برجسته‌ی قاب‌شکل یک‌تکه با فاصله از لبه‌های درب: marginX/marginY + پهنای قاب doorFrame + ضخامت panelThickness؛ اتصال ساده/فارسی‌بر فقط در لیست برش))، `cabinetPartRows` با `doorDecor`، `data.crownProfile`/`data.plinthProfile` برای پیش‌فرض پروفیل انبار، پاس‌دادن `crownProfile`/`plinthProfile`/`doorDecor` در `App` (با `useMemo`)/`View3D`/`snapshot3d`/`DesignPack`/`ExplodedView`/`explode3d`/`Invoice`/`Parts`/`CutList`. **سبک روی خود پروژه است**: فیلد «سبک پروژه» در فرم ساخت پروژه و ستون «سبک» در مشتریان، نوار «سبک پروژه» در `renderProjectSection` با `setProjectStyle`. **باگ قدیمی رفع شد**: `cabinetPartRows` ابعاد ردیف‌های نما را از بازه‌ی عمق (۱۸mm) می‌گرفت؛ حالا `pc.len`/`pc.wid` = «عرض × ارتفاع» درب است (مثل داده‌ی ذخیره‌شده ۷۹۸×۷۱۸).

## بررسی‌ها
- lint ۰/۰؛ تست **۱۲۴ (۱۲۳ سبز، ۱ skip)**؛ build سبز؛ `ruby -c` سالم؛ selftest الکترون سالم.
- تست‌های تازه: یونیت‌های دارای هندسه‌ی دستی (همه‌ی تمپلیت‌ها) ردیف اضافه‌ی ناخواسته نمی‌سازند؛ قطعه‌ی تازه «تکه چوب» (بدنه) و «درب چوبی» (نما) ردیف با ابعاد/جنس درست می‌گیرند.
- probe چهار یونیتی: خروجی مثلثی/ادغام‌شده → «applied 0، unchanged 4».
- Electron (قبلاً): تایپ ارتفاع، JSON/اسکریپت، بارگذاری/بارگذاری دوباره/حذف، بدون خطای کنسول.

## نکته‌های کلیدی
- پنل‌های شیاردار یک‌تکه (`addPrism`). `cabinet.js` از `layout.js` import می‌کند.
- ترتیب `generateParts(layout, t, countertop, plinthSheet, crownSheet, gaps, ties, backGroove, handleProfile, frameProfile, crownProfile, plinthProfile)`.
- مسیر تغییر چیدمان فقط `syncLayout` در `App.applyLayout` (پس از آن `partsFor`/`mergeParts`).
- aliasهای نام قطعه‌ی اسکچ‌آپ↔لیست برش: `customPieceNameKey` در `parts.js`.

## محیط و دستورها
- `npm run lint`، `npm test`، `npm run build`؛ selftest: `env -u ELECTRON_RUN_AS_NODE CABINET_DEV=1 CABINET_STORE_DIR=/tmp/cabinet-selftest ./node_modules/.bin/electron . --selftest`.
- انتشار: تگ `v*` → `.github/workflows/build-windows.yml` → `https://chidmanvalidi.ir/chidmanvalidi.ir/ChidemanHv/`.
- پنل لایسنس روی هاست: `https://chidmanvalidi.ir/licensing/admin.php` (آدرس سرور برنامه: `https://chidmanvalidi.ir/licensing`)؛ لوکال: `ADMIN_PASSWORD=... npm run server` → `http://localhost:4100/admin`.
- سایت `chidemanapp.ir` در `../chidemanapp-site`؛ `site-upload.zip` آماده ولی آپلود نشده.

## باقی‌مانده / باز
1. سایت (`../chidemanapp-site`) به ۱٫۲٫۳ به‌روز شد و `site-upload.zip` بازسازی شد؛ فقط آپلود آن با cPanel (Extract در ریشه‌ی `chidemanapp.ir`) باقی است.
2. کاربر: اسکریپت تازه را `load` کند، JSON تازه را در مدل تازه وارد کند؛ قطعه‌ی تازه را در اسکچ‌آپ **در یک گروه با نام** اضافه کند تا ردیف برش بگیرد؛ پس از هر تغییر، «تولید لیست قطعات از چیدمان» یا تغییر چیدمان لازم است تا ردیف‌های تازه ساخته شوند.
3. تصمیم درباره‌ی ردیف برگشت بیرونی قاب یخچال (~۲٫۴۲ m² کاهش)؛ code signing ویندوز؛ جزیره‌ی آزاد/دیوار منحنی.
4. کاربر: حذف `install.php` و `selftest.php` از `public_html/licensing` روی هاست (الان هر دو ۲۰۰ برمی‌گردانند؛ طبق README باید بعد از نصب پاک شوند).
5. سبک کلاسیک: فاز ۱ (پروفیل تزئینی تاج/پاخور) و فاز ۲ (درب قاب‌دار/فیلد) انجام شد و هر دو زیر سبک «کلاسیک» پروژه‌اند (سبک دیگر: «مدرن»). فاز ۳ (کاتالوگ تزئینی/دستگیره کلاسیک) و فاز ۴ (پریست سبک) باقی است.
