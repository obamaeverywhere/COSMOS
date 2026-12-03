# COSMOS Galaxy Architecture

## Current rendering path

The browser app mounts one React Three Fiber `Canvas` in `src/App.tsx`.
`GalaxyGeneration.ts` supplies deterministic particle attributes and
`GalaxyShaders.ts` supplies the shared point shaders. The Observatory and
Collision Simulator own separate scene geometry and frame loops. The Solar
System Explorer and Black Hole Laboratory are additional environments in the
same canvas and share the same camera actions and simulation controls. Nebula
Laboratory adds a procedural layered cloud and typed-array point simulation.

- The Observatory creates a deterministic `BufferGeometry`
  with **72,000 points**, four spiral arms, a dense core, and per-particle
  position, color, size, and zeroed tidal-stress attributes.
- `ParticlePhysics` owns the mutable position buffer and typed-array state for
  particle radii, orbital speeds, masses, and disturbance velocities. It
  advances differential orbital drift, damped restoration, attraction and
  repulsion fields, gravity fields, expansion/contraction, and shockwaves.
- The vertex shader adds subtle vertical motion and the fragment shader shades
  soft point sprites. Rendering uses additive blending and disables depth
  writes.
- `@react-three/drei` supplies a separate 1,800-star background.
- `useFrame()` reads view controls from Zustand, damps group rotation/scale,
  advances the physics step, and marks the position buffer for GPU upload.
  Shockwaves use a lightweight ring mesh for visual feedback.
- The Collision Simulator draws two independently seeded galaxies (7,000 and
  5,000 particles by default), their luminous cores, deformation-sensitive
  particles, and optional short center-orbit trails.
- The Solar System scene draws the Sun and eight Keplerian planet positions,
  precomputed orbital paths, stylized bodies, and optional labels. Its orbital
  calculations live in `SolarSystemMechanics.ts`, separate from React and
  Three.js rendering.
- The Black Hole scene uses a deterministic shader-driven disk and star field,
  Schwarzschild feature markers, optional schematic jets, and one test particle.
  Its CPU model uses a fixed-step Paczyński–Wiita pseudo-Newtonian potential;
  it does not calculate photon paths, radiation transfer, fluid dynamics, or
  spin.
- Nebula Laboratory uses a seeded, multi-component cloud generator and draws
  gas, dust, and embedded lights as point layers. Its mechanics module advances
  typed position and velocity buffers with a bounded damped-force model; the
  shader adds subtle animated displacement and temperature/ionization coloring.

## Input and state path

`MouseKeyboardSource` and `WebSocketGestureSource` dispatch the same
`CosmosAction` union from `src/input/actions.ts`.

- Mouse drag rotates; wheel changes scale; W/S or arrow keys expand/contract;
  R resets the view.
- The browser WebSocket client validates messages against
  `src/input/gestureProtocol.ts`, reconnects on failure, and maps pinch
  movement to rotation, two-hand distance to scale, fists/two-hand motion to
  expansion, and swipe events to rotation.
- The Python server publishes the latest tracker frame as a versioned JSON
  `hand_update`. Its hand payload contains normalized position and landmarks,
  gesture state, velocity, pinch/palm rotation, and OpenCV flow/finger-count
  data.
- Zustand stores view controls, hand tracking data, interaction state, FPS,
  latency, and connection status. The scene reads view controls from the store;
  it does not depend directly on the Python tracker.
- `WebSocketGestureSource` selects an explicit mapper for each environment. The
  Solar System mapper maps pinch movement/swipes to rotation, two-hand distance
  to zoom, and open palm/fist to view expansion/contraction. The Black Hole
  mapper uses pinch movement/swipes for rotation, two-hand distance for zoom,
  and open palm/fist for disk-emission increase/decrease. The backend protocol
  remains unchanged. Nebula maps pinch/swipe to rotation, two-hand distance to
  scale, and open palm/fist to particle dispersion/contraction.

There is no input arbitration layer today: simultaneous mouse and hand input
can both dispatch view actions. There is also no projected 3D hand target or
per-particle interaction visualization yet.

## Universe environments

