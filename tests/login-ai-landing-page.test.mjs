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
    "import { normalizeUserRoleKey, resolveUserPermissionKeys, resolveUserRoleKeys } from './userRole'",
    "const normalizeUserRoleKey = (role) => String(role || '').trim().toLowerCase(); const resolveUserRoleKeys = (userInfo = {}) => Array.isArray(userInfo.roles) ? userInfo.roles : []; const resolveUserPermissionKeys = (userInfo = {}) => Array.isArray(userInfo.permissions) ? userInfo.permissions : []"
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
  assert.match(loginPage, /checkLoginStatus\(\{ allowCached: false \}\)/)
  assert.match(loginPage, /userStore\.userInfo\.value = null[\s\S]*?removeStorageSync\(STORAGE_KEY_USER_INFO\)/)
  assert.match(loginPage, /const refreshedProfile = await userStore\.getProfile\(\)/)

  assert.match(landingPage, /purchase_manager:\s*'\/pages\/purchase\/managerAiConversation\/index'/)
  assert.match(landingPage, /design_manager:\s*'\/pages\/design\/managerAiConversation\/index'/)
  assert.match(landingPage, /mold_manager:\s*'\/pages\/design\/moldManagerAiConversation\/index'/)
  assert.match(landingPage, /material_user:\s*'\/pages\/material\/aiConversation\/index'/)
  assert.match(landingPage, /production_leader:\s*'\/pages\/production\/teamLeaderAiConversation\/index'/)
  assert.match(landingPage, /AI_LANDING_STACK_TARGET_KEY/)
  assert.match(landingPage, /isAiLandingPage/)
  assert.match(landingPage, /resolveStackedLoginLandingPage/)
  assert.match(landingPage, /uni\.setStorageSync\(AI_LANDING_STACK_TARGET_KEY,\s*target\)/)
  assert.match(landingPage, /resolveDefaultAiConversationPage/)
  assert.match(landingPage, /resolveLoginLandingPage/)
  assert.match(landingPage, /ai:procurementConversation:purchaseUser.*purchase_user/)
  assert.match(landingPage, /ai:procurementConversation:materialUser.*material_user/)
  assert.match(landingPage, /ai:procurementConversation:productionLeader.*production_leader/)
  assert.doesNotMatch(landingPage, /ai:agent:/)
  assert.match(landingPage, /import \{ normalizeUserRoleKey, resolveUserPermissionKeys, resolveUserRoleKeys \} from '\.\/userRole'/)
  assert.match(landingPage, /function permissionCandidatesOf\(userInfo = \{\}\) \{\s*return resolveUserPermissionKeys\(userInfo\)/)
  assert.match(landingPage, /const page = ROLE_PAGE_MAP\[role\] \|\| FALLBACK_PAGE[\s\S]*?syncAiLandingRoleState\(page\)[\s\S]*?return page/)
  assert.match(landingPage, /pickPreferredRole\(roleCandidatesOf\(userInfo\)\)[\s\S]*?\|\| pickPreferredRole\(permissionCandidatesOf\(userInfo\)\)/)
  assert.doesNotMatch(landingPage, /pickPreferredRole\(\[\s*\.\.\.roleCandidatesOf\(userInfo\),[\s\S]*?\.\.\.permissionCandidatesOf\(userInfo\)/)

  assert.match(indexPage, /AI_LANDING_STACK_TARGET_KEY/)
  assert.match(indexPage, /isAiLandingPage/)
  assert.match(indexPage, /function consumePendingAiLandingTarget\(\)/)
  assert.match(indexPage, /uni\.navigateTo\(\{\s*url:\s*target/)
  assert.match(indexPage, /import \{ resolveUserPermissionKeys, resolveUserRoleKeys \} from '\.\.\/\.\.\/utils\/userRole'/)
  assert.match(indexPage, /const permissionKeys = computed\(\(\) => resolveUserPermissionKeys\(userInfo\.value\)\)/)
  assert.match(
    indexPage,
    /name: '物料人员AI对话'[\s\S]*?permissions: \['ai:procurementConversation:materialUser'\][\s\S]*?accessRoles: \['material_user'\][\s\S]*?exactRoles: \['material_user'\]/
  )
  assert.doesNotMatch(landingPage, /ai:procurementConversation:moldManager/)
  assert.doesNotMatch(landingPage, /ai:procurementConversation:outsourceManager/)
})

test('login landing page keeps scan priority before ai fallback', () => {
  const loginPage = read('pages/login/login.vue')
  assert.match(loginPage, /consumePendingScanWorkOrderUrl\(\)/)
  assert.match(loginPage, /reLaunchToLandingPage\(consumePendingScanWorkOrderUrl\(\)\)/)
})

test('采购员真实角色优先于采购主管权限', () => {
  const page = aiLandingModule.resolveDefaultAiConversationPage({
    roles: ['purchase_user'],
    permissions: ['ai:procurementConversation:purchaseManager', 'ai:procurementConversation:purchaseUser'],
  })

  assert.equal(page, '/pages/purchase/aiConversation/index')
})

test('物料人员和班组长可由规范化会话权限进入对应 AI 页面', () => {
  assert.equal(
    aiLandingModule.resolveDefaultAiConversationPage({
      permissions: ['ai:procurementConversation:materialUser'],
    }),
    '/pages/material/aiConversation/index'
  )
  assert.equal(
    aiLandingModule.resolveDefaultAiConversationPage({
      permissions: ['ai:procurementConversation:productionLeader'],
    }),
    '/pages/production/teamLeaderAiConversation/index'
  )
})

test('班组长 AI 页面同时校验规范化菜单权限和角色', () => {
  const teamLeaderPage = read('pages/production/teamLeaderAiConversation/index.vue')
  assert.match(
    teamLeaderPage,
    /authGuard\(\s*\['ai:procurementConversation:productionLeader'\],\s*\['production_leader'\]\s*\)/
  )
})

test('material AI page waits for the role guard before starting page requests', () => {
  const materialPage = read('pages/material/aiConversation/index.vue')

  assert.match(materialPage, /const pageAuthorized = ref\(false\)/)
  assert.match(
    materialPage,
    /const ok = await authGuard\(\['ai:procurementConversation:materialUser'\], \['material_user'\]\)[\s\S]*?if \(!ok\) return[\s\S]*?pageAuthorized\.value = true/
  )
  assert.match(materialPage, /onShow\(\(\) => \{\s*if \(!pageAuthorized\.value\) return/)
})
