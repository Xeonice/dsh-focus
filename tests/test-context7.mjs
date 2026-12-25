import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { unzipSync } from 'fflate'
import { publicSource, library, artifact } from '../scripts/context7.mjs'
import { publish } from '../scripts/publish-reference.mjs'
import { plan, refreshIndex, releaseKey } from '../scripts/context7-sync.mjs'
import { verifyFiles, verifyHead } from '../context7/ci/context7.mjs'
import { verifyRun } from '../scripts/context7-actions.mjs'
import { skillFiles } from '../scripts/skill-files.mjs'

const read = (file) => readFileSync(file, 'utf8')
const index = JSON.parse(read('dist/agent-index.json'))
const bundle = 'storybook-static/bundle/'
const docs = await plan()
const { files, marker, version } = docs

test('public docs, reviewed archive and installed package describe one release', async () => {
  const exports = index.items.filter((c) => c.kind === 'react')
  const zip = unzipSync(readFileSync(bundle + artifact(version)))
  assert.deepEqual(Object.keys(zip), Object.keys(files))
  for (const [path, data] of Object.entries(zip)) {
    assert.equal(Buffer.from(data).toString(), files[path])
    assert.equal(read('.storybook/generated/context7/' + path), files[path])
    if (path.startsWith('.github/')) {
      assert(['.github/workflows/context7.yml', '.github/context7.mjs'].includes(path))
      assert.equal(files[path], read('context7/ci/' + path.split('/').pop()))
    } else {
      assert.doesNotMatch(path, /\.tsx?$|\.tgz$|feedback|\.env|workbench|\.git/)
    }
    assert.doesNotMatch(
      files[path],
      /payments-api|web-console|auth-service|Orbit Labs|KIJUN_INTERNAL|file:\/\/|\/Users\//i,
    )
  }
  assert.equal(docs.counts.components, exports.length)
  assert.deepEqual(JSON.parse(files['context7.json']).folders, ['reference'])
  for (const c of exports) {
    const page = files['reference/' + c.name + '.md']
    assert.ok(page.includes('```tsx\n' + docs.examples[c.name]) && page.includes('@douglas-agent/kijun'))
    for (const p of c.api)
      assert(page.includes('`' + p.name + '` (' + (p.required ? 'required' : 'optional') + ')'))
    for (const id of c.storyIds) assert(page.includes('`' + id + '`'))
  }
  assert(files['reference/release.md'].includes(marker))
  const skill = unzipSync(readFileSync(bundle + 'kijun-skill-' + version + '.zip'))
  const starter = unzipSync(readFileSync(bundle + 'kijun-react-starter-' + version + '.zip'))
  const paths = Object.keys(files).concat(Object.keys(skill), Object.keys(starter))
  assert.equal(
    paths.some((path) => path.endsWith('references/approval.md')),
    false,
  )
  assert.ok(skillFiles.includes('references/preflight.md'))
  assert.match(files['reference/workflows.md'], /preflight ui/)
  assert.doesNotMatch(
    files['reference/workflows.md'],
    /preflight approval|requiredScenarios|reference[s]?\/approval\.md/,
  )
  for (const file of skillFiles) {
    const path = 'kijun-design/' + file
    assert.equal(Buffer.from(skill[path]).toString(), read('skills/' + path))
    assert.equal(files['skills/' + path], read('skills/' + path))
    assert.deepEqual(starter['.agents/skills/' + path], skill[path])
  }
})

test('only the public contract affects the index and added components cannot silently disappear', async () => {
  const changed = structuredClone(index)
  const dialog = changed.items.find((c) => c.name === 'Dialog')
  dialog.example = 'KIJUN_INTERNAL'
  dialog.api[0].help = 'KIJUN_INTERNAL'
  changed.pages[0].purpose = 'KIJUN_INTERNAL'
  assert.equal((await publicSource(changed)).marker, marker)
  dialog.api[0].required = !dialog.api[0].required
  assert.notEqual((await publicSource(changed)).marker, marker)
  dialog.api[0].default = 'https://internal.invalid'
  await assert.rejects(publicSource(changed))
  changed.items.push({ ...dialog, name: 'Unreviewed' })
  await assert.rejects(publicSource(changed), /Update context7/)
  await assert.rejects(publicSource({ ...index, version: '0.0.1' }), /Rebuild/)
})

