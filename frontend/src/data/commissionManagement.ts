export const COMMISSION_BANNER =
  'Illustrative sample deal values and commission ledger for demonstration.'

export type CommissionStatus = 'Received' | 'Pending' | 'In Escrow' | 'Overdue'

export type CommissionTone = 'success' | 'warning' | 'error' | 'neutral'

export const COMMISSION_KPIS = [
  {
    label: 'Commission Earned (YTD)',
    value: '₹1.48 Cr',
    note: '+18.4% vs last quarter',
    tone: 'success',
  },
  {
    label: 'Pending / In Escrow',
    value: '₹42.60 L',
    note: '4 active closings',
    tone: 'warning',
  },
  {
    label: 'Overdue Receivables',
    value: '₹8.40 L',
    note: '1 invoice past due date',
    tone: 'error',
  },
  {
    label: 'Avg Commission Rate',
    value: '2.0%',
    note: 'Range: 1.5% – 2.5%',
    tone: 'neutral',
  },
] as const satisfies ReadonlyArray<{
  label: string
  value: string
  note: string
  tone: CommissionTone
}>

export const STATUS_OPTIONS = [
  { value: 'all', label: 'All Statuses' },
  { value: 'Received', label: 'Received' },
  { value: 'Pending', label: 'Pending' },
  { value: 'In Escrow', label: 'In Escrow' },
  { value: 'Overdue', label: 'Overdue' },
] as const satisfies ReadonlyArray<{ value: string; label: string }>

export type CommissionRecord = {
  id: string
  property: string
  location: string
  broker: string
  firm: string
  dealValue: string
  commissionRate: string
  commissionAmount: string
  status: CommissionStatus
  dueDate: string
  receivedDate: string
}

/**
 * Synthetic demo ledger. Names and places are invented; monetary values,
 * rates, statuses, and dates mirror the source screen exactly.
 */
export const COMMISSION_RECORDS = [
  {
    id: 'DEMO-COM-0001',
    property: 'Sea View 4 BHK Residence',
    location: 'Demo Harbour, Mumbai',
    broker: 'Demo A',
    firm: 'Demo R-A',
    dealValue: '₹14.50 Cr',
    commissionRate: '2.0%',
    commissionAmount: '₹29.00 L',
    status: 'Received',
    dueDate: '10 Nov 2024',
    receivedDate: '08 Nov 2024',
  },
  {
    id: 'DEMO-COM-0002',
    property: 'Horizon Penthouse',
    location: 'Demo Phase 5, Gurugram',
    broker: 'Demo B',
    firm: 'Demo R-B',
    dealValue: '₹11.20 Cr',
    commissionRate: '2.0%',
    commissionAmount: '₹22.40 L',
    status: 'In Escrow',
    dueDate: '30 Nov 2024',
    receivedDate: '—',
  },
  {
    id: 'DEMO-COM-0003',
    property: 'Courtview 4 BHK Villa',
    location: 'Demo Gardens, Bengaluru',
    broker: 'Demo C',
    firm: 'Demo H-C',
    dealValue: '₹8.75 Cr',
    commissionRate: '2.0%',
    commissionAmount: '₹17.50 L',
    status: 'Pending',
    dueDate: '05 Dec 2024',
    receivedDate: '—',
  },
  {
    id: 'DEMO-COM-0004',
    property: 'Classic Bungalow',
    location: 'Demo Club Road, Chennai',
    broker: 'Demo D',
    firm: 'Demo A-D',
    dealValue: '₹5.60 Cr',
    commissionRate: '1.5%',
    commissionAmount: '₹8.40 L',
    status: 'Overdue',
    dueDate: '15 Oct 2024',
    receivedDate: '—',
  },
  {
    id: 'DEMO-COM-0005',
    property: 'Jubilee View Contemporary Villa',
    location: 'Demo Hills, Hyderabad',
    broker: 'Demo E',
    firm: 'Demo R-E',
    dealValue: '₹9.40 Cr',
    commissionRate: '2.2%',
    commissionAmount: '₹20.68 L',
    status: 'Received',
    dueDate: '22 Oct 2024',
    receivedDate: '21 Oct 2024',
  },
] as const satisfies ReadonlyArray<CommissionRecord>
