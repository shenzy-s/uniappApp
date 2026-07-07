import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
}

function cleanQuery(params = {}) {
  return Object.keys(params).reduce((result, key) => {
    const value = params[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      result[key] = value
    }
    return result
  }, {})
}

function successResponse(response, defaults = {}) {
  return {
    code: response?.code ?? API_CODE_SUCCESS,
    message: messageText(response?.msg || response?.message, 'success'),
    ...defaults,
    ...response,
  }
}

function failureResponse(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: messageText(error?.message, fallback),
    ...defaults,
  }
}

async function executeRequest(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return successResponse(response, defaults)
  } catch (error) {
    return failureResponse(error, fallback, defaults)
  }
}

export const purchaseReceiveSitePriorityApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/purchase/receiveSitePriority/list', cleanQuery(query)),
      '加载收货供应商失败',
      { rows: [], total: 0 }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/purchase/receiveSitePriority', data),
      '新增收货供应商失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/purchase/receiveSitePriority', data),
      '修改收货供应商失败'
    )
  },

  listReceiveSites(query = {}) {
    return executeRequest(
      () => http.get('/purchase/receiveSite/list', cleanQuery({ pageNum: 1, pageSize: 200, status: 'active', ...query })),
      '加载收货点失败',
      { rows: [], total: 0 }
    )
  },

  listSuppliers(query = {}) {
    return executeRequest(
      () => http.get('/master/supplier/list', cleanQuery({ pageSize: 1000, ...query })),
      '加载供应商失败',
      { rows: [], total: 0 }
    )
  },
}
