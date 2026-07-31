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

export const processDefinitionApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/workflow/process/list', sanitizeQuery(params)), '加载流程定义失败')
  },

  async get(id) {
    return ensureSuccess(await http.get(`/workflow/process/${encodeURIComponent(id)}`), '加载流程定义详情失败')
  },

  async create(data) {
    return ensureSuccess(await http.post('/workflow/process', data), '新增流程定义失败')
  },

  async update(data) {
    return ensureSuccess(await http.put('/workflow/process', data), '修改流程定义失败')
  },

  async delete(ids) {
    return ensureSuccess(await http.delete('/workflow/process', { ids }), '删除流程定义失败')
  },

  async listRoles(params = {}) {
    return ensureSuccess(await http.get('/system/role/list', sanitizeQuery(params)), '加载角色列表失败')
  },

  async listUsers(params = {}) {
    return ensureSuccess(await http.get('/system/user/list', sanitizeQuery(params)), '加载用户列表失败')
  }
}
