// پل امن بین پوسته‌ی دسکتاپ و React (contextIsolation فعال، بدون دسترسی به Node در صفحه)
const { contextBridge, ipcRenderer } = require('electron')

function argValue(prefix) {
  const hit = process.argv.find((arg) => arg.startsWith(prefix))
  return hit ? hit.slice(prefix.length) : null
}

// وضعیت لایسنس در شروع برنامه که فرایند اصلی آماده کرده است (همگام، بدون پرش صفحه)
let startup = { locked: false, mode: 'unknown' }
try {
  const raw = argValue('--cabinet-startup=')
  if (raw) startup = JSON.parse(decodeURIComponent(raw))
} catch {
  startup = { locked: false, mode: 'unknown' }
}

contextBridge.exposeInMainWorld('cabinetDesktop', {
  isDesktop: true,
  platform: process.platform,
  startup,
  info: () => ipcRenderer.invoke('app:info'),
  activate: (serverUrl, key) => ipcRenderer.invoke('license:activate', { serverUrl, key }),
  state: () => ipcRenderer.invoke('license:state'),
  clear: () => ipcRenderer.invoke('license:clear'),
  sync: (record) => ipcRenderer.invoke('license:sync', record),
  checkUpdates: () => ipcRenderer.invoke('update:check'),
  downloadUpdate: () => ipcRenderer.invoke('update:download'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  // ذخیره‌سازی داده روی دیسک (فایل JSON در پوشه‌ی کاربر) + بکاپ/بازیابی/PDF
  store: {
    // خواندن همگام در شروع برنامه؛ داده کوچک است و فقط یک بار خوانده می‌شود
    readSync: () => ipcRenderer.sendSync('store:read'),
    write: (json) => ipcRenderer.invoke('store:write', json),
    list: () => ipcRenderer.invoke('store:list'),
    restore: (name) => ipcRenderer.invoke('store:restore', name),
    backup: () => ipcRenderer.invoke('store:backup'),
    exportFile: (json) => ipcRenderer.invoke('store:export', json),
    importFile: () => ipcRenderer.invoke('store:import'),
    reveal: () => ipcRenderer.invoke('store:reveal'),
  },
  // عکس‌های کاربر (بافت چوب و عکس‌های سند طرح) به‌جای JSON در پوشه‌ی images کنار فایل داده
  // ذخیره می‌شوند؛ خواندن/نوشتن همگام است چون فقط در شروع برنامه و هنگام ذخیره‌ی عکس تازه است.
  images: {
    read: (id) => ipcRenderer.sendSync('image:read', id),
    write: (id, dataUrl) => ipcRenderer.sendSync('image:write', id, dataUrl),
    remove: (id) => ipcRenderer.invoke('image:remove', id),
  },
  pdf: (payload) => ipcRenderer.invoke('doc:pdf', payload),
  onUpdate: (callback) => {
    const handler = (_event, payload) => callback(payload)
    ipcRenderer.on('update:status', handler)
    return () => ipcRenderer.removeListener('update:status', handler)
  },
})
