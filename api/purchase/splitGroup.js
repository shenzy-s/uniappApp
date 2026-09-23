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
    if (value !== undefined && value !== null && String(value).trim() !== '') result[key] = value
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

export const purchaseSplitGroupApi = {
  list() {
    return executeRequest(
      () => http.get('/purchase/workbench/split/list'),
      '加载拆单分组列表失败',
      { data: [] }
    )
  },

  detail(requestId) {
    return executeRequest(
      () => http.get(`/purchase/workbench/split/${encodeURIComponent(requestId)}`),
      '加载拆单分组详情失败',
      { data: {} }
    )
  },

  claim(requestId, expectedVersion = 0) {
    return executeRequest(
      () => http.post(`/purchase/workbench/requests/${encodeURIComponent(requestId)}/claim`, {
        expectedVersion: Number(expectedVersion) || 0,
      }),
      '领取采购申请失败'
    )
  },

  confirm(data = {}) {
    return executeRequest(
      () => http.post('/purchase/workbench/split/confirm', data),
      '提交拆单分组失败'
    )
  },

  listReceiveSites(query = {}) {
    return executeRequest(
      () => http.get('/purchase/receiveSite/list', cleanQuery({ pageNum: 1, pageSize: 200, status: 'active', ...query })),
      '加载收货点失败',
      { rows: [], total: 0 }
    )
  },
}
