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
    if (value !== undefined && value !== null && value !== '') {
      next[key] = value
    }
  })
  return next
}

export const equipmentApi = {
  async list(params) {
    return ensureSuccess(await http.get('/system/equipment/list', sanitizeQuery(params)), '加载设备列表失败')
  },

  async get(id) {
    return ensureSuccess(await http.get(`/system/equipment/${encodeURIComponent(id)}`), '加载设备详情失败')
  },

  async create(data) {
    return ensureSuccess(await http.post('/system/equipment', data), '新增设备失败')
  },

  async update(data) {
    return ensureSuccess(await http.put('/system/equipment', data), '修改设备失败')
  },

  async delete(id) {
    return ensureSuccess(await http.delete(`/system/equipment/${encodeURIComponent(id)}`), '删除设备失败')
  }
}
