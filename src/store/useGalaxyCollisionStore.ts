import { create } from 'zustand'
import {
  DEFAULT_COLLISION_SETTINGS,
  type GalaxyId,
} from '../scenes/Galaxy/GalaxyCollisionPhysics'

export const COLLISION_CONTROL_LIMITS = {
  mass: { min: 0.4, max: 2 },
  separation: { min: 5, max: 16 },
  velocity: { min: 0.05, max: 1.5 },
  angle: { min: -45, max: 45 },
} as const

type InitialConditionKey =
  | 'initialSeparation'
  | 'relativeVelocity'
  | 'orbitalAngle'

type GalaxyMoveCommand = {
  galaxy: GalaxyId
  deltaX: number
  deltaZ: number
}

type GalaxyCollisionState = {
  massA: number
  massB: number
  initialSeparation: number
  relativeVelocity: number
  orbitalAngle: number
  particlesVisible: boolean
  trailsVisible: boolean
  selectedGalaxy: GalaxyId | null
  initialConditionsVersion: number
  moveCommand: GalaxyMoveCommand | null
  moveVersion: number
  separationAdjustment: number
  separationVersion: number
  gravityPulseVersion: number
  setMass: (galaxy: GalaxyId, mass: number) => void
  setInitialCondition: (key: InitialConditionKey, value: number) => void
  setParticlesVisible: (visible: boolean) => void
  setTrailsVisible: (visible: boolean) => void
  selectGalaxy: (galaxy: GalaxyId | null) => void
  moveGalaxy: (galaxy: GalaxyId, deltaX: number, deltaZ: number) => void
  adjustSeparation: (delta: number) => void
  triggerGravityPulse: () => void
  reset: () => void
}

function requireFinite(value: number, label: string) {
  if (!Number.isFinite(value)) {
    throw new RangeError(`${label} must be finite.`)
  }
}

const initialCollisionControls = {
  ...DEFAULT_COLLISION_SETTINGS,
  particlesVisible: true,
  trailsVisible: true,
}

export const useGalaxyCollisionStore = create<GalaxyCollisionState>((set) => ({
  ...initialCollisionControls,
  selectedGalaxy: null,
  initialConditionsVersion: 0,
  moveCommand: null,
  moveVersion: 0,
  separationAdjustment: 0,
  separationVersion: 0,
  gravityPulseVersion: 0,
  setMass: (galaxy, mass) => {
    requireFinite(mass, 'Galaxy mass')
    const safeMass = Math.max(
      COLLISION_CONTROL_LIMITS.mass.min,
      Math.min(COLLISION_CONTROL_LIMITS.mass.max, mass),
    )
    set(galaxy === 'A' ? { massA: safeMass } : { massB: safeMass })
  },
  setInitialCondition: (key, value) => {
    requireFinite(value, key)
    const limits =
      key === 'initialSeparation'
        ? COLLISION_CONTROL_LIMITS.separation
        : key === 'relativeVelocity'
          ? COLLISION_CONTROL_LIMITS.velocity
          : COLLISION_CONTROL_LIMITS.angle
    const safeValue = Math.max(limits.min, Math.min(limits.max, value))
    set((state) => ({
      [key]: safeValue,
      initialConditionsVersion: state.initialConditionsVersion + 1,
      separationAdjustment: 0,
      separationVersion: state.separationVersion + 1,
    }))
  },
  setParticlesVisible: (visible) => set({ particlesVisible: visible }),
  setTrailsVisible: (visible) => set({ trailsVisible: visible }),
  selectGalaxy: (galaxy) => set({ selectedGalaxy: galaxy }),
  moveGalaxy: (galaxy, deltaX, deltaZ) => {
    requireFinite(deltaX, 'Galaxy horizontal movement')
    requireFinite(deltaZ, 'Galaxy depth movement')
    set((state) => ({
      moveCommand: { galaxy, deltaX, deltaZ },
      moveVersion: state.moveVersion + 1,
    }))
  },
  adjustSeparation: (delta) => {
    requireFinite(delta, 'Galaxy separation adjustment')
    set((state) => ({
      separationAdjustment: Math.max(
        -8,
        Math.min(8, state.separationAdjustment + delta),
      ),
      separationVersion: state.separationVersion + 1,
    }))
  },
  triggerGravityPulse: () =>
    set((state) => ({ gravityPulseVersion: state.gravityPulseVersion + 1 })),
  reset: () =>
    set((state) => ({
      ...initialCollisionControls,
      selectedGalaxy: null,
      initialConditionsVersion: state.initialConditionsVersion + 1,
      moveCommand: null,
      moveVersion: state.moveVersion + 1,
      separationAdjustment: 0,
      separationVersion: state.separationVersion + 1,
      gravityPulseVersion: state.gravityPulseVersion + 1,
    })),
}))
