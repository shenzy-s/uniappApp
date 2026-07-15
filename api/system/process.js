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

export const processApi = {
  async list(params) {
    return ensureSuccess(await http.get('/system/process/list', sanitizeQuery(params)), '加载工序列表失败')
  },

  async get(id) {
    return ensureSuccess(await http.get(`/system/process/${encodeURIComponent(id)}`), '加载工序详情失败')
  },

  async create(data) {
    return ensureSuccess(await http.post('/system/process', data), '新增工序失败')
  },

  async update(data) {
    return ensureSuccess(await http.put('/system/process', data), '修改工序失败')
  },

  async delete(id) {
    return ensureSuccess(await http.delete(`/system/process/${encodeURIComponent(id)}`), '删除工序失败')
  },

  async operations(id) {
    return ensureSuccess(await http.get(`/system/process/${encodeURIComponent(id)}/operations`), '加载工艺路线失败')
  },

  async updateOperations(id, data = []) {
    return ensureSuccess(await http.put(`/system/process/${encodeURIComponent(id)}/operations`, data), 'Save process operations failed')
  },
}
