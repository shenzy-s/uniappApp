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

export const workflowApplicationApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/workflow/myApplication', sanitizeQuery(params)), '加载我的申请失败')
  },

  async detail(instanceId) {
    return ensureSuccess(await http.get(`/workflow/instance/${encodeURIComponent(instanceId)}`), '加载申请详情失败')
  },

  async cancel(instanceId) {
    return ensureSuccess(await http.post(`/workflow/cancel/${encodeURIComponent(instanceId)}`), '撤销申请失败')
  }
}
