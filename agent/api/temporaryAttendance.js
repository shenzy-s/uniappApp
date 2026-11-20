import { getBackendApiBaseUrl } from './config'

function request(path, method = 'GET', data) {
  const base = String(getBackendApiBaseUrl() || '').replace(/\/$/, '')
  if (!base) return Promise.reject(new Error('后端地址未配置'))
  return new Promise((resolve, reject) => {
    uni.request({
      url: base + path,
      method,
      timeout: 20000,
      header: { 'Content-Type': 'application/json' },
      data,
      success: (response) => {
        if (response.statusCode >= 200 && response.statusCode < 300) {
          resolve(response.data)
          return
        }
        const detail = response.data?.detail
        reject(new Error(typeof detail === 'string' ? detail : '请求失败，请稍后重试'))
      },
      fail: () => reject(new Error('网络请求失败，请检查网络或后端地址'))
    })
  })
}

export function getTemporaryAttendanceQr(clientKey = 'fused') {
  return request('/temporary-attendance/qr?client_key=' + encodeURIComponent(clientKey))
}

export function refreshTemporaryAttendanceQr(clientKey = 'fused') {
  return request('/temporary-attendance/qr/refresh?client_key=' + encodeURIComponent(clientKey), 'POST')
}

export function getTemporaryAttendanceStatus(jsCode) {
  return request('/temporary-attendance/status', 'POST', { js_code: jsCode })
}

export function temporaryAttendanceCheckIn(data) {
  return request('/temporary-attendance/check-in', 'POST', data)
}

export function temporaryAttendanceCheckOut(data) {
  return request('/temporary-attendance/check-out', 'POST', data)
}
