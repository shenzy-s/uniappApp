import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'

function urlFor(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

export function roleConversationRequest({ url, method = 'GET', data, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = { Accept: 'application/json', 'Content-Type': 'application/json' }
  if (token !== undefined && token !== null && String(token).trim()) {
    header['x-procurement-token'] = `Bearer ${token}`
    header['x-erp-token'] = `Bearer ${token}`
    header['x-erp-authorization'] = `Bearer ${token}`
  }
  return new Promise((resolve, reject) => {
    uni.request({
      url: urlFor(url), method, data, header, timeout,
      success(response) {
        if (response.statusCode >= 200 && response.statusCode < 300) return resolve(response.data)
        const message = response.data?.detail || response.data?.message || response.data?.msg || `CAI_GOU 请求失败 (${response.statusCode})`
        const error = new Error(String(message))
        error.statusCode = response.statusCode
        error.code = response.data?.code
        reject(error)
      },
      fail(error) { reject(new Error(error.errMsg || 'CAI_GOU 网络请求失败')) }
    })
  })
}

export function apiSuccess(data) { return { code: 200, message: 'success', data } }
export function apiFailure(error, fallback, defaults = {}) {
  return { code: error?.statusCode || 500, message: error?.message || fallback, errorCode: error?.code, ...defaults }
}
