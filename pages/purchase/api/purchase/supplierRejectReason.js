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

export const supplierRejectReasonApi = {
  list(query = {}) { return execute(() => http.get('/supply-chain/supplier-order-reject-reasons', cleanQuery(query)), '加载拒单原因失败', { rows: [], total: 0 }).then(normalizePage) },
  add(data) { return execute(() => http.post('/supply-chain/supplier-order-reject-reasons', data), '新增拒单原因失败') },
  update(id, data) { return execute(() => http.put(`/supply-chain/supplier-order-reject-reasons/${encodeURIComponent(id)}`, data), '修改拒单原因失败') },
  changeStatus(id, status) { return execute(() => http.put(`/supply-chain/supplier-order-reject-reasons/${encodeURIComponent(id)}/status`, { status }), '修改拒单原因状态失败') },
  remove(id) { return execute(() => http.delete(`/supply-chain/supplier-order-reject-reasons/${encodeURIComponent(id)}`), '删除拒单原因失败') },
}
