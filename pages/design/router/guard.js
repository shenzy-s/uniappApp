import { useUserStore } from '../store/user'
import { STORAGE_KEY_USER_INFO } from '../constants/app'

function toArray(value) {
  return Array.isArray(value) ? value : []
}

function getUserInfo() {
  return uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
}

function normalizeRoleKey(role) {
  if (role == null) return ''
  const value = typeof role === 'string'
    ? role
    : role.roleKey || role.role_key || role.key || role.name || ''
  return String(value).trim().toLowerCase().replace(/-/g, '_')
}

export function hasAnyPermission(requiredPermissions = []) {
  const required = toArray(requiredPermissions).filter(Boolean)
  if (!required.length) {
    return true
  }

  const userInfo = getUserInfo()
  const permissions = toArray(userInfo.permissions)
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

  const userInfo = getUserInfo()
  const roles = toArray(userInfo.roles).map(normalizeRoleKey).filter(Boolean)
  if (roles.includes('admin')) {
    return true
  }
  return required.some((role) => roles.includes(role))
}

export async function authGuard(requiredPermissions = [], requiredRoles = []) {
  const userStore = useUserStore()
  const isLoggedIn = await userStore.checkLoginStatus()
  if (!isLoggedIn) {
    uni.reLaunch({ url: '/pages/login/login' })
    return false
  }
  if (!hasAnyPermission(requiredPermissions) || !hasAnyRole(requiredRoles)) {
    uni.showToast({ title: '无权访问该页面', icon: 'none' })
    uni.reLaunch({ url: '/pages/index/index' })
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
