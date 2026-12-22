import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { cx } from '../lib/cx'

type AccountRole = 'buyer' | 'seller' | 'broker'

type RoleOption = {
  id: AccountRole
  title: string
  description: string
  note: string
  icon: string
}

const ROLE_OPTIONS: readonly RoleOption[] = [
  {
    id: 'buyer',
    title: 'Buyer',
    description:
      'Browse verified listings, save shortlisted homes, and submit free inquiries and visit requests.',
    note: 'Free forever for buyers',
    icon: 'search',
  },
  {
    id: 'seller',
    title: 'Seller / Property Owner',
    description:
      'List residential or commercial properties with privacy-gated inquiries and featured visibility options.',
    note: 'Owner KYC required',
    icon: 'real_estate_agent',
  },
  {
    id: 'broker',
    title: 'Broker / Agent',
    description:
      'Manage multiple client listings, unlock qualified buyer leads, and subscribe to agency plans.',
    note: 'RERA registration verified',
    icon: 'badge',
  },
]

export function AccountTypeSelectionPage() {
  const navigate = useNavigate()
  const [selectedRole, setSelectedRole] = useState<AccountRole>('buyer')
  const cardRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'Choose Account Type — Nivas'
    return () => {
      document.title = previousTitle
    }
  }, [])

  const handleRoleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = index

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % ROLE_OPTIONS.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + ROLE_OPTIONS.length) % ROLE_OPTIONS.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = ROLE_OPTIONS.length - 1
    } else {
      return
    }

    event.preventDefault()
    setSelectedRole(ROLE_OPTIONS[nextIndex].id)
    cardRefs.current[nextIndex]?.focus()
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2 text-center">
        <h1 className="font-headline text-headline-lg-mobile text-content sm:text-headline-lg">
          How will you use Nivas?
        </h1>
        <p className="mx-auto max-w-xl text-body-lg text-muted">
          Select your primary account role to tailor your onboarding and dashboard experience.
        </p>
      </section>

      <div
        role="radiogroup"
        aria-label="Account type"
        className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3"
      >
        {ROLE_OPTIONS.map((option, index) => {
          const isSelected = selectedRole === option.id

          return (
            <button
              key={option.id}
              ref={(element) => {
                cardRefs.current[index] = element
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${option.title}. ${option.description} ${option.note}`}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => setSelectedRole(option.id)}
              onKeyDown={(event) => handleRoleKeyDown(event, index)}
              className={cx(
                'flex h-full flex-col gap-4 rounded-md bg-card p-5 text-left',
                'transition-colors duration-state-change ease-state-change',
                'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
                isSelected
                  ? 'border-2 border-brand shadow-sm'
                  : 'border border-border hover:border-brand',
              )}
            >
              <div className="flex items-center justify-between">
                <span
                  className={cx(
                    'flex h-10 w-10 items-center justify-center rounded',
                    isSelected ? 'bg-brand-soft text-on-brand-soft' : 'bg-surface-low text-content',
                  )}
                >
                  <span className="material-symbols-outlined text-title-lg!" aria-hidden="true">
                    {option.icon}
                  </span>
                </span>
                <span
                  className={cx(
                    'material-symbols-outlined text-title-lg!',
                    isSelected ? 'text-brand' : 'text-border',
                  )}
                  aria-hidden="true"
                >
                  {isSelected ? 'check_circle' : 'radio_button_unchecked'}
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h2 className="font-title text-title-lg text-content">{option.title}</h2>
                <p className="text-body-sm text-muted">{option.description}</p>
              </div>

              <span
                className={cx(
                  'mt-auto border-t border-border pt-3 font-label text-label-md',
                  isSelected ? 'text-brand' : 'text-muted',
                )}
              >
                {option.note}
              </span>
            </button>
          )
        })}
      </div>

      <div className="flex justify-center pt-2">
        <Button
          type="button"
          className="px-8 py-3"
          onClick={() => navigate('/auth/register')}
        >
          <span>Continue to registration</span>
          <span className="material-symbols-outlined text-title-md!" aria-hidden="true">
            arrow_forward
          </span>
        </Button>
      </div>
    </div>
  )
}
