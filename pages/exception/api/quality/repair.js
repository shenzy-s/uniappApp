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

export const repairApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/system/repair/list', sanitizeQuery(params)), '加载整修单列表失败')
  },

  async get(id) {
    return ensureSuccess(await http.get(`/system/repair/${encodeURIComponent(id)}`), '加载整修单详情失败')
  },

  async flow(id) {
    return ensureSuccess(await http.get(`/system/repair/${encodeURIComponent(id)}/flow`), '加载整修流程失败')
  },

  async create(data) {
    return ensureSuccess(await http.post('/system/repair', data), '新增整修单失败')
  },

  async update(data) {
    return ensureSuccess(await http.put('/system/repair', data), '修改整修单失败')
  },

  async delete(ids) {
    return ensureSuccess(await http.delete(`/system/repair/${encodeURIComponent(ids)}`), '删除整修单失败')
  },

  async listProjects(params = {}) {
    return ensureSuccess(await http.get('/system/project/list', sanitizeQuery(params)), '加载项目列表失败')
  },

  async listMolds(params = {}) {
    return ensureSuccess(await http.get('/system/mold/list', sanitizeQuery(params)), '加载模具列表失败')
  },

  async listParts(params = {}) {
    return ensureSuccess(await http.get('/system/part/list', sanitizeQuery(params)), '加载零件列表失败')
  },

  async listDepartments(params = {}) {
    return ensureSuccess(await http.get('/system/dept/list', sanitizeQuery(params)), '加载部门列表失败')
  },

  async listUsers(params = {}) {
    return ensureSuccess(await http.get('/system/user/list', sanitizeQuery(params)), '加载用户列表失败')
  }
}
