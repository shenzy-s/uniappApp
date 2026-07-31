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

export const designChangeApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/designChange/apply/list', sanitizeQuery(params)), '加载设变申请列表失败')
  },

  async get(id) {
    return ensureSuccess(await http.get(`/designChange/apply/${encodeURIComponent(id)}`), '加载设变申请详情失败')
  },

  async create(data) {
    return ensureSuccess(await http.post('/designChange/apply', data), '新增设变申请失败')
  },

  async update(data) {
    return ensureSuccess(await http.put('/designChange/apply', data), '修改设变申请失败')
  },

  async delete(ids) {
    return ensureSuccess(await http.delete(`/designChange/apply/${encodeURIComponent(ids)}`), '删除设变申请失败')
  },

  async submit(id) {
    return ensureSuccess(await http.post(`/designChange/apply/submit/${encodeURIComponent(id)}`), '提交评审失败')
  },

  async review(data) {
    return ensureSuccess(await http.post('/designChange/apply/review', data), '设变评审失败')
  },

  async confirm(data) {
    return ensureSuccess(await http.post('/designChange/apply/confirm', data), '设变确认失败')
  },

  async items(changeId) {
    return ensureSuccess(await http.get(`/designChange/apply/item/list/${encodeURIComponent(changeId)}`), '加载设变明细失败')
  },

  async executeItem(data) {
    return ensureSuccess(await http.post('/designChange/apply/item/execute', data), '执行设变明细失败')
  },

  async analyze(params = {}) {
    return ensureSuccess(await http.get('/designChange/apply/analyze', sanitizeQuery(params)), '设变影响分析失败')
  },

  async listContracts(params = {}) {
    return ensureSuccess(await http.get('/system/contract/list', sanitizeQuery(params)), '加载合同列表失败')
  }
}
