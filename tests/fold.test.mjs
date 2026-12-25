import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import { buildTurnOutputs, parsePatchOperations } from '../lib/fold.js'

const ROOT = path.resolve('virtual-workspace')
const p = (...parts) => path.join(ROOT, ...parts)
const call = (turn, callId, name, args, time = 1000) => ({
  type: 'tool/call', seq: 1, time, data: { turn, step: 1, callId, name, arguments: JSON.stringify(args) },
})
const result = (turn, callId, meta, error = false, time = 1001) => ({
  type: 'tool/result', seq: 2, time,
  data: { turn, step: 1, meta, message: { role: 'tool', isError: error, source: { kind: 'tool', callId } } },
})

test('parsePatchOperations recognizes add, update, delete and move headers', () => {
  const text = [
    '*** Begin Patch',
    `*** Add File: ${p('chart.txt')}`,
    '+hello',
    `*** Update File: ${p('report.md')}`,
    '@@',
    '-old',
    '+new',
    `*** Delete File: ${p('obsolete.txt')}`,
    `*** Update File: ${p('before.txt')}`,
    `*** Move to: ${p('after.txt')}`,
    '*** End Patch',
  ].join('\n')
  assert.deepEqual(parsePatchOperations(text), [
    { op: 'create', rawPath: p('chart.txt') },
    { op: 'edit', rawPath: p('report.md') },
    { op: 'delete', rawPath: p('obsolete.txt') },
    { op: 'move', rawPath: p('before.txt') },
    { op: 'move', rawPath: p('after.txt') },
  ])
})

