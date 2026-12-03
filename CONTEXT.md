# COSMOS Project Context

This file is a handoff summary for future development sessions. Keep it aligned
with the implementation; use the linked source files as the source of truth.

## Project goal

COSMOS is one interactive universe application with a Python/OpenCV hand-vision
engine and a React Three Fiber renderer. Environments share rendering, input,
navigation, and simulation controls. The **Galactic Observatory**, **Solar
System Explorer**, **Black Hole Laboratory**, **Galaxy Collision Simulator**,
and **Nebula Laboratory** are implemented. The galaxies use procedural artwork;
collision dynamics are simplified and not a validated N-body simulation. The Solar System uses
approximate JPL Keplerian elements and a deliberately compressed display scale.
Preserve the Observatory and its mouse/keyboard and hand controls, and do not
present planned labs as implemented.

## Architecture

- **Vision/backend:** `python -m backend.main` starts camera capture, tracking,
  gesture processing, the OpenCV debug window, and the WebSocket server.
  OpenCV handles image preprocessing and motion/flow/contour analysis;
  MediaPipe supplies hand landmarks.
- **Transport:** [websocket_server.py](backend/server/websocket_server.py)
  publishes the latest tracked frame to connected browser clients. It runs the
  server on its own thread, sends compact JSON, and does not queue old frames
  for the browser.
- **Browser input:** `WebSocketGestureSource` validates incoming payloads and
  delegates them to the active environment's explicit mapper in
  `src/input/gestureMappings.ts`. Mappers emit the same typed actions used by
  the mouse/keyboard source. Scene code does not consume raw camera messages.
- **Environment catalog/registry:** `src/universe/catalog.ts` holds typed
  metadata, categories, planned/implemented status, default configuration, and
  supported interactions. `src/universe/registry.ts` binds environment IDs to
  scene components and load states. The Observatory, Solar System Explorer,
  Black Hole Laboratory, Collision Simulator, and Nebula Laboratory are
  implemented; two roadmap entries are explicitly planned and unavailable.
- **Scene:** one React Three Fiber canvas selects the active registered
  environment. A keyed scene mount allows environment-local state and resources
  to be released on transition. The Observatory renders a deterministic
  72,000-point, four-arm galaxy. The Collision Simulator renders two
  deterministic galaxies with 7,000 and 5,000 particles by default. The Solar
  System Explorer renders the Sun and eight planets with live Keplerian orbits.
  The Black Hole Laboratory renders a shader-driven disk and star field,
  Schwarzschild feature markers, optional schematic jets, approximate lensing,
  and one test particle.
- Nebula Laboratory renders seeded cloud clumps, curved filaments, diffuse gas,
  dust, and embedded lights as layered point clouds.
- **Simulation controls:** `src/store/useSimulationStore.ts` keeps pause, speed,
  and reset generation separate from camera and gesture telemetry. The
  implemented environments apply the selected speed to their simulations;
  particle arrays and per-frame orbital values stay outside Zustand. Collision
  setup values live in
  `src/store/useGalaxyCollisionStore.ts`; Solar System visibility, labels, and
  selection live in `src/store/useSolarSystemStore.ts`.
- Black Hole controls and feature selection live in
  `src/store/useBlackHoleStore.ts`; per-frame test-particle buffers stay in
  `BlackHoleSimulation`, outside Zustand.
- Nebula controls live in `src/store/useNebulaStore.ts`; generated particle
  attributes and simulation buffers stay in `NebulaSimulation`, outside
  Zustand.
- **Navigation:** `src/ui/EnvironmentNavigation.tsx` lists all catalog entries,
  enables only implemented environments, and labels planned entries without
  presenting them as functional.
- **Physics:** [ParticlePhysics.ts](src/scenes/Galaxy/ParticlePhysics.ts) is a
  pure TypeScript typed-array simulation used by the existing galaxy. It
  updates the shared point-position buffer; it does not create another galaxy.
- **Collision physics:** [GalaxyCollisionPhysics.ts](src/scenes/Galaxy/GalaxyCollisionPhysics.ts)
  uses softened center-to-center gravity, a simple dynamical-friction term, and
  per-particle tidal acceleration from the other galaxy's mass representation.
  It advances fixed-size typed arrays and deliberately does not compute
  particle-particle gravity.
- **Galaxy generation:** [GalaxyGeneration.ts](src/scenes/Galaxy/GalaxyGeneration.ts)
  creates seeded per-galaxy particle layouts and visual attributes. The
  Observatory and Collision Simulator share this generator and the galaxy
  point shaders.
- **Solar System mechanics:** [SolarSystemMechanics.ts](src/scenes/SolarSystem/SolarSystemMechanics.ts)
  calculates positions from JPL Keplerian elements and solves Kepler's equation
  analytically. [solarSystemData.ts](src/universe/solarSystemData.ts) stores
  source-linked measurements, orbital elements, display styling, and limits.
  The model excludes mutual planetary perturbations and is not an N-body
  simulation.

## WebSocket contract

The server sends version 1 `hand_update` messages. The browser schema is
maintained in [gestureProtocol.ts](src/input/gestureProtocol.ts); keep backend
serialization and browser validation in sync.

Messages include frame and send timestamps, tracking FPS, inference duration,
motion status, up to two hands, and shared interaction data. Each hand contains
handedness, confidence, stabilized and raw gesture names, pinch ratio/state,
normalized palm position, velocity, palm rotation, swipe, OpenCV finger-count
cross-check, optical-flow velocity, and 21 normalized landmarks. Shared
interaction data contains two-hand distance/velocity/gesture and swipe events.
The browser reconnects if the server is unavailable and falls back to
mouse/keyboard input.

## Current interaction and simulation

