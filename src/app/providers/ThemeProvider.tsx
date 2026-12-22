import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  isThemePreference,
  SYSTEM_PREFERENCE,
  THEME_STORAGE_KEY,
} from '../../theme/theme'
import type { ResolvedTheme, ThemePreference } from '../../theme/theme'
import { ThemeContext } from './themeContext'
import type { ThemeContextValue } from './themeContext'

function getStoredPreference(): ThemePreference {
  if (typeof window === 'undefined') return SYSTEM_PREFERENCE
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    return isThemePreference(stored) ? stored : SYSTEM_PREFERENCE
  } catch {
    return SYSTEM_PREFERENCE
  }
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'light'
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(getStoredPreference)
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(getSystemTheme)

  const resolvedTheme: ResolvedTheme = theme === SYSTEM_PREFERENCE ? systemTheme : theme

  // Keep system mode live when the OS preference changes.
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light')
    }
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  // Apply the resolved theme to the single root element used by every layout/route.
  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', resolvedTheme === 'dark')
    root.style.colorScheme = resolvedTheme
    root.dataset.theme = theme
  }, [resolvedTheme, theme])

  const setTheme = useCallback((preference: ThemePreference) => {
    setThemeState(preference)
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference)
    } catch {
      // Storage can be unavailable (private mode / blocked cookies); theme still works in-memory.
    }
  }, [])

  const value = useMemo<ThemeContextValue>(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
