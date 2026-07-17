import { API_CODE_SUCCESS, BASE_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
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

function buildUrl(path) {
  return path.startsWith('http') ? path : `${BASE_URL}${path}`
}

function getAuthHeader() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token ? { Accept: 'application/octet-stream', Authorization: `Bearer ${token}` } : { Accept: 'application/octet-stream' }
}

function downloadFile(url) {
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url: buildUrl(url),
      header: getAuthHeader(),
      timeout: TIMEOUT,
      success: (res) => {
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300 && res.tempFilePath) {
          resolve(res)
          return
        }
        reject(new Error(`download failed (${res.statusCode || 'unknown'})`))
      },
      fail: (error) => reject(new Error(error?.errMsg || 'download failed')),
    })
  })
}

export const supplierApi = {
  listPurchaseOrders(query = {}) {
    return executeRequest(
      () => http.get('/supplier/purchase-order/list', query),
      'load supplier purchase orders failed',
      { rows: [], total: 0 }
    )
  },

  getPurchaseOrder(id) {
    return executeRequest(
      () => http.get(`/supplier/purchase-order/${id}`),
      'load supplier purchase order detail failed',
      { data: null }
    )
  },

  downloadPurchaseOrderDetail(id) {
    return downloadFile(`/supplier/purchase-order/${encodeURIComponent(id)}/export`)
  },

  acceptPurchaseOrder(id, data) {
    return executeRequest(
      () => http.put(`/supplier/purchase-order/${id}/accept`, data),
      'accept supplier purchase order failed'
    )
  },

  rejectPurchaseOrder(id, data) {
    return executeRequest(
      () => http.put(`/supplier/purchase-order/${id}/reject`, data),
      'reject supplier purchase order failed'
    )
  },

  updatePurchaseOrderProgress(detailId, data) {
    return executeRequest(
      () => http.put(`/supplier/purchase-order/detail/${detailId}/progress`, data),
      'update supplier purchase order progress failed'
    )
  },

  listDeliveries(query = {}) {
    return executeRequest(
      () => http.get('/supplier/delivery/list', query),
      'load supplier deliveries failed',
      { rows: [], total: 0 }
    )
  },

  getDelivery(id) {
    return executeRequest(
      () => http.get(`/supplier/delivery/${id}`),
      'load supplier delivery detail failed',
      { data: null }
    )
  },

  listAvailableDeliveryDetails(query = {}) {
    return executeRequest(
      () => http.get('/supplier/delivery/available-details', query),
      'load available supplier delivery details failed',
      { rows: [], total: 0 }
    )
  },

  listAvailableDeliveryDestinations(query = {}) {
    return executeRequest(
      () => http.get('/supplier/delivery/available-destinations', query),
      'load available supplier delivery destinations failed',
      { rows: [], total: 0 }
    )
  },

  listAvailableDeliveryPlans(query = {}) {
    return executeRequest(
      () => http.get('/supplier/delivery/available-plans', query),
      'load available supplier delivery plans failed',
      { rows: [], total: 0 }
    )
  },

  addDelivery(data) {
    return executeRequest(
      () => http.post('/supplier/delivery', data),
      'add supplier delivery failed'
    )
  },

  cancelDelivery(id) {
    return executeRequest(
      () => http.put(`/supplier/delivery/${id}/cancel`),
      'cancel supplier delivery failed'
    )
  },

  deleteDelivery(id) {
    return executeRequest(
      () => http.delete(`/supplier/delivery/${id}`),
      'delete supplier delivery failed'
    )
  },

  listInboundResults(query = {}) {
    return executeRequest(
      () => http.get('/supplier/inbound/list', query),
      'load supplier inbound results failed',
      { rows: [], total: 0 }
    )
  },

  listDeliveryExceptions(query = {}) {
    return executeRequest(
      () => http.get('/supplier/delivery-exception/list', query),
      'load supplier delivery exceptions failed',
      { rows: [], total: 0 }
    )
  },
}
