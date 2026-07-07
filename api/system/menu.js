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

export const menuApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/system/menu/list', cleanQuery(query)),
      '加载菜单列表失败',
      { data: [] }
    )
  },

  detail(menuId) {
    return executeRequest(
      () => http.get(`/system/menu/${encodeURIComponent(menuId)}`),
      '加载菜单详情失败',
      { data: {} }
    )
  },

  treeSelect() {
    return executeRequest(
      () => http.get('/system/menu/treeselect'),
      '加载上级菜单失败',
      { data: [] }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/system/menu', data),
      '新增菜单失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/system/menu', data),
      '修改菜单失败'
    )
  },

  remove(menuId) {
    return executeRequest(
      () => http.delete(`/system/menu/${encodeURIComponent(menuId)}`),
      '删除菜单失败'
    )
  },
}
