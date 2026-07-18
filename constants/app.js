const DEFAULT_API_HOST = '192.168.3.66'

function resolveRuntimeUrl(port) {
  const location = globalThis?.location
  const protocol = location?.protocol === 'https:' ? 'https:' : 'http:'
  const host = String(location?.hostname || '').trim()
  const runtimeHost = host && host !== '0.0.0.0' ? host : DEFAULT_API_HOST
  return `${protocol}//${runtimeHost}:${port}`
}

export const BASE_URL = resolveRuntimeUrl(9099)
export const SCHEDULING_API_URL = resolveRuntimeUrl(8010)

function resolveCaiGouApiUrl() {
  const base = String(BASE_URL || '').trim()
  const match = base.match(/^(https?:\/\/)(\[[^\]]+\]|[^/:?#]+)(?::\d+)?/i)
  if (match) {
    return `${match[1]}${match[2]}:19080`
  }
  return 'http://192.168.3.66:19080'
}

export const CAIGOU_API_URL = resolveCaiGouApiUrl()

export const TIMEOUT = 30000

export const API_CODE_SUCCESS = 200
export const API_CODE_TOKEN_EXPIRED = 401

export const STORAGE_KEY_TOKEN = 'Admin-Token'
export const STORAGE_KEY_USER_INFO = 'user_info'
export const STORAGE_KEY_COOKIES = 'cookies'
