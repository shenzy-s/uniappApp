// Change only this value when switching the backend used by H5, Android and iOS.
export const ACTIVE_ENV = 'test'

const ENV_CONFIG = Object.freeze({
  test: Object.freeze({
    protocol: 'http',
    host: '192.168.3.99',
    ports: Object.freeze({
      erpApi: 9099,
      caigouApi: 19080,
      erpWeb: 18080,
      agentWeb: 19081
    })
  }),
  production: Object.freeze({
    protocol: 'https',
    host: 'www.2007rlj.com',
    ports: Object.freeze({
      erpApi: 8816,
      caigouApi: 8818,
      erpWeb: 8815,
      agentWeb: 8817
    })
  })
})

const activeConfig = ENV_CONFIG[ACTIVE_ENV]

if (!activeConfig) {
  throw new Error(`Unknown app environment: ${ACTIVE_ENV}`)
}

function resolveRuntimeHost() {
  // H5 development is served from either localhost or the LAN address.
  // Use the page host so desktop and phone requests reach the same machine.
  if (typeof window !== 'undefined' && window.location?.hostname) {
    const pageHost = window.location.hostname
    if (pageHost === 'localhost' || pageHost === '127.0.0.1' || pageHost === '::1') {
      return '127.0.0.1'
    }
    if (/^(10|192\.168|172\.(1[6-9]|2\d|3[0-1]))\./.test(pageHost)) {
      return pageHost
    }
  }
  return activeConfig.host
}

function createServiceUrl(port) {
  return port ? `${activeConfig.protocol}://${resolveRuntimeHost()}:${port}` : ''
}

// Backend services. All platforms use the same explicitly selected environment.
export const BASE_URL = createServiceUrl(activeConfig.ports.erpApi)
export const SCHEDULING_API_URL = BASE_URL
export const CAIGOU_API_URL = createServiceUrl(activeConfig.ports.caigouApi)

// Web frontends are separate from backend services and are used by scan pages and AI links.
export const ERP_WEB_URL = createServiceUrl(activeConfig.ports.erpWeb)
export const AGENT_WEB_URL = createServiceUrl(activeConfig.ports.agentWeb)

// Keep the timeout contract in this root module so WeChat subpackages do not
// need to register an extra cross-package constants module at runtime.
export const API_REQUEST_TIMEOUT = 30 * 60 * 1000
export const TIMEOUT = API_REQUEST_TIMEOUT

export function resolveApiRequestTimeout(timeout) {
  const value = Number(timeout)
  return Number.isFinite(value) && value > API_REQUEST_TIMEOUT ? value : API_REQUEST_TIMEOUT
}

export const API_CODE_SUCCESS = 200
export const API_CODE_TOKEN_EXPIRED = 401

export const STORAGE_KEY_TOKEN = 'Admin-Token'
export const STORAGE_KEY_USER_INFO = 'user_info'
export const STORAGE_KEY_COOKIES = 'cookies'
