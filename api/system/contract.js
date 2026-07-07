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
  const queryText = Object.keys(query)
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(query[key])}`)
    .join('&')
  return `${BASE_URL}${path}${queryText ? `?${queryText}` : ''}`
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
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: buildUrl(url),
      filePath,
      name: 'file',
      header: authHeader(),
      timeout: TIMEOUT,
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

function downloadFile(url) {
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

function resolveFilename(res) {
  return res?.data?.filename || res?.data?.fileName || res?.filename || res?.fileName || ''
}

export const contractApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/system/contract/list', sanitizeQuery(params)), '加载合同列表失败')
  },

  async detail(contractId) {
    return ensureSuccess(await http.get(`/system/contract/${encodeURIComponent(contractId || '')}`), '加载合同详情失败')
  },

  async create(data = {}) {
    return ensureSuccess(await http.post('/system/contract', data), '新增合同失败')
  },

  async update(data = {}) {
    return ensureSuccess(await http.put('/system/contract', data), '修改合同失败')
  },

  async remove(contractId) {
    return ensureSuccess(await http.delete(`/system/contract/${encodeURIComponent(contractId)}`), '删除合同失败')
  },

  exportUrl(params = {}) {
    return buildUrl('/system/contract/export', params)
  },

  async downloadExport(params = {}) {
    return downloadFile(this.exportUrl(params))
  },

  async uploadExcel(filePath) {
    return uploadFile('/system/contract/pdf/excel/upload', filePath)
  },

  async importExcel(filename, excelFilename = filename) {
    return ensureSuccess(
      await http.post(
        '/system/contract/pdf/excel/import',
        { filename, excel_filename: excelFilename },
        { header: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: TIMEOUT }
      ),
      '导入Excel失败'
    )
  },

  async uploadPdf(filePath) {
    return uploadFile('/system/contract/pdf/upload', filePath)
  },

  async processPdf(filename) {
    return ensureSuccess(
      await http.post('/system/contract/pdf/process', { filename }, { header: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: TIMEOUT }),
      '导入PDF失败'
    )
  },

  resolveImportFilename: resolveFilename
}
