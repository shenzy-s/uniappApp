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

export const materialBatchApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/material/batch/list', cleanQuery(query)),
      '加载物料批次失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return executeRequest(
      () => http.get(`/material/batch/${encodeURIComponent(id)}`),
      '加载物料批次详情失败',
      { data: {} }
    )
  },

  remove(ids) {
    return executeRequest(
      () => http.delete(`/material/batch/${encodeURIComponent(ids)}`),
      '删除物料批次失败'
    )
  },

  transferScrap(data) {
    return executeRequest(
      () => http.post('/material/scrap/transfer', data),
      '转闲置失败',
      { data: {} }
    )
  },
}
