import { execFile } from 'node:child_process'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import { buildTurnOutputs } from './lib/fold.js'

/** Host half of the per-turn outputs bundle: authenticated list + local file clipboard routes. */

export const name = 'dsh-turn-outputs'
export const inject = ['connection', 'sessionQuery']

const ROUTE = '/api/turn-outputs.list'
const COPY_ROUTE = '/api/turn-outputs.copy'
const REVEAL_ROUTE = '/api/turn-outputs.reveal'
const NOT_FOUND_CODES = new Set(['SESSION_QUERY_SESSION_NOT_FOUND', 'session/not-found'])
const UNREADABLE_CODE_PREFIX = 'SESSION_QUERY_'
const COPY_TIMEOUT_MS = 15000

// Runs in Windows PowerShell (STA) so the Windows clipboard receives a real
// FileDrop entry (CF_HDROP) plus the copy drop effect. Explorer and other
// Windows applications then paste the file itself, not its path. The file path
// travels through an environment variable so quotes/spaces/Unicode stay intact.
const WINDOWS_CLIPBOARD_COPY_SCRIPT = [
  "$ErrorActionPreference = 'Stop'",
  "$filePath = [Environment]::GetEnvironmentVariable('DSH_TURN_OUTPUTS_COPY_FILE')",
  "if ([string]::IsNullOrWhiteSpace($filePath)) { exit 2 }",
  "if (-not [System.IO.File]::Exists($filePath)) { exit 3 }",
  'Add-Type -AssemblyName System.Windows.Forms',
  '$files = New-Object System.Collections.Specialized.StringCollection',
  '[void]$files.Add($filePath)',
  '$data = New-Object System.Windows.Forms.DataObject',
  '$data.SetFileDropList($files)',
  '$effectBytes = [byte[]](1, 0, 0, 0)',
  '$effectStream = [System.IO.MemoryStream]::new($effectBytes)',
  "$data.SetData('Preferred DropEffect', $false, $effectStream)",
  '[System.Windows.Forms.Clipboard]::SetDataObject($data, $true)',
].join('; ')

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

function samePath(left, right) {
  if (left === right) return true
  if (process.platform !== 'win32') return false
  return left.toLowerCase() === right.toLowerCase()
}

function findOutput(payload, requestedPath) {
  for (const turn of payload.turns ?? []) {
    for (const file of turn.files ?? []) {
      if (samePath(file.path, requestedPath)) return file
    }
  }
  return null
}

/**
 * Put one real file on the Windows clipboard as a FileDrop (copy, not move).
 * @param {string} filePath absolute path of the file to expose on the clipboard.
 * @returns {Promise<{ok: boolean, reason?: string, detail?: string}>} result for the copy route.
 */
