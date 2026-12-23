import { createContext, useContext } from 'react'
import type { ResolvedTheme, ThemePreference } from '../../theme/theme'

export type ThemeContextValue = {
  /** The user's stored preference: light, dark, or system. */
  theme: ThemePreference
  /** The theme actually applied to the document. */
  resolvedTheme: ResolvedTheme
  setTheme: (preference: ThemePreference) => void
}

export const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used inside ThemeProvider')
  }
  return context
}
