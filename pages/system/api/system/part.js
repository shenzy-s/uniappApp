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

function uploadFile(url, filePath) {
  if (typeof window !== 'undefined' && typeof XMLHttpRequest !== 'undefined' && typeof File !== 'undefined' && filePath instanceof File) {
    return new Promise((resolve, reject) => {
      const formData = new FormData()
      formData.append('file', filePath)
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
      xhr.send(formData)
    })
  }
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: buildUrl(url),
      filePath,
      name: 'file',
      header: authHeader(),
      timeout: 10 * 60 * 1000,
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
          resolve({ tempFilePath, fileName: options.fileName || `零件导出_${Date.now()}.xlsx`, isObjectUrl: true })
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

export const partApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/system/part/list', sanitizeQuery(params)), '加载零件列表失败')
  },

  async detail(partId) {
    return ensureSuccess(await http.get(`/system/part/${encodeURIComponent(partId || '')}`), '加载零件详情失败')
  },

  async create(data = {}) {
    return ensureSuccess(await http.post('/system/part', data), '新增零件失败')
  },

  async update(data = {}) {
    return ensureSuccess(await http.put('/system/part', data), '修改零件失败')
  },

  async remove(partId) {
    return ensureSuccess(await http.delete(`/system/part/${encodeURIComponent(partId)}`), '删除零件失败')
  },

  async importJson(filePath) {
    return uploadFile('/system/part/import-json', filePath)
  },

  exportByMoldUrl(params = {}) {
    return buildUrl('/system/part/exportByMold', params)
  },

  async downloadExportByMold(params = {}) {
    return downloadFile(buildUrl('/system/part/exportByMold'), { method: 'POST', data: params, fileName: `零件导出_${Date.now()}.xlsx` })
  },

  async launchOutsource(partId) {
    return ensureSuccess(await http.post(`/system/part/${encodeURIComponent(partId || '')}/launch-part-outsource`, {}), '发起零件委外失败')
  },

  async batchLaunchOutsource(partIds = []) {
    return ensureSuccess(await http.post('/system/part/batch-launch-part-outsource', { partIds }), '批量发送委外失败')
  },

  async recheck(partId) {
    return ensureSuccess(await http.post(`/system/part/${encodeURIComponent(partId || '')}/recheck`), '重校验零件失败')
  },

  async operations(partId) {
    return ensureSuccess(await http.get(`/system/part/${encodeURIComponent(partId || '')}/operations`), '加载零件工序失败')
  },

  async materialRequirements(partId) {
    return ensureSuccess(await http.get(`/system/materialRequirement/part/${encodeURIComponent(partId || '')}`), '加载钢料需求失败')
  },

  async ncProgramAttachments(partId) {
    return ensureSuccess(await http.get(`/system/part/${encodeURIComponent(partId || '')}/nc-program-attachments`), '加载NC程序附件失败')
  },

  ncProgramAttachmentDownloadUrl(partId, fileName) {
    return buildUrl(`/system/part/${encodeURIComponent(partId || '')}/nc-program-attachments/download`, { fileName })
  },

  async downloadNcProgramAttachment(partId, fileName) {
    return downloadFile(this.ncProgramAttachmentDownloadUrl(partId, fileName))
  }
}
