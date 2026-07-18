import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function cleanQuery(query = {}) {
  return Object.fromEntries(Object.entries(query).filter(([, value]) => value !== '' && value !== null && value !== undefined))
}

async function execute(request, fallback, defaults = {}) {
  try {
    const response = await request()
    return { code: response?.code ?? API_CODE_SUCCESS, message: response?.msg || 'success', ...defaults, ...response }
  } catch (error) {
    return { code: 500, message: error?.message || fallback, ...defaults }
  }
}

export const inboundAllocationApi = {
  list(query = {}) {
    return execute(() => http.get('/inbound/allocation/list', cleanQuery(query)), '加载分配记录失败', { rows: [], total: 0 })
  },
  listInboundDetails(query = {}) {
    return execute(() => http.get('/material/inbound/detail/list', cleanQuery(query)), '加载待分配明细失败', { rows: [], total: 0 })
  },
  requirements(materialId, query = {}) {
    return execute(() => http.get(`/inbound/allocation/requirements/${encodeURIComponent(materialId || 0)}`, cleanQuery(query)), '加载目标需求失败', { rows: [] })
  },
  allocate(data) {
    return execute(() => http.post('/inbound/allocation/allocate', data), '入库分配失败')
  },
  releaseToFreeStock(data) {
    return execute(() => http.post('/inbound/allocation/free-stock', data), '转空闲料失败')
  },
}
