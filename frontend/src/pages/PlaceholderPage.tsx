import { Card } from '../components/ui/Card'

type PlaceholderPageProps = {
  title: string
  source: string
}

export function PlaceholderPage({ title, source }: PlaceholderPageProps) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-7xl flex-col justify-center px-4 py-16 sm:px-6 lg:px-8">
      <p className="font-label text-label-md uppercase tracking-wider text-brand">Phase 2 screen</p>
      <h1 className="mt-3 max-w-3xl font-display text-display-md-mobile lg:text-display-md">
        {title}
      </h1>
      <p className="mt-4 max-w-prose font-body text-body-lg text-muted">
        This route is reserved for the Stitch screen port. The theme system, shared layout and
        navigation are already active.
      </p>
      <Card elevated className="mt-8 max-w-lg p-4">
        <p className="font-label text-label-md text-muted">Stitch source</p>
        <p className="mt-1 font-mono text-mono-sm text-content">{source}/code.html</p>
      </Card>
    </div>
  )
}
