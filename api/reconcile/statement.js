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

  exportPath(statementId, supplierMode = false) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return `${prefix}/${encodeURIComponent(statementId || '')}/export`
  },
}
