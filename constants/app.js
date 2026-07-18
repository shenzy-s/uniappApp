const ERP_API_URL = 'http://192.168.3.99:9099'
const SCHEDULING_BACKEND_URL = 'http://192.168.3.99:8010'
const CAIGOU_BACKEND_URL = 'http://192.168.3.99:19080'
const H5_PROXY_URL = 'http://localhost:19199'

let resolvedBaseUrl = ERP_API_URL
let resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL
let resolvedCaiGouApiUrl = CAIGOU_BACKEND_URL

// #ifdef H5
resolvedBaseUrl = `${H5_PROXY_URL}/erp-api`
resolvedSchedulingApiUrl = `${H5_PROXY_URL}/scheduling-api`
resolvedCaiGouApiUrl = `${H5_PROXY_URL}/agent-api`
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
    return `${match[1]}${match[2]}:19080`
  }
  return CAIGOU_BACKEND_URL
}

export const CAIGOU_API_URL = resolveCaiGouApiUrl()

export const TIMEOUT = 30000

export const API_CODE_SUCCESS = 200
export const API_CODE_TOKEN_EXPIRED = 401

export const STORAGE_KEY_TOKEN = 'Admin-Token'
export const STORAGE_KEY_USER_INFO = 'user_info'
export const STORAGE_KEY_COOKIES = 'cookies'
