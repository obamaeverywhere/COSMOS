# Solar System Explorer

The Solar System Explorer is a scene in the existing COSMOS canvas. It renders
the Sun and eight planets, precomputed orbital paths, selectable labels, and a
shared simulation control strip. The side panel toggles bodies, paths, and
labels; clicking a visible body selects it for sourced measurements, and
**Focus** eases the view toward that body.

## Orbital model

`src/scenes/SolarSystem/SolarSystemMechanics.ts` evaluates heliocentric
Keplerian positions from JPL's approximate planetary elements:

1. Advance the six orbital elements using their published rates from J2000.
2. Derive mean anomaly, including the published correction terms for Jupiter
   through Neptune.
3. Solve Kepler's equation, `M = E - e sin(E)`, with Newton iteration.
4. Transform the orbital-plane position into the J2000 ecliptic frame.

The simulation clock starts at J2000.0 (JD 2451545.0), advances one simulated
day per real second at 1×, and is multiplied by the shared 0.25×–2× speed
control. Pause freezes both orbit and axial rotation; Reset returns to the
deterministic J2000 starting state. Planet positions are evaluated
analytically each rendered frame, not integrated through pairwise forces.
Orbital paths are precomputed as 256-segment curves.

This is a Keplerian approximation, not an N-body or high-precision ephemeris.
It does not calculate mutual planetary perturbations, spacecraft orbits, or
relativistic effects. Earth uses the Earth–Moon barycenter elements as a proxy.
The JPL element table gives a validity interval; it should not be extrapolated
as a precise long-term ephemeris.

## Visual scale and materials

The scene maps a heliocentric distance `r` in AU to `2 × ln(1 + r)` scene
units. Body radii use hand-tuned display values, not physical ratios. The
distance compression and enlarged radii are stated in the interface because
both physical distance and physical size cannot be represented usefully at
true scale in this view. Planet colors, lighting, atmosphere, and Saturn's
rings are stylized; deterministic procedural surface maps are artistic
approximations, not spacecraft imagery or scientific surface maps.

## Astronomical data sources

The source values and retrieval date are recorded with each object in
`src/universe/solarSystemData.ts`.

- Orbital elements and rates: [NASA/JPL Approximate Positions of the
  Planets](https://ssd.jpl.nasa.gov/planets/approx_pos.html), Table 2a and
  Table 2b.
- Mean radii and sidereal rotation/orbital periods: [NASA/JPL Planetary
  Physical Parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html).
- Confirmed moon counts: [NASA Goddard Planetary Fact
  Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/), last updated
  2026-11-13.
- Solar radius and rotation period at 16° latitude: [NASA Goddard Sun Fact
  Sheet](https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html).

Moon counts can change as new moons are confirmed. Rotation and orbital periods
are sidereal values from the cited JPL table; negative rotation periods retain
the source's retrograde-rotation convention. The simulation includes the values
available from those sources and does not invent missing measurements.
Axial rotation rates follow the cited sidereal periods, but the displayed
surface-longitude phase at J2000 is not calibrated to a specific ephemeris.

## Interaction

- Mouse drag rotates the system; wheel zooms.
- Click a body to view its radius, semi-major axis, orbital and rotation
  periods, eccentricity, inclination, moon count, and source.
- Focus smoothly translates the system to center the selected body.
- Shared Pause/Resume, Reset, and speed controls drive the analytic simulation.
- W/S or arrow keys and open-palm/fist gestures expand/contract the view.
- Pinch movement and swipe rotate the view; two-hand distance zooms.

These are Solar-System-specific mappings in `src/input/gestureMappings.ts`.
The backend and versioned WebSocket protocol remain unchanged.

## Validation and performance

`npm run test:physics` includes tests for circular and eccentric orbits,
orbital periods, deterministic positions, simulation time, pause/resume/reset,
input bounds, and orbit path generation. In a local Node diagnostic, evaluating
and mapping all eight planet positions had a median of **0.0046 ms per
eight-body update**. That is a CPU-only microbenchmark, not a browser frame
time; it excludes React Three Fiber, labels, GPU work, and the rest of COSMOS.
The shared browser used for this implementation could not create a WebGL
context, so rendering performance and in-scene selection still need validation
in a WebGL-capable browser.
