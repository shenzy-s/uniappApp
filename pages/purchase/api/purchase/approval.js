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

export const purchaseApprovalApi = {
  listTodo(query = {}) {
    return executeRequest(
      () => http.get('/purchase/approval/todo/list', cleanQuery(query)),
      '加载采购审批列表失败',
      { rows: [], total: 0 }
    )
  },

  taskDetail(taskId) {
    return executeRequest(
      () => http.get(`/purchase/approval/task/${encodeURIComponent(taskId)}`),
      '加载采购审批详情失败',
      { data: {} }
    )
  },

  requestDetail(requestId) {
    return executeRequest(
      () => http.get(`/purchase/approval/request/${encodeURIComponent(requestId)}`),
      '加载采购审批详情失败',
      { data: {} }
    )
  },

  approve(data) {
    return executeRequest(
      () => http.post('/purchase/approval/approve', data),
      '采购审批通过失败'
    )
  },

  reject(data) {
    return executeRequest(
      () => http.post('/purchase/approval/reject', data),
      '采购审批驳回失败'
    )
  },
}
