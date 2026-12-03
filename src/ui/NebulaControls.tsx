import { NEBULA_PARAMETER_LIMITS } from '../scenes/Nebula/NebulaMechanics'
import { useNebulaStore } from '../store/useNebulaStore'

type NebulaControlsProps = {
  onRestoreDefaults: () => void
}

type RangeControlProps = {
  label: string
  min: number
  max: number
  step: number
  value: number
  output: string
  onChange: (value: number) => void
}

const COLLAPSE_STAGES = [
  'Diffuse molecular cloud',
  'Dense cloud region',
  'Contracting region',
  'Protostar representation',
] as const

const COLLAPSE_DESCRIPTIONS = [
  'Seeded gas and dust clouds form a procedural starting structure.',
  'The conceptual experiment increases the cloud concentration.',
  'A damped inward force contracts the point distribution.',
  'A glowing marker illustrates a protostar; stellar evolution is not simulated.',
] as const

function RangeControl({
  label,
  min,
  max,
  step,
  value,
  output,
  onChange,
}: RangeControlProps) {
  return (
    <label className="nebula-control__range">
      <span className="nebula-control__range-heading">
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

export function NebulaControls({
  onRestoreDefaults,
}: NebulaControlsProps) {
  const density = useNebulaStore((state) => state.density)
  const turbulence = useNebulaStore((state) => state.turbulence)
  const temperatureVisualization = useNebulaStore(
    (state) => state.temperatureVisualization,
  )
  const ionizationIntensity = useNebulaStore(
    (state) => state.ionizationIntensity,
  )
  const particleCount = useNebulaStore((state) => state.particleCount)
  const cloudScale = useNebulaStore((state) => state.cloudScale)
  const showEmbeddedStars = useNebulaStore(
    (state) => state.showEmbeddedStars,
  )
  const showDust = useNebulaStore((state) => state.showDust)
  const seed = useNebulaStore((state) => state.seed)
  const collapseStage = useNebulaStore((state) => state.collapseStage)
  const setDensity = useNebulaStore((state) => state.setDensity)
  const setTurbulence = useNebulaStore((state) => state.setTurbulence)
  const setTemperatureVisualization = useNebulaStore(
    (state) => state.setTemperatureVisualization,
  )
  const setIonizationIntensity = useNebulaStore(
    (state) => state.setIonizationIntensity,
  )
  const setParticleCount = useNebulaStore((state) => state.setParticleCount)
  const setCloudScale = useNebulaStore((state) => state.setCloudScale)
  const setShowEmbeddedStars = useNebulaStore(
    (state) => state.setShowEmbeddedStars,
  )
  const setShowDust = useNebulaStore((state) => state.setShowDust)
  const setSeed = useNebulaStore((state) => state.setSeed)
  const regenerate = useNebulaStore((state) => state.regenerate)
  const startCollapse = useNebulaStore((state) => state.startCollapse)
  const stage = Math.min(collapseStage, COLLAPSE_STAGES.length - 1)

  return (
    <aside
      aria-label="Nebula Laboratory controls"
      className="nebula-control"
    >
      <div className="nebula-control__heading">
        <div>
          <span className="nebula-control__eyebrow">NEBULA LABORATORY</span>
          <h2>{COLLAPSE_STAGES[stage]}</h2>
        </div>
        <span className="nebula-control__stage">
          {collapseStage === 0 ? 'READY' : `STAGE ${collapseStage} / 3`}
        </span>
      </div>

      <div aria-live="polite" className="nebula-control__details">
        <p>{COLLAPSE_DESCRIPTIONS[stage]}</p>
        <p className="nebula-control__note">
          Procedural artistic cloud. Collapse is a damped conceptual model, not
          molecular chemistry or validated star formation physics.
        </p>
      </div>

      <div className="nebula-control__section">
        <span className="nebula-control__eyebrow">CLOUD PARAMETERS</span>
        <RangeControl
          label="Cloud density"
          max={NEBULA_PARAMETER_LIMITS.density.max}
          min={NEBULA_PARAMETER_LIMITS.density.min}
          onChange={setDensity}
          output={`${density.toFixed(2)}×`}
          step={0.01}
          value={density}
        />
        <RangeControl
          label="Turbulence"
          max={NEBULA_PARAMETER_LIMITS.turbulence.max}
          min={NEBULA_PARAMETER_LIMITS.turbulence.min}
          onChange={setTurbulence}
          output={turbulence.toFixed(2)}
          step={0.01}
          value={turbulence}
        />
        <RangeControl
          label="Ionization intensity"
          max={NEBULA_PARAMETER_LIMITS.ionizationIntensity.max}
          min={NEBULA_PARAMETER_LIMITS.ionizationIntensity.min}
          onChange={setIonizationIntensity}
          output={`${ionizationIntensity.toFixed(2)}×`}
          step={0.01}
          value={ionizationIntensity}
        />
        <RangeControl
          label="Particle count"
          max={NEBULA_PARAMETER_LIMITS.particleCount.max}
          min={NEBULA_PARAMETER_LIMITS.particleCount.min}
          onChange={setParticleCount}
          output={particleCount.toLocaleString('en-US')}
          step={1_000}
          value={particleCount}
        />
        <RangeControl
          label="Cloud scale"
          max={NEBULA_PARAMETER_LIMITS.cloudScale.max}
          min={NEBULA_PARAMETER_LIMITS.cloudScale.min}
          onChange={setCloudScale}
          output={`${cloudScale.toFixed(2)}×`}
          step={0.01}
          value={cloudScale}
        />
      </div>

      <label className="nebula-control__seed">
        <span className="nebula-control__eyebrow">PROCEDURAL RANDOM SEED</span>
        <span className="nebula-control__seed-row">
          <input
            aria-label="Procedural random seed"
            max={NEBULA_PARAMETER_LIMITS.seed.max}
            min={NEBULA_PARAMETER_LIMITS.seed.min}
            onChange={(event) => {
              const { value } = event.currentTarget
              if (!value) return
              const parsed = Number(value)
              if (Number.isInteger(parsed)) setSeed(parsed)
            }}
            step={1}
            type="number"
            value={seed}
          />
          <button onClick={regenerate} type="button">
            REGENERATE
          </button>
        </span>
      </label>

      <div className="nebula-control__visibility">
        <label>
          <input
            checked={temperatureVisualization}
            onChange={(event) =>
              setTemperatureVisualization(event.currentTarget.checked)
            }
            type="checkbox"
          />
          <span>TEMPERATURE COLOR</span>
        </label>
        <label>
          <input
            checked={showEmbeddedStars}
            onChange={(event) =>
              setShowEmbeddedStars(event.currentTarget.checked)
            }
            type="checkbox"
          />
          <span>EMBEDDED STARS</span>
        </label>
        <label>
          <input
            checked={showDust}
            onChange={(event) => setShowDust(event.currentTarget.checked)}
            type="checkbox"
          />
          <span>DUST</span>
        </label>
      </div>

      <button
        className="nebula-control__experiment"
        onClick={startCollapse}
        type="button"
      >
        {collapseStage === 0 ? 'BEGIN COLLAPSE EXPERIMENT' : 'RESTART COLLAPSE'}
      </button>
      <button
        className="nebula-control__restore"
        onClick={onRestoreDefaults}
        type="button"
      >
        RESET SIMULATION AND VIEW
      </button>
    </aside>
  )
}
