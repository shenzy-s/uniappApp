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

export const entrustArrivalConfirmApi = {
  list(params = {}) {
    return executeRequest(
      () => http.get('/entrust/arrival-confirm/list', cleanQuery(params)),
      '加载到货确认列表失败',
      { rows: [], total: 0 }
    )
  },

  suppliers() {
    return executeRequest(
      () => http.get('/entrust/arrival-confirm/suppliers'),
      '加载加工方列表失败',
      { data: [] }
    )
  },

  detail(shipmentId) {
    return executeRequest(
      () => http.get(`/entrust/arrival-confirm/${encodeURIComponent(shipmentId || '')}`),
      '加载到货确认详情失败',
      { data: null }
    )
  },

  confirmInbound(shipmentId, data = {}) {
    return executeRequest(
      () => http.post(
        `/entrust/arrival-confirm/${encodeURIComponent(shipmentId || '')}/confirm-inbound`,
        data
      ),
      '加工商入库确认提交失败',
      { data: null }
    )
  }
}
