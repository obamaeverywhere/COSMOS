import { create } from 'zustand'

export const SIMULATION_SPEED_MIN = 0.25
export const SIMULATION_SPEED_MAX = 2

type SimulationState = {
  paused: boolean
  speed: number
  resetVersion: number
  setPaused: (paused: boolean) => void
  setSpeed: (speed: number) => void
  reset: () => void
}

export const useSimulationStore = create<SimulationState>((set) => ({
  paused: false,
  speed: 1,
  resetVersion: 0,
  setPaused: (paused) => set({ paused }),
  setSpeed: (speed) => {
    if (!Number.isFinite(speed)) return
    set({
      speed: Math.max(SIMULATION_SPEED_MIN, Math.min(SIMULATION_SPEED_MAX, speed)),
    })
  },
  reset: () =>
    set((state) => ({ resetVersion: state.resetVersion + 1 })),
}))
