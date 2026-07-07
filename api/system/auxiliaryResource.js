import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res
  throw new Error(res.msg || res.message || fallbackMessage)
}

function sanitizeQuery(params) {
  const next = {}
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && value !== '') next[key] = value
  })
  return next
}

export const auxiliaryResourceApi = {
  async list(params) {
    return ensureSuccess(await http.get('/system/auxiliary-resource/list', sanitizeQuery(params)), '加载辅资源列表失败')
  },

  async get(id) {
    return ensureSuccess(await http.get(`/system/auxiliary-resource/${encodeURIComponent(id)}`), '加载辅资源详情失败')
  },

  async create(data) {
    return ensureSuccess(await http.post('/system/auxiliary-resource', data), '新增辅资源失败')
  },

  async update(data) {
    return ensureSuccess(await http.put('/system/auxiliary-resource', data), '修改辅资源失败')
  },

  async delete(id) {
    return ensureSuccess(await http.delete(`/system/auxiliary-resource/${encodeURIComponent(id)}`), '删除辅资源失败')
  },
}
