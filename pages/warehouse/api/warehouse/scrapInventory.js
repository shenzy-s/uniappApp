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

export const scrapInventoryApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/material/scrap/list', cleanQuery(query)),
      '加载闲置库存失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return executeRequest(
      () => http.get(`/material/scrap/${encodeURIComponent(id)}`),
      '加载闲置库存详情失败',
      { data: {} }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/material/scrap', data),
      '新增闲置库存失败'
    )
  },

  update(id, data) {
    return executeRequest(
      () => http.put(`/material/scrap/${encodeURIComponent(id)}`, data),
      '修改闲置库存失败'
    )
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(`/material/scrap/${encodeURIComponent(ids)}`),
      '删除闲置库存失败'
    )
  },

  listFlows(query = {}) {
    return executeRequest(
      () => http.get('/material/scrap/flow/list', cleanQuery(query)),
      '加载闲置库存流水失败',
      { rows: [], total: 0 }
    )
  },
}
