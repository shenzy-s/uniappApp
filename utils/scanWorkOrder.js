import { STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from '../constants/app.js'
import { WORK_ORDER_SCAN_ACCESS_PERMISSIONS } from '../constants/workReport.js'
import { showPlatformNotice } from './platformNotice'

const PENDING_SCAN_WORK_ORDER_URL_KEY = 'pending_scan_work_order_url'
export const SCAN_WORK_ORDER_PERMISSIONS = WORK_ORDER_SCAN_ACCESS_PERMISSIONS

function normalizeScanText(value) {
  if (value == null) return ''
  return String(value).trim()
}

function extractWorkOrderIdFromPath(pathname = '') {
  const match = normalizeScanText(pathname).match(/\/scan\/work-order\/(\d+)(?:[/?#]|$)/)
  return match ? match[1] : ''
}

function parseJsonPayload(text) {
  if (!text || !/^\s*\{/.test(text)) return ''
  try {
    const payload = JSON.parse(text)
    const type = normalizeScanText(payload.type || payload.bizType || payload.businessType)
    if (!['work_order', 'workOrder', 'scan_work_order'].includes(type)) return ''
    return normalizeScanText(payload.id || payload.workOrderId || payload.work_order_id)
  } catch (error) {
    return ''
  }
}

export function parseWorkOrderScanResult(rawText) {
  const text = normalizeScanText(rawText)
  if (!text) return ''

  const jsonId = parseJsonPayload(text)
  if (jsonId) return jsonId

  const directPathId = extractWorkOrderIdFromPath(text)
  if (directPathId) return directPathId

  try {
    const url = new URL(text)
    return extractWorkOrderIdFromPath(`${url.pathname}${url.search}${url.hash ? url.hash.replace(/^#/, '') : ''}`)
  } catch (error) {
    return ''
  }
}

function getWorkOrderDetailUrl(workOrderId) {
  return `/pages/work-order-scan/detail?id=${encodeURIComponent(workOrderId)}`
}

function hasLoginToken() {
  return Boolean(uni.getStorageSync(STORAGE_KEY_TOKEN))
}

function toArray(value) {
  return Array.isArray(value) ? value : []
}

export function canScanWorkOrderCode(userInfo = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}) {
  const permissions = toArray(userInfo.permissions)
  if (permissions.includes('*:*:*')) {
    return true
  }
  return SCAN_WORK_ORDER_PERMISSIONS.some((permission) => permissions.includes(permission))
}

export function consumePendingScanWorkOrderUrl() {
  const url = normalizeScanText(uni.getStorageSync(PENDING_SCAN_WORK_ORDER_URL_KEY))
  if (url) {
    uni.removeStorageSync(PENDING_SCAN_WORK_ORDER_URL_KEY)
  }
  return url
}

export function openWorkOrderFromScanText(rawText) {
  const workOrderId = parseWorkOrderScanResult(rawText)
  if (!workOrderId) {
    showPlatformNotice('未识别到电子工单二维码', { icon: 'none' })
    return false
  }

  const targetUrl = getWorkOrderDetailUrl(workOrderId)
  if (!hasLoginToken()) {
    uni.setStorageSync(PENDING_SCAN_WORK_ORDER_URL_KEY, targetUrl)
    showPlatformNotice('请先登录后查看工单', { icon: 'none' })
    setTimeout(() => {
      uni.redirectTo({ url: '/pages/login/login' })
    }, 500)
    return true
  }

  uni.navigateTo({
    url: targetUrl,
  })
  return true
}

export function scanWorkOrderCode() {
  if (!canScanWorkOrderCode()) {
    showPlatformNotice('当前账号无扫码权限', { icon: 'none' })
    return false
  }
  uni.scanCode({
    scanType: ['qrCode'],
    success: (res) => {
      openWorkOrderFromScanText(res.result || res.path || res.rawData)
    },
    fail: (error) => {
      if (String(error?.errMsg || '').includes('cancel')) return
      showPlatformNotice('扫码失败，请重试', { icon: 'none' })
    },
  })
  return true
}
