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

export const entrustProjectApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/entrust/project/list', cleanQuery(params)), '加载委外项目失败')
  },

  async detail(projectId) {
    return ensureSuccess(await http.get(`/entrust/project/${encodeURIComponent(projectId || '')}`), '加载项目详情失败')
  },

  async remove(projectId) {
    return ensureSuccess(await http.delete(`/entrust/project/${encodeURIComponent(projectId || '')}`), '删除项目失败')
  },

  async submit(projectId) {
    return ensureSuccess(await http.post(`/entrust/project/${encodeURIComponent(projectId || '')}/submit`), '提交决策失败')
  },

  async listParts(projectId, params = {}) {
    return ensureSuccess(await http.get(`/entrust/project/${encodeURIComponent(projectId || '')}/parts`, cleanQuery(params)), '加载零件失败')
  },

  async refreshPartCost(projectId) {
    return ensureSuccess(await http.post(`/entrust/project/${encodeURIComponent(projectId || '')}/parts/refresh-cost`, {}, { timeout: 120000 }), '刷新成本核算价格失败')
  },

  async updatePart(partId, data = {}) {
    return ensureSuccess(await http.put(`/entrust/project/parts/${encodeURIComponent(partId || '')}`, data), '修改零件失败')
  },

  async matchResult(projectId) {
    return ensureSuccess(await http.get(`/entrust/project/${encodeURIComponent(projectId || '')}/match-result`), '加载候选加工商失败')
  },

  async batchInquiry(projectId, data = {}) {
    return ensureSuccess(
      await http.post(`/entrust/project/${encodeURIComponent(projectId || '')}/batch-inquiry`, data),
      '批量询价失败'
    )
  },

  async listProcessMethods() {
    return ensureSuccess(await http.get('/entrust/project/process-methods'), '加载工艺方法失败')
  }
}
