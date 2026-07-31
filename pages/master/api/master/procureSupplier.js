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

export const procureSupplierApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/master/supplier/list', cleanQuery(query)),
      '加载供应商列表失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return executeRequest(
      () => http.get(`/master/supplier/${encodeURIComponent(id)}`),
      '加载供应商详情失败',
      { data: {} }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/master/supplier', data),
      '新增供应商失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/master/supplier', data),
      '修改供应商失败'
    )
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(`/master/supplier/${encodeURIComponent(ids)}`),
      '删除供应商失败'
    )
  },

  toggle(id, status) {
    return executeRequest(
      () => http.put(`/master/supplier/${encodeURIComponent(id)}/toggle/${encodeURIComponent(status)}`),
      '更新供应商状态失败'
    )
  },
}
