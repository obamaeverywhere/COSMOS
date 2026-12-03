import { useEffect, useState } from 'react'
import { useCosmosStore } from '../store/useCosmosStore'
import {
  ENVIRONMENT_CATALOG,
  ENVIRONMENT_ORDER,
  isImplementedEnvironmentId,
  type ImplementedEnvironmentId,
} from '../universe/catalog'

type EnvironmentNavigationProps = {
  onSelect: (environmentId: ImplementedEnvironmentId) => void
}

export function EnvironmentNavigation({
  onSelect,
}: EnvironmentNavigationProps) {
  const [open, setOpen] = useState(false)
  const activeEnvironmentId = useCosmosStore(
    (state) => state.activeEnvironmentId,
  )
  const activeEnvironment = ENVIRONMENT_CATALOG[activeEnvironmentId]
  const availableCount = ENVIRONMENT_ORDER.filter(isImplementedEnvironmentId).length
  const plannedCount = ENVIRONMENT_ORDER.filter(
    (id) => ENVIRONMENT_CATALOG[id].status === 'planned',
  ).length

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open])

  return (
    <div className="environment-navigation">
      <button
        aria-controls="environment-menu"
        aria-expanded={open}
        className="environment-navigation__trigger"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span className="environment-navigation__eyebrow">ENVIRONMENT</span>
        <span className="environment-navigation__active">
          {activeEnvironment.name}
          <span aria-hidden="true" className="environment-navigation__chevron">
            {open ? '−' : '+'}
          </span>
        </span>
      </button>

      {open && (
        <section
          aria-label="Universe environments"
          className="environment-menu"
          id="environment-menu"
        >
          <div className="environment-menu__heading">
            <div>
              <span className="environment-menu__eyebrow">COSMOS ATLAS</span>
              <h2>Choose an environment</h2>
            </div>
            <span className="environment-menu__count">
              {availableCount} AVAILABLE · {plannedCount} PLANNED
            </span>
          </div>

          <div className="environment-menu__list">
            {ENVIRONMENT_ORDER.map((environmentId) => {
              const environment = ENVIRONMENT_CATALOG[environmentId]
              const implemented = isImplementedEnvironmentId(environmentId)
              const active = environmentId === activeEnvironmentId

              return (
                <button
                  aria-current={active ? 'page' : undefined}
                  className={[
                    'environment-card',
                    active && 'environment-card--active',
                    !implemented && 'environment-card--planned',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={!implemented}
                  key={environmentId}
                  onClick={() => {
                    if (implemented) {
                      onSelect(environmentId)
                      setOpen(false)
                    }
                  }}
                  type="button"
                >
                  <span className="environment-card__topline">
                    <span className="environment-card__category">
                      {environment.category}
                    </span>
                    <span
                      className={`environment-card__status environment-card__status--${environment.status}`}
                    >
                      {active ? 'ACTIVE' : environment.status.toUpperCase()}
                    </span>
                  </span>
                  <span className="environment-card__name">
                    {environment.name}
                  </span>
                  <span className="environment-card__description">
                    {environment.description}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="environment-menu__note">
            Planned environments become selectable when their scenes are ready.
          </p>
        </section>
      )}
    </div>
  )
}
