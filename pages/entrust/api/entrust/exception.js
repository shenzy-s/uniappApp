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

export const entrustExceptionApi = {
  async list(params = {}) {
    return ensureSuccess(
      await http.get('/production/exception/list', cleanQuery({ sourceType: 'outsourcing', ...params })),
      '加载委外异常失败'
    )
  },

  async report(data = {}) {
    return ensureSuccess(
      await http.post('/production/exception', { sourceType: 'outsourcing', ...data }),
      '上报委外异常失败'
    )
  },

  async update(data = {}) {
    return ensureSuccess(
      await http.post('/production/exception/update', data),
      '处理委外异常失败'
    )
  },

  async detail(id) {
    return ensureSuccess(
      await http.get(`/production/exception/${encodeURIComponent(id || '')}`),
      '加载委外异常详情失败'
    )
  }
}
