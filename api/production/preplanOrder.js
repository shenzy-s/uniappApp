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
    if (value !== undefined && value !== null && value !== '') next[key] = value
  })
  return next
}

export const preplanOrderApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/production/preplanOrder/list', sanitizeQuery(params)), '加载预排产工单失败')
  },

  async candidates(params = {}) {
    return ensureSuccess(await http.get('/production/preplanOrder/candidates', sanitizeQuery(params)), '加载候选零件失败')
  },

  async generate(data) {
    return ensureSuccess(await http.post('/production/preplanOrder/generate', data), '生成预排产工单失败')
  },

  async sync(id) {
    return ensureSuccess(await http.post(`/production/preplanOrder/sync/${encodeURIComponent(id)}`), '同步预排产工单失败')
  },

  async discard(id, data = {}) {
    return ensureSuccess(await http.post(`/production/preplanOrder/discard/${encodeURIComponent(id)}`, data), '废弃预排产工单失败')
  },

  async convert(id) {
    return ensureSuccess(await http.post('/production/preplanOrder/convert', { ids: [id] }), '转正式工单失败')
  },

  async convertBatch(data = {}) {
    return ensureSuccess(await http.post('/production/preplanOrder/convert', data), '转正式工单失败')
  },
}
