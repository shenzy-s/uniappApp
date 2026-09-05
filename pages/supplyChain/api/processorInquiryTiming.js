import { http } from '../../../api/request'

function ok(res, fallback) {
  if (!res || (res.code != null && res.code !== 200)) throw new Error(res?.msg || res?.message || fallback)
  return res
}

export const processorInquiryTimingApi = {
  async list(params = {}) { return ok(await http.get('/outsource/processor-inquiry-timings', params), '加载催报时长失败') },
  async add(data) { return ok(await http.post('/outsource/processor-inquiry-timings', data), '新增催报时长失败') },
  async update(id, data) { return ok(await http.put(`/outsource/processor-inquiry-timings/${id}`, data), '修改催报时长失败') },
  async status(id, status, supplierId) {
    const query = supplierId ? `?supplierId=${encodeURIComponent(supplierId)}` : ''
    return ok(await http.put(`/outsource/processor-inquiry-timings/${id || 0}/status${query}`, { status }), '修改状态失败')
  },
  async reset(supplierId) { return ok(await http.delete(`/outsource/processor-inquiry-timings/by-supplier/${supplierId}`), '恢复默认时长失败') },
}
