import { requestSupplierDeliveryExcel } from '../../../../utils/supplierDeliveryExport'
import { API_CODE_SUCCESS, BASE_URL, CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

export function normalizeSupplierPurchaseOrderId(value) {
  const text = value == null ? '' : String(value).trim()
  if (/^\d+$/.test(text)) return text
  const matched = text.match(/(?:erp-order-supplier|purchase-order|purchase_order|order):(\d+)(?::|$)/i)
  return matched?.[1] || ''
}

function supplierPurchaseOrderPath(id, suffix = '') {
  const orderId = normalizeSupplierPurchaseOrderId(id)
  if (!orderId) throw new Error('invalid supplier purchase order id')
  return `/supplier/purchase-order/${encodeURIComponent(orderId)}${suffix}`
}

function hasText(value) {
  return normalizeText(value).length > 0
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function parseJsonPayload(response) {
  if (typeof response !== 'string') return response
  const text = response.trim()
  if (!text) return response
  if (!text.startsWith('{') && !text.startsWith('[')) return response
  try {
    return JSON.parse(text)
  } catch (_error) {
    return response
  }
}

function successResponse(response, defaults = {}) {
  const payload = parseJsonPayload(response)
  if (Array.isArray(payload)) {
    return {
      code: API_CODE_SUCCESS,
      message: 'success',
      ...defaults,
      rows: payload,
      total: payload.length,
      data: payload,
    }
  }
  return {
    code: payload?.code ?? API_CODE_SUCCESS,
    message: messageText(payload?.msg || payload?.message, 'success'),
    ...defaults,
    ...payload,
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

function buildAgentQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }
  if (hasText(token)) {
    header['x-procurement-token'] = `Bearer ${token}`
  }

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
        const message = res.data?.detail || res.data?.message || res.data?.msg || `CAI_GOU request failed (${res.statusCode})`
        reject(new Error(String(message)))
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU network error'))
      },
    })
  })
}

function authHeader(extra = {}) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return hasText(token)
    ? { Accept: 'application/octet-stream', Authorization: `Bearer ${token}`, ...extra }
    : { Accept: 'application/octet-stream', ...extra }
}

function parsePayload(data) {
  if (typeof data !== 'string') return data || {}
  try {
    return JSON.parse(data)
  } catch {
    return { msg: data }
  }
}

function contentDispositionFilename(value) {
  const text = normalizeText(value)
  const utf8Match = text.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match) {
    try {
      return decodeURIComponent(utf8Match[1])
    } catch {}
  }
  const match = text.match(/filename="?([^";]+)"?/i)
  return match ? match[1] : ''
}

function canReadResponseHeader(url) {
  if (typeof window === 'undefined') return true
  try {
    return new URL(url, window.location.href).origin === window.location.origin
  } catch {
    return false
  }
}

function downloadResponseFileName(xhr, url) {
  if (!canReadResponseHeader(url)) return ''
  try {
    return contentDispositionFilename(xhr.getResponseHeader('content-disposition'))
  } catch {
    return ''
  }
}

function downloadFile(path, options = {}) {
  const url = path.startsWith('http') ? path : `${BASE_URL}${path}`
  const method = String(options.method || 'GET').toUpperCase()
  const fileName = options.fileName || `供应商订单_${Date.now()}.xlsx`

  if (typeof window !== 'undefined' && typeof XMLHttpRequest !== 'undefined') {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open(method, url, true)
      xhr.responseType = 'blob'
      const headers = authHeader()
      Object.keys(headers).forEach((key) => xhr.setRequestHeader(key, headers[key]))
      xhr.onload = async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const responseFileName = downloadResponseFileName(xhr, url)
          const tempFilePath = URL.createObjectURL(xhr.response)
          resolve({ tempFilePath, fileName: responseFileName || fileName, isObjectUrl: true })
          return
        }
        let message = `文件导出失败 (${xhr.status || 'unknown'})`
        try {
          const text = await xhr.response.text()
          const payload = parsePayload(text)
          message = payload?.msg || payload?.message || message
        } catch {}
        reject(new Error(message))
      }
      xhr.onerror = () => reject(new Error('文件导出失败'))
      xhr.send()
    })
  }

  if (method === 'GET' && typeof uni.downloadFile === 'function') {
    return new Promise((resolve, reject) => {
      uni.downloadFile({
        url,
        header: authHeader(),
        timeout: TIMEOUT,
        success: (res) => {
          if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300 && res.tempFilePath) {
            resolve({ tempFilePath: res.tempFilePath, fileName })
            return
          }
          reject(new Error(`文件导出失败 (${res.statusCode || 'unknown'})`))
        },
        fail: (error) => reject(new Error(error?.errMsg || '文件导出失败'))
      })
    })
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method,
      header: authHeader(),
      responseType: 'arraybuffer',
      timeout: TIMEOUT,
      success: (res) => {
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300 && res.data) {
          resolve({ data: res.data, fileName })
          return
        }
        reject(new Error(`文件导出失败 (${res.statusCode || 'unknown'})`))
      },
      fail: (error) => reject(new Error(error?.errMsg || '文件导出失败'))
    })
  })
}

