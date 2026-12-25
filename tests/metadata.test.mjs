import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const readJson = file => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'))
const pkg = readJson('../package.json')
const zh = readJson('../locale/zh.json')
const en = readJson('../locale/en.json')
const readme = fs.readFileSync(new URL('../README.md', import.meta.url), 'utf8')

test('plugin introductions cover the native comparison view and all right-click actions', () => {
  for (const [name, text] of [['package.json', pkg.description], ['locale/zh.json', zh.meta.description]]) {
    for (const term of ['产出物', '左右对比', '复制文件', '查看原文件', '打开文件位置']) {
      assert.ok(text.includes(term), `${name} should mention ${term}`)
    }
  }
  for (const [name, text] of [['package.json', pkg.description], ['locale/en.json', en.meta.description]]) {
    for (const term of ['Outputs', 'comparison view', 'Copy file', 'View original file', 'Open file location']) {
      assert.ok(text.includes(term), `${name} should mention ${term}`)
    }
  }
  for (const term of ['changes-review', '左右对比', '复制文件', '查看原文件', '打开文件位置', '0.3.0-rc.5']) {
    assert.ok(readme.includes(term), `README should mention ${term}`)
  }
})