test('isolated Git publication is atomic, repeatable and cannot overwrite a tag or push other files', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'kijun-test-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim()
  git('init', '--bare', '-b', 'main', '--quiet')
  const first = publish(docs, dir)
  assert.equal(first.changed, true)
  assert.equal(git('rev-parse', 'v' + version), git('rev-parse', 'main'))
  assert.deepEqual(git('ls-tree', '--name-only', '-r', 'main').split('\n').sort(), Object.keys(files).sort())
  assert.equal(publish(docs, dir).changed, false)
  assert.throws(() => publish({ ...docs, files: { ...files, 'README.md': 'changed' } }, dir), /内容不同/)
  assert.throws(() => publish({ ...docs, files: { ...files, '../internal.txt': 'secret' } }, dir))
  assert.throws(() => publish({ ...docs, files: { ...files, '.github/workflows/extra.yml': 'extra' } }, dir))
  assert.throws(() => publish({ ...docs, version: '0.1.0' }, dir), /回退/)
  const next = { ...files, 'reference/release.md': 'new' }
  delete next['reference/Card.md']
  assert.equal(publish({ files: next, version: '999.0.0' }, dir).changed, true)
  assert(!git('ls-tree', '--name-only', '-r', 'main').includes('reference/Card.md'))
  assert.equal(git('rev-list', '--count', 'main'), '2')
  assert.equal(git('rev-parse', 'v' + version), first.commit)
})

const body = (code, id = library) => ({ libraryId: id, codeSnippets: [{ codeList: [{ code }] }] })
function transport(...responses) {
  const calls = []
  const options = {
    key: 'test-credential',
    pause: async () => {},
    attempts: 2,
    fetcher: async (url, init) => {
      calls.push({ url, init })
      assert.ok(url.startsWith('https://context7.com/api/'))
      assert.equal(init.headers.Authorization, 'Bearer test-credential')
      assert.equal(init.redirect, 'error')
      assert(!url.includes(marker) && !url.includes('credential'))
      const data = responses.shift()
      assert(data, 'Unexpected network call')
      return typeof data === 'number'
        ? new Response('untrusted response', { status: data })
        : Response.json(data)
    },
  }
  return { options, calls }
}
test('Context7 requests a single refresh then verifies the exact indexed fingerprint', async () => {
  const { options, calls } = transport(body('old'), { message: 'ok' }, body('old'), body(marker))
  assert.deepEqual(await refreshIndex(marker, options), { indexed: true, requested: true, marker })
  assert.equal(calls.length, 4)
  assert.equal(calls[1].url, 'https://context7.com/api/v1/refresh')
  assert.deepEqual(JSON.parse(calls[1].init.body), { libraryName: library })
  assert.equal(calls.filter((c) => c.init.method === 'POST').length, 1)
  assert.equal((await refreshIndex(marker, transport(body(marker)).options)).requested, false)
})
test('wrong library, auth error, pending index or a mere refresh acknowledgement never count as verified', async () => {
  await assert.rejects(refreshIndex(marker, { key: '' }), /CONTEXT7_API_KEY/)
  await assert.rejects(refreshIndex(marker, transport(body(marker, '/wrong/library')).options), /不符/)
  for (const code of [401, 403, 429, 503]) await assert.rejects(refreshIndex(marker, transport(code).options))
  const readOnly = transport({ ...body(marker + '0'), message: marker })
  assert.equal((await refreshIndex(marker, { ...readOnly.options, statusOnly: true })).indexed, false)
  assert.equal(readOnly.calls.length, 1)
  const delayed = transport(body('old'), { message: 'ok' }, body('old'), body('old'))
  assert.deepEqual(await refreshIndex(marker, delayed.options), { indexed: false, requested: true, marker })
})
test('first submission uses the fixed public repository, never credentials for GitHub or a private source', async () => {
  const absent = transport(404)
  assert.equal((await refreshIndex(marker, { ...absent.options, statusOnly: true })).indexed, false)
  assert.equal(absent.calls.length, 1)
  const { options, calls } = transport(404, { libraryName: library }, 404, body(marker))
  assert.equal((await refreshIndex(marker, options)).indexed, true)
  assert.equal(calls[1].url, 'https://context7.com/api/v2/add/repo/github')
  assert.deepEqual(JSON.parse(calls[1].init.body), {
    docsRepoUrl: 'https://github.com/Xeonice/kijun-docs',
  })
  assert.equal(calls.filter((c) => c.init.method === 'POST').length, 1)
  await assert.rejects(
    refreshIndex(marker, transport(404, { libraryName: '/wrong/library' }).options),
    /不符/,
  )
})

