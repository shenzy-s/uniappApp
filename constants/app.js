// Change only this value when switching the backend used by H5, WeChat, Android and iOS.
export const ACTIVE_ENV = 'production'

const ENV_CONFIG = Object.freeze({
  // 本地开发环境：指向运行 management-system 后端的开发机局域网 IP（ERP 9099）。
  // 手机/模拟器与开发机需在同一局域网，用开发机当前 WLAN IPv4（ipconfig 查看，会随网络变化）。
  // 后端进程监听 0.0.0.0:9099；ERP/Agent 由服务端连接 127.0.0.1:5432 的 erp/agent 库。
  // 2026-11-09：开发机局域网 IPv4 为 192.168.10.105，小程序通过下面的 API 地址访问数据。
  // 换网络后按 ipconfig 的 WLAN IPv4 更新 host，并重新发行、预览小程序。
  test: Object.freeze({
    protocol: 'http',
    host: '192.168.10.105',

    ports: Object.freeze({
      erpApi: 9099,
      caigouApi: 19080,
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
    // 正式 ERP 网站是 Docker 前端 https://www.2007rlj.com:8815。
    // Nginx 只把 /prod-api 转到后端，并去掉这个前缀；8816 不进入这套容器。
    ports: Object.freeze({
      erpApi: 8815,
      caigouApi: 8818,
      erpWeb: 8815,
      agentWeb: 8817
    }),
    erpApiBasePath: '/prod-api',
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

function createServiceUrl(port, config = activeConfig, basePath = '') {
  if (!port) return ''
  const suffix = String(basePath || '').trim().replace(/\/+$/, '')
  const path = suffix ? (suffix.startsWith('/') ? suffix : `/${suffix}`) : ''
  return `${config.protocol}://${config.host}:${port}${path}`
}

function createServiceEndpoints(config) {
  const configs = [config, config.fallback].filter(Boolean)
  return {
    erp: configs.map((item) => createServiceUrl(item.ports.erpApi, item, item.erpApiBasePath)).filter(Boolean),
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
