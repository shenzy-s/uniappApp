import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res
  throw new Error(res.msg || res.message || fallbackMessage)
}

export const entrustCategoryMappingApi = {
  async list() {
    return ensureSuccess(await http.get('/entrust/category-mapping/list'), '加载分类映射失败')
  },

  async add(data = {}) {
    return ensureSuccess(await http.post('/entrust/category-mapping', data), '新增分类映射失败')
  },

  async update(id, data = {}) {
    return ensureSuccess(await http.put(`/entrust/category-mapping/${encodeURIComponent(id || '')}`, data), '修改分类映射失败')
  },

  async remove(id) {
    return ensureSuccess(await http.delete(`/entrust/category-mapping/${encodeURIComponent(id || '')}`), '删除分类映射失败')
  },

  async syncAll() {
    return ensureSuccess(await http.post('/entrust/category-mapping/sync-all'), '同步供应商能力失败')
  },

  async listProcessCodes() {
    return ensureSuccess(await http.get('/entrust/process/codes'), '加载工序代码失败')
  }
}
