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

  assert.match(loginPage, /resolveLoginLandingPage/)
  assert.match(loginPage, /syncAiLandingRoleState/)
  assert.match(loginPage, /reLaunchToLandingPage\(consumePendingScanWorkOrderUrl\(\)\)/)
  assert.doesNotMatch(loginPage, /url: consumePendingScanWorkOrderUrl\(\) \|\| "\/pages\/index\/index"/)

  assert.match(landingPage, /purchase_manager:\s*'\/pages\/purchase\/managerAiConversation\/index'/)
  assert.match(landingPage, /design_manager:\s*'\/pages\/design\/managerAiConversation\/index'/)
  assert.match(landingPage, /mold_manager:\s*'\/pages\/design\/moldManagerAiConversation\/index'/)
  assert.match(landingPage, /resolveDefaultAiConversationPage/)
  assert.match(landingPage, /resolveLoginLandingPage/)
})

test('login landing page keeps scan priority before ai fallback', () => {
  const loginPage = read('pages/login/login.vue')
  assert.match(loginPage, /consumePendingScanWorkOrderUrl\(\)/)
  assert.match(loginPage, /reLaunchToLandingPage\(consumePendingScanWorkOrderUrl\(\)\)/)
})
