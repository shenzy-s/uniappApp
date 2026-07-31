import { BASE_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res
  throw new Error(res.msg || res.message || fallbackMessage)
}

function sanitizeQuery(params = {}) {
  const next = {}
  Object.keys(params).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') next[key] = value
  })
  return next
}

function buildUrl(path, params = {}) {
  const query = sanitizeQuery(params)
  const queryText = Object.keys(query).map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(query[key])}`).join('&')
  return `${BASE_URL}${path}${queryText ? `?${queryText}` : ''}`
}

function formBody(data = {}) {
  return Object.keys(data)
    .filter((key) => data[key] !== undefined && data[key] !== null && String(data[key]).trim() !== '')
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(data[key])}`)
    .join('&')
}

function authHeader(extra = {}) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token ? { Accept: 'application/json', Authorization: `Bearer ${token}`, ...extra } : { Accept: 'application/json', ...extra }
}

function parsePayload(data) {
  if (typeof data !== 'string') return data || {}
  try {
    return JSON.parse(data)
  } catch (error) {
    return { msg: data }
  }
}

function uploadFile(url, filePath, formData = {}) {
  if (typeof window !== 'undefined' && typeof XMLHttpRequest !== 'undefined' && typeof File !== 'undefined' && filePath instanceof File) {
    return new Promise((resolve, reject) => {
      const body = new FormData()
      body.append('file', filePath)
      Object.keys(formData || {}).forEach((key) => {
        if (formData[key] !== undefined && formData[key] !== null && String(formData[key]).trim() !== '') body.append(key, formData[key])
      })
      const xhr = new XMLHttpRequest()
      xhr.open('POST', buildUrl(url), true)
      const headers = authHeader()
      Object.keys(headers).forEach((key) => xhr.setRequestHeader(key, headers[key]))
      xhr.onload = () => {
        const payload = parsePayload(xhr.responseText)
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(ensureSuccess(payload, '文件上传失败'))
          } catch (error) {
            reject(error)
          }
          return
        }
        reject(new Error(payload?.msg || payload?.message || `文件上传失败 (${xhr.status})`))
      }
      xhr.onerror = () => reject(new Error('文件上传失败'))
      xhr.send(body)
    })
  }
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: buildUrl(url),
      filePath,
      name: 'file',
      formData,
      header: authHeader(),
      timeout: 60000,
      success: (res) => {
        const payload = parsePayload(res.data)
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300) {
          resolve(ensureSuccess(payload, '文件上传失败'))
          return
        }
        reject(new Error(payload?.msg || payload?.message || `文件上传失败 (${res.statusCode})`))
      },
      fail: (error) => reject(new Error(error?.errMsg || '文件上传失败'))
    })
  })
}

function downloadFile(url, options = {}) {
  const method = String(options.method || 'GET').toUpperCase()
  const data = options.data || {}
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
          const tempFilePath = URL.createObjectURL(xhr.response)
          resolve({ tempFilePath, fileName: options.fileName || `BOM导出_${Date.now()}.xlsx`, isObjectUrl: true })
          return
        }
        let message = `文件导出失败 (${xhr.status || 'unknown'})`
        try {
          const text = await xhr.response.text()
          const payload = parsePayload(text)
          message = payload?.msg || payload?.message || message
        } catch (error) {}
        reject(new Error(message))
      }
      xhr.onerror = () => reject(new Error('文件导出失败'))
      xhr.send(method === 'POST' ? formBody(data) : undefined)
    })
  }
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url,
      header: authHeader(),
      timeout: TIMEOUT,
      success: (res) => {
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300 && res.tempFilePath) {
          resolve(res)
          return
        }
        reject(new Error(`文件导出失败 (${res.statusCode || 'unknown'})`))
      },
      fail: (error) => reject(new Error(error?.errMsg || '文件导出失败'))
    })
  })
}

export const bomApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/system/bom/list', sanitizeQuery(params)), '加载BOM列表失败')
  },

  async detail(bomId) {
    return ensureSuccess(await http.get(`/system/bom/${encodeURIComponent(bomId || '')}`), '加载BOM详情失败')
  },

  async create(data = {}) {
    return ensureSuccess(await http.post('/system/bom', data), '新增BOM失败')
  },

  async update(data = {}) {
    return ensureSuccess(await http.put('/system/bom', data), '修改BOM失败')
  },

  async remove(bomId) {
    return ensureSuccess(await http.delete(`/system/bom/${encodeURIComponent(bomId)}`), '删除BOM失败')
  },

  async moldSummary(params = {}) {
    return ensureSuccess(await http.get('/system/bom/report/mold-summary', sanitizeQuery(params)), '加载模具汇总失败')
  },

  async materialSummary(params = {}) {
    return ensureSuccess(await http.get('/system/bom/report/material-summary', sanitizeQuery(params)), '加载物料汇总失败')
  },

  async purchaseProgress(params = {}) {
    return ensureSuccess(await http.get('/system/bom/report/purchase-progress', sanitizeQuery(params)), '加载采购跟踪失败')
  },

  async pendingPurchase(params = {}) {
    return ensureSuccess(await http.get('/system/bom/report/pending-purchase', sanitizeQuery(params)), '加载待采购BOM失败')
  },

  async materialRequirementList(params = {}) {
    return ensureSuccess(await http.get('/system/materialRequirement/list', sanitizeQuery(params)), '加载钢料需求失败')
  },

  exportByMoldUrl(params = {}) {
    return buildUrl('/system/bom/exportByMold', params)
  },

  async downloadExportByMold(params = {}) {
    return downloadFile(buildUrl('/system/bom/exportByMold'), { method: 'POST', data: params, fileName: `BOM导出_${Date.now()}.xlsx` })
  },

  async importByMold(filePath, moldId) {
    return uploadFile('/system/bom/importByMold', filePath, { moldId })
  }
}
