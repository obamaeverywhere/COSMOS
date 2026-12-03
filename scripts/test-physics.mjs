import { spawnSync } from 'node:child_process'
import { mkdtemp, rename, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const temporaryDirectory = await mkdtemp(join(tmpdir(), 'cosmos-physics-'))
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
  runNode([
    tsc,
    '--ignoreConfig',
    'src/scenes/Galaxy/ParticlePhysics.ts',
    '--target',
    'ES2022',
    '--module',
    'ES2022',
    '--moduleResolution',
    'bundler',
    '--skipLibCheck',
    '--noEmit',
    'false',
    '--outDir',
    temporaryDirectory,
  ])
  if (process.exitCode) throw new Error('Particle physics TypeScript compilation failed.')

  const compiledModule = join(temporaryDirectory, 'ParticlePhysics.js')
  const esmModule = join(temporaryDirectory, 'ParticlePhysics.mjs')
  await rename(compiledModule, esmModule)
  runNode(
    ['--test', 'tests/particlePhysics.test.mjs'],
    {
      ...process.env,
      COSMOS_PHYSICS_MODULE: pathToFileURL(esmModule).href,
    },
  )
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true })
}
