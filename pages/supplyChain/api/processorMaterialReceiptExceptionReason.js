import { http } from '../../../api/request'

function ok(res, fallback) {
  if (!res || (res.code != null && res.code !== 200)) throw new Error(res?.msg || res?.message || fallback)
  return res
}

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') result[key] = value
    return result
  }, {})
}

export const processorMaterialReceiptReasonApi = {
  async list(params = {}) { return ok(await http.get('/outsource/processor-material-receipt-exception-reasons', cleanQuery(params)), '加载收料异常原因失败') },
  async add(data) { return ok(await http.post('/outsource/processor-material-receipt-exception-reasons', data), '新增收料异常原因失败') },
  async update(id, data) { return ok(await http.put(`/outsource/processor-material-receipt-exception-reasons/${id}`, data), '修改收料异常原因失败') },
  async status(id, status) { return ok(await http.put(`/outsource/processor-material-receipt-exception-reasons/${id}/status`, { status }), '修改状态失败') },
  async remove(id) { return ok(await http.delete(`/outsource/processor-material-receipt-exception-reasons/${id}`), '删除收料异常原因失败') },
}
