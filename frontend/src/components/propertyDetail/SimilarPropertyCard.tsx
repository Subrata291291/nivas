import { Link } from 'react-router-dom'
import {
  getMobileSimilarPropertyImageAlt,
  getSimilarPropertyImageAlt,
} from '../../data/propertyDetail'
import type { SearchResultProperty } from '../../data/propertySearchResults'
import { Card } from '../ui/Card'

type SimilarPropertyCardProps = {
  property: SearchResultProperty
  variant?: 'desktop' | 'mobile'
}

export function SimilarPropertyCard({
  property,
  variant = 'desktop',
}: SimilarPropertyCardProps) {
  if (variant === 'mobile') {
    return (
      <article className="flex gap-3 rounded-md border border-border bg-surface-lowest p-3">
        <img
          src={property.image}
          alt={getMobileSimilarPropertyImageAlt(property.id, property.imageAlt)}
          className="h-24 w-24 shrink-0 rounded object-cover"
        />
        <div className="flex flex-col justify-between gap-2">
          <div>
            <p className="font-headline text-title-md text-content tabular-nums">
              {property.price}
            </p>
            <h3 className="font-title text-title-sm text-content">{property.title}</h3>
            <p className="text-body-sm text-muted">{property.location}</p>
          </div>
          <span className="font-label text-label-md text-muted tabular-nums">
            {property.area.toLocaleString('en-IN')} sq. ft.
          </span>
        </div>
      </article>
    )
  }

  return (
    <article className="h-full">
      <Card className="flex h-full flex-col overflow-hidden shadow-ambient">
        <div className="aspect-[4/3] overflow-hidden bg-surface-container">
          <img
            src={property.image}
            alt={getSimilarPropertyImageAlt(property.id, property.imageAlt)}
            className="h-full w-full object-cover"
          />
        </div>

        <div className="flex flex-1 flex-col gap-2 p-4">
          <p className="font-headline text-headline-sm text-content tabular-nums">
            {property.price}
          </p>
          <h3 className="font-title text-title-md text-content">{property.title}</h3>
          <p className="text-body-sm text-muted">{property.location}</p>

          <div className="mt-auto flex items-center justify-between border-t border-border pt-3">
            <span className="text-body-sm text-muted tabular-nums">{property.specs}</span>
            <Link
              to={`/properties/${property.id}`}
              aria-label={`View details for ${property.title}`}
              className="font-label text-label-md text-brand hover:underline"
            >
              View details
            </Link>
          </div>
        </div>
      </Card>
    </article>
  )
}