test('groups files per turn from presented events, summaries and successful file tools', async () => {
  const report = p('report.md')
  const chart = p('chart.txt')
  const obsolete = p('obsolete.txt')
  const before = p('before.txt')
  const after = p('after.txt')
  const ephemeral = p('ephemeral.tmp')
  const missingPresented = p('delivered-and-removed.md')
  const shellOnly = p('from-shell.txt')
  const patch = [
    '*** Begin Patch',
    `*** Add File: ${chart}`,
    '+chart',
    `*** Delete File: ${obsolete}`,
    `*** Update File: ${before}`,
    `*** Move to: ${after}`,
    '*** End Patch',
  ].join('\n')

  const events = [
    { type: 'turn/start', time: 100, data: { turn: 1 } },
    { type: 'user/message', time: 101, data: { source: { kind: 'time-context' }, content: [{ type: 'text', text: 'SYSTEM REMINDER' }] } },
    { type: 'user/message', time: 102, data: { source: { kind: 'user' }, content: [{ type: 'text', text: '请生成报告' }] } },
    call(1, 'c1', 'write', { file_path: report }, 200),
    result(1, 'c1', { operation: 'create', path: report }, false, 201),
    call(1, 'c2', 'write', { file_path: report }, 210),
    result(1, 'c2', { operation: 'update', path: report }, false, 211),
    call(1, 'c3', 'edit', { file_path: report, old_string: 'a', new_string: 'b' }, 220),
    result(1, 'c3', { path: report }, false, 221),
    call(1, 'c4', 'apply_patch', { input: patch }, 230),
    result(1, 'c4', { diffs: [{ path: report }, { path: chart }] }, false, 231),
    call(1, 'c5', 'write', { file_path: p('ghost.md') }, 240),
    result(1, 'c5', {}, true, 241),
    call(1, 'c6', 'write', { file_path: ephemeral }, 250),
    result(1, 'c6', { operation: 'create', path: ephemeral }, false, 251),
    {
      type: 'deliverables/presented', time: 260,
      data: { turn: 1, files: [{ path: report, description: '最终报告' }, { path: missingPresented, description: '已删除的交付物' }] },
    },
    { type: 'workspace/changes', seq: 901, time: 270, data: { turn: 1 } },
    { type: 'turn/end', time: 300, data: { turn: 1, reason: { kind: 'completed' } } },

    { type: 'turn/start', time: 400, data: { turn: 2 } },
    { type: 'user/message', time: 401, data: { source: { kind: 'user' }, content: [{ type: 'text', text: '只是聊天' }] } },
    { type: 'turn/end', time: 450, data: { turn: 2, reason: { kind: 'completed' } } },

    { type: 'turn/start', time: 500, data: { turn: 3 } },
    { type: 'deliverables/presented', time: 510, data: { turn: 3, files: [{ path: missingPresented, description: '后来删掉了' }] } },
    { type: 'turn/end', time: 520, data: { turn: 3, reason: { kind: 'aborted' } } },
  ]

  const existing = new Map([
    [report, { exists: true, size: 123, mtimeMs: 111 }],
    [chart, { exists: true, size: 12, mtimeMs: 112 }],
    [after, { exists: true, size: 20, mtimeMs: 113 }],
    [shellOnly, { exists: true, size: 30, mtimeMs: 114 }],
  ])
  const summary = {
    turn: 1, cwd: ROOT, added: 12, deleted: 3, total: 3,
    files: [
      { path: 'report.md', display: 'report.md', added: 10, deleted: 2 },
      { path: shellOnly, display: 'from-shell.txt', added: 2, deleted: 1 },
      { path: 'binary.png', display: 'binary.png', added: 0, deleted: 0, binary: true },
    ],
  }

  const payload = await buildTurnOutputs(events, {
    sessionId: 'session-test',
    cwd: ROOT,
    getSummary: (_sid, seq) => (seq === 901 ? summary : undefined),
    statPath: async file => existing.get(file) ?? { exists: false },
  })

  assert.equal(payload.totalTurns, 2)
  assert.equal(payload.totalFiles, 9)
  assert.deepEqual(payload.turns.map(turn => turn.turn), [3, 1])

  const turn3 = payload.turns[0]
  assert.equal(turn3.status, 'aborted')
  assert.deepEqual(turn3.files.map(file => [file.name, file.exists, file.ops]), [
    ['delivered-and-removed.md', false, ['present']],
  ])

  const turn1 = payload.turns[1]
  assert.equal(turn1.prompt, '请生成报告')
  assert.equal(turn1.added, 12)
  assert.equal(turn1.deleted, 3)
  assert.deepEqual(turn1.files.map(file => file.name), [
    'report.md', 'delivered-and-removed.md', 'chart.txt', 'obsolete.txt', 'before.txt', 'after.txt', 'from-shell.txt', 'binary.png',
  ])
  const byName = Object.fromEntries(turn1.files.map(file => [file.name, file]))
  assert.deepEqual([...byName['report.md'].ops].sort(), ['create', 'edit', 'present'])
  assert.equal(byName['report.md'].description, '最终报告')
  assert.equal(byName['report.md'].added, 10)
  assert.equal(byName['report.md'].deleted, 2)
  assert.equal(byName['report.md'].exists, true)
  assert.equal(byName['report.md'].size, 123)
  // Text entries from DSH's live summary carry the coordinates of the built-in
  // changes-review tab; the index is their position in DSH's summary, not here.
  assert.deepEqual(byName['report.md'].review, { seq: 901, index: 0, turn: 1 })
  assert.deepEqual(byName['from-shell.txt'].review, { seq: 901, index: 1, turn: 1 })
  for (const name of ['chart.txt', 'delivered-and-removed.md', 'obsolete.txt', 'before.txt', 'after.txt', 'binary.png']) {
    assert.equal(Object.hasOwn(byName[name], 'review'), false, `${name} should not carry review coordinates`)
  }
  assert.equal(byName['delivered-and-removed.md'].exists, false)
  assert.equal(byName['delivered-and-removed.md'].description, '已删除的交付物')
  assert.deepEqual(byName['chart.txt'].ops, ['create'])
  assert.deepEqual(byName['before.txt'].ops, ['move'])
  assert.equal(byName['before.txt'].exists, false)
  assert.deepEqual(byName['after.txt'].ops, ['move'])
  assert.equal(byName['obsolete.txt'].exists, false)
  assert.deepEqual(byName['obsolete.txt'].ops, ['delete'])
  assert.deepEqual(byName['from-shell.txt'].ops, ['change'])
  assert.equal(byName['from-shell.txt'].added, 2)
  assert.equal(byName['binary.png'].binary, true)
  assert.equal(byName['ephemeral.tmp'], undefined)
  assert.equal(byName['ghost.md'], undefined)
})

