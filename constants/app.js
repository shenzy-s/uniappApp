// Change only this value when switching the backend used by H5, Android and iOS.
export const ACTIVE_ENV = 'test'

const ENV_CONFIG = Object.freeze({
  test: Object.freeze({
    protocol: 'http',
    host: '192.168.3.56',
    ports: Object.freeze({
      erpApi: 9099,
      caigouApi: 19080,
      // The ERP Web scan page is served separately from the ERP API in test.
      erpWeb: 18080
    }),
    services: Object.freeze({
      pressCollectionApi: Object.freeze({
        protocol: 'http',
        host: '58.56.142.254',
        port: 8713,
        basePath: '/api'
      })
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
    }),
    fallback: Object.freeze({
      protocol: 'http',
      host: '192.168.3.21',
      ports: Object.freeze({
        erpApi: 9099,
        caigouApi: 19080
      })
    }),
    services: Object.freeze({
      pressCollectionApi: Object.freeze({
        protocol: 'https',
        host: 'www.2007rlj.com',
        port: 8713,
        basePath: '/api'
      })
    })
  })
})

const activeConfig = ENV_CONFIG[ACTIVE_ENV]

if (!activeConfig) {
  throw new Error(`Unknown app environment: ${ACTIVE_ENV}`)
}

function createServiceUrl(port, config = activeConfig) {
  return port ? `${config.protocol}://${config.host}:${port}` : ''
}

function createServiceEndpoints(config) {
  const configs = [config, config.fallback].filter(Boolean)
  return {
    erp: configs.map((item) => createServiceUrl(item.ports.erpApi, item)).filter(Boolean),
    agent: configs.map((item) => createServiceUrl(item.ports.caigouApi, item)).filter(Boolean)
  }
}

function createExternalServiceUrl(service) {
  if (!service) return ''
  const port = service.port ? `:${service.port}` : ''
  const basePath = service.basePath || ''
  return `${service.protocol}://${service.host}${port}${basePath}`
}

// ERP and Agent select their fallback independently after a network failure.
export const SERVICE_ENDPOINTS = Object.freeze(createServiceEndpoints(activeConfig))
export const BASE_URL = SERVICE_ENDPOINTS.erp[0] || ''
export const SCHEDULING_API_URL = BASE_URL
export const CAIGOU_API_URL = SERVICE_ENDPOINTS.agent[0] || ''
export const PRESS_COLLECTION_API_URL = createExternalServiceUrl(
  activeConfig.services && activeConfig.services.pressCollectionApi
)
export const PRESS_COLLECTION_REPORT_API_URL = `${PRESS_COLLECTION_API_URL}/mold-reports/batch`
export const PRESS_COLLECTION_ALARM_API_URL = `${PRESS_COLLECTION_API_URL}/alarms`

// Web frontends are separate from backend services and currently exist in production only.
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
