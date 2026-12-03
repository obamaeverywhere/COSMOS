import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const temporaryDirectory = await mkdtemp(join(tmpdir(), 'cosmos-collision-'))
const tsc = join(projectRoot, 'node_modules', 'typescript', 'bin', 'tsc')
const galaxyDirectory = join(temporaryDirectory, 'Galaxy')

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
      'src/scenes/Galaxy/GalaxyGeneration.ts',
      'src/scenes/Galaxy/GalaxyCollisionPhysics.ts',
      'src/scenes/Galaxy/GalaxyCollisionResources.ts',
      '--target',
      'ES2022',
      '--module',
      'ES2022',
      '--moduleResolution',
      'bundler',
      '--skipLibCheck',
      '--rootDir',
      'src/scenes/Galaxy',
      '--outDir',
      galaxyDirectory,
    ],
    { cwd: projectRoot, stdio: 'inherit' },
  )
  if (compile.error) throw compile.error
  if (compile.status !== 0) {
    process.exitCode = compile.status ?? 1
    throw new Error('Galaxy collision physics TypeScript compilation failed.')
  }

  await writeFile(
    join(temporaryDirectory, 'package.json'),
    JSON.stringify({ type: 'module' }),
  )
  runNode(
    [
      '--test',
      'tests/galaxyGeneration.test.mjs',
      'tests/galaxyCollisionPhysics.test.mjs',
      'tests/galaxyCollisionResources.test.mjs',
    ],
    {
      ...process.env,
      COSMOS_GENERATION_MODULE: pathToFileURL(
        join(galaxyDirectory, 'GalaxyGeneration.js'),
      ).href,
      COSMOS_COLLISION_MODULE: pathToFileURL(
        join(galaxyDirectory, 'GalaxyCollisionPhysics.js'),
      ).href,
      COSMOS_COLLISION_RESOURCES_MODULE: pathToFileURL(
        join(galaxyDirectory, 'GalaxyCollisionResources.js'),
      ).href,
    },
  )
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true })
}
