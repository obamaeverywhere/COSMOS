import type { GestureMessage } from './gestureProtocol'
import type { ImplementedEnvironmentId } from '../universe/catalog'
import type { GalaxyId } from '../scenes/Galaxy/GalaxyCollisionPhysics'

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected'

export type CosmosAction =
  | { type: 'rotate'; deltaX: number; deltaY: number }
  | { type: 'scale'; delta: number }
  | { type: 'setExpansion'; direction: -1 | 0 | 1 }
  | { type: 'reset' }
  | { type: 'connectionStatus'; status: ConnectionStatus }
  | { type: 'gestureUpdate'; message: GestureMessage }
  | { type: 'navigateEnvironment'; environmentId: ImplementedEnvironmentId }
  | { type: 'navigateBack' }
  | { type: 'collisionSelectGalaxy'; galaxy: GalaxyId }
  | {
      type: 'collisionMoveGalaxy'
      galaxy: GalaxyId
      deltaX: number
      deltaZ: number
    }
  | { type: 'collisionAdjustSeparation'; delta: number }
  | { type: 'collisionGravityPulse' }

export type ActionDispatcher = (action: CosmosAction) => void
