import {
  SIMULATION_SPEED_MAX,
  SIMULATION_SPEED_MIN,
  useSimulationStore,
} from '../store/useSimulationStore'

type SimulationControlsProps = {
  onReset: () => void
}

export function SimulationControls({ onReset }: SimulationControlsProps) {
  const paused = useSimulationStore((state) => state.paused)
  const speed = useSimulationStore((state) => state.speed)
  const setPaused = useSimulationStore((state) => state.setPaused)
  const setSpeed = useSimulationStore((state) => state.setSpeed)

  return (
    <div aria-label="Simulation controls" className="simulation-controls">
      <button
        aria-pressed={paused}
        className="simulation-controls__button"
        onClick={() => setPaused(!paused)}
        type="button"
      >
        {paused ? 'RESUME' : 'PAUSE'}
      </button>
      <button
        className="simulation-controls__button simulation-controls__button--reset"
        onClick={onReset}
        type="button"
      >
        RESET
      </button>
      <label className="simulation-controls__speed">
        <span>
          SIM SPEED <output>{speed.toFixed(2)}×</output>
        </span>
        <input
          aria-label="Simulation speed"
          max={SIMULATION_SPEED_MAX}
          min={SIMULATION_SPEED_MIN}
          onChange={(event) => setSpeed(Number(event.currentTarget.value))}
          step="0.25"
          type="range"
          value={speed}
        />
      </label>
    </div>
  )
}
