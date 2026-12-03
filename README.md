# COSMOS

COSMOS pairs a Python/OpenCV webcam vision engine with a React Three Fiber
galaxy. Camera capture and hand inference run separately; the Python process
publishes current gesture results over a local WebSocket. The browser remains
usable with mouse and keyboard when the vision server is unavailable.

The implemented environments are the **Galactic Observatory**, **Solar System
Explorer**, **Black Hole Laboratory**, **Galaxy Collision Simulator**, and
**Nebula Laboratory**. The
Solar System uses approximate JPL Keplerian elements and sourced NASA object
data; its display distances and body sizes are deliberately not to scale. The
collision environment is a simplified visual gravity experiment, not a
scientifically validated N-body simulation. The Black Hole Laboratory uses
Schwarzschild scales and a pseudo-Newtonian test particle, with artistic
screen-space lensing, disk, and jet effects. Other environments remain disabled
until implemented.

## Run both applications

Python 3.10 or newer and Node.js are required. Open two terminals in the project
folder.

### Terminal 1: vision engine

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m backend.main
```

The first setup includes a local MediaPipe model at
[`backend/models/hand_landmarker.task`](backend/models/README.md). The OpenCV
window displays landmarks, convex hull/defects, optical-flow vectors, a frame
difference mask, finger-count cross-checks, gesture labels, tracking FPS, and inference
time. Press **D** to toggle the landmark overlay; press **Q / Esc** to stop the
vision server.

### Terminal 2: browser galaxy

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The page connects to
`ws://127.0.0.1:8765`; the header reports WebSocket/vision status and tracking
FPS/latency. If the Python process is stopped, mouse and keyboard controls
remain available and the page reconnects automatically.

Use the environment selector to switch between all five implemented
environments; the two remaining environments are shown as planned. The lower
control strip pauses/resumes, resets, and adjusts simulation speed.

The Collision Simulator runs two seeded galaxies with separate particle
buffers. Its side panel adjusts galaxy masses, initial separation, relative
velocity, orbital angle, particle visibility, and orbit trails. Changing an
initial condition restarts the encounter; changing mass updates its gravitational
interaction immediately.

The **Solar System Explorer** displays the Sun and eight planets on live
Keplerian orbits, with orbital paths, labels, visibility toggles, planet
selection, sourced measurements, and camera focus. Use the shared play/pause,
reset, and speed controls; simulation time starts at J2000 and advances one
simulated day per real second at 1×. Orbital calculations are analytic and do
not include mutual planetary gravity. The display compresses orbital distance
and enlarges body radii; see [the Solar System model and data
sources](docs/solar-system.md).

The **Black Hole Laboratory** provides a non-rotating Schwarzschild-scale
visualization, live accretion-disk shader controls, a background-star lensing
approximation, optional schematic jets, feature explanations, and one
repeatable test-particle experiment. Particle trajectories use a
Paczynski–Wiita pseudo-Newtonian potential and fixed-step integration; spin,
photon ray tracing, disk fluid dynamics, and jet physics are not simulated.
See [the Black Hole model, equations, sources, and limitations](docs/black-hole-laboratory.md).

The **Nebula Laboratory** generates a reproducible synthetic gas cloud from a
32-bit seed, with separate clump, filament, diffuse, dust, and embedded-light
layers. Adjust density, turbulence, temperature/ionization colors, particle
count, and cloud scale; start a staged, illustrative collapse experiment.
Gestures rotate, scale, disperse, and contract the cloud. The model is a damped
point-cloud approximation, not molecular chemistry or validated star formation.
See [the Nebula generation and model assumptions](docs/nebula-laboratory.md).

## Hand controls

- **Open palm:** enters the active hand-interaction state.
- **Pinch:** move the pinched hand to rotate the galaxy; wrist rotation adds a
  subtle rotational component.
- **Closed fist:** contracts the particle field.
- **Move two hands apart/together:** changes galaxy scale and expands/contracts
  the particle field.
- **Swipe left/right:** rotates the galaxy.

Left-drag, scroll, **W/S** (or arrow keys), and **R** still work as mouse and
keyboard alternatives.

In the **Galaxy Collision Simulator**, mouse/touch click selects a galaxy,
drag rotates the view, scroll zooms, and the parameter panel configures the
encounter. Pinch selects a galaxy by mirrored screen position and moves it;
two-hand distance adjusts the pair separation; a fist triggers a brief
stronger-gravity pulse; swipe rotates the view. These mappings are distinct
from the Observatory's mappings.

In the **Solar System Explorer**, click a planet or the Sun to inspect its
measurements, select **Focus** to center it, and use the panel to toggle bodies,
orbits, and labels. Drag rotates the system; scroll zooms. Pinch movement and
swipe rotate, two-hand distance zooms, and open palm/fist expand or contract
the view. These mappings are separate from the Observatory and collision
controls.

In the **Black Hole Laboratory**, click a marker or use the feature selector to
read its explanation. Pinch movement and swipe rotate the view, two-hand
distance zooms, and open palm/fist brighten/dim the accretion disk. The shared
pause, resume, speed, and reset controls affect the scene and particle
experiment. Drag and scroll work as mouse controls; W/S or arrow keys brighten
or dim the disk.

In the **Nebula Laboratory**, pinch movement or swipe rotates the view, two-hand
distance scales the cloud, open palm disperses particles, and fist contracts
them. Use the seed field and **Regenerate** to reproduce or compare procedural
clouds. Shared play/pause, simulation speed, and reset controls apply.

The classifier thresholds, smoothing, debounce, swipe/two-hand motion thresholds,
and WebSocket address are centralized in
[`backend/config/config.py`](backend/config/config.py). Browser gesture
sensitivity is in
[`src/input/gestureMappings.ts`](src/input/gestureMappings.ts).

## Tests and limitations

Run Python gesture tests with:

```sh
python -m unittest discover -s tests -v
```

Run the TypeScript physics, deterministic generation, collision, Solar System,
Black Hole, Nebula, and gesture mapping tests with:

```sh
npm run test:physics
npm run test:gestures
```

These tests use synthetic landmark fixtures and verify classifier/temporal
behavior; they do not prove accuracy with a physical webcam. Confirm hand
classification and stability with your camera, lighting, and hand positions.
The WebSocket transport has been checked with a local synthetic message; live
webcam-to-galaxy latency and sustained tracking/rendering FPS still require
testing on your device.

OpenCV handles webcam capture, mirroring/resizing, optional CLAHE preprocessing,
frame-difference motion detection, hand-region Lucas-Kanade optical flow, and
landmark-derived hand masks with contour/hull/convexity-defect finger estimates.
MediaPipe provides 21-point hand landmarks. Landmark trajectories and optical
flow jointly inform swipe direction; OpenCV's finger estimate cross-checks the
normalized landmark classifier and is included in the live WebSocket payload.
The galaxy is an artistic visualization, not a scientific simulation.

The Observatory updates 72,000 positions on the CPU. The collision scene
defaults to 12,000 particles total and performs linear particle-to-other-core
tidal calculations; it does not calculate all particle pairs. Run
`npm run test:physics` for a diagnostic Node benchmark across several collision
particle counts. In the latest local run, the default 12,000-particle collision
step measured a 4.58 ms median per simulated 60 Hz frame; 20,000 particles
measured 7.59 ms. These CPU-only timings exclude rendering and GPU upload; 60
FPS performance must be measured on the target browser/device.
