# Black Hole Laboratory

The Black Hole Laboratory is a real-time environment in the shared COSMOS R3F
canvas. It is an interactive educational visualization, not a general
relativistic renderer or an astrophysical accretion simulation.

## What is shown

- A dark sphere marks the Schwarzschild event-horizon radius.
- Thin markers identify the ideal Schwarzschild photon-sphere and ISCO radii.
- A deterministic 2,000–24,000 point disk changes thickness, brightness, and
  angular motion through shader uniforms. Its radial color shift and turbulent
  vertical texture are artistic, not a computed spectrum or fluid flow.
- A deterministic background star field is bent by a bounded screen-space
  shader. An Einstein-ring-like accent is illustrative and does not solve a
  lens equation.
- Optional bipolar cones evoke relativistic jets. Their pulse is visual only;
  no plasma, magnetic field, launching mechanism, or relativistic beaming is
  simulated.
- One test particle can be launched repeatedly with a chosen radius and
  tangential speed. Its trail is drawn from the integrated state.

## Physical scales and particle model

For mass `M`, the displayed Schwarzschild radius is calculated from
`R_s = 2GM/c²` (about 2.95325 km per solar mass). The non-rotating ideal
solution has a photon sphere at `1.5 R_s` and an innermost stable circular orbit
(ISCO) at `3 R_s`. These radius ratios are shown for teaching; spin is not
implemented and there is no spin control.

The test particle uses the Paczyński–Wiita pseudo-Newtonian potential
`Φ(r) = -GM / (r - R_s)`. In normalized coordinates with `R_s = 1` and
`GM = 1/2`, its acceleration is
`a = -0.5 r⃗ / (|r⃗| (|r⃗| - 1)²)`. The initial tangential speed is a selected
multiple of `sqrt(0.5 r) / (r - 1)`, the circular speed in that potential.
Velocity-Verlet integration uses a fixed `1/240` normalized time step.

This pseudo-potential approximates some Schwarzschild-orbit behavior outside
the horizon; it is **not a relativistic geodesic solver**. A trace ends at a
display cutoff of `1.015 R_s`, which is not a prediction of a physical capture
process. Particle mass is a label/display value and does not affect motion.
Black-hole mass scales the rendered system and the displayed kilometer
measurements; particle trajectories are integrated in normalized Schwarzschild
units.

Shared simulation speed advances normalized model time at 12 units per real
second at 1×. This is an animation timescale, not a claim about a fixed amount
of physical elapsed time. The frame delta is capped before fixed-step
integration to avoid a large catch-up spike after a stalled frame.

## Controls and gestures

- Drag rotates the shared scene view; scroll zooms; **W/S** or arrow keys
  increase/decrease disk emission. **R** resets view and experiment.
- Shared Pause/Resume and speed controls affect disk motion and test-particle
  time. Reset restores parameter defaults and clears the trace.
- The panel controls black-hole mass, disk brightness/thickness/angular speed,
  lensing intensity, disk point count, jets, background stars, labels, and
  trajectory visibility.
- The test-particle controls set radial start position, tangential speed
  relative to circular, and a display-only particle mass. Launch/repeat starts
  from those conditions.
- Mouse clicks on scene markers and a feature selector in the panel open
  concise notes on the horizon, singularity, photon sphere, disk, ISCO,
  lensing, and jets.
- This environment's explicit hand mapper maps pinch movement and swipes to
  view rotation, two-hand distance to zoom, open palm to brighten the disk, and
  fist to dim it. The scene does not read webcam messages, and the Python or
  WebSocket protocol is unchanged.

## Approximation and source notes

The event-horizon radius, photon-sphere ratio, and Schwarzschild ISCO ratio
follow the non-rotating Schwarzschild solution. The Paczyński–Wiita potential
is a pseudo-Newtonian approximation introduced by Paczyński and Wiita. The
background lensing shader is a capped, radial 2D displacement around the
screen-space impact parameter `b`: `Δb = min(0.23 I / max(b, 0.16), 1.1)`,
where `I` is the lensing-intensity control. This visual formula is not a
curved-spacetime ray trace. Disk
temperature colors, optical brightness, turbulent structure, particle size,
and jet appearance are illustrative. No target-device rendering or
WebGL-performance claim is made from the Node test.

References (accessed 2026-12-03):

- NASA Science, [Black Holes](https://science.nasa.gov/universe/black-holes/)
- NASA Imagine the Universe, [Black Holes](https://imagine.gsfc.nasa.gov/science/objects/black_holes1.html)
- Paczyński & Wiita (1980), [Thick accretion disks and supercritical luminosities](https://ui.adsabs.harvard.edu/abs/1980A%26A....88...23P/abstract)
- Event Horizon Telescope, [Black hole imaging and the photon ring](https://eventhorizontelescope.org/)

## Verification and limitations

`npm run test:physics` includes tests for Schwarzschild scale calculations,
parameter bounds, deterministic particle initialization, bounded circular
orbits, horizon-boundary termination, pause/resume/reset, and resource cleanup.
`npm run test:gestures` verifies the environment mapping. Full rendering,
shader appearance, environment switching, and live webcam interaction still
need validation in a WebGL-capable browser with the local gesture backend
running.
