// Public export. Construct a new document per public contract; never copy a story or a workspace.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync, strToU8 } from 'fflate'
import Ajv from 'ajv'
import addFormats from 'ajv-formats'
import { format } from 'prettier'
import { publicExamples } from '../context7/snippets.mjs'
import { fingerprint, library, repo, verifyFiles } from '../context7/ci/context7.mjs'
import { skillFiles } from './skill-files.mjs'

export { library, repo }
export const sourceDir = '.storybook/generated/context7'
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8')
const json = (file) => JSON.parse(read(file))
const encode = (data) => JSON.stringify(data, null, 2) + '\n'
const valid = addFormats(new Ajv({ strict: false })).compile(json('tests/fixtures/context7.schema.json'))
const quote = (text) => '`' + text + '`'
const fence = (lang, body) => ['```' + lang, body.trim(), '```'].join('\n')
const usages = read('context7/components.txt')
  .trim()
  .split(/\r?\n/)
  .map((line) => line.match(/^([A-Z]\w+) (.+)$/).slice(1))

function propLine(p) {
  assert.match(p.name, /^[A-Za-z][\w-]*$/)
  assert.match(p.type, /^[\w.,<>\[\]()|?@{}'"=$&*:;+\-/% ]+$/)
  if (p.default != null) assert.match(String(p.default), /^[\w.'#()\[\]\-\u4e00-\u9fff]+$/)
  return (
    '- ' +
    quote(p.name) +
    (p.required ? ' (required)' : ' (optional)') +
    ' accepts ' +
    quote(p.type) +
    (p.default == null ? '.' : '. Default: ' + quote(p.default) + '.')
  )
}

function reference(c, version, usage, code, stories) {
  assert.match(c.name, /^[A-Z]\w+$/)
  assert.equal(c.publicImport, 'import { ' + c.name + " } from '@douglas-agent/kijun'")
  assert(c.api?.length && c.storyIds?.length && usage)
  for (const id of c.storyIds) {
    assert(stories.has(id), id)
    assert.match(id, /^kijun-[a-z0-9-]+--[a-z0-9-]+$/)
  }
  return [
    '# Kijun ' + version + ' / ' + c.name,
    '',
    'Use ' + quote(c.name) + ' from ' + quote('@douglas-agent/kijun') + ' with React 19. ' + usage,
    '',
    '## ' + c.name + ' example',
    '',
    'Load ' + quote('@douglas-agent/kijun/kijun.css') + ' once at the app entry. This example uses sample content.',
    '',
    fence('tsx', code),
    '',
    '## Public ' + c.name + ' properties in ' + version,
    '',
    'Confirm inherited props and related types against the installed declarations. Discriminated unions may require a combination of options.',
    '',
    ...c.api.map(propLine),
    '',
    '## Check ' + c.name + ' locally',
    '',
    'Storybook IDs: ' + c.storyIds.map(quote).join(', ') + '.',
    '',
    fence(
      'sh',
      'npx --no-install kijun show ' +
        c.name +
        ' --json\nnpx --no-install kijun show ' +
        c.storyIds[0] +
        ' --json',
    ),
    '',
  ].join('\n')
}

function foundations(catalog) {
  const table = catalog.tokens.map((t) => {
    assert.match(t.name, /^--ah-[a-z0-9-]+$/)
    for (const value of [t.light, t.dark]) assert.match(String(value), /^[a-zA-Z0-9 ,.#()+\-/"%]+$/)
    return [quote(t.name), quote(t.light), quote(t.dark)].join(' | ')
  })
  return [
    '# Kijun ' + catalog.version + ' / Shared design rules',
    '',
    'Use the same monochrome hierarchy in the workspace and administration screens. Reserve semantic color for state and accompany it with text. Use the installed Theme component for light and dark mode. Never override token values or rely on internal class names.',
    '',
    '## Use semantic CSS variables',
    '',
    fence('css', '.summary {\n  color: var(--ah-text-primary);\n  background: var(--ah-bg-surface);\n}'),
    '',
    '## Inspect values in the installed version',
    '',
    fence('sh', 'npx --no-install kijun token queue-selected --json'),
    '',
    '## Review a change',
    '',
    'Check visual tokens, accessible names, focus and controlled inputs before building. Verify pointer and keyboard interaction, dismissal, both themes, narrow screens, errors and disabled states in the browser. Each application defines and tests its own business rules.',
    '',
    '## Semantic tokens',
    '',
    'Token | Light | Dark',
    '--- | --- | ---',
    ...table,
    '',
  ].join('\n')
}

export async function publicSource(
  index = json('dist/agent-index.json'),
  catalog = json('dist/catalog.json'),
) {
  const { version, name } = json('package.json')
  assert.match(version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
  assert.equal(index.name, '@douglas-agent/kijun')
  assert.equal(index.name, name)
  assert.equal(index.version, version, 'Rebuild Storybook for this release')
  assert.equal(catalog.version, version)
  const config = json('context7/context7.json')
  assert(valid(config), JSON.stringify(valid.errors))
  assert.deepEqual(config.folders, ['reference'])
  const components = index.items.filter((c) => c.kind === 'react')
  const keys = components.map((c) => c.name).sort()
  const snippets = publicExamples()
  const usage = Object.fromEntries(usages)
  assert.equal(usages.length, keys.length, 'Update context7/components.txt and add the matching example')
  assert.deepEqual(Object.keys(usage).sort(), keys, 'Update context7/components.txt with the public API')
  assert.deepEqual(Object.keys(snippets).sort(), keys, 'Update the public example for each export')
  const stories = new Set(index.entries.filter((e) => e.type === 'story').map((e) => e.id))
  const files = { 'context7.json': encode(config) }
  const examples = {}
  for (const c of components) {
    const code = await format(snippets[c.name], {
      parser: 'typescript',
      semi: false,
      singleQuote: true,
      printWidth: 92,
    })
    examples[c.name] = code
    files['reference/' + c.name + '.md'] = reference(c, version, usage[c.name], code, stories)
  }
  files['reference/foundations.md'] = foundations(catalog)
  files['reference/workflows.md'] = read('context7/workflows.md').replaceAll('{version}', version)
  for (const ref of files['reference/workflows.md'].matchAll(
    /kijun (?:show|feedback) ([\w]+[\w-]*--[\w-]+)/g,
  ))
    assert(stories.has(ref[1]), ref[1])
  for (const file of skillFiles) files['skills/kijun-design/' + file] = read('skills/kijun-design/' + file)
  const counts = {
    components: keys.length,
    props: components.reduce((n, c) => n + c.api.length, 0),
    stories: new Set(components.flatMap((c) => c.storyIds)).size,
    tokens: catalog.tokens.length,
  }
  const marker = fingerprint(version, files)
  files['reference/release.md'] = [
    '# Kijun release fingerprint',
    '',
    'Check which release of the @douglas-agent/kijun React component library is indexed. This exact release fingerprint identifies version ' +
      version +
      ' and its published API, examples and tokens.',
    '',
    fence('ts', "export const kijunReleaseFingerprint = '" + marker + "'"),
    '',
    'Compare it with the version in the installed project. For any discrepancy use the local CLI and declarations.',
    '',
    fence('sh', 'npm ls @douglas-agent/kijun --depth=0\nnpx --no-install kijun show Dialog --json'),
    '',
  ].join('\n')
  files['README.md'] = [
    '# Kijun · ' + version,
    '',
    'Reference for the ' +
      quote('@douglas-agent/kijun') +
      ' React 19 design system. This repository contains public documentation and a project Skill. Install the matching component package from npm in the application directory.',
    '',
    fence('sh', 'npm install --save-exact @douglas-agent/kijun@' + version + '\nnpx --no-install kijun init src'),
    '',
    'Browse the [design rules and tokens](reference/foundations.md), [component examples](reference/) and [release fingerprint](reference/release.md). The release contains ' +
      counts.components +
      ' components, ' +
      counts.props +
      ' documented properties and ' +
      counts.stories +
      ' Storybook examples.',
    '',
    '## Agent setup',
    '',
    'Copy [skills/kijun-design](skills/kijun-design/) to ' +
      quote('.agents/skills/kijun-design/') +
      ' in a project using the same version. Preserve local changes. If the installed package includes the CLI, run the preview first.',
    '',
    fence(
      'sh',
      'npx --no-install kijun skill --dry-run\nnpx --no-install kijun skill\nnpx --no-install kijun preflight ui --layout standalone --json\nnpx --no-install kijun check --json',
    ),
    '',
    'The Context7 library ID for this repository is ' +
      quote(library) +
      '. If search is unavailable or out of date, check the local CLI and Storybook. Use only public component names and properties in remote queries.',
    '',
    'Send redacted reports to your project maintainer through the approved private channel. Do not open public issues containing application data.',
    '',
    '## Index updates',
    '',
    'Each release on main triggers [Sync Context7](.github/workflows/context7.yml). The job checks that the tag and published files match, then waits until a live query returns the [expected fingerprint](reference/release.md). Consumer projects do not publish this reference or receive its release credentials.',
    '',
    'Generated from the component release. Changes belong in the source design system.',
    '',
  ].join('\n')
  // Ship exactly the reviewed workflow and its dependency-free client alongside the docs.
  files['.github/workflows/context7.yml'] = read('context7/ci/context7.yml')
  files['.github/context7.mjs'] = read('context7/ci/context7.mjs')
  assert.deepEqual(verifyFiles(files), { version, marker })
  for (const [path, body] of Object.entries(files)) {
    const inspected =
      path === '.github/context7.mjs'
        ? body.replace(/'https:\/\/(?:context7\.com\/(?:api\/|add-library)|github\.com\/)'/g, '')
        : body
    assert(
      !/(?:\/Users\/|\/home\/|https?:\/\/(?!context7\.com\/schema\/context7\.json")|file:\/|localhost|127\.0\.0\.1|[\w.+-]+@[\w-]+\.[a-z]{2,}|(?:gh[pousr]_|github_pat_|ctx7sk-|sk-(?:live|proj)-)[\w-]+|-----BEGIN |Bearer\s+\w+|(?:password|api[_-]?key|token)\s*[:=]\s*['"]?\w{5})/i.test(
        inspected,
      ),
      'Unsafe public data in ' + path,
    )
  }
  return { files, examples, version, marker, counts }
}

export function compileExamples(examples) {
  const dir = '.storybook/generated/context7-checks'
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  for (const [name, code] of Object.entries(examples)) writeFileSync(join(dir, name + '.tsx'), code)
  writeFileSync(join(dir, 'css.d.ts'), "declare module '*.css'\n")
  writeFileSync(
    join(dir, 'tsconfig.json'),
    encode({
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        jsx: 'react-jsx',
        strict: true,
        noEmit: true,
        types: ['react', 'react-dom'],
        paths: { '@douglas-agent/kijun': ['../../../dist/index.d.ts'] },
      },
      include: ['*.tsx', '*.d.ts'],
    }),
  )
  execFileSync(resolve('node_modules/.bin/tsc'), ['-p', dir], { stdio: 'inherit' })
}
export function archive(files) {
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), {
    level: 6,
    mtime: new Date(2020, 0, 1),
  })
}
export function artifact(version) {
  return 'kijun-context7-' + version + '.zip'
}
export async function buildSource(bundle) {
  const { files, examples, marker, counts, version } = await publicSource()
  compileExamples(examples)
  const out = resolve(sourceDir)
  rmSync(out, { recursive: true, force: true })
  for (const [path, body] of Object.entries(files)) {
    mkdirSync(join(out, path, '..'), { recursive: true })
    writeFileSync(join(out, path), body)
  }
  writeFileSync(join(bundle, artifact(version)), archive(files))
  const skill = Object.fromEntries(
    skillFiles.map((file) => ['kijun-design/' + file, files['skills/kijun-design/' + file]]),
  )
  writeFileSync(join(bundle, 'kijun-skill-' + version + '.zip'), archive(skill))
  console.log('Kijun · Context7 ·', marker, counts)
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  await buildSource('storybook-static/bundle')
}
