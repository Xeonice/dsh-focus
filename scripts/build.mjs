import { build } from 'esbuild'
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises'
import { join } from 'node:path'
const read = (path) => readFile(path, 'utf8')
const data = async (path) => JSON.parse(await read(path))
const pkg = await data('package.json')
const moduleNames = (metafile) =>
  [
    ...new Set(
      Object.keys(metafile.inputs)
        .map((k) => k.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1])
        .filter(Boolean),
    ),
  ].sort()
const licenseText = (base) =>
  read(join(base, 'LICENSE'))
    .catch(() => read(join(base, 'LICENSE.md')))
    .catch(() => read(join(base, 'license')))
const licenses = [
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  'qrcode.react',
  '@floating-ui/dom',
  '@floating-ui/core',
  '@floating-ui/utils',
  '@fontsource-variable/geist-mono',
  'marked',
]
// Only documentation bundles include the local syntax grammars.
if (!process.argv.includes('--product')) {
  const { metafile } = await build({
    entryPoints: ['src/guide/syntax.ts'],
    write: false,
    metafile: true,
    bundle: true,
  })
  licenses.push(...moduleNames(metafile))
}
const notices = await Promise.all(
  licenses.map(async (name) => {
    const base = join('node_modules', name)
    const { version } = await data(join(base, 'package.json'))
    return name + ' ' + version + '\n' + (await licenseText(base))
  }),
)
// qrcode.react vendors Project Nayuki's MIT-licensed QR encoder.
const mit = await read('node_modules/react/LICENSE')
notices.push(
  'QR Code Generator\nCopyright (c) Project Nayuki.\nSPDX-License-Identifier: MIT\n' +
    mit.slice(mit.indexOf('Permission is hereby granted')),
)
await mkdir('dist', { recursive: true })
await mkdir('preview', { recursive: true })
// Keep SDK dependencies out of the React package graph and ship their notices
// with the local stdio tool. This executable has no external package imports.
if (!process.argv.includes('--product')) {
  const { chmod } = await import('node:fs/promises')
  const { metafile } = await build({
    bundle: true,
    entryPoints: ['scripts/mcp.mjs', 'scripts/project.mjs', 'scripts/integration.mjs'],
    outdir: 'dist',
    outExtension: { '.js': '.mjs' },
    platform: 'node',
    target: 'node24',
    format: 'esm',
    minify: true,
    metafile: true,
    legalComments: 'eof',
    banner: {
      js: "#!/usr/bin/env node\nimport {createRequire as makeRequire} from 'node:module'; const require = makeRequire(import.meta.url);",
    },
  })
  await chmod('dist/mcp.mjs', 0o755)
  let additions = ''
  for (const mod of moduleNames(metafile)) {
    const base = join('node_modules', mod)
    const { version } = await data(join(base, 'package.json'))
    const license = await licenseText(base)
    const notice = await read(join(base, 'NOTICE')).catch((err) => {
      if (err.code !== 'ENOENT') throw err
      return ''
    })
    additions += '\n\n' + mod + ' ' + version + '\n' + license + '\n' + notice
  }
  await writeFile('dist/NOTICE.txt', notices.join('\n\n') + additions)
}
const options = {
  bundle: true,
  write: false,
  charset: 'utf8',
  minify: true,
  legalComments: 'none',
  target: ['chrome109', 'safari16.4', 'firefox116'],
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.woff2': 'dataurl' },
  logLevel: 'warning',
}
async function bundle(path, opts = {}) {
  const result = await build({ ...options, entryPoints: [path], ...opts })
  return result.outputFiles[0].text
}

