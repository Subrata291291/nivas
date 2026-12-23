import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 bg-page px-4 text-center text-content">
      <span className="material-symbols-outlined text-title-md text-brand" aria-hidden="true">
        explore_off
      </span>
      <h1 className="font-display text-display-md-mobile lg:text-display-md">Page not found</h1>
      <p className="max-w-prose font-body text-body-lg text-muted">
        The page you were looking for is not part of the Nivas route map.
      </p>
      <Link to="/">
        <Button icon="arrow_back">Back to marketplace</Button>
      </Link>
    </div>
  )
}
