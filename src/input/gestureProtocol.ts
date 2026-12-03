export type GestureName =
  | 'OPEN_PALM'
  | 'CLOSED_FIST'
  | 'PINCH'
  | 'NEUTRAL'
  | 'LOW_CONFIDENCE'

export type Point3 = {
  x: number
  y: number
  z: number
}

export type TrackedHand = {
  handedness: string
  confidence: number
  gesture: GestureName
  raw_gesture: GestureName
  pinching: boolean
  pinch_ratio: number | null
  position: { x: number; y: number }
  velocity: { x: number; y: number }
  palm_angle: number
  rotation_velocity: number
  swipe: 'LEFT' | 'RIGHT' | null
  extended_fingers: number
  opencv_finger_count: number | null
  finger_count_agrees: boolean | null
  flow_velocity: { x: number; y: number }
  landmarks: Point3[]
}

export type GestureMessage = {
  type: 'hand_update'
  version: 1
  timestamp_ms: number
  sent_at_ms: number
  tracking_fps: number
  inference_ms: number
  motion: { active: boolean; ratio: number }
  hands: TrackedHand[]
  interaction: {
    active: boolean
    two_hand_distance: number | null
    two_hand_velocity: number
    two_hand_gesture: 'NONE' | 'HOLD' | 'EXPAND' | 'CONTRACT'
    swipe_events: Array<'LEFT' | 'RIGHT'>
  }
}

const gestures = new Set<GestureName>([
  'OPEN_PALM',
  'CLOSED_FIST',
  'PINCH',
  'NEUTRAL',
  'LOW_CONFIDENCE',
])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isPoint(value: unknown): value is Point3 {
  return (
    isRecord(value) &&
    isFiniteNumber(value.x) &&
    isFiniteNumber(value.y) &&
    isFiniteNumber(value.z) &&
    value.x >= -0.5 &&
    value.x <= 1.5 &&
    value.y >= -0.5 &&
    value.y <= 1.5
  )
}

function isHand(value: unknown): value is TrackedHand {
  if (!isRecord(value) || !isRecord(value.position) || !isRecord(value.velocity)) {
    return false
  }
  return (
    typeof value.handedness === 'string' &&
    isFiniteNumber(value.confidence) &&
    value.confidence >= 0 &&
    value.confidence <= 1 &&
    gestures.has(value.gesture as GestureName) &&
    gestures.has(value.raw_gesture as GestureName) &&
    typeof value.pinching === 'boolean' &&
    (value.pinch_ratio === null || isFiniteNumber(value.pinch_ratio)) &&
    isFiniteNumber(value.position.x) &&
    isFiniteNumber(value.position.y) &&
    isFiniteNumber(value.velocity.x) &&
    isFiniteNumber(value.velocity.y) &&
    isFiniteNumber(value.palm_angle) &&
    isFiniteNumber(value.rotation_velocity) &&
    (value.swipe === null || value.swipe === 'LEFT' || value.swipe === 'RIGHT') &&
    Number.isInteger(value.extended_fingers) &&
    (value.opencv_finger_count === null ||
      Number.isInteger(value.opencv_finger_count)) &&
    (value.finger_count_agrees === null ||
      typeof value.finger_count_agrees === 'boolean') &&
    isRecord(value.flow_velocity) &&
    isFiniteNumber(value.flow_velocity.x) &&
    isFiniteNumber(value.flow_velocity.y) &&
    Array.isArray(value.landmarks) &&
    value.landmarks.length === 21 &&
    value.landmarks.every(isPoint)
  )
}

export function isGestureMessage(value: unknown): value is GestureMessage {
  if (!isRecord(value) || !isRecord(value.interaction) || !isRecord(value.motion)) {
    return false
  }
  const interaction = value.interaction
  return (
    value.type === 'hand_update' &&
    value.version === 1 &&
    isFiniteNumber(value.timestamp_ms) &&
    isFiniteNumber(value.sent_at_ms) &&
    isFiniteNumber(value.tracking_fps) &&
    isFiniteNumber(value.inference_ms) &&
    typeof value.motion.active === 'boolean' &&
    isFiniteNumber(value.motion.ratio) &&
    Array.isArray(value.hands) &&
    value.hands.length <= 2 &&
    value.hands.every(isHand) &&
    typeof interaction.active === 'boolean' &&
    (interaction.two_hand_distance === null ||
      isFiniteNumber(interaction.two_hand_distance)) &&
    isFiniteNumber(interaction.two_hand_velocity) &&
    (interaction.two_hand_gesture === 'NONE' ||
      interaction.two_hand_gesture === 'HOLD' ||
      interaction.two_hand_gesture === 'EXPAND' ||
      interaction.two_hand_gesture === 'CONTRACT') &&
    Array.isArray(interaction.swipe_events) &&
    interaction.swipe_events.every((event) => event === 'LEFT' || event === 'RIGHT')
  )
}