test('without a live workspace summary, existing files remain as log-derived fallback', async () => {
  const kept = p('kept.md')
  const gone = p('gone.md')
  const events = [
    { type: 'turn/start', time: 1, data: { turn: 1 } },
    call(1, 'c1', 'write', { file_path: kept }, 2),
    result(1, 'c1', { operation: 'create', path: kept }, false, 3),
    call(1, 'c2', 'write', { file_path: gone }, 4),
    result(1, 'c2', { operation: 'create', path: gone }, false, 5),
    { type: 'workspace/changes', seq: 10, time: 6, data: { turn: 1 } },
    { type: 'turn/end', time: 7, data: { turn: 1, reason: { kind: 'completed' } } },
  ]
  const payload = await buildTurnOutputs(events, {
    sessionId: 's',
    cwd: ROOT,
    getSummary: () => undefined,
    statPath: async file => ({ exists: file === kept }),
  })
  assert.equal(payload.totalFiles, 1)
  assert.equal(payload.turns[0].files[0].name, 'kept.md')
  assert.equal(payload.turns[0].added, null)
  assert.equal(payload.turns[0].deleted, null)
  assert.equal(Object.hasOwn(payload.turns[0].files[0], 'review'), false)
})

test('text summary entries carry review coordinates; oversized and binary entries keep the plain preview', async () => {
  const events = [
    { type: 'turn/start', time: 1, data: { turn: 2 } },
    { type: 'workspace/changes', seq: 55, time: 2, data: { turn: 2 } },
    { type: 'turn/end', time: 3, data: { turn: 2, reason: { kind: 'completed' } } },
  ]
  const summary = {
    turn: 2, cwd: ROOT, added: 4, deleted: 1, total: 4,
    files: [
      { path: 'src/app.js', display: 'src/app.js', added: 3, deleted: 1 },
      { path: 'big.log', display: 'big.log', added: 0, deleted: 0, oversized: true },
      { path: 'logo.png', display: 'logo.png', added: 0, deleted: 0, binary: true },
      { path: 'new.md', display: 'new.md', added: 1, deleted: 0 },
    ],
  }
  const payload = await buildTurnOutputs(events, {
    sessionId: 's',
    cwd: ROOT,
    getSummary: (_sid, seq) => (seq === 55 ? summary : undefined),
    statPath: async () => ({ exists: true }),
  })
  const byName = Object.fromEntries(payload.turns[0].files.map(file => [file.name, file]))
  assert.deepEqual(byName['app.js'].review, { seq: 55, index: 0, turn: 2 })
  assert.equal(Object.hasOwn(byName['big.log'], 'review'), false)
  assert.equal(byName['big.log'].oversized, true)
  assert.equal(Object.hasOwn(byName['logo.png'], 'review'), false)
  assert.equal(byName['logo.png'].binary, true)
  // A file created in the turn is a text comparison of its own; its index is 3 in DSH's summary.
  assert.deepEqual(byName['new.md'].review, { seq: 55, index: 3, turn: 2 })
})

test('empty sessions produce an empty turn list', async () => {
  const payload = await buildTurnOutputs([{ type: 'turn/start', data: { turn: 1 } }], {
    sessionId: 's', cwd: ROOT, statPath: async () => ({ exists: false }),
  })
  assert.deepEqual(payload.turns, [])
  assert.equal(payload.totalTurns, 0)
  assert.equal(payload.totalFiles, 0)
})
