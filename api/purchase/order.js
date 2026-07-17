import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function text(value, fallback) {
  const normalized = value == null ? '' : String(value).trim()
  return normalized || fallback
}

function cleanQuery(query = {}) {
  const next = {}
  Object.keys(query || {}).forEach((key) => {
    const value = query[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') next[key] = value
  })
  return next
}

function success(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: text(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response,
  }
}

function failure(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: text(error?.message, fallback),
    ...defaults,
  }
}

async function requestSafe(executor, fallback, defaults = {}) {
  try {
    return success(await executor(), defaults)
  } catch (error) {
    return failure(error, fallback, defaults)
  }
}

export const purchaseOrderApi = {
  list(query = {}) {
    return requestSafe(
      () => http.get('/purchase/order/list', cleanQuery(query)),
      '加载采购订单列表失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return requestSafe(
      () => http.get(`/purchase/order/${encodeURIComponent(id)}`),
      '加载采购订单详情失败',
      { data: {} }
    )
  },

  detailList(orderId) {
    return requestSafe(
      () => http.get(`/purchase/order/detail/list/${encodeURIComponent(orderId)}`),
      '加载采购订单明细失败',
      { rows: [], data: [] }
    )
  },
}
