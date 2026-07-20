import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { AI_ROLE_PROFILES } from '../../config/aiRoleProfiles'
import { http } from '../request'
import { roleHistoryApi } from '../ai/roleHistory'

const ROLE_CONTEXT = AI_ROLE_PROFILES.outsource_manager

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
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.data?.rows)) return response.data.rows
  if (Array.isArray(response?.items)) return response.items
  return []
}

export const outsourceAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '委外主管对话') {
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: ROLE_CONTEXT.key,
          roleContextLabel: ROLE_CONTEXT.label,
          roleContextTitle: `${ROLE_CONTEXT.label}长期对话`
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '创建委外 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载委外 AI 对话失败', { state: {} })
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载待办事项失败')
    }
  },

  async listOutsourceFlowTraces(params = {}) {
    try {
      const data = await http.get('/entrust/monitor/flow-traces', {
        q: String(params.q || '').trim() || undefined,
        limit: Number(params.limit) || 80
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '委外流程追踪加载失败', { data: [] })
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

  listSidebarSummaries() {
    return roleHistoryApi.list(ROLE_CONTEXT.key)
  },

  archiveSession(sessionId, archived = true) {
    return roleHistoryApi.archive(sessionId, archived)
  },

  markSessionRead(sessionId) {
    return roleHistoryApi.markRead(sessionId)
  },

  async sendMessage(sessionId, content, attachments = []) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
        method: 'POST',
        data: {
          content,
          displayContent: content,
          attachments,
          activeRoleKey: ROLE_CONTEXT.key
        },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发送委外 AI 消息失败')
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
      return failure(error, '委外下单审批待办读取失败', { state: {} })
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
      return failure(error, '委外下单审批详情打开失败', { state: {} })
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
      return failure(error, '委外下单审批提交失败', { state: {} })
    }
  },

  async confirmOutsourceAward(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/outsource/award/confirm`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '委外下单审批提交失败', { state: {} })
    }
  },

  async submitSchedulingAction(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/scheduling/actions`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '提交委外交互失败', { state: {} })
    }
  }
}
