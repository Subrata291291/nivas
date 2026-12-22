import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  SELLER_LEADS,
  SELLER_PAYMENTS,
  SELLER_PLANS,
  SELLER_PROFILE,
  SELLER_PROPERTIES,
} from '../../data/sellerBrokerDashboard'
import type { SellerModuleId } from '../../data/sellerBrokerDashboard'
import {
  DemoNote,
  NoOpButton,
  Panel,
  SELLER_CARD,
  SELLER_TABLE_HEAD,
  StatusBadge,
} from './sellerDashboardShared'

const INPUT_CLASS =
  'rounded border border-border bg-surface-lowest px-3.5 py-2 text-body-md text-content'

function EditPropertyModal({
  title,
  onClose,
}: {
  title: string
  onClose: () => void
}) {
  const [value, setValue] = useState<string>(title)

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    onClose()
  }

  return (
    <div
      id="seller-edit-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-edit-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-content/40 p-4"
    >
      <div className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-border bg-surface-lowest p-6 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <h2 id="seller-edit-modal-title" className="font-title text-title-lg text-content">
            Edit property
          </h2>
          <button
            type="button"
            id="seller-close-edit-modal"
            aria-label="Close"
            onClick={onClose}
            className="flex size-8 items-center justify-center rounded-full text-muted hover:bg-surface-low"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              close
            </span>
          </button>
        </div>
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Property title</span>
            <input
              id="seller-edit-title"
              type="text"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Price (INR ₹)</span>
            <input
              type="text"
              defaultValue="₹4.65 Cr"
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </label>
          <DemoNote>Local preview only — no listing is changed.</DemoNote>
          <button
            type="submit"
            id="seller-save-edit-modal"
            title="Demo only — no listing is changed"
            className="mt-2 rounded bg-brand px-5 py-2.5 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover"
          >
            Save changes
          </button>
        </form>
      </div>
    </div>
  )
}

