import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const temporaryDirectory = await mkdtemp(join(tmpdir(), 'cosmos-nebula-'))
const sourceDirectory = join(temporaryDirectory, 'src')
const tsc = join(projectRoot, 'node_modules', 'typescript', 'bin', 'tsc')

try {
  const compile = spawnSync(
    process.execPath,
    [
      tsc,
      '--ignoreConfig',
      'src/scenes/Nebula/NebulaMechanics.ts',
      'src/scenes/Nebula/NebulaResourceCleanup.ts',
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
    throw new Error('Nebula TypeScript compilation failed.')
  }

  await writeFile(
    join(temporaryDirectory, 'package.json'),
    JSON.stringify({ type: 'module' }),
  )
  const tests = spawnSync(
    process.execPath,
    ['--test', 'tests/nebulaMechanics.test.mjs', 'tests/nebulaResources.test.mjs'],
    {
      cwd: projectRoot,
      env: {
        ...process.env,
        COSMOS_NEBULA_MECHANICS_MODULE: pathToFileURL(
          join(sourceDirectory, 'scenes/Nebula/NebulaMechanics.js'),
        ).href,
        COSMOS_NEBULA_RESOURCES_MODULE: pathToFileURL(
          join(sourceDirectory, 'scenes/Nebula/NebulaResourceCleanup.js'),
        ).href,
      },
      stdio: 'inherit',
    },
  )
  if (tests.error) throw tests.error
  if (tests.status !== 0) process.exitCode = tests.status ?? 1
} finally {
  await rm(temporaryDirectory, { recursive: true, force: true })
}
