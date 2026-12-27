'use client'

import { MoonStars, Sun } from '@phosphor-icons/react'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

type Mode = 'dark' | 'light'
const key = 'tm:theme'
const ThemeContext = createContext<{ mode: Mode; switchMode: () => void } | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>('light')
  function apply(value: Mode) {
    document.documentElement.dataset.theme = value
    setMode(value)
  }
  useEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)')
    function sync() {
      let saved
      try { saved = localStorage.getItem(key) } catch { /* System preference is still available. */ }
      apply(saved === 'dark' || saved === 'light' ? saved : system.matches ? 'dark' : 'light')
    }
    function changed(event: StorageEvent) {
      if (!event.key || event.key === key) sync()
    }
    sync()
    system.addEventListener('change', sync)
    window.addEventListener('storage', changed)
    return () => {
      system.removeEventListener('change', sync)
      window.removeEventListener('storage', changed)
    }
  }, [])
  function switchMode() {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    apply(next)
    try { localStorage.setItem(key, next) } catch { /* Keep the change for this tab. */ }
  }
  return <ThemeContext.Provider value={{ mode, switchMode }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const value = useContext(ThemeContext)
  if (!value) throw Error('يلزم تهيئة مظهر المنصة.')
  return value
}

export function ThemeToggle() {
  const { mode, switchMode } = useTheme()
  const dark = mode === 'dark'
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label="الوضع الداكن"
      aria-pressed={dark}
      title={dark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
      onClick={switchMode}
    >
      <MoonStars size={21} weight="duotone" className="theme-moon" aria-hidden />
      <Sun size={22} weight="duotone" className="theme-sun" aria-hidden />
    </button>
  )
}