test('first registration gives a safe path for a read-only key and keeps the release blocked', async () => {
  const urls = []
  const fetcher = async (url) => {
    urls.push(url)
    if (urls.length === 1) return new Response(null, { status: 404 })
    return Response.json(
      { error: 'write_access_required', message: 'private response text test-credential' },
      { status: 403 },
    )
  }
  await assert.rejects(refreshIndex(marker, { key: 'test-credential', fetcher }), (error) => {
    assert.match(error.message, /403 \(write_access_required\)/)
    assert(error.message.includes('https://context7.com/add-library'))
    assert(error.message.includes('https://github.com/Xeonice/kijun-docs'))
    assert.doesNotMatch(error.message, /private response|test-credential/)
    return true
  })
  assert.equal(urls.length, 2)
  assert.equal(urls[1], 'https://context7.com/api/v2/add/repo/github')
})

test('a newly registered public library with no snippets yet is polled without registering twice', async () => {
  let calls = 0
  const fetcher = async (url, init) => {
    assert.notEqual(init.method, 'POST')
    return ++calls === 1
      ? Response.json({ error: 'no_snippets_found' }, { status: 404 })
      : Response.json(body(marker))
  }
  const result = await refreshIndex(marker, { key: 'test-credential', fetcher, pause: async () => {} })
  assert.deepEqual(result, { indexed: true, requested: false, marker })
  assert.equal(calls, 2)
})

test('a pending Context7 job is observed without posting a second refresh', async () => {
  const { options, calls } = transport(202, 202, body(marker))
  assert.deepEqual(await refreshIndex(marker, options), { indexed: true, requested: false, marker })
  assert.equal(calls.length, 3)
  assert.ok(calls.every((c) => c.init.method !== 'POST'))
  const active = transport(202)
  assert.equal((await refreshIndex(marker, { ...active.options, statusOnly: true })).indexed, false)
  assert.equal(active.calls.length, 1)
})

test('local credentials use only the named Keychain entry and never override an explicit CI environment', () => {
  const noExec = () => assert.fail('Unexpected credential lookup')
  assert.equal(releaseKey({ CONTEXT7_API_KEY: '  demo  ' }, 'darwin', noExec), 'demo')
  assert.equal(releaseKey({ CONTEXT7_API_KEY: '' }, 'darwin', noExec), '')
  assert.equal(releaseKey({ CI: 'true' }, 'darwin', noExec), '')
  assert.equal(releaseKey({}, 'linux', noExec), '')
  let args
  assert.equal(
    releaseKey({}, 'darwin', (...call) => {
      args = call
      return 'test-local\n'
    }),
    'test-local',
  )
  assert.equal(args[0], '/usr/bin/security')
  assert.deepEqual(args[1], [
    'find-generic-password',
    '-s',
    'com.kijun.context7',
    '-a',
    'Xeonice/kijun-docs',
    '-w',
  ])
  assert.deepEqual(args[2].stdio, ['ignore', 'pipe', 'ignore'])
  assert.equal(
    releaseKey({}, 'darwin', () => {
      throw Error('no access')
    }),
    '',
  )
})

test('public refresh surfaces a provider error code without logging its response body or credentials', async () => {
  let call = 0
  const fetcher = async () =>
    ++call === 1
      ? Response.json(body('previous'))
      : Response.json(
          { error: 'branch-not-found', message: 'private response text including test-credential' },
          { status: 400 },
        )
  await assert.rejects(refreshIndex(marker, { key: 'test-credential', fetcher }), (error) => {
    assert.match(error.message, /400 \(branch-not-found\)/)
    assert.doesNotMatch(error.message, /private response|test-credential/)
    return true
  })
  assert.equal(call, 2)
})

const commit = '1'.repeat(40)
const pushed = {
  id: 31,
  path: '.github/workflows/context7.yml',
  head_sha: commit,
  head_branch: 'main',
  event: 'push',
  status: 'completed',
  conclusion: 'success',
}

test('CI accepts only a matching release, public scope, tip and tag', () => {
  assert.deepEqual(verifyFiles(files), { marker, version })
  assert.throws(() => verifyFiles({ ...files, 'reference/Button.md': 'changed' }), /fingerprint/)
  assert.throws(() => verifyFiles({ ...files, 'reference/release.md': marker + '0' }), /fingerprint/)
  assert.throws(() => verifyFiles({ ...files, 'context7.json': '{"folders":["."]}' }), /scope/)
  assert.throws(() => verifyFiles({ ...files, '.github/workflows/other.yml': 'text' }), /Unexpected/)
  const refs = { 'refs/heads/main': commit, ['refs/tags/v' + version]: commit }
  verifyHead(commit, version, refs)
  assert.throws(() => verifyHead(commit, '0.0.0', refs), /published release/)
  assert.throws(
    () => verifyHead(commit, version, { ...refs, 'refs/heads/main': '2'.repeat(40) }),
    /current main/,
  )
  assert.throws(() => verifyHead(commit, version, { ...refs, ['refs/tags/v' + version]: '3'.repeat(40) }))
})

