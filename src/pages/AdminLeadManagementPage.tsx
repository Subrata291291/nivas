import { useMemo, useState } from 'react'
import { LeadDetailsPanel } from '../components/admin-lead-management/LeadDetailsPanel'
import { LeadFilters } from '../components/admin-lead-management/LeadFilters'
import { LeadOverview } from '../components/admin-lead-management/LeadOverview'
import { LeadSearchBar } from '../components/admin-lead-management/LeadSearchBar'
import { LeadTable } from '../components/admin-lead-management/LeadTable'
import {
  DEMO_LEADS,
} from '../data/adminLeads'
import type { Lead, LeadSort, LeadSource, LeadStatus } from '../data/adminLeads'

export function AdminLeadManagementPage() {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<LeadStatus | 'all'>('all')
  const [source, setSource] = useState<LeadSource | 'all'>('all')
  const [sort, setSort] = useState<LeadSort>('newest')
  const [selectedId, setSelectedId] = useState(DEMO_LEADS[0].id)

  const visibleLeads = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()

    const filtered = DEMO_LEADS.filter((lead) => {
      const matchesStatus = status === 'all' || lead.status === status
      const matchesSource = source === 'all' || lead.source === source
      const searchable = [
        lead.id,
        lead.buyer,
        lead.buyerPhone,
        lead.buyerEmail,
        lead.propertyName,
        lead.propertyMeta,
      ]
        .join(' ')
        .toLowerCase()
      const matchesQuery = normalizedQuery.length === 0 || searchable.includes(normalizedQuery)

      return matchesStatus && matchesSource && matchesQuery
    })

    return [...filtered].sort((a, b) => {
      if (sort === 'value') return b.propertyValueCr - a.propertyValueCr
      if (sort === 'newest') return a.createdOrder - b.createdOrder
      return a.followupDate.localeCompare(b.followupDate)
    })
  }, [query, status, source, sort])

  const selectedLead: Lead =
    DEMO_LEADS.find((lead) => lead.id === selectedId) ?? DEMO_LEADS[0]

  return (
    <div className="-mt-4 flex flex-col gap-5 lg:-mx-2 lg:-mt-2">
      <LeadSearchBar query={query} onQueryChange={setQuery} />

      <LeadOverview />

      <LeadFilters
        status={status}
        source={source}
        sort={sort}
        visibleCount={visibleLeads.length}
        onStatusChange={setStatus}
        onSourceChange={setSource}
        onSortChange={setSort}
      />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <LeadTable leads={visibleLeads} selectedId={selectedId} onSelect={(lead) => setSelectedId(lead.id)} />
        </div>
        <div className="xl:col-span-5">
          <LeadDetailsPanel key={selectedLead.id} lead={selectedLead} />
        </div>
      </div>
    </div>
  )
}
