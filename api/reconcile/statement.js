import { BASE_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res
  throw new Error(res.msg || res.message || fallbackMessage)
}

function cleanQuery(params = {}) {
  const next = {}
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      next[key] = value
    }
  })
  return next
}

function buildUrl(path) {
  return `${BASE_URL}${path}`
}

function formBody(data = {}) {
  return Object.keys(data)
    .filter((key) => data[key] !== undefined && data[key] !== null && String(data[key]).trim() !== '')
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(data[key])}`)
    .join('&')
}

function authHeader(extra = {}) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token ? { Accept: 'application/json', Authorization: `Bearer ${token}`, ...extra } : { Accept: 'application/json', ...extra }
}

function parsePayload(data) {
  if (typeof data !== 'string') return data || {}
  try {
    return JSON.parse(data)
  } catch (error) {
    return { msg: data }
  }
}

function downloadFile(path, options = {}) {
  const url = path.startsWith('http') ? path : buildUrl(path)
  const method = String(options.method || 'POST').toUpperCase()
  const data = options.data || {}
  if (typeof window !== 'undefined' && typeof XMLHttpRequest !== 'undefined') {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open(method, url, true)
      xhr.responseType = 'blob'
      const headers = method === 'POST'
        ? authHeader({ 'Content-Type': 'application/x-www-form-urlencoded' })
        : authHeader()
      Object.keys(headers).forEach((key) => xhr.setRequestHeader(key, headers[key]))
      xhr.onload = async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const tempFilePath = URL.createObjectURL(xhr.response)
          resolve({ tempFilePath, fileName: options.fileName || `statement_export_${Date.now()}.xlsx`, isObjectUrl: true })
          return
        }
        let message = `file export failed (${xhr.status || 'unknown'})`
        try {
          const text = await xhr.response.text()
          const payload = parsePayload(text)
          message = payload?.msg || payload?.message || message
        } catch (error) {}
        reject(new Error(message))
      }
      xhr.onerror = () => reject(new Error('file export failed'))
      xhr.send(method === 'POST' ? formBody(data) : undefined)
    })
  }
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method,
      data: method === 'POST' ? formBody(data) : data,
      header: method === 'POST'
        ? authHeader({ 'Content-Type': 'application/x-www-form-urlencoded' })
        : authHeader(),
      responseType: 'arraybuffer',
      timeout: TIMEOUT,
      success: (res) => {
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300 && res.data) {
          resolve({ data: res.data, fileName: options.fileName || `statement_export_${Date.now()}.xlsx` })
          return
        }
        reject(new Error(`file export failed (${res.statusCode || 'unknown'})`))
      },
      fail: (error) => reject(new Error(error?.errMsg || 'file export failed'))
    })
  })
}

export const reconcileStatementApi = {
  async list(params = {}, supplierMode = false) {
    const url = supplierMode ? '/reconcile/statement/supplier/list' : '/reconcile/statement/list'
    return ensureSuccess(await http.get(url, cleanQuery(params)), '加载对账单失败')
  },

  async detail(statementId, supplierMode = false) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return ensureSuccess(await http.get(`${prefix}/${encodeURIComponent(statementId || '')}`), '加载对账明细失败')
  },

  async confirm(statementId) {
    return ensureSuccess(await http.put(`/reconcile/statement/supplier/${encodeURIComponent(statementId || '')}/confirm`), '确认对账单失败')
  },

  async cancel(statementId) {
    return ensureSuccess(await http.put(`/reconcile/statement/${encodeURIComponent(statementId || '')}/cancel`), '作废对账单失败')
  },

  async preview(data = {}) {
    return ensureSuccess(await http.post('/reconcile/statement/preview', data), '预览对账单失败')
  },

  async generate(data = {}) {
    return ensureSuccess(await http.post('/reconcile/statement/generate', data), '生成对账单失败')
  },

  async launchConfig(processCode) {
    return ensureSuccess(
      await http.get(`/workflow/process/${encodeURIComponent(processCode || '')}/launchConfig`),
      '读取审批流程失败'
    )
  },

  exportPath(statementId, supplierMode = false) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return `${prefix}/${encodeURIComponent(statementId || '')}/export`
  },

  async downloadExport(statementId, supplierMode = false, filename = '') {
    return downloadFile(this.exportPath(statementId, supplierMode), {
      method: 'POST',
      fileName: filename || `statement_${statementId || Date.now()}.xlsx`
    })
  },
}
