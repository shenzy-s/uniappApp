import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) {
    throw new Error(fallbackMessage)
  }

  if (res.code == null || res.code === 200) {
    return res
  }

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

export const operationApi = {
  async list(params) {
    return ensureSuccess(await http.get('/system/operation/list', sanitizeQuery(params)), '加载工序列表失败')
  },

  async get(id) {
    return ensureSuccess(await http.get(`/system/operation/${encodeURIComponent(id)}`), '加载工艺详情失败')
  },

  async create(data) {
    return ensureSuccess(await http.post('/system/operation', data), '新增工艺失败')
  },

  async update(data) {
    return ensureSuccess(await http.put('/system/operation', data), '修改工艺失败')
  },

  async delete(id) {
    return ensureSuccess(await http.delete(`/system/operation/${encodeURIComponent(id)}`), '删除工艺失败')
  }
}
