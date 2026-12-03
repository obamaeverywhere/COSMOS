export type SolarMeasurement = {
  label: string
  value: number
  unit: string
  source: string
}

export type SolarObjectMetadata = {
  name: string
  category: 'star' | 'planet'
  dataClassification: 'scientifically-grounded-visualization'
  description: string
  measurements: readonly SolarMeasurement[]
  source: {
    name: string
    url: string
    retrievedAt: string
  }
}

export type PlanetaryElements = {
  semiMajorAxisAu: number
  semiMajorAxisRateAuPerCentury: number
  eccentricity: number
  eccentricityRatePerCentury: number
  inclinationDeg: number
  inclinationRateDegPerCentury: number
  meanLongitudeDeg: number
  meanLongitudeRateDegPerCentury: number
  longitudePerihelionDeg: number
  longitudePerihelionRateDegPerCentury: number
  longitudeAscendingNodeDeg: number
  longitudeAscendingNodeRateDegPerCentury: number
  anomalyCorrection?: {
    b: number
    c: number
    s: number
    f: number
  }
}

const JPL_ELEMENTS_SOURCE =
  'https://ssd.jpl.nasa.gov/planets/approx_pos.html'
const JPL_PHYSICAL_SOURCE = 'https://ssd.jpl.nasa.gov/planets/phys_par.html'
const NASA_FACTS_SOURCE = 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/'
const RETRIEVED_AT = '2026-12-03'

