# Nebula Laboratory

## What is rendered

Nebula Laboratory creates a deterministic, synthetic cloud from a user-selected
32-bit seed. Its default 12,000 gas points are distributed among four offset
Gaussian clumps, five curved filament bands, and a diffuse outer component.
Density, temperature-like values, ionization-like values, and point sizes are
stored as per-particle attributes. Dust samples the cloud distribution with
small offsets; embedded lights are seeded inside the denser clumps.

The renderer uses additive point sprites with per-particle color and size,
animated shader displacement, a separate dust layer, and a sparse embedded-star
layer. It does not use a volumetric ray marcher. Background stars are a
separate Drei layer. Changing the seed reproduces the same procedural layout;
changing particle count regenerates all layers at that seed.

This is procedural artwork, not a reconstruction of an observed nebula or a
dataset fitted to astronomical observations. The temperature and ionization
values are artistic color controls and do not represent measured gas
properties.

## Interactive model

`src/scenes/Nebula/NebulaMechanics.ts` owns deterministic generation and a
typed-array simulation. The renderer updates cloud positions from those
buffers; UI state and low-frequency controls live in `useNebulaStore`, while
per-particle state stays outside Zustand.

For particle position `x`, generated rest position `x₀`, density control `ρ`,
collapse scale `c`, hand/keyboard expansion offset `e`, stage-scaled pseudo-mass
`μ`, and softening length `ε`, each fixed step uses:

```text
a = (x₀ c (1 + e) - x) (0.55 + 0.72 ρ)
    - μ x / (|x|² + ε²)^(3/2) + T(x, t) × turbulence
v ← (v + a Δt) exp(-1.15 Δt)
x ← x + v Δt
```

`T` is a deterministic sinusoidal perturbation keyed by particle index and
simulation time. The softened central attraction is only used during collapse;
its scalar pseudo-mass is not computed from the evolving cloud. Frame deltas
are capped at 0.1 s and integrated at 1/60 s, with at most 12 steps per
rendered frame. This is an artistic, damped point-cloud model, not gravitational
hydrodynamics.

The optional collapse experiment advances through four displayed stages:

1. Diffuse molecular cloud: the seeded initial distribution.
2. Dense cloud region: target scale 0.84.
3. Contracting region: target scale 0.58.
4. Protostar representation: target scale 0.34 and an illustrative glowing
   marker.

The two automatic transitions after the experiment starts each take eight
simulated seconds. The
simulation does not model molecular chemistry, radiative transfer, magnetic
fields, nuclear fusion, or a validated star-formation timeline. The protostar
marker is a teaching cue, not a prediction that fusion has started.

## Controls and gestures

- Density and turbulence tune the damped point-cloud response.
- Temperature color, ionization intensity, dust, and embedded lights control
  the presentation.
- Particle count is bounded from 2,000 to 24,000. Cloud scale is bounded.
- The seed is an unsigned 32-bit integer; regeneration is reproducible.
- Shared simulation controls pause, resume, reset, and change simulation speed.
- Mouse drag / pinch movement rotate; scroll / two-hand distance scale.
- Open palm disperses the particles, fist contracts them, and swipe rotates the
  view. Mappings use the existing typed action pipeline and WebSocket protocol.

The environment uses no additional package. Geometry and material resources
are disposed when its scene unmounts or a new generated cloud replaces them.

## Validation and limitations

Pure tests cover seeded generation, distribution attributes, parameter bounds,
density/turbulence response, expansion/contraction, stage progression, pause,
reset, and resource disposal. The browser draw path is not a browser FPS
benchmark. Inspect the scene in a WebGL-capable browser and measure on the
target device before making frame-rate claims.

In the shared Chromium browser, the CPU update measured 4.0 ms median / 7.1 ms
p95 for 12,000 points at 1× and 8.9 ms median / 12.4 ms p95 for 24,000 points
at 2× with maximum density and turbulence. Generation measured 13.6 ms median
for 12,000 points and 19.6 ms for 24,000 points. These diagnostics exclude
React, WebGL, GPU upload, and drawing; the browser could not create a WebGL
context, so they are not rendered frame-time measurements.

The generated clumps and filaments are procedural shapes. There are no
observational images, measured distances, physical gas densities, or
scientifically calibrated color mappings in this environment.
