import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  APPROVAL_ROWS,
  BROKER_ROWS,
  BUYER_ROWS,
  CITY_INVENTORY,
  COMMISSION_ROWS,
  DEAL_ROWS,
  LEAD_ROWS,
  LISTING_PLANS,
  PAYMENT_ROWS,
  PLATFORM_SETTINGS,
  PROPERTY_ROWS,
  SELLER_ROWS,
  SUBSCRIPTION_ROWS,
} from '../../data/adminOperations'
import type { OperationModuleId } from '../../data/adminOperations'
import {
  DemoNote,
  OPERATIONS_CARD,
  OperationsActionButton,
  OperationsTable,
  StatusBadge,
} from './operationsShared'

const SELECT_CLASS =
  'rounded border border-border bg-surface-lowest px-3 py-1.5 font-label text-label-md text-content'

function Panel({
  id,
  title,
  children,
}: {
  id: OperationModuleId
  title: string
  children: ReactNode
}) {
  return (
    <section
      id={`ops-panel-${id}`}
      role="tabpanel"
      aria-labelledby={`ops-tab-${id}`}
      className="flex flex-col gap-4"
    >
      <h1 className="font-headline text-headline-md text-content">{title}</h1>
      {children}
      <DemoNote />
    </section>
  )
}

function TableCard({ children }: { children: ReactNode }) {
  return <div className={`${OPERATIONS_CARD} overflow-hidden`}>{children}</div>
}

function PropertiesPanel() {
  const [city, setCity] = useState('All Cities')
  const [status, setStatus] = useState('All Statuses')

  return (
    <Panel id="properties" title="Property Management (14,820)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Preview property city filter"
            value={city}
            onChange={(event) => setCity(event.target.value)}
            className={SELECT_CLASS}
          >
            <option>All Cities</option>
            <option>Demo City A</option>
            <option>Demo City B</option>
            <option>Demo City C</option>
          </select>
          <select
            aria-label="Preview property status filter"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className={SELECT_CLASS}
          >
            <option>All Statuses</option>
            <option>Active</option>
            <option>Pending</option>
            <option>Rejected</option>
          </select>
        </div>
      </div>

      <TableCard>
        <OperationsTable
          minWidth={760}
          headers={['ID', 'Property & Private Address', 'City', 'Price', 'Status', 'Action']}
          rows={PROPERTY_ROWS.map((item) => [
            <span key={item.id} className="font-mono text-mono-sm">
              {item.id}
            </span>,
            <div key={item.property}>
              <p className="font-title text-content">{item.property}</p>
              <p className="text-muted">{item.address}</p>
            </div>,
            item.city,
            <span key={item.price} className="font-title tabular-nums text-content">
              {item.price}
            </span>,
            <StatusBadge key={`${item.id}-status`} tone="success">
              {item.status}
            </StatusBadge>,
            <OperationsActionButton key={`${item.id}-action`} variant="text">
              Inspect
            </OperationsActionButton>,
          ])}
        />
      </TableCard>

      <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-muted">
        <span>Showing 1–2 of 14,820 properties</span>
        <div className="flex gap-1.5">
          <button type="button" disabled className="rounded border border-border bg-surface-lowest px-3 py-1 disabled:opacity-60">
            Prev
          </button>
          <button type="button" aria-disabled="true" className="rounded bg-brand px-3 py-1 font-label text-label-md text-on-brand">
            1
          </button>
          <button type="button" disabled className="rounded border border-border bg-surface-lowest px-3 py-1 disabled:opacity-60">
            Next
          </button>
        </div>
      </div>
      <DemoNote>Demo filters and pagination are preview-only; the sample rows are unchanged.</DemoNote>
    </Panel>
  )
}

function ApprovalsPanel() {
  return (
    <Panel id="approvals" title="Pending Property Approvals (38)">
      <TableCard>
        <OperationsTable
          minWidth={700}
          rightAlignedColumns={[3]}
          headers={['Listing', 'RERA ID', 'Submitted By', 'Moderation']}
          rows={APPROVAL_ROWS.map((item) => [
            <div key={item.property}>
              <p className="font-title text-content">{item.property}</p>
              <p className="text-muted">{item.address}</p>
            </div>,
            <span key={item.rera} className="font-mono text-mono-sm">
              {item.rera}
            </span>,
            item.submittedBy,
            <div key={`${item.rera}-actions`} className="flex justify-end gap-2">
              <OperationsActionButton>Approve</OperationsActionButton>
              <OperationsActionButton variant="danger">Reject</OperationsActionButton>
            </div>,
          ])}
        />
      </TableCard>
      <DemoNote>Demo moderation buttons do not change approval state.</DemoNote>
    </Panel>
  )
}

