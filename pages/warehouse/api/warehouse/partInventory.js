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

export const partInventoryApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/system/partInventory/list', cleanQuery(query)),
      '加载零件库存失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return executeRequest(
      () => http.get(`/system/partInventory/${encodeURIComponent(id)}`),
      '加载零件库存详情失败',
      { data: {} }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/system/partInventory', data),
      '新增零件库存失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/system/partInventory', data),
      '修改零件库存失败'
    )
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(`/system/partInventory/${encodeURIComponent(ids)}`),
      '删除零件库存失败'
    )
  },

  listSemiFinishedOutbound(query = {}) {
    return executeRequest(
      () => http.get('/warehouse/partInventory/semi-finished/outbound/list', cleanQuery(query)),
      '加载半成品出库单失败',
      { rows: [], total: 0 }
    )
  },

  getSemiFinishedOutbound(id) {
    return executeRequest(
      () => http.get(`/warehouse/partInventory/semi-finished/outbound/${encodeURIComponent(id)}`),
      '加载半成品出库单详情失败',
      { data: {} }
    )
  },

  createSemiFinishedOutbound(data) {
    return executeRequest(
      () => http.post('/warehouse/partInventory/semi-finished/outbound', data),
      '新增半成品出库单失败'
    )
  },

  confirmSemiFinishedOutbound(id) {
    return executeRequest(
      () => http.post(`/warehouse/partInventory/semi-finished/outbound/${encodeURIComponent(id)}/confirm`),
      '确认半成品出库单失败'
    )
  },

  retrySemiFinishedOutboundCallback(id) {
    return executeRequest(
      () => http.post(`/warehouse/partInventory/semi-finished/outbound/${encodeURIComponent(id)}/callback-retry`),
      '重试半成品出库单回调失败'
    )
  },
}
