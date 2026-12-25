import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve, join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const lab = resolve(process.argv[2])
const data = readFileSync(join(lab, 'report-data.json'), 'utf8').replaceAll('<', '\\u003c')
const src = fileURLToPath(new URL('./report.jsx', import.meta.url))
const result = await build({
  entryPoints: [src],
  bundle: true,
  jsx: 'automatic',
  format: 'iife',
  platform: 'browser',
  write: false,
  minify: true,
  outdir: lab,
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.woff2': 'dataurl', '.svg': 'dataurl', '.png': 'dataurl' },
})
const get = (ext) => result.outputFiles.find((o) => extname(o.path) === ext).text
const js = get('.js').replace(/<\/script/gi, '<\\/script')
const html =
  '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<meta name="color-scheme" content="light dark"><title>部署记录 · Kijun 独立验证</title><style>' +
  get('.css') +
  '</style></head>' +
  '<body><div id="root"></div><script id="benchmark" type="application/json">' +
  data +
  '</script><script>' +
  js +
  '</script></body></html>'
assert(!/<script(?:\s[^>]*)? src=/i.test(html))
writeFileSync(join(lab, 'index.html'), html)
console.log('Kijun report', Buffer.byteLength(html))
