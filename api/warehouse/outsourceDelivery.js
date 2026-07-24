import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      result[key] = value
    }
    return result
  }, {})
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

function failureResponse(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: messageText(error?.message, fallback),
    ...defaults,
  }
}

async function executeRequest(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    return failureResponse(error, fallback, defaults)
  }
}

export const outsourceDeliveryApi = {
  getSupplyInfo(orderId) {
    return executeRequest(
      () => http.get(`/entrust/material-supply/order/${orderId}`),
      '加载供料数据失败',
      { data: {} }
    )
  },

  createSupplyShipment(orderId, data) {
    return executeRequest(
      () => http.post(`/entrust/material-supply/order/${orderId}/ship`, data),
      '确认供料发货失败'
    )
  },

  listTasks(query = {}) {
    return executeRequest(
      () => http.get('/entrust/material-supply/warehouse-tasks', cleanQuery(query)),
      '加载委外发货明细失败',
      { rows: [], total: 0 }
    )
  },

  confirmShipped(data) {
    return executeRequest(
      () => http.post('/entrust/material-supply/warehouse-tasks/confirm-shipped', data),
      '确认委外发货失败'
    )
  },
}
