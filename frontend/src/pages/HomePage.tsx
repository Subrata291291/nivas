import { useCallback, useState } from 'react'
import { Link } from 'react-router-dom'
import { ContactModal } from '../components/homepage/ContactModal'
import { HeroSection } from '../components/homepage/HeroSection'
import { PropertyCard } from '../components/homepage/PropertyCard'
import { SectionHeader } from '../components/homepage/SectionHeader'
import { Card } from '../components/ui/Card'
import {
  CATEGORIES,
  FEATURED_PROPERTIES,
  HOW_IT_WORKS,
  LOCATIONS,
  RECENT_PROPERTIES,
  TRUST_ITEMS,
} from '../data/homepage'

const ACTION_LINK_CLASS =
  'inline-flex items-center gap-1.5 font-label text-label-lg text-brand transition-colors duration-state-change hover:text-brand-hover dark:hover:text-brand'

export function HomePage() {
  const [contactProperty, setContactProperty] = useState<string | null>(null)
  const closeContact = useCallback(() => setContactProperty(null), [])

  return (
    <>
      <HeroSection />

      <section id="featured" className="py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            title="Featured properties"
            description="Promoted residences and prime developments verified by our inspection team."
            action={
              <Link to="/properties" className={ACTION_LINK_CLASS}>
                <span>Explore all featured</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            }
          />

          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FEATURED_PROPERTIES.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                onRequestContact={setContactProperty}
              />
            ))}
          </div>
        </div>
      </section>

      <section
        id="locations"
        className="border-y border-border bg-surface-low py-12 lg:py-14"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            title="Popular locations"
            description="Active Indian launch markets, architected for multi-city and international expansion."
            note="Expanding soon: Dubai · Singapore · London"
          />

          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {LOCATIONS.map((location) => (
              <a
                key={location.name}
                href="#featured"
                aria-label={`Explore ${location.name} listings`}
                className="flex h-full flex-col justify-between gap-3 rounded-md border border-border bg-surface-lowest p-5 transition-colors duration-state-change hover:border-brand"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-title text-title-lg text-content">{location.name}</h3>
                  <span
                    className="material-symbols-outlined text-title-md text-outline"
                    aria-hidden="true"
                  >
                    arrow_outward
                  </span>
                </div>
                <p className="text-body-sm text-muted">{location.areas}</p>
                <p className="font-label text-label-md text-brand tabular-nums">
                  {location.listings}
                </p>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section id="categories" className="py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            title="Browse by property category"
            description="Curated residential and commercial inventory for end-users and institutional investors."
          />

          <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORIES.map((category) => (
              <Link
                key={category.title}
                to="/properties"
                aria-label={`Browse ${category.title}`}
                className="flex h-full flex-col gap-3 rounded-md border border-border bg-surface-lowest p-5 transition-colors duration-state-change hover:border-brand"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded bg-brand-soft text-on-brand-soft">
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    {category.icon}
                  </span>
                </span>
                <h3 className="font-title text-title-md text-content">{category.title}</h3>
                <p className="text-body-sm text-muted">{category.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section
        id="recent"
        className="border-t border-border bg-surface-low py-14 lg:py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeader
            title="Recently added properties"
            description="Freshly verified listings published by owners and accredited agencies this week."
            action={
              <Link to="/properties" className={ACTION_LINK_CLASS}>
                <span>View newest listings</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            }
          />

          <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 lg:grid-cols-3">
            {RECENT_PROPERTIES.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                onRequestContact={setContactProperty}
              />
            ))}
          </div>
        </div>
      </section>

      <section
        id="how-it-works"
        className="border-t border-border bg-surface-lowest py-14 lg:py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 max-w-2xl">
            <h2 className="font-headline text-headline-lg-mobile text-content lg:text-headline-lg">
              How Nivas works
            </h2>
            <p className="mt-2 text-body-md text-muted">
              Designed to protect both buyer clarity and seller privacy from first search to final
              handover.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((step) => (
              <Card key={step.title} className="flex flex-col gap-3 bg-surface-low p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded bg-brand text-on-brand">
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    {step.icon}
                  </span>
                </span>
                <h3 className="font-title text-title-lg text-content">{step.title}</h3>
                <p className="text-body-md text-muted">{step.description}</p>
              </Card>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-1 items-center gap-6 rounded-lg border border-border bg-surface-low p-6 lg:grid-cols-12 lg:p-8">
            <div className="lg:col-span-5">
              <h3 className="font-headline text-headline-md text-content">
                Built on verification and privacy
              </h3>
              <p className="mt-2 text-body-md text-muted">
                Our moderation team audits property documents and broker credentials before any
                listing is promoted.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:col-span-7">
              {TRUST_ITEMS.map((item) => (
                <div key={item.title} className="rounded border border-border bg-surface-lowest p-4">
                  <span
                    className="material-symbols-outlined mb-2 text-title-lg text-brand"
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                  <p className="font-title text-title-sm text-content">{item.title}</p>
                  <p className="mt-1 text-body-sm text-muted">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="sellers-brokers" className="py-14 lg:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-8 rounded-lg bg-brand p-8 text-on-brand lg:grid-cols-12 lg:p-12">
            <div className="flex flex-col gap-3 lg:col-span-8">
              <h2 className="font-headline text-headline-lg-mobile text-balance text-on-brand lg:text-headline-lg">
                List your property or grow your brokerage with qualified buyer leads
              </h2>
              <p className="max-w-prose text-body-lg text-brand-soft">
                Publish standard or featured listings, subscribe to verified buyer lead access, and
                manage every inquiry from one unified workspace.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 lg:col-span-4 lg:justify-end">
              <Link
                to="/seller/properties/new"
                className="inline-flex items-center justify-center gap-2 rounded bg-surface-lowest px-5 py-3 font-label text-label-lg text-brand transition-colors duration-state-change hover:bg-brand-soft"
              >
                Post a property
              </Link>
              <Link
                to="/seller/billing/plans"
                className="inline-flex items-center justify-center gap-2 rounded border border-brand-soft px-5 py-3 font-label text-label-lg text-on-brand transition-colors duration-state-change hover:bg-brand-hover hover:text-on-nav-active"
              >
                Broker plans
              </Link>
            </div>
          </div>
        </div>
      </section>

      <ContactModal
        key={contactProperty ?? 'closed'}
        propertyName={contactProperty}
        onClose={closeContact}
      />
    </>
  )
}
