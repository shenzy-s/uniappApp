import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function successResponse(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: messageText(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response,
  }
}

function failureResponse(message, defaults = {}) {
  return {
    code: 500,
    message,
    ...defaults,
  }
}

async function executeRequest(executor, fallbackMessage, defaults = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    return failureResponse(messageText(error?.message, fallbackMessage), defaults)
  }
}

function queryString(params = {}) {
  return Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && String(params[key]).length > 0)
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join('&')
}

export const entrustMyOrderApi = {
  listManagedOrders(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/order/list', query),
      '加载委外工单失败',
      { rows: [], total: 0 }
    )
  },

  listOrders() {
    return executeRequest(
      () => http.get('/entrust/inquiry/order/my-orders'),
      '加载我的工单失败',
      { data: [] }
    )
  },

  acceptOrder(orderId) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/order/${orderId}/accept`),
      '确认接单失败'
    )
  },

  rejectOrder(orderId, reason = '') {
    const query = queryString({ reason })
    return executeRequest(
      () => http.post(`/entrust/inquiry/order/${orderId}/reject${query ? `?${query}` : ''}`),
      '拒绝接单失败'
    )
  }
}
