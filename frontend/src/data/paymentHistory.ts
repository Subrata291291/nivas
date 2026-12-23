export type PaymentCategory = 'Subscription' | 'Featured Boost' | 'Lead Fee'

export type PaymentStatus = 'Paid' | 'Pending' | 'Refunded'

export type ReceiptAction = 'View PDF' | 'Pay Now' | 'Credit Note'

export type FilterOption = {
  value: string
  label: string
}

export type PaymentKpi = {
  id: string
  label: string
  value: string
  note: string
  tone: 'default' | 'success' | 'warning'
  valueSize: 'headline' | 'title'
}

export type PaymentInvoice = {
  id: string
  date: string
  category: PaymentCategory
  description: string
  method: string
  amount: string
  status: PaymentStatus
  receiptAction: ReceiptAction
}

export const PAYMENT_HISTORY_NOTICE =
  'Illustrative sample GST invoices and payment records for demonstration.'
export const PAYMENT_HISTORY_BADGE = 'Sample Data'
export const PAYMENT_HISTORY_OVERLINE = 'Billing & GST Ledger'
export const PAYMENT_HISTORY_TITLE = 'Payment History'
export const PAYMENT_HISTORY_SEARCH_PLACEHOLDER = 'Search invoice ID or description...'

export const PAYMENT_HISTORY_KPIS: ReadonlyArray<PaymentKpi> = [
  {
    id: 'total-paid',
    label: 'Total Paid (FY 24–25)',
    value: '₹92,480',
    note: 'Across 8 GST invoices',
    tone: 'default',
    valueSize: 'headline',
  },
  {
    id: 'gst-credit',
    label: 'GST Input Credit',
    value: '₹14,107',
    note: '18% CGST + SGST eligible',
    tone: 'success',
    valueSize: 'headline',
  },
  {
    id: 'pending-invoices',
    label: 'Pending Invoices',
    value: '₹5,899',
    note: '1 lead pack due 28 Nov',
    tone: 'warning',
    valueSize: 'headline',
  },
  {
    id: 'default-method',
    label: 'Default Method',
    value: 'HDFC Visa •••• 4821',
    note: 'UPI Autopay backup active',
    tone: 'default',
    valueSize: 'title',
  },
]

export const PAYMENT_HISTORY_CATEGORY_OPTIONS: ReadonlyArray<FilterOption> = [
  { value: 'all', label: 'All Categories' },
  { value: 'Subscription', label: 'Subscription' },
  { value: 'Featured Boost', label: 'Featured Boost' },
  { value: 'Lead Fee', label: 'Lead Fee' },
]

export const PAYMENT_HISTORY_STATUS_OPTIONS: ReadonlyArray<FilterOption> = [
  { value: 'all', label: 'All Statuses' },
  { value: 'Paid', label: 'Paid' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Refunded', label: 'Refunded' },
]

export const PAYMENT_HISTORY_HEADERS = [
  'Invoice ID',
  'Date',
  'Category',
  'Description',
  'Method',
  'Amount (incl. GST)',
  'Status',
  'Receipt',
] as const

/*
 * Exact illustrative ledger values from revenue_payment_history/code.html.
 * These are synthetic demonstration records only — no real billing, payment,
 * tax, or account information is represented.
 */
export const PAYMENT_HISTORY_INVOICES: ReadonlyArray<PaymentInvoice> = [
  {
    id: 'INV-2025-1104',
    date: '14 Nov 2024',
    category: 'Subscription',
    description: 'Professional Plan (Annual Renewal)',
    method: 'HDFC •••• 4821',
    amount: '₹79,282',
    status: 'Paid',
    receiptAction: 'View PDF',
  },
  {
    id: 'INV-2025-1089',
    date: '02 Nov 2024',
    category: 'Featured Boost',
    description: '30-Day Homepage Hero · Bandra West 4 BHK',
    method: 'UPI Autopay',
    amount: '₹4,719',
    status: 'Paid',
    receiptAction: 'View PDF',
  },
  {
    id: 'INV-2025-1071',
    date: '24 Oct 2024',
    category: 'Lead Fee',
    description: '25 Qualified Buyer Lead Pack (Add-On)',
    method: 'NEFT / NetBanking',
    amount: '₹5,899',
    status: 'Pending',
    receiptAction: 'Pay Now',
  },
  {
    id: 'INV-2025-1033',
    date: '11 Oct 2024',
    category: 'Featured Boost',
    description: '15-Day City Spotlight · Indiranagar Villa',
    method: 'HDFC •••• 4821',
    amount: '₹2,949',
    status: 'Paid',
    receiptAction: 'View PDF',
  },
  {
    id: 'INV-2025-0992',
    date: '28 Sep 2024',
    category: 'Featured Boost',
    description: '7-Day Search Boost (Cancelled — Sold Early)',
    method: 'HDFC •••• 4821',
    amount: '₹1,769',
    status: 'Refunded',
    receiptAction: 'Credit Note',
  },
]

export const PAYMENT_HISTORY_PAGINATION_LABEL = 'Showing 1–5 of 8 invoices'

export const PAYMENT_HISTORY_CTA_TITLE =
  'Demo only — local illustrative preview; no document is generated or payment processed'
export const PAYMENT_HISTORY_NEXT_TITLE = 'Demo only — additional invoices are not included in this sample'
export const PAYMENT_HISTORY_TOAST_TITLE =
  'Demo only — no invoice, payment, refund, or receipt was generated'

export function paymentHistoryToastMessage(invoiceId: string): string {
  return `GST Invoice ${invoiceId} opened in illustrative preview.`
}
