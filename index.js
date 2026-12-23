import { stat } from 'node:fs/promises'
import { buildTurnOutputs } from './lib/fold.js'

/** Host half of the per-turn outputs bundle: one authenticated read route. */

export const name = 'dsh-turn-outputs'
export const inject = ['connection', 'sessionQuery']

const ROUTE = '/api/turn-outputs.list'
const NOT_FOUND_CODES = new Set(['SESSION_QUERY_SESSION_NOT_FOUND', 'session/not-found'])
const UNREADABLE_CODE_PREFIX = 'SESSION_QUERY_'

function errorCode(error) {
  const code = error && typeof error === 'object' ? error.code : undefined
  return typeof code === 'string' ? code : undefined
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

function errorResponse(status, code, message) {
  return jsonResponse({ error: { code, message } }, status)
}

async function statFile(file) {
  try {
    const info = await stat(file)
    if (!info.isFile()) return { exists: false }
    return { exists: true, size: info.size, mtimeMs: info.mtimeMs }
  } catch {
    return { exists: false }
  }
}

export function apply(ctx) {
  const handle = async (request) => {
    try {
      const url = new URL(request.url)
      const sessionId = url.searchParams.get('sessionId')?.trim()
      if (!sessionId) return errorResponse(400, 'invalid-request', 'Missing sessionId.')
      const snapshot = await ctx.sessionQuery.readSession(sessionId)
      const cwd = typeof snapshot.session?.cwd === 'string' ? snapshot.session.cwd : ''
      const payload = await buildTurnOutputs(snapshot.events, {
        sessionId,
        cwd,
        getSummary: (sid, seq, turn) => {
          const changes = ctx.get('workspaceChanges')
          return typeof changes?.summary === 'function' ? changes.summary(sid, seq) : undefined
        },
        statPath: statFile,
      })
      return jsonResponse(payload)
    } catch (error) {
      const code = errorCode(error)
      if (code && NOT_FOUND_CODES.has(code)) return errorResponse(404, 'session-not-found', 'Session not found.')
      if (code && code.startsWith(UNREADABLE_CODE_PREFIX)) {
        ctx.logger?.warn?.('[dsh-turn-outputs] session log is unreadable:', code)
        return errorResponse(422, 'session-unreadable', 'Session log is unreadable.')
      }
      ctx.logger?.warn?.('[dsh-turn-outputs] request failed:', error)
      return errorResponse(500, 'internal', 'Failed to build the turn output list.')
    }
  }

  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTE,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: request => handle(request),
  }), 'dsh-turn-outputs: outputs route')
}
