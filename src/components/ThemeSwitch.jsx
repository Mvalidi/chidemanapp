import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'
import { readTheme, applyTheme, saveTheme } from '../lib/theme.js'

// سوییچ تم تیره/روشن در نوار کنار؛ انتخاب در همین دستگاه ذخیره می‌شود
export default function ThemeSwitch() {
  const [theme, setTheme] = useState(() => readTheme())

  useEffect(() => {
    applyTheme(theme)
    saveTheme(theme)
  }, [theme])

  const next = theme === 'light' ? 'dark' : 'light'
  return (
    <button
      type="button"
      className="theme-switch"
      onClick={() => setTheme(next)}
      title={next === 'light' ? 'روشن‌کردن محیط' : 'تیره‌کردن محیط'}
      aria-label={next === 'light' ? 'تغییر به تم روشن' : 'تغییر به تم تیره'}
    >
      <Icon name={theme === 'light' ? 'sun' : 'moon'} size={15} />
      {theme === 'light' ? 'محیط روشن' : 'محیط تیره'}
      <span className="switch-track">
        <span className="switch-thumb" />
      </span>
    </button>
  )
}
