import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')

function read(path) {
  return readFileSync(resolve(root, path), 'utf8')
}

globalThis.uni = {
  getStorageSync: () => ({}),
  setStorageSync: () => undefined,
  removeStorageSync: () => undefined,
}

const aiLandingModuleSource = read('utils/aiLandingPage.js')
  .replace("import { STORAGE_KEY_USER_INFO } from '../constants/app'", "const STORAGE_KEY_USER_INFO = 'user_info'")
  .replace(
    "import { normalizeUserRoleKey, resolveUserRoleKeys } from './userRole'",
    "const normalizeUserRoleKey = (role) => String(role || '').trim().toLowerCase(); const resolveUserRoleKeys = (userInfo = {}) => Array.isArray(userInfo.roles) ? userInfo.roles : []"
  )
const aiLandingModule = await import(`data:text/javascript;base64,${Buffer.from(aiLandingModuleSource).toString('base64')}`)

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
  assert.match(landingPage, /pickPreferredRole\(roleCandidatesOf\(userInfo\)\)[\s\S]*?\|\| pickPreferredRole\(permissionCandidatesOf\(userInfo\)\)/)
  assert.doesNotMatch(landingPage, /pickPreferredRole\(\[\s*\.\.\.roleCandidatesOf\(userInfo\),[\s\S]*?\.\.\.permissionCandidatesOf\(userInfo\)/)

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

test('采购主管角色优先于采购员角色与权限', () => {
  const page = aiLandingModule.resolveDefaultAiConversationPage({
    roles: ['purchase_user', 'purchase_manager'],
    permissions: ['ai:procurementConversation:purchaseUser'],
  })

  assert.equal(page, '/pages/purchase/managerAiConversation/index')
})
