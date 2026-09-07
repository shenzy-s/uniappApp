import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') result[key] = value
    return result
  }, {})
}

function normalizeResponse(response, defaults = {}) {
  return { code: response?.code ?? API_CODE_SUCCESS, message: response?.msg || response?.message || 'success', ...defaults, ...response }
}

function normalizePage(response) {
  const payload = response?.data && typeof response.data === 'object' && !Array.isArray(response.data) ? response.data : response
  const rows = Array.isArray(response?.rows) ? response.rows : Array.isArray(payload?.rows) ? payload.rows : Array.isArray(payload) ? payload : []
  return { ...response, rows, total: Number(response?.total ?? payload?.total ?? rows.length) }
}

async function execute(executor, fallback, defaults = {}) {
  try { return normalizeResponse(await executor(), defaults) } catch (error) { return { code: 500, message: error?.message || fallback, ...defaults } }
}

export const supplierInfoApi = {
  listSuppliers(query = {}) { return execute(() => http.get('/supply-chain/supplier-info/suppliers', cleanQuery(query)), '加载供应商失败', { rows: [], total: 0 }).then(normalizePage) },
  getSupplier(id) { return execute(() => http.get(`/supply-chain/supplier-info/${encodeURIComponent(id)}`), '加载供应商详情失败', { data: null }) },
  getSelf() { return execute(() => http.get('/supply-chain/supplier-info/self'), '加载供应商信息失败', { data: null }) },
  addSupplier(data) { return execute(() => http.post('/supply-chain/supplier-info/suppliers', data), '新增供应商失败') },
  updateSupplier(id, data) { return execute(() => http.put(`/supply-chain/supplier-info/suppliers/${encodeURIComponent(id)}`, data), '修改供应商失败') },
  changeStatus(id, status) { return execute(() => http.put(`/supply-chain/supplier-info/suppliers/${encodeURIComponent(id)}/status`, { status }), '修改供应商状态失败') },
  checkDelete(id) { return execute(() => http.get(`/supply-chain/supplier-info/suppliers/${encodeURIComponent(id)}/delete-check`), '检查供应商删除状态失败', { data: null }) },
  deleteSupplier(id) { return execute(() => http.delete(`/supply-chain/supplier-info/suppliers/${encodeURIComponent(id)}`), '删除供应商失败') },
  addMaterialPrice(id, data) { return execute(() => http.post(`/supply-chain/supplier-info/${encodeURIComponent(id)}/material-price`, data), '新增时效处理失败') },
  updateMaterialPrice(id, data) { return execute(() => http.put(`/supply-chain/supplier-info/${encodeURIComponent(id)}/material-price`, data), '修改时效处理失败') },
  deleteMaterialPrice(id, priceId) { return execute(() => http.delete(`/supply-chain/supplier-info/${encodeURIComponent(id)}/material-price/${encodeURIComponent(priceId)}`), '删除时效处理失败') },
  addLongFee(id, data) { return execute(() => http.post(`/supply-chain/supplier-info/${encodeURIComponent(id)}/long-fee`, data), '新增长条费失败') },
  updateLongFee(id, data) { return execute(() => http.put(`/supply-chain/supplier-info/${encodeURIComponent(id)}/long-fee`, data), '修改长条费失败') },
  deleteLongFee(id, ruleId) { return execute(() => http.delete(`/supply-chain/supplier-info/${encodeURIComponent(id)}/long-fee/${encodeURIComponent(ruleId)}`), '删除长条费失败') },
}
