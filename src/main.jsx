import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { readTheme, applyTheme } from './lib/theme.js'
import '@fontsource-variable/vazirmatn'
import './index.css'
import App from './App.jsx'

// تم انتخاب‌شده پیش از رندر اعمال می‌شود تا لحظه‌ای صفحه با تم اشتباه دیده نشود
applyTheme(readTheme())

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
