const ERP_API_URL = 'http://192.168.3.99:9099'
const SCHEDULING_BACKEND_URL = 'http://192.168.3.99:8010'
const CAIGOU_BACKEND_URL = 'http://192.168.3.99:19080'
const H5_ERP_API_URL = '/erp-api'
const H5_SCHEDULING_API_URL = '/scheduling-api'
const H5_CAIGOU_API_URL = '/agent-api'

let resolvedBaseUrl = ERP_API_URL
let resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL
let resolvedCaiGouApiUrl = CAIGOU_BACKEND_URL

// H5 uses the local dev-server proxy to avoid browser CORS during development.
// APP and mini-program builds keep using the LAN backend addresses above.
// #ifdef H5
resolvedBaseUrl = H5_ERP_API_URL
resolvedSchedulingApiUrl = H5_SCHEDULING_API_URL
resolvedCaiGouApiUrl = H5_CAIGOU_API_URL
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