function BuyersPanel() {
  return (
    <Panel id="buyers" title="Buyer Management (48,920)">
      <TableCard>
        <OperationsTable
          minWidth={760}
          headers={['Buyer Name', 'Authorized Contact', 'Target City', 'Inquiries', 'Status']}
          rows={BUYER_ROWS.map((item) => [
            <span key={item.name} className="font-title text-content">
              {item.name}
            </span>,
            <span key={item.contact} className="break-words text-muted">
              {item.contact}
            </span>,
            item.city,
            <span key={`${item.name}-count`} className="tabular-nums">
              {item.inquiries}
            </span>,
            <StatusBadge key={`${item.name}-status`} tone="success">
              {item.status}
            </StatusBadge>,
          ])}
        />
      </TableCard>
    </Panel>
  )
}

function SellersPanel() {
  return (
    <Panel id="sellers" title="Seller / Owner Management">
      <TableCard>
        <OperationsTable
          minWidth={620}
          headers={['Owner Name', 'Private Contact', 'Listings', 'KYC Status']}
          rows={SELLER_ROWS.map((item) => [
            <span key={item.name} className="font-title text-content">
              {item.name}
            </span>,
            <span key={item.contact} className="break-words text-muted">
              {item.contact}
            </span>,
            <span key={`${item.name}-listings`} className="tabular-nums">
              {item.listings}
            </span>,
            <StatusBadge key={`${item.name}-status`} tone="success">
              {item.status}
            </StatusBadge>,
          ])}
        />
      </TableCard>
    </Panel>
  )
}

function BrokersPanel() {
  return (
    <Panel id="brokers" title="Broker & Agency Management (1,254)">
      <TableCard>
        <OperationsTable
          minWidth={720}
          headers={['Agency', 'RERA ID', 'Contact', 'Plan', 'Status']}
          rows={BROKER_ROWS.map((item) => [
            <span key={item.agency} className="font-title text-content">
              {item.agency}
            </span>,
            <span key={item.rera} className="font-mono text-mono-sm">
              {item.rera}
            </span>,
            item.contact,
            item.plan,
            <StatusBadge key={`${item.agency}-status`} tone="success">
              {item.status}
            </StatusBadge>,
          ])}
        />
      </TableCard>
    </Panel>
  )
}

function LeadsPanel() {
  return (
    <Panel id="leads" title="Lead Management (312 New · 148 Qualified)">
      <TableCard>
        <OperationsTable
          minWidth={720}
          headers={['Lead ID', 'Buyer Contact', 'Seller / Broker', 'Lead Fee', 'Status']}
          rows={LEAD_ROWS.map((item) => [
            <span key={item.id} className="font-mono text-mono-sm">
              {item.id}
            </span>,
            item.buyer,
            item.broker,
            <span key={item.fee} className="tabular-nums">
              {item.fee}
            </span>,
            <StatusBadge key={`${item.id}-status`} tone="success">
              {item.status}
            </StatusBadge>,
          ])}
        />
      </TableCard>
    </Panel>
  )
}

function DealsPanel() {
  return (
    <Panel id="deals" title="Deal Management (64 In Progress)">
      <TableCard>
        <OperationsTable
          minWidth={640}
          headers={['Deal ID', 'Property', 'Deal Value', 'Stage']}
          rows={DEAL_ROWS.map((item) => [
            <span key={item.id} className="font-mono text-mono-sm">
              {item.id}
            </span>,
            <span key={item.property} className="font-title text-content">
              {item.property}
            </span>,
            <span key={item.value} className="font-title tabular-nums text-content">
              {item.value}
            </span>,
            <StatusBadge key={`${item.id}-stage`} tone="warning">
              {item.stage}
            </StatusBadge>,
          ])}
        />
      </TableCard>
    </Panel>
  )
}

function CommissionsPanel() {
  return (
    <Panel id="commissions" title="Commission Management (Earned ₹42.8 L · Pending ₹11.4 L)">
      <TableCard>
        <OperationsTable
          minWidth={640}
          headers={['Deal ID', 'Broker', 'Fee (1%)', 'Payout Status']}
          rows={COMMISSION_ROWS.map((item) => [
            <span key={item.id} className="font-mono text-mono-sm">
              {item.id}
            </span>,
            item.broker,
            <span key={item.fee} className="font-title tabular-nums text-content">
              {item.fee}
            </span>,
            <StatusBadge key={`${item.id}-status`} tone="warning">
              {item.status}
            </StatusBadge>,
          ])}
        />
      </TableCard>
    </Panel>
  )
}