export const supplierApi = {
  listSupplierBusinessTasks(query = {}) {
    return executeRequest(
      () => caigouRequest({
        url: `/api/procurement/supplier-orders${buildAgentQuery({
          scope: 'all',
          limit: 200,
          includeDetails: true,
          ...query,
        })}`,
      }),
      'load supplier business tasks failed',
      { rows: [], total: 0 }
    )
  },

  listPurchaseOrders(query = {}) {
    return executeRequest(
      () => http.get('/supplier/purchase-order/list', query),
      'load supplier purchase orders failed',
      { rows: [], total: 0 }
    )
  },

  getPurchaseOrder(id) {
    return executeRequest(
      () => http.get(supplierPurchaseOrderPath(id)),
      'load supplier purchase order detail failed',
      { data: null }
    )
  },

  downloadPurchaseOrder(id) {
    const orderId = normalizeSupplierPurchaseOrderId(id)
    if (!orderId) throw new Error('缺少采购订单标识，无法导出')
    return downloadFile(`${supplierPurchaseOrderPath(orderId, '/export')}?_t=${Date.now()}`, {
      method: 'GET',
      fileName: `供应商订单_${orderId}_${Date.now()}.xlsx`
    })
  },

  downloadDeliveryExport(deliveryId) {
    const id = normalizeText(deliveryId)
    if (!/^\d+$/.test(id) || Number(id) <= 0) throw new Error('缺少有效发货单编号，无法导出')
    return requestSupplierDeliveryExcel({
      url: `${BASE_URL}/supplier/delivery/${encodeURIComponent(id)}/export`,
      header: authHeader(),
      timeout: TIMEOUT,
      fileName: `发货单_${id}.xlsx`
    })
  },

  downloadPurchaseOrderDeliveryExport(id) {
    const orderId = normalizeSupplierPurchaseOrderId(id)
    if (!orderId) throw new Error('Missing purchase order id for delivery export')
    return downloadFile(supplierPurchaseOrderPath(orderId, '/delivery-export'), {
      method: 'GET',
      fileName: `supplier_delivery_${orderId}_${Date.now()}.xlsx`
    }).catch((error) => {
      if (/\(404\)/.test(String(error?.message || ''))) {
        throw new Error('服务端尚未更新发货记录导出接口，请发布后端服务后重试')
      }
      throw error
    })
  },

  listPurchaseOrderRejectReasons() {
    return executeRequest(
      () => http.get('/supplier/purchase-order/options/reject-reasons'),
      'load supplier purchase order reject reasons failed',
      { data: [] }
    )
  },

  acceptPurchaseOrder(id, data) {
    return executeRequest(
      () => http.put(supplierPurchaseOrderPath(id, '/accept'), data),
      'accept supplier purchase order failed'
    )
  },

  rejectPurchaseOrder(id, data) {
    return executeRequest(
      () => http.put(supplierPurchaseOrderPath(id, '/reject'), data),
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

  reportSupplierOrderException(orderSupplierId, data = {}) {
    if (!hasText(orderSupplierId)) {
      return Promise.resolve(failureResponse('缺少供应商订单绑定，无法提交异常上报'))
    }
    return executeRequest(
      () => caigouRequest({
        url: `/api/procurement/supplier-orders/${encodeURIComponent(orderSupplierId)}/exceptions`,
        method: 'POST',
        data,
        timeout: 120000
      }),
      '采购异常上报失败'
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

  listProcessConfirms(query = {}) {
    return executeRequest(
      () => http.get('/supplier-process-confirm/supplier/list', query),
      '加载加工状态确认失败',
      { rows: [], total: 0 }
    )
  },

  confirmProcess(data) {
    return executeRequest(
      () => http.post('/supplier-process-confirm/confirm', data),
      '提交加工状态确认失败'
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
