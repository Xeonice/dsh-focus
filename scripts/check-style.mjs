#!/usr/bin/env node
// Lightweight consumer check for plain CSS. This is deliberately not a CSS parser.
import { readFile, stat, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const { tokens } = JSON.parse(await readFile(new URL('../dist/catalog.json', import.meta.url), 'utf8'))
export const tokenCatalog = new Map(tokens.map((t) => [t.name, t]))
export function inspect(source) {
  const issues = []
  const clean = source
    .replace(/\/\*[\s\S]*?\*\//g, (s) => s.replace(/[^\n]/g, ' '))
    .replace(/url\((?:[^)"']|"[^"]*"|'[^']*')*\)/gi, (s) => s.replace(/[^\n]/g, ' '))
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, (s) => s.replace(/[^\n]/g, ' '))
  const add = (i, rule, reason) => issues.push({ line: clean.slice(0, i).split('\n').length, rule, reason })
  for (const match of clean.matchAll(/var\(\s*(--ah-[\w-]+)/gi)) {
    if (!tokenCatalog.has(match[1])) add(match.index, 'token', '未知令牌 ' + match[1])
  }
  for (const match of clean.matchAll(/(?:^|[;{])\s*([\w-]+)\s*:\s*([^{};]+)/gm)) {
    const [, name, value] = match
    const at = match.index + match[0].indexOf(name)
    if (name.startsWith('--ah-')) add(at, 'token', '业务层覆盖了系统令牌 ' + name)
    if (/#[\da-f]{3,8}\b|(?:^|[\s,(])(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab|color)\s*\(/i.test(value))
      add(at, 'color', '请将 ' + name + ' 的颜色映射到语义令牌')
    if (name === 'z-index' && /^[+-]?0*[1-9]\d*/.test(value)) add(at, 'layer', '请使用 --ah-layer-* 层级')
  }
  return issues
}
async function files(path) {
  const info = await stat(path)
  if (info.isDirectory()) {
    const result = []
    for (const child of await readdir(path, { withFileTypes: true })) {
      if (
        child.isSymbolicLink() ||
        child.name.startsWith('.') ||
        ['node_modules', 'dist', 'build', 'coverage'].includes(child.name)
      )
        continue
      result.push(...(await files(join(path, child.name))))
    }
    return result
  }
  return path.endsWith('.css') ? [path] : []
}
export async function scan(paths) {
  const entries = [...new Set((await Promise.all(paths.map(files))).flat())]
  if (!entries.length) throw Error('请传入包含业务 CSS 的目录或 .css 文件路径')
  const failures = []
  for (const path of entries)
    for (const { line, reason } of inspect(await readFile(path, 'utf8')))
      failures.push(`${path}:${line} ${reason}`)
  return { count: entries.length, failures }
}
if (process.argv[1]) {
  const { realpath } = await import('node:fs/promises')
  if (import.meta.url === pathToFileURL(await realpath(process.argv[1])).href) {
    try {
      const { count, failures } = await scan(process.argv.slice(2))
      console.log(`Kijun · 已检查 ${count} 个 CSS 文件，发现 ${failures.length} 处问题`)
      for (const message of failures) console.error(message)
      if (failures.length) process.exitCode = 1
    } catch (error) {
      console.error(error.message)
      process.exitCode = 2
    }
  }
}
