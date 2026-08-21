import { API_CODE_SUCCESS, BASE_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text || fallback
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
    code: Number(error?.code || error?.statusCode || 500),
    message: messageText(error?.message, fallback),
    ...defaults,
  }
}

function hasText(value) {
  return normalizeText(value).length > 0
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
  const fileName = options.fileName || `供应商报价明细_${Date.now()}.xlsx`

  if (typeof window !== 'undefined' && typeof XMLHttpRequest !== 'undefined') {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      xhr.open(method, url, true)
      xhr.responseType = 'blob'
      Object.entries(authHeader()).forEach(([key, value]) => xhr.setRequestHeader(key, value))
      xhr.onload = async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const responseFileName = downloadResponseFileName(xhr, url)
          resolve({ tempFilePath: URL.createObjectURL(xhr.response), fileName: responseFileName || fileName, isObjectUrl: true })
          return
        }
        let message = `文件导出失败 (${xhr.status || 'unknown'})`
        try {
          const payload = parsePayload(await xhr.response.text())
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

function normalizeTaskQuery(query = {}) {
  const pageNum = Math.max(Number(query.pageNum) || 1, 1)
  const pageSize = Math.min(Math.max(Number(query.pageSize) || 10, 1), 100)
  return { ...query, pageNum, pageSize }
}

export const supplierQuoteApi = {
  async listTasks(query = {}) {
    try {
      const response = await http.get('/supplier/quote-task/list', normalizeTaskQuery(query))
      return successResponse(response, { rows: [], total: 0 })
    } catch (error) {
      return failureResponse(error, '加载供应商报价任务失败', { rows: [], total: 0 })
    }
  },

  async listAllTasks(query = {}) {
    const pageSize = 100
    const first = await this.listTasks({ ...query, pageNum: 1, pageSize })
    if (Number(first?.code) !== API_CODE_SUCCESS) return first
    const firstRows = first.rows || first.data?.rows || []
    const total = Math.max(Number(first.total ?? first.data?.total) || firstRows.length, firstRows.length)
    if (firstRows.length >= total) return { ...first, rows: firstRows, total }

    const pageCount = Math.ceil(total / pageSize)
    const responses = await Promise.all(
      Array.from({ length: pageCount - 1 }, (_, index) =>
        this.listTasks({ ...query, pageNum: index + 2, pageSize })
      )
    )
    const failed = responses.find((response) => Number(response?.code) !== API_CODE_SUCCESS)
    if (failed) return failed
    const rows = responses.reduce(
      (result, response) => result.concat(response.rows || response.data?.rows || []),
      [...firstRows]
    )
    return { ...first, rows, total }
  },

  async submitTask(taskId, data) {
    try {
      const response = await http.post(`/supplier/quote-task/${encodeURIComponent(taskId)}/submit`, data)
      return successResponse(response)
    } catch (error) {
      return failureResponse(error, '提交供应商报价失败')
    }
  },

  downloadTaskDetail(taskId) {
    const id = normalizeText(taskId)
    if (!id) throw new Error('缺少报价任务标识，无法下载明细')
    return downloadFile(`/supplier/quote-task/${encodeURIComponent(id)}/export?_t=${Date.now()}`, {
      method: 'GET',
      fileName: `供应商报价明细_${id}_${Date.now()}.xlsx`
    })
  },
}
