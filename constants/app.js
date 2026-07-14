const ERP_API_URL = 'http://192.168.3.99:9099'
const SCHEDULING_BACKEND_URL = 'http://192.168.3.99:8010'
const CAIGOU_BACKEND_URL = 'http://192.168.3.99:19080'

let resolvedBaseUrl = ERP_API_URL
let resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL
let resolvedCaiGouApiUrl = CAIGOU_BACKEND_URL

// H5 本地开发通过 devServer 代理转发，避免浏览器跨域拦截。
// 注意不要使用 /api 作为代理前缀；项目源码目录也叫 api，Vite 会用 /api/*.js 加载模块。
// APP/小程序等端继续使用局域网后端地址。
// #ifdef H5
resolvedBaseUrl = '/erp-api'
resolvedSchedulingApiUrl = '/scheduling-api'
resolvedCaiGouApiUrl = '/agent-api'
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
