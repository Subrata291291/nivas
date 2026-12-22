import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  BUYER_INQUIRIES,
  BUYER_NOTIFICATIONS,
  BUYER_PROFILE,
  CONTACT_REQUESTS,
  SAVED_PROPERTIES,
  VISIT_REQUESTS,
} from '../../data/buyerDashboard'
import type { BuyerModuleId } from '../../data/buyerDashboard'
import {
  BUYER_CARD,
  DemoNote,
  NoOpButton,
  StatusBadge,
} from './buyerDashboardShared'

function Panel({
  id,
  title,
  description,
  action,
  children,
  note,
}: {
  id: BuyerModuleId
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  note?: string
}) {
  return (
    <section
      id={`buyer-panel-${id}`}
      role="tabpanel"
      aria-labelledby={`buyer-tab-${id}`}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-headline-md text-content">{title}</h1>
          {description ? <p className="mt-0.5 text-body-md text-muted">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
      {note ? <DemoNote>{note}</DemoNote> : null}
    </section>
  )
}

function EmptyState({
  icon,
  title,
  description,
  linkLabel,
  testId,
}: {
  icon: string
  title: string
  description: string
  linkLabel: string
  testId: string
}) {
  return (
    <div
      id={testId}
      className={`${BUYER_CARD} flex flex-col items-center gap-4 p-12 text-center`}
    >
      <span className="flex size-12 items-center justify-center rounded-full bg-surface-low text-muted">
        <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
          {icon}
        </span>
      </span>
      <div className="flex max-w-md flex-col gap-1">
        <h2 className="font-headline text-headline-sm text-content">{title}</h2>
        <p className="text-body-md text-muted">{description}</p>
      </div>
      <Link
        to="/properties"
        className="rounded bg-brand px-5 py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover"
      >
        {linkLabel}
      </Link>
    </div>
  )
}

function SavedPanel() {
  const [showEmpty, setShowEmpty] = useState(false)

  return (
    <Panel
      id="saved"
      title="Saved properties (4)"
      description="Compare shortlisted homes and request private visits."
      action={
        <button
          type="button"
          id="buyer-toggle-saved-empty"
          onClick={() => setShowEmpty((value) => !value)}
          className="rounded border border-border bg-surface-lowest px-3.5 py-2 font-label text-label-md text-muted transition-colors duration-state-change hover:text-content"
        >
          {showEmpty ? 'Show saved properties' : 'Preview empty state'}
        </button>
      }
      note="Demo saved cards are preview-only; Remove does not delete a record."
    >
      {showEmpty ? (
        <EmptyState
          icon="favorite_border"
          title="No saved properties yet"
          description="Tap the heart icon on any verified listing to shortlist homes and compare them here."
          linkLabel="Browse verified listings"
          testId="buyer-saved-empty"
        />
      ) : (
        <div id="buyer-saved-grid" className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {SAVED_PROPERTIES.map((property) => (
            <article key={property.id} className={`${BUYER_CARD} flex flex-col overflow-hidden`}>
              <img
                src={property.image}
                alt={property.alt}
                className="aspect-[16/10] w-full object-cover"
              />
              <div className="flex flex-col gap-2 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-headline text-headline-sm tabular-nums text-content">
                    {property.price}
                  </p>
                  <span className="font-label text-label-md text-brand">{property.saved}</span>
                </div>
                <h2 className="font-title text-title-md text-content">{property.title}</h2>
                <p className="text-body-sm text-muted">{property.detail}</p>
                <div className="mt-2 flex items-center justify-between gap-3 border-t border-border pt-3">
                  <Link
                    to="/properties/sea-breeze-residence"
                    className="text-label-md font-label text-brand hover:underline"
                  >
                    View details
                  </Link>
                  <NoOpButton variant="text">Remove</NoOpButton>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </Panel>
  )
}

function InquiriesPanel() {
  const [showEmpty, setShowEmpty] = useState(false)

  return (
    <Panel
      id="inquiries"
      title="My inquiries (3)"
      description="All property questions and visit inquiries submitted from your account."
      action={
        <button
          type="button"
          id="buyer-toggle-inq-empty"
          onClick={() => setShowEmpty((value) => !value)}
          className="rounded border border-border bg-surface-lowest px-3.5 py-2 font-label text-label-md text-muted transition-colors duration-state-change hover:text-content"
        >
          {showEmpty ? 'Show inquiries' : 'Preview empty state'}
        </button>
      }
      note="Demo inquiries are static preview records; no enquiry was sent."
    >
      {showEmpty ? (
        <EmptyState
          icon="chat_bubble_outline"
          title="No inquiries submitted yet"
          description="Send a free inquiry on any property page to request verified seller contact or schedule a visit."
          linkLabel="Explore properties"
          testId="buyer-inq-empty"
        />
      ) : (
        <div id="buyer-inq-list" className="flex flex-col gap-3">
          {BUYER_INQUIRIES.map((inquiry) => (
            <div
              key={inquiry.title}
              className={`${BUYER_CARD} flex flex-wrap items-center justify-between gap-4 p-5`}
            >
              <div>
                <h2 className="font-title text-title-md text-content">{inquiry.title}</h2>
                <p className="mt-1 text-body-sm text-muted">{inquiry.text}</p>
              </div>
              <StatusBadge tone={inquiry.tone}>{inquiry.status}</StatusBadge>
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}

function ContactsPanel() {
  return (
    <Panel
      id="contacts"
      title="Contact requests"
      description="Privacy-protected introductions approved by verified sellers and brokers."
      note="Demo introductions only; no messaging or contact action is connected."
    >
      <div className={`${BUYER_CARD} divide-y divide-border`}>
        {CONTACT_REQUESTS.map((request) => (
          <div key={request.name} className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-title text-title-md text-content">{request.name}</p>
              <p className="text-body-sm text-muted">{request.detail}</p>
            </div>
            <StatusBadge tone={request.tone}>{request.status}</StatusBadge>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function VisitsPanel() {
  return (
    <Panel
      id="visits"
      title="Property visit requests"
      description="Exact building and unit details are unlocked 2 hours before confirmed visits."
      note="Demo visit actions do not reschedule or cancel anything."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {VISIT_REQUESTS.map((visit) => (
          <div key={visit.time} className={`${BUYER_CARD} flex flex-col gap-3 p-5`}>
            <div className="flex items-center justify-between gap-3">
              <span className="font-label text-label-md tabular-nums text-brand">{visit.time}</span>
              <StatusBadge tone={visit.tone}>{visit.status}</StatusBadge>
            </div>
            <h2 className="font-title text-title-md text-content">{visit.title}</h2>
            <p className="text-body-sm text-muted">{visit.detail}</p>
            <div className="flex items-center gap-3 border-t border-border pt-3">
              <NoOpButton>Reschedule</NoOpButton>
              <NoOpButton variant="danger">Cancel visit</NoOpButton>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function NotificationsPanel() {
  return (
    <Panel
      id="notifications"
      title="Notifications"
      description="Updates on your inquiries, visit confirmations, and shortlisted listings."
      note="Demo notifications only; nothing is marked as read or sent."
    >
      <div className={`${BUYER_CARD} divide-y divide-border`}>
        {BUYER_NOTIFICATIONS.map((notification) => (
          <div key={notification.title} className="flex items-start gap-3 p-5">
            <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-brand" aria-hidden="true" />
            <div>
              <p className="font-title text-title-sm text-content">{notification.title}</p>
              <p className="mt-0.5 text-body-sm text-muted">{notification.text}</p>
              <span className="mt-1 block text-body-sm text-muted">{notification.time}</span>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function ProfilePanel() {
  const [name, setName] = useState<string>(BUYER_PROFILE.name)
  const [email, setEmail] = useState<string>(BUYER_PROFILE.email)
  const [cities, setCities] = useState<string>(BUYER_PROFILE.cities)
  const [budget, setBudget] = useState<string>(BUYER_PROFILE.budget)

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
  }

  return (
    <Panel
      id="profile"
      title="Profile settings"
      description="Manage your contact details and city search preferences."
      note="Demo form — edits are local only and are not saved to any account."
    >
      <form
        onSubmit={onSubmit}
        className={`${BUYER_CARD} flex max-w-2xl flex-col gap-4 p-6`}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Full name</span>
            <input
              id="buyer-profile-name"
              type="text"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="rounded border border-border bg-surface-lowest px-3.5 py-2 text-body-md text-content"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Email address</span>
            <input
              id="buyer-profile-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="rounded border border-border bg-surface-lowest px-3.5 py-2 text-body-md text-content"
            />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Preferred cities</span>
            <input
              id="buyer-profile-cities"
              type="text"
              value={cities}
              onChange={(event) => setCities(event.target.value)}
              className="rounded border border-border bg-surface-lowest px-3.5 py-2 text-body-md text-content"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Target budget</span>
            <select
              id="buyer-profile-budget"
              value={budget}
              onChange={(event) => setBudget(event.target.value)}
              className="rounded border border-border bg-surface-lowest px-3.5 py-2 text-body-md text-content"
            >
              <option>₹2 Cr – ₹5 Cr</option>
              <option>₹75 L – ₹2 Cr</option>
              <option>₹5 Cr+</option>
            </select>
          </label>
        </div>
        <div className="pt-2">
          <button
            type="submit"
            title="Demo only — preferences are not saved"
            className="rounded bg-brand px-5 py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover"
          >
            Save preferences
          </button>
        </div>
      </form>
    </Panel>
  )
}

const PANELS: Record<Exclude<BuyerModuleId, 'overview'>, () => ReactNode> = {
  saved: SavedPanel,
  inquiries: InquiriesPanel,
  contacts: ContactsPanel,
  visits: VisitsPanel,
  notifications: NotificationsPanel,
  profile: ProfilePanel,
}

export function BuyerDashboardPanels({ active }: { active: BuyerModuleId }) {
  if (active === 'overview') return null

  const ActivePanel = PANELS[active]
  return <ActivePanel />
}
