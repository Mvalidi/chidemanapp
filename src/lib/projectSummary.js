// خلاصه‌ی محاسباتی هر پروژه (برای کاتالوگ): قطعه‌ها، چیدمان ورق‌ها، یراق و مبلغ پیش‌فاکتور.
// همان مسیری که «سند تأیید طرح» برای پروژه‌ی باز می‌رود، این‌جا برای هر پروژه‌ی دلخواه
// (بدون اینکه آن پروژه در صفحه باز باشد) دوباره حساب می‌شود.
import { generateParts, mergeParts, DEFAULT_BODY_THICKNESS } from './parts.js'
import { hardwareRows } from './hardware.js'
import { buildSheetMap } from './sheets.js'
import { nestParts } from './nesting.js'
import { estimateRows } from './estimate.js'
import { styleConfigFor } from './profiles.js'
import { cncMeters } from './cnc.js'
import { DEFAULT_BACK_GROOVE, DEFAULT_HANDLE_PROFILE, DEFAULT_FRAME_PROFILE, DEFAULT_GAPS, DEFAULT_TIES } from './storage.js'

// شیار ورق پشت: عرض شیار = ضخامت ورق پشتی همان پروژه (مثل App.backGrooveFor)
function backGrooveFor(project, data) {
  const ids = (project && project.sheetIds) || {}
  const sheet = (data.inventory || []).find((s) => s.id === ids.back)
  const thickness = Number(sheet && sheet.thickness) || DEFAULT_BACK_GROOVE.width
  return { ...DEFAULT_BACK_GROOVE, ...(data.backGroove || {}), width: thickness }
}

export function projectSummary(project, data) {
  const layout = project && project.layout
  if (!layout || !Array.isArray(layout.placements)) return null
  const ids = project.sheetIds || {}
  const inventory = data.inventory || []
  const bodySheet = inventory.find((s) => s.id === ids.body) || null
  const facadeSheet = inventory.find((s) => s.id === ids.facade) || null
  const thickness = bodySheet ? Number(bodySheet.thickness) || DEFAULT_BODY_THICKNESS : DEFAULT_BODY_THICKNESS
  const { crownProfile, plinthProfile, doorDecor } = styleConfigFor(project, data)
  const fresh = generateParts(
    layout,
    thickness,
    data.countertop,
    data.plinthSheet,
    data.crownSheet,
    data.gaps || DEFAULT_GAPS,
    data.ties || DEFAULT_TIES,
    backGrooveFor(project, data),
    data.handleProfile || DEFAULT_HANDLE_PROFILE,
    data.frameProfile || DEFAULT_FRAME_PROFILE,
    crownProfile,
    plinthProfile,
    doorDecor,
  )
  const parts = mergeParts(project.parts || [], fresh)
  const sheetMap = buildSheetMap(inventory, ids, data.cutRules)
  const hardware = data.hardware || {}
  const hardwareList = hardwareRows(layout, thickness, hardware.rules || {}, hardware.prices || {}, data.handleProfile || DEFAULT_HANDLE_PROFILE)
  const nest = nestParts(parts, sheetMap)
  let total = null
  try {
    const calc = estimateRows({
      layout,
      parts,
      sheetMap,
      countertop: data.countertop,
      plinthSheet: data.plinthSheet,
      crownSheet: data.crownSheet,
      crownProfile,
      plinthProfile,
      hardwareList,
      estimate: data.estimate,
      cnc: data.cnc,
      cncUsage: cncMeters(layout, thickness),
      edgeBands: data.edgeBands || [],
      edgeBandIds: project.edgeBandIds || {},
    })
    total = calc && calc.total !== undefined ? calc.total : null
  } catch {
    total = null
  }
  const facadeColor = (facadeSheet && facadeSheet.color) || ''
  return {
    parts,
    nest,
    total,
    sheetNames: [bodySheet && bodySheet.name, facadeSheet && facadeSheet.name].filter(Boolean),
    facadeColor,
    bodyColor: (bodySheet && bodySheet.color) || '',
    thickness,
    crownProfile,
    plinthProfile,
    doorDecor,
    backGroove: backGrooveFor(project, data),
  }
}
