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
      timeout: 120000,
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

export const projectApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/system/project/list', sanitizeQuery(params)), '加载项目列表失败')
  },

  async detail(projectId) {
    return ensureSuccess(await http.get(`/system/project/${encodeURIComponent(projectId || '')}`), '加载项目详情失败')
  },

  async create(data = {}) {
    return ensureSuccess(await http.post('/system/project', data), '新增项目失败')
  },

  async update(data = {}) {
    return ensureSuccess(await http.put('/system/project', data), '修改项目失败')
  },

  async remove(projectId) {
    return ensureSuccess(await http.delete(`/system/project/${encodeURIComponent(projectId)}`), '删除项目失败')
  },

  async nodes(projectId) {
    return ensureSuccess(await http.get(`/system/projectNode/project/${encodeURIComponent(projectId)}`), '加载项目节点失败')
  },

  async progress(projectId) {
    return ensureSuccess(await http.get(`/system/projectNode/progress/${encodeURIComponent(projectId)}`), '加载项目进度失败')
  },

  async addNode(data = {}) {
    return ensureSuccess(await http.post('/system/projectNode', data), '新增项目节点失败')
  },

  async updateNode(data = {}) {
    return ensureSuccess(await http.put('/system/projectNode', data), '修改项目节点失败')
  },

  async removeNode(nodeId) {
    return ensureSuccess(await http.delete(`/system/projectNode/${encodeURIComponent(nodeId)}`), '删除项目节点失败')
  },

  async molds(projectId) {
    return ensureSuccess(await http.get('/system/mold/list', { projectId, pageNum: 1, pageSize: 1000 }), '加载关联模具失败')
  },

  async moldDetail(moldId) {
    return ensureSuccess(await http.get(`/system/mold/${encodeURIComponent(moldId)}`), '加载模具详情失败')
  },

  async updateMold(data = {}) {
    return ensureSuccess(await http.put('/system/mold', data), '修改模具失败')
  },

  async removeMold(moldId) {
    return ensureSuccess(await http.delete(`/system/mold/${encodeURIComponent(moldId)}`), '删除模具失败')
  },

  async moldAmounts(projectId) {
    return ensureSuccess(await http.get(`/system/mold/amount/list/${encodeURIComponent(projectId)}`), '加载金额汇总失败')
  },

  async addMoldAmount(data = {}) {
    return ensureSuccess(await http.post('/system/mold/amount', data), '新增金额失败')
  },

  async updateMoldAmount(data = {}) {
    return ensureSuccess(await http.put('/system/mold/amount', data), '修改金额失败')
  },

  exportUrl(params = {}) {
    return buildUrl('/system/project/export', params)
  },

  async downloadExport(params = {}) {
    return downloadFile(this.exportUrl(params))
  },

  async importExcel(filePath) {
    return uploadFile('/system/project/import', filePath)
  }
}
