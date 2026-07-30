import { erpApiUrl, http } from '../request'

function endpoint(path) {
  return erpApiUrl(path)
}

export const manualDispatchApi = {
  getByOrder(orderId) {
    return http.get(endpoint(`/purchase/manual-dispatch/by-order/${encodeURIComponent(String(orderId))}`))
  },

  getSystemPrice(batchId, lineId, supplierId) {
    const query = `supplierId=${encodeURIComponent(String(supplierId))}`
    return http.get(endpoint(`/purchase/manual-dispatch/${encodeURIComponent(String(batchId))}/lines/${encodeURIComponent(String(lineId))}/system-price?${query}`))
  },

  listSuppliers() {
    return http.get(endpoint('/purchase/manual-dispatch/suppliers'))
  },

  getLaunchConfig() {
    return http.get(endpoint('/purchase/manual-dispatch/launch-config'))
  },

  claim(batchId, data) {
    return http.post(endpoint(`/purchase/manual-dispatch/${encodeURIComponent(String(batchId))}/claim`), data)
  },

  saveDraft(batchId, data) {
    return http.put(endpoint(`/purchase/manual-dispatch/${encodeURIComponent(String(batchId))}/draft`), data)
  },

  submit(batchId, data) {
    return http.post(endpoint(`/purchase/manual-dispatch/${encodeURIComponent(String(batchId))}/submit`), data)
  },
}
