import { skillFiles } from './skill-files.mjs'
import { navigationStyles } from '../.storybook/manager-navigation.ts'
// Build the consumer download after npm pack. Never read application files outside the list below.
import { readFile, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { strToU8, zipSync } from 'fflate'
import { defaultConfig, projectInstructions } from './project.mjs'

const files = [
  'README.md',
  '.gitignore',
  '.oxlintrc.json',
  'index.html',
  'tsconfig.json',
  '.storybook/main.ts',
  '.storybook/manager.ts',
  'src/main.tsx',
  'src/InboxScreen.tsx',
  'src/TaskInbox.tsx',
  'src/InboxScreen.stories.tsx',
  'src/screen.css',
  'src/task-inbox.css',
  'src/styles.d.ts',
  'tests/smoke.mjs',
]
const encode = (data) => strToU8(JSON.stringify(data, null, 2) + '\n')
export async function buildStarter(out, pkg, packed, catalog) {
  const { name, version, bin, license, peerDependencies } = pkg
  assert.equal(packed.name, name)
  assert.equal(packed.version, version)
  assert.equal(packed.filename, 'kijun-' + version + '.tgz')
  assert.match(packed.integrity, /^sha512-/)
  // Only the local archive is new. If Kijun ever adds runtime dependencies,
  // re-resolve the complete project lock instead of pretending it is still self-contained.
  assert.equal(Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies }).length, 0)
  const read = (name) => readFile(new URL('../starters/react/' + name, import.meta.url))
  const app = JSON.parse(await read('package.json'))
  const lock = JSON.parse(await read('package-lock.json'))
  assert.equal(lock.lockfileVersion, 3)
  assert.deepEqual(lock.packages[''].dependencies, app.dependencies)
  assert.deepEqual(lock.packages[''].devDependencies, app.devDependencies)
  const archive = 'vendor/' + packed.filename
  const resolved = 'file:' + archive
  const dependencies = { ...app.dependencies, [name]: resolved }
  app.dependencies = lock.packages[''].dependencies = dependencies
  lock.packages['node_modules/' + name] = {
    version,
    resolved,
    integrity: packed.integrity,
    license,
    bin,
    peerDependencies,
  }
  const sidebar = (mode) =>
    navigationStyles((name) => catalog.tokens.find((t) => t.name === '--ah-' + name)[mode])
  const content = {
    'kijun.browser.mjs': await readFile(new URL('../examples/kijun.browser.mjs', import.meta.url)),
    'public/kijun-icon.svg': await readFile(join(out, 'dist/kijun-icon.svg')),
    '.storybook/manager-head.html': strToU8(
      '<link rel="icon" type="image/svg+xml" href="./kijun-icon.svg">\n<style>\n' +
        sidebar('light') +
        '@media(prefers-color-scheme:dark){' +
        sidebar('dark') +
        '}\n</style>\n',
    ),
    'package.json': encode(app),
    'package-lock.json': encode(lock),
    [archive]: await readFile(join(out, packed.filename)),
    'AGENTS.md': strToU8(projectInstructions() + '\n'),
    'kijun.json': encode(defaultConfig(version, ['src'])),
  }
  for (const file of skillFiles)
    content['.agents/skills/kijun-design/' + file] = await readFile(
      new URL('../skills/kijun-design/' + file, import.meta.url),
    )
  for (const file of files) content[file] = await read(file)
  await writeFile(
    join(out, 'kijun-react-starter-' + version + '.zip'),
    zipSync(content, { level: 6, mtime: new Date(2020, 0, 1) }),
  )
}