export async function copyFileToClipboard(filePath) {
  if (process.platform !== 'win32') return { ok: false, reason: 'unsupported' }
  if (typeof filePath !== 'string' || filePath.length === 0) return { ok: false, reason: 'invalid' }
  const systemRoot = process.env.SystemRoot || process.env.windir || 'C:\\Windows'
  const executable = join(systemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const env = { ...process.env, DSH_TURN_OUTPUTS_COPY_FILE: filePath }
  return await new Promise(resolve => {
    execFile(
      executable,
      ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-ExecutionPolicy', 'Bypass', '-Command', WINDOWS_CLIPBOARD_COPY_SCRIPT],
      { env, timeout: COPY_TIMEOUT_MS, windowsHide: true, maxBuffer: 1024 * 1024 },
      (error, stdout, stderr) => {
        if (!error) {
          resolve({ ok: true })
          return
        }
        const exitCode = typeof error.code === 'number' ? error.code : undefined
        if (exitCode === 3) {
          resolve({ ok: false, reason: 'missing' })
          return
        }
        const detail = [exitCode !== undefined ? `exit ${exitCode}` : '', error.message, stderr ? String(stderr).trim().slice(0, 500) : '']
          .filter(Boolean)
          .join(' | ')
        resolve({ ok: false, reason: 'failed', detail })
      },
    )
  })
}

export function apply(ctx) {
  const buildOutputs = async (sessionId) => {
    const snapshot = await ctx.sessionQuery.readSession(sessionId)
    const cwd = typeof snapshot.session?.cwd === 'string' ? snapshot.session.cwd : ''
    return await buildTurnOutputs(snapshot.events, {
      sessionId,
      cwd,
      getSummary: (sid, seq, turn) => {
        const changes = ctx.get('workspaceChanges')
        return typeof changes?.summary === 'function' ? changes.summary(sid, seq) : undefined
      },
      statPath: statFile,
    })
  }

  const sessionFailure = (error) => {
    const code = errorCode(error)
    if (code && NOT_FOUND_CODES.has(code)) return errorResponse(404, 'session-not-found', 'Session not found.')
    if (code && code.startsWith(UNREADABLE_CODE_PREFIX)) {
      ctx.logger?.warn?.('[dsh-turn-outputs] session log is unreadable:', code)
      return errorResponse(422, 'session-unreadable', 'Session log is unreadable.')
    }
    return null
  }

  const handle = async (request) => {
    try {
      const url = new URL(request.url)
      const sessionId = url.searchParams.get('sessionId')?.trim()
      if (!sessionId) return errorResponse(400, 'invalid-request', 'Missing sessionId.')
      const payload = await buildOutputs(sessionId)
      return jsonResponse(payload)
    } catch (error) {
      const mapped = sessionFailure(error)
      if (mapped) return mapped
      ctx.logger?.warn?.('[dsh-turn-outputs] request failed:', error)
      return errorResponse(500, 'internal', 'Failed to build the turn output list.')
    }
  }

  const handleCopy = async (request) => {
    try {
      const body = await request.json().catch(() => undefined)
      const sessionId = body && typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
      const requestedPath = body && typeof body.path === 'string' ? body.path : ''
      if (!sessionId || !requestedPath) return errorResponse(400, 'invalid-request', 'sessionId and path are required.')
      const payload = await buildOutputs(sessionId)
      const target = findOutput(payload, requestedPath)
      if (!target) return errorResponse(404, 'not-an-output', 'The requested file is not an output of this session.')
      if (target.exists !== true) return errorResponse(404, 'file-not-found', 'File no longer exists.')
      const copied = await copyFileToClipboard(target.path)
      if (copied.ok) return jsonResponse({ ok: true, path: target.path })
      if (copied.reason === 'unsupported') return errorResponse(501, 'unsupported-platform', 'Copying files is only supported on Windows.')
      if (copied.reason === 'missing') return errorResponse(404, 'file-not-found', 'File no longer exists.')
      ctx.logger?.warn?.('[dsh-turn-outputs] clipboard copy failed:', copied.detail || copied.reason)
      return errorResponse(500, 'clipboard-failed', 'Could not copy the file to the clipboard.')
    } catch (error) {
      const mapped = sessionFailure(error)
      if (mapped) return mapped
      ctx.logger?.warn?.('[dsh-turn-outputs] copy request failed:', error)
      return errorResponse(500, 'internal', 'Failed to copy the file.')
    }
  }

  const handleReveal = async (request) => {
    try {
      const body = await request.json().catch(() => undefined)
      const sessionId = body && typeof body.sessionId === 'string' ? body.sessionId.trim() : ''
      const requestedPath = body && typeof body.path === 'string' ? body.path : ''
      if (!sessionId || !requestedPath) return errorResponse(400, 'invalid-request', 'sessionId and path are required.')
      const payload = await buildOutputs(sessionId)
      const target = findOutput(payload, requestedPath)
      if (!target) return errorResponse(404, 'not-an-output', 'The requested file is not an output of this session.')
      if (target.exists !== true) return errorResponse(404, 'file-not-found', 'File no longer exists.')
      const desktopFiles = ctx.get('desktopFiles')
      if (!desktopFiles || typeof desktopFiles.open !== 'function' || typeof desktopFiles.hostDesktop !== 'function'
        || desktopFiles.hostDesktop().available === false) {
        return errorResponse(501, 'desktop-unavailable', 'Opening the file location is not available on this Host.')
      }
      await desktopFiles.open({ path: target.path, action: 'reveal' }, request.signal)
      return jsonResponse({ ok: true, path: target.path })
    } catch (error) {
      const mapped = sessionFailure(error)
      if (mapped) return mapped
      ctx.logger?.warn?.('[dsh-turn-outputs] reveal request failed:', error)
      return errorResponse(500, 'reveal-failed', 'Could not open the file location.')
    }
  }

  ctx.effect(() => ctx.connection.fetch.register({
    path: ROUTE,
    methods: ['GET'],
    requestBody: 'buffered',
    fetch: request => handle(request),
  }), 'dsh-turn-outputs: outputs route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: COPY_ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleCopy(request),
  }), 'dsh-turn-outputs: copy route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: REVEAL_ROUTE,
    methods: ['POST'],
    requestBody: 'buffered',
    fetch: request => handleReveal(request),
  }), 'dsh-turn-outputs: reveal route')
}
