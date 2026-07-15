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

function uploadFile(url, filePath) {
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
    return downloadFile(this.exportByMoldUrl(params))
  },

  async launchOutsource(partId) {
    return ensureSuccess(await http.post(`/system/part/${encodeURIComponent(partId || '')}/launch-part-outsource`), '发起零件委外失败')
  },

  async batchLaunchOutsource(partIds = []) {
    return ensureSuccess(await http.post('/system/part/batch-launch-part-outsource', { partIds }), 'Batch launch outsource failed')
    /*
    return ensureSuccess(await http.post('/system/part/batch-launch-part-outsource', { partIds }), '批量发送委外失败')
    /*
    return ensureSuccess(await http.post('/system/part/batch-launch-part-outsource', { partIds }), '批量发送委外失败')
  },

    */
  },

  async recheck(partId) {
    return ensureSuccess(await http.post(`/system/part/${encodeURIComponent(partId || '')}/recheck`), '重新校验零件失败')
  },

  async operations(partId) {
    return ensureSuccess(await http.get(`/system/part/${encodeURIComponent(partId || '')}/operations`), '加载零件工序失败')
  },

  async ncProgramAttachments(partId) {
    return ensureSuccess(await http.get(`/system/part/${encodeURIComponent(partId || '')}/nc-program-attachments`), '加载NC附件失败')
  },

  async materialRequirementDetail(id) {
    return ensureSuccess(await http.get(`/system/materialRequirement/${encodeURIComponent(id || '')}`), 'Load material requirement detail failed')
  },

  async updateMaterialRequirement(data = {}) {
    return ensureSuccess(await http.put('/system/materialRequirement', data), 'Save material requirement failed')
  },

  async removeMaterialRequirement(id) {
    return ensureSuccess(await http.delete(`/system/materialRequirement/${encodeURIComponent(id || '')}`), 'Delete material requirement failed')
  },

  async materialRequirements(partId) {
    return ensureSuccess(await http.get(`/system/materialRequirement/part/${encodeURIComponent(partId || '')}`), 'Load material requirements failed')
    /*
    return ensureSuccess(await http.get(`/system/materialRequirement/part/${encodeURIComponent(partId || '')}`), '加载物料需求失败')
    */
  }
}
