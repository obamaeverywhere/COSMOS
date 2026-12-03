# COSMOS Development Status

## Completed

- Python/OpenCV webcam capture and MediaPipe tracking for up to two hands.
- Gesture classification and stabilization for open palm, fist, pinch, swipe,
  and two-hand movement.
- OpenCV frame-difference motion, hand-region optical flow, and
  landmark-derived contour/finger-count cross-checks.
- Local WebSocket gesture streaming and browser reconnect behavior.
- Mouse, keyboard, and hand-driven controls for the existing galaxy.
- Typed environment catalog and scene registry with categories, default
  configuration, interaction capabilities, and loading state.
- Environment navigation lists five implemented environments and two
  disabled, explicitly planned environments.
- Shared pause/resume, reset, and simulation-speed controls use a dedicated
  store separate from camera controls and gesture telemetry.
- Explicit environment-specific gesture mapper preserves the Observatory
  action mapping without changing the Python/WebSocket protocol.
- Scientific-integrity label for the current procedural galaxy artwork.
- Pure TypeScript particle simulation with orbital drift, hand attraction and
  repulsion fields, expansion/contraction, damping, bounded velocities, reset,
  and two-hand shockwaves.
- Galaxy scene integration reuses the existing point geometry and input state.
- Reusable deterministic galaxy generator and shared point shaders are used by
  both environments.
- Galaxy Collision Simulator uses two independently seeded particle systems,
  softened mutual core gravity, per-particle tidal forces, bounded fixed-step
  integration, and a dissipative dynamical-friction approximation.
- Collision controls support masses, initial separation, relative velocity,
  orbital angle, particle visibility, orbit trails, default restoration, and
  shared pause/resume/reset/speed controls.
- Collision-specific hand mappings select and move a galaxy with pinch, adjust
  pair separation with two-hand distance, pulse gravity once per fist hold, and
  rotate the view on swipe.
- Solar System Explorer is registered as a real third environment with the Sun
  and eight selectable planets, JPL Keplerian element/rate calculations,
  eccentric orbital paths, axial rotation, and a deterministic simulation
  clock integrated with shared pause, speed, and reset controls.
- Solar System controls toggle bodies, orbital paths, and labels; select
  sourced planet measurements; and focus the view on a selected body.
- Solar System gestures map pinch movement/swipes to rotation, two-hand
  distance to zoom, and open palm/fist to view expansion/contraction without
  changing the Python backend or WebSocket protocol.
- Astronomical data sources, visual scale, and orbital model limits are
  documented in `docs/solar-system.md`.
- Black Hole Laboratory is registered as a fourth environment in the existing
  canvas, controls, navigation, and reset systems.
- Black Hole visuals include a deterministic 2,000–24,000 point shader disk, a
  shader-bent background star field, Schwarzschild horizon/photon-sphere/ISCO
  markers, optional schematic jets, and a lensing-inspired ring accent.
- Black Hole controls configure mass, disk properties, lensing intensity,
  particle count, visibility, labels, and repeatable test-particle conditions.
  Shared pause, speed, and reset apply.
- Black Hole test-particle dynamics use a fixed-step velocity-Verlet integrator
  and a Paczyński–Wiita pseudo-Newtonian potential. Characteristic radii use
  the non-rotating Schwarzschild solution; spin is not implemented.
- Black Hole gestures are explicit: pinch/swipe rotate, two-hand distance
  zooms, open palm increases disk emission, and fist decreases it. The Python
  backend and WebSocket protocol remain unchanged.
- Black Hole model assumptions, equations, educational notes, and sources are
  documented in `docs/black-hole-laboratory.md`.
- Nebula Laboratory is registered as a fifth selectable environment with a
  deterministic layered generator for clumps, curved filaments, diffuse gas,
  dust, and embedded lights.
- Nebula controls provide density, turbulence, temperature visualization,
  ionization intensity, particle count, scale, embedded-star/dust visibility,
  and reproducible 32-bit seed regeneration.
- Nebula typed-array simulation supports density response, turbulence,
  gesture-driven dispersion/contraction, shared time controls, and an
  illustrative staged-collapse experiment. Scene resources are disposed on
  regeneration and unmount.
- Nebula gesture mappings use the existing typed action pipeline: pinch/swipe
  rotate, two-hand distance scales, open palm disperses, and fist contracts.
- Nebula generation and collapse assumptions are documented in
  `docs/nebula-laboratory.md`; the cloud is procedural art, not observed
  astronomical data or validated star-formation physics.

