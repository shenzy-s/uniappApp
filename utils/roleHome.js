import { STORAGE_KEY_USER_INFO } from '../constants/app'
import { resolveUserPermissionKeys, resolveUserRoleKeys as resolveCommonUserRoleKeys } from './userRole'

export const DEFAULT_HOME_PAGE = '/pages/index/index'
export const PRESS_COLLECTION_HOME_PAGE = DEFAULT_HOME_PAGE
export const STAMPING_ROLE_KEY = 'stamping_user'
export const STAMPING_ROLE_NAME = '冲压数据采集员'

function toArray(value) {
  return Array.isArray(value) ? value : []
}

export function resolveUserRoleKeys(userInfo = {}) {
  return resolveCommonUserRoleKeys(userInfo)
}

export function isPressCollectionUser(userInfo = {}) {
  const roleKeys = resolveUserRoleKeys(userInfo)
  const permissions = resolveUserPermissionKeys(userInfo)
  if (roleKeys.includes('admin') || permissions.includes('*:*:*')) {
    return false
  }
  return roleKeys.includes(STAMPING_ROLE_KEY) || roleKeys.includes(STAMPING_ROLE_NAME)
}

export function resolveHomePageUrl(userInfo = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}) {
  return isPressCollectionUser(userInfo) ? PRESS_COLLECTION_HOME_PAGE : DEFAULT_HOME_PAGE
}

export function resolvePostLoginUrl(userInfo = {}, preferredUrl = '') {
  return preferredUrl || resolveHomePageUrl(userInfo)
}
