import { BASE_URL, STORAGE_KEY_TOKEN } from '../../constants/app'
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

function buildUrl(path) {
  return `${BASE_URL}${path}`
}

function authHeader() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return token ? { Accept: 'application/json', Authorization: `Bearer ${token}` } : { Accept: 'application/json' }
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

export const moldApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/system/mold/list', sanitizeQuery(params)), '加载模具列表失败')
  },

  async detail(moldId) {
    return ensureSuccess(await http.get(`/system/mold/${encodeURIComponent(moldId || '')}`), '加载模具详情失败')
  },

  async create(data = {}) {
    return ensureSuccess(await http.post('/system/mold', data), '新增模具失败')
  },

  async update(data = {}) {
    return ensureSuccess(await http.put('/system/mold', data), '修改模具失败')
  },

  async remove(moldId) {
    return ensureSuccess(await http.delete(`/system/mold/${encodeURIComponent(moldId)}`), '删除模具失败')
  },

  async importZip(filePath, projectId) {
    const formData = {}
    if (projectId !== undefined && projectId !== null && String(projectId).trim() !== '') formData.project_id = projectId
    return uploadFile('/system/mold/import-zip', filePath, formData)
  },

  async importTask(taskId) {
    return ensureSuccess(await http.get(`/system/mold/import-task/${encodeURIComponent(taskId || '')}`), '加载导入任务失败')
  },

  async launchOutsource(moldId) {
    return ensureSuccess(await http.post(`/system/mold/${encodeURIComponent(moldId || '')}/launch-mold-outsource`, {}), '发起模具委外失败')
  }
}
