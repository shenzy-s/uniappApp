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

function procurementFilters(query = {}) {
  const filters = {}
  const keyword = text(query.keyword || query.moldNo || query.mold_no, '')
  const orderNo = text(query.orderNo || query.order_no, '')
  if (keyword) filters.keyword = keyword
  if (orderNo) filters.orderNo = orderNo
  if (query.status !== undefined && query.status !== null && String(query.status) !== '') {
    filters.status = query.status
  }
  const confirmStatus = query.supplierConfirmStatus ?? query.supplier_confirm_status
  if (confirmStatus !== undefined && confirmStatus !== null && String(confirmStatus) !== '') {
    filters.supplierConfirmStatus = confirmStatus
  }
  return filters
}

function exceptionQueryBody(query = {}, intent = 'list_orders') {
  const pageNum = Math.max(1, Number(query.pageNum || query.page_num || 1) || 1)
  const pageSize = Math.max(1, Math.min(50, Number(query.pageSize || query.page_size || 20) || 20))
  return {
    intent,
    scope: 'current_user',
    question: text(query.orderNo || query.order_no || query.keyword || query.moldNo || query.mold_no, '采购订单异常查询'),
    filters: procurementFilters(query),
    pageNum,
    pageSize,
    readOnly: true,
    summaryOnly: false
  }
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

  exceptionContextList(query = {}) {
    return requestSafe(
      () => http.post('/api/ai/procurement/query', exceptionQueryBody(query)),
      '加载订单异常影响失败',
      { data: { orders: [], total: 0 } }
    )
  },

  exceptionContextDetail(order = {}) {
    const orderId = order.id ?? order.orderId ?? order.order_id
    const orderNo = order.orderNo ?? order.order_no
    return requestSafe(
      () => http.post('/api/ai/procurement/query', {
        ...exceptionQueryBody({ orderId, orderNo, pageNum: 1, pageSize: 1 }, 'order_detail'),
        filters: cleanQuery({ orderId, orderNo })
      }),
      '加载订单异常历史失败',
      { data: { orders: [], total: 0 } }
    )
  },
}
