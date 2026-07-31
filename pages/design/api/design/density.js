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

export const designDensityApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/design/density/list', cleanQuery(query)),
      '加载材质密度失败',
      { rows: [], total: 0 }
    )
  },

  detail(id) {
    return executeRequest(
      () => http.get(`/design/density/${encodeURIComponent(id)}`),
      '加载材质密度详情失败',
      { data: null }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/design/density', data),
      '新增材质密度失败'
    )
  },

  update(id, data) {
    return executeRequest(
      () => http.put(`/design/density/${encodeURIComponent(id)}`, data),
      '修改材质密度失败'
    )
  },

  remove(id) {
    return executeRequest(
      () => http.delete(`/design/density/${encodeURIComponent(id)}`),
      '删除材质密度失败'
    )
  },
}
