import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function cleanQuery(params = {}) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== ''))
}

async function execute(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return { code: response?.code ?? API_CODE_SUCCESS, message: response?.msg || response?.message || 'success', ...defaults, ...response }
  } catch (error) {
    return { code: 500, message: error?.message || fallback, ...defaults }
  }
}

export const purchaseArrivalConfirmApi = {
  list(query = {}) {
    return execute(() => http.get('/purchase/arrival-confirm/list', cleanQuery(query)), '加载收货确认失败', { rows: [], total: 0 })
  },
  detail(deliveryId) {
    return execute(() => http.get(`/purchase/arrival-confirm/${encodeURIComponent(deliveryId)}`), '加载收货确认详情失败', { data: null })
  },
  suppliers(query = {}) {
    return execute(() => http.get('/master/supplier/list', cleanQuery({ pageNum: 1, pageSize: 1000, ...query })), '加载供应商失败', { rows: [] })
  },
}
