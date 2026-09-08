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

export const additionalProcessingFeeApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/purchase/additional-processing-fees', cleanQuery(query)),
      '加载额外加工费失败',
      { rows: [], total: 0 }
    )
  },

  listSupplierOptions() {
    return executeRequest(
      () => http.get('/purchase/additional-processing-fees/supplier-options'),
      '加载供应商失败',
      { data: [] }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/purchase/additional-processing-fees', data),
      '新增额外加工费失败'
    )
  },

  update(id, data) {
    return executeRequest(
      () => http.put(`/purchase/additional-processing-fees/${encodeURIComponent(id)}`, data),
      '修改额外加工费失败'
    )
  },

  remove(id) {
    return executeRequest(
      () => http.delete(`/purchase/additional-processing-fees/${encodeURIComponent(id)}`),
      '删除额外加工费失败'
    )
  },
}
