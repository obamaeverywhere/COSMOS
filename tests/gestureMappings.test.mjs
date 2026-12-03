import assert from 'node:assert/strict'
import test from 'node:test'

const { createGestureMapper } = await import(process.env.COSMOS_GESTURE_MAPPER_MODULE)

function hand(x, y, gesture = 'NEUTRAL') {
  return {
    handedness: 'Right',
    gesture,
    position: { x, y },
    rotation_velocity: 0,
  }
}

function message({
  hands = [],
  distance = null,
  twoHandGesture = 'NONE',
  swipes = [],
} = {}) {
  return {
    tracking_fps: 30,
    hands,
    interaction: {
      two_hand_distance: distance,
      two_hand_gesture: twoHandGesture,
      swipe_events: swipes,
    },
  }
}

test('Observatory pinch movement maps to damp-free view rotation actions', () => {
  const mapper = createGestureMapper('galactic-observatory')
  assert.deepEqual(mapper.apply(message({ hands: [hand(0.5, 0.5, 'PINCH')] })), [])

  const [rotation] = mapper.apply(
    message({ hands: [hand(0.6, 0.55, 'PINCH')] }),
  )
  assert.equal(rotation.type, 'rotate')
  assert.ok(Math.abs(rotation.deltaX - 0.28) < 1e-12)
  assert.ok(Math.abs(rotation.deltaY - 0.14) < 1e-12)
})

test('two-hand distance maps to scale and expansion actions', () => {
  const mapper = createGestureMapper('galactic-observatory')
  mapper.apply(message({ distance: 0.4, twoHandGesture: 'HOLD' }))

  const actions = mapper.apply(
    message({ distance: 0.5, twoHandGesture: 'EXPAND' }),
  )
  assert.equal(actions[0].type, 'scale')
  assert.ok(Math.abs(actions[0].delta - 0.4) < 1e-12)
  assert.deepEqual(actions[1], { type: 'setExpansion', direction: 1 })
})

test('fist contraction and swipe actions remain distinct', () => {
  const mapper = createGestureMapper('galactic-observatory')
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.5, 0.5, 'CLOSED_FIST')] })),
    [{ type: 'setExpansion', direction: -1 }],
  )
  const swipeMapper = createGestureMapper('galactic-observatory')
  assert.deepEqual(
    swipeMapper.apply(message({ swipes: ['LEFT'] })),
    [{ type: 'rotate', deltaX: -0.45, deltaY: 0 }],
  )
})

test('reset clears mapper history and releases active expansion', () => {
  const mapper = createGestureMapper('galactic-observatory')
  mapper.apply(message({ hands: [hand(0.5, 0.5, 'CLOSED_FIST')] }))

  assert.deepEqual(mapper.reset(), [{ type: 'setExpansion', direction: 0 }])
  assert.deepEqual(mapper.reset(), [])
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.5, 0.5, 'PINCH')] })),
    [],
  )
})

test('collision gestures select and move a galaxy, adjust separation, and pulse gravity once', () => {
  const mapper = createGestureMapper('galaxy-collision-simulator')
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.3, 0.5, 'PINCH')], distance: 0.4 })),
    [{ type: 'collisionSelectGalaxy', galaxy: 'A' }],
  )

  const moved = mapper.apply(
    message({ hands: [hand(0.4, 0.45, 'PINCH')], distance: 0.45 }),
  )
  assert.equal(moved[0].type, 'collisionMoveGalaxy')
  assert.equal(moved[0].galaxy, 'A')
  assert.ok(Math.abs(moved[0].deltaX - 0.9) < 1e-12)
  assert.ok(Math.abs(moved[0].deltaZ - 0.35) < 1e-12)
  assert.equal(moved[1].type, 'collisionAdjustSeparation')
  assert.ok(Math.abs(moved[1].delta - 0.2) < 1e-12)

  const fistActions = mapper.apply(
    message({ hands: [hand(0.4, 0.45, 'CLOSED_FIST')] }),
  )
  assert.deepEqual(fistActions, [{ type: 'collisionGravityPulse' }])
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.4, 0.45, 'CLOSED_FIST')] })),
    [],
  )
})

