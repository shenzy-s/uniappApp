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

export const assemblyApi = {
  async projectList(params = {}) {
    return ensureSuccess(await http.get('/system/assembly/project/list', sanitizeQuery(params)), '加载组装校验列表失败')
  },

  async projectReadiness(projectId) {
    return ensureSuccess(await http.post(`/system/assembly/project/${encodeURIComponent(projectId || '')}/readiness`), '执行模具齐套校验失败')
  },

  async moldPartReadiness(moldId) {
    return ensureSuccess(await http.post(`/system/assembly/mold/${encodeURIComponent(moldId || '')}/part-readiness`), '执行零件齐套校验失败')
  },
}
