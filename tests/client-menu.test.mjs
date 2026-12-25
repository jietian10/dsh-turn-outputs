import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const client = fs.readFileSync(new URL('../client.js', import.meta.url), 'utf8')

test('right-click menu lists copy, view original, then open file location', () => {
  for (const label of ['复制文件', '查看原文件', '打开文件位置', '右键更多操作']) {
    assert.ok(client.includes(label), `missing zh label: ${label}`)
  }
  for (const label of ['Copy file', 'View original file', 'Open file location', 'Right-click for more actions']) {
    assert.ok(client.includes(label), `missing en label: ${label}`)
  }
  const menu = client.indexOf('const menuView = menu ? h(')
  const copyItem = client.indexOf('panel.copyFile', menu)
  const viewItem = client.indexOf('panel.viewOriginal', menu)
  const revealItem = client.indexOf('panel.revealFile', menu)
  assert.ok(menu !== -1 && copyItem !== -1 && viewItem !== -1 && revealItem !== -1)
  assert.ok(copyItem < viewItem && viewItem < revealItem, 'menu order should be copy, view original, open file location')
  assert.equal((client.match(/className: 'dto-menu-item'/g) || []).length, 3, 'the context menu should render three actions')
})

test('view original opens the plain sidebar file preview and closes the pane and menu', () => {
  const handler = client.indexOf('const handleViewOriginal = useCallback(')
  assert.ok(handler !== -1, 'missing view-original handler')
  const next = client.indexOf('const handleRevealFile = useCallback(', handler)
  assert.ok(next > handler)
  const body = client.slice(handler, next)
  assert.ok(body.includes('setMenu(null)'), 'opening the original file should close the menu')
  assert.ok(body.includes("sidebarRight.openResource(address)"), 'original file should open through the sidebar file preview, not the review tab')
  assert.ok(body.includes("const address = fileAddressFor(sessionId, payloadRef.current?.cwd || '', file.path)"), 'original file should use the session file address')
  assert.ok(body.includes('setOpen(false)'), 'opening the original file should close the outputs pane')
  assert.ok(body.includes("dict(t, 'panel.previewError')"), 'preview failures should show a notice')
  assert.ok(!body.includes('changes-review'), 'view original must not open the diff tab')
})

test('open file location posts to the host reveal route and reports failures', () => {
  assert.ok(client.includes("const REVEAL_ROUTE = 'api/turn-outputs.reveal'"), 'client should call the host reveal route')
  assert.ok(client.includes('void requestFileReveal(sessionId, file.path)'), 'reveal action should send the file path to the host')
  const handler = client.indexOf('const handleRevealFile = useCallback(')
  assert.ok(handler !== -1, 'missing reveal handler')
  const next = client.indexOf('const openFileMenu = useCallback(', handler)
  const body = client.slice(handler, next)
  assert.ok(body.includes('setMenu(null)'), 'opening the file location should close the menu')
  assert.ok(body.includes("code === 'file-not-found'") && body.includes("dict(t, 'panel.revealMissing')"), 'missing files should be reported')
  assert.ok(body.includes("code === 'desktop-unavailable'") && body.includes("dict(t, 'panel.revealUnsupported')"), 'hosts without desktop opening should be reported')
  assert.ok(body.includes("dict(t, 'panel.revealError')"), 'reveal failures should show a notice')
  assert.ok(!body.includes('sidebarRight.openResource'), 'opening the file location must not open a DSH sidebar resource')
})

test('menu items can be reached with arrow keys and missing files still explain they cannot be copied', () => {
  assert.ok(client.includes("event.key !== 'ArrowDown' && event.key !== 'ArrowUp'"), 'menu should handle arrow keys')
  assert.ok(client.includes("menuRef.current.querySelectorAll('.dto-menu-item')"), 'arrow keys should move across menu actions')
  assert.ok(client.includes("if (file.exists !== true) {"), 'missing files should not open the action menu')
  assert.ok(client.includes("showToast(dict(t, 'panel.fileMissing'))"), 'missing files should keep the not-found toast instead of offering stale actions')
})