const init = `(()=>{
  const data=document.documentElement.dataset, q=new URLSearchParams(location.search)
  const baseline=Math.floor(Date.now()/60000)*60000
  let theme=q.get('theme'),anchor
  try {
    theme=theme||sessionStorage.getItem('kijun.theme')
    anchor=Number(sessionStorage.getItem('kijun.anchor'))||JSON.parse(sessionStorage.getItem('kijun.ledger.4')||'null')?.anchor
    if(!anchor)sessionStorage.setItem('kijun.anchor',String(baseline))
  } catch {}
  data.anchor=String(anchor||baseline)
  if(theme==='dark'||((!theme||theme==='system')&&matchMedia('(prefers-color-scheme:dark)').matches)) data.theme='dark'
})()`
const escapeJS = (s) => s.replace(/<\/script/gi, '<\\/script')
const json = (s) => JSON.stringify(s).replaceAll('<', '\\u003c')
const brand = await data('src/system/brand.json')
// An incremental v2 checkout must ship the same assets as a clean release build.
for (const file of ['focus.css', 'dsh-mark-light.svg', 'dsh-mark-dark.svg', 'dsh-mark-inverse.svg']) {
  await rm(join('dist', file), { force: true })
}
const catalog = await data('dist/catalog.json')
const colors = catalog.tokens.find((t) => t.name === '--ah-accent-mark')
const onPrimary = catalog.tokens.find((t) => t.name === '--ah-button-fg')
for (const [name, fill] of [
  ['kijun-mark-light', colors.light],
  ['kijun-mark-dark', colors.dark],
  ['kijun-mark-inverse', onPrimary.light],
]) {
  await writeFile(
    'dist/' + name + '.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${brand.viewBox}" width="30" height="26" fill="${fill}"><title>Kijun</title><path d="${brand.path}"/></svg>\n`,
  )
}
for (const mode of ['light', 'dark']) {
  await writeFile(
    'dist/kijun-wordmark-' + mode + '.svg',
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
      brand.wordmarkViewBox +
      '" width="91" height="38" fill="' +
      colors[mode] +
      '"><title>Kijun</title><path d="' +
      brand.path +
      '"/><path d="' +
      brand.letters +
      '"/></svg>\n',
  )
}
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="10" fill="${colors.light}"/><path fill="${onPrimary.light}" transform="translate(5 7)" d="${brand.path}"/></svg>`
await writeFile('dist/kijun-icon.svg', icon)
const favicon = `<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(icon)}">`
const page = ({ title, workbench = false, js, css, payload }) => `<!doctype html>
<html lang="zh-CN" ${workbench ? 'data-kijun' : 'data-guide'} data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>${title}</title>
${favicon}
<!-- Kijun ${pkg.version} · Generated by scripts/build.mjs. -->
<script>${init}</script>
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<noscript>请在浏览器中启用 JavaScript，或阅读仓库中的 DESIGN.md。</noscript>
${payload ? '<script type="application/json" id="catalog">' + json(payload) + '</script>' : ''}
<script>${escapeJS(js)}</script>
<!-- Third-party licenses
${notices.join('\n\n').replaceAll('-->', '-- >')}
-->
</body></html>
`
async function output(file, text) {
  await writeFile(file, text)
  console.log(`Built ${file} · ${Math.ceil(Buffer.byteLength(text) / 1024)} KiB`)
}
const [js, css] = await Promise.all([
  bundle('src/workbench/entry.tsx', {
    format: 'iife',
    alias: { '@douglas-agent/kijun': './src/system/index.tsx' },
  }),
  bundle('src/workbench/styles.css'),
])
await output('preview/index.html', page({ title: 'Kijun · 工作台', workbench: true, js, css }))
if (!process.argv.includes('--product')) {
  const react = await bundle('src/system/index.tsx', {
    minify: false,
    format: 'esm',
    external: ['react', 'react-dom', 'react/jsx-runtime'],
  })
  await output('dist/index.mjs', react)
  await output('dist/kijun.css', await bundle('src/system/styles.css', { minify: false }))
  const { compileGuide } = await import('./guide.mjs')
  const [site, style, payload] = await Promise.all([
    bundle('src/guide/entry.tsx', {
      format: 'iife',
      alias: { '@douglas-agent/kijun': './src/system/index.tsx' },
    }),
    bundle('src/guide/styles.css'),
    compileGuide({ pkg, css }),
  ])
  await output('preview/spec.html', page({ title: 'Kijun 设计系统', js: site, css: style, payload }))
}
