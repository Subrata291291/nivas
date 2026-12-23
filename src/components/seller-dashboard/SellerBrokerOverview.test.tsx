import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../api/types'
import { SellerBrokerOverview } from './SellerBrokerOverview'

vi.mock('../../api/client', () => ({ api: { get: vi.fn() } }))
import { api } from '../../api/client'

const getMock = vi.mocked(api.get)

const baseOverview = {
  code: 'nivas_broker_overview_ok',
  message: 'Overview loaded.',
  data: {
    listings: { total: 6, active: 2, pending: 1, rejected: 1 },
    top_listings: [
      {
        id: 10,
        title: 'Real Listing One',
        city: 'Kathmandu',
        area_locality: 'Lalitpur',
        moderation_status: 'approved',
        publication_status: 'published',
        published_at: '2026-01-01 00:00:00.000000',
        updated_at: '2026-01-02 00:00:00.000000',
      },
      {
        id: 11,
        title: 'Real Listing Two',
        city: 'Pokhara',
        area_locality: 'Lakeside',
        moderation_status: 'pending',
        publication_status: 'unpublished',
        published_at: null,
        updated_at: '2026-01-03 00:00:00.000000',
      },
    ],
    featured_count: null,
    subscription: null,
    inquiries: null,
    qualified_leads: null,
    site_visits: null,
    views: null,
    conversion_rate: null,
  },
}

describe('SellerBrokerOverview', () => {
  beforeEach(() => {
    getMock.mockReset()
  })

  it('calls overview API and renders real counts and top listings (no mock fallback)', async () => {
    getMock.mockResolvedValue(baseOverview)
    const onJump = vi.fn()
    render(<SellerBrokerOverview onJump={onJump} />)

    expect(screen.getByText(/Loading overview/i)).toBeInTheDocument()

    await waitFor(() =>
      expect(getMock).toHaveBeenCalledWith('/broker/dashboard/overview', expect.objectContaining({ signal: expect.any(AbortSignal) })),
    )

    expect(await screen.findByText('2')).toBeInTheDocument() // active
    expect(screen.getByText('1 Pending · 1 Rejected')).toBeInTheDocument()
    expect(screen.getByText('6')).toBeInTheDocument() // total
    expect(screen.getByText('Real Listing One')).toBeInTheDocument()
    expect(screen.getByText('Real Listing Two')).toBeInTheDocument()
    expect(screen.getByText('Lalitpur, Kathmandu')).toBeInTheDocument()
    expect(screen.getByText('Approved / Published')).toBeInTheDocument()
    expect(screen.getByText('Pending review')).toBeInTheDocument()

    // unsupported metrics: no fake values
    expect(screen.getAllByText('Not available').length).toBeGreaterThan(0)
    expect(screen.getByText('Leads/visits not connected yet')).toBeInTheDocument()
    expect(screen.getByText('Views/inquiries/analytics not connected yet')).toBeInTheDocument()
    expect(screen.getByText(/Lead and visit data is not available yet/i)).toBeInTheDocument()

    // no mock/demo content
    expect(screen.queryByText('Demo 3 BHK Residence')).not.toBeInTheDocument()
    expect(screen.queryByText('Demo Buyer 01')).not.toBeInTheDocument()
    expect(screen.queryByText('Pro Agency Plan')).not.toBeInTheDocument()
    expect(screen.queryByText('₹9,999/mo')).not.toBeInTheDocument()
    expect(screen.queryByText('3,840')).not.toBeInTheDocument()
    expect(screen.queryByText('+18% vs previous month')).not.toBeInTheDocument()
  })

  it('renders empty listing state', async () => {
    getMock.mockResolvedValue({
      ...baseOverview,
      data: { ...baseOverview.data, listings: { total: 0, active: 0, pending: 0, rejected: 0 }, top_listings: [] },
    })
    render(<SellerBrokerOverview onJump={vi.fn()} />)

    expect(await screen.findByText('No listings yet')).toBeInTheDocument()
    expect(screen.getByText('0 Pending · 0 Rejected')).toBeInTheDocument()
    expect(screen.getAllByText('0').length).toBeGreaterThan(0)
  })

  it('renders API error and retries', async () => {
    const user = userEvent.setup()
    getMock.mockRejectedValueOnce(new ApiError({ message: 'Server error', status: 500, code: 'nivas_internal_error' }))
    render(<SellerBrokerOverview onJump={vi.fn()} />)

    expect(await screen.findByText('Could not load overview')).toBeInTheDocument()
    expect(screen.getByText('Server error')).toBeInTheDocument()

    getMock.mockResolvedValueOnce(baseOverview)
    await user.click(screen.getByRole('button', { name: /Try again/i }))

    expect(await screen.findByText('Real Listing One')).toBeInTheDocument()
    expect(getMock).toHaveBeenCalledTimes(2)
  })
})
