import { STORAGE_KEY_USER_INFO } from '../constants/app'
import { normalizeUserRoleKey, resolveUserRoleKeys } from './userRole'

const FALLBACK_PAGE = '/pages/index/index'
export const AI_LANDING_STACK_TARGET_KEY = 'ai_landing_stack_target'

const ROLE_PAGE_MAP = Object.freeze({
  mold_manager: '/pages/design/moldManagerAiConversation/index',
  design_manager: '/pages/design/managerAiConversation/index',
  purchase_manager: '/pages/purchase/managerAiConversation/index',
  general_manager: '/pages/generalManager/aiConversation/index',
  finance_user: '/pages/finance/aiConversation/index',
  quality_user: '/pages/quality/aiConversation/index',
  warehouse_user: '/pages/warehouse/aiConversation/index',
  production_planner: '/pages/production/aiConversation/index',
  design_user: '/pages/design/aiConversation/index',
  purchase_user: '/pages/purchase/aiConversation/index',
  outsource_manager: '/pages/purchase/aiConversation/index',
  supplier: '/pages/supplier/residentAiConversation/index',
  processor: '/pages/processor/aiConversation/index',
})

const PERMISSION_ROLE_MAP = Object.freeze({
  'ai:procurementConversation:moldManager': 'mold_manager',
  'ai:procurementConversation:designManager': 'design_manager',
  'ai:procurementConversation:purchaseManager': 'purchase_manager',
  'ai:procurementConversation:generalManager': 'general_manager',
  'ai:procurementConversation:financeUser': 'finance_user',
  'ai:procurementConversation:qualityUser': 'quality_user',
  'ai:procurementConversation:warehouseUser': 'warehouse_user',
  'ai:procurementConversation:productionPlanner': 'production_planner',
  'ai:procurementConversation:designUser': 'design_user',
  'ai:procurementConversation:purchaseUser': 'purchase_user',
  'ai:agent:purchaseUser': 'purchase_user',
  'ai:procurementConversation:outsourceManager': 'outsource_manager',
  'ai:procurementConversation:supplier': 'supplier',
  'ai:procurementConversation:processor': 'processor',
})

const ROLE_PRIORITY = Object.freeze([
  'mold_manager',
  'design_manager',
  'purchase_manager',
  'general_manager',
  'finance_user',
  'quality_user',
  'warehouse_user',
  'production_planner',
  'design_user',
  'purchase_user',
  'outsource_manager',
  'supplier',
  'processor',
])

const AI_LANDING_PAGE_SET = new Set(Object.values(ROLE_PAGE_MAP))

function toArray(value) {
  return Array.isArray(value) ? value : value ? [value] : []
}

function profileOf(userInfo = {}) {
  if (userInfo?.user && !userInfo?.roles && !userInfo?.permissions) {
    return userInfo.user
  }
  return userInfo || {}
}

function roleCandidatesOf(userInfo = {}) {
  return resolveUserRoleKeys(userInfo)
}

function permissionCandidatesOf(userInfo = {}) {
  const profile = profileOf(userInfo)
  const permissions = toArray(userInfo.permissions || profile.permissions).map((item) => String(item || '').trim())
  return permissions
    .map((permission) => PERMISSION_ROLE_MAP[permission])
    .filter(Boolean)
}

function pickPreferredRole(roles = []) {
  const unique = new Set(roles.map(normalizeUserRoleKey).filter(Boolean))
  return ROLE_PRIORITY.find((role) => unique.has(role)) || ''
}

function normalizeLandingPath(value = '') {
  const text = String(value || '').trim()
  if (!text) return ''
  const queryIndex = text.indexOf('?')
  const rawPath = queryIndex >= 0 ? text.slice(0, queryIndex) : text
  const rawQuery = queryIndex >= 0 ? text.slice(queryIndex) : ''
  const path = rawPath.replace(/^\/+/, '')
  return path ? `/${path}${rawQuery}` : ''
}

export function isAiLandingPage(path = '') {
  const normalized = normalizeLandingPath(path)
  const [pagePath] = normalized.split('?')
  return AI_LANDING_PAGE_SET.has(pagePath)
}

export function resolveDefaultAiConversationPage(userInfo = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}) {
  // An AI permission grants capability, not a second role identity. Prefer the
  // user's assigned role so a buyer with inherited manager permissions still
  // lands in the buyer workbench.
  const role = pickPreferredRole(roleCandidatesOf(userInfo))
    || pickPreferredRole(permissionCandidatesOf(userInfo))
  const page = ROLE_PAGE_MAP[role] || FALLBACK_PAGE
  syncAiLandingRoleState(page)
  return page
}

export function syncAiLandingRoleState(path = '') {
  const target = String(path || '')
  if (target.includes('/pages/design/moldManagerAiConversation/index')) {
    uni.setStorageSync('manager_ai_role_resident', 'mold_manager')
    return
  }
  if (target.includes('/pages/design/managerAiConversation/index')) {
    uni.setStorageSync('manager_ai_role_resident', 'design_manager')
  }
}

export function resolveLoginLandingPage(userInfo = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}, priorityUrl = '') {
  return priorityUrl || resolveDefaultAiConversationPage(userInfo)
}

export function resolveStackedLoginLandingPage(targetUrl = '') {
  const target = normalizeLandingPath(targetUrl) || FALLBACK_PAGE
  if (isAiLandingPage(target)) {
    uni.setStorageSync(AI_LANDING_STACK_TARGET_KEY, target)
    return FALLBACK_PAGE
  }
  uni.removeStorageSync(AI_LANDING_STACK_TARGET_KEY)
  return target
}
