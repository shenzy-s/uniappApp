import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { designOrderApi } from './order'

const ROLE_CONTEXT = {
  key: 'design_user',
  label: '设计人员',
  title: '设计人员常驻会话'
}

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
  if (hasText(token)) {
    header['x-procurement-token'] = `Bearer ${token}`
    header['x-erp-token'] = `Bearer ${token}`
    header['x-erp-authorization'] = `Bearer ${token}`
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
        const message = res.data?.detail || res.data?.message || res.data?.msg || `CAI_GOU 请求失败 (${res.statusCode})`
        reject(new Error(String(message)))
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU 网络请求失败'))
      }
    })
  })
}

function caigouUploadFile({ url, filePath, name = 'file', formData = {}, timeout = 120000 }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json'
  }
  if (hasText(token)) {
    header['x-procurement-token'] = `Bearer ${token}`
  }

  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: caigouUrl(url),
      filePath,
      name,
      formData,
      header,
      timeout,
      success: (res) => {
        const statusCode = Number(res.statusCode || 0)
        let payload = res.data
        if (typeof payload === 'string') {
          try {
            payload = JSON.parse(payload)
          } catch (error) {
            payload = { message: payload }
          }
        }
        if (statusCode >= 200 && statusCode < 300) {
          resolve(payload)
          return
        }
        const message = payload?.detail || payload?.message || payload?.msg || `CAI_GOU 上传失败 (${statusCode})`
        reject(new Error(String(message)))
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU 文件上传失败'))
      }
    })
  })
}

function success(data, defaults = {}) {
  return {
    code: 200,
    message: 'success',
    ...defaults,
    data
  }
}

function failure(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: error?.message || fallback,
    ...defaults
  }
}

function normalizeState(response = {}) {
  return response.state || response.data?.state || {}
}

function normalizeList(response = {}) {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.data)) return response.data
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.data?.rows)) return response.data.rows
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.tasks)) return response.tasks
  return []
}

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

export const designAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async getErpContext() {
    try {
      const data = await caigouRequest({ url: '/api/auth/erp-context' })
      return success(data)
    } catch (error) {
      return failure(error, '加载 ERP 角色上下文失败')
    }
  },

  async createChatSession(title = '设计人员对话') {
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
      return failure(error, '创建设计人员 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载设计人员 AI 对话失败', { state: {} })
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载设计人员待办失败')
    }
  },

  async listProcurementRoleTodos(roleKey = ROLE_CONTEXT.key) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/role-todos?role_key=${encodeURIComponent(roleKey)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, 'ERP 业务待办读取失败', { data: [] })
    }
  },

  async getSession(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}?roleResident=${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载会话失败', { state: {} })
    }
  },

  async listSidebarSummaries() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '同步设计人员历史会话失败', { data: [] })
    }
  },

  async listDesignOrders(params = {}) {
    try {
      const data = await designOrderApi.list(params)
      return success(normalizeList(data.rows || data), { total: data.total ?? normalizeList(data.rows || data).length })
    } catch (error) {
      return failure(error, '设计订单读取失败', { data: [], total: 0 })
    }
  },

  async getDesignOrderDetail(requestId) {
    try {
      const data = await designOrderApi.detail(requestId)
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '设计订单详情读取失败', { data: {} })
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
        data: { content, displayContent: content, attachments, activeRoleKey: ROLE_CONTEXT.key },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发送设计人员 AI 消息失败')
    }
  },

  async parseDesignUpload(sessionId, filePath, sheetType = 'hardware', businessType = 'new_model') {
    try {
      const data = await caigouUploadFile({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/design-upload/parse`,
        filePath,
        formData: { sheetType, businessType },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '设计上传失败')
    }
  },

  async confirmDesignImport(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/design-import/confirm`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '设计采购申请提交失败')
    }
  }
}
