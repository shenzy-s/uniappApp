const ERP_API_URL = 'http://192.168.3.66:9099'
const SCHEDULING_BACKEND_URL = ''
const CAIGOU_BACKEND_URL = 'http://192.168.3.66:19080'
const DEFAULT_API_HOST = '192.168.3.66'
const H5_PROXY_PORT = 19199

function trimTrailingSlash(value) {
  return String(value || '').trim().replace(/\/+$/, '')
}

function resolveRuntimeUrl(port) {
  const location = globalThis?.location
  const protocol = location?.protocol === 'https:' ? 'https:' : 'http:'
  const host = String(location?.hostname || '').trim()
  const runtimeHost = host && host !== '0.0.0.0' ? host : DEFAULT_API_HOST
  return `${protocol}//${runtimeHost}:${port}`
}

function resolveH5ProxyUrl() {
  const explicitProxyUrl =
    globalThis?.__UNIAPP_H5_PROXY_URL__ ||
    globalThis?.process?.env?.UNIAPP_H5_PROXY_URL ||
    globalThis?.process?.env?.VITE_UNIAPP_H5_PROXY_URL
  if (explicitProxyUrl) {
    return trimTrailingSlash(explicitProxyUrl)
  }
  return ''
}

const standaloneSchedulingBackendUrl = trimTrailingSlash(SCHEDULING_BACKEND_URL)

let resolvedBaseUrl = trimTrailingSlash(ERP_API_URL) || resolveRuntimeUrl(9099)
let resolvedSchedulingApiUrl = standaloneSchedulingBackendUrl || resolvedBaseUrl
let resolvedCaiGouApiUrl = trimTrailingSlash(CAIGOU_BACKEND_URL) || resolveRuntimeUrl(19080)

// #ifdef H5
const h5ProxyUrl = resolveH5ProxyUrl()
if (h5ProxyUrl) {
  resolvedBaseUrl = `${h5ProxyUrl}/erp-api`
  resolvedSchedulingApiUrl = standaloneSchedulingBackendUrl ? `${h5ProxyUrl}/scheduling-api` : resolvedBaseUrl
  resolvedCaiGouApiUrl = `${h5ProxyUrl}/agent-api`
}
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
  return resolveRuntimeUrl(19080)
}

export const CAIGOU_API_URL = resolveCaiGouApiUrl()

export const TIMEOUT = 30000

export const API_CODE_SUCCESS = 200
export const API_CODE_TOKEN_EXPIRED = 401

export const STORAGE_KEY_TOKEN = 'Admin-Token'
export const STORAGE_KEY_USER_INFO = 'user_info'
export const STORAGE_KEY_COOKIES = 'cookies'
