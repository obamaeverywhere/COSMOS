import {
  BLACK_HOLE_PARAMETER_LIMITS,
  getBlackHoleRadii,
} from '../scenes/BlackHole/BlackHoleMechanics'
import { useBlackHoleStore } from '../store/useBlackHoleStore'
import {
  BLACK_HOLE_FEATURES,
  getBlackHoleFeature,
  isBlackHoleFeatureId,
} from '../universe/blackHoleData'

type BlackHoleControlsProps = {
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
    <label className="black-hole-control__range">
      <span className="black-hole-control__range-heading">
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

function formatKm(kilometers: number) {
  return kilometers.toLocaleString('en-US', { maximumFractionDigits: 1 })
}

export function BlackHoleControls({
  onRestoreDefaults,
}: BlackHoleControlsProps) {
  const massSolar = useBlackHoleStore((state) => state.massSolar)
  const diskBrightness = useBlackHoleStore((state) => state.diskBrightness)
  const diskThickness = useBlackHoleStore((state) => state.diskThickness)
  const diskRotationSpeed = useBlackHoleStore(
    (state) => state.diskRotationSpeed,
  )
  const lensingIntensity = useBlackHoleStore(
    (state) => state.lensingIntensity,
  )
  const particleCount = useBlackHoleStore((state) => state.particleCount)
  const jetsVisible = useBlackHoleStore((state) => state.jetsVisible)
  const starsVisible = useBlackHoleStore((state) => state.starsVisible)
  const trajectoryVisible = useBlackHoleStore(
    (state) => state.trajectoryVisible,
  )
  const labelsVisible = useBlackHoleStore((state) => state.labelsVisible)
  const initialRadiusRs = useBlackHoleStore(
    (state) => state.initialRadiusRs,
  )
  const velocityFactor = useBlackHoleStore((state) => state.velocityFactor)
  const particleMassDisplay = useBlackHoleStore(
    (state) => state.particleMassDisplay,
  )
  const selectedFeature = useBlackHoleStore(
    (state) => state.selectedFeature,
  )
  const setMassSolar = useBlackHoleStore((state) => state.setMassSolar)
  const setDiskBrightness = useBlackHoleStore(
    (state) => state.setDiskBrightness,
  )
  const setDiskThickness = useBlackHoleStore(
    (state) => state.setDiskThickness,
  )
  const setDiskRotationSpeed = useBlackHoleStore(
    (state) => state.setDiskRotationSpeed,
  )
  const setLensingIntensity = useBlackHoleStore(
    (state) => state.setLensingIntensity,
  )
  const setParticleCount = useBlackHoleStore(
    (state) => state.setParticleCount,
  )
  const setJetsVisible = useBlackHoleStore((state) => state.setJetsVisible)
  const setStarsVisible = useBlackHoleStore((state) => state.setStarsVisible)
  const setTrajectoryVisible = useBlackHoleStore(
    (state) => state.setTrajectoryVisible,
  )
  const setLabelsVisible = useBlackHoleStore((state) => state.setLabelsVisible)
  const setInitialRadiusRs = useBlackHoleStore(
    (state) => state.setInitialRadiusRs,
  )
  const setVelocityFactor = useBlackHoleStore(
    (state) => state.setVelocityFactor,
  )
  const setParticleMassDisplay = useBlackHoleStore(
    (state) => state.setParticleMassDisplay,
  )
  const selectFeature = useBlackHoleStore((state) => state.selectFeature)
  const launchParticle = useBlackHoleStore((state) => state.launchParticle)
  const feature = getBlackHoleFeature(selectedFeature)
  const radii = getBlackHoleRadii(massSolar)

  return (
    <aside
      aria-label="Black Hole Laboratory controls and information"
      className="black-hole-control"
    >
      <div className="black-hole-control__heading">
        <div>
          <span className="black-hole-control__eyebrow">BLACK HOLE LAB</span>
          <h2>{feature.name}</h2>
        </div>
        <span className="black-hole-control__selection">SCHWARZSCHILD</span>
      </div>

      <div className="black-hole-control__details" aria-live="polite">
        <p>{feature.description}</p>
        <p className="black-hole-control__model-note">{feature.modelNote}</p>
        {selectedFeature === 'event-horizon' && (
          <dl className="black-hole-control__radii">
            <div>
              <dt>HORIZON RADIUS</dt>
              <dd>{formatKm(radii.eventHorizonKm)} km</dd>
            </div>
            <div>
              <dt>PHOTON SPHERE</dt>
              <dd>{formatKm(radii.photonSphereKm)} km</dd>
            </div>
            <div>
              <dt>ISCO</dt>
              <dd>{formatKm(radii.iscoKm)} km</dd>
            </div>
          </dl>
        )}
      </div>

      <label className="black-hole-control__feature">
        <span className="black-hole-control__eyebrow">LEARN ABOUT</span>
        <select
          aria-label="Black hole feature"
          onChange={(event) => {
            const value = event.currentTarget.value
            if (isBlackHoleFeatureId(value)) selectFeature(value)
          }}
          value={selectedFeature}
        >
          {BLACK_HOLE_FEATURES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>

      <div className="black-hole-control__section">
        <span className="black-hole-control__eyebrow">BLACK HOLE + DISK</span>
        <RangeControl
          label="Black hole mass"
          max={BLACK_HOLE_PARAMETER_LIMITS.massSolar.max}
          min={BLACK_HOLE_PARAMETER_LIMITS.massSolar.min}
          onChange={setMassSolar}
          output={`${massSolar.toFixed(0)} M☉`}
          step={1}
          value={massSolar}
        />
        <RangeControl
          label="Disk brightness"
          max={BLACK_HOLE_PARAMETER_LIMITS.diskBrightness.max}
          min={BLACK_HOLE_PARAMETER_LIMITS.diskBrightness.min}
          onChange={setDiskBrightness}
          output={`${diskBrightness.toFixed(2)}×`}
          step={0.05}
          value={diskBrightness}
        />
        <RangeControl
          label="Disk thickness"
          max={BLACK_HOLE_PARAMETER_LIMITS.diskThickness.max}
          min={BLACK_HOLE_PARAMETER_LIMITS.diskThickness.min}
          onChange={setDiskThickness}
          output={diskThickness.toFixed(2)}
          step={0.01}
          value={diskThickness}
        />
        <RangeControl
          label="Disk rotation speed"
          max={BLACK_HOLE_PARAMETER_LIMITS.diskRotationSpeed.max}
          min={BLACK_HOLE_PARAMETER_LIMITS.diskRotationSpeed.min}
          onChange={setDiskRotationSpeed}
          output={`${diskRotationSpeed.toFixed(2)}×`}
          step={0.05}
          value={diskRotationSpeed}
        />
        <RangeControl
          label="Lensing intensity"
          max={BLACK_HOLE_PARAMETER_LIMITS.lensingIntensity.max}
          min={BLACK_HOLE_PARAMETER_LIMITS.lensingIntensity.min}
          onChange={setLensingIntensity}
          output={lensingIntensity.toFixed(2)}
          step={0.05}
          value={lensingIntensity}
        />
        <RangeControl
          label="Disk particle count"
          max={BLACK_HOLE_PARAMETER_LIMITS.particleCount.max}
          min={BLACK_HOLE_PARAMETER_LIMITS.particleCount.min}
          onChange={setParticleCount}
          output={particleCount.toLocaleString('en-US')}
          step={1_000}
          value={particleCount}
        />
      </div>

      <div className="black-hole-control__visibility">
        <label>
          <input
            checked={jetsVisible}
            onChange={(event) => setJetsVisible(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>JETS</span>
        </label>
        <label>
          <input
            checked={starsVisible}
            onChange={(event) => setStarsVisible(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>BACKGROUND STARS</span>
        </label>
        <label>
          <input
            checked={trajectoryVisible}
            onChange={(event) =>
              setTrajectoryVisible(event.currentTarget.checked)
            }
            type="checkbox"
          />
          <span>PARTICLE TRAIL</span>
        </label>
        <label>
          <input
            checked={labelsVisible}
            onChange={(event) => setLabelsVisible(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>LABELS</span>
        </label>
      </div>

      <div className="black-hole-control__section black-hole-control__experiment">
        <span className="black-hole-control__eyebrow">TEST PARTICLE</span>
        <RangeControl
          label="Initial radius"
          max={BLACK_HOLE_PARAMETER_LIMITS.initialRadiusRs.max}
          min={BLACK_HOLE_PARAMETER_LIMITS.initialRadiusRs.min}
          onChange={setInitialRadiusRs}
          output={`${initialRadiusRs.toFixed(1)} Rs`}
          step={0.1}
          value={initialRadiusRs}
        />
        <RangeControl
          label="Tangential velocity"
          max={BLACK_HOLE_PARAMETER_LIMITS.velocityFactor.max}
          min={BLACK_HOLE_PARAMETER_LIMITS.velocityFactor.min}
          onChange={setVelocityFactor}
          output={`${velocityFactor.toFixed(2)}× circular`}
          step={0.05}
          value={velocityFactor}
        />
        <RangeControl
          label="Particle mass (display only)"
          max={BLACK_HOLE_PARAMETER_LIMITS.particleMassDisplay.max}
          min={BLACK_HOLE_PARAMETER_LIMITS.particleMassDisplay.min}
          onChange={setParticleMassDisplay}
          output={`${particleMassDisplay.toFixed(1)}×`}
          step={0.1}
          value={particleMassDisplay}
        />
        <button
          className="black-hole-control__launch"
          onClick={launchParticle}
          type="button"
        >
          LAUNCH / REPEAT EXPERIMENT
        </button>
      </div>

      <p className="black-hole-control__note">
        Non-rotating model; spin is not simulated. Particle motion uses a
        Paczyński–Wiita pseudo-Newtonian potential. Mass changes physical
        Schwarzschild scale; test particle mass is visual only.
      </p>
      <button
        className="black-hole-control__restore"
        onClick={onRestoreDefaults}
        type="button"
      >
        RESET SIMULATION AND VIEW
      </button>
    </aside>
  )
}
