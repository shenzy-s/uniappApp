import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../../../constants/app'

const ROLE_CONTEXT = {
  key: 'production_leader',
  label: '班组长',
  title: '班组长常驻会话'
}

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function readableMessage(value, fallback = '') {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value === 'string') return value.trim() || fallback
  if (Array.isArray(value)) return value.map(item => readableMessage(item)).filter(Boolean).join('; ') || fallback
  if (typeof value === 'object') {
    const nested = readableMessage(value.detail) || readableMessage(value.message) || readableMessage(value.msg) || readableMessage(value.error)
    if (nested) return nested
    try {
      return JSON.stringify(value)
    } catch (error) {
      return fallback
    }
  }
  return String(value)
}

function caigouErrorMessage(payload, fallback) {
  return readableMessage(payload?.detail)
    || readableMessage(payload?.message)
    || readableMessage(payload?.msg)
    || readableMessage(payload?.error)
    || readableMessage(payload, fallback)
    || fallback
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'x-client-surface': 'uniapp'
  }
  if (hasText(token)) {
    const authorization = `Bearer ${token}`
    header.Authorization = authorization
    header['x-procurement-token'] = authorization
    header['x-erp-token'] = authorization
    header['x-erp-authorization'] = authorization
  }

  return new Promise((resolve, reject) => {
    uni.request({
      url: caigouUrl(url),
      method,
      data,
      header,
      timeout,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        const error = new Error(caigouErrorMessage(res.data, `CAI_GOU 请求失败 (${res.statusCode})`))
        error.payload = res.data
        error.statusCode = res.statusCode
        reject(error)
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU 网络请求失败'))
      }
    })
  })
}

function success(data, defaults = {}) {
  return { code: 200, message: 'success', ...defaults, data }
}

function failure(error, fallback, defaults = {}) {
  return { code: 500, message: error?.message || fallback, data: error?.payload, ...defaults }
}

function normalizeState(response = {}) {
  return response.state || response.data?.state || {}
}

function normalizeList(response = {}) {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.data)) return response.data
  if (Array.isArray(response?.data?.items)) return response.data.items
  if (Array.isArray(response?.data?.tasks)) return response.data.tasks
  if (Array.isArray(response?.data?.queue)) return response.data.queue
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.tasks)) return response.tasks
  if (Array.isArray(response?.queue)) return response.queue
  return []
}

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

export const teamLeaderAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '班组长对话') {
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: ROLE_CONTEXT.key,
          roleContextLabel: ROLE_CONTEXT.label,
          roleContextTitle: ROLE_CONTEXT.title
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '创建班组长 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载班组长 AI 对话失败', { state: {} })
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载班组长待办失败')
    }
  },

  async listAgentTasks(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}${buildQuery({
          itemLimit: params.itemLimit || params.limit || params.pageSize || params.page_size
        })}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载班组长待办任务失败', { data: [] })
    }
  },

  async listSidebarSummaries() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载历史会话失败', { data: [] })
    }
  },

  async getSession(sessionId) {
    try {
      const data = await caigouRequest({ url: `/api/sessions/${encodeURIComponent(sessionId)}` })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载会话失败', { state: {} })
    }
  },

  async deleteSession(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}`,
        method: 'DELETE'
      })
      return success(data)
    } catch (error) {
      return failure(error, '删除会话失败')
    }
  },

  async sendMessage(sessionId, content, attachments = []) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
        method: 'POST',
        data: { content, attachments },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发送班组长 AI 消息失败')
    }
  }
}
