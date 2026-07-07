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

export const deptApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/system/dept/list', cleanQuery(query)),
      '加载部门列表失败',
      { data: [] }
    )
  },

  detail(deptId) {
    return executeRequest(
      () => http.get(`/system/dept/${encodeURIComponent(deptId)}`),
      '加载部门详情失败',
      { data: {} }
    )
  },

  listExcludeChild(deptId) {
    return executeRequest(
      () => http.get(`/system/dept/list/exclude/${encodeURIComponent(deptId)}`),
      '加载可选上级部门失败',
      { data: [] }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/system/dept', data),
      '新增部门失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/system/dept', data),
      '修改部门失败'
    )
  },

  remove(deptId) {
    return executeRequest(
      () => http.delete(`/system/dept/${encodeURIComponent(deptId)}`),
      '删除部门失败'
    )
  },
}
