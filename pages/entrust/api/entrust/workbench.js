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

export const entrustWorkbenchApi = {
  async listProjects(params = {}) {
    return ensureSuccess(await http.get('/entrust/project/list', cleanQuery(params)), '加载委外项目失败')
  },

  async listInquiries(params = {}) {
    return ensureSuccess(await http.get('/entrust/inquiry/list', cleanQuery(params)), '加载委外询价失败')
  },

  async listChatSessions() {
    return ensureSuccess(await http.get('/entrust/chat/sessions'), '加载委外会话失败')
  },

  async listExceptions(params = {}) {
    return ensureSuccess(await http.get('/entrust/exception/list', cleanQuery(params)), '加载委外异常失败')
  }
}