function SubscriptionsPanel() {
  return (
    <Panel id="subscriptions" title="Subscription Management">
      <TableCard>
        <OperationsTable
          minWidth={620}
          headers={['Agency', 'Plan', 'MRR', 'Renewal']}
          rows={SUBSCRIPTION_ROWS.map((item) => [
            <span key={item.agency} className="font-title text-content">
              {item.agency}
            </span>,
            item.plan,
            <span key={item.mrr} className="tabular-nums">
              {item.mrr}
            </span>,
            <span key={item.renewal} className="tabular-nums">
              {item.renewal}
            </span>,
          ])}
        />
      </TableCard>
    </Panel>
  )
}

function PlansPanel() {
  return (
    <Panel id="plans" title="Listing Plans Configuration">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {LISTING_PLANS.map((plan) => (
          <div key={plan.name} className={`${OPERATIONS_CARD} p-5`}>
            <h2 className="font-title text-title-md text-content">{plan.name}</h2>
            <p className="mt-1 font-headline text-headline-sm tabular-nums text-content">
              {plan.price}
            </p>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function PaymentsPanel() {
  return (
    <Panel id="payments" title="Payment Records">
      <TableCard>
        <OperationsTable
          minWidth={660}
          headers={['Invoice', 'Account', 'Type', 'Amount', 'Status']}
          rows={PAYMENT_ROWS.map((item) => [
            <span key={item.invoice} className="font-mono text-mono-sm">
              {item.invoice}
            </span>,
            item.account,
            item.type,
            <span key={item.amount} className="tabular-nums">
              {item.amount}
            </span>,
            <StatusBadge key={`${item.invoice}-status`} tone="success">
              {item.status}
            </StatusBadge>,
          ])}
        />
      </TableCard>
    </Panel>
  )
}

function AnalyticsPanel() {
  return (
    <Panel id="analytics" title="Reports & City Analytics">
      <div className={`${OPERATIONS_CARD} flex flex-col gap-4 p-6`}>
        <h2 className="font-title text-title-md text-content">Active inventory by city</h2>
        <div className="flex flex-col gap-3 text-body-sm">
          {CITY_INVENTORY.map((city) => (
            <div key={city.name}>
              <div className="mb-1 flex justify-between">
                <span>{city.name}</span>
                <span className="font-title tabular-nums text-content">{city.value}</span>
              </div>
              <div className="h-2.5 rounded-full bg-surface-container">
                <div
                  className="h-full rounded-full bg-brand"
                  style={{ width: city.width }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
      <DemoNote>Demo snapshot bars are illustrative and do not represent live analytics.</DemoNote>
    </Panel>
  )
}

function SettingsPanel() {
  const [values, setValues] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(PLATFORM_SETTINGS.map((item) => [item.id, item.checked])),
  )

  return (
    <Panel id="settings" title="Platform Settings">
      <div className={`${OPERATIONS_CARD} flex max-w-2xl flex-col gap-4 p-6`}>
        {PLATFORM_SETTINGS.map((item) => (
          <label key={item.id} className="flex items-center justify-between gap-4">
            <span className="font-title text-body-md text-content">{item.label}</span>
            <input
              type="checkbox"
              checked={values[item.id]}
              onChange={(event) =>
                setValues((current) => ({ ...current, [item.id]: event.target.checked }))
              }
              className="size-4 rounded border-outline text-brand"
            />
          </label>
        ))}
      </div>
      <DemoNote>Demo settings toggle locally and are not saved.</DemoNote>
    </Panel>
  )
}

const PANELS: Record<Exclude<OperationModuleId, 'overview'>, () => ReactNode> = {
  properties: PropertiesPanel,
  approvals: ApprovalsPanel,
  buyers: BuyersPanel,
  sellers: SellersPanel,
  brokers: BrokersPanel,
  leads: LeadsPanel,
  deals: DealsPanel,
  commissions: CommissionsPanel,
  subscriptions: SubscriptionsPanel,
  plans: PlansPanel,
  payments: PaymentsPanel,
  analytics: AnalyticsPanel,
  settings: SettingsPanel,
}

export function OperationsPanels({ active }: { active: OperationModuleId }) {
  if (active === 'overview') return null

  const ActivePanel = PANELS[active]
  return <ActivePanel />
}
