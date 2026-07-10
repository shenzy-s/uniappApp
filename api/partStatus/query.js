import { http } from '../request'

function ensureSuccess(response, fallbackMessage) {
  if (response == null) throw new Error(fallbackMessage)
  if (response.code == null || Number(response.code) === 200) return response
  throw new Error(response.msg || response.message || fallbackMessage)
}

function normalizeQuery(query = {}) {
  const result = {}
  Object.entries(query).forEach(([key, value]) => {
    const text = String(value ?? '').trim()
    if (text) result[key] = text
  })
  return result
}

export const partStatusApi = {
  async query(params = {}) {
    return ensureSuccess(await http.get('/part-status/query', normalizeQuery(params)), '加载零件状态失败')
  },

  async processing(params = {}) {
    return ensureSuccess(await http.get('/part-status/processing', normalizeQuery(params)), '加载加工进度失败')
  },
}
