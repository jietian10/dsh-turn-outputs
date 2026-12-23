import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')

test('file rows expose a custom right-click copy menu', () => {
  assert.ok(source.includes('onContextMenu: (event) => {'), 'row should handle contextmenu')
  assert.ok(source.includes("event.key === 'ContextMenu'"), 'keyboard context menu key should work')
  assert.ok(source.includes("event.shiftKey && event.key === 'F10'"), 'Shift+F10 should open the menu')
  assert.ok(source.includes("className: 'dto-menu'"), 'menu element should exist')
  assert.ok(source.includes('role: \'menuitem\''), 'menu items should use menuitem role')
})

test('copy menu offers path, relative path and file name with zh/en labels', () => {
  for (const label of ['复制文件路径', '复制相对路径', '复制文件名', '已复制文件路径', '复制失败，请检查剪贴板权限']) {
    assert.ok(source.includes(label), `missing zh label: ${label}`)
  }
  for (const label of ['Copy file path', 'Copy relative path', 'Copy file name', 'File path copied', 'Copy failed. Check clipboard permission.']) {
    assert.ok(source.includes(label), `missing en label: ${label}`)
  }
  assert.ok(source.includes('function copyItemsFor('), 'copy item builder should exist')
  assert.ok(source.includes("key: 'path'") && source.includes("key: 'relative'") && source.includes("key: 'name'"))
})

test('clipboard copy uses the async Clipboard API with a legacy fallback', () => {
  assert.ok(source.includes('navigator.clipboard.writeText'), 'Clipboard API should be used')
  assert.ok(source.includes("document.execCommand('copy')"), 'execCommand fallback should be present')
  assert.ok(source.includes("setToast(item.done)"), 'success feedback should be shown')
  assert.ok(source.includes("setNotice(dict(t, 'panel.copyError'))"), 'failure feedback should be shown')
})
