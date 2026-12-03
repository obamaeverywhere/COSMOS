export type BlackHoleFeatureId =
  | 'event-horizon'
  | 'singularity'
  | 'photon-sphere'
  | 'accretion-disk'
  | 'isco'
  | 'lensing'
  | 'relativistic-jets'

export type BlackHoleFeature = {
  id: BlackHoleFeatureId
  name: string
  description: string
  modelNote: string
}

export const BLACK_HOLE_FEATURES: readonly BlackHoleFeature[] = [
  {
    id: 'event-horizon',
    name: 'Event horizon',
    description:
      'The boundary from within which no future-directed signal can escape to a distant observer. For a non-rotating Schwarzschild black hole its radius is 2GM/c².',
    modelNote:
      'The dark sphere marks one Schwarzschild radius; crossing its slightly padded display boundary ends the test-particle trace.',
  },
  {
    id: 'singularity',
    name: 'Singularity',
    description:
      'Classical general relativity predicts a singular interior for the idealized Schwarzschild solution. A complete physical description is expected to require quantum gravity.',
    modelNote:
      'It is not drawn: the interior is hidden by the event horizon and the model does not simulate it.',
  },
  {
    id: 'photon-sphere',
    name: 'Photon sphere',
    description:
      'At 1.5 Schwarzschild radii, photons can follow circular paths in the ideal non-rotating solution. These orbits are unstable.',
    modelNote:
      'The thin marker shows the Schwarzschild radius ratio; the renderer does not trace photon paths.',
  },
  {
    id: 'accretion-disk',
    name: 'Accretion disk',
    description:
      'Infalling gas can form a rotating disk. Viscous and magnetic stresses transport angular momentum and convert orbital energy into heat and radiation.',
    modelNote:
      'Particle color, turbulence, vertical thickness, and brightness are visual controls, not a radiative-transfer or magnetohydrodynamic calculation.',
  },
  {
    id: 'isco',
    name: 'ISCO',
    description:
      'For a non-rotating Schwarzschild black hole, the innermost stable circular orbit is at 3 Schwarzschild radii. The location changes with black-hole spin.',
    modelNote:
      'Spin is intentionally omitted, so the disk inner edge and marker use the non-rotating value.',
  },
  {
    id: 'lensing',
    name: 'Gravitational lensing',
    description:
      'Mass curves spacetime, bending light paths and distorting the apparent positions of background sources.',
    modelNote:
      'The adjustable star displacement and ring-like glow are an artistic screen-space approximation, not a general-relativistic ray tracer.',
  },
  {
    id: 'relativistic-jets',
    name: 'Relativistic jets',
    description:
      'Some accreting black holes launch narrow, energetic outflows, likely shaped by magnetic fields and the accretion flow.',
    modelNote:
      'The bipolar cones are illustrative and do not simulate jet launching, plasma dynamics, or relativistic beaming.',
  },
]

export function getBlackHoleFeature(id: BlackHoleFeatureId) {
  const feature = BLACK_HOLE_FEATURES.find((item) => item.id === id)
  if (!feature) throw new RangeError(`Unknown black hole feature "${id}".`)
  return feature
}

export function isBlackHoleFeatureId(
  value: string,
): value is BlackHoleFeatureId {
  return BLACK_HOLE_FEATURES.some((feature) => feature.id === value)
}
