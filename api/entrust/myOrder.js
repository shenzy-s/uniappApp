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

function queryString(params = {}) {
  return Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && String(params[key]).length > 0)
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
    .join('&')
}

function formBody(data = {}) {
  return Object.keys(data)
    .filter((key) => data[key] !== undefined && data[key] !== null && String(data[key]).trim() !== '')
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(data[key])}`)
    .join('&')
}

function authHeader(extra = {}) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token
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

function downloadFile(path, options = {}) {
  const url = path.startsWith('http') ? path : `${BASE_URL}${path}`
  const method = String(options.method || 'POST').toUpperCase()
  const data = options.data || {}
  const fileName = options.fileName || `委外工单_${Date.now()}.xlsx`

  if (typeof window !== 'undefined' && typeof XMLHttpRequest !== 'undefined') {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open(method, url, true)
      xhr.responseType = 'blob'
      const headers = method === 'POST'
        ? authHeader({ 'Content-Type': 'application/x-www-form-urlencoded' })
        : authHeader()
      Object.keys(headers).forEach((key) => xhr.setRequestHeader(key, headers[key]))
      xhr.onload = async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const responseFileName = contentDispositionFilename(xhr.getResponseHeader('content-disposition'))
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
      xhr.send(method === 'POST' ? formBody(data) : undefined)
    })
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method,
      data: method === 'POST' ? formBody(data) : data,
      header: method === 'POST'
        ? authHeader({ 'Content-Type': 'application/x-www-form-urlencoded' })
        : authHeader(),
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

export const entrustMyOrderApi = {
  listManagedOrders(query = {}) {
    return executeRequest(
      () => http.get('/entrust/inquiry/order/list', query),
      '加载委外工单失败',
      { rows: [], total: 0 }
    )
  },

  listOrders() {
    return executeRequest(
      () => http.get('/entrust/inquiry/order/my-orders'),
      '加载我的工单失败',
      { data: [] }
    )
  },

  acceptOrder(orderId) {
    return executeRequest(
      () => http.post(`/entrust/inquiry/order/${orderId}/accept`),
      '确认接单失败'
    )
  },

  rejectOrder(orderId, reasonCode = '') {
    const query = queryString({ reasonCode })
    return executeRequest(
      () => http.post(`/entrust/inquiry/order/${orderId}/reject${query ? `?${query}` : ''}`),
      '拒绝接单失败'
    )
  },

  getSupplyInfo(orderId) {
    return executeRequest(
      () => http.get(`/entrust/material-supply/order/${orderId}`),
      '加载供料数据失败',
      { data: {} }
    )
  },

  createSupplyShipment(orderId, data) {
    return executeRequest(
      () => http.post(`/entrust/material-supply/order/${orderId}/ship`, data),
      '供料发货失败'
    )
  },

  reconcileSupplyTasks(orderId) {
    return executeRequest(
      () => http.post(`/entrust/material-supply/order/${orderId}/reconcile`),
      '重新匹配供料失败',
      { data: {} }
    )
  },

  getCancelInfo(orderId) {
    return executeRequest(
      () => http.get(`/entrust/fulfillment/order/${orderId}/cancel-info`),
      '加载撤单信息失败',
      { data: {} }
    )
  },

  cancelOrder(orderId, data) {
    return executeRequest(
      () => http.post(`/entrust/fulfillment/order/${orderId}/cancel`, data),
      '撤单失败'
    )
  },

  confirmReturnReceived(orderId) {
    return executeRequest(
      () => http.post(`/entrust/fulfillment/order/${orderId}/confirm-return`),
      '确认退货到货失败',
      { data: {} }
    )
  },

  downloadExport(order = {}) {
    const id = order?.id
    if (!id) throw new Error('缺少工单ID，无法导出')
    const orderNo = normalizeText(order.orderNo || order.order_no) || `EO-${id}`
    return downloadFile('/system/outsourceOrder/exportByMold', {
      method: 'POST',
      data: {
        export_scope: 'selected',
        ids: id,
        page_num: 1,
        page_size: 1
      },
      fileName: `${orderNo}_委外工单.xlsx`
    })
  }
}
