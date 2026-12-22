type PropertyLocalityMapProps = {
  label: string
  zone: string
  landmark: string
  road: string
  variant?: 'desktop' | 'mobile'
}

export function PropertyLocalityMap({
  label,
  zone,
  landmark,
  road,
  variant = 'desktop',
}: PropertyLocalityMapProps) {
  if (variant === 'mobile') {
    return (
      <div className="h-40 overflow-hidden rounded border border-border bg-surface-container">
        <svg
          viewBox="0 0 400 180"
          role="img"
          aria-label="Approximate locality map"
          className="h-full w-full"
        >
          <rect width="400" height="180" className="fill-surface-container" />
          <path d="M0,150 Q70,130 110,180 L0,180 Z" className="fill-brand-soft" />
          <path
            d="M60,0 L140,180 M0,80 L400,105 M240,0 L215,180"
            className="stroke-surface-lowest"
            strokeWidth={6}
            fill="none"
          />
          <circle
            cx="205"
            cy="90"
            r="46"
            className="fill-brand stroke-brand"
            fillOpacity={0.14}
            strokeWidth={2}
            strokeDasharray="5 3"
          />
          <circle cx="205" cy="90" r="7" className="fill-brand" />
          <text
            x="205"
            y="72"
            textAnchor="middle"
            className="fill-content font-label"
            fontSize={11}
            fontWeight={600}
          >
            {label}
          </text>
        </svg>
      </div>
    )
  }

  return (
    <div className="relative flex h-64 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-container">
      <svg
        viewBox="0 0 800 320"
        role="img"
        aria-label={`Approximate map of ${label} locality`}
        className="h-full w-full"
      >
        <rect width="800" height="320" className="fill-surface-container" />

        <path d="M0,260 Q140,220 220,320 L0,320 Z" className="fill-brand-soft" />
        <path
          d="M120,0 L280,320 M0,140 L800,190 M460,0 L420,320 M620,40 L780,280"
          className="stroke-surface-lowest"
          strokeWidth={8}
          fill="none"
        />
        <path
          d="M220,60 L660,90"
          className="stroke-border"
          strokeWidth={5}
          fill="none"
        />

        <circle
          cx="410"
          cy="155"
          r="78"
          className="fill-brand-hover stroke-brand"
          fillOpacity={0.14}
          strokeWidth={2}
          strokeDasharray="6 4"
        />
        <circle cx="410" cy="155" r="10" className="fill-brand" />

        <text
          x="410"
          y="132"
          textAnchor="middle"
          className="fill-content font-label text-label-md"
          fontSize={13}
          fontWeight={600}
        >
          {zone}
        </text>
        <text x="200" y="215" className="fill-muted font-body text-label-sm">
          {landmark}
        </text>
        <text x="560" y="120" className="fill-muted font-body text-label-sm">
          {road}
        </text>
      </svg>
    </div>
  )
}
