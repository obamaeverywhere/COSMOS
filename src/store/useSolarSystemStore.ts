import { create } from 'zustand'
import {
  ALL_SOLAR_SYSTEM_BODY_IDS,
  type SolarSystemBodyId,
} from '../universe/solarSystemData'

type SolarSystemState = {
  visibleBodies: Record<SolarSystemBodyId, boolean>
  showOrbits: boolean
  showLabels: boolean
  selectedBody: SolarSystemBodyId | null
  focusVersion: number
  setBodyVisible: (body: SolarSystemBodyId, visible: boolean) => void
  setShowOrbits: (visible: boolean) => void
  setShowLabels: (visible: boolean) => void
  selectBody: (body: SolarSystemBodyId) => void
  focusSelectedBody: () => void
  reset: () => void
}

function defaultVisibility() {
  return Object.fromEntries(
    ALL_SOLAR_SYSTEM_BODY_IDS.map((id) => [id, true]),
  ) as Record<SolarSystemBodyId, boolean>
}

const initialSolarSystemState = {
  visibleBodies: defaultVisibility(),
  showOrbits: true,
  showLabels: false,
  selectedBody: null,
  focusVersion: 0,
}

export const useSolarSystemStore = create<SolarSystemState>((set) => ({
  ...initialSolarSystemState,
  setBodyVisible: (body, visible) =>
    set((state) => ({
      visibleBodies: { ...state.visibleBodies, [body]: visible },
    })),
  setShowOrbits: (showOrbits) => set({ showOrbits }),
  setShowLabels: (showLabels) => set({ showLabels }),
  selectBody: (selectedBody) => set({ selectedBody }),
  focusSelectedBody: () =>
    set((state) => ({
      focusVersion:
        state.selectedBody === null ? state.focusVersion : state.focusVersion + 1,
    })),
  reset: () =>
    set((state) => ({
      ...initialSolarSystemState,
      visibleBodies: defaultVisibility(),
      focusVersion: state.focusVersion + 1,
    })),
}))
