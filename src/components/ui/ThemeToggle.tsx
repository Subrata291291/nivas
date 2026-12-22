import { useTheme } from '../../app/providers/themeContext'
import { cx } from '../../lib/cx'
import type { ThemePreference } from '../../theme/theme'

const OPTIONS: ReadonlyArray<{
  value: ThemePreference
  label: string
  icon: string
}> = [
  { value: 'light', label: 'Light', icon: 'light_mode' },
  { value: 'dark', label: 'Dark', icon: 'dark_mode' },
  { value: 'system', label: 'System', icon: 'computer' },
]

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()

  return (
    <fieldset className={cx('m-0 border-0 p-0', className)}>
      <legend className="sr-only">Color theme</legend>
      <div className="inline-flex items-center gap-0.5 rounded border border-border bg-input p-0.5">
        {OPTIONS.map((option) => {
          const active = theme === option.value
          return (
            <label
              key={option.value}
              title={`${option.label} theme`}
              className={cx(
                'flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm transition-colors duration-state-change ease-state-change',
                'focus-within:outline focus-within:outline-2 focus-within:outline-offset-1 focus-within:outline-brand',
                active ? 'bg-brand text-on-brand' : 'text-muted hover:bg-surface-low hover:text-content',
              )}
            >
              <input
                type="radio"
                name="nivas-theme"
                value={option.value}
                checked={active}
                onChange={() => setTheme(option.value)}
                className="sr-only"
              />
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {option.icon}
              </span>
              <span className="sr-only">{option.label} theme</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
