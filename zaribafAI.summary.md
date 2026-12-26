# وضعیت کار: architect-cabinet-app

## هدف
نرم‌افزار طراحی/تولید کابینت (React + Vite + Three.js، دسکتاپ Electron با لایسنس). آخرین نسخه‌ی منتشرشده `v1.2.3`؛ کارهای این دور روی `main` کامیت و push شده ولی هنوز تگ/نسخه نخورده.

## آخرین کار: خروجی DXF برای CNC + برچسب QR
- `src/lib/qr.js` (جدید، بدون وابستگی): رمزگذار QR حالت byte، سطح L، نسخه‌های ۱ تا ۱۰ (ظرفیت ۱۷ تا ۲۷۱ بایت) — `qrMatrix`/`qrSvg`/`readQr`/`qrCapacity`/`utf8Bytes`/`QR_MAX_BYTES`. الگوها+BCH فرمت/نسخه+Reed–Solomon (0x11D/0x537/0x1F25)+درهم‌بافی+زیگزاگ+انتخاب ماسک با جریمه. خروجی با دیکودر واقعی macOS Vision تست شد (v1, v6, v9, v10 و متن فارسی چندخطی).
- `Labels.jsx`: هر برچسب QR دارد (`qrPayload`: «کد LxW material» + نام + ماژول؛ کوتاه تا نسخه‌ی QR پایین بماند)، دکمه‌ی QR روشن/خاموش، `.label-card` دو ستونی شد (`.label-body` + `.label-qr` ۵۸px/۴۲px)، آیکون `qr` در `Icon.jsx`. از اسکرین‌شات واقعی UI هم با Vision دیکود شد.
- `cutListExport.js`: `nestDxf(nest, {projectName})` → DXF R12 ASCII با POLYLINE لایه‌های SHEET/TRIM/PART/HOLE/GROOVE و TEXT کد+ابعاد؛ `CutList.jsx`: دکمه‌ی «خروجی DXF برای CNC» (`downloadText` جایگزین `downloadCsv` پایه).
- تست‌ها: ۱۲۷ (۱۲۶ سبز، ۱ skip) — تست‌های QR (ظرفیت/رفت‌وبرگشت/الگوها/v10/سرریز) و DXF (ASCII، شمارش POLYLINEها، متن کد قطعه).

## کار قبلی: رندر واقع‌گرا (نور استودیو + بافت چوب)
- `src/lib/woodTextures.js` (جدید، بدون three): `WOOD_PRESETS` (۱۰ بافت پروسیجرال canvas ۱۰۲۴: bands+lines+pores)، `woodSwatchUrl` (نمونه‌ی ۹۶px/۶۴px کش‌شده)، `WOOD_SLOTS` (facade/body/sheet)، `WOOD_TILE_MM=600`، `woodOf` (نرمال‌سازی `project.wood`)، `woodRefLabel`، `woodColorKey`، `paintWoodPreset`، `prepareWoodImages`/`loadWoodImage`/`woodSourceCanvas`. ارجاع بافت: `''` | `preset:<id>` | `img:<id>`.
- `scene3d.js`: `setWoodContext(opts.wood, colors)` در `buildScene`، `materialFor` (یک‌جا برای addBox/addExtrudedBox/addUBox/addPrism/صفحه)، `woodUVBox` (UV میلی‌متری + رگه در راستای ضلع بلندتر؛ درب‌ها با `opts.isDoor` همیشه عمودی)، `woodUVExtrude`؛ `CROWN_COLOR` کمی از `TOP_COLOR` جدا شد تا بافت صفحه روی تاج ننشیند. `opts.wood = { slots, images }`.
- `View3D.jsx`: `RoomEnvironment`+`PMREMGenerator` (environmentIntensity 0.55)، `ACESFilmicToneMapping` (exposure ۰٫۹۲، sun ۱٫۹، env ۰٫۵)، `PCFShadowMap` (⚠️ `PCFSoftShadowMap` در r187 حذف شده)، سایه mapSize 2048 با کادر ±۸۰۰۰، sun 2.6/hemi 0.35، کلید «رندر واقع‌گرا» (`engine.setRealistic`)، `saveShot` با pixelRatio 3 و همیشه واقع‌گرا، پاک‌کردن عکس‌های چوب با `prepareWoodImages`+`woodTick`.
- `snapshot3d.js`: همان نور/تن‌مپینگ + پارامتر `wood`. `DesignPack.jsx`: props `wood`/`woodImages` و `prepareWoodImages` قبل از رندر.
- نوار «سبک پروژه» (`renderProjectSection`) بازطراحی شد: `.project-style/.style-head/.style-badge/.style-grid` + بخش `.wood-block` با سه کارت `.wood-card` (`WoodFields.jsx`): کادر نمونه‌ی ۵۴px + نام انتخاب فعلی + ردیف نمونه‌های کوچک ۲۸px (`flex: 1 1 0` تا در یک ردیف جا شوند) + انتخابگر + «عکس چوب…»؛ CSS در انتهای `index.css`. → `addWoodImage` (`readImageAsDataUrl` تا ۱۰۲۴px → `data.woodImages`). `storage.js`: `woodImages: []` در `createDefaultData`/`normalizeData`؛ `App.normalizeProject`: `wood: woodOf(p.wood)`. آرایه‌های ثابت `NO_IMAGES`/`NO_WOOD_IMAGES` تا افکت‌ها لوپ نشوند.

