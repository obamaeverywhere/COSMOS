import { create } from 'zustand'
import type {
  ActionDispatcher,
  ConnectionStatus,
  CosmosAction,
} from '../input/actions'
import type { TrackedHand } from '../input/gestureProtocol'
import {
  DEFAULT_ENVIRONMENT_ID,
  type ImplementedEnvironmentId,
} from '../universe/catalog'

type CosmosState = {
  rotationX: number
  rotationY: number
  scale: number
  expansionDirection: -1 | 0 | 1
  actionLabel: string
  connectionStatus: ConnectionStatus
  interactionActive: boolean
  trackedHands: TrackedHand[]
  trackingFps: number
  networkLatencyMs: number
  twoHandVelocity: number
  twoHandGesture: 'NONE' | 'HOLD' | 'EXPAND' | 'CONTRACT'
  activeEnvironmentId: ImplementedEnvironmentId
  environmentHistory: ImplementedEnvironmentId[]
  dispatchAction: ActionDispatcher
}

const initialView = {
  rotationX: 0,
  rotationY: 0,
  scale: 1,
  expansionDirection: 0 as const,
  actionLabel: 'READY',
  connectionStatus: 'disconnected' as const,
  interactionActive: false,
  trackedHands: [] as TrackedHand[],
  trackingFps: 0,
  networkLatencyMs: 0,
  twoHandVelocity: 0,
  twoHandGesture: 'NONE' as const,
  activeEnvironmentId: DEFAULT_ENVIRONMENT_ID,
  environmentHistory: [],
}

const initialViewControls = {
  rotationX: 0,
  rotationY: 0,
  scale: 1,
  expansionDirection: 0 as const,
  actionLabel: 'READY',
}

export const useCosmosStore = create<CosmosState>((set) => ({
  ...initialView,
  dispatchAction: (action: CosmosAction) => {
    switch (action.type) {
      case 'rotate':
        set((state) => ({
          rotationX: Math.max(-1.25, Math.min(1.25, state.rotationX + action.deltaY)),
          rotationY: state.rotationY + action.deltaX,
        }))
        break
      case 'scale':
        set((state) => ({
          scale: Math.max(0.55, Math.min(2.4, state.scale + action.delta)),
        }))
        break
      case 'setExpansion':
        set({
          expansionDirection: action.direction,
          actionLabel:
            action.direction > 0 ? 'EXPAND' : action.direction < 0 ? 'CONTRACT' : 'READY',
        })
        break
      case 'reset':
        set(initialViewControls)
        break
      case 'connectionStatus':
        if (action.status === 'disconnected') {
          set({
            connectionStatus: action.status,
            interactionActive: false,
            trackedHands: [],
            trackingFps: 0,
            networkLatencyMs: 0,
            twoHandVelocity: 0,
            twoHandGesture: 'NONE',
            expansionDirection: 0,
            actionLabel: 'READY',
          })
        } else {
          set({ connectionStatus: action.status })
        }
        break
      case 'gestureUpdate':
        set({
          trackedHands: action.message.hands,
          interactionActive: action.message.interaction.active,
          trackingFps: action.message.tracking_fps,
          networkLatencyMs: Math.max(0, Date.now() - action.message.sent_at_ms),
          twoHandVelocity: action.message.interaction.two_hand_velocity,
          twoHandGesture: action.message.interaction.two_hand_gesture,
        })
        break
      case 'navigateEnvironment':
        set((state) => {
          if (state.activeEnvironmentId === action.environmentId) return state
          return {
            ...initialViewControls,
            activeEnvironmentId: action.environmentId,
            environmentHistory: [
              ...state.environmentHistory,
              state.activeEnvironmentId,
            ].slice(-32),
          }
        })
        break
      case 'navigateBack':
        set((state) => {
          const previousEnvironment = state.environmentHistory.at(-1)
          if (!previousEnvironment) return state
          return {
            ...initialViewControls,
            activeEnvironmentId: previousEnvironment,
            environmentHistory: state.environmentHistory.slice(0, -1),
          }
        })
        break
    }
  },
}))
