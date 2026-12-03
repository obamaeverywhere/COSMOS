import type { ActionDispatcher, CosmosAction } from './actions'
import type { GestureMessage, TrackedHand } from './gestureProtocol'
import type { ImplementedEnvironmentId } from '../universe/catalog'
import type { GalaxyId } from '../scenes/Galaxy/GalaxyCollisionPhysics'

export const DEFAULT_GESTURE_SENSITIVITY = {
  handRotation: 2.8,
  palmRotation: 0.18,
  twoHandScale: 4,
  swipeRotation: 0.45,
} as const

type GestureMapper = {
  apply(message: GestureMessage): CosmosAction[]
  reset(): CosmosAction[]
}

class GalacticObservatoryGestureMapper implements GestureMapper {
  private previousHands = new Map<string, { x: number; y: number }>()
  private previousTwoHandDistance: number | null = null
  private expansionDirection: -1 | 0 | 1 = 0

  apply(message: GestureMessage) {
    const actions: CosmosAction[] = []
    const handsById = new Map(
      message.hands.map((hand, index) => [this.handId(hand, index), hand]),
    )

    const pinchHand = message.hands.find((hand) => hand.gesture === 'PINCH')
    if (pinchHand) {
      const id = this.handId(pinchHand, message.hands.indexOf(pinchHand))
      const previous = this.previousHands.get(id)
      if (previous) {
        const deltaSeconds = 1 / Math.max(15, message.tracking_fps)
        actions.push({
          type: 'rotate',
          deltaX:
            (pinchHand.position.x - previous.x) *
              DEFAULT_GESTURE_SENSITIVITY.handRotation +
            pinchHand.rotation_velocity *
              deltaSeconds *
              DEFAULT_GESTURE_SENSITIVITY.palmRotation,
          deltaY:
            (pinchHand.position.y - previous.y) *
            DEFAULT_GESTURE_SENSITIVITY.handRotation,
        })
      }
    }

    if (message.interaction.two_hand_distance !== null) {
      if (this.previousTwoHandDistance !== null) {
        const distanceDelta =
          message.interaction.two_hand_distance - this.previousTwoHandDistance
        actions.push({
          type: 'scale',
          delta: distanceDelta * DEFAULT_GESTURE_SENSITIVITY.twoHandScale,
        })
      }
      this.previousTwoHandDistance = message.interaction.two_hand_distance
    } else {
      this.previousTwoHandDistance = null
    }

    const direction =
      message.interaction.two_hand_gesture === 'EXPAND'
        ? 1
        : message.interaction.two_hand_gesture === 'CONTRACT' ||
            message.hands.some((hand) => hand.gesture === 'CLOSED_FIST')
          ? -1
          : 0
    if (this.expansionDirection !== direction) {
      this.expansionDirection = direction
      actions.push({ type: 'setExpansion', direction })
    }

    for (const swipe of message.interaction.swipe_events) {
      actions.push({
        type: 'rotate',
        deltaX:
          swipe === 'RIGHT'
            ? DEFAULT_GESTURE_SENSITIVITY.swipeRotation
            : -DEFAULT_GESTURE_SENSITIVITY.swipeRotation,
        deltaY: 0,
      })
    }

    this.previousHands = new Map(
      [...handsById].map(([id, hand]) => [id, hand.position]),
    )
    return actions
  }

  reset() {
    this.previousHands.clear()
    this.previousTwoHandDistance = null
    const actions: CosmosAction[] =
      this.expansionDirection === 0
        ? []
        : [{ type: 'setExpansion', direction: 0 }]
    this.expansionDirection = 0
    return actions
  }

  private handId(hand: TrackedHand, index: number) {
    return `${hand.handedness}:${index}`
  }
}

class GalaxyCollisionGestureMapper implements GestureMapper {
  private previousPinch: { x: number; y: number; galaxy: GalaxyId } | null =
    null
  private previousTwoHandDistance: number | null = null
  private fistActive = false

