import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')

function read(path) {
  return readFileSync(resolve(root, path), 'utf8')
}

test('login page routes logged-in users to the role AI landing page', () => {
  const loginPage = read('pages/login/login.vue')
  const landingPage = read('utils/aiLandingPage.js')
  const indexPage = read('pages/index/index.vue')

  assert.match(loginPage, /resolveLoginLandingPage/)
  assert.match(loginPage, /resolveStackedLoginLandingPage/)
  assert.match(loginPage, /syncAiLandingRoleState/)
  assert.match(loginPage, /reLaunchToLandingPage\(consumePendingScanWorkOrderUrl\(\)\)/)
  assert.doesNotMatch(loginPage, /url: consumePendingScanWorkOrderUrl\(\) \|\| "\/pages\/index\/index"/)
  assert.doesNotMatch(loginPage, /uni\.reLaunch\(\{\s*url:\s*targetUrl\s*\}\)/)

  assert.match(landingPage, /purchase_manager:\s*'\/pages\/purchase\/managerAiConversation\/index'/)
  assert.match(landingPage, /design_manager:\s*'\/pages\/design\/managerAiConversation\/index'/)
  assert.match(landingPage, /mold_manager:\s*'\/pages\/design\/moldManagerAiConversation\/index'/)
  assert.match(landingPage, /AI_LANDING_STACK_TARGET_KEY/)
  assert.match(landingPage, /isAiLandingPage/)
  assert.match(landingPage, /resolveStackedLoginLandingPage/)
  assert.match(landingPage, /uni\.setStorageSync\(AI_LANDING_STACK_TARGET_KEY,\s*target\)/)
  assert.match(landingPage, /resolveDefaultAiConversationPage/)
  assert.match(landingPage, /resolveLoginLandingPage/)
  assert.match(landingPage, /import \{ normalizeUserRoleKey, resolveUserRoleKeys \} from '\.\/userRole'/)
  assert.match(landingPage, /const page = ROLE_PAGE_MAP\[role\] \|\| FALLBACK_PAGE[\s\S]*?syncAiLandingRoleState\(page\)[\s\S]*?return page/)

  assert.match(indexPage, /AI_LANDING_STACK_TARGET_KEY/)
  assert.match(indexPage, /isAiLandingPage/)
  assert.match(indexPage, /function consumePendingAiLandingTarget\(\)/)
  assert.match(indexPage, /uni\.navigateTo\(\{\s*url:\s*target/)
})

test('login landing page keeps scan priority before ai fallback', () => {
  const loginPage = read('pages/login/login.vue')
  assert.match(loginPage, /consumePendingScanWorkOrderUrl\(\)/)
  assert.match(loginPage, /reLaunchToLandingPage\(consumePendingScanWorkOrderUrl\(\)\)/)
})
