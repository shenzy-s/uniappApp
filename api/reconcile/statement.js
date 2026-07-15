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

function buildUrl(path, params = {}) {
  const query = cleanQuery(params)
  const queryText = Object.keys(query)
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(query[key])}`)
    .join('&')
  return `${BASE_URL}${path}${queryText ? `?${queryText}` : ''}`
}

function authHeader() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function downloadFile(url) {
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url,
      header: authHeader(),
      timeout: TIMEOUT,
      success: (res) => {
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300 && res.tempFilePath) {
          resolve(res)
          return
        }
        reject(new Error(`导出对账单失败 (${res.statusCode || 'unknown'})`))
      },
      fail: (error) => reject(new Error(error?.errMsg || '导出对账单失败'))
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

  async generate(data = {}) {
    return ensureSuccess(await http.post('/reconcile/statement/generate', data), '生成对账单失败')
  },

  async confirm(statementId) {
    return ensureSuccess(await http.put(`/reconcile/statement/supplier/${encodeURIComponent(statementId || '')}/confirm`), '确认对账单失败')
  },

  async cancel(statementId) {
    return ensureSuccess(await http.put(`/reconcile/statement/${encodeURIComponent(statementId || '')}/cancel`), '作废对账单失败')
  },

  exportUrl(statementId, supplierMode = false) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return buildUrl(`${prefix}/${encodeURIComponent(statementId || '')}/export`)
  },

  async downloadExport(statementId, supplierMode = false) {
    return downloadFile(this.exportUrl(statementId, supplierMode))
  },
}
