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

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).length > 0) {
      result[key] = value
    }
    return result
  }, {})
}

export const processorApi = {
  getProfile() {
    return executeRequest(
      () => http.get('/entrust/supplier/current/profile'),
      'load processor profile failed',
      { data: null }
    )
  },

  listInvitations(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/my-invitations', query),
      'load processor invitations failed',
      { data: [] }
    )
  },

  getInvitation(invitationId) {
    return executeRequest(
      () => http.get(`/entrust/inquiry/invitation/${encodeURIComponent(invitationId)}`),
      'load processor invitation failed',
      { data: null }
    )
  },

  saveDraftQuote(invitationId, data) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/invitation/${invitationId}/save-draft`, data),
      'save processor quote draft failed'
    )
  },

  submitQuote(invitationId, data) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/invitation/${invitationId}/quote`, {
        tax_included: true,
        ...data,
      }),
      'submit processor quote failed'
    )
  },

  declineInvitation(invitationId, data) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/invitation/${invitationId}/decline`, data),
      'decline processor invitation failed'
    )
  },

  listOrders() {
    return executeRequest(
      () => http.get('/entrust/inquiry/order/my-orders'),
      'load processor orders failed',
      { data: [] }
    )
  },

  getOrderAcceptContext(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/order/accept-context', cleanQuery({
        orderId: query.orderId || query.order_id,
        orderNo: query.orderNo || query.order_no,
      })),
      'load processor order accept context failed',
      { data: null }
    )
  },

  listOrderRejectReasons() {
    return executeRequest(
      () => http.get('/entrust/inquiry/order/options/reject-reasons'),
      'load order reject reasons failed',
      { data: [] }
    )
  },

  acceptOrder(orderId) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/order/${orderId}/accept`),
      'accept processor order failed'
    )
  },

  rejectOrder(orderId, reasonCode = '') {
    const query = queryString({ reasonCode })
    return executeRequest(
      () => http.post(`/entrust/inquiry/order/${orderId}/reject${query ? `?${query}` : ''}`),
      'reject processor order failed'
    )
  },

  respondFollowup(todoId, data) {
    return executeRequest(
      () => http.post(`/entrust/todo/${encodeURIComponent(todoId)}/respond-followup`, data),
      'reply processor follow-up failed'
    )
  },

  commitQuoteTime(invitationId, data) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/invitation/${encodeURIComponent(invitationId)}/quote-time-commitment`, data),
      'commit processor quote time failed'
    )
  },

  syncMaterialNotifications() {
    return executeRequest(
      () => http.post('/entrust/todo/sync-material-notifications'),
      'sync processor material notifications failed'
    )
  },

  listTodos(query = {}) {
    return executeRequest(
      () => http.get('/entrust/todo/list', cleanQuery({ status: 'pending', page_num: 1, page_size: 50, ...query })),
      'load processor todos failed',
      { rows: [], data: [] }
    )
  },

  listQualityDispatchTodos(limit = 50) {
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 50)
    return executeRequest(
      () => http.get(`/system/repair/quality/pending?limit=${encodeURIComponent(String(safeLimit))}&agentTodoScope=true`),
      'load quality dispatch todos failed',
      { rows: [], data: { rows: [] } }
    )
  },

  listOrderCenter(query = {}) {
    return executeRequest(
      () => http.get('/entrust/fulfillment/processor/order-center', cleanQuery({
        pageNum: 1,
        pageSize: 100,
        ...query,
      })),
      'load processor order center failed',
      { rows: [], data: [], total: 0 }
    )
  },

  listMaterialShipments(orderId) {
    return executeRequest(
      () => http.get('/entrust/fulfillment/material-shipment/list', { order_id: orderId }),
      'load material shipments failed',
      { data: [] }
    )
  },

  listMaterialReceiptExceptionReasons() {
    return executeRequest(
      () => http.get('/entrust/inquiry/order/options/material-receipt-exception-reasons'),
      'load material receipt exception reasons failed',
      { data: [] }
    )
  },

  confirmMaterialReceipt(shipmentId, data) {
    return executeRequest(
      () => http.post(`/entrust/fulfillment/material-shipment/${shipmentId}/confirm-receipt`, data),
      'confirm material receipt failed'
    )
  },

  getOrderParts(orderId) {
    return executeRequest(
      () => http.get(`/entrust/fulfillment/order/${orderId}/parts`),
      'load processor order parts failed',
      { data: [] }
    )
  },

  getProductShipmentContext() {
    return executeRequest(
      () => http.get('/entrust/fulfillment/processor/product-shipments/context'),
      'load processor product shipment context failed',
      { data: { orders: [], rows: [] } }
    )
  },

  createProductShipment(data) {
    return executeRequest(
      () => http.post('/entrust/fulfillment/product-shipment', data),
      'create product shipment failed'
    )
  },

  createProductShipmentBatch(data) {
    return executeRequest(
      () => http.post('/entrust/fulfillment/product-shipment/batch', data),
      'create processor product shipment batch failed'
    )
  },

  listProductShipments(orderId) {
    return executeRequest(
      () => http.get('/entrust/fulfillment/product-shipment/list', { order_id: orderId }),
      'load product shipments failed',
      { data: [] }
    )
  },

  listProgress(query = {}) {
    return executeRequest(
      () => http.get('/entrust/production/list', query),
      'load processor progress failed',
      { data: [] }
    )
  },

  reportProgress(data) {
    return executeRequest(
      () => http.post('/entrust/production/report', data),
      'report processor progress failed'
    )
  },

  batchReportProgress(data) {
    return executeRequest(
      () => http.post('/entrust/production/batch-report', data),
      'batch report processor progress failed'
    )
  },

  listDrawings(query = {}) {
    return executeRequest(
      () => http.get('/entrust/drawing/list', cleanQuery({ ...query, for_processor: true })),
      'load processor drawings failed',
      { data: [], rows: [], total: 0 }
    )
  },

  listDrawingMoldCodes(query = {}) {
    return executeRequest(
      () => http.get('/entrust/drawing/mold-codes', cleanQuery({ ...query, for_processor: true })),
      'load drawing mold codes failed',
      { data: [] }
    )
  },

  listDrawingPartCodes(query = {}) {
    return executeRequest(
      () => http.get('/entrust/drawing/part-codes', cleanQuery({ ...query, for_processor: true })),
      'load drawing part codes failed',
      { data: [] }
    )
  },

  listDrawingProjectOptions() {
    return executeRequest(
      () => http.get('/entrust/drawing/project-options'),
      'load drawing project options failed',
      { data: [] }
    )
  },

  listChatSessions() {
    return executeRequest(
      () => http.get('/entrust/chat/sessions'),
      'load processor chat sessions failed',
      { data: [] }
    )
  },

  listExceptions(query = {}) {
    return executeRequest(
      () => http.get('/entrust/exception/list', query),
      'load processor exceptions failed',
      { rows: [], total: 0 }
    )
  },
}

export function processorDrawingDownloadUrl(drawingId) {
  return `/entrust/drawing/download/${drawingId}`
}

export function processorDrawing3dDownloadUrl(drawingId) {
  return `/entrust/drawing/download-3d/${drawingId}`
}
