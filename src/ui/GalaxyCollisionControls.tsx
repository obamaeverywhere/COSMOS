import {
  COLLISION_CONTROL_LIMITS,
  useGalaxyCollisionStore,
} from '../store/useGalaxyCollisionStore'
import type { GalaxyId } from '../scenes/Galaxy/GalaxyCollisionPhysics'

type GalaxyCollisionControlsProps = {
  onRestoreDefaults: () => void
}

type RangeControlProps = {
  label: string
  value: number
  min: number
  max: number
  step: number
  output: string
  onChange: (value: number) => void
}

function RangeControl({
  label,
  value,
  min,
  max,
  step,
  output,
  onChange,
}: RangeControlProps) {
  return (
    <label className="collision-control__range">
      <span className="collision-control__range-heading">
        <span>{label}</span>
        <output>{output}</output>
      </span>
      <input
        aria-label={label}
        max={max}
        min={min}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        step={step}
        type="range"
        value={value}
      />
    </label>
  )
}

export function GalaxyCollisionControls({
  onRestoreDefaults,
}: GalaxyCollisionControlsProps) {
  const massA = useGalaxyCollisionStore((state) => state.massA)
  const massB = useGalaxyCollisionStore((state) => state.massB)
  const initialSeparation = useGalaxyCollisionStore(
    (state) => state.initialSeparation,
  )
  const relativeVelocity = useGalaxyCollisionStore(
    (state) => state.relativeVelocity,
  )
  const orbitalAngle = useGalaxyCollisionStore((state) => state.orbitalAngle)
  const selectedGalaxy = useGalaxyCollisionStore(
    (state) => state.selectedGalaxy,
  )
  const particlesVisible = useGalaxyCollisionStore(
    (state) => state.particlesVisible,
  )
  const trailsVisible = useGalaxyCollisionStore((state) => state.trailsVisible)
  const setMass = useGalaxyCollisionStore((state) => state.setMass)
  const setInitialCondition = useGalaxyCollisionStore(
    (state) => state.setInitialCondition,
  )
  const setParticlesVisible = useGalaxyCollisionStore(
    (state) => state.setParticlesVisible,
  )
  const setTrailsVisible = useGalaxyCollisionStore(
    (state) => state.setTrailsVisible,
  )

  const massControl = (galaxy: GalaxyId, value: number) => (
    <RangeControl
      label={`Galaxy ${galaxy} mass`}
      max={COLLISION_CONTROL_LIMITS.mass.max}
      min={COLLISION_CONTROL_LIMITS.mass.min}
      onChange={(next) => setMass(galaxy, next)}
      output={`${value.toFixed(2)}×`}
      step={0.05}
      value={value}
    />
  )

  return (
    <aside aria-label="Galaxy collision controls" className="collision-control">
      <div className="collision-control__heading">
        <div>
          <span className="collision-control__eyebrow">ENCOUNTER SETUP</span>
          <h2>Collision parameters</h2>
        </div>
        <span aria-live="polite" className="collision-control__selection">
          {selectedGalaxy ? `GALAXY ${selectedGalaxy} SELECTED` : 'SELECT A CORE'}
        </span>
      </div>

      <div className="collision-control__masses">
        {massControl('A', massA)}
        {massControl('B', massB)}
      </div>

      <RangeControl
        label="Initial separation"
        max={COLLISION_CONTROL_LIMITS.separation.max}
        min={COLLISION_CONTROL_LIMITS.separation.min}
        onChange={(value) => setInitialCondition('initialSeparation', value)}
        output={`${initialSeparation.toFixed(1)} units`}
        step={0.5}
        value={initialSeparation}
      />
      <RangeControl
        label="Relative velocity"
        max={COLLISION_CONTROL_LIMITS.velocity.max}
        min={COLLISION_CONTROL_LIMITS.velocity.min}
        onChange={(value) => setInitialCondition('relativeVelocity', value)}
        output={`${relativeVelocity.toFixed(2)} u/s`}
        step={0.05}
        value={relativeVelocity}
      />
      <RangeControl
        label="Orbital angle"
        max={COLLISION_CONTROL_LIMITS.angle.max}
        min={COLLISION_CONTROL_LIMITS.angle.min}
        onChange={(value) => setInitialCondition('orbitalAngle', value)}
        output={`${orbitalAngle.toFixed(0)}°`}
        step={1}
        value={orbitalAngle}
      />

      <div className="collision-control__visibility">
        <label>
          <input
            checked={particlesVisible}
            onChange={(event) => setParticlesVisible(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>PARTICLES</span>
        </label>
        <label>
          <input
            checked={trailsVisible}
            onChange={(event) => setTrailsVisible(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>ORBIT TRAILS</span>
        </label>
      </div>

      <p className="collision-control__note">
        Start-condition changes restart the encounter. Drag to orbit; pinch a
        core to select and move it.
      </p>
      <button
        className="collision-control__restore"
        onClick={onRestoreDefaults}
        type="button"
      >
        RESTORE DEFAULT CONDITIONS
      </button>
    </aside>
  )
}
