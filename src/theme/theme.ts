/**
 * Theme preference types and storage key.
 * Color values live in the canonical Tailwind theme in `src/index.css`.
 */
export const THEME_STORAGE_KEY = 'nivas-theme'

export const THEME_PREFERENCES = ['light', 'dark', 'system'] as const

export type ThemePreference = (typeof THEME_PREFERENCES)[number]
export type ResolvedTheme = 'light' | 'dark'

export const SYSTEM_PREFERENCE = 'system' as const satisfies ThemePreference

export function isThemePreference(value: string | null): value is ThemePreference {
  return value !== null && (THEME_PREFERENCES as readonly string[]).includes(value)
}
