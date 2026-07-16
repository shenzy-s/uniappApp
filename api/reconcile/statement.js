import { BASE_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res
  throw new Error(res.msg || res.message || fallbackMessage)
}

function cleanQuery(params = {}) {
  const next = {}
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      next[key] = value
    }
  })
  return next
}

function buildUrl(path, params = {}) {
  const query = cleanQuery(params)
  const queryText = Object.keys(query)
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(query[key])}`)
    .join('&')
  return `${BASE_URL}${path}${queryText ? `?${queryText}` : ''}`
}

function authHeader() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token ? { Authorization: `Bearer ${token}` } : {}
}

function safeFileName(value, fallback = 'reconcile-statement.xlsx') {
  const text = String(value || '').trim() || fallback
  const normalized = text.endsWith('.xlsx') ? text : `${text}.xlsx`
  return normalized.replace(/[\\/:*?"<>|]/g, '_')
}

function saveArrayBufferAsFile(buffer, filename) {
  const fileName = safeFileName(filename)
  if (typeof window !== 'undefined' && typeof Blob !== 'undefined' && typeof document !== 'undefined') {
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    })
    const objectUrl = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = fileName
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(objectUrl)
    return Promise.resolve({ fileName })
  }

  if (typeof uni.getFileSystemManager === 'function' && typeof wx !== 'undefined' && wx.env?.USER_DATA_PATH) {
    const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`
    return new Promise((resolve, reject) => {
      uni.getFileSystemManager().writeFile({
        filePath,
        data: buffer,
        encoding: 'binary',
        success: () => {
          if (typeof uni.openDocument === 'function') {
            uni.openDocument({
              filePath,
              fileType: 'xlsx',
              showMenu: true,
              success: () => resolve({ filePath, fileName }),
              fail: () => resolve({ filePath, fileName })
            })
            return
          }
          resolve({ filePath, fileName })
        },
        fail: (error) => reject(new Error(error?.errMsg || '保存对账单文件失败'))
      })
    })
  }

  return Promise.resolve({ fileName, data: buffer })
}

function downloadFile(url, filename) {
  return new Promise((resolve, reject) => {
    uni.request({
      url,
      method: 'POST',
      data: {},
      header: authHeader(),
      responseType: 'arraybuffer',
      timeout: TIMEOUT,
      success: async (res) => {
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300 && res.data) {
          try {
            resolve(await saveArrayBufferAsFile(res.data, filename))
          } catch (error) {
            reject(error)
          }
          return
        }
        reject(new Error(`导出对账单失败 (${res.statusCode || 'unknown'})`))
      },
      fail: (error) => reject(new Error(error?.errMsg || '导出对账单失败'))
    })
  })
}

export const reconcileStatementApi = {
  async list(params = {}, supplierMode = false) {
    const url = supplierMode ? '/reconcile/statement/supplier/list' : '/reconcile/statement/list'
    return ensureSuccess(await http.get(url, cleanQuery(params)), '加载对账单失败')
  },

  async detail(statementId, supplierMode = false) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return ensureSuccess(await http.get(`${prefix}/${encodeURIComponent(statementId || '')}`), '加载对账明细失败')
  },

  async generate(data = {}) {
    return ensureSuccess(await http.post('/reconcile/statement/generate', data), '生成对账单失败')
  },

  async confirm(statementId) {
    return ensureSuccess(await http.put(`/reconcile/statement/supplier/${encodeURIComponent(statementId || '')}/confirm`), '确认对账单失败')
  },

  async cancel(statementId) {
    return ensureSuccess(await http.put(`/reconcile/statement/${encodeURIComponent(statementId || '')}/cancel`), '作废对账单失败')
  },

  exportUrl(statementId, supplierMode = false) {
    const prefix = supplierMode ? '/reconcile/statement/supplier' : '/reconcile/statement'
    return buildUrl(`${prefix}/${encodeURIComponent(statementId || '')}/export`)
  },

  async downloadExport(statementId, supplierMode = false, filename = '') {
    return downloadFile(this.exportUrl(statementId, supplierMode), filename)
  },
}
