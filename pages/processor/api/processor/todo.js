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

export const processorTodoApi = {
  list: (query = {}) => execute(() => http.get('/entrust/todo/list', cleanQuery(query)), '加载待办失败', { rows: [], total: 0 }),
  stats: () => execute(() => http.get('/entrust/todo/stats'), '加载待办统计失败', { data: {} }),
  start: (todoId) => execute(() => http.post(`/entrust/todo/${encodeURIComponent(todoId)}/start`), '开始处理失败'),
  complete: (todoId, data = {}) => execute(() => http.post(`/entrust/todo/${encodeURIComponent(todoId)}/complete`, data), '完成待办失败'),
  respondFollowup: (todoId, data) => execute(() => http.post(`/entrust/todo/${encodeURIComponent(todoId)}/respond-followup`, data), '回复催单失败'),
  listOrderRejectReasons: () => execute(() => http.get('/entrust/inquiry/order/options/reject-reasons'), '加载拒单原因失败', { data: [] }),
  acceptOrder: (orderId) => execute(() => http.post(`/entrust/inquiry/order/${encodeURIComponent(orderId)}/accept`), '接单失败'),
  rejectOrder: (orderId, reasonCode) => execute(() => http.post(`/entrust/inquiry/order/${encodeURIComponent(orderId)}/reject?reasonCode=${encodeURIComponent(reasonCode)}`), '拒单失败'),
}
