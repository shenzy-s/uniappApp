import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { designOrderApi } from './order'

const ROLE_CONTEXT = {
  key: 'design_manager',
  label: '设计主管',
  title: '设计主管常驻会话'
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
  if (Array.isArray(response?.data?.rows)) return response.data.rows
  if (Array.isArray(response?.data?.items)) return response.data.items
  if (Array.isArray(response?.data?.tasks)) return response.data.tasks
  if (Array.isArray(response?.rows)) return response.rows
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

export const designManagerAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async getErpContext() {
    try {
      const data = await caigouRequest({ url: '/api/auth/erp-context' })
      return success(data)
    } catch (error) {
      return failure(error, '加载 ERP 角色上下文失败')
    }
  },

  async createChatSession(title = '设计主管对话') {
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
      return failure(error, '创建设计主管 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载设计主管 AI 对话失败', { state: {} })
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载设计主管待办失败')
    }
  },

  async listAgentTasks(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/tasks${buildQuery(params)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载当前待办任务失败', { data: [] })
    }
  },

  async listProcurementTraces(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/traces${buildQuery(params)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '订单中心加载失败', { data: [] })
    }
  },

  async getSession(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}${buildQuery({ roleResident: ROLE_CONTEXT.key })}`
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
      return failure(error, '加载历史会话失败', { data: [] })
    }
  },

  async listProcurementRoleTodos(roleKey = ROLE_CONTEXT.key) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/role-todos${buildQuery({ role_key: roleKey })}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载 ERP 业务待办失败', { data: [] })
    }
  },

  async listDesignOrders(params = {}) {
    try {
      return await designOrderApi.list(params)
    } catch (error) {
      return failure(error, '加载设计订单失败', { data: [] })
    }
  },

  async getDesignOrderDetail(requestId) {
    try {
      return await designOrderApi.detail(requestId)
    } catch (error) {
      return failure(error, '加载设计订单详情失败', { data: null })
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
      return failure(error, '发送设计主管 AI 消息失败')
    }
  },

  async bootstrapApproval(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/bootstrap`,
        method: 'POST',
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '设计主管审批待办读取失败', { state: {} })
    }
  },

  async openApprovalDetail(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/detail`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '设计主管审批详情打开失败', { state: {} })
    }
  },

  async submitApprovalAction(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/action`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '设计主管审批提交失败', { state: {} })
    }
  }
}
