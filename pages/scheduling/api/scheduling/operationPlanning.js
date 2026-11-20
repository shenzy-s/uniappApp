import { schedulingHttp } from '../request'
import { API_CODE_SUCCESS } from '../../constants/app'

// Scheduling endpoints return either a bare payload or the ERP response envelope.
export function unwrapPlanningResponse(response) {
  const data = response?.data ?? response
  if (!data || (response?.code != null && Number(response.code) !== API_CODE_SUCCESS)
    || data.success === false || Number(data.code) >= 400 || data.error) {
    throw new Error(data?.message || data?.msg || data?.error || response?.msg || '排产操作失败')
  }
  return data
}

export const operationPlanningApi = {
  async history(reference) {
    return unwrapPlanningResponse(await schedulingHttp.get('/scheduling/api/dashboard/operation-reschedule-history/', { reference, limit: 50 }))
  },
  async scanStatus() {
    return unwrapPlanningResponse(await schedulingHttp.get('/scheduling/api/dashboard/alternate-resource-scan/'))
  },
  async runScan() {
    return unwrapPlanningResponse(await schedulingHttp.post('/scheduling/api/dashboard/alternate-resource-scan/run/', {}))
  },
  async saveReserve(payload) {
    return unwrapPlanningResponse(await schedulingHttp.post('/scheduling/api/order-scheduling/operation-reserve/', payload))
  },
  async adoptAlternate(payload) {
    return unwrapPlanningResponse(await schedulingHttp.post('/scheduling/api/machine-schedule/swap/', payload))
  },
}