- **Observatory:** pinch/open-palm map to attraction/repulsion, fist and
  two-hand motion drive contraction/expansion, and rapid two-hand expansion can
  trigger a shockwave. Mouse drag, scroll, W/S or arrow keys, and R remain
  available.
- **Collision Simulator:** click or pinch selects a galaxy; pinch movement
  repositions it, two-hand distance changes pair separation, a fist edge
  temporarily increases gravitational strength, and swipes rotate the view.
  The parameter panel controls mass and initial conditions.
- **Solar System Explorer:** click a body for sourced information and use the
  panel to focus it, toggle bodies, orbital paths, and labels. Drag/wheel
  control rotation/zoom; W/S and open-palm/fist expand/contract the view.
  Pinch movement/swipe rotate and two-hand distance zooms.
- **Black Hole Laboratory:** click scene markers or select an educational
  feature. Configure a non-rotating Schwarzschild-scale visualization and
  launch a repeatable test particle. Pinch/swipe rotate, two-hand distance
  zooms, and open palm/fist brighten/dim the disk.
- **Nebula Laboratory:** pinch/swipe rotate, two-hand distance scales, open
  palm disperses, and fist contracts. Controls adjust density, turbulence,
  temperature/ionization visualization, count, scale, and seed, and can start
  the illustrative staged collapse experiment.
- Collision physics is a simplified visual model: softened center gravity,
  linear-time per-particle tidal forces, and a dissipative friction
  approximation. It is not scientifically validated N-body work.

The collision encounter is a simplified, artistic experiment. The Solar System
is a Keplerian approximation at nonphysical display scale. The black-hole
lensing, disk, and jet effects are illustrative; its particle model is
pseudo-Newtonian, not relativistic. Nebula structures are synthetic art and
collapse is a damped point-cloud approximation, not stellar formation physics.
Gesture-driven local galaxy angular momentum and two other universe
environments remain planned.

## Running and checks

Use two terminals from the project root:

```sh
# Terminal 1: Python vision engine
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m backend.main

# Terminal 2: browser
npm install
npm run dev
```

The browser connects to `ws://127.0.0.1:8765` by default. In the OpenCV window,
**D** toggles landmark visualization and **Q/Esc** exits.

Validation commands:

```sh
npm run test:physics
npm run test:gestures
npm run build
npm run lint
python -m unittest discover -s tests -v
```

Latest validation should be read from `DEVELOPMENT_STATUS.md`. The production
build reports a large JavaScript bundle warning. Collision and eight-body orbit
CPU-only benchmarks exclude rendering and GPU upload. Nebula's browser
microbenchmarks also exclude rendering and GPU upload; none of these timings are
FPS results. Webcam accuracy, end-to-end latency, WebGL rendering, and sustained
frame rate still need real-device testing.

## Near-term priorities

1. Profile the complete particle update and render path in a real browser;
   optimize or consider GPU simulation if the target device misses its frame
   budget.
2. Verify gesture-to-scene response and performance using a real webcam.
3. Tune the existing force fields and add gesture-driven local angular
   momentum without changing the existing input protocol unnecessarily.
4. Tune and validate the collision experiment on a WebGL-capable device.
5. Add future environments only as real registered scenes using the shared
   engine; keep factual data separate, sourced, and labeled.

## Key files

- [Python entry point](backend/main.py)
- [WebSocket server](backend/server/websocket_server.py)
- [Browser protocol validator](src/input/gestureProtocol.ts)
- [WebSocket gesture source](src/input/WebSocketGestureSource.ts)
- [Typed scene actions](src/input/actions.ts)
- [Shared store](src/store/useCosmosStore.ts)
- [Galaxy scene](src/scenes/Galaxy/Galaxy.tsx)
- [Particle physics](src/scenes/Galaxy/ParticlePhysics.ts)
- [Galaxy generation](src/scenes/Galaxy/GalaxyGeneration.ts)
- [Collision physics](src/scenes/Galaxy/GalaxyCollisionPhysics.ts)
- [Collision scene](src/scenes/Galaxy/GalaxyCollisionSimulator.tsx)
- [Collision store](src/store/useGalaxyCollisionStore.ts)
- [Collision controls](src/ui/GalaxyCollisionControls.tsx)
- [Solar System data](src/universe/solarSystemData.ts)
- [Solar System mechanics](src/scenes/SolarSystem/SolarSystemMechanics.ts)
- [Solar System scene](src/scenes/SolarSystem/SolarSystemScene.tsx)
- [Solar System controls](src/ui/SolarSystemControls.tsx)
- [Solar System store](src/store/useSolarSystemStore.ts)
- [Black Hole model](src/scenes/BlackHole/BlackHoleMechanics.ts)
- [Black Hole scene](src/scenes/BlackHole/BlackHoleLaboratory.tsx)
- [Black Hole controls](src/ui/BlackHoleControls.tsx)
- [Black Hole store](src/store/useBlackHoleStore.ts)
- [Black Hole model and sources](docs/black-hole-laboratory.md)
- [Nebula generation and model limits](docs/nebula-laboratory.md)
- [Universe catalog](src/universe/catalog.ts)
- [Environment registry](src/universe/registry.ts)
- [Environment scene selector](src/universe/UniverseScene.tsx)
- [Gesture mappings](src/input/gestureMappings.ts)
- [Simulation store](src/store/useSimulationStore.ts)
- [Environment navigation](src/ui/EnvironmentNavigation.tsx)
- [Simulation controls](src/ui/SimulationControls.tsx)
- [Development status](DEVELOPMENT_STATUS.md)
- [Architecture notes](docs/galaxy-architecture.md)
- [Solar System model and sources](docs/solar-system.md)
- [Run instructions](README.md)