export const SOLAR_SYSTEM_OBJECTS = {
  'solar-sun': {
    name: 'Sun',
    category: 'star',
    dataClassification: 'scientifically-grounded-visualization',
    description:
      'The star at the center of the Solar System. The displayed corona and size are stylized.',
    measurements: [
      {
        label: 'Mean radius',
        value: 695_700,
        unit: 'km',
        source: 'NASA Goddard Sun Fact Sheet',
      },
      {
        label: 'Rotation period at 16° latitude',
        value: 609.12,
        unit: 'hours',
        source: 'NASA Goddard Sun Fact Sheet',
      },
    ],
    source: {
      name: 'NASA Goddard Space Flight Center',
      url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html',
      retrievedAt: RETRIEVED_AT,
    },
  },
  'solar-mercury': {
    name: 'Mercury',
    category: 'planet',
    dataClassification: 'scientifically-grounded-visualization',
    description:
      'The smallest planet, with a large eccentricity compared with the other planets.',
    measurements: [
      { label: 'Mean radius', value: 2_439.4, unit: 'km', source: 'NASA/JPL SSD' },
      { label: 'Semi-major axis', value: 0.38709843, unit: 'AU', source: 'NASA/JPL SSD' },
      { label: 'Sidereal orbital period', value: 87.969, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Sidereal rotation period', value: 58.6462, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Known moons', value: 0, unit: '', source: 'NASA GSFC NSSDCA' },
      { label: 'Orbital eccentricity', value: 0.20563661, unit: '', source: 'NASA/JPL SSD' },
      { label: 'Orbital inclination', value: 7.00559432, unit: '°', source: 'NASA/JPL SSD' },
    ],
    source: {
      name: 'NASA/JPL Solar System Dynamics',
      url: JPL_PHYSICAL_SOURCE,
      retrievedAt: RETRIEVED_AT,
    },
  },
  'solar-venus': {
    name: 'Venus',
    category: 'planet',
    dataClassification: 'scientifically-grounded-visualization',
    description:
      'A terrestrial planet whose sidereal rotation is retrograde relative to most planets.',
    measurements: [
      { label: 'Mean radius', value: 6_051.8, unit: 'km', source: 'NASA/JPL SSD' },
      { label: 'Semi-major axis', value: 0.72332102, unit: 'AU', source: 'NASA/JPL SSD' },
      { label: 'Sidereal orbital period', value: 224.701, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Sidereal rotation period', value: -243.018, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Known moons', value: 0, unit: '', source: 'NASA GSFC NSSDCA' },
      { label: 'Orbital eccentricity', value: 0.00676399, unit: '', source: 'NASA/JPL SSD' },
      { label: 'Orbital inclination', value: 3.39777545, unit: '°', source: 'NASA/JPL SSD' },
    ],
    source: {
      name: 'NASA/JPL Solar System Dynamics',
      url: JPL_PHYSICAL_SOURCE,
      retrievedAt: RETRIEVED_AT,
    },
  },
  'solar-earth': {
    name: 'Earth',
    category: 'planet',
    dataClassification: 'scientifically-grounded-visualization',
    description:
      'Earth is represented by the Earth–Moon barycenter approximation in the orbital model.',
    measurements: [
      { label: 'Mean radius', value: 6_371.0084, unit: 'km', source: 'NASA/JPL SSD' },
      { label: 'Semi-major axis', value: 1.00000018, unit: 'AU', source: 'NASA/JPL SSD' },
      { label: 'Sidereal orbital period', value: 365.256, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Sidereal rotation period', value: 0.99726968, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Known moons', value: 1, unit: '', source: 'NASA GSFC NSSDCA' },
      { label: 'Orbital eccentricity', value: 0.01673163, unit: '', source: 'NASA/JPL SSD' },
      { label: 'Orbital inclination', value: 0.00054346, unit: '°', source: 'NASA/JPL SSD' },
    ],
    source: {
      name: 'NASA/JPL Solar System Dynamics',
      url: JPL_PHYSICAL_SOURCE,
      retrievedAt: RETRIEVED_AT,
    },
  },
  'solar-mars': {
    name: 'Mars',
    category: 'planet',
    dataClassification: 'scientifically-grounded-visualization',
    description: 'A terrestrial planet with a noticeably eccentric orbit.',
    measurements: [
      { label: 'Mean radius', value: 3_389.5, unit: 'km', source: 'NASA/JPL SSD' },
      { label: 'Semi-major axis', value: 1.52371243, unit: 'AU', source: 'NASA/JPL SSD' },
      { label: 'Sidereal orbital period', value: 686.98, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Sidereal rotation period', value: 1.02595676, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Known moons', value: 2, unit: '', source: 'NASA GSFC NSSDCA' },
      { label: 'Orbital eccentricity', value: 0.09336511, unit: '', source: 'NASA/JPL SSD' },
      { label: 'Orbital inclination', value: 1.85181869, unit: '°', source: 'NASA/JPL SSD' },
    ],
    source: {
      name: 'NASA/JPL Solar System Dynamics',
      url: JPL_PHYSICAL_SOURCE,
      retrievedAt: RETRIEVED_AT,
    },
  },
  'solar-jupiter': {
    name: 'Jupiter',
    category: 'planet',
    dataClassification: 'scientifically-grounded-visualization',
    description: 'The largest planet, shown with stylized atmospheric banding.',
    measurements: [
      { label: 'Mean radius', value: 69_911, unit: 'km', source: 'NASA/JPL SSD' },
      { label: 'Semi-major axis', value: 5.20248019, unit: 'AU', source: 'NASA/JPL SSD' },
      { label: 'Sidereal orbital period', value: 4_332.59, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Sidereal rotation period', value: 0.41354, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Known moons', value: 95, unit: '', source: 'NASA GSFC NSSDCA' },
      { label: 'Orbital eccentricity', value: 0.0485359, unit: '', source: 'NASA/JPL SSD' },
      { label: 'Orbital inclination', value: 1.29861416, unit: '°', source: 'NASA/JPL SSD' },
    ],
    source: {
      name: 'NASA/JPL Solar System Dynamics',
      url: JPL_PHYSICAL_SOURCE,
      retrievedAt: RETRIEVED_AT,
    },
  },
  'solar-saturn': {
    name: 'Saturn',
    category: 'planet',
    dataClassification: 'scientifically-grounded-visualization',
    description: 'A gas giant shown with a stylized, non-scale ring system.',
    measurements: [
      { label: 'Mean radius', value: 58_232, unit: 'km', source: 'NASA/JPL SSD' },
      { label: 'Semi-major axis', value: 9.54149883, unit: 'AU', source: 'NASA/JPL SSD' },
      { label: 'Sidereal orbital period', value: 10_759.22, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Sidereal rotation period', value: 0.44401, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Known moons', value: 274, unit: '', source: 'NASA GSFC NSSDCA' },
      { label: 'Orbital eccentricity', value: 0.05550825, unit: '', source: 'NASA/JPL SSD' },
      { label: 'Orbital inclination', value: 2.49424102, unit: '°', source: 'NASA/JPL SSD' },
    ],
    source: {
      name: 'NASA/JPL Solar System Dynamics',
      url: JPL_PHYSICAL_SOURCE,
      retrievedAt: RETRIEVED_AT,
    },
  },
  'solar-uranus': {
    name: 'Uranus',
    category: 'planet',
    dataClassification: 'scientifically-grounded-visualization',
    description: 'An ice giant; its orbit is shown with its measured inclination.',
    measurements: [
      { label: 'Mean radius', value: 25_362, unit: 'km', source: 'NASA/JPL SSD' },
      { label: 'Semi-major axis', value: 19.18797948, unit: 'AU', source: 'NASA/JPL SSD' },
      { label: 'Sidereal orbital period', value: 30_685.4, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Sidereal rotation period', value: -0.71833, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Known moons', value: 28, unit: '', source: 'NASA GSFC NSSDCA' },
      { label: 'Orbital eccentricity', value: 0.0468574, unit: '', source: 'NASA/JPL SSD' },
      { label: 'Orbital inclination', value: 0.77298127, unit: '°', source: 'NASA/JPL SSD' },
    ],
    source: {
      name: 'NASA/JPL Solar System Dynamics',
      url: JPL_PHYSICAL_SOURCE,
      retrievedAt: RETRIEVED_AT,
    },
  },
  'solar-neptune': {
    name: 'Neptune',
    category: 'planet',
    dataClassification: 'scientifically-grounded-visualization',
    description: 'The outermost of the eight planets in this explorer.',
    measurements: [
      { label: 'Mean radius', value: 24_622, unit: 'km', source: 'NASA/JPL SSD' },
      { label: 'Semi-major axis', value: 30.06952752, unit: 'AU', source: 'NASA/JPL SSD' },
      { label: 'Sidereal orbital period', value: 60_189, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Sidereal rotation period', value: 0.67125, unit: 'days', source: 'NASA/JPL SSD' },
      { label: 'Known moons', value: 16, unit: '', source: 'NASA GSFC NSSDCA' },
      { label: 'Orbital eccentricity', value: 0.00895439, unit: '', source: 'NASA/JPL SSD' },
      { label: 'Orbital inclination', value: 1.7700552, unit: '°', source: 'NASA/JPL SSD' },
    ],
    source: {
      name: 'NASA/JPL Solar System Dynamics',
      url: JPL_PHYSICAL_SOURCE,
      retrievedAt: RETRIEVED_AT,
    },
  },
} as const satisfies Record<string, SolarObjectMetadata>

export type SolarSystemObjectId = keyof typeof SOLAR_SYSTEM_OBJECTS
export type SolarSystemBodyId =
  | 'sun'
  | 'mercury'
  | 'venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
export type SolarSystemPlanetId = Exclude<SolarSystemBodyId, 'sun'>

export const SOLAR_SYSTEM_OBJECT_ID_BY_BODY = {
  sun: 'solar-sun',
  mercury: 'solar-mercury',
  venus: 'solar-venus',
  earth: 'solar-earth',
  mars: 'solar-mars',
  jupiter: 'solar-jupiter',
  saturn: 'solar-saturn',
  uranus: 'solar-uranus',
  neptune: 'solar-neptune',
} as const satisfies Record<SolarSystemBodyId, SolarSystemObjectId>

export const SOLAR_SYSTEM_PLANETS = [
  {
    id: 'mercury',
    objectId: 'solar-mercury',
    visualRadius: 0.12,
    color: '#aeb0b6',
    axialTiltDeg: 0.034,
    elements: {
      semiMajorAxisAu: 0.38709843,
      semiMajorAxisRateAuPerCentury: 0,
      eccentricity: 0.20563661,
      eccentricityRatePerCentury: 0.00002123,
      inclinationDeg: 7.00559432,
      inclinationRateDegPerCentury: -0.00590158,
      meanLongitudeDeg: 252.25166724,
      meanLongitudeRateDegPerCentury: 149472.67486623,
      longitudePerihelionDeg: 77.45771895,
      longitudePerihelionRateDegPerCentury: 0.15940013,
      longitudeAscendingNodeDeg: 48.33961819,
      longitudeAscendingNodeRateDegPerCentury: -0.12214182,
    },
  },
  {
    id: 'venus',
    objectId: 'solar-venus',
    visualRadius: 0.19,
    color: '#e8b96f',
    axialTiltDeg: 177.4,
    elements: {
      semiMajorAxisAu: 0.72332102,
      semiMajorAxisRateAuPerCentury: -0.00000026,
      eccentricity: 0.00676399,
      eccentricityRatePerCentury: -0.00005107,
      inclinationDeg: 3.39777545,
      inclinationRateDegPerCentury: 0.00043494,
      meanLongitudeDeg: 181.9797085,
      meanLongitudeRateDegPerCentury: 58517.8156026,
      longitudePerihelionDeg: 131.76755713,
      longitudePerihelionRateDegPerCentury: 0.05679648,
      longitudeAscendingNodeDeg: 76.67261496,
      longitudeAscendingNodeRateDegPerCentury: -0.27274174,
    },
  },
  {
    id: 'earth',
    objectId: 'solar-earth',
    visualRadius: 0.2,
    color: '#397dd5',
    axialTiltDeg: 23.4,
    elements: {
      semiMajorAxisAu: 1.00000018,
      semiMajorAxisRateAuPerCentury: -0.00000003,
      eccentricity: 0.01673163,
      eccentricityRatePerCentury: -0.00003661,
      inclinationDeg: 0.00054346,
      inclinationRateDegPerCentury: -0.01337178,
      meanLongitudeDeg: 100.46691572,
      meanLongitudeRateDegPerCentury: 35999.37306329,
      longitudePerihelionDeg: 102.93005885,
      longitudePerihelionRateDegPerCentury: 0.3179526,
      longitudeAscendingNodeDeg: -5.11260389,
      longitudeAscendingNodeRateDegPerCentury: -0.24123856,
    },
  },
  {
    id: 'mars',
    objectId: 'solar-mars',
    visualRadius: 0.16,
    color: '#d66c4e',
    axialTiltDeg: 25.2,
    elements: {
      semiMajorAxisAu: 1.52371243,
      semiMajorAxisRateAuPerCentury: 0.00000097,
      eccentricity: 0.09336511,
      eccentricityRatePerCentury: 0.00009149,
      inclinationDeg: 1.85181869,
      inclinationRateDegPerCentury: -0.00724757,
      meanLongitudeDeg: -4.56813164,
      meanLongitudeRateDegPerCentury: 19140.29934243,
      longitudePerihelionDeg: -23.91744784,
      longitudePerihelionRateDegPerCentury: 0.45223625,
      longitudeAscendingNodeDeg: 49.71320984,
      longitudeAscendingNodeRateDegPerCentury: -0.26852431,
    },
  },
  {
    id: 'jupiter',
    objectId: 'solar-jupiter',
    visualRadius: 0.43,
    color: '#d6a77d',
    axialTiltDeg: 3.1,
    elements: {
      semiMajorAxisAu: 5.20248019,
      semiMajorAxisRateAuPerCentury: -0.00002864,
      eccentricity: 0.0485359,
      eccentricityRatePerCentury: 0.00018026,
      inclinationDeg: 1.29861416,
      inclinationRateDegPerCentury: -0.00322699,
      meanLongitudeDeg: 34.33479152,
      meanLongitudeRateDegPerCentury: 3034.90371757,
      longitudePerihelionDeg: 14.27495244,
      longitudePerihelionRateDegPerCentury: 0.18199196,
      longitudeAscendingNodeDeg: 100.29282654,
      longitudeAscendingNodeRateDegPerCentury: 0.13024619,
      anomalyCorrection: {
        b: -0.00012452,
        c: 0.0606406,
        s: -0.35635438,
        f: 38.35125,
      },
    },
  },
  {
    id: 'saturn',
    objectId: 'solar-saturn',
    visualRadius: 0.36,
    color: '#d7c396',
    axialTiltDeg: 26.7,
    elements: {
      semiMajorAxisAu: 9.54149883,
      semiMajorAxisRateAuPerCentury: -0.00003065,
      eccentricity: 0.05550825,
      eccentricityRatePerCentury: -0.00032044,
      inclinationDeg: 2.49424102,
      inclinationRateDegPerCentury: 0.00451969,
      meanLongitudeDeg: 50.07571329,
      meanLongitudeRateDegPerCentury: 1222.11494724,
      longitudePerihelionDeg: 92.86136063,
      longitudePerihelionRateDegPerCentury: 0.54179478,
      longitudeAscendingNodeDeg: 113.63998702,
      longitudeAscendingNodeRateDegPerCentury: -0.25015002,
      anomalyCorrection: {
        b: 0.00025899,
        c: -0.13434469,
        s: 0.87320147,
        f: 38.35125,
      },
    },
  },
  {
    id: 'uranus',
    objectId: 'solar-uranus',
    visualRadius: 0.29,
    color: '#79cbd1',
    axialTiltDeg: 97.8,
    elements: {
      semiMajorAxisAu: 19.18797948,
      semiMajorAxisRateAuPerCentury: -0.00020455,
      eccentricity: 0.0468574,
      eccentricityRatePerCentury: -0.0000155,
      inclinationDeg: 0.77298127,
      inclinationRateDegPerCentury: -0.00180155,
      meanLongitudeDeg: 314.20276625,
      meanLongitudeRateDegPerCentury: 428.49512595,
      longitudePerihelionDeg: 172.43404441,
      longitudePerihelionRateDegPerCentury: 0.09266985,
      longitudeAscendingNodeDeg: 73.96250215,
      longitudeAscendingNodeRateDegPerCentury: 0.05739699,
    },
  },
  {
    id: 'neptune',
    objectId: 'solar-neptune',
    visualRadius: 0.28,
    color: '#4469d8',
    axialTiltDeg: 28.3,
    elements: {
      semiMajorAxisAu: 30.06952752,
      semiMajorAxisRateAuPerCentury: 0.00006447,
      eccentricity: 0.00895439,
      eccentricityRatePerCentury: 0.00000818,
      inclinationDeg: 1.7700552,
      inclinationRateDegPerCentury: 0.000224,
      meanLongitudeDeg: 304.22289287,
      meanLongitudeRateDegPerCentury: 218.46515314,
      longitudePerihelionDeg: 46.68158724,
      longitudePerihelionRateDegPerCentury: 0.01009938,
      longitudeAscendingNodeDeg: 131.78635853,
      longitudeAscendingNodeRateDegPerCentury: -0.00606302,
      anomalyCorrection: {
        b: -0.00041348,
        c: 0.68346318,
        s: -0.10162547,
        f: 7.67025,
      },
    },
  },
] as const

export type SolarSystemPlanet = (typeof SOLAR_SYSTEM_PLANETS)[number]

export const SOLAR_SYSTEM_SUN = {
  id: 'sun',
  objectId: 'solar-sun',
  visualRadius: 0.72,
  color: '#ffb65c',
} as const

export const ALL_SOLAR_SYSTEM_BODY_IDS = [
  'sun',
  ...SOLAR_SYSTEM_PLANETS.map((planet) => planet.id),
] as const

export type SolarSystemBodyDefinition =
  | typeof SOLAR_SYSTEM_SUN
  | SolarSystemPlanet

export const SOLAR_SYSTEM_VISUAL_SCALE =
  'Orbital distance uses 2 × ln(1 + AU); planet and Sun radii are enlarged for legibility.'

export const SOLAR_SYSTEM_SOURCES = {
  orbitalElements: {
    name: 'NASA/JPL Approximate Positions of the Planets',
    url: JPL_ELEMENTS_SOURCE,
    validity:
      'Table 2 elements/rates are valid for 3000 BC–3000 AD; Jupiter through Neptune use the published anomaly correction terms.',
  },
  physicalParameters: {
    name: 'NASA/JPL Planetary Physical Parameters',
    url: JPL_PHYSICAL_SOURCE,
  },
  moonCounts: {
    name: 'NASA Goddard Planetary Fact Sheet',
    url: NASA_FACTS_SOURCE,
    lastUpdated: '2026-11-13',
  },
  sun: {
    name: 'NASA Goddard Sun Fact Sheet',
    url: 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/sunfact.html',
    lastUpdated: '2024-05-09',
  },
} as const
