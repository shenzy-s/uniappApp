import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

const AUTH_REQUEST_TIMEOUT = 20 * 1000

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

function queryString(params = {}) {
  const query = cleanQuery(params)
  const text = Object.keys(query)
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(query[key])}`)
    .join('&')
  return text ? `?${text}` : ''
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

export const userApi = {
  login(username, password, code, uuid) {
    const data = {
      username,
      password
    }
    if (code) {
      data.code = code
    }
    if (uuid) {
      data.uuid = uuid
    }

    return http.post('/login', data, {
      timeout: AUTH_REQUEST_TIMEOUT,
      header: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    })
  },

  logout() {
    return http.post('/logout')
  },

  register(data) {
    return http.post('/register', data)
  },

  getProfile() {
    return http.get('/getInfo', null, { timeout: AUTH_REQUEST_TIMEOUT })
  },

  getUserProfile() {
    return http.get('/system/user/profile')
  },

  updateProfile(data) {
    return http.put('/system/user/profile', data)
  },

  changePassword(data) {
    return http.put('/system/user/profile/updatePwd', data)
  },

  checkLoginStatus() {
    return http.get('/getInfo', null, { timeout: AUTH_REQUEST_TIMEOUT })
  },

  getRouters() {
    return http.get('/getRouters')
  },

  getCodeImg() {
    return http.get('/captchaImage', null, { timeout: AUTH_REQUEST_TIMEOUT })
  },

  list(query = {}) {
    return executeRequest(
      () => http.get('/system/user/list', cleanQuery(query)),
      '加载用户列表失败',
      { rows: [], total: 0 }
    )
  },

  detail(userId = '') {
    return executeRequest(
      () => http.get(`/system/user/${encodeURIComponent(userId || '')}`),
      '加载用户详情失败',
      { data: {}, posts: [], roles: [], postIds: [], roleIds: [] }
    )
  },

  add(data) {
    return executeRequest(
      () => http.post('/system/user', data),
      '新增用户失败'
    )
  },

  update(data) {
    return executeRequest(
      () => http.put('/system/user', data),
      '修改用户失败'
    )
  },

  remove(userIds) {
    return executeRequest(
      () => http.delete(`/system/user/${encodeURIComponent(userIds)}`),
      '删除用户失败'
    )
  },

  resetPassword(userId, password) {
    return executeRequest(
      () => http.put('/system/user/resetPwd', { userId, password }),
      '重置密码失败'
    )
  },

  changeStatus(userId, status) {
    return executeRequest(
      () => http.put('/system/user/changeStatus', { userId, status }),
      '修改用户状态失败'
    )
  },

  deptTree() {
    return executeRequest(
      () => http.get('/system/user/deptTree'),
      '加载部门树失败',
      { data: [] }
    )
  },

  authRole(userId = '') {
    return executeRequest(
      () => http.get(`/system/user/authRole/${encodeURIComponent(userId || '')}`),
      '加载授权角色失败',
      { user: {}, roles: [] }
    )
  },

  updateAuthRole(data = {}) {
    return executeRequest(
      () => http.put(`/system/user/authRole${queryString(data)}`),
      '保存授权角色失败'
    )
  },

  listWorkTime(userId) {
    return executeRequest(
      () => http.get(`/system/userWorkTime/byUser/${encodeURIComponent(userId)}`),
      '加载工作时间失败',
      { data: [] }
    )
  },

  addWorkTime(data) {
    return executeRequest(
      () => http.post('/system/userWorkTime', data),
      '新增工作时间失败'
    )
  },

  updateWorkTime(data) {
    return executeRequest(
      () => http.put('/system/userWorkTime', data),
      '修改工作时间失败'
    )
  },

  removeWorkTime(ids) {
    return executeRequest(
      () => http.delete(`/system/userWorkTime/${encodeURIComponent(ids)}`),
      '删除工作时间失败'
    )
  },
}
