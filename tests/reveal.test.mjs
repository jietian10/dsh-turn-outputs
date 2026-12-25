import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { apply } from '../index.js'

async function makeWorkspace() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-turn-outputs-reveal-'))
  const file = path.join(dir, 'report.md')
  await fs.writeFile(file, 'hello')
  return { dir, file }
}

function createRoutes(events, desktopFiles) {
  const routes = new Map()
  const ctx = {
    effect(fn) { return fn() },
    get(name) { return name === 'desktopFiles' ? desktopFiles : undefined },
    logger: { warn() {} },
    sessionQuery: {
      async readSession(id) {
        if (id !== 'session-test') {
          const error = new Error('not found')
          error.code = 'SESSION_QUERY_SESSION_NOT_FOUND'
          throw error
        }
        return { session: { cwd: os.tmpdir() }, events }
      },
    },
    connection: {
      fetch: {
        register(route) {
          routes.set(route.path, route)
          return () => {}
        },
      },
    },
  }
  apply(ctx)
  return routes
}

function eventsFor(file) {
  return [
    { type: 'turn/start', time: 100, data: { turn: 1 } },
    { type: 'deliverables/presented', time: 110, data: { turn: 1, files: [{ path: file, description: 'delivered' }] } },
    { type: 'turn/end', time: 120, data: { turn: 1, reason: { kind: 'completed' } } },
  ]
}

function revealRequest(body) {
  return new Request('http://localhost/api/turn-outputs.reveal', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

test('host registers a POST reveal route beside the copy route', () => {
  const routes = createRoutes([], undefined)
  assert.ok(routes.has('/api/turn-outputs.reveal'))
  assert.deepEqual(routes.get('/api/turn-outputs.reveal').methods, ['POST'])
})

test('reveal route asks the host desktop to show the file and reports success', async () => {
  const { dir, file } = await makeWorkspace()
  try {
    const calls = []
    const desktopFiles = {
      hostDesktop: () => ({ name: 'test', available: true, fileManager: 'explorer' }),
      async open(request, signal) {
        calls.push({ request, signal })
        return { opened: true }
      },
    }
    const route = createRoutes(eventsFor(file), desktopFiles).get('/api/turn-outputs.reveal')
    const response = await route.fetch(revealRequest({ sessionId: 'session-test', path: file }))
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { ok: true, path: file })
    assert.equal(calls.length, 1)
    assert.deepEqual(calls[0].request, { path: file, action: 'reveal' })
    assert.ok(calls[0].signal instanceof AbortSignal, 'the request signal should be passed to the desktop opener')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('reveal route refuses paths that are not outputs and files that are gone', async () => {
  const { dir, file } = await makeWorkspace()
  try {
    const desktopFiles = { hostDesktop: () => ({ available: true }), open: async () => ({ opened: true }) }
    const route = createRoutes(eventsFor(file), desktopFiles).get('/api/turn-outputs.reveal')
    const notOutput = await route.fetch(revealRequest({ sessionId: 'session-test', path: `${file}.other` }))
    assert.equal(notOutput.status, 404)
    assert.equal((await notOutput.json()).error.code, 'not-an-output')
    await fs.rm(file)
    const gone = await route.fetch(revealRequest({ sessionId: 'session-test', path: file }))
    assert.equal(gone.status, 404)
    assert.equal((await gone.json()).error.code, 'file-not-found')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('reveal route validates the body, maps unknown sessions, and reports a host without desktop opening', async () => {
  const { dir, file } = await makeWorkspace()
  try {
    const route = createRoutes(eventsFor(file), undefined).get('/api/turn-outputs.reveal')
    for (const body of ['{', {}, { sessionId: 'session-test' }, { path: file }]) {
      const response = await route.fetch(revealRequest(body))
      assert.equal(response.status, 400)
      assert.equal((await response.json()).error.code, 'invalid-request')
    }
    const unknown = await route.fetch(revealRequest({ sessionId: 'another-session', path: file }))
    assert.equal(unknown.status, 404)
    assert.equal((await unknown.json()).error.code, 'session-not-found')
    const unsupported = await route.fetch(revealRequest({ sessionId: 'session-test', path: file }))
    assert.equal(unsupported.status, 501)
    assert.equal((await unsupported.json()).error.code, 'desktop-unavailable')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})

test('reveal route reports an opener failure', async () => {
  const { dir, file } = await makeWorkspace()
  try {
    const desktopFiles = {
      hostDesktop: () => ({ available: true }),
      async open() { throw new Error('explorer failed') },
    }
    const route = createRoutes(eventsFor(file), desktopFiles).get('/api/turn-outputs.reveal')
    const response = await route.fetch(revealRequest({ sessionId: 'session-test', path: file }))
    assert.equal(response.status, 500)
    assert.equal((await response.json()).error.code, 'reveal-failed')
  } finally {
    await fs.rm(dir, { recursive: true, force: true })
  }
})
