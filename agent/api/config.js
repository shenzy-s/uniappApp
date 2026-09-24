// 开发环境使用本机 FastAPI；真机调试时改为工厂服务器的 HTTPS 地址。
// 测试版必须使用服务器地址；正式上线请替换为已备案并配置到微信合法域名的 HTTPS 地址。
export const DEFAULT_BACKEND_API_BASE_URL = 'https://www.2007rlj.com:8719/api/v1'
export const BACKEND_API_BASE_URL = DEFAULT_BACKEND_API_BASE_URL
export const BASE_URL = DEFAULT_BACKEND_API_BASE_URL
const BACKEND_API_BASE_STORAGE_KEY = 'zjx_backend_api_base_url'

function normalizeApiBase(value) {
  const url = String(value || '').trim().replace(/\/$/, '')
  if (!/^https?:\/\/[^/]+(?:\/.*)?$/i.test(url)) return ''
  return url.endsWith('/api/v1') ? url : url + '/api/v1'
}

export function getBackendApiBaseUrl() {
  // Keep one canonical HTTPS endpoint.  Old builds stored an HTTP/8715 or
  // local endpoint on the device, which made the mini-program appear to be
  // connected while Agent requests were sent to the Web UI server.
  return DEFAULT_BACKEND_API_BASE_URL
}

export function saveBackendApiBaseUrl(value) {
  const url = normalizeApiBase(value)
  if (!url) throw new Error('请输入有效的 HTTP 或 HTTPS 接口地址')
  uni.setStorageSync(BACKEND_API_BASE_STORAGE_KEY, url)
  return url
}

export function resetBackendApiBaseUrl() {
  uni.removeStorageSync(BACKEND_API_BASE_STORAGE_KEY)
  return DEFAULT_BACKEND_API_BASE_URL
}

export const APP_NAME = "组装线agent";

export const APP_VERSION = "1.1.0";
