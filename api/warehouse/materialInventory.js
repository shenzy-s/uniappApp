import { http } from '../request'

export const materialInventoryApi = {
  list(params) {
    return http.get('/material-inventory', params)
  },

  get(id) {
    return http.get(`/material-inventory/${id}`)
  },

  create(data) {
    return http.post('/material-inventory', data)
  },

  update(id, data) {
    return http.put(`/material-inventory/${id}`, data)
  },

  delete(id) {
    return http.delete(`/material-inventory/${id}`)
  },

  getTransactions(materialId, params) {
    return http.get(`/material-inventory/${materialId}/transactions`, params)
  }
}
