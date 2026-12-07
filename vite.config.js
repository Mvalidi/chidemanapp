import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // مسیر نسبی: هم برای وب و هم برای بارگذاری dist داخل Electron (loadFile) کار می‌کند
  base: './',
})
