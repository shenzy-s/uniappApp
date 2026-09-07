import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') result[key] = value
    return result
  }, {})
}

async function execute(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return { code: response?.code ?? API_CODE_SUCCESS, message: response?.msg || response?.message || 'success', ...defaults, ...response }
  } catch (error) { return { code: 500, message: error?.message || fallback, ...defaults } }
}

function normalizePage(response) {
  const payload = response?.data && typeof response.data === 'object' && !Array.isArray(response.data) ? response.data : response
  const rows = Array.isArray(response?.rows) ? response.rows : Array.isArray(payload?.rows) ? payload.rows : Array.isArray(payload) ? payload : []
  return { ...response, rows, total: Number(response?.total ?? payload?.total ?? rows.length) }
}

export const supplierQuoteReminderApi = {
  list(query = {}) { return execute(() => http.get('/purchase/supplier-quote-reminder-policies', cleanQuery(query)), '加载催报价时长失败', { rows: [], total: 0 }).then(normalizePage) },
  add(data) { return execute(() => http.post('/purchase/supplier-quote-reminder-policies', data), '新增催报价时长失败') },
  update(id, data) { return execute(() => http.put(`/purchase/supplier-quote-reminder-policies/${encodeURIComponent(id)}`, data), '保存催报价时长失败') },
  changeStatus(id, status, supplierId, expectedVersion) {
    const query = supplierId ? `?supplierId=${encodeURIComponent(supplierId)}` : ''
    return execute(() => http.put(`/purchase/supplier-quote-reminder-policies/${encodeURIComponent(id || 0)}/status${query}`, { status, expectedVersion }), '修改催报价时长状态失败')
  },
  reset(supplierId) { return execute(() => http.delete(`/purchase/supplier-quote-reminder-policies/by-supplier/${encodeURIComponent(supplierId)}`), '恢复默认催报价时长失败') },
}
