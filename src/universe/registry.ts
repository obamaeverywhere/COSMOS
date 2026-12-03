import { Galaxy } from '../scenes/Galaxy/Galaxy'
import { GalaxyCollisionSimulator } from '../scenes/Galaxy/GalaxyCollisionSimulator'
import { BlackHoleLaboratory } from '../scenes/BlackHole/BlackHoleLaboratory'
import { SolarSystemScene } from '../scenes/SolarSystem/SolarSystemScene'
import { NebulaLaboratory } from '../scenes/Nebula/NebulaLaboratory'
import { ENVIRONMENT_CATALOG } from './catalog'
import type {
  EnvironmentDefinition,
  EnvironmentId,
} from './catalog'

type EnvironmentRegistry = {
  [Id in EnvironmentId]: EnvironmentDefinition<Id>
}

export const ENVIRONMENT_REGISTRY: EnvironmentRegistry = {
  'galactic-observatory': {
    ...ENVIRONMENT_CATALOG['galactic-observatory'],
    id: 'galactic-observatory',
    component: Galaxy,
    loadingState: 'ready',
  },
  'solar-system-explorer': {
    ...ENVIRONMENT_CATALOG['solar-system-explorer'],
    id: 'solar-system-explorer',
    component: SolarSystemScene,
    loadingState: 'ready',
  },
  'black-hole-laboratory': {
    ...ENVIRONMENT_CATALOG['black-hole-laboratory'],
    id: 'black-hole-laboratory',
    component: BlackHoleLaboratory,
    loadingState: 'ready',
  },
  'nebula-laboratory': {
    ...ENVIRONMENT_CATALOG['nebula-laboratory'],
    id: 'nebula-laboratory',
    component: NebulaLaboratory,
    loadingState: 'ready',
  },
  'galaxy-collision-simulator': {
    ...ENVIRONMENT_CATALOG['galaxy-collision-simulator'],
    id: 'galaxy-collision-simulator',
    component: GalaxyCollisionSimulator,
    loadingState: 'ready',
  },
  'stellar-evolution-laboratory': {
    ...ENVIRONMENT_CATALOG['stellar-evolution-laboratory'],
    id: 'stellar-evolution-laboratory',
    component: null,
    loadingState: 'unavailable',
  },
  'cosmic-web-explorer': {
    ...ENVIRONMENT_CATALOG['cosmic-web-explorer'],
    id: 'cosmic-web-explorer',
    component: null,
    loadingState: 'unavailable',
  },
}
