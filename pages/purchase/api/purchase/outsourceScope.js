import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'
import { roleConversationRequest } from '../ai/roleConversation'

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
  if (hasText(token)) header['x-procurement-token'] = `Bearer ${token}`

  return new Promise((resolve, reject) => {
    uni.request({
      url: caigouUrl(url),
      method,
      data,
      header,
      timeout,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        reject(new Error(String(res.data?.detail || res.data?.message || res.data?.msg || `委外采购请求失败 (${res.statusCode})`)))
      },
      fail: (error) => reject(new Error(error.errMsg || '委外采购网络请求失败'))
    })
  })
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.data?.rows)) return value.data.rows
  if (Array.isArray(value?.items)) return value.items
  return []
}

function normalizeData(value) {
  if (value && typeof value === 'object' && value.data && typeof value.data === 'object' && !Array.isArray(value.data)) {
    return value.data
  }
  return value && typeof value === 'object' ? value : {}
}

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (hasText(value)) result[key] = value
    return result
  }, {})
}

function responseRows(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.data?.rows)) return value.data.rows
  return []
}

async function optionalRequest(executor, fallback = null) {
  try {
    return await executor()
  } catch (_) {
    return fallback
  }
}

function success(data, defaults = {}) {
  return { code: 200, message: 'success', ...defaults, data }
}

function failure(error, fallback, defaults = {}) {
  return { code: 500, message: error?.message || fallback, ...defaults }
}

export const outsourceScopeApi = {
  async listOrderCenterTree(params = {}) {
    try {
      const search = [
        `roleKey=${encodeURIComponent(String(params.roleKey || 'purchase_user'))}`,
        `state=${encodeURIComponent(String(params.state || 'all'))}`,
        hasText(params.keyword) ? `keyword=${encodeURIComponent(String(params.keyword).trim())}` : ''
      ].filter(Boolean).join('&')
      const data = await roleConversationRequest({ url: `/api/outsource/sidebar-tree?${search}` })
      return success(normalizeData(data), { data: { molds: [], stats: {} } })
    } catch (error) {
      return failure(error, '委外订单树加载失败', { data: { molds: [], stats: {} } })
    }
  },

  async listFlowTraces(params = {}) {
    try {
      const query = String(params.q || '').trim()
      const limit = Math.min(80, Math.max(1, Number(params.limit) || 80))
      const search = [
        query ? `q=${encodeURIComponent(query)}` : '',
        `limit=${encodeURIComponent(String(limit))}`
      ].filter(Boolean).join('&')
      const data = await http.get(`/entrust/monitor/flow-traces?${search}`)
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '委外流程追踪加载失败', { data: [] })
    }
  },

  async loadOrderCenterDetail(row = {}) {
    try {
      const orderNo = String(row.orderNo || '').trim()
      const projectNo = String(row.projectNo || '').trim()
      const hintedOrderId = Number(row.orderId || row.trace?.orderId || row.trace?.order_id || 0) || null
      const hintedProjectId = Number(row.trace?.projectId || row.trace?.project_id || 0) || null
      const hintedInquiryId = Number(row.trace?.inquiryId || row.trace?.inquiry_id || 0) || null
      const orderPayload = await http.get('/entrust/inquiry/order/list', cleanQuery({
        pageNum: 1,
        pageSize: 5,
        orderNo: orderNo || null,
        projectNo: orderNo ? null : projectNo || null
      }))
      const orders = responseRows(orderPayload)
      const matchedOrder = orders.find((item) => orderNo && String(item?.order_no || item?.orderNo || '').trim() === orderNo)
        || orders.find((item) => hintedOrderId && Number(item?.id || item?.orderId || item?.order_id) === hintedOrderId)
        || orders[0]
        || {}
      const orderId = Number(matchedOrder.id || matchedOrder.orderId || matchedOrder.order_id || hintedOrderId || 0) || null
      const projectId = Number(matchedOrder.project_id || matchedOrder.projectId || hintedProjectId || 0) || null
      const inquiryId = Number(matchedOrder.request_id || matchedOrder.requestId || hintedInquiryId || 0) || null
      const operationMode = ['operation', 'process'].includes(String(row.outsourceType || '').trim().toLowerCase())
        || String(row.outsourceTypeLabel || '').includes('工序')
      const [partsPayload, projectPartsPayload, buyerQuotePayload] = await Promise.all([
        orderId
          ? optionalRequest(() => http.get(`/entrust/fulfillment/order/${encodeURIComponent(orderId)}/parts`), [])
          : Promise.resolve([]),
        projectId
          ? optionalRequest(() => http.get(`/entrust/project/${encodeURIComponent(projectId)}/parts`), [])
          : Promise.resolve([]),
        inquiryId && !operationMode
          ? optionalRequest(() => http.get(`/entrust/inquiry/${encodeURIComponent(inquiryId)}/buyer-quote`), {})
          : Promise.resolve({})
      ])
      return success({
        order: matchedOrder,
        parts: responseRows(partsPayload),
        projectParts: responseRows(projectPartsPayload),
        buyerQuote: normalizeData(buyerQuotePayload)
      })
    } catch (error) {
      return failure(error, '委外订单明细加载失败', {
        data: { order: {}, parts: [], projectParts: [], buyerQuote: {} }
      })
    }
  },

  async confirmAward(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/outsource/award/confirm`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: data?.state || data?.data?.state || {} })
    } catch (error) {
      return failure(error, '委外下单审批提交失败', { state: {} })
    }
  },

  async submitSchedulingAction(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/scheduling/actions`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: data?.state || data?.data?.state || {} })
    } catch (error) {
      return failure(error, '委外交互提交失败', { state: {} })
    }
  }
}
