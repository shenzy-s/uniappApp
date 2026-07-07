import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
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

export const purchaseRequestApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/purchase/request/list', cleanQuery(query)),
      '加载采购申请列表失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return executeRequest(
      () => http.get(`/purchase/request/${encodeURIComponent(id)}`),
      '加载采购申请详情失败',
      { data: {} }
    )
  },

  detailList(query = {}) {
    return executeRequest(
      () => http.get('/purchase/request/detail/list', cleanQuery(query)),
      '加载采购申请明细失败',
      { rows: [], total: 0 }
    )
  },

  cancel(id) {
    return executeRequest(
      () => http.put(`/purchase/request/cancel/${encodeURIComponent(id)}`),
      '取消采购申请失败'
    )
  },

  remove(id) {
    return executeRequest(
      () => http.delete(`/purchase/request/${encodeURIComponent(id)}`),
      '删除采购申请失败'
    )
  },
}
