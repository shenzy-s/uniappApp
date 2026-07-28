import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const read = (path) => readFileSync(resolve(root, path), 'utf8')

test('system menu API normalizes web menu-management list payloads for mobile', () => {
  const api = read('api/system/menu.js')
  assert.match(api, /http\.get\('\/system\/menu\/list'/)
  assert.match(api, /function responseRows\(response = \{\}\)/)
  assert.match(api, /Array\.isArray\(response\?\.rows\)/)
  assert.match(api, /Array\.isArray\(response\?\.data\?\.rows\)/)
  assert.match(api, /return \{ \.\.\.response, rows, data: rows \}/)
})

test('system menu page loads the full menu tree before local filtering', () => {
  const page = read('pages/system/menu/index.vue')
  assert.match(page, /const menuTree = computed\(\(\) => buildTree\(rows\.value\)\)/)
  assert.match(page, /function collectMenuRows\(list = \[\], fallbackParentId = 0\)/)
  assert.match(page, /rows\.value = normalizeMenuRows\(sourceRows\)/)
  assert.match(page, /const response = await menuApi\.list\(\)/)
  assert.doesNotMatch(page, /const response = await menuApi\.list\(buildQuery\(\)\)/)
})

test('system menu mobile cards expose the web menu-management columns', () => {
  const page = read('pages/system/menu/index.vue')
  assert.match(page, />菜单管理</)
  assert.match(page, />图标</)
  assert.match(page, />排序</)
  assert.match(page, />权限字符</)
  assert.match(page, />组件路径</)
  assert.match(page, />状态</)
  assert.match(page, />创建时间</)
  assert.match(page, /function frameText\(value\)/)
  assert.match(page, /function cacheText\(value\)/)
})
