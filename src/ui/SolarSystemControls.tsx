import { useSolarSystemStore } from '../store/useSolarSystemStore'
import { ASTRONOMICAL_OBJECTS } from '../universe/catalog'
import {
  ALL_SOLAR_SYSTEM_BODY_IDS,
  SOLAR_SYSTEM_OBJECT_ID_BY_BODY,
  SOLAR_SYSTEM_VISUAL_SCALE,
} from '../universe/solarSystemData'

type SolarSystemControlsProps = {
  onRestoreDefaults: () => void
}

const BODY_OPTIONS = ALL_SOLAR_SYSTEM_BODY_IDS.map((id) => ({
  id,
  name: ASTRONOMICAL_OBJECTS[SOLAR_SYSTEM_OBJECT_ID_BY_BODY[id]].name,
}))

function measurementDisplay(value: number, unit: string) {
  const rounded =
    Math.abs(value) >= 1_000
      ? value.toLocaleString('en-US', { maximumFractionDigits: 2 })
      : value.toLocaleString('en-US', { maximumSignificantDigits: 7 })
  return unit ? `${rounded} ${unit}` : rounded
}

export function SolarSystemControls({
  onRestoreDefaults,
}: SolarSystemControlsProps) {
  const visibleBodies = useSolarSystemStore((state) => state.visibleBodies)
  const showOrbits = useSolarSystemStore((state) => state.showOrbits)
  const showLabels = useSolarSystemStore((state) => state.showLabels)
  const selectedBody = useSolarSystemStore((state) => state.selectedBody)
  const setBodyVisible = useSolarSystemStore((state) => state.setBodyVisible)
  const setShowOrbits = useSolarSystemStore((state) => state.setShowOrbits)
  const setShowLabels = useSolarSystemStore((state) => state.setShowLabels)
  const focusSelectedBody = useSolarSystemStore(
    (state) => state.focusSelectedBody,
  )
  const selectedObject = selectedBody
    ? ASTRONOMICAL_OBJECTS[SOLAR_SYSTEM_OBJECT_ID_BY_BODY[selectedBody]]
    : null

  return (
    <aside
      aria-label="Solar system controls and object information"
      className="solar-system-control"
    >
      <div className="solar-system-control__heading">
        <div>
          <span className="solar-system-control__eyebrow">SOLAR SYSTEM</span>
          <h2>{selectedObject?.name ?? 'Explore the planets'}</h2>
        </div>
        <button
          className="solar-system-control__focus"
          disabled={!selectedBody}
          onClick={focusSelectedBody}
          type="button"
        >
          FOCUS
        </button>
      </div>

      {selectedObject ? (
        <div className="solar-system-control__details" aria-live="polite">
          <p>{selectedObject.description}</p>
          {selectedObject.measurements?.map((measurement) => (
            <div
              className="solar-system-control__measurement"
              key={measurement.label}
            >
              <span>{measurement.label}</span>
              <output>
                {measurementDisplay(measurement.value, measurement.unit)}
              </output>
            </div>
          ))}
          {selectedObject.source && (
            <a
              href={selectedObject.source.url}
              rel="noreferrer"
              target="_blank"
            >
              SOURCE: {selectedObject.source.name}
            </a>
          )}
        </div>
      ) : (
        <p className="solar-system-control__hint">
          Select a planet or the Sun in the scene to view sourced measurements.
        </p>
      )}

      <div className="solar-system-control__visibility">
        <span className="solar-system-control__eyebrow">VISIBLE BODIES</span>
        {BODY_OPTIONS.map(({ id, name }) => (
          <label key={id}>
            <input
              checked={visibleBodies[id]}
              onChange={(event) =>
                setBodyVisible(id, event.currentTarget.checked)
              }
              type="checkbox"
            />
            <span>{name}</span>
          </label>
        ))}
      </div>

      <div className="solar-system-control__options">
        <label>
          <input
            checked={showOrbits}
            onChange={(event) => setShowOrbits(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>ORBITAL PATHS</span>
        </label>
        <label>
          <input
            checked={showLabels}
            onChange={(event) => setShowLabels(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>PLANET LABELS</span>
        </label>
      </div>
      <p className="solar-system-control__note">
        Not to scale. {SOLAR_SYSTEM_VISUAL_SCALE} Keplerian approximation, not
        an N-body model.
      </p>
      <button
        className="solar-system-control__restore"
        onClick={onRestoreDefaults}
        type="button"
      >
        RESET SIMULATION AND VIEW
      </button>
    </aside>
  )
}