`src/universe/catalog.ts` contains typed metadata, categories, planned/
implemented status, default configuration, and supported interactions for the
Galactic Observatory, Galaxy Collision Simulator, Solar System Explorer, Black
Hole Laboratory, Nebula Laboratory, and two planned environments. `src/universe/registry.ts`
binds implemented environment IDs to scene components and loading states.
Planned entries remain visible but cannot be selected.

`src/universe/UniverseScene.tsx` mounts the selected scene by environment key
inside the single R3F canvas. Scene unmount releases environment-owned geometry and
environment-local refs; global mouse listeners are detached by the input
source's effect cleanup. The implementation uses React component lifecycle and
R3F resource ownership rather than a separate lifecycle framework.

The navigation panel exposes implemented/planned status and descriptions.
Typed navigation actions and bounded history remain in the shared store.
No placeholder scenes or routing dependency have been added.

## Shared simulation controls

`src/store/useSimulationStore.ts` owns paused state, speed, and reset
generation separately from camera controls and gesture telemetry.
`src/ui/SimulationControls.tsx` provides pause/resume, reset, and speed controls.
All five environments read this low-frequency state in their frame loops;
particle buffers and per-frame orbital values are not stored in Zustand.
Collision setup and selection live in
`src/store/useGalaxyCollisionStore.ts`; Solar System visibility, labels,
selection, and focus requests live in `src/store/useSolarSystemStore.ts`.
Black Hole settings and feature selection live in
`src/store/useBlackHoleStore.ts`; its per-frame test-particle position and
trail buffers remain outside Zustand.
Nebula settings live in `src/store/useNebulaStore.ts`; generated attributes,
particle positions, velocities, and simulation time remain outside Zustand.

## Nebula generation and conceptual model

`src/scenes/Nebula/NebulaMechanics.ts` generates a seeded mix of Gaussian
clumps, five curved filaments, and a diffuse outer cloud. Per-particle density,
temperature-like, ionization-like, and size attributes drive the point shader.
Dust is sampled from the cloud with seeded offsets, and embedded lights are
seeded into its denser clumps. The renderer uses additive point sprites rather
than a volumetric ray marcher. These are synthetic artistic structures, not
observational data.

The simulation applies damped acceleration toward each particle's
stage-scaled generated position, a softened central point-mass attraction during
collapse, and a deterministic sinusoidal turbulence term, then caps frame
integration. The central force is not derived from the evolving gas
distribution. Three collapse stages lower the target scale and end in an
illustrative protostar marker. It does not model molecular chemistry, radiation,
magnetic fields, fusion, or stellar evolution. Full equations and limits are in
`docs/nebula-laboratory.md`.

## Solar System model

`src/universe/solarSystemData.ts` records JPL orbital elements and source-linked
planet measurements. `src/scenes/SolarSystem/SolarSystemMechanics.ts` evaluates
time-varying Keplerian elements, solves Kepler's equation, and rotates orbital
coordinates into the J2000 ecliptic plane. The clock starts at J2000 and advances
one simulated day per real second at 1×. It does not integrate mutual
planetary gravity. Earth uses the Earth–Moon barycenter approximation.

The renderer maps distance `r` AU to `2 × ln(1 + r)` scene units and enlarges
body radii. It is intentionally not to scale. The full model assumptions,
measurement sources, and precision limitations are in
`docs/solar-system.md`.

## Black Hole model

`src/scenes/BlackHole/BlackHoleMechanics.ts` calculates the Schwarzschild
radius, photon-sphere and ISCO scales, validates controls, and advances a
single test particle using fixed-step velocity-Verlet integration and the
Paczynski–Wiita pseudo-Newtonian potential. Coordinates are normalized to one
Schwarzschild radius; test-particle mass is display-only. Spin and
general-relativistic geodesics are not implemented.

The shader-driven disk, bounded screen-space star displacement, lensing ring
accent, and jets are real-time visual approximations. The lensing effect is not
ray traced. Equations, sources, and limitations are documented in
`docs/black-hole-laboratory.md`.

## Gesture mappings

`src/input/gestureMappings.ts` contains explicit per-environment gesture
mappings. `WebSocketGestureSource` validates the existing protocol, then
chooses a mapper from the active environment ID. Collision pinch selects and
moves one galaxy, two-hand distance adjusts separation, a fist edge triggers a
temporary gravity pulse, and swipes rotate the view. Mappers emit the shared
`CosmosAction` union; the Python engine/protocol remain unchanged.

