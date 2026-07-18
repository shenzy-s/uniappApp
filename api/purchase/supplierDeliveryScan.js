import { http } from '../request'

export function getSupplierDeliveryScanDetail(token, version) {
  const query = { token }
  if (version) query.version = version
  return http.get('/scan/supplier-delivery/detail', query)
}
