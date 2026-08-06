const HTTP_MOLD=1
let ERP_API_URL = 'http://192.168.3.60:9099'
let SCHEDULING_BACKEND_URL = ''
let CAIGOU_BACKEND_URL = 'http://192.168.3.60:19080'
let ERP_WEB_URL = ''
let AGENT_WEB_URL = ''
let DEFAULT_API_HOST = '192.168.3.60'

function resolveRuntimeUrl(port) {
  const location = globalThis?.location
  const protocol = location?.protocol === 'https:' ? 'https:' : 'http:'
  const host = String(location?.hostname || '').trim()
  const runtimeHost = host && host !== '0.0.0.0' ? host : DEFAULT_API_HOST
  return `${protocol}//${runtimeHost}:${port}`
}

let resolvedBaseUrl = ERP_API_URL || resolveRuntimeUrl(9099)
let resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL || resolvedBaseUrl
let resolvedCaiGouApiUrl = CAIGOU_BACKEND_URL || resolveRuntimeUrl(19080)

if (HTTP_MOLD==1) {
  DEFAULT_API_HOST = 'www.2007rlj.com'
  ERP_API_URL = 'https://www.2007rlj.com:8816'
  CAIGOU_BACKEND_URL = 'https://www.2007rlj.com:8818'
  ERP_WEB_URL = 'https://www.2007rlj.com:8815'
  AGENT_WEB_URL = 'https://www.2007rlj.com:8817'
  resolvedBaseUrl = ERP_API_URL || resolveRuntimeUrl(8816)
  resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL || resolvedBaseUrl
  resolvedCaiGouApiUrl = CAIGOU_BACKEND_URL || resolveRuntimeUrl(8818)
} else {
}

export const BASE_URL = resolvedBaseUrl
export const SCHEDULING_API_URL = resolvedSchedulingApiUrl

function resolveCaiGouApiUrl() {
  if (resolvedCaiGouApiUrl) {
    return resolvedCaiGouApiUrl
  }
  const base = String(BASE_URL || '').trim()
  const match = base.match(/^(https?:\/\/)(\[[^\]]+\]|[^/:?#]+)(?::\d+)?/i)
  if (HTTP_MOLD==1) {
    if (match) {
      return `${match[1]}${match[2]}:8818`
    }
    return resolveRuntimeUrl(8818)
  }
  else{
    if (match) {
      return `${match[1]}${match[2]}:19080`
    }
    return resolveRuntimeUrl(19080)
  }
}

export const CAIGOU_API_URL = resolveCaiGouApiUrl()
export { ERP_WEB_URL, AGENT_WEB_URL }

export const TIMEOUT = 30000

export const API_CODE_SUCCESS = 200
export const API_CODE_TOKEN_EXPIRED = 401

export const STORAGE_KEY_TOKEN = 'Admin-Token'
export const STORAGE_KEY_USER_INFO = 'user_info'
export const STORAGE_KEY_COOKIES = 'cookies'