test('collision pinch selects by mirrored screen position and swipe rotates the view', () => {
  const mapper = createGestureMapper('galaxy-collision-simulator')
  assert.deepEqual(
    mapper.apply(
      message({ hands: [hand(0.75, 0.5, 'PINCH')], swipes: ['RIGHT'] }),
    ),
    [
      { type: 'collisionSelectGalaxy', galaxy: 'B' },
      { type: 'rotate', deltaX: 0.45, deltaY: 0 },
    ],
  )
})

test('Solar System gestures rotate, zoom, and release expansion on mapper reset', () => {
  const mapper = createGestureMapper('solar-system-explorer')
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.5, 0.5, 'OPEN_PALM')] })),
    [{ type: 'setExpansion', direction: 1 }],
  )
  assert.deepEqual(mapper.apply(message()), [
    { type: 'setExpansion', direction: 0 },
  ])

  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.6, 0.55, 'PINCH')], distance: 0.4 })),
    [],
  )
  const actions = mapper.apply(
    message({
      hands: [hand(0.7, 0.6, 'PINCH')],
      distance: 0.5,
      swipes: ['RIGHT'],
    }),
  )
  assert.deepEqual(
    actions.map(({ type }) => type),
    ['rotate', 'scale', 'rotate'],
  )
  assert.ok(Math.abs(actions[0].deltaX - 0.28) < 1e-12)
  assert.ok(Math.abs(actions[0].deltaY - 0.14) < 1e-12)
  assert.ok(Math.abs(actions[1].delta - 0.4) < 1e-12)
  assert.equal(actions[2].deltaX, 0.45)
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.7, 0.6, 'CLOSED_FIST')] })),
    [{ type: 'setExpansion', direction: -1 }],
  )
  assert.deepEqual(mapper.reset(), [{ type: 'setExpansion', direction: 0 }])
})

test('Black Hole gestures rotate, zoom, and control disk emission contextually', () => {
  const mapper = createGestureMapper('black-hole-laboratory')
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.5, 0.5, 'OPEN_PALM')] })),
    [{ type: 'setExpansion', direction: 1 }],
  )
  assert.deepEqual(mapper.reset(), [{ type: 'setExpansion', direction: 0 }])

  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.6, 0.55, 'PINCH')], distance: 0.4 })),
    [],
  )
  const actions = mapper.apply(
    message({
      hands: [hand(0.7, 0.6, 'PINCH')],
      distance: 0.5,
      swipes: ['LEFT'],
    }),
  )
  assert.deepEqual(
    actions.map(({ type }) => type),
    ['rotate', 'scale', 'rotate'],
  )
  assert.ok(Math.abs(actions[0].deltaX - 0.28) < 1e-12)
  assert.ok(Math.abs(actions[0].deltaY - 0.14) < 1e-12)
  assert.ok(Math.abs(actions[1].delta - 0.4) < 1e-12)
  assert.equal(actions[2].deltaX, -0.45)
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.7, 0.6, 'CLOSED_FIST')] })),
    [{ type: 'setExpansion', direction: -1 }],
  )
  assert.deepEqual(mapper.reset(), [{ type: 'setExpansion', direction: 0 }])
})

test('Nebula gestures rotate, scale, disperse, contract, and release on reset', () => {
  const mapper = createGestureMapper('nebula-laboratory')
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.5, 0.5, 'OPEN_PALM')] })),
    [{ type: 'setExpansion', direction: 1 }],
  )
  assert.deepEqual(mapper.apply(message()), [
    { type: 'setExpansion', direction: 0 },
  ])
  mapper.apply(message({ hands: [hand(0.6, 0.55, 'PINCH')], distance: 0.4 }))
  const actions = mapper.apply(
    message({
      hands: [hand(0.7, 0.6, 'PINCH')],
      distance: 0.5,
      swipes: ['RIGHT'],
    }),
  )
  assert.deepEqual(
    actions.map(({ type }) => type),
    ['rotate', 'scale', 'rotate'],
  )
  assert.ok(Math.abs(actions[0].deltaX - 0.28) < 1e-12)
  assert.ok(Math.abs(actions[1].delta - 0.4) < 1e-12)
  assert.equal(actions[2].deltaX, 0.45)
  assert.deepEqual(
    mapper.apply(message({ hands: [hand(0.7, 0.6, 'CLOSED_FIST')] })),
    [{ type: 'setExpansion', direction: -1 }],
  )
  assert.deepEqual(mapper.reset(), [{ type: 'setExpansion', direction: 0 }])
})