  apply(message: GestureMessage) {
    const actions: CosmosAction[] = []
    const pinchHand = message.hands.find((hand) => hand.gesture === 'PINCH')
    if (pinchHand) {
      if (!this.previousPinch) {
        const galaxy = this.galaxyAt(pinchHand.position.x)
        actions.push({
          type: 'collisionSelectGalaxy',
          galaxy,
        })
        this.previousPinch = {
          ...pinchHand.position,
          galaxy,
        }
      } else {
        actions.push({
          type: 'collisionMoveGalaxy',
          galaxy: this.previousPinch.galaxy,
          deltaX: (pinchHand.position.x - this.previousPinch.x) * 9,
          deltaZ: (this.previousPinch.y - pinchHand.position.y) * 7,
        })
        this.previousPinch = {
          ...pinchHand.position,
          galaxy: this.previousPinch.galaxy,
        }
      }
    } else {
      this.previousPinch = null
    }

    const distance = message.interaction.two_hand_distance
    if (distance !== null) {
      if (this.previousTwoHandDistance !== null) {
        actions.push({
          type: 'collisionAdjustSeparation',
          delta:
            (distance - this.previousTwoHandDistance) *
            DEFAULT_GESTURE_SENSITIVITY.twoHandScale,
        })
      }
      this.previousTwoHandDistance = distance
    } else {
      this.previousTwoHandDistance = null
    }

    const fistActive = message.hands.some(
      (hand) => hand.gesture === 'CLOSED_FIST',
    )
    if (fistActive && !this.fistActive) {
      actions.push({ type: 'collisionGravityPulse' })
    }
    this.fistActive = fistActive

    for (const swipe of message.interaction.swipe_events) {
      actions.push({
        type: 'rotate',
        deltaX:
          swipe === 'RIGHT'
            ? DEFAULT_GESTURE_SENSITIVITY.swipeRotation
            : -DEFAULT_GESTURE_SENSITIVITY.swipeRotation,
        deltaY: 0,
      })
    }
    return actions
  }

  reset() {
    this.previousPinch = null
    this.previousTwoHandDistance = null
    this.fistActive = false
    return []
  }

  private galaxyAt(x: number): GalaxyId {
    return x < 0.5 ? 'A' : 'B'
  }
}

class SolarSystemGestureMapper implements GestureMapper {
  private previousPinch: { x: number; y: number } | null = null
  private previousTwoHandDistance: number | null = null
  private expansionDirection: -1 | 0 | 1 = 0

  apply(message: GestureMessage) {
    const actions: CosmosAction[] = []
    const pinchHand = message.hands.find((hand) => hand.gesture === 'PINCH')
    if (pinchHand && this.previousPinch) {
      actions.push({
        type: 'rotate',
        deltaX:
          (pinchHand.position.x - this.previousPinch.x) *
          DEFAULT_GESTURE_SENSITIVITY.handRotation,
        deltaY:
          (pinchHand.position.y - this.previousPinch.y) *
          DEFAULT_GESTURE_SENSITIVITY.handRotation,
      })
    }
    this.previousPinch = pinchHand ? { ...pinchHand.position } : null

    const distance = message.interaction.two_hand_distance
    if (distance !== null) {
      if (this.previousTwoHandDistance !== null) {
        actions.push({
          type: 'scale',
          delta:
            (distance - this.previousTwoHandDistance) *
            DEFAULT_GESTURE_SENSITIVITY.twoHandScale,
        })
      }
      this.previousTwoHandDistance = distance
    } else {
      this.previousTwoHandDistance = null
    }

    const direction = message.hands.some((hand) => hand.gesture === 'OPEN_PALM')
      ? 1
      : message.hands.some((hand) => hand.gesture === 'CLOSED_FIST')
        ? -1
        : 0
    if (direction !== this.expansionDirection) {
      actions.push({ type: 'setExpansion', direction })
      this.expansionDirection = direction
    }

    for (const swipe of message.interaction.swipe_events) {
      actions.push({
        type: 'rotate',
        deltaX:
          swipe === 'RIGHT'
            ? DEFAULT_GESTURE_SENSITIVITY.swipeRotation
            : -DEFAULT_GESTURE_SENSITIVITY.swipeRotation,
        deltaY: 0,
      })
    }
    return actions
  }

  reset() {
    this.previousPinch = null
    this.previousTwoHandDistance = null
    const actions: CosmosAction[] =
      this.expansionDirection === 0
        ? []
        : [{ type: 'setExpansion', direction: 0 }]
    this.expansionDirection = 0
    return actions
  }
}

class BlackHoleGestureMapper implements GestureMapper {
  private previousPinch: { x: number; y: number } | null = null
  private previousTwoHandDistance: number | null = null
  private expansionDirection: -1 | 0 | 1 = 0

