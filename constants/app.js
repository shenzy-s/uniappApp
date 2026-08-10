export const ERP_WEB_URL = 'http://192.168.3.66:18080'
const ERP_API_URL = 'http://192.168.3.66:9099'
const SCHEDULING_BACKEND_URL = ''
export const AGENT_WEB_URL = 'http://192.168.3.66:19081'
const CAIGOU_BACKEND_URL = 'http://192.168.3.66:19080'
const DEFAULT_API_HOST = '192.168.3.66'
const ERP_API_PORT = 9099
const CAIGOU_API_PORT = 19080

function resolveRuntimeUrl(port) {
  const location = globalThis?.location
  const protocol = location?.protocol === 'https:' ? 'https:' : 'http:'
  const host = String(location?.hostname || '').trim()
  const runtimeHost = host && host !== '0.0.0.0' ? host : DEFAULT_API_HOST
  return `${protocol}//${runtimeHost}:${port}`
}

let resolvedBaseUrl = ERP_API_URL || resolveRuntimeUrl(ERP_API_PORT)
let resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL || resolvedBaseUrl
let resolvedCaiGouApiUrl = CAIGOU_BACKEND_URL || resolveRuntimeUrl(CAIGOU_API_PORT)

function isLocalDevelopmentHost() {
  const host = String(globalThis?.location?.hostname || '').trim()
  return /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)
}

// #ifdef H5
if (isLocalDevelopmentHost()) {
  resolvedBaseUrl = resolveRuntimeUrl(9099)
  resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL || resolvedBaseUrl
  resolvedCaiGouApiUrl = resolveRuntimeUrl(19080)
}
// #endif

// #ifdef MP-WEIXIN
resolvedBaseUrl = 'http://localhost:9099'
resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL || resolvedBaseUrl
// #endif

export const BASE_URL = resolvedBaseUrl
export const SCHEDULING_API_URL = resolvedSchedulingApiUrl

function resolveCaiGouApiUrl() {
  if (resolvedCaiGouApiUrl) {
    return resolvedCaiGouApiUrl
  }
  const base = String(BASE_URL || '').trim()
  const match = base.match(/^(https?:\/\/)(\[[^\]]+\]|[^/:?#]+)(?::\d+)?/i)
  if (match) {
    return `${match[1]}${match[2]}:${CAIGOU_API_PORT}`
  }
  return resolveRuntimeUrl(CAIGOU_API_PORT)
}

export const CAIGOU_API_URL = resolveCaiGouApiUrl()

export { API_REQUEST_TIMEOUT, TIMEOUT, resolveApiRequestTimeout } from './requestTimeout'

export const API_CODE_SUCCESS = 200
export const API_CODE_TOKEN_EXPIRED = 401

export const STORAGE_KEY_TOKEN = 'Admin-Token'
export const STORAGE_KEY_USER_INFO = 'user_info'
export const STORAGE_KEY_COOKIES = 'cookies'