function PropertiesPanel({ onJump }: { onJump: (id: SellerModuleId) => void }) {
  const [editingTitle, setEditingTitle] = useState<string | null>(null)

  return (
    <Panel
      id="properties"
      title="My properties (11)"
      description="8 Active · 2 Pending Review · 1 Rejected"
      action={
        <button
          type="button"
          onClick={() => onJump('add-property')}
          className="rounded bg-brand px-4 py-2 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover"
        >
          Add property
        </button>
      }
      note="Demo listing actions are preview-only; Edit opens a local modal and saves nothing."
    >
      <div className={`${SELLER_CARD} overflow-x-auto`}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className={SELLER_TABLE_HEAD}>
              <th className="px-5 py-3">Property</th>
              <th className="px-5 py-3">Price</th>
              <th className="px-5 py-3">Approval status</th>
              <th className="px-5 py-3">Visibility</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-body-md">
            {SELLER_PROPERTIES.map((property) => (
              <tr key={property.title}>
                <td className="px-5 py-4">
                  <p className="font-title text-title-sm text-content">{property.title}</p>
                  <p className="text-body-sm text-muted">{property.detail}</p>
                </td>
                <td className="px-5 py-4 font-title text-title-sm tabular-nums">
                  {property.price}
                </td>
                <td className="px-5 py-4">
                  <StatusBadge tone={property.tone}>{property.status}</StatusBadge>
                </td>
                <td className="px-5 py-4 text-body-sm text-muted">{property.visibility}</td>
                <td className="px-5 py-4 text-right">
                  <button
                    type="button"
                    data-title={property.title}
                    title="Demo only — opens a local preview modal"
                    onClick={() => setEditingTitle(property.title)}
                    className="font-label text-label-md text-brand hover:underline"
                  >
                    {property.action}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editingTitle ? (
        <EditPropertyModal
          key={editingTitle}
          title={editingTitle}
          onClose={() => setEditingTitle(null)}
        />
      ) : null}
    </Panel>
  )
}

function AddPropertyPanel() {
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
  }

  return (
    <Panel
      id="add-property"
      title="Add new property"
      description="Submit listing details for demo verification. Exact unit numbers stay hidden publicly."
      note="Demo form — submission does not create a listing or upload any document."
    >
      <form
        onSubmit={onSubmit}
        className={`${SELLER_CARD} flex max-w-3xl flex-col gap-4 p-6`}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Listing title</span>
            <input
              id="seller-add-title"
              type="text"
              placeholder="e.g., Demo 3 BHK Residence"
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Transaction type</span>
            <select id="seller-add-transaction" className={INPUT_CLASS} defaultValue="For Sale">
              <option>For Sale</option>
              <option>For Rent</option>
            </select>
          </label>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">City</span>
            <select id="seller-add-city" className={INPUT_CLASS} defaultValue="Demo City A">
              <option>Demo City A</option>
              <option>Demo City B</option>
              <option>Demo City C</option>
              <option>Demo City D</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Public locality &amp; landmark</span>
            <input
              id="seller-add-locality"
              type="text"
              placeholder="Demo District A · Near Demo Landmark"
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Price (INR ₹)</span>
            <input
              id="seller-add-price"
              type="text"
              placeholder="₹4,65,00,000"
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </label>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Carpet area (sq. ft.)</span>
            <input
              id="seller-add-area"
              type="number"
              placeholder="1680"
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Bedrooms (BHK)</span>
            <select id="seller-add-bedrooms" className={INPUT_CLASS} defaultValue="3 BHK">
              <option>3 BHK</option>
              <option>2 BHK</option>
              <option>4 BHK</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-content">Demo registration ID</span>
            <input
              id="seller-add-registration"
              type="text"
              placeholder="DEMO-REG-0001"
              className={`${INPUT_CLASS} font-mono`}
            />
          </label>
        </div>
        <div className="pt-2">
          <NoOpButton id="seller-submit-property" variant="primary">
            Submit for approval
          </NoOpButton>
        </div>
      </form>
    </Panel>
  )
}

function LeadsPanel() {
  return (
    <Panel
      id="leads"
      title="Buyer leads &amp; contact requests"
      description="46 total inquiries · 19 qualified demo buyer leads."
      note="Demo lead actions do not confirm visits or unlock any real contact details."
    >
      <div className={`${SELLER_CARD} overflow-x-auto`}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className={SELLER_TABLE_HEAD}>
              <th className="px-5 py-3">Buyer</th>
              <th className="px-5 py-3">Property</th>
              <th className="px-5 py-3">Request type</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-body-md">
            {SELLER_LEADS.map((lead) => (
              <tr key={lead.buyer}>
                <td className="px-5 py-4">
                  <p className="font-title text-title-sm text-content">{lead.buyer}</p>
                  <p className="text-body-sm text-muted">{lead.budget}</p>
                </td>
                <td className="px-5 py-4 text-body-sm">{lead.property}</td>
                <td className="px-5 py-4 text-body-sm">{lead.request}</td>
                <td className="px-5 py-4">
                  <StatusBadge tone={lead.tone}>{lead.status}</StatusBadge>
                </td>
                <td className="px-5 py-4 text-right">
                  <NoOpButton variant="text">{lead.action}</NoOpButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

function PlansPanel() {
  return (
    <Panel
      id="plans"
      title="Subscription &amp; featured listing plans"
      description="Active plan: Pro Agency (₹9,999/month) · 2 demo featured listing credits remaining."
      note="Plan controls are preview-only; no purchase, upgrade, or billing action is connected."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {SELLER_PLANS.map((plan) => (
          <div
            key={plan.title}
            className={`${SELLER_CARD} flex flex-col gap-3 p-5 ${
              plan.current ? 'border-2 border-brand' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-title text-title-lg text-content">{plan.title}</h2>
              {plan.current ? (
                <StatusBadge tone="success" compact>
                  Current
                </StatusBadge>
              ) : null}
            </div>
            <p className="font-headline text-headline-md tabular-nums text-content">
              {plan.price} <span className="font-body text-body-sm text-muted">{plan.unit}</span>
            </p>
            <p className="text-body-sm text-muted">{plan.description}</p>
            <div className="mt-auto pt-2">
              <NoOpButton variant={plan.variant === 'disabled' ? 'disabled' : plan.variant}>
                {plan.action}
              </NoOpButton>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function PaymentsPanel() {
  return (
    <Panel
      id="payments"
      title="Payment history"
      description="Sample billing records for demo subscriptions, featured listings, and lead packs."
      note="All invoices are synthetic; no payment gateway or billing record is connected."
    >
      <div className={`${SELLER_CARD} overflow-x-auto`}>
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className={SELLER_TABLE_HEAD}>
              <th className="px-5 py-3">Invoice ID</th>
              <th className="px-5 py-3">Description</th>
              <th className="px-5 py-3">Date</th>
              <th className="px-5 py-3">Amount</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-body-md">
            {SELLER_PAYMENTS.map((payment) => (
              <tr key={payment.id}>
                <td className="px-5 py-3.5 font-mono text-mono-sm tabular-nums">{payment.id}</td>
                <td className="px-5 py-3.5">{payment.description}</td>
                <td className="px-5 py-3.5 text-body-sm tabular-nums text-muted">{payment.date}</td>
                <td className="px-5 py-3.5 font-title text-title-sm tabular-nums">
                  {payment.amount}
                </td>
                <td className="px-5 py-3.5">
                  <StatusBadge tone={payment.tone}>{payment.status}</StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  )
}

function VerificationPanel() {
  const [agency, setAgency] = useState<string>(SELLER_PROFILE.agency)
  const [city, setCity] = useState<string>(SELLER_PROFILE.city)

  return (
    <Panel
      id="verification"
      title="Broker profile &amp; verification"
      description="Demo agency credentials and verification status."
      note="Demo profile fields are local only and are not saved to any account."
    >
      <div className={`${SELLER_CARD} flex max-w-2xl flex-col gap-4 p-6`}>
        <div className="flex items-center justify-between rounded bg-success-container p-4 text-on-success-container">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              verified_user
            </span>
            <div>
              <p className="font-title text-title-sm">Demo agency verification</p>
              <p className="text-body-sm">{SELLER_PROFILE.verification}</p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Agency name</span>
            <input
              id="seller-profile-agency"
              type="text"
              value={agency}
              onChange={(event) => setAgency(event.target.value)}
              className={INPUT_CLASS}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-content">Primary city</span>
            <input
              id="seller-profile-city"
              type="text"
              value={city}
              onChange={(event) => setCity(event.target.value)}
              className={INPUT_CLASS}
            />
          </label>
        </div>
      </div>
    </Panel>
  )
}

const PANELS: Record<Exclude<SellerModuleId, 'overview' | 'properties'>, () => ReactNode> = {
  'add-property': AddPropertyPanel,
  leads: LeadsPanel,
  plans: PlansPanel,
  payments: PaymentsPanel,
  verification: VerificationPanel,
}

export function SellerBrokerPanels({
  active,
  onJump,
}: {
  active: SellerModuleId
  onJump: (id: SellerModuleId) => void
}) {
  if (active === 'overview') return null

  if (active === 'properties') return <PropertiesPanel onJump={onJump} />

  const ActivePanel = PANELS[active]
  return <ActivePanel />
}
