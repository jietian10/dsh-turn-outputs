import path from 'node:path'

/**
 * Fold a DSH session log into per-turn output lists.
 *
 * Sources:
 *  - `deliverables/presented` events: explicit deliveries, kept even when the
 *    file has since been removed from disk.
 *  - live `workspaceChanges.summary()` results for the latest
 *    `workspace/changes` event of a turn: net changed files with line counts.
 *  - as a fallback for live/persisted sessions alike, successful file-tool
 *    calls (`write`, `edit`, `str_replace_editor`, `apply_patch`) whose files
 *    still exist. Ephemeral files created and deleted inside one turn are
 *    therefore not listed, which matches the "产出物" intent.
 *
 * Files that came from the live workspace summary carry a `review`
 * coordinate ({ seq, index, turn }) pointing at DSH's built-in
 * `changes-review` comparison tab. It is only recorded for text entries:
 * binary and oversized entries have no comparison the review tab could draw.
 */

const RAW_FILE_TOOLS = new Set(['write', 'edit', 'str_replace_editor', 'apply_patch'])

function isTurnNumber(value) {
  return Number.isSafeInteger(value) && value >= 1
}

function forwardSlashes(value) {
  return value.replace(/\\/g, '/')
}

function toAbsolute(raw, cwd) {
  if (typeof raw !== 'string') return null
  let value = raw.trim()
  if (!value) return null
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1).trim()
  }
  if (!value) return null
  if (!path.isAbsolute(value)) {
    if (!cwd) return null
    value = path.join(cwd, value)
  }
  return path.normalize(value)
}

function displayFor(abs, cwd) {
  if (cwd) {
    const rel = path.relative(cwd, abs)
    if (rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)) {
      return forwardSlashes(rel)
    }
  }
  return forwardSlashes(abs)
}

function extOf(file) {
  return path.extname(file).replace(/^\./, '').toLowerCase()
}

