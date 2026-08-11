// Change only this value when switching the backend used by H5, Android and iOS.
export const ACTIVE_ENV = 'production'

const ENV_CONFIG = Object.freeze({
  test: Object.freeze({
    protocol: 'http',
    host: '192.168.3.56',
    ports: Object.freeze({
      erpApi: 9099,
      caigouApi: 19080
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

function createServiceUrl(port) {
  return port ? `${activeConfig.protocol}://${activeConfig.host}:${port}` : ''
}

// Backend services. All platforms use the same explicitly selected environment.
export const BASE_URL = createServiceUrl(activeConfig.ports.erpApi)
export const SCHEDULING_API_URL = BASE_URL
export const CAIGOU_API_URL = createServiceUrl(activeConfig.ports.caigouApi)

// Web frontends are separate from backend services and currently exist in production only.
export const ERP_WEB_URL = createServiceUrl(activeConfig.ports.erpWeb)
export const AGENT_WEB_URL = createServiceUrl(activeConfig.ports.agentWeb)

export { API_REQUEST_TIMEOUT, TIMEOUT, resolveApiRequestTimeout } from './requestTimeout'

export const API_CODE_SUCCESS = 200
export const API_CODE_TOKEN_EXPIRED = 401

export const STORAGE_KEY_TOKEN = 'Admin-Token'
export const STORAGE_KEY_USER_INFO = 'user_info'
export const STORAGE_KEY_COOKIES = 'cookies'
