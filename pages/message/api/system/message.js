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

export const messageApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/system/message/list', sanitizeQuery(params)), '加载消息中心失败')
  },

  async detail(params = {}) {
    return ensureSuccess(await http.get('/system/message/detail', sanitizeQuery(params)), '加载消息详情失败')
  },

  async markRead(data = {}) {
    return ensureSuccess(await http.put('/system/message/read', data), '标记消息已读失败')
  },

  async markAllRead() {
    return ensureSuccess(await http.put('/system/message/readAll'), '全部已读失败')
  },

  async hardDelete(ids) {
    return ensureSuccess(await http.delete(`/system/message/hardDelete/${encodeURIComponent(ids)}`), '删除消息失败')
  }
}
