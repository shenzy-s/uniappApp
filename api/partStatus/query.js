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
  async dashboard() {
    return ensureSuccess(await http.get('/part-status/dashboard'), '加载多模具协同看板失败')
  },

  async remindDashboardApproval(taskId) {
    const id = String(taskId ?? '').trim()
    if (!id) throw new Error('缺少审批任务')
    return ensureSuccess(await http.post(`/part-status/dashboard/approvals/${encodeURIComponent(id)}/remind`), '发送催办失败')
  },

  async query(params = {}) {
    return ensureSuccess(await http.get('/part-status/query', normalizeQuery(params)), '加载零件状态失败')
  },

  async processing(params = {}) {
    return ensureSuccess(await http.get('/part-status/processing', normalizeQuery(params)), '加载加工进度失败')
  },
}
