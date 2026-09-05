import { http } from '../../../api/request'

function ok(res, fallback) {
  if (!res || (res.code != null && res.code !== 200)) throw new Error(res?.msg || res?.message || fallback)
  return res
}

export const processorRejectReasonApi = {
  async list(params = {}) { return ok(await http.get('/outsource/processor-order-reject-reasons', params), '加载拒单原因失败') },
  async add(data) { return ok(await http.post('/outsource/processor-order-reject-reasons', data), '新增拒单原因失败') },
  async update(id, data) { return ok(await http.put(`/outsource/processor-order-reject-reasons/${id}`, data), '修改拒单原因失败') },
  async status(id, status) { return ok(await http.put(`/outsource/processor-order-reject-reasons/${id}/status`, { status }), '修改状态失败') },
  async remove(id) { return ok(await http.delete(`/outsource/processor-order-reject-reasons/${id}`), '删除拒单原因失败') },
}