  apply(message: GestureMessage) {
    const actions: CosmosAction[] = []
    const pinchHand = message.hands.find((hand) => hand.gesture === 'PINCH')
    if (pinchHand && this.previousPinch) {
      actions.push({
        type: 'rotate',
        deltaX:
          (pinchHand.position.x - this.previousPinch.x) *
          DEFAULT_GESTURE_SENSITIVITY.handRotation,
        deltaY:
          (pinchHand.position.y - this.previousPinch.y) *
          DEFAULT_GESTURE_SENSITIVITY.handRotation,
      })
    }
    this.previousPinch = pinchHand ? { ...pinchHand.position } : null

    const distance = message.interaction.two_hand_distance
    if (distance !== null) {
      if (this.previousTwoHandDistance !== null) {
        actions.push({
          type: 'scale',
          delta:
            (distance - this.previousTwoHandDistance) *
            DEFAULT_GESTURE_SENSITIVITY.twoHandScale,
        })
      }
      this.previousTwoHandDistance = distance
    } else {
      this.previousTwoHandDistance = null
    }

    const direction = message.hands.some((hand) => hand.gesture === 'OPEN_PALM')
      ? 1
      : message.hands.some((hand) => hand.gesture === 'CLOSED_FIST')
        ? -1
        : 0
    if (direction !== this.expansionDirection) {
      actions.push({ type: 'setExpansion', direction })
      this.expansionDirection = direction
    }

    for (const swipe of message.interaction.swipe_events) {
      actions.push({
        type: 'rotate',
        deltaX:
          swipe === 'RIGHT'
            ? DEFAULT_GESTURE_SENSITIVITY.swipeRotation
            : -DEFAULT_GESTURE_SENSITIVITY.swipeRotation,
        deltaY: 0,
      })
    }
    return actions
  }

  reset() {
    this.previousPinch = null
    this.previousTwoHandDistance = null
    const actions: CosmosAction[] =
      this.expansionDirection === 0
        ? []
        : [{ type: 'setExpansion', direction: 0 }]
    this.expansionDirection = 0
    return actions
  }
}

class NebulaGestureMapper implements GestureMapper {
  private previousPinch: { x: number; y: number } | null = null
  private previousTwoHandDistance: number | null = null
  private expansionDirection: -1 | 0 | 1 = 0

  apply(message: GestureMessage) {
    const actions: CosmosAction[] = []
    const pinchHand = message.hands.find((hand) => hand.gesture === 'PINCH')
    if (pinchHand && this.previousPinch) {
      actions.push({
        type: 'rotate',
        deltaX:
          (pinchHand.position.x - this.previousPinch.x) *
          DEFAULT_GESTURE_SENSITIVITY.handRotation,
        deltaY:
          (pinchHand.position.y - this.previousPinch.y) *
          DEFAULT_GESTURE_SENSITIVITY.handRotation,
      })
    }
    this.previousPinch = pinchHand ? { ...pinchHand.position } : null

    const distance = message.interaction.two_hand_distance
    if (distance !== null) {
      if (this.previousTwoHandDistance !== null) {
        actions.push({
          type: 'scale',
          delta:
            (distance - this.previousTwoHandDistance) *
            DEFAULT_GESTURE_SENSITIVITY.twoHandScale,
        })
      }
      this.previousTwoHandDistance = distance
    } else {
      this.previousTwoHandDistance = null
    }

    const direction = message.hands.some((hand) => hand.gesture === 'OPEN_PALM')
      ? 1
      : message.hands.some((hand) => hand.gesture === 'CLOSED_FIST')
        ? -1
        : 0
    if (direction !== this.expansionDirection) {
      actions.push({ type: 'setExpansion', direction })
      this.expansionDirection = direction
    }

    for (const swipe of message.interaction.swipe_events) {
      actions.push({
        type: 'rotate',
        deltaX:
          swipe === 'RIGHT'
            ? DEFAULT_GESTURE_SENSITIVITY.swipeRotation
            : -DEFAULT_GESTURE_SENSITIVITY.swipeRotation,
        deltaY: 0,
      })
    }
    return actions
  }

  reset() {
    this.previousPinch = null
    this.previousTwoHandDistance = null
    const actions: CosmosAction[] =
      this.expansionDirection === 0
        ? []
        : [{ type: 'setExpansion', direction: 0 }]
    this.expansionDirection = 0
    return actions
  }
}

export function createGestureMapper(
  environmentId: ImplementedEnvironmentId,
): GestureMapper {
  switch (environmentId) {
    case 'galactic-observatory':
      return new GalacticObservatoryGestureMapper()
    case 'galaxy-collision-simulator':
      return new GalaxyCollisionGestureMapper()
    case 'solar-system-explorer':
      return new SolarSystemGestureMapper()
    case 'black-hole-laboratory':
      return new BlackHoleGestureMapper()
    case 'nebula-laboratory':
      return new NebulaGestureMapper()
  }
}

export function dispatchMappedActions(
  actions: readonly CosmosAction[],
  dispatch: ActionDispatcher,
) {
  for (const action of actions) dispatch(action)
}
