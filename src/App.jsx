import { useEffect, useMemo, useRef, useState } from 'react'
import Customers from './components/Customers.jsx'
import Inventory from './components/Inventory.jsx'
import CutRules from './components/CutRules.jsx'
import Layout from './components/Layout.jsx'
import Parts from './components/Parts.jsx'
import View3D from './components/View3D.jsx'
import ProWorkspace from './components/ProWorkspace.jsx'
import CutList from './components/CutList.jsx'
import Invoice from './components/Invoice.jsx'
import Account from './components/Account.jsx'
import DesktopLock from './components/DesktopLock.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Icon from './components/Icon.jsx'
import logoUrl from './assets/logo.png'
import ThemeSwitch from './components/ThemeSwitch.jsx'
import Labels from './components/Labels.jsx'
import DesignPack from './components/DesignPack.jsx'
import Catalog from './components/Catalog.jsx'
import WorkshopProfile from './components/WorkshopProfile.jsx'
import Backup from './components/Backup.jsx'
import Dashboard from './components/Dashboard.jsx'
import { loadData, saveData, createId, getSaveStatus, onSaveStatus, flushSave, DEFAULT_BACK_GROOVE, classicStyleOf } from './lib/storage.js'
import { licenseState, fetchLicenseStatus, verifyToken } from './lib/license.js'
import { desktopStartup, syncDesktopLicense } from './lib/desktop.js'
import { createDefaultLayout, renumberPlacements, syncLayout } from './lib/layout.js'
import { generateParts, mergeParts, DEFAULT_BODY_THICKNESS } from './lib/parts.js'
import { hardwareRows, hardwareMarkers } from './lib/hardware.js'
import { buildSheetMap } from './lib/sheets.js'
import { repairLegacyCustomGrooves } from './lib/sketchupBridge.js'
import { nowMs, clockText } from './lib/format.js'
import { readNavCollapsed, saveNavCollapsed } from './lib/theme.js'
import { cncMeters } from './lib/cnc.js'
import { PROJECT_STYLES, styleConfigFor, profileName, styleOf } from './lib/profiles.js'
import { DEFAULT_DOOR_DECOR, doorDecorText } from './lib/classicDoor.js'
import DoorDecorFields from './components/DoorDecorFields.jsx'
import WoodFields from './components/WoodFields.jsx'
import { woodOf, DEFAULT_WOOD } from './lib/woodTextures.js'
import { readImageAsDataUrl } from './lib/imageFile.js'
import packageInfo from '../package.json'

// بخش‌های بخش کارفرما. بخش‌های بدون پیاده‌سازی در مراحل بعد تکمیل می‌شوند.
// بخش‌های پنل کارفرما. بخش‌های لوازم اداری (خرید، برچسب، سند، پروفایل، پشتیبان) زیر
// بخش‌های شماره‌دار قبلی می‌آیند تا شماره‌گذاری اصلی دست‌نخورده بماند.
// آرایه‌ی ثابت (نه [] تازه در هر رندر) تا افکت‌های وابسته به کتابخانه‌ی چوب بی‌پایان اجرا نشوند
const NO_IMAGES = []
const NO_VIEWS = []

const SECTIONS = [
  { id: 'dashboard', label: 'داشبورد', icon: 'screens', group: 'شروع', ready: true },
  { id: 'customers', label: '۱. مشتریان', icon: 'users', group: 'فروش و انبار', ready: true },
  { id: 'inventory', label: '۲. موجودی انبار', icon: 'boxes', group: 'فروش و انبار', ready: true },
  { id: 'layout', label: '۳. طراحی چیدمان', icon: 'plan', group: 'طراحی', ready: true },
  { id: 'view3d', label: '۴. نمای سه‌بعدی', icon: 'cube', group: 'طراحی', ready: true },
  { id: 'pro', label: 'محیط کار حرفه‌ای', icon: 'screens', group: 'طراحی', ready: true },
  { id: 'parts', label: '۵. پروژه و قطعات', icon: 'list', group: 'تولید و چاپ', ready: true },
  { id: 'cutlist', label: '۶. لیست برش کارگاه', icon: 'ruler', group: 'تولید و چاپ', ready: true },
  { id: 'labels', label: 'برچسب قطعات', icon: 'tag', group: 'تولید و چاپ', ready: true },
  { id: 'invoice', label: '۷. نتیجه و پیش‌فاکتور', icon: 'receipt', group: 'تولید و چاپ', ready: true },
  { id: 'pack', label: 'سند تأیید طرح', icon: 'fileText', group: 'تولید و چاپ', ready: true },
  { id: 'catalog', label: 'کاتالوگ پروژه‌ها', icon: 'print', group: 'تولید و چاپ', ready: true },
  { id: 'cutRules', label: 'قوانین برش', icon: 'sliders', group: 'تنظیمات', ready: true },
  { id: 'workshop', label: 'پروفایل کارگاه', icon: 'cabinet', group: 'تنظیمات', ready: true },
  { id: 'backup', label: 'پشتیبان و بازیابی', icon: 'database', group: 'تنظیمات', ready: true },
  { id: 'account', label: '۸. حساب کاربری', icon: 'shield', group: 'تنظیمات', ready: true },
]

// ناوبری نوار کنار به ترتیب گروه‌ها (متن و ترتیب آیتم‌ها همان قبلی است)
const NAV_GROUPS = ['شروع', 'فروش و انبار', 'طراحی', 'تولید و چاپ', 'تنظیمات'].map((title) => ({
  title,
  items: SECTIONS.filter((s) => s.group === title),
}))

// پروژه‌های قدیمی ممکن است چیدمان و قطعه نداشته باشند
function normalizeProject(p, profile = null) {
  const sheetIds = { ...(p.sheetIds || {}) }
  // سازگاری با نسخه‌ی قبلی که فقط ورق بدنه داشت
  if (!sheetIds.body && p.bodySheetId) sheetIds.body = p.bodySheetId
  return {
    ...p,
    // اتاق ترسیم‌شده: پروژه‌های قدیمی اینجا از مستطیل چهار دیواری مهاجرت می‌کنند و
    // طول دیوارها (`layout.walls`) همیشه از هندسه‌ی اتاق بازسازی می‌شود.
    layout: syncLayout(p.layout || createDefaultLayout(profile)),
    parts: Array.isArray(p.parts) ? p.parts : [],
    sheetIds,
    // سبک پروژه: «مدرن» (ورق ساده و درب صاف) یا «کلاسیک» (پروفیل تزئینی و دکور درب)؛ پروژه‌های قدیمی = مدرن
    style: styleOf(p),
    // تنظیمات دکور درب همین پروژه (قاب داخلی/خارجی، عمق داخلی/خارجی)؛ بدون مقدار = پیش‌فرض
    classic: classicStyleOf(p.classic),
    // بافت چوب هر بخش برای «رندر واقع‌گرا» (نما/بدنه/صفحه)؛ بدون مقدار = رنگ ساده
    wood: woodOf(p.wood),
    // نماهای ذخیره‌شده‌ی نمای سه‌بعدی (زاویه‌ی دوربین + محیط) تا بعداً با یک کلیک برگردند
    view3dViews: Array.isArray(p.view3dViews) ? p.view3dViews : [],
  }
}

