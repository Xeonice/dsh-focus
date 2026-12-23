// Production serves the exact archive that passed the browser tests. No npm install, secrets or rebuild.
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { json, sourceRepo, site } from './release-version.mjs'
import { hash } from './release-assets.mjs'

export function archiveFor({ version, sha256 }) {
  assert.match(version, /^\d+\.\d+\.\d+$/)
  const name = 'dsh-focus-storybook-' + version + '.zip'
  assert.match(sha256[name], /^[0-9a-f]{64}$/)
  return {
    name,
    digest: sha256[name],
    url: 'https://github.com/' + sourceRepo + '/releases/download/v' + version + '/' + name,
  }
}

export async function install(manifest, output = 'storybook-static', request = fetch) {
  const { url, name, digest } = archiveFor(manifest)
  const temp = mkdtempSync(join(tmpdir(), 'focus-web-'))
  try {
    let bytes
    for (let i = 0; i < 12; i++) {
      const response = await request(url, { signal: AbortSignal.timeout(45000) })
      if (response.ok) {
        bytes = Buffer.from(await response.arrayBuffer())
        break
      }
      if (response.status !== 404 && response.status < 500) throw Error('Download failed: ' + response.status)
      await sleep(5000)
    }
    assert(bytes && hash(bytes) === digest, 'Unverified Storybook ZIP')
    const zip = join(temp, name)
    writeFileSync(zip, bytes)
    const paths = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trimEnd().split('\n')
    assert(paths.includes('index.html') && paths.includes('iframe.html'))
    for (const path of paths) assert(!/(^|\/)\.|^\/|\\/.test(path), 'Unsafe archive entry')
    execFileSync('unzip', ['-oq', zip, '-d', output])
    assert.deepEqual(json(join(output, 'focus-release.json')), {
      version: manifest.version,
      marker: manifest.marker,
    })
    console.log('Verified Storybook', manifest.version, digest)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

export async function checkLive(manifest) {
  const expected = manifest.marker
  for (let i = 0; i < 42; i++) {
    try {
      const response = await fetch(
        site + '/focus-release.json?version=' + manifest.version + '&attempt=' + i,
        { signal: AbortSignal.timeout(8000), redirect: 'error' },
      )
      if (response.ok) {
        const metadata = await response.json()
        if (metadata.version === manifest.version && metadata.marker === expected) {
          const { entries } = await (
            await fetch(site + '/index.json', { redirect: 'error', signal: AbortSignal.timeout(8000) })
          ).json()
          assert(entries['focus-dialog--draft'] && entries['dsh--home'] && entries['admin--admin'])
          console.log('Live Storybook verified', site, metadata)
          return
        }
      }
    } catch {}
    await sleep(10000)
  }
  throw Error('Live Storybook is missing ' + expected + ' at ' + site)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const manifest = json('release.json')
  if (process.argv[2] === 'check') await checkLive(manifest)
  else await install(manifest)
}
