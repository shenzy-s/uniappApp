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
    return downloadFile(this.exportByMoldUrl(params))
  },

  async importByMold(filePath, moldId) {
    return uploadFile('/system/bom/importByMold', filePath, { moldId })
  }
}
