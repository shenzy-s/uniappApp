import { STORAGE_KEY_USER_INFO } from '../constants/app'
import { showPlatformNotice } from './platformNotice'

const SCAN_PATH = '/scan/supplier-delivery'
const DETAIL_PAGE = '/pages/supplier/delivery/scan-detail'
const SCAN_ROLES = ['purchase_user', 'purchase_manager', 'warehouse_user', 'supplier', 'processor']
const SCAN_PERMISSIONS = [
  'ai:procurementConversation:purchaseUser',
  'ai:procurementConversation:purchaseManager',
  'ai:procurementConversation:warehouseUser',
  'ai:procurementConversation:supplier',
  'ai:procurementConversation:processor',
  'purchase:supplierDelivery:list',
  'supplier:delivery:list',
  'supplier:purchaseOrder:list',
  'material:inbound:list',
  'entrust:processor:view',
  'entrust:processor:order',
]

function toArray(value) {
  return Array.isArray(value) ? value : []
}

function roleKey(role) {
  if (role == null) return ''
  if (typeof role === 'string') return role.toLowerCase()
  return String(role.roleKey || role.role_key || role.key || role.name || '').toLowerCase()
}

export function canScanSupplierDeliveryCode(userInfo = {}) {
  const profile = userInfo?.user && !userInfo?.roles && !userInfo?.permissions
    ? userInfo.user
    : userInfo
  const permissions = toArray(userInfo.permissions || profile.permissions).map(String)
  const roles = toArray(userInfo.roles || profile.roles).map(roleKey).filter(Boolean)
  if (permissions.includes('*:*:*') || roles.includes('admin')) return true
  return SCAN_ROLES.some((role) => roles.includes(role)) ||
    SCAN_PERMISSIONS.some((permission) => permissions.includes(permission))
}

function safeDecode(value) {
  try { return decodeURIComponent(String(value || '').replace(/\+/g, ' ')) } catch (_) { return String(value || '') }
}

function parseQuery(query) {
  return String(query || '').split('&').filter(Boolean).reduce((result, item) => {
    const separator = item.indexOf('=')
    const key = safeDecode(separator >= 0 ? item.slice(0, separator) : item)
    const value = safeDecode(separator >= 0 ? item.slice(separator + 1) : '')
    if (key) result[key] = value
    return result
  }, {})
}

export function parseSupplierDeliveryQr(rawValue) {
  const value = String(rawValue || '').trim()
  if (!value) return null
  const withoutHash = value.split('#')[0]
  const queryIndex = withoutHash.indexOf('?')
  const rawPath = queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash
  const path = rawPath.replace(/^https?:\/\/[^/]+/i, '').replace(/\/+$/, '')
  if (path !== SCAN_PATH) return null
  const query = parseQuery(queryIndex >= 0 ? withoutHash.slice(queryIndex + 1) : '')
  const token = String(query.token || '').trim()
  const version = Number(query.version)
  if (!token) return null
  return { token, version: Number.isInteger(version) && version > 0 ? version : undefined }
}

export function openSupplierDeliveryScanResult(rawValue) {
  const result = parseSupplierDeliveryQr(rawValue)
  if (!result) {
    showPlatformNotice('不是有效的供应商发货二维码', { icon: 'none' })
    return false
  }
  const version = result.version ? `&version=${result.version}` : ''
  uni.navigateTo({ url: `${DETAIL_PAGE}?token=${encodeURIComponent(result.token)}${version}` })
  return true
}

export function scanSupplierDeliveryCode() {
  const userInfo = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
  if (!canScanSupplierDeliveryCode(userInfo)) {
    showPlatformNotice('当前账号无扫码权限', { icon: 'none' })
    return false
  }
  if (typeof uni.scanCode !== 'function') {
    showPlatformNotice('当前环境不支持摄像头扫码，请使用手机 App/小程序或直接打开详情页', { icon: 'none' })
    return false
  }
  uni.scanCode({
    scanType: ['qrCode'],
    success: ({ result }) => openSupplierDeliveryScanResult(result),
    fail: (error) => {
      if (!/cancel/i.test(String(error?.errMsg || ''))) {
        showPlatformNotice('扫码失败，请重试', { icon: 'none' })
      }
    },
  })
  return true
}
