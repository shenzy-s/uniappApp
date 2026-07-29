import {
  BASE_URL,
  SCHEDULING_API_URL,
  TIMEOUT,
  API_CODE_SUCCESS,
  API_CODE_TOKEN_EXPIRED,
  STORAGE_KEY_TOKEN,
  STORAGE_KEY_USER_INFO,
  STORAGE_KEY_COOKIES
} from '../constants/app'

function hasText(value) {
  return value != null && value.length > 0
}

export function erpApiUrl(path) {
  const normalizedPath = String(path || '').startsWith('/') ? String(path) : `/${String(path || '')}`
  let targetUrl = normalizedPath
  // #ifdef H5
  if (import.meta.env.DEV) {
    const location = globalThis?.location
    const protocol = location?.protocol === 'https:' ? 'https:' : 'http:'
    const host = String(location?.hostname || '').trim() || 'localhost'
    targetUrl = `${protocol}//${host}:19199/erp-api${normalizedPath}`
  }
  // #endif
  return targetUrl
}

function getAuthToken() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return hasText(token) ? token : ''
}

function getCSRFToken() {
  const cookies = uni.getStorageSync(STORAGE_KEY_COOKIES)
  if (hasText(cookies)) {
    const match = cookies.match(/csrftoken=([^;]+)/)
    if (match != null && match.length > 1) {
      return match[1]
    }
  }
  return ''
}

function buildRequestHeader(customHeader, authToken, csrfToken) {
  const defaultHeaders = {
    'Accept': 'application/json',
    'Content-Type': 'application/json'
  }

  if (authToken.length > 0) {
    defaultHeaders['Authorization'] = `Bearer ${authToken}`
  }

  if (csrfToken.length > 0) {
    defaultHeaders['X-CSRFToken'] = csrfToken
  }

  if (customHeader != null) {
    return { ...defaultHeaders, ...customHeader }
  }

  return defaultHeaders
}

const pendingGetRequests = new Map()

function normalizeRequestData(data) {
  if (data == null) return ''
  if (typeof data !== 'object') return String(data)
  if (Array.isArray(data)) return `[${data.map(normalizeRequestData).join(',')}]`
  return Object.keys(data)
    .sort()
    .map((key) => `${key}:${normalizeRequestData(data[key])}`)
    .join('|')
}

function buildPendingKey(method, url, data) {
  return `${String(method || 'GET').toUpperCase()} ${url} ${normalizeRequestData(data)}`
}

export async function request(config) {
  const url = config.url
  const method = String(config.method || 'GET').toUpperCase()
  const data = config.data || null
  const header = config.header || null
  const timeout = config.timeout || TIMEOUT
  const withCredentials = config.withCredentials || false

  const authToken = getAuthToken()
  const csrfToken = getCSRFToken()
  const requestHeader = buildRequestHeader(header, authToken, csrfToken)
  const requestUrl = url.startsWith('http') ? url : BASE_URL + url
  const pendingKey = method === 'GET' ? buildPendingKey(method, requestUrl, data) : ''

  if (pendingKey.length > 0 && pendingGetRequests.has(pendingKey)) {
    return pendingGetRequests.get(pendingKey)
  }

  const requestPromise = new Promise((resolve, reject) => {
    uni.request({
      url: requestUrl,
      method,
      data,
      header: requestHeader,
      timeout,
      withCredentials,
      success: (res) => {
        if (res.statusCode === API_CODE_SUCCESS) {
          resolve(res.data)
        } else if (res.statusCode === API_CODE_TOKEN_EXPIRED) {
          uni.removeStorageSync(STORAGE_KEY_TOKEN)
          uni.removeStorageSync(STORAGE_KEY_USER_INFO)
          uni.redirectTo({ url: '/pages/login/login' })
          reject(new Error('Token expired'))
        } else {
          const errorMessage = res.data?.msg || res.data?.message || `Request failed (${res.statusCode})`
          reject(new Error(`${errorMessage}: ${url.startsWith('http') ? url : BASE_URL + url}`))
        }
      },
      fail: (err) => {
        reject(new Error(err.errMsg || 'Network error'))
      }
    })
  })

  if (pendingKey.length > 0) {
    pendingGetRequests.set(pendingKey, requestPromise)
    const clearPendingRequest = () => {
      pendingGetRequests.delete(pendingKey)
    }
    requestPromise.then(clearPendingRequest, clearPendingRequest)
  }

  return requestPromise
}

export const http = {
  get(url, data, config = {}) {
    return request({ url, method: 'GET', data, ...config })
  },

  post(url, data, config = {}) {
    return request({ url, method: 'POST', data, ...config })
  },

  put(url, data, config = {}) {
    return request({ url, method: 'PUT', data, ...config })
  },

  delete(url, data, config = {}) {
    return request({ url, method: 'DELETE', data, ...config })
  }
}

export const schedulingHttp = {
  get(url, data, config = {}) {
    const targetUrl = url.startsWith('http') ? url : SCHEDULING_API_URL + url
    return request({ url: targetUrl, method: 'GET', data, withCredentials: true, ...config })
  },

  post(url, data, config = {}) {
    const targetUrl = url.startsWith('http') ? url : SCHEDULING_API_URL + url
    return request({ url: targetUrl, method: 'POST', data, withCredentials: true, ...config })
  },

  put(url, data, config = {}) {
    const targetUrl = url.startsWith('http') ? url : SCHEDULING_API_URL + url
    return request({ url: targetUrl, method: 'PUT', data, withCredentials: true, ...config })
  },

  delete(url, data, config = {}) {
    const targetUrl = url.startsWith('http') ? url : SCHEDULING_API_URL + url
    return request({ url: targetUrl, method: 'DELETE', data, withCredentials: true, ...config })
  }
}
