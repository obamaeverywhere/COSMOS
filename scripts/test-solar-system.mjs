import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const temporaryDirectory = await mkdtemp(join(tmpdir(), 'cosmos-solar-system-'))
const sourceDirectory = join(temporaryDirectory, 'src')
const tsc = join(projectRoot, 'node_modules', 'typescript', 'bin', 'tsc')

function runNode(args, env = process.env) {
  const result = spawnSync(process.execPath, args, {
    cwd: projectRoot,
    env,
    stdio: 'inherit',
  })
  if (result.error) throw result.error
  if (result.status !== 0) process.exitCode = result.status ?? 1
}

try {
  const compile = spawnSync(
    process.execPath,
    [
      tsc,
      '--ignoreConfig',
      'src/universe/solarSystemData.ts',
      'src/scenes/SolarSystem/SolarSystemMechanics.ts',
      'src/scenes/SolarSystem/SolarSystemResources.ts',
      '--target',
      'ES2022',
      '--module',
      'ES2022',
      '--moduleResolution',
      'bundler',
      '--skipLibCheck',
      '--rootDir',
      'src',
      '--outDir',
      sourceDirectory,
    ],
    { cwd: projectRoot, stdio: 'inherit' },
  )
  if (compile.error) throw compile.error
  if (compile.status !== 0) {
    process.exitCode = compile.status ?? 1
    throw new Error('Solar System TypeScript compilation failed.')
  }

  await writeFile(
    join(temporaryDirectory, 'package.json'),
    JSON.stringify({ type: 'module' }),
  )
  runNode(
    [
      '--test',
      'tests/solarSystemMechanics.test.mjs',
      'tests/solarSystemResources.test.mjs',
    ],
    {
      ...process.env,
      COSMOS_SOLAR_DATA_MODULE: pathToFileURL(
        join(sourceDirectory, 'universe', 'solarSystemData.js'),
      ).href,
      COSMOS_SOLAR_MECHANICS_MODULE: pathToFileURL(
        join(sourceDirectory, 'scenes', 'SolarSystem', 'SolarSystemMechanics.js'),
      ).href,
      COSMOS_SOLAR_RESOURCES_MODULE: pathToFileURL(
        join(sourceDirectory, 'scenes', 'SolarSystem', 'SolarSystemResources.js'),
      ).href,
    },
  )
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true })
}
