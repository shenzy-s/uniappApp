import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'

const PURCHASE_USER_ROLE_KEY = 'purchase_user'
const PURCHASE_MANAGER_ROLE_KEY = 'purchase_manager'
const OUTSOURCE_SCOPE = 'outsource'

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function requestErpContext() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
  if (hasText(token)) header['x-procurement-token'] = `Bearer ${token}`

  return new Promise((resolve, reject) => {
    uni.request({
      url: caigouUrl('/api/auth/erp-context'),
      method: 'GET',
      header,
      timeout: TIMEOUT,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        const error = new Error(String(res.data?.detail || res.data?.message || res.data?.msg || `ERP 角色上下文读取失败 (${res.statusCode})`))
        error.statusCode = res.statusCode
        reject(error)
      },
      fail: (error) => reject(new Error(error.errMsg || 'ERP 角色上下文网络请求失败'))
    })
  })
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function text(value) {
  return value === undefined || value === null ? '' : String(value).trim().toLowerCase()
}

function uniqueTexts(values) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map(text)
      .filter(Boolean)
  ))
}

function roleResidentKey(value) {
  const source = record(value)
  return text(source.key || source.roleKey || source.role_key || source.roleResidentKey || source.role_resident_key)
}

function findRoleResident(rows, roleKey) {
  return (Array.isArray(rows) ? rows : []).find((item) => roleResidentKey(item) === roleKey) || null
}

export function normalizeProcurementScopes(value) {
  return uniqueTexts(value)
}

export function isOutsourceOnlyBuyerContext(value = {}) {
  const context = record(value)
  const scopes = normalizeProcurementScopes(context.procurementScopes || context.procurement_scopes)
  return context.roleKey === PURCHASE_USER_ROLE_KEY &&
    Boolean(context.isScopedMaterialBuyer) &&
    scopes.length === 1 &&
    scopes[0] === OUTSOURCE_SCOPE
}

export function normalizeProcurementRoleContext(value = {}, requestedRoleKey = PURCHASE_USER_ROLE_KEY) {
  const source = record(value)
  const roleKey = text(requestedRoleKey) === PURCHASE_MANAGER_ROLE_KEY
    ? PURCHASE_MANAGER_ROLE_KEY
    : PURCHASE_USER_ROLE_KEY
  const availableRoleResidents = Array.isArray(source.availableRoleResidents)
    ? source.availableRoleResidents
    : Array.isArray(source.available_role_residents) ? source.available_role_residents : []
  const roleResident = findRoleResident(availableRoleResidents, roleKey)
  const roleSource = record(roleResident)
  const roleProfile = record(roleSource.roleProfile || roleSource.role_profile)
  const procurementScopes = normalizeProcurementScopes(source.procurementScopes || source.procurement_scopes)
  const normalized = {
    roleKey,
    roleAvailable: Boolean(roleResident),
    isPurchaseUser: roleKey === PURCHASE_USER_ROLE_KEY,
    isPurchaseManager: roleKey === PURCHASE_MANAGER_ROLE_KEY,
    procurementScopes,
    isScopedMaterialBuyer: Boolean(source.isScopedMaterialBuyer ?? source.is_scoped_material_buyer),
    availableRoleResidents,
    capabilities: {
      ...record(roleProfile.capabilities),
      ...record(roleSource.capabilities)
    },
    allowedSkills: uniqueTexts(roleSource.allowedSkills || roleSource.allowed_skills || roleProfile.allowedSkills || roleProfile.allowed_skills),
    userId: String(source.userId || source.user_id || ''),
    userName: String(source.userName || source.user_name || ''),
    displayRole: String(source.displayRole || source.display_role || ''),
    raw: source
  }
  normalized.isOutsourceOnlyBuyer = isOutsourceOnlyBuyerContext(normalized)
  if (normalized.isOutsourceOnlyBuyer) {
    normalized.capabilities = {
      ...normalized.capabilities,
      outsourceManagement: true
    }
    normalized.allowedSkills = uniqueTexts([
      ...normalized.allowedSkills,
      'outsource_query',
      'outsource_followup'
    ])
  }
  return normalized
}

export const procurementRoleContextApi = {
  async get(requestedRoleKey = PURCHASE_USER_ROLE_KEY) {
    try {
      const data = await requestErpContext()
      return {
        code: 200,
        message: 'success',
        data: normalizeProcurementRoleContext(data, requestedRoleKey)
      }
    } catch (error) {
      return {
        code: Number(error?.statusCode) || 500,
        message: error?.message || 'ERP 角色上下文读取失败',
        data: normalizeProcurementRoleContext({}, requestedRoleKey)
      }
    }
  }
}