export default function App() {
  // نسخه‌ی دسکتاپ: وضعیت لایسنس در شروع برنامه (از فرایند اصلی)
  const desktopBoot = desktopStartup()
  const [data, setData] = useState(() => {
    const initial = loadData()
    // لایسنسی که در شروع تأیید شده، جای رکورد ذخیره‌شده بنشیند (نام مجموعه و تاریخ اعتبار تازه)
    const record = desktopBoot && !desktopBoot.locked ? desktopBoot.record : null
    return record && record.key ? { ...initial, license: { ...initial.license, ...record } } : initial
  })
  const [activeId, setActiveId] = useState('dashboard')
  const [selectedCustomerId, setSelectedCustomerId] = useState(null)
  const [selectedProjectId, setSelectedProjectId] = useState(null)
  const [focusRequest, setFocusRequest] = useState(null)
  // فرم «کپی برای مشتری دیگر»: { sourceId, customerId, name }
  const [copyForm, setCopyForm] = useState(null)
  // اگر لایسنس تأیید نشده باشد، فقط صفحه‌ی فعال‌سازی نمایش داده می‌شود
  const [gate, setGate] = useState(() => (desktopBoot && desktopBoot.locked ? desktopBoot : null))
  // نوار کنار بسته/باز (فقط ظاهری؛ در همین دستگاه ذخیره می‌شود)
  const [navCollapsed, setNavCollapsed] = useState(() => readNavCollapsed())
  // تاریخچه‌ی تغییرات برای «بازگردانی/تکرار»: عکس کامل داده قبل از هر تغییر
  const undoStack = useRef([])
  const redoStack = useRef([])
  const skipHistory = useRef(false)
  const lastData = useRef(data)
  const [historyInfo, setHistoryInfo] = useState({ undo: 0, redo: 0 })
  const [saveStatus, setSaveStatus] = useState(() => getSaveStatus())
  const [toast, setToast] = useState(null)
  const [updateStatus, setUpdateStatus] = useState(null)

  useEffect(() => onSaveStatus(setSaveStatus), [])

  useEffect(() => {
    const desktop = window.cabinetDesktop
    if (!desktop || !desktop.onUpdate) return undefined
    return desktop.onUpdate((status) => {
      if (!status || status.type === 'checking' || status.type === 'none') return
      setUpdateStatus((previous) => ({ ...(previous || {}), ...status }))
    })
  }, [])

  async function startUpdateDownload() {
    const desktop = window.cabinetDesktop
    if (!desktop || !desktop.downloadUpdate) return
    setUpdateStatus((previous) => ({ ...(previous || {}), type: 'downloading', percent: 0 }))
    const result = await desktop.downloadUpdate()
    if (result && !result.ok) setUpdateStatus((previous) => ({ ...(previous || {}), type: 'error', message: result.error }))
  }

  async function installUpdate() {
    const desktop = window.cabinetDesktop
    if (!desktop || !desktop.installUpdate) return
    await desktop.installUpdate()
  }

  // هر تغییر داده یک قدم تاریخچه است؛ اگر تغییر خودش از بازگردانی آمده باشد ثبت نمی‌شود
  useEffect(() => {
    const previous = lastData.current
    if (skipHistory.current) {
      skipHistory.current = false
      lastData.current = data
      return
    }
    if (previous !== data) {
      undoStack.current.push(previous)
      if (undoStack.current.length > 60) undoStack.current.shift()
      redoStack.current = []
      lastData.current = data
      setHistoryInfo({ undo: undoStack.current.length, redo: 0 })
    }
  }, [data])

  function undo() {
    const previous = undoStack.current.pop()
    if (!previous) return
    redoStack.current.push(lastData.current)
    skipHistory.current = true
    lastData.current = previous
    setData(previous)
    setHistoryInfo({ undo: undoStack.current.length, redo: redoStack.current.length })
  }

  function redo() {
    const next = redoStack.current.pop()
    if (!next) return
    undoStack.current.push(lastData.current)
    skipHistory.current = true
    lastData.current = next
    setData(next)
    setHistoryInfo({ undo: undoStack.current.length, redo: redoStack.current.length })
  }

  // پیام کوتاه پایین صفحه برای کارهایی مثل ذخیره/خروجی گرفتن
  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])

  // میان‌برهای صفحه‌کلید: Ctrl/Cmd+Z بازگردانی، Ctrl+Shift+Z یا Ctrl+Y تکرار، Ctrl+S ذخیره
  useEffect(() => {
    function onKeyDown(event) {
      const mod = event.metaKey || event.ctrlKey
      if (!mod) return
      const target = event.target
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      const key = String(event.key || '').toLowerCase()
      if (key === 'z' && !typing) {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      } else if (key === 'y' && !typing) {
        event.preventDefault()
        redo()
      } else if (key === 's') {
        event.preventDefault()
        flushSave()
        setToast({ kind: 'ok', text: 'همه‌ی تغییرات ذخیره شد.' })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
    // undo/redo از ref می‌خوانند و وابسته به state نیستند
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    saveNavCollapsed(navCollapsed)
  }, [navCollapsed])

  useEffect(() => {
    saveData(data)
  }, [data])

  // یک بار در شروع برنامه وضعیت لایسنس از سرور مدیر تازه می‌شود (تمدید از پنل مدیر خودکار دیده شود)
  useEffect(() => {
    const record = data.license
    if (!record || !record.key) return undefined
    let cancelled = false
    fetchLicenseStatus(record.serverUrl, record.key)
      .then(async (res) => {
        if (cancelled) return
        const valid = await verifyToken(res.token)
        setData((prev) => ({
          ...prev,
          license: {
            ...prev.license,
            key: res.license.key,
            token: res.token,
            businessName: res.license.businessName,
            expiresAt: res.license.expiresAt,
            verifiedAt: new Date().toISOString(),
            signatureOk: valid !== false,
          },
        }))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // فقط یک بار در شروع برنامه
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const active = SECTIONS.find((s) => s.id === activeId)
  // وضعیت لایسنس این دستگاه (نام مجموعه، تاریخ اعتبار و روزهای باقی‌مانده)
  const license = licenseState(data.license)
  const rawProject = data.projects.find((p) => p.id === selectedProjectId)
  const selectedProject = rawProject ? normalizeProject(rawProject, data.profile) : null
  const selectedProjectCustomer = selectedProject
    ? data.customers.find((c) => c.id === selectedProject.customerId)
    : null
  // ورق‌های انتخاب‌شده‌ی پروژه (به تفکیک نوع)، رنگ آن‌ها و ابعاد برش هر نوع
  // مرجع‌های پایدار: با تغییر نکردنشان، نتیجه‌ی چیدمان (nestParts) دوباره حساب نمی‌شود
  const sheetIds = useMemo(() => (selectedProject ? selectedProject.sheetIds || {} : {}), [selectedProject])
  const bodySheet = data.inventory.find((s) => s.id === sheetIds.body) || null
  const facadeSheet = data.inventory.find((s) => s.id === sheetIds.facade) || null
  // ورق پشت اگر انتخاب نشده باشد، همان ورق بدنه است
  const backSheet = data.inventory.find((s) => s.id === (sheetIds.back || sheetIds.body)) || null
  // نام ورق پیش‌فرض هر بخش (برای نمایش در فرم ماژول) و رنگ همه‌ی ورق‌های انبار
  const defaultSheetNames = {
    bodySheetId: bodySheet ? bodySheet.name : '',
    facadeSheetId: facadeSheet ? facadeSheet.name : '',
    backSheetId: backSheet ? backSheet.name : '',
  }
  const sheetColors = Object.fromEntries(data.inventory.map((s) => [s.id, s.color || '']))
  const bodyThickness = bodySheet ? bodySheet.thickness : DEFAULT_BODY_THICKNESS
  const sheetMap = useMemo(
    () => buildSheetMap(data.inventory, sheetIds, data.cutRules),
    [data.inventory, sheetIds, data.cutRules],
  )
  // تنطیمات مؤثر سبک همین پروژه: مدرن → پروفیل‌ها null و doorDecor null؛ کلاسیک → پروفیل تزئینی و دکور درب
  // (useMemo تا شناسهی این تنطیمات ثابت بماند و نمای سه‌بعدی هر رندر دوباره ساخته نشود)
  const projectStyle = useMemo(
    () =>
      styleConfigFor(selectedProject, {
        crownProfile: data.crownProfile,
        plinthProfile: data.plinthProfile,
      }),
    [selectedProject, data.crownProfile, data.plinthProfile],
  )
  const projectLayout = selectedProject ? selectedProject.layout : null
  // متراژ مسیر CNC و خم پروژه برای پیش‌فاکتور
  const cncUsage = projectLayout ? cncMeters(projectLayout, bodyThickness) : { arc: 0, bend: 0 }
  // نقاط یراق روی نقشه؛ نمایش آن در دوبعدی و سه‌بعدی جدا خاموش/روشن می‌شود
  const allHardwareMarks = projectLayout
    ? hardwareMarkers(projectLayout, bodyThickness, data.hardware.rules, data.handleProfile)
    : []
  const planHardwareMarks = data.showHardwareOnPlan !== false ? allHardwareMarks : []
  const marks3d = data.showHardwareIn3d !== false ? allHardwareMarks : []

  function update(key, value) {
    setData((prev) => ({ ...prev, [key]: value }))
  }

  function updateProject(patch) {
    setData((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => (p.id === selectedProjectId ? { ...normalizeProject(p), ...patch } : p)),
    }))
  }

  // افزودن عکس چوب دلخواه به کتابخانه‌ی چوب و سوارکردنش روی همان اسلات پروژه (forSlot = facade/body/sheet)
  async function addWoodImage(file, forSlot = null) {
    const dataUrl = await readImageAsDataUrl(file, { maxWidth: 1280, maxHeight: 1280, quality: 0.88 })
    if (!dataUrl) return
    const img = { id: createId(), name: String(file.name || 'عکس چوب').slice(0, 60), data: dataUrl }
    setData((prev) => ({ ...prev, woodImages: [...(prev.woodImages || []), img] }))
    if (forSlot && selectedProjectId) {
      updateProject({ wood: { ...((selectedProject && selectedProject.wood) || DEFAULT_WOOD), [forSlot]: `img:${img.id}` } })
    }
  }

  // شیار ورق پشت: عرض شیار = ضخامت ورق پشتی که برای همین پروژه انتخاب شده (پیش‌فرض ۳ میلی)
  function backGrooveFor(project) {
    const ids = (project && project.sheetIds) || {}
    const sheet = data.inventory.find((s) => s.id === ids.back)
    const thickness = Number(sheet && sheet.thickness) || DEFAULT_BACK_GROOVE.width
    return { ...DEFAULT_BACK_GROOVE, ...(data.backGroove || {}), width: thickness }
  }

  // لیست قطعات از چیدمان فعلی پروژه بازتولید می‌شود (در «پروژه و قطعات» و «لیست برش»)
  function partsFor(layout, project = selectedProject) {
    // پروفیل تزئینی/ورق ساده از سبک همان پروژه می‌آید (ساده → null یعنی ورق ساده)
    const { crownProfile, plinthProfile, doorDecor } = styleConfigFor(project, data)
    const fresh = generateParts(layout, bodyThickness, data.countertop, data.plinthSheet, data.crownSheet, data.gaps, data.ties, backGrooveFor(project), data.handleProfile, data.frameProfile, crownProfile, plinthProfile, doorDecor)
    // تنظیمات دستی قطعه‌ها (رگه، وجه نوار، ورق) و ردیف‌های دستی حفظ می‌شوند
    return mergeParts(project ? project.parts : [], fresh)
  }

  // الگوهای آماده: ذخیره‌ی چیدمان روی یک الگو (یا ساخت الگوی جدید) و حذف آن.
  // حذف الگوی پیش‌فرض یعنی بازگرداندن همان الگو به نسخه‌ی اولیه.
  function savePreset(preset) {
    if (!preset || !preset.id) return
    setData((prev) => {
      const list = Array.isArray(prev.presets) ? prev.presets : []
      const saved = { ...preset, updatedAt: preset.updatedAt || Date.now() }
      const next = list.some((p) => p.id === preset.id)
        ? list.map((p) => (p.id === preset.id ? { ...p, ...saved } : p))
        : [...list, saved]
      return { ...prev, presets: next }
    })
  }

  function removePreset(id) {
    setData((prev) => ({
      ...prev,
      presets: (Array.isArray(prev.presets) ? prev.presets : []).filter((p) => p.id !== id),
    }))
  }

  // قفل لیست برش: اعداد چاپی با یک شماره‌ی نسخه تثبیت می‌شوند تا تغییر بعدی چیدمان،
  // نسخه‌ی کارگاه را بی‌صدا عوض نکند.
  function lockCutList(signature) {
    if (!selectedProject) return
    const previous = selectedProject.cutListLock || {}
    const version = Math.max(Number(previous.version) || 0, Number(selectedProject.cutListVersion) || 0) + 1
    updateProject({ cutListLock: { version, lockedAt: nowMs(), signature }, cutListVersion: version })
  }

  function unlockCutList() {
    updateProject({ cutListLock: null })
  }

  // کسر ورق‌های لازم از موجودی انبار و ثبت تاریخ کسر روی پروژه
  function deductSheets(rows) {
    const list = Array.isArray(rows) ? rows : []
    setData((prev) => ({
      ...prev,
      inventory: prev.inventory.map((s) => {
        const row = list.find((r) => r.sheetId === s.id)
        if (!row) return s
        return { ...s, quantity: Math.max(0, (Number(s.quantity) || 0) - row.count) }
      }),
      projects: prev.projects.map((p) =>
        p.id === selectedProjectId ? { ...normalizeProject(p), sheetsDeductedAt: nowMs() } : p,
      ),
    }))
  }

  function regenerateParts() {
    if (!selectedProject) return
    updateProject({ parts: partsFor(selectedProject.layout) })
  }

  // تغییر سبک پروژه (مدرن/کلاسیک) یا تنظیم دکور درب کلاسیک (classic = وصله): ردیف‌های تاج/پاخور و
  // دکور درب از نو ساخته می‌شوند؛ مثل «تولید لیست قطعات از چیدمان» با mergeParts تا ویرایش‌های دستی حفظ شوند.
  function setProjectStyle(style, classic = null) {
    if (!selectedProject) return
    const current = normalizeProject(selectedProject)
    const next = normalizeProject(
      { ...current, style, ...(classic ? { classic: { ...current.classic, ...classic } } : {}) },
      data.profile,
    )
    updateProject({ style: next.style, classic: next.classic, parts: partsFor(next.layout, next) })
    if (classic) return
    setToast({
      kind: 'ok',
      text: next.style === 'classic' ? 'سبک پروژه: کلاسیک — لیست قطعات بازتولید شد.' : 'سبک پروژه: مدرن — لیست قطعات بازتولید شد.',
    })
  }

  // هر تغییر چیدمان، لیست قطعات و ریز قطعات یونیت‌ها را هم‌گام می‌کند و
  // نام ماژول‌های هم‌نوع را شماره می‌زند («کابینت هوایی ۱»، «کابینت هوایی ۲»، …)
  function applyLayout(layout) {
    // طول دیوارها بعد از هر ویرایش اتاق هم بازسازی می‌شود تا هاشور موانع، هم‌پوشانی،
    // صفحه‌ی کابینتی و پاخور با هندسه‌ی تازه‌ی دیوارها محاسبه شوند.
    const numbered = renumberPlacements(syncLayout(layout))
    updateProject({ layout: numbered, parts: partsFor(numbered) })
  }
  // از نمای سه‌بعدی به بخش طراحی چیدمان می‌رود و ماژول انتخاب‌شده را برای ویرایش باز می‌کند
  function openPlacementInLayout(placementId) {
    setFocusRequest({ id: placementId })
    // در «محیط کار حرفه‌ای» فضای نقشه همان‌جا باز است، پس از بخش خارج نمی‌شویم
    if (activeId !== 'pro') setActiveId('layout')
  }

  function openProject(projectId) {
    setSelectedProjectId(projectId)
    setActiveId('layout')
    // پروژه‌های قبلی هم هنگام باز شدن شماره‌گذاری می‌شوند
    const project = data.projects.find((p) => p.id === projectId)
    if (!project) return
    const current = normalizeProject(project).layout
    const renumbered = renumberPlacements(current)
    // هندسه‌ی دستی قدیمی: شیارِ بغل/کف که از نسخه‌ی قبل روی دیوار قرینه جلوی پنل افتاده بود به پشت برمی‌گردد
    const layout = repairLegacyCustomGrooves(renumbered)
    const patch = {}
    if (layout !== current) patch.layout = layout
    // پروژه‌های ساخته‌شده با نسخه‌ی قبلی: ردیف‌های کشو یک بار از نو ساخته می‌شوند تا جعبه‌ی هر
    // کشو (کف، بغل چپ و راست، پشت) در ریز قطعات دیده شود؛ تنظیمات دستی هر قطعه حفظ می‌شود.
    // پروژه‌های ساخته‌شده با نسخه‌ی قبلی: لیست قطعات یک بار از چیدمان بازتولید می‌شود تا
    // ردیف‌های قدیمی (ریز قطعات کشو، صفحه/کف چندتکه‌شده در محل ستون) با یک ردیف درست جایگزین شوند.
    // تنظیمات دستی هر قطعه با تطبیق نام و ابعاد منتقل می‌شود.
    if (Array.isArray(project.parts)) {
      const sheet = data.inventory.find((sh) => sh.id === (project.sheetIds || {}).body)
      const { crownProfile, plinthProfile, doorDecor } = styleConfigFor(project, data)
      patch.parts = mergeParts(
        project.parts,
        generateParts(
          layout,
          (sheet && sheet.thickness) || DEFAULT_BODY_THICKNESS,
          data.countertop,
          data.plinthSheet,
          data.crownSheet,
          data.gaps,
          data.ties,
          backGrooveFor(project),
          data.handleProfile,
          data.frameProfile,
          crownProfile,
          plinthProfile,
          doorDecor,
        ),
      )
    }
    // نوشتن روی همان پروژه‌ای که باز شده (state بخش انتخاب هنوز تازه نشده است)
    if (Object.keys(patch).length) {
      setData((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === projectId ? { ...normalizeProject(p), ...patch } : p)),
      }))
    }
  }

  // کپی پروژه: نسخه‌ی مستقلی از پروژه (چیدمان، قطعات، ورق‌ها و تنظیمات) با شناسه و نام جدید.
  // اگر مشتری مقصد داده شود، پروژه زیر همان مشتری ساخته می‌شود.
  function duplicateProject(projectId, target = null) {
    const source = data.projects.find((p) => p.id === projectId)
    if (!source) return null
    const original = normalizeProject(source)
    const copy = {
      ...JSON.parse(JSON.stringify(original)),
      id: createId(),
      customerId: (target && target.customerId) || original.customerId,
      name: (target && target.name && target.name.trim()) || `${original.name} (کپی)`,
      createdAt: new Date().toISOString(),
    }
    setData((prev) => {
      const list = [...prev.projects]
      const at = list.findIndex((p) => p.id === projectId)
      list.splice(at >= 0 ? at + 1 : list.length, 0, copy)
      return { ...prev, projects: list }
    })
    return copy.id
  }

  function copyProject(projectId) {
    return duplicateProject(projectId)
  }

  // کپی پروژه‌ی باز و رفتن سراغ همان کپی
  function copyCurrentProject() {
    const id = copyProject(selectedProjectId)
    if (id) setSelectedProjectId(id)
  }

  // کپی پروژه‌ی باز زیر یک مشتری دیگر (فرم سرصفحه‌ی پروژه)
  function submitCopyForm(event) {
    event.preventDefault()
    if (!copyForm) return
    const id = duplicateProject(copyForm.sourceId, { customerId: copyForm.customerId, name: copyForm.name })
    if (!id) return
    setSelectedProjectId(id)
    setSelectedCustomerId(copyForm.customerId)
    setCopyForm(null)
  }

  function renderProjectSection(Component, props) {
    if (!selectedProject) {
      return (
        <section>
          <h2>{active.label}</h2>
          <p className="hint">برای ورود به پروژه، ابتدا از بخش «مشتریان» یک پروژه را انتخاب کنید.</p>
        </section>
      )
    }
    const style = styleOf(selectedProject)
    return (
      <>
        {/* نوار سبک پروژه: مدرن (ورق ساده و درب صاف) یا کلاسیک (پروفیل تزئینی + دکور درب) + بافت چوب رندر */}
        <div className="card no-print project-style">
          <div className="style-head">
            <div className="style-head-text">
              <h3>سبک پروژه</h3>
              <p className="hint">سبک و دکور درب روی قطعه‌ها، لیست برش و پیش‌فاکتور همین پروژه اثر دارد.</p>
            </div>
            <div className="style-badges">
              <span className={`style-badge${style === 'classic' ? ' is-classic' : ''}`}>
                {style === 'classic' ? 'کلاسیک' : 'مدرن'}
              </span>
              {style === 'classic' && (
                <span className="style-badge" title={doorDecorText(projectStyle.doorDecor)}>
                  {doorDecorText(projectStyle.doorDecor)}
                </span>
              )}
            </div>
          </div>
          <div className="form-grid style-grid">
            <label>
              سبک پروژه
              <select value={style} onChange={(e) => setProjectStyle(e.target.value)}>
                {PROJECT_STYLES.map((s) => (
                  <option key={s.id} value={s.id}>{s.label}</option>
                ))}
              </select>
              <span className="hint">با تغییر سبک، ردیف‌های تاج/پاخور و دکور درب‌ها بازتولید می‌شوند.</span>
            </label>
            {style === 'classic' && (
              <DoorDecorFields
                value={selectedProject.classic || DEFAULT_DOOR_DECOR}
                onChange={(patch) => setProjectStyle(style, patch)}
              />
            )}
          </div>
          <p className="hint style-note">
            {style === 'classic'
              ? `تاج: ${profileName(projectStyle.crownProfile, 'crown')} · پاخور: ${profileName(projectStyle.plinthProfile, 'plinth')} — مدل و قیمت پروفیل از «موجودی انبار» خوانده می‌شود.`
              : 'تاج و پاخور از ورق ساده و درب‌ها صاف ساخته می‌شوند (ردیف‌های متر مربعی در لیست قطعات و پیش‌فاکتور).'}
          </p>
          {/* بافت چوب برای «رندر واقع‌گرا»: بافت آماده یا عکس چوب کاربر برای نما/بدنه/صفحه */}
          <div className="wood-block">
            <div className="wood-block-head">
              <strong>بافت چوب (رندر واقع‌گرا)</strong>
              <span className="hint">
                روی هر نمونه بزن تا انتخاب شود؛ یا با «عکس چوب…» عکس چوب خودت را اضافه کن (تکرار ۶۰ سانتی‌متر، رگه‌ی درب عمودی).
              </span>
            </div>
            <WoodFields
              value={selectedProject.wood || DEFAULT_WOOD}
              images={data.woodImages || NO_IMAGES}
              onChange={(patch) => updateProject({ wood: { ...(selectedProject.wood || DEFAULT_WOOD), ...patch } })}
              onAddImage={addWoodImage}
            />
          </div>
        </div>
        {copyForm && copyForm.sourceId === selectedProjectId && (
          <form className="card form-grid" onSubmit={submitCopyForm}>
            <label>
              مشتری مقصد
              <select
                value={copyForm.customerId}
                onChange={(e) => setCopyForm({ ...copyForm, customerId: e.target.value })}
              >
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </label>
            <label>
              نام پروژه در مقصد
              <input
                value={copyForm.name}
                onChange={(e) => setCopyForm({ ...copyForm, name: e.target.value })}
                placeholder="مثلاً آشپزخانه‌ی واحد ۴ - کپی"
              />
            </label>
            <p className="hint">
              همین چیدمان، قطعه‌ها و ورق‌های انتخاب‌شده کپی می‌شوند و پروژه‌ی جدید زیر مشتری مقصد ساخته می‌شود؛ پروژه‌ی
              فعلی دست‌نخورده می‌ماند.
            </p>
            <div className="actions">
              <button type="submit" className="primary">ساخت کپی برای این مشتری</button>
              <button type="button" onClick={() => setCopyForm(null)}>انصراف</button>
            </div>
          </form>
        )}
        <Component {...props} />
      </>
    )
  }

  // props بخش «طراحی چیدمان» و «نمای سه‌بعدی»؛ هر دو بخش و محیط کار حرفه‌ای از همین استفاده می‌کنند
  function layoutSectionProps() {
    return {
      layout: selectedProject && selectedProject.layout,
      onChange: applyLayout,
      bodyThickness,
      focusRequest,
      onFocusHandled: () => setFocusRequest(null),
      hardwareMarks: planHardwareMarks,
      showHardware: data.showHardwareOnPlan !== false,
      onToggleHardware: (show) => update('showHardwareOnPlan', show),
      // اعمال الگوی آماده: چیدمان عوض و لیست قطعات از نو ساخته می‌شود
      onReplaceLayout: applyLayout,
      // گالری الگوهای آماده: الگوهای ذخیره‌شده روی همین دستگاه
      presets: data.presets,
      onSavePreset: savePreset,
      onDeletePreset: removePreset,
      inventory: data.inventory,
      defaultSheetNames,
      gaps: data.gaps,
      ties: data.ties,
      handleProfile: data.handleProfile,
      frameProfile: data.frameProfile,
      // کتابخانه‌ی ماژول‌های کارگاه
      moduleLibrary: data.moduleLibrary,
      onLibraryChange: (list) => update('moduleLibrary', list),
      // زنجیره‌ی اندازه روی نقشه
      showDimensions: data.showDimensions !== false,
      onToggleDimensions: (show) => update('showDimensions', show),
      profile: data.profile,
    }
  }

  function view3dSectionProps() {
    return {
      layout: selectedProject && selectedProject.layout,
      bodyThickness,
      countertop: data.countertop,
      plinthSheet: data.plinthSheet,
      crownSheet: data.crownSheet,
      onEditPlacement: openPlacementInLayout,
      onLayoutChange: applyLayout,
      hardwareMarks: marks3d,
      showHardware: data.showHardwareIn3d !== false,
      onToggleHardware: (show) => update('showHardwareIn3d', show),
      bodyColor: bodySheet ? bodySheet.color : '',
      facadeColor: facadeSheet ? facadeSheet.color : '',
      backColor: backSheet ? backSheet.color : '',
      sheetColors,
      parts: selectedProject ? selectedProject.parts : [],
      onPartsChange: (parts) => updateProject({ parts }),
      projectName: selectedProject ? selectedProject.name : '',
      gaps: data.gaps,
      ties: data.ties,
      backGroove: backGrooveFor(selectedProject),
      handleProfile: data.handleProfile,
      frameProfile: data.frameProfile,
      crownProfile: projectStyle.crownProfile,
      plinthProfile: projectStyle.plinthProfile,
      doorDecor: projectStyle.doorDecor,
      // بافت چوب و کتابخانه‌ی چوب برای «رندر واقع‌گرا»
      wood: (selectedProject && selectedProject.wood) || DEFAULT_WOOD,
      woodImages: data.woodImages || NO_IMAGES,
      // نماهای ذخیره‌شده‌ی پروژه (در نوار سه‌بعدی: ذخیره/رفتن/حذف)
      savedViews: (selectedProject && selectedProject.view3dViews) || NO_VIEWS,
      onSavedViewsChange: (views) => updateProject({ view3dViews: views }),
    }
  }

  function renderSection() {
    if (activeId === 'dashboard') {
      return (
        <Dashboard
          customers={data.customers}
          projects={data.projects}
          reminders={data.reminders}
          license={license}
          profile={data.profile}
          selectedCustomerId={selectedCustomerId}
          onSelectCustomer={(id) => setSelectedCustomerId(id)}
          onChangeReminders={(reminders) => update('reminders', reminders)}
          onOpenProject={openProject}
          onGoTo={(section) => setActiveId(section)}
          onToast={setToast}
        />
      )
    }
    if (activeId === 'customers') {
      return (
        <Customers
          customers={data.customers}
          projects={data.projects}
          selectedCustomerId={selectedCustomerId}
          onSelectCustomer={setSelectedCustomerId}
          onChangeCustomers={(customers) => update('customers', customers)}
          onChangeProjects={(projects) => update('projects', projects)}
          onOpenProject={openProject}
          onCopyProject={copyProject}
          onCopyProjectTo={(projectId, customerId, name) => duplicateProject(projectId, { customerId, name })}
        />
      )
    }
    if (activeId === 'inventory') {
      return (
        <Inventory
          inventory={data.inventory}
          onChange={(inventory) => update('inventory', inventory)}
          countertop={data.countertop}
          onCountertopChange={(countertop) => update('countertop', countertop)}
          plinthSheet={data.plinthSheet}
          onPlinthSheetChange={(plinthSheet) => update('plinthSheet', plinthSheet)}
          crownSheet={data.crownSheet}
          onCrownSheetChange={(crownSheet) => update('crownSheet', crownSheet)}
          plinthProfile={data.plinthProfile}
          onPlinthProfileChange={(plinthProfile) => update('plinthProfile', plinthProfile)}
          crownProfile={data.crownProfile}
          onCrownProfileChange={(crownProfile) => update('crownProfile', crownProfile)}
          hardware={data.hardware}
          onHardwareChange={(hardware) => update('hardware', hardware)}
          cnc={data.cnc}
          onCncChange={(cnc) => update('cnc', cnc)}
          edgeBands={data.edgeBands}
          onEdgeBandsChange={(edgeBands) => update('edgeBands', edgeBands)}
          gaps={data.gaps}
          onGapsChange={(gaps) => update('gaps', gaps)}
          ties={data.ties}
          onTiesChange={(ties) => update('ties', ties)}
          backGroove={data.backGroove}
          onBackGrooveChange={(backGroove) => update('backGroove', backGroove)}
          handleProfile={data.handleProfile}
          onHandleProfileChange={(handleProfile) => update('handleProfile', handleProfile)}
          frameProfile={data.frameProfile}
          onFrameProfileChange={(frameProfile) => update('frameProfile', frameProfile)}
        />
      )
    }
    if (activeId === 'cutRules') {
      return <CutRules cutRules={data.cutRules} onChange={(cutRules) => update('cutRules', cutRules)} />
    }
    if (activeId === 'account') {
      return (
        <Account
          license={data.license}
          onChange={(license) => {
            update('license', license)
            // در نسخه‌ی دسکتاپ، بررسی شروع بعدی از همین فایل انجام می‌شود
            syncDesktopLicense(license)
          }}
        />
      )
    }
    if (activeId === 'catalog') {
      // کاتالوگ همه‌ی پروژه‌ها را نشان می‌دهد؛ به پروژه‌ی باز وابسته نیست
      return (
        <Catalog
          data={data}
          profile={data.profile}
          // کلیک روی کارت پروژه = بازکردن همان پروژه در نمای سه‌بعدی
          onOpenProject={(p) => {
            setSelectedCustomerId(p.customerId || null)
            setSelectedProjectId(p.id)
            setActiveId('view3d')
          }}
        />
      )
    }
    if (activeId === 'layout') {
      return renderProjectSection(Layout, layoutSectionProps())
    }
    if (activeId === 'view3d') {
      return renderProjectSection(View3D, view3dSectionProps())
    }
    if (activeId === 'pro') {
      // محیط کار حرفه‌ای: هر دو بخش روی یک صفحه، با همان props بخش‌های خودشان
      return renderProjectSection(ProWorkspace, {
        layoutProps: layoutSectionProps(),
        view3dProps: view3dSectionProps(),
      })
    }
    if (activeId === 'parts') {
      return renderProjectSection(Parts, {
        parts: selectedProject ? selectedProject.parts : [],
        bodyThickness,
        hardwareList: selectedProject ? hardwareRows(selectedProject.layout, bodyThickness, data.hardware.rules, data.hardware.prices, data.handleProfile) : [],
        showHardwareOnPlan: data.showHardwareOnPlan !== false,
        onToggleHardwareOnPlan: (show) => update('showHardwareOnPlan', show),
        onChange: (parts) => updateProject({ parts }),
        onRegenerate: regenerateParts,
        // کنترل سریع: مقایسه‌ی ردیف‌ها با خروجی تازه‌ی چیدمان و پرچم‌های «ماژول بدون قطعه»/«بدون رگه»
        layout: selectedProject ? selectedProject.layout : null,
        sheetMap,
        freshParts: selectedProject
          ? generateParts(
              selectedProject.layout,
              bodyThickness,
              data.countertop,
              data.plinthSheet,
              data.crownSheet,
              data.gaps,
              data.ties,
              backGrooveFor(selectedProject),
              data.handleProfile,
              data.frameProfile,
              projectStyle.crownProfile,
              projectStyle.plinthProfile,
              projectStyle.doorDecor,
            )
          : [],
      })
    }
    if (activeId === 'labels') {
      return renderProjectSection(Labels, {
        parts: selectedProject ? selectedProject.parts : [],
        sheetMap,
        edgeBands: data.edgeBands,
        edgeBandIds: (selectedProject && selectedProject.edgeBandIds) || {},
        projectName: selectedProject ? selectedProject.name : '',
        customerName: selectedProjectCustomer ? selectedProjectCustomer.name : '',
        profile: data.profile,
      })
    }
    if (activeId === 'pack') {
      return renderProjectSection(DesignPack, {
        layout: selectedProject && selectedProject.layout,
        parts: selectedProject ? selectedProject.parts : [],
        sheetMap,
        bodyThickness,
        countertop: data.countertop,
        plinthSheet: data.plinthSheet,
        crownSheet: data.crownSheet,
        gaps: data.gaps,
        ties: data.ties,
        backGroove: backGrooveFor(selectedProject),
        handleProfile: data.handleProfile,
        frameProfile: data.frameProfile,
        crownProfile: projectStyle.crownProfile,
        plinthProfile: projectStyle.plinthProfile,
        doorDecor: projectStyle.doorDecor,
        sheetColors,
        hardwareList: selectedProject
          ? hardwareRows(selectedProject.layout, bodyThickness, data.hardware.rules, data.hardware.prices, data.handleProfile)
          : [],
        estimate: data.estimate,
        cnc: data.cnc,
        cncUsage,
        edgeBands: data.edgeBands,
        edgeBandIds: (selectedProject && selectedProject.edgeBandIds) || {},
        projectName: selectedProject ? selectedProject.name : '',
        customerName: selectedProjectCustomer ? selectedProjectCustomer.name : '',
        profile: data.profile,
        // عکس‌های انتخابی و فاصله‌ی دوربین نمای روبه‌رو، همراه پروژه ذخیره می‌شوند
        wood: (selectedProject && selectedProject.wood) || DEFAULT_WOOD,
        woodImages: data.woodImages || NO_IMAGES,
        packImages: (selectedProject && selectedProject.packImages) || {},
        onPackImage: (slot, url) =>
          updateProject({
            packImages: { ...((selectedProject && selectedProject.packImages) || {}), [slot]: url || '' },
          }),
        packFrontPad: Number(selectedProject && selectedProject.packFrontPad) || 0,
        onPackFrontPad: (value) => updateProject({ packFrontPad: Number(value) || 0 }),
      })
    }
    if (activeId === 'workshop') {
      return (
        <WorkshopProfile
          profile={data.profile}
          onChange={(profile) => update('profile', profile)}
          gaps={data.gaps}
          ties={data.ties}
          cutRules={data.cutRules}
          onApply={(patch) => setData((prev) => ({ ...prev, ...patch }))}
          projectCount={data.projects.length}
        />
      )
    }
    if (activeId === 'backup') {
      return (
        <Backup
          data={data}
          onReplace={(next) => setData(next)}
          saveStatus={saveStatus}
          onFlush={flushSave}
          onToast={setToast}
        />
      )
    }
    if (activeId === 'cutlist') {
      return renderProjectSection(CutList, {
        parts: selectedProject ? selectedProject.parts : [],
        cutRules: data.cutRules,
        sheetMap,
        inventory: data.inventory,
        sheetIds,
        onSheetChange: (material, sheetId) =>
          updateProject({ sheetIds: { ...(selectedProject.sheetIds || {}), [material]: sheetId } }),
        edgeBands: data.edgeBands,
        edgeBandIds: (selectedProject && selectedProject.edgeBandIds) || {},
        onEdgeBandChange: (group, bandId) =>
          updateProject({ edgeBandIds: { ...((selectedProject && selectedProject.edgeBandIds) || {}), [group]: bandId } }),
        onRegenerate: regenerateParts,
        hardwareList: hardwareRows(selectedProject.layout, bodyThickness, data.hardware.rules, data.hardware.prices, data.handleProfile),
        cutListLock: (selectedProject && selectedProject.cutListLock) || null,
        onLockCutList: lockCutList,
        onUnlockCutList: unlockCutList,
        onDeductSheets: deductSheets,
        sheetsDeductedAt: (selectedProject && selectedProject.sheetsDeductedAt) || null,
        projectName: selectedProject ? selectedProject.name : '',
        customerName: selectedProjectCustomer ? selectedProjectCustomer.name : '',
        // کنترل سریع و وضعیت ردیف‌ها نسبت به چیدمان (مشترک با «پروژه و قطعات»)
        layout: selectedProject ? selectedProject.layout : null,
        freshParts: selectedProject
          ? generateParts(
              selectedProject.layout,
              bodyThickness,
              data.countertop,
              data.plinthSheet,
              data.crownSheet,
              data.gaps,
              data.ties,
              backGrooveFor(selectedProject),
              data.handleProfile,
              data.frameProfile,
              projectStyle.crownProfile,
              projectStyle.plinthProfile,
              projectStyle.doorDecor,
            )
          : [],
      })
    }
    if (activeId === 'invoice') {
      return renderProjectSection(Invoice, {
        layout: selectedProject && selectedProject.layout,
        parts: selectedProject ? selectedProject.parts : [],
        sheetMap,
        countertop: data.countertop,
        plinthSheet: data.plinthSheet,
        crownSheet: data.crownSheet,
        crownProfile: projectStyle.crownProfile,
        plinthProfile: projectStyle.plinthProfile,
        hardwareList: selectedProject ? hardwareRows(selectedProject.layout, bodyThickness, data.hardware.rules, data.hardware.prices, data.handleProfile) : [],
        estimate: data.estimate,
        cnc: data.cnc,
        cncUsage,
        edgeBands: data.edgeBands,
        edgeBandIds: (selectedProject && selectedProject.edgeBandIds) || {},
        onEstimateChange: (estimate) => update('estimate', estimate),
        projectName: selectedProject ? selectedProject.name : '',
        customerName: selectedProjectCustomer ? selectedProjectCustomer.name : '',
      })
    }
    return (
      <section>
        <h2>{active.label}</h2>
        <p className="hint">این بخش در مرحله‌ی بعدی ساخته می‌شود.</p>
      </section>
    )
  }

  if (gate) {
    return (
      <DesktopLock
        startup={gate}
        onUnlocked={(record) => {
          setData((prev) => ({ ...prev, license: { ...prev.license, ...record } }))
          setGate(null)
        }}
      />
    )
  }

  return (
    <div className={`layout${navCollapsed ? ' nav-collapsed' : ''}`}>
      <aside className={`sidebar${navCollapsed ? ' collapsed' : ''}`}>
        <div className="brand">
          <span className="brand-mark">
            <img src={logoUrl} alt="چیدمان" />
          </span>
          <span className="brand-text">
            <h1>چیدمان</h1>
            <em>طراحی و تولید کابینت · نسخه {packageInfo.version}</em>
          </span>
        </div>

        <button
          type="button"
          className={`license-chip ${license.status === 'active' ? 'ok' : license.status === 'soon' ? 'warn' : 'bad'}`}
          onClick={() => setActiveId('account')}
          title="حساب کاربری و لایسنس"
        >
          <span className="chip-dot" />
          <span className="chip-body">
            <strong>{license.businessName || 'حساب کاربری'}</strong>
            <span>
              {license.days === null
                ? 'بدون لایسنس'
                : license.days < 0
                  ? 'لایسنس منقضی شده'
                  : `${license.days} روز اعتبار`}
            </span>
          </span>
        </button>

        <nav className="nav">
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.title}>
              <span className="nav-label">{group.title}</span>
              {group.items.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={s.id === activeId ? 'nav-item active' : 'nav-item'}
                  onClick={() => setActiveId(s.id)}
                  title={s.label}
                >
                  <Icon name={s.icon} size={17} />
                  <span>{s.label}</span>
                  {!s.ready && <span className="badge">به‌زودی</span>}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-foot">
          <ThemeSwitch />
        </div>
      </aside>

      <div className="main-col">
        <header className="topbar">
          <button
            type="button"
            className={`nav-toggle no-print${navCollapsed ? ' is-collapsed' : ''}`}
            onClick={() => setNavCollapsed((v) => !v)}
            title={navCollapsed ? 'باز کردن منوی کناری' : 'بستن و کوچک کردن منوی کناری'}
            aria-label={navCollapsed ? 'باز کردن منوی کناری' : 'بستن منوی کناری'}
            aria-expanded={!navCollapsed}
          >
            <Icon name="panel" size={16} />
          </button>
          <div className="topbar-main">
            <h2 className="section-title">{active.label}</h2>
            {selectedProject && (
              <span className="project-chip" title={`پروژه: ${selectedProject.name}`}>
                <Icon name="plan" size={14} />
                <b>{selectedProject.name}</b>
                <i>·</i>
                <i>{selectedProjectCustomer ? selectedProjectCustomer.name : 'بدون مشتری'}</i>
              </span>
            )}
          </div>
          <div className="topbar-status no-print">
            <div className="history-tools" role="group" aria-label="تاریخچه‌ی تغییرات">
              <button
                type="button"
                onClick={undo}
                disabled={historyInfo.undo === 0}
                title="بازگردانی آخرین تغییر (Ctrl+Z)"
                aria-label="بازگردانی آخرین تغییر"
              >
                <Icon name="undo" size={15} />
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={historyInfo.redo === 0}
                title="تکرار تغییر بازگردانی‌شده (Ctrl+Shift+Z)"
                aria-label="تکرار تغییر"
              >
                <Icon name="redo" size={15} />
              </button>
            </div>
            <span
              className={`save-chip${saveStatus.error ? ' is-error' : saveStatus.pending ? ' is-saving' : ''}`}
              title={
                saveStatus.error
                  ? `ذخیره نشد: ${saveStatus.error}`
                  : saveStatus.desktop
                    ? 'داده‌ها روی فایل این دستگاه ذخیره می‌شود'
                    : 'داده‌ها در حافظه‌ی همین مرورگر ذخیره می‌شود'
              }
            >
              <Icon name={saveStatus.error ? 'alert' : 'check'} size={13} />
              {saveStatus.error
                ? 'ذخیره نشد'
                : saveStatus.pending
                  ? 'در حال ذخیره…'
                  : saveStatus.savedAt
                    ? `ذخیره ${clockText(saveStatus.savedAt)}`
                    : 'آماده'}
            </span>
          </div>
          {selectedProject && (
            <div className="topbar-actions no-print">
              <button type="button" onClick={copyCurrentProject}>
                <Icon name="copy" size={15} />
                کپی این پروژه
              </button>
              <button
                type="button"
                className={copyForm && copyForm.sourceId === selectedProjectId ? 'primary' : ''}
                onClick={() =>
                  setCopyForm((prev) =>
                    prev && prev.sourceId === selectedProjectId
                      ? null
                      : {
                          sourceId: selectedProjectId,
                          customerId: selectedProject.customerId,
                          name: `${selectedProject.name} (کپی)`,
                        },
                  )
                }
              >
                <Icon name="userPlus" size={15} />
                کپی برای مشتری دیگر
              </button>
            </div>
          )}
        </header>

        <main className="content">
          {/* اگر رندر یک بخش خطا بدهد، پیام خوانا نشان داده می‌شود و برنامه از کار نمی‌افتد؛
              با عوض کردن بخش، خطا هم پاک می‌شود */}
          <ErrorBoundary key={activeId} title="این بخش نمایش داده نشد">
            {renderSection()}
          </ErrorBoundary>
        </main>
      </div>
      {toast && (
        <div className={`toast no-print${toast.kind === 'error' ? ' is-error' : ''}`} role="status">
          <Icon name={toast.kind === 'error' ? 'alert' : 'check'} size={15} />
          <span>{toast.text}</span>
        </div>
      )}
      {updateStatus && updateStatus.type !== 'error' && (
        <div className="update-modal-backdrop no-print" role="dialog" aria-modal="true" aria-label="به‌روزرسانی برنامه">
          <div className="update-modal" dir="rtl">
            <div className={`update-icon is-${updateStatus.type}`}>
              <Icon name={updateStatus.type === 'downloaded' ? 'check' : updateStatus.type === 'downloading' ? 'download' : 'refresh'} size={28} />
            </div>
            <div className="update-copy">
              <span className="update-kicker">به‌روزرسانی چیدمان</span>
              <h3>{updateStatus.type === 'available' ? 'نسخه‌ی تازه آماده است' : updateStatus.type === 'downloaded' ? 'آپدیت با موفقیت دانلود شد' : 'در حال دریافت نسخه‌ی جدید'}</h3>
              <p>{updateStatus.type === 'available' ? `نسخه‌ی ${updateStatus.version} آماده‌ی دانلود است. اطلاعات و پروژه‌های شما حفظ می‌شوند.` : updateStatus.type === 'downloaded' ? `نسخه‌ی ${updateStatus.version} آماده‌ی نصب است.` : 'لطفاً تا پایان دانلود پنجره را نبندید.'}</p>
            </div>
            {updateStatus.type === 'downloading' && (
              <div className="update-progress-wrap">
                <div className="update-progress-label"><span>پیشرفت دانلود</span><b>{updateStatus.percent || 0}%</b></div>
                <div className="update-progress"><span style={{ width: `${Math.max(0, Math.min(100, updateStatus.percent || 0))}%` }} /></div>
              </div>
            )}
            <div className="update-actions">
              {updateStatus.type === 'available' && <button type="button" className="primary update-primary" onClick={startUpdateDownload}><Icon name="download" size={17} /> دانلود و نصب</button>}
              {updateStatus.type === 'downloaded' && <button type="button" className="primary update-primary" onClick={installUpdate}><Icon name="refresh" size={17} /> نصب و راه‌اندازی مجدد</button>}
              {updateStatus.type === 'available' && <button type="button" className="update-later" onClick={() => setUpdateStatus(null)}>بعداً</button>}
            </div>
          </div>
        </div>
      )}
      {updateStatus?.type === 'error' && (
        <div className="toast no-print is-error" role="alert"><Icon name="alert" size={15} /><span>{updateStatus.message || 'دانلود آپدیت انجام نشد.'}</span><button type="button" onClick={() => setUpdateStatus(null)}>بستن</button></div>
      )}
    </div>
  )
}
