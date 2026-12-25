import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const client = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')

test('changed text files open the built-in changes-review comparison tab at the clicked file', () => {
  assert.ok(client.includes('dsh-resource://changes-review/session/'), 'client should address the built-in review tab')
  assert.ok(
    client.includes('sidebarRight.openResource(changesReviewAddress(sessionId, review), { params: { index: review.index } })'),
    'the review tab should open on the summary index recorded for the clicked file',
  )
  const pick = client.indexOf('const handlePick = useCallback(')
  const reviewBranch = client.indexOf('changesReviewAddress(sessionId, review)', pick)
  const previewBranch = client.indexOf('fileAddressFor(sessionId, payloadRef.current?.cwd', pick)
  assert.ok(pick !== -1 && reviewBranch !== -1 && previewBranch !== -1)
  assert.ok(reviewBranch < previewBranch, 'files with review coordinates should not open the plain preview first')
  assert.ok(client.includes('A DSH build without the built-in changes-review tab keeps the plain preview.'), 'missing review tab support should fall back to preview')
})

test('review coordinates are validated before a row becomes clickable', () => {
  for (const guard of [
    'if (!Number.isSafeInteger(seq) || seq < 0) return null',
    'if (!Number.isSafeInteger(index) || index < 0) return null',
    'if (!Number.isSafeInteger(turn) || turn < 1) return null',
  ]) {
    assert.ok(client.includes(guard), `missing review coordinate guard: ${guard}`)
  }
  assert.ok(client.includes('function reviewOf(file)'), 'rows should resolve review coordinates through reviewOf')
  assert.ok(client.includes('const canOpen = review !== null || canPreview'), 'a file with a diff should stay clickable even when it is gone from disk')
})

test('rows explain that changed files open a comparison, while other files keep preview labels', () => {
  for (const label of ['在右栏查看 {name} 的修改对比', '改动文件点击查看差异对比', '打开失败，请重试']) {
    assert.ok(client.includes(label), `missing zh label: ${label}`)
  }
  for (const label of ['Review changes of {name} in the sidebar', 'Click a changed file to view its diff', 'Could not open the view. Please try again.']) {
    assert.ok(client.includes(label), `missing en label: ${label}`)
  }
  assert.ok(client.includes("panel.openFile': '在右栏预览 {name}'"), 'plain preview label should remain for files without a comparison')
})
