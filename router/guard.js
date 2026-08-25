import { useUserStore } from '../store/user'
import { STORAGE_KEY_USER_INFO } from '../constants/app'
import { normalizeReconcileRoleKey } from '../utils/reconcileRole'
import { resolveHomePageUrl } from '../utils/roleHome'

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
  if (!target || currentPagePath() === target || reLaunchTarget === target) {
    return
  }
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

  const roles = getCurrentRoleKeys()
  if (roles.includes('admin')) {
    return true
  }
  return required.some((role) => roles.includes(role))
}

export function getCurrentRoleKeys() {
  const userInfo = getUserInfo()
  return toArray(userInfo.roles).map(normalizeReconcileRoleKey).filter(Boolean)
}

export async function authGuard(requiredPermissions = [], requiredRoles = []) {
  const userStore = useUserStore()
  const isLoggedIn = await userStore.checkLoginStatus()
  if (!isLoggedIn) {
    reLaunchOnce('/pages/login/login')
    return false
  }
  if (!hasAnyPermission(requiredPermissions) || !hasAnyRole(requiredRoles)) {
    uni.showToast({ title: '无权访问该页面', icon: 'none' })
    reLaunchOnce(resolveHomePageUrl(getUserInfo()))
    return false
  }
  return true
}

export async function guestGuard() {
  const userStore = useUserStore()
  if (userStore.isLoggedIn.value) {
    uni.redirectTo({ url: resolveHomePageUrl(userStore.userInfo.value || getUserInfo()) })
    return false
  }
  return true
}

export function switchTab(url) {
  const targetUrl = url === '/pages/index/index' ? resolveHomePageUrl(getUserInfo()) : url
  if (targetUrl === '/pages/index/index' || targetUrl === '/pages/profile/index') {
    uni.switchTab({ url: targetUrl })
    return
  }
  uni.reLaunch({ url: targetUrl })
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
