import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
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

function messageText(value, fallback) {
  const text = normalizeText(value)
  return text.length > 0 ? text : fallback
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

export const workshopVirtualApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/api/workshop/virtual-library/list', cleanQuery(query)),
      '加载车间临时库失败',
      { rows: [], total: 0 }
    )
  },

  listFlows(query = {}) {
    return executeRequest(
      () => http.get('/api/workshop/virtual-library/flow/list', cleanQuery(query)),
      '加载临时库流水失败',
      { rows: [], total: 0 }
    )
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(`/api/workshop/virtual-library/${encodeURIComponent(ids)}`),
      '删除临时库记录失败'
    )
  },
}
