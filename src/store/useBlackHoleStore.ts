import { create } from 'zustand'
import {
  BLACK_HOLE_PARAMETER_LIMITS,
  DEFAULT_BLACK_HOLE_PARAMETERS,
  type BlackHoleParameters,
} from '../scenes/BlackHole/BlackHoleMechanics'
import type { BlackHoleFeatureId } from '../universe/blackHoleData'

type BlackHoleState = BlackHoleParameters & {
  selectedFeature: BlackHoleFeatureId
  particleLaunchVersion: number
  resetVersion: number
  setMassSolar: (value: number) => void
  setDiskBrightness: (value: number) => void
  setDiskThickness: (value: number) => void
  setDiskRotationSpeed: (value: number) => void
  setLensingIntensity: (value: number) => void
  setParticleCount: (value: number) => void
  setJetsVisible: (visible: boolean) => void
  setStarsVisible: (visible: boolean) => void
  setTrajectoryVisible: (visible: boolean) => void
  setLabelsVisible: (visible: boolean) => void
  setInitialRadiusRs: (value: number) => void
  setVelocityFactor: (value: number) => void
  setParticleMassDisplay: (value: number) => void
  selectFeature: (feature: BlackHoleFeatureId) => void
  launchParticle: () => void
  reset: () => void
}

function boundedValue(
  key: keyof typeof BLACK_HOLE_PARAMETER_LIMITS,
  value: number,
) {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Black hole parameter "${key}" must be finite.`)
  }
  const limits = BLACK_HOLE_PARAMETER_LIMITS[key]
  const clamped = Math.max(limits.min, Math.min(limits.max, value))
  return key === 'particleCount' ? Math.round(clamped) : clamped
}

export const useBlackHoleStore = create<BlackHoleState>((set) => ({
  ...DEFAULT_BLACK_HOLE_PARAMETERS,
  selectedFeature: 'event-horizon',
  particleLaunchVersion: 0,
  resetVersion: 0,
  setMassSolar: (value) =>
    set({ massSolar: boundedValue('massSolar', value) }),
  setDiskBrightness: (value) =>
    set({ diskBrightness: boundedValue('diskBrightness', value) }),
  setDiskThickness: (value) =>
    set({ diskThickness: boundedValue('diskThickness', value) }),
  setDiskRotationSpeed: (value) =>
    set({ diskRotationSpeed: boundedValue('diskRotationSpeed', value) }),
  setLensingIntensity: (value) =>
    set({ lensingIntensity: boundedValue('lensingIntensity', value) }),
  setParticleCount: (value) =>
    set({ particleCount: boundedValue('particleCount', value) }),
  setJetsVisible: (jetsVisible) => set({ jetsVisible }),
  setStarsVisible: (starsVisible) => set({ starsVisible }),
  setTrajectoryVisible: (trajectoryVisible) => set({ trajectoryVisible }),
  setLabelsVisible: (labelsVisible) => set({ labelsVisible }),
  setInitialRadiusRs: (value) =>
    set({ initialRadiusRs: boundedValue('initialRadiusRs', value) }),
  setVelocityFactor: (value) =>
    set({ velocityFactor: boundedValue('velocityFactor', value) }),
  setParticleMassDisplay: (value) =>
    set({ particleMassDisplay: boundedValue('particleMassDisplay', value) }),
  selectFeature: (selectedFeature) => set({ selectedFeature }),
  launchParticle: () =>
    set((state) => ({
      particleLaunchVersion: state.particleLaunchVersion + 1,
    })),
  reset: () =>
    set((state) => ({
      ...DEFAULT_BLACK_HOLE_PARAMETERS,
      selectedFeature: 'event-horizon',
      particleLaunchVersion: state.particleLaunchVersion + 1,
      resetVersion: state.resetVersion + 1,
    })),
}))
