import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('微信小程序设计工作台进入前预加载设计分包', () => {
  const pagesJson = JSON.parse(read('pages.json'))
  const utility = read('utils/subpackageNavigation.js')
  const designPackage = (pagesJson.subPackages || pagesJson.subpackages || [])
    .find((item) => item.root === 'pages/design')

  assert.ok(designPackage, '设计分包未注册')
  assert.match(utility, /prefix:\s*'\/pages\/design\//)
  assert.match(utility, /name:\s*'pages\/design'/)
  assert.match(utility, /wx\.preloadSubpackage\(\{[\s\S]*?name: route\.name/)
})

test('分包导航保留查询参数并避免同一目标重复入栈', () => {
  const utility = read('utils/subpackageNavigation.js')

  assert.match(utility, /function routePath\(path\)[\s\S]*?split\('\?'\)\[0\]/)
  assert.match(utility, /const target = normalizedPath\(path\)/)
  assert.match(utility, /const pendingNavigations = new Set\(\)/)
  assert.match(utility, /if \(pendingNavigations\.has\(target\)\) return/)
  assert.match(utility, /pendingNavigations\.add\(target\)/)
  assert.match(utility, /pendingNavigations\.delete\(target\)/)
})
