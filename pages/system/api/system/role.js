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

export const roleApi = {
  list(query = {}) {
    return executeRequest(
      () => http.get('/system/role/list', cleanQuery(query)),
      '加载角色列表失败',
      { rows: [], total: 0 }
    )
  },

  detail(roleId) {
    return executeRequest(
      () => http.get(`/system/role/${encodeURIComponent(roleId)}`),
      '加载角色详情失败',
      { data: {} }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/system/role', data),
      '新增角色失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/system/role', data),
      '修改角色失败'
    )
  },

  remove(roleIds) {
    return executeRequest(
      () => http.delete(`/system/role/${encodeURIComponent(roleIds)}`),
      '删除角色失败'
    )
  },

  changeStatus(roleId, status) {
    return executeRequest(
      () => http.put('/system/role/changeStatus', { roleId, status }),
      '修改角色状态失败'
    )
  },

  dataScope(data) {
    return executeRequest(
      () => http.put('/system/role/dataScope', data),
      '修改数据权限失败'
    )
  },

  menuTree() {
    return executeRequest(
      () => http.get('/system/menu/treeselect'),
      '加载菜单树失败',
      { data: [] }
    )
  },

  roleMenuTree(roleId) {
    return executeRequest(
      () => http.get(`/system/menu/roleMenuTreeselect/${encodeURIComponent(roleId)}`),
      '加载角色菜单权限失败',
      { menus: [], checkedKeys: [] }
    )
  },

  deptTree(roleId) {
    return executeRequest(
      () => http.get(`/system/role/deptTree/${encodeURIComponent(roleId)}`),
      '加载角色数据权限失败',
      { depts: [], checkedKeys: [] }
    )
  },
}
