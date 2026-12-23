import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const client = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')
const host = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8')

test('file rows expose a custom right-click menu', () => {
  assert.ok(client.includes('onContextMenu: (event) => {'), 'row should handle contextmenu')
  assert.ok(client.includes("event.key === 'ContextMenu'"), 'keyboard context menu key should work')
  assert.ok(client.includes("event.shiftKey && event.key === 'F10'"), 'Shift+F10 should open the menu')
  assert.ok(client.includes("className: 'dto-menu'"), 'menu element should exist')
  assert.ok(client.includes("role: 'menuitem'"), 'menu item should use the menuitem role')
})

test('right-click copies the real file, not its path text', () => {
  for (const label of ['复制文件', '已复制文件', '文件不存在，无法复制', '当前系统不支持复制文件']) {
    assert.ok(client.includes(label), `missing zh label: ${label}`)
  }
  for (const label of ['Copy file', 'File copied', 'File not found; cannot copy', 'Copying files is not supported on this platform']) {
    assert.ok(client.includes(label), `missing en label: ${label}`)
  }
  assert.ok(!client.includes('复制文件路径') && !client.includes('复制相对路径') && !client.includes('复制文件名'), 'path/name copy options should be gone')
  assert.ok(!client.includes('navigator.clipboard.writeText'), 'renderer should not copy path text')
  assert.ok(client.includes("const COPY_ROUTE = 'api/turn-outputs.copy'"), 'client should call the host copy route')
  assert.ok(client.includes('requestFileCopy(sessionId, file.path)'), 'client should send the real file path to the host for a file clipboard copy')
  assert.ok(client.includes("if (file.exists !== true)"), 'missing files should be checked before opening the copy menu')
})

test('host writes a Windows FileDrop to the clipboard via STA PowerShell', () => {
  assert.ok(host.includes("const COPY_ROUTE = '/api/turn-outputs.copy'"), 'host copy route should exist')
  assert.ok(host.includes("methods: ['POST']"), 'copy route should be POST only')
  assert.ok(host.includes('SetFileDropList'), 'clipboard should contain a real file drop list')
  assert.ok(host.includes("'Preferred DropEffect'"), 'clipboard should carry a drop effect')
  assert.ok(host.includes("'-STA'"), 'Windows Forms clipboard access should run in an STA process')
  assert.ok(host.includes("if (target.exists !== true) return errorResponse(404, 'file-not-found'"), 'missing output files should return a simple not-found error')
  assert.ok(host.includes('samePath(file.path, requestedPath)'), 'host should only copy files listed as outputs of the requested session')
})
