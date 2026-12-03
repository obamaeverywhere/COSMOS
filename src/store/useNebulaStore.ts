import { create } from 'zustand'
import {
  DEFAULT_NEBULA_PARAMETERS,
  NEBULA_PARAMETER_LIMITS,
  type NebulaParameters,
} from '../scenes/Nebula/NebulaMechanics'

type NebulaState = NebulaParameters & {
  collapseStage: 0 | 1 | 2 | 3
  collapseStartVersion: number
  resetVersion: number
  setDensity: (value: number) => void
  setTurbulence: (value: number) => void
  setTemperatureVisualization: (visible: boolean) => void
  setIonizationIntensity: (value: number) => void
  setParticleCount: (value: number) => void
  setCloudScale: (value: number) => void
  setShowEmbeddedStars: (visible: boolean) => void
  setShowDust: (visible: boolean) => void
  setSeed: (value: number) => void
  regenerate: () => void
  startCollapse: () => void
  setCollapseStage: (stage: 0 | 1 | 2 | 3) => void
  reset: () => void
}

function boundedValue(
  key: keyof typeof NEBULA_PARAMETER_LIMITS,
  value: number,
) {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Nebula parameter "${key}" must be finite.`)
  }
  const limits = NEBULA_PARAMETER_LIMITS[key]
  const clamped = Math.max(limits.min, Math.min(limits.max, value))
  return key === 'particleCount' || key === 'seed'
    ? Math.round(clamped)
    : clamped
}

export const useNebulaStore = create<NebulaState>((set) => ({
  ...DEFAULT_NEBULA_PARAMETERS,
  collapseStage: 0,
  collapseStartVersion: 0,
  resetVersion: 0,
  setDensity: (density) => set({ density: boundedValue('density', density) }),
  setTurbulence: (turbulence) =>
    set({ turbulence: boundedValue('turbulence', turbulence) }),
  setTemperatureVisualization: (temperatureVisualization) =>
    set({ temperatureVisualization }),
  setIonizationIntensity: (ionizationIntensity) =>
    set({
      ionizationIntensity: boundedValue(
        'ionizationIntensity',
        ionizationIntensity,
      ),
    }),
  setParticleCount: (particleCount) =>
    set({
      particleCount: boundedValue('particleCount', particleCount),
      collapseStage: 0,
    }),
  setCloudScale: (cloudScale) =>
    set({ cloudScale: boundedValue('cloudScale', cloudScale) }),
  setShowEmbeddedStars: (showEmbeddedStars) => set({ showEmbeddedStars }),
  setShowDust: (showDust) => set({ showDust }),
  setSeed: (seed) =>
    set({ seed: boundedValue('seed', seed), collapseStage: 0 }),
  regenerate: () =>
    set((state) => ({
      seed:
        state.seed === NEBULA_PARAMETER_LIMITS.seed.max
          ? NEBULA_PARAMETER_LIMITS.seed.min
          : state.seed + 1,
      collapseStage: 0,
    })),
  startCollapse: () =>
    set((state) => ({
      collapseStartVersion: state.collapseStartVersion + 1,
      collapseStage: 1,
    })),
  setCollapseStage: (collapseStage) => set({ collapseStage }),
  reset: () =>
    set((state) => ({
      ...DEFAULT_NEBULA_PARAMETERS,
      collapseStage: 0,
      collapseStartVersion: state.collapseStartVersion + 1,
      resetVersion: state.resetVersion + 1,
    })),
}))