function parseArguments(raw) {
  if (raw && typeof raw === 'object') return raw
  if (typeof raw !== 'string') return {}
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function clip(value, limit) {
  const chars = Array.from(value)
  return chars.length > limit ? `${chars.slice(0, limit).join('')}…` : value
}

function userText(content) {
  if (!Array.isArray(content)) return ''
  return content
    .filter(part => part && part.type === 'text' && typeof part.text === 'string')
    .map(part => part.text)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function keyOf(abs) {
  return process.platform === 'win32' ? abs.toLowerCase() : abs
}

function ensureTurn(turns, turn) {
  if (!isTurnNumber(turn)) return null
  let state = turns.get(turn)
  if (!state) {
    state = {
      turn,
      status: 'open',
      startedAt: null,
      endedAt: null,
      prompt: '',
      files: new Map(),
      nextOrder: 0,
      nextPresentOrder: 0,
      changesSeq: null,
      hasSummary: false,
      added: 0,
      deleted: 0,
      truncated: false,
    }
    turns.set(turn, state)
  }
  return state
}

function upsertFile(turnState, abs, cwd) {
  const key = keyOf(abs)
  let entry = turnState.files.get(key)
  if (!entry) {
    entry = {
      path: abs,
      display: displayFor(abs, cwd),
      name: path.basename(abs),
      ext: extOf(abs),
      ops: [],
      description: undefined,
      added: undefined,
      deleted: undefined,
      binary: undefined,
      oversized: undefined,
      order: turnState.nextOrder++,
      presentOrder: Number.POSITIVE_INFINITY,
      fromSummary: false,
      review: undefined,
      lastTime: undefined,
    }
    turnState.files.set(key, entry)
  }
  return entry
}

function addOp(entry, op) {
  if (!entry.ops.includes(op)) entry.ops.push(op)
}

function markTime(entry, time) {
  if (typeof time === 'number' && (entry.lastTime === undefined || time > entry.lastTime)) entry.lastTime = time
}

/**
 * Read the file operations out of an apply_patch payload.
 * Recognizes Add File, Update File, Delete File and Move to headers.
 * @param {unknown} input patch text.
 * @returns {{op: string, rawPath: string}[]} operations in patch order.
 */
export function parsePatchOperations(input) {
  if (typeof input !== 'string' || !input) return []
  const ops = []
  let last = null
  for (const line of input.split(/\r?\n/)) {
    const match = /^\*\*\*\s+(Add File|Update File|Delete File|Move to):\s*(.+?)\s*$/.exec(line)
    if (!match) continue
    const rawPath = match[2].replace(/^["']|["']$/g, '').trim()
    if (!rawPath) continue
    const kind = match[1]
    if (kind === 'Add File') {
      last = { op: 'create', rawPath }
      ops.push(last)
    } else if (kind === 'Update File') {
      last = { op: 'edit', rawPath }
      ops.push(last)
    } else if (kind === 'Delete File') {
      last = { op: 'delete', rawPath }
      ops.push(last)
    } else if (kind === 'Move to') {
      if (last) last.op = 'move'
      const moved = { op: 'move', rawPath }
      ops.push(moved)
      last = moved
    }
  }
  return ops
}

function isErrorResult(data) {
  return data?.error !== undefined || data?.message?.isError === true || data?.isError === true
}

function recordToolResult(turnState, pending, data, cwd) {
  const meta = data?.meta && typeof data.meta === 'object' ? data.meta : {}
  const args = pending.args
  const time = pending.time

  const add = (rawPath, op) => {
    const abs = toAbsolute(rawPath, cwd)
    if (!abs) return
    const entry = upsertFile(turnState, abs, cwd)
    addOp(entry, op)
    markTime(entry, time)
  }

  if (pending.name === 'write' || pending.name === 'edit') {
    const rawPath = typeof meta.path === 'string' && meta.path
      ? meta.path
      : (args.file_path ?? args.path ?? args.filePath)
    const op = pending.name === 'write' && meta.operation === 'create' ? 'create' : 'edit'
    add(rawPath, op)
    return
  }

  if (pending.name === 'str_replace_editor') {
    const command = typeof args.command === 'string' ? args.command : ''
    if (command === 'view') return
    const rawPath = meta.path ?? args.path ?? args.file_path ?? args.filePath
    add(rawPath, command === 'create' ? 'create' : 'edit')
    return
  }

  if (pending.name === 'apply_patch') {
    let ops = pending.patchOps
    if ((!ops || ops.length === 0) && Array.isArray(meta.diffs)) {
      ops = meta.diffs
        .filter(diff => diff && typeof diff.path === 'string')
        .map(diff => ({ op: 'edit', rawPath: diff.path }))
    }
    for (const operation of ops ?? []) add(operation.rawPath, operation.op)
  }
}

/**
 * Build the complete response payload for one session.
 * @param {readonly any[]} events full session event log in seq order.
 * @param {object} options session context and adapters.
 * @param {string} options.sessionId
 * @param {string} options.cwd session working directory.
 * @param {(sessionId: string, seq: number, turn: number) => any} [options.getSummary]
 * @param {(file: string) => Promise<{exists: boolean, size?: number, mtimeMs?: number}>} options.statPath
 * @returns {Promise<object>} serializable payload.
 */
export async function buildTurnOutputs(events, options) {
  const { sessionId, cwd = '', getSummary, statPath } = options
  const turns = new Map()
  const pendingCalls = new Map()
  let currentTurn = null

  for (const event of events ?? []) {
    if (!event || typeof event.type !== 'string') continue
    const data = event.data ?? {}

    if (event.type === 'turn/start') {
      const turnState = ensureTurn(turns, data.turn)
      if (turnState) {
        turnState.startedAt = typeof event.time === 'number' ? event.time : null
        turnState.status = 'open'
        currentTurn = data.turn
      }
      continue
    }

    if (event.type === 'turn/end') {
      const turnState = ensureTurn(turns, data.turn)
      if (turnState) {
        turnState.endedAt = typeof event.time === 'number' ? event.time : null
        turnState.status = typeof data.reason?.kind === 'string' ? data.reason.kind : 'completed'
      }
      continue
    }

    if (event.type === 'user/message') {
      if (currentTurn === null) continue
      const turnState = ensureTurn(turns, currentTurn)
      if (turnState && !turnState.prompt && data.source?.kind === 'user') {
        const text = userText(data.content)
        if (text) turnState.prompt = clip(text, 160)
      }
      continue
    }

    if (event.type === 'tool/call') {
      if (!RAW_FILE_TOOLS.has(data.name) || typeof data.callId !== 'string') continue
      const turn = isTurnNumber(data.turn) ? data.turn : currentTurn
      if (!isTurnNumber(turn)) continue
      const args = parseArguments(data.arguments)
      const pending = {
        name: data.name,
        turn,
        time: typeof event.time === 'number' ? event.time : undefined,
        args,
      }
      if (data.name === 'apply_patch') {
        pending.patchOps = parsePatchOperations(args.input ?? args.patch ?? '')
      }
      pendingCalls.set(data.callId, pending)
      continue
    }

    if (event.type === 'tool/result') {
      const callId = data.message?.source?.callId ?? data.callId ?? data.toolCallId
      if (typeof callId !== 'string') continue
      const pending = pendingCalls.get(callId)
      if (!pending) continue
      pendingCalls.delete(callId)
      if (isErrorResult(data)) continue
      const turnState = ensureTurn(turns, pending.turn)
      if (turnState) recordToolResult(turnState, pending, data, cwd)
      continue
    }

    if (event.type === 'deliverables/presented') {
      const turn = isTurnNumber(data.turn) ? data.turn : currentTurn
      const turnState = ensureTurn(turns, turn)
      if (!turnState) continue
      for (const file of Array.isArray(data.files) ? data.files : []) {
        const rawPath = file?.path ?? file?.filePath ?? file?.file
        const abs = toAbsolute(rawPath, cwd)
        if (!abs) continue
        const entry = upsertFile(turnState, abs, cwd)
        addOp(entry, 'present')
        if (!Number.isFinite(entry.presentOrder)) entry.presentOrder = turnState.nextPresentOrder++
        if (typeof file?.description === 'string' && file.description.trim()) entry.description = file.description.trim()
        markTime(entry, event.time)
      }
      continue
    }

    if (event.type === 'workspace/changes') {
      const turnState = ensureTurn(turns, data.turn)
      if (turnState && Number.isSafeInteger(event.seq)) turnState.changesSeq = event.seq
    }
  }

  if (typeof getSummary === 'function') {
    for (const turnState of turns.values()) {
      if (turnState.changesSeq === null) continue
      let summary
      try {
        summary = getSummary(sessionId, turnState.changesSeq, turnState.turn)
      } catch {
        summary = undefined
      }
      if (!summary || !Array.isArray(summary.files)) continue
      turnState.hasSummary = true
      turnState.added = Number.isFinite(summary.added) ? summary.added : 0
      turnState.deleted = Number.isFinite(summary.deleted) ? summary.deleted : 0
      turnState.truncated = Number.isFinite(summary.total) && summary.total > summary.files.length
      const summaryCwd = typeof summary.cwd === 'string' && summary.cwd ? summary.cwd : cwd
      for (const [index, file] of summary.files.entries()) {
        if (!file || typeof file.path !== 'string') continue
        const abs = toAbsolute(file.path, summaryCwd)
        if (!abs) continue
        const entry = upsertFile(turnState, abs, summaryCwd)
        entry.fromSummary = true
        // The review tab's diff route addresses a file by its position in the
        // summary DSH recorded for the turn's latest `workspace/changes` event.
        entry.review = file.binary === true || file.oversized === true
          ? undefined
          : { seq: turnState.changesSeq, index, turn: turnState.turn }
        if (typeof file.display === 'string' && file.display.trim()) entry.display = forwardSlashes(file.display.trim())
        if (entry.ops.length === 0) addOp(entry, 'change')
        if (Number.isFinite(file.added)) entry.added = file.added
        if (Number.isFinite(file.deleted)) entry.deleted = file.deleted
        if (file.binary === true) entry.binary = true
        if (file.oversized === true) entry.oversized = true
      }
    }
  }

  const outputTurns = []
  for (const turnState of turns.values()) {
    if (turnState.files.size === 0) continue
    const entries = [...turnState.files.values()]
    await Promise.all(entries.map(async entry => {
      let stat = null
      try {
        stat = await statPath(entry.path)
      } catch {
        stat = null
      }
      entry.exists = Boolean(stat && stat.exists)
      if (entry.exists) {
        if (Number.isFinite(stat.size)) entry.size = stat.size
        if (Number.isFinite(stat.mtimeMs)) entry.mtime = stat.mtimeMs
      }
    }))
    const kept = entries.filter(entry => entry.exists || entry.fromSummary || entry.ops.includes('present')
      || entry.ops.includes('delete') || entry.ops.includes('move'))
    if (kept.length === 0) continue
    kept.sort((left, right) => {
      const lp = left.ops.includes('present')
      const rp = right.ops.includes('present')
      if (lp !== rp) return lp ? -1 : 1
      if (lp && left.presentOrder !== right.presentOrder) return left.presentOrder - right.presentOrder
      if (left.order !== right.order) return left.order - right.order
      return left.display.localeCompare(right.display)
    })
    const files = kept.map(entry => {
      const file = {
        path: entry.path,
        display: entry.display,
        name: entry.name,
        ext: entry.ext,
        ops: [...entry.ops],
        exists: entry.exists,
      }
      if (entry.description !== undefined) file.description = entry.description
      if (Number.isFinite(entry.added)) file.added = entry.added
      if (Number.isFinite(entry.deleted)) file.deleted = entry.deleted
      if (entry.binary === true) file.binary = true
      if (entry.oversized === true) file.oversized = true
      if (Number.isFinite(entry.size)) file.size = entry.size
      if (Number.isFinite(entry.mtime)) file.mtime = entry.mtime
      if (Number.isFinite(entry.lastTime)) file.time = entry.lastTime
      if (entry.review !== undefined) file.review = { seq: entry.review.seq, index: entry.review.index, turn: entry.review.turn }
      return file
    })
    outputTurns.push({
      turn: turnState.turn,
      status: turnState.status,
      startedAt: turnState.startedAt,
      endedAt: turnState.endedAt,
      prompt: turnState.prompt,
      files,
      added: turnState.hasSummary ? turnState.added : null,
      deleted: turnState.hasSummary ? turnState.deleted : null,
      truncated: Boolean(turnState.truncated),
    })
  }

  outputTurns.sort((left, right) => right.turn - left.turn)
  return {
    sessionId,
    cwd,
    generatedAt: new Date().toISOString(),
    totalTurns: outputTurns.length,
    totalFiles: outputTurns.reduce((sum, turn) => sum + turn.files.length, 0),
    turns: outputTurns,
  }
}
