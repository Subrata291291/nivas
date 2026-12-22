import { Card } from '../ui/Card'
import { KPI_ITEMS } from '../../data/adminLeads'
import { cx } from '../../lib/cx'

function valueClass(tone: (typeof KPI_ITEMS)[number]['tone']): string {
  if (tone === 'brand') return 'text-brand'
  if (tone === 'warning') return 'text-warning'
  if (tone === 'success') return 'text-success'
  return 'text-content'
}

export function LeadOverview() {
  return (
    <section
      aria-label="Lead overview"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6"
    >
      {KPI_ITEMS.map((item) => (
        <Card key={item.label} className="flex flex-col gap-0.5 rounded! p-3.5">
          <span className="font-label text-label-md text-muted">{item.label}</span>
          <span className={cx('font-headline text-headline-sm tabular-nums', valueClass(item.tone))}>
            {item.value}
          </span>
        </Card>
      ))}
    </section>
  )
}
