import { useUserStore } from '../store/user'
import { STORAGE_KEY_USER_INFO } from '../constants/app'
import { resolveUserPermissionKeys, resolveUserRoleKeys, userHasAnyRole } from '../../../utils/userRole'

function toArray(value) {
  return Array.isArray(value) ? value : []
}

function getUserInfo() {
  return uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
}

let reLaunchTarget = ''

function normalizePagePath(value) {
  return String(value || '').split('?')[0].replace(/^\/+/, '')
}

function currentPagePath() {
  try {
    const pages = getCurrentPages()
    return normalizePagePath(pages[pages.length - 1]?.route)
  } catch {
    return ''
  }
}

function reLaunchOnce(url) {
  const target = normalizePagePath(url)
  if (!target || currentPagePath() === target || reLaunchTarget === target) return
  reLaunchTarget = target
  uni.reLaunch({
    url,
    complete: () => {
      setTimeout(() => {
        if (reLaunchTarget === target) reLaunchTarget = ''
      }, 300)
    },
  })
}

function switchTabOnce(url) {
  const target = normalizePagePath(url)
  if (!target || currentPagePath() === target || reLaunchTarget === target) return
  reLaunchTarget = target
  uni.switchTab({
    url,
    complete: () => {
      setTimeout(() => {
        if (reLaunchTarget === target) reLaunchTarget = ''
      }, 300)
    },
  })
}

function warnAuthDenied(requiredPermissions = [], requiredRoles = []) {
  const userInfo = getUserInfo()
  console.warn('[purchase authGuard] access denied', {
    roles: resolveUserRoleKeys(userInfo),
    permissions: resolveUserPermissionKeys(userInfo),
    requiredRoles: toArray(requiredRoles).filter(Boolean),
    requiredPermissions: toArray(requiredPermissions).filter(Boolean),
  })
}

export function hasAnyPermission(requiredPermissions = []) {
  const required = toArray(requiredPermissions).filter(Boolean)
  if (!required.length) {
    return true
  }

  const userInfo = getUserInfo()
  const permissions = resolveUserPermissionKeys(userInfo)
  if (permissions.includes('*:*:*')) {
    return true
  }
  return required.some((permission) => permissions.includes(permission))
}

export function hasAnyRole(requiredRoles = []) {
  const required = toArray(requiredRoles).filter(Boolean)
  if (!required.length) {
    return true
  }

  return userHasAnyRole(getUserInfo(), required)
}

export async function authGuard(requiredPermissions = [], requiredRoles = []) {
  const userStore = useUserStore()
  const isLoggedIn = await userStore.checkLoginStatus()
  if (!isLoggedIn) {
    reLaunchOnce('/pages/login/login')
    return false
  }
  if (!hasAnyPermission(requiredPermissions) || !hasAnyRole(requiredRoles)) {
    warnAuthDenied(requiredPermissions, requiredRoles)
    uni.showToast({ title: '无权访问该页面', icon: 'none' })
    reLaunchOnce('/pages/index/index')
    return false
  }
  return true
}

// AI landing pages are role-specific. Permissions do not allow a user to enter
// another role's workspace; backend APIs continue to enforce permissions.
export async function procurementAiGuard(requiredPermissions = [], requiredRoles = []) {
  const userStore = useUserStore()
  // AI workbenches are role-specific. Refresh the ERP profile before opening
  // one so a stale local role cannot render another role's workspace.
  const isLoggedIn = await userStore.checkLoginStatus({ allowCached: false })
  if (!isLoggedIn) {
    reLaunchOnce('/pages/login/login')
    return false
  }
  if (!hasAnyPermission(requiredPermissions) || !hasAnyRole(requiredRoles)) {
    warnAuthDenied(requiredPermissions, requiredRoles)
    uni.showToast({ title: '无权访问该页面', icon: 'none' })
    switchTabOnce('/pages/index/index')
    return false
  }
  return true
}

export async function guestGuard() {
  const userStore = useUserStore()
  if (userStore.isLoggedIn.value) {
    uni.redirectTo({ url: '/pages/index/index' })
    return false
  }
  return true
}

export function switchTab(url) {
  uni.switchTab({ url })
}

export function navigateTo(url, params = {}) {
  const query = Object.keys(params)
    .map((key) => `${key}=${encodeURIComponent(params[key])}`)
    .join('&')
  const fullUrl = query ? `${url}?${query}` : url
  uni.navigateTo({ url: fullUrl })
}

export function navigateBack(delta = 1) {
  uni.navigateBack({ delta })
}