## In progress

- Real-browser/WebGL and webcam validation of all five implemented
  environments.
- Physics performance optimization and accessibility polish.

## Remaining roadmap

- Gesture-driven local angular momentum and physics tuning.
- Stellar Evolution Laboratory with sourced explanations.
- Cosmic Web Explorer.
- Time controls, contextual object selection, and scale-aware transitions.
- Advanced settings, quality presets, profiling, accessibility, and final polish.

## Known limitations

- The galaxy is procedural art; it is not scientific observational data.
- The Observatory is procedural artwork; the collision environment is a
  simplified visual gravity model, not validated scientific N-body work.
- Five environments are implemented and two roadmap environments remain
  visible as planned, disabled entries.
- Mouse and hand inputs can be active simultaneously; input arbitration has not
  been implemented.
- Real-webcam accuracy, end-to-end latency, and sustained frame rate have not
  been measured on target hardware.
- The shared browser environment cannot create a WebGL context, so all five
  scene renderers, planet selection/focus, Black Hole shaders/interactions, and
  sustained frame rates still require a WebGL-capable browser/device. The Solar
  System navigation and controls panel were smoke-tested in the shared browser.
- Nebula shader appearance, point-cloud responsiveness, collapse marker, and
  resource cleanup still need validation in a WebGL-capable browser/device.
- The Black Hole Laboratory is an educational approximation: particle motion
  uses a pseudo-Newtonian potential; lensing is screen-space; disk shading and
  jets are not fluid or plasma simulations.
- The production frontend bundle is 1,272.98 kB minified and Vite reports a
  large-chunk warning.

## Performance observations

- The current renderer draws 72,000 galaxy points and 1,800 background stars.
- The collision scene defaults to 7,000 and 5,000 particles. Its diagnostic
  Node benchmark results are recorded below; they do not include rendering,
  GPU upload, or browser/device performance.
- Collision CPU-only medians per simulated 60 Hz frame in the latest Node run:
  4,000+4,000 particles 7.79 ms; default 7,000+5,000 9.28 ms;
  7,000+7,000 12.59 ms; 10,000+10,000 18.45 ms. This excludes rendering and
  GPU upload; timings vary by machine and load.
- The Observatory physics diagnostic measured 12.33 ms per 72k-particle step
  in the latest Node run. Prior timings varied from 4.76 to 11.77 ms; this is
  not a target-device FPS measurement.
- The Solar System Node microbenchmark measured a median 0.0046 ms for
  calculating and mapping all eight planet positions in the prior measured
  run; the latest run measured 0.0107 ms. This excludes React,
  WebGL, labels, and rendering and is not a browser frame-time measurement.
- The Black Hole Node diagnostic measured a median 0.0115 ms per
  one-particle frame update, including fixed-step integration and trail
  sampling. It excludes React, shader work, WebGL, and GPU upload; it is not an
  FPS measurement. The GPU-driven disk has not been profiled in a target browser.
- Nebula browser CPU diagnostic (Chromium, 120 sampled updates after warmup):
  12,000 points measured 4.0 ms median / 7.1 ms p95 at 1×; 24,000 points
  measured 8.9 ms median / 12.4 ms p95 at 2× with maximum density/turbulence.
  Seeded generation measured 13.6 ms median at 12,000 and 19.6 ms at 24,000
  over seven runs. These are JavaScript model/generation timings only; WebGL,
  React, GPU upload, and rendering were not measured.
- No target-device 60 FPS claim has been verified.

## Latest validation

- `npm run build` — passed; large-chunk warning remains.
- `npm run lint` — passed.
- `npm run test:physics` — passed: 8 Observatory, 14 collision/generation/
  cleanup, 9 Solar System, 10 Black Hole, and 10 Nebula tests.
- `npm run test:gestures` — 9 focused mapping tests passed.
- `./.venv/bin/python -m unittest discover -s tests -v` — 20 tests passed.
- The system `python -m unittest discover -s tests -v` interpreter lacks
  OpenCV (`cv2`) and fails module imports; use the project virtualenv.
- Python compilation and dependency checks passed in the project virtual
  environment.
- Browser smoke check confirmed Nebula appears as the fifth available
  environment, its controls render, seed edits update, and starting collapse
  displays the dense-cloud stage. Black Hole navigation and feature selection
  were also smoke-tested. The integrated browser could not create a WebGL
  context, so shaders, scene rendering, and in-scene clicks remain unverified.
- Webcam interactions still require real-device testing.