## کارهای قبلی (کلاسیک، منتشرشده روی main)
- فاز ۱ (`profiles.js`: ۶ مقطع تزئینی + `profileOutline`) و فاز ۲ (`classicDoor.js`: ۵ حالت دکور درب) با سبک پروژه (`project.style` مدرن/کلاسیک، `styleConfigFor` → `{crownProfile, plinthProfile, doorDecor}`).
- تنظیمات دکور درب روی پروژه (`project.classic`، `classicStyleOf`/`DEFAULT_CLASSIC_STYLE`، `DoorDecorFields.jsx`). قاب خارجی (روکار): درب تخت + یک قطعه‌ی برجسته‌ی قاب‌شکل با فاصله از لبه‌ها (`marginX/marginY`) + پهنای قاب (`doorFrame`) + ضخامت؛ اتصال ساده/فارسی‌بر فقط در لیست برش.
- ردیف‌های متری/متری‌مربعی در `parts.js` (`profile`, `doorCncMeters`) و `estimate.js` (`crownProfile`/`plinthProfile`/`doorCncFrame`/`doorCncDepth`).
- پل اسکچ‌آپ (`sketchup/chideman_sketchup.rb` + `sketchupBridge.js` + `addCustomGeometry`).

## بررسی‌ها
- lint ۰/۰؛ تست **۱۲۷ (۱۲۶ سبز، ۱ skip)**؛ build سبز؛ selftest الکترون سالم.
- تست‌های تازه: QR (رفت‌وبرگشت متن با `readQr`، ظرفیت استاندارد نسخه‌ها، سرریز) و DXF (ASCII بودن، تعداد POLYLINEها = ورق‌ها/قطعه‌ها، متن کد قطعه).
- probe تصویری دستی (bundling با vite در `/tmp`، رندر در Electron با `env -u ELECTRON_RUN_AS_NODE`): رگه‌ی عمودی روی درب‌ها، چوب گردو روی نما و بلوط روی بدنه درست نشست.

## نکته‌های کلیدی
- UV جعبه‌ها حالا میلی‌متری است (نه ۰..۱)؛ هر متریال جدیدِ مصرف‌کننده‌ی بافت باید از `materialFor` رد شود.
- `generateParts(layout, t, countertop, plinthSheet, crownSheet, gaps, ties, backGroove, handleProfile, frameProfile, crownProfile, plinthProfile, doorDecor)`.
- مسیر تغییر چیدمان فقط `syncLayout` در `App.applyLayout`؛ `single decision`: `styleConfigFor` در App (useMemo).

## محیط و دستورها
- `npm run lint`، `npm test`، `npm run build`؛ selftest: `env -u ELECTRON_RUN_AS_NODE CABINET_DEV=1 CABINET_STORE_DIR=/tmp/cabinet-selftest ./node_modules/.bin/electron . --selftest`.
- انتشار: تگ `v*` → `.github/workflows/build-windows.yml` → `https://chidmanvalidi.ir/chidmanvalidi.ir/ChidemanHv/`.
- پنل لایسنس روی هاست: `https://chidmanvalidi.ir/licensing/admin.php`؛ لوکال: `ADMIN_PASSWORD=... npm run server` → `http://localhost:4100/admin`.

## باقی‌مانده / باز
1. کاربر باید نسخه‌ی تازه‌ی بافت‌ها/نمونه‌ها را در برنامه ببیند؛ نور با probe تصویری تنظیم شد (exposure ۰٫۹۲ / sun ۱٫۹ / env ۰٫۵).
2. «عکس چوب» فقط در نوار سبک پروژه است (فرم ساخت پروژه در مشتریان ندارد)؛ حذف عکس از کتابخانه‌ی چوب هنوز UI ندارد.
3. سبک کلاسیک: فاز ۳ (کاتالوگ تزئینی/دستگیره کلاسیک) و فاز ۴ (پریست سبک) باقی است.
4. کارهای باز قدیمی: آپلود `site-upload.zip` سایت، حذف `install.php`/`selftest.php` از `public_html/licensing`، تصمیم ردیف قاب یخچال، code signing ویندوز.
