// اجرای هم‌زمان Vite و الکترون برای تست لوکال نسخه‌ی دسکتاپ.
// استفاده: npm run desktop:dev  (پنجره‌ی برنامه با hot reload باز می‌شود)
import { spawn } from 'node:child_process'

// پورت جدا از `npm run dev` تا با سرور توسعه‌ی باز تداخل نکند
const PORT = Number(process.env.CABINET_DEV_PORT) || 5174
const url = `http://localhost:${PORT}`
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'

// --bypass-lock: ویت ۸ اگر `npm run dev` روی همین پروژه باز باشد، سرور دوم را با قفل پروسه رد می‌کند؛
// این اسکریپت عمداً پورت جدا دارد، پس قفل را دور می‌زنیم تا هر دو با هم اجرا شوند.
const vite = spawn(npx, ['vite', '--port', String(PORT), '--strictPort', '--bypass-lock'], { stdio: 'inherit' })

async function waitForServer(timeoutMs = 60000) {
  const started = Date.now()
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return true
    } catch {
      // هنوز بالا نیامده
    }
    await new Promise((resolve) => setTimeout(resolve, 400))
  }
  return false
}

const ready = await waitForServer()
if (!ready) {
  console.error(`سرور توسعه روی ${url} بالا نیامد.`)
  vite.kill()
  process.exit(1)
}

// CABINET_DEV=1 یعنی گیت لایسنس باز است (برای تست خود گیت: CABINET_FORCE_GATE=1)
const env = { ...process.env, VITE_DEV_SERVER_URL: url, CABINET_DEV: '1' }
// در ترمینال‌های داخل VS Code این متغیر ست است و الکترون را به حالت Node می‌برد
delete env.ELECTRON_RUN_AS_NODE

const electron = spawn(npx, ['electron', '.'], { stdio: 'inherit', env })

electron.on('exit', (code) => {
  vite.kill()
  process.exit(code ?? 0)
})

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    electron.kill()
    vite.kill()
    process.exit(0)
  })
}