test('the secret is scoped to the final step of a main-only workflow with pinned checkout', () => {
  const workflow = files['.github/workflows/context7.yml']
  assert.match(workflow, /push:\s+branches: \[main\]\s+workflow_dispatch:/)
  assert.match(workflow, /github\.repository_id == '1508804852' && github\.ref == 'refs\/heads\/main'/)
  assert.match(workflow, /permissions:\s+contents: read/)
  assert.match(workflow, /environment: context7/)
  assert.match(workflow, /cancel-in-progress: false/)
  assert.doesNotMatch(workflow, /pull_request|write-all|npm (ci|install)|secrets: inherit/)
  assert.equal(workflow.match(/uses:/g)?.length, 1)
  assert.match(workflow, /actions\/checkout@[a-f0-9]{40} /)
  assert.match(workflow, /persist-credentials: false/)
  assert.equal(workflow.match(/secrets\./g)?.length, 1)
  assert.match(
    workflow,
    /run: node \.github\/context7\.mjs verify[\s\S]+secrets\.CONTEXT7_API_KEY[\s\S]+run: node \.github\/context7\.mjs sync/,
  )
  assert.match(workflow, /name: Verify \$\{\{ steps\.release\.outputs\.marker \}\}/)
})

const receipt = (value = marker, conclusion = 'success') => ({
  jobs: [{ conclusion: 'success', steps: [{ name: 'Verify ' + value, conclusion }] }],
})
function actions(...responses) {
  const calls = []
  return {
    calls,
    options: {
      log: () => {},
      pause: async () => {},
      maxPolls: 3,
      request: async (path, dispatch = false) => {
        calls.push({ path, dispatch })
        assert(responses.length, 'Unexpected GitHub API call')
        return responses.shift()
      },
    },
  }
}
test('a new publication waits for the push matching the commit, ignoring unrelated green jobs', async () => {
  const { calls, options } = actions(
    {
      workflow_runs: [
        { ...pushed, path: '.github/workflows/other.yml' },
        { ...pushed, head_sha: '0'.repeat(40) },
        { ...pushed, event: 'pull_request' },
        { ...pushed, head_branch: 'dev' },
      ],
    },
    { workflow_runs: [pushed] },
    { ...pushed, status: 'queued', conclusion: null },
    pushed,
    receipt(),
  )
  const result = await verifyRun({ commit, changed: true }, marker, options)
  assert.deepEqual(result, {
    indexed: true,
    marker,
    run: 'https://github.com/Xeonice/kijun-docs/actions/runs/31',
  })
  assert.equal(calls.length, 5)
  assert(calls.every((c) => !c.dispatch))
})

test('retry watches an existing run, otherwise dispatches one fresh check without a new Git push', async () => {
  const watching = actions({ workflow_runs: [{ ...pushed, status: 'in_progress' }] }, pushed, receipt())
  await verifyRun({ commit, changed: false }, marker, watching.options)
  assert(watching.calls.every((c) => !c.dispatch))
  const manual = { ...pushed, id: 32, event: 'workflow_dispatch' }
  const verify = actions({ workflow_runs: [pushed] }, { workflow_run_id: 32 }, manual, receipt())
  const result = await verifyRun({ commit, changed: false }, marker, verify.options)
  assert.match(result.run, /runs\/32$/)
  assert.deepEqual(
    verify.calls.filter((c) => c.dispatch),
    [{ path: 'workflows/context7.yml/dispatches', dispatch: true }],
  )
})

test('a skipped step, timeout, wrong fingerprint, branch race or failed run never satisfies publication', async () => {
  const queued = { ...pushed, status: 'in_progress' }
  for (const sequence of [
    [pushed, receipt(marker, 'skipped')],
    [pushed, receipt(marker + '1')],
    [pushed, { jobs: [] }],
    [{ ...pushed, head_sha: '0'.repeat(40) }],
    [{ ...pushed, conclusion: 'failure' }],
    [queued, queued, queued],
  ]) {
    const { options } = actions({ workflow_runs: [pushed] }, ...sequence)
    await assert.rejects(verifyRun({ commit, changed: true }, marker, options), /远端/)
  }
  const absent = actions(...Array(24).fill({ workflow_runs: [] }))
  await assert.rejects(verifyRun({ commit, changed: true }, marker, absent.options), /未找到/)
  assert(absent.calls.every((c) => !c.dispatch))
})
