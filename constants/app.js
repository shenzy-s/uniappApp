const ERP_API_URL = 'http://192.168.3.99:9099'
const SCHEDULING_BACKEND_URL = 'http://192.168.3.99:8010'
const CAIGOU_BACKEND_URL = 'http://192.168.3.99:19080'

let resolvedBaseUrl = ERP_API_URL
let resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL
let resolvedCaiGouApiUrl = CAIGOU_BACKEND_URL

// H5 直连局域网后端。HBuilderX 内置 dev server 偶尔不会加载 Vite 代理，
// 使用 /erp-api 会被当成前端路由并返回 index.html，导致 getInfo/captchaImage 失败后跳登录。
// 后端 CORS 已允许 localhost 开发源，APP/小程序等端同样使用局域网后端地址。
// #ifdef H5
resolvedBaseUrl = ERP_API_URL
resolvedSchedulingApiUrl = SCHEDULING_BACKEND_URL
resolvedCaiGouApiUrl = CAIGOU_BACKEND_URL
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
