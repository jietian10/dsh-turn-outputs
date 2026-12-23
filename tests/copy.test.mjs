import test from 'node:test'
import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import { apply, copyFileToClipboard } from '../index.js'

const missingPath = () => path.join(os.tmpdir(), `dsh-turn-outputs-missing-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}.txt`)

function createRoutes(events) {
  const routes = new Map()
  const ctx = {
    effect(fn) { return fn() },
    get() { return undefined },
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

function missingFileEvents(file) {
  return [
    { type: 'turn/start', time: 100, data: { turn: 1 } },
    { type: 'deliverables/presented', time: 110, data: { turn: 1, files: [{ path: file, description: 'delivered' }] } },
    { type: 'turn/end', time: 120, data: { turn: 1, reason: { kind: 'completed' } } },
  ]
}

function copyRequest(body) {
  return new Request('http://localhost/api/turn-outputs.copy', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

test('host registers a POST copy route beside the list route', () => {
  const routes = createRoutes([])
  assert.ok(routes.has('/api/turn-outputs.list'))
  assert.ok(routes.has('/api/turn-outputs.copy'))
  assert.deepEqual(routes.get('/api/turn-outputs.copy').methods, ['POST'])
})

test('copy route reports a missing output file with file-not-found', async () => {
  const file = missingPath()
  const route = createRoutes(missingFileEvents(file)).get('/api/turn-outputs.copy')
  const response = await route.fetch(copyRequest({ sessionId: 'session-test', path: file }))
  assert.equal(response.status, 404)
  const body = await response.json()
  assert.equal(body.error.code, 'file-not-found')
})

test('copy route refuses paths that are not outputs of the session', async () => {
  const file = missingPath()
  const route = createRoutes(missingFileEvents(file)).get('/api/turn-outputs.copy')
  const response = await route.fetch(copyRequest({ sessionId: 'session-test', path: `${file}.other` }))
  assert.equal(response.status, 404)
  const body = await response.json()
  assert.equal(body.error.code, 'not-an-output')
})

test('copy route validates the request body', async () => {
  const route = createRoutes(missingFileEvents(missingPath())).get('/api/turn-outputs.copy')
  for (const body of ['{', {}, { sessionId: 'session-test' }, { path: 'C:\\x.txt' }]) {
    const response = await route.fetch(copyRequest(body))
    assert.equal(response.status, 400)
    const parsed = await response.json()
    assert.equal(parsed.error.code, 'invalid-request')
  }
})

test('copy route maps an unknown session to session-not-found', async () => {
  const route = createRoutes(missingFileEvents(missingPath())).get('/api/turn-outputs.copy')
  const response = await route.fetch(copyRequest({ sessionId: 'another-session', path: missingPath() }))
  assert.equal(response.status, 404)
  const body = await response.json()
  assert.equal(body.error.code, 'session-not-found')
})

test('copyFileToClipboard reports a missing file without touching the clipboard', { skip: process.platform !== 'win32' }, async () => {
  const result = await copyFileToClipboard(missingPath())
  assert.deepEqual(result, { ok: false, reason: 'missing' })
})
