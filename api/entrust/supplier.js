import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res
  throw new Error(res.msg || res.message || fallbackMessage)
}

function cleanQuery(params = {}) {
  const next = {}
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') next[key] = value
  })
  return next
}

export const entrustSupplierApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/entrust/supplier/list', cleanQuery(params)), '加载加工方列表失败')
  },

  async detail(id) {
    return ensureSuccess(await http.get(`/entrust/supplier/${encodeURIComponent(id || '')}`), '加载加工方详情失败')
  },

  async add(data = {}) {
    return ensureSuccess(await http.post('/entrust/supplier', data), '新增加工方失败')
  },

  async update(id, data = {}) {
    return ensureSuccess(await http.put(`/entrust/supplier/${encodeURIComponent(id || '')}`, data), '修改加工方失败')
  },

  async remove(id) {
    return ensureSuccess(await http.delete(`/entrust/supplier/${encodeURIComponent(id || '')}`), '删除加工方失败')
  },
}
