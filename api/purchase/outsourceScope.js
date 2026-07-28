import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
  if (hasText(token)) header['x-procurement-token'] = `Bearer ${token}`

  return new Promise((resolve, reject) => {
    uni.request({
      url: caigouUrl(url),
      method,
      data,
      header,
      timeout,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        reject(new Error(String(res.data?.detail || res.data?.message || res.data?.msg || `委外采购请求失败 (${res.statusCode})`)))
      },
      fail: (error) => reject(new Error(error.errMsg || '委外采购网络请求失败'))
    })
  })
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.data?.rows)) return value.data.rows
  if (Array.isArray(value?.items)) return value.items
  return []
}

function success(data, defaults = {}) {
  return { code: 200, message: 'success', ...defaults, data }
}

function failure(error, fallback, defaults = {}) {
  return { code: 500, message: error?.message || fallback, ...defaults }
}

export const outsourceScopeApi = {
  async listFlowTraces(params = {}) {
    try {
      const query = String(params.q || '').trim()
      const limit = Math.min(80, Math.max(1, Number(params.limit) || 80))
      const search = [
        query ? `q=${encodeURIComponent(query)}` : '',
        `limit=${encodeURIComponent(String(limit))}`
      ].filter(Boolean).join('&')
      const data = await http.get(`/entrust/monitor/flow-traces?${search}`)
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '委外流程追踪加载失败', { data: [] })
    }
  },

  async confirmAward(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/outsource/award/confirm`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: data?.state || data?.data?.state || {} })
    } catch (error) {
      return failure(error, '委外下单审批提交失败', { state: {} })
    }
  },

  async submitSchedulingAction(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/scheduling/actions`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: data?.state || data?.data?.state || {} })
    } catch (error) {
      return failure(error, '委外交互提交失败', { state: {} })
    }
  }
}
