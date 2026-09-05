import { http } from '../../../api/request'

function ok(res, fallback) {
  if (!res || (res.code != null && res.code !== 200)) throw new Error(res?.msg || res?.message || fallback)
  return res
}

export const processorInfoApi = {
  async list(params = {}) { return ok(await http.get('/supply-chain/processor-info/processors', params), '加载加工方失败') },
  async self() { return ok(await http.get('/supply-chain/processor-info/self'), '加载我的加工方信息失败') },
  async detail(id) { return ok(await http.get(`/supply-chain/processor-info/${id}`), '加载加工方详情失败') },
  async add(data) { return ok(await http.post('/supply-chain/processor-info/processors', data), '新增加工方失败') },
  async update(id, data) { return ok(await http.put(`/supply-chain/processor-info/processors/${id}`, data), '修改加工方失败') },
  async status(id, status) { return ok(await http.put(`/supply-chain/processor-info/processors/${id}/status`, { status }), '修改状态失败') },
  async remove(id) { return ok(await http.delete(`/supply-chain/processor-info/processors/${id}`), '删除加工方失败') },
  async saveProcessPrices(id, items) { return ok(await http.put(`/supply-chain/processor-info/${id}/process-prices`, { items }), '保存工序报价失败') },
  async deleteProcessPrice(id, priceId) { return ok(await http.delete(`/supply-chain/processor-info/${id}/process-prices/${priceId}`), '删除工序报价失败') },
  async saveMaterialPrices(id, items) { return ok(await http.put(`/supply-chain/processor-info/${id}/material-prices`, { items }), '保存材质报价失败') },
  async deleteMaterialPrice(id, priceId) { return ok(await http.delete(`/supply-chain/processor-info/${id}/material-prices/${priceId}`), '删除材质报价失败') },
}
