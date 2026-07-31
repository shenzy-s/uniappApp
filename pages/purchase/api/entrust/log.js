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

function cleanQuery(params = {}) {
  const next = {}
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') next[key] = value
  })
  return next
}

export const entrustLogApi = {
  recordClientMigrationEvent(payload = {}) {
    return executeRequest(
      () => http.post('/entrust/log/client-event', payload, { timeout: 1500 }),
      '记录客户端迁移事件失败'
    )
  },

  list(params = {}) {
    return executeRequest(
      () => http.get('/entrust/log/list', cleanQuery(params)),
      '加载委外操作日志失败',
      { rows: [], total: 0 }
    )
  },

  orderLogs(orderId) {
    return executeRequest(
      () => http.get(`/entrust/log/order/${orderId}`),
      '加载工单操作日志失败',
      { data: [] }
    )
  },
}
