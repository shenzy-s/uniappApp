import {
  TIMEOUT,
  resolveApiRequestTimeout,
  API_CODE_TOKEN_EXPIRED,
  STORAGE_KEY_TOKEN,
  STORAGE_KEY_USER_INFO,
  STORAGE_KEY_COOKIES
} from '../constants/app'
import { markServiceNetworkFailure, markServiceSuccess, resolveServiceUrl } from '../utils/serviceEndpoint'

function hasText(value) {
  return value != null && value.length > 0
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

function responseErrorMessage(payload, fallback) {
  const detail = Array.isArray(payload?.detail)
    ? payload.detail.map((item) => item?.msg || item?.message || item?.detail || item).join('; ')
    : payload?.detail
  return payload?.msg || payload?.message || detail || fallback
}

function httpStatusMessage(statusCode, fallback) {
  if (Number(statusCode) === 502) return '业务系统暂时无法连接'
  if (Number(statusCode) === 504) return '业务系统请求超时'
  return fallback
}

function createResponseError(statusCode, payload, fallback) {
  const fallbackMessage = httpStatusMessage(statusCode, fallback)
  const message = [502, 504].includes(Number(statusCode))
    ? fallbackMessage
    : responseErrorMessage(payload, fallbackMessage)
  const error = new Error(message)
  error.statusCode = Number(statusCode) || 0
  error.response = payload
  return error
}

export async function request(config) {
  const url = config.url
  const method = String(config.method || 'GET').toUpperCase()
  const service = config.service || 'erp'
  const data = config.data || null
  const header = config.header || null
  const timeout = resolveApiRequestTimeout(config.timeout || TIMEOUT)
  const withCredentials = config.withCredentials || false

  const authToken = getAuthToken()
  const csrfToken = getCSRFToken()
  const requestHeader = buildRequestHeader(header, authToken, csrfToken)
  const requestUrl = resolveServiceUrl(service, url)
  const pendingKey = method === 'GET' ? buildPendingKey(`${service}:${method}`, requestUrl, data) : ''

  if (pendingKey.length > 0 && pendingGetRequests.has(pendingKey)) {
    return pendingGetRequests.get(pendingKey)
  }

  const canRetryAfterNetworkFailure = method === 'GET' || (config.retryOnNetworkError === true && config.idempotent === true)
  const requestOnce = (targetUrl, allowFailover) => new Promise((resolve, reject) => {
    uni.request({
      url: targetUrl,
      method,
      data,
      header: requestHeader,
      timeout,
      withCredentials,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          markServiceSuccess(service, targetUrl)
          // The ERP may return a JSON business envelope with code=401 while
          // keeping the transport status at 200. Treat it like an expired
          // session instead of rendering a misleading empty workbench.
          if (Number(res.data?.code) === API_CODE_TOKEN_EXPIRED) {
            uni.removeStorageSync(STORAGE_KEY_TOKEN)
            uni.removeStorageSync(STORAGE_KEY_USER_INFO)
            uni.redirectTo({ url: '/pages/login/login' })
            reject(new Error('Token expired'))
            return
          }
          resolve(res.data)
          return
        }
        if (res.statusCode === API_CODE_TOKEN_EXPIRED) {
          uni.removeStorageSync(STORAGE_KEY_TOKEN)
          uni.removeStorageSync(STORAGE_KEY_USER_INFO)
          uni.redirectTo({ url: '/pages/login/login' })
          reject(new Error('Token expired'))
          return
        }
        const error = createResponseError(res.statusCode, res.data, `Request failed (${res.statusCode})`)
        error.message = `${error.message}: ${targetUrl}`
        reject(error)
      },
      fail: (err) => {
        const nextBaseUrl = markServiceNetworkFailure(service, targetUrl)
        if (allowFailover && canRetryAfterNetworkFailure && nextBaseUrl && nextBaseUrl !== targetUrl) {
          requestOnce(resolveServiceUrl(service, url), false).then(resolve, reject)
          return
        }
        const rawMessage = String(err?.errMsg || '')
        const isTimeout = /timeout|超时/i.test(rawMessage)
        const error = new Error(isTimeout ? '业务系统请求超时' : (rawMessage || 'Network error'))
        error.statusCode = isTimeout ? 504 : 0
        error.response = err
        error.message = `${error.message}: ${targetUrl}`
        reject(error)
      }
    })
  })

  const requestPromise = requestOnce(requestUrl, true)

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
    return request({ url, method: 'GET', data, withCredentials: true, ...config })
  },

  post(url, data, config = {}) {
    return request({ url, method: 'POST', data, withCredentials: true, ...config })
  },

  put(url, data, config = {}) {
    return request({ url, method: 'PUT', data, withCredentials: true, ...config })
  },

  delete(url, data, config = {}) {
    return request({ url, method: 'DELETE', data, withCredentials: true, ...config })
  }
}
