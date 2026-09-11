import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('WeChat preloads the oversized purchase subpackage before navigation', () => {
  const pagesJson = read('pages.json')
  const utility = read('utils/subpackageNavigation.js')

  assert.match(pagesJson, /"preloadRule"\s*:\s*\{[\s\S]*?"pages\/index\/index"[\s\S]*?"packages"\s*:\s*\[[\s\S]*?"pages\/purchase"/)
  assert.match(utility, /prefix:\s*'\/pages\/purchase\//)
  assert.match(utility, /name:\s*'pages\/purchase'/)
  assert.match(utility, /wx\.preloadSubpackage\(\{[\s\S]*?name:\s*route\.name/)
  assert.match(utility, /uni\.showLoading\(\{\s*title:\s*'加载工作台\.\.\.'/)
  assert.match(utility, /uni\.navigateTo\(\{\s*\.\.\.navigateOptions,\s*url:\s*target/)
  assert.match(utility, /\/timeout\/i/)
})

test('home and dashboard entries wait for purchase subpackage preloading', () => {
  const home = read('pages/index/index.vue')
  const dashboard = read('components/dashboard-workbench/dashboard-workbench.vue')

  assert.match(home, /from '\.\.\/\.\.\/utils\/subpackageNavigation'/)
  assert.match(home, /preloadSubpackageForPath\('\/pages\/purchase\/managerAiConversation\/index'\)/)
  assert.match(home, /function navigateTo\(path\)[\s\S]*?navigateToWithSubpackagePreload\(target\)/)
  assert.match(home, /navigateToWithSubpackagePreload\(target,\s*\{\s*complete:/)

  assert.match(dashboard, /from '\.\.\/\.\.\/utils\/subpackageNavigation'/)
  assert.match(dashboard, /preloadSubpackageForPath\('\/pages\/purchase\/managerAiConversation\/index'\)/)
  assert.match(dashboard, /function navigate\(path\)[\s\S]*?navigateToWithSubpackagePreload\(path,\s*\{/)
})
