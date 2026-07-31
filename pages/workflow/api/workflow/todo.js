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

export const workflowTodoApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/workflow/myTodo', sanitizeQuery(params)), '加载我的待办失败')
  },

  async detail(instanceId) {
    return ensureSuccess(await http.get(`/workflow/instance/${encodeURIComponent(instanceId)}`), '加载流程详情失败')
  },

  async records(instanceId) {
    return ensureSuccess(await http.get(`/workflow/records/${encodeURIComponent(instanceId)}`), '加载审批记录失败')
  },

  async approve(data = {}) {
    return ensureSuccess(await http.post('/workflow/approve', data), '提交审批失败')
  }
}