## Collision model and limits

`src/scenes/Galaxy/GalaxyCollisionPhysics.ts` integrates two galaxy centers
with softened mutual gravity and a bounded 1/120-second semi-implicit Euler
timestep. Each particle
receives an O(N) tidal acceleration from the other galaxy represented as a
softened point mass; internal radial restoration approximates the galaxy's
self-gravity without an O(N^2) particle-pair calculation. A distance-weighted
dynamical-friction term removes orbital energy as a simplified stand-in for
unresolved energy transfer. Particle velocity caps, timestep caps, and
softening reduce unstable configurations.

This is an interactive visual experiment, not a validated astrophysical
simulation. The friction term and internal restoring force are heuristic, the
galaxies are procedural, and the mass representation is highly simplified.
`GalaxyCollisionControls` exposes mass, starting separation, relative velocity,
orbital angle, particle visibility, trails, and restore-default controls.
Changing starting conditions resets the encounter; changing mass affects the
live gravitational force.

The local Node benchmark measured a 4.58 ms median per simulated 60 Hz frame
for the default 7,000+5,000 particles and 7.59 ms for 10,000+10,000. These
CPU-only numbers exclude Three.js rendering and GPU buffer uploads.

## Dependencies and entry points

- Frontend: Vite, React, TypeScript, Three.js, React Three Fiber, drei, and
  Zustand. `npm run build` type-checks and bundles; `npm run lint` runs Oxlint.
- Backend: OpenCV, MediaPipe, NumPy, and `websockets`. The vision process starts
  at `python -m backend.main`; the browser connects to the local WebSocket
  server.
- There is no client-side router, environment-specific postprocessing package,
  or frontend test runner. The existing frontend build/lint and Python
  `unittest` suite are the current validation paths.

## Constraints for the physics extension

1. Keep the Observatory particle behavior, shared point shaders, gesture
   protocol, and mouse/keyboard fallback working.
2. Keep physics independent of React and Three.js. Give it fixed-size particle
   buffers and typed force-field inputs; make the simulation step deterministic
   for a supplied delta time so its behavior can be unit tested.
3. Keep the renderer responsible for GPU resources and buffer uploads. Add
   force-field mapping and visual feedback as separate modules/components
   rather than expanding `Galaxy.tsx` into a monolith.
4. The CPU typed-array simulation is easy to test and currently updates 72,000
   positions (about 0.82 MiB per frame). Its warmed test benchmark varied from
   5.89 to 11.77 ms per step in this Node runtime, before rendering and GPU
   upload. This is diagnostic only; optimize or profile in a target browser
   before making a performance claim.
5. Keep orbital motion in the simulation and retain the additive point shader;
   do not apply a second orbital transform in the shader.
6. Map hand positions into the galaxy's world plane using the current camera
   and group transforms. Keep force radius, strength, damping, and velocity
   limits configurable and bounded to avoid unstable motion.
7. Treat two-hand velocity as the candidate shockwave trigger; the current
   protocol already carries it, so do not change the Python engine unless
   real-device tests show the signal is insufficient.
8. Reuse point sprites and lightweight ring geometry for interaction feedback.
   The project currently has no postprocessing dependency; evaluate the
   existing additive shader first, and add bloom tooling only if it provides a
   measured visual benefit.

## Physics status

The pure TypeScript Observatory engine and collision model have focused tests.
The Observatory maps pinch/open-palm hand positions to attraction/repulsion
fields, two-hand expansion motion to a shockwave, and expansion controls to
radial particle movement. Remaining work includes gesture-driven angular
momentum, collision tuning, browser profiling, and target-device validation.

## Verified sources

- `src/scenes/Galaxy/Galaxy.tsx`
- `src/App.tsx`
- `src/store/useCosmosStore.ts`
- `src/input/actions.ts`
- `src/input/MouseKeyboardSource.ts`
- `src/input/WebSocketGestureSource.ts`
- `src/input/gestureProtocol.ts`
- `backend/server/websocket_server.py`
- `package.json`
