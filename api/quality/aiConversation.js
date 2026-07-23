import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { AI_ROLE_PROFILES } from '../../config/aiRoleProfiles'
import { roleHistoryApi } from '../ai/roleHistory'
import { http } from '../request'

const ROLE_CONTEXT = AI_ROLE_PROFILES.quality_user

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
  return Array.isArray(response) ? response : response?.data || response?.items || response?.tasks || []
}

export const qualityAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '品质人员对话') {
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
      return failure(error, '创建品质人员 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载品质人员 AI 对话失败', { state: {} })
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载品质人员待办失败')
    }
  },

  async listPendingQualityDispatch(limit = 50) {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 50)
      const data = await http.get(`/system/repair/quality/pending?limit=${encodeURIComponent(String(safeLimit))}`)
      return success(data)
    } catch (error) {
      return failure(error, '品质分发待办读取失败', { data: [] })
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
    return roleHistoryApi.list(ROLE_CONTEXT.key)
  },

  archiveSession(sessionId, archived = true) {
    return roleHistoryApi.archive(sessionId, archived)
  },

  markSessionRead(sessionId) {
    return roleHistoryApi.markRead(sessionId)
  },

  async getEventSnapshot(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/events/snapshot`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '同步会话事件失败', { data: [] })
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
      return failure(error, '发送品质人员 AI 消息失败')
    }
  },

  async claimQualityInspection(input = {}) {
    try {
      const data = await caigouRequest({
        url: '/api/quality/actions/claim-inspection',
        method: 'POST',
        data: input,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '领取质检任务失败')
    }
  },

  async submitQualityInspection(input = {}) {
    try {
      const data = await caigouRequest({
        url: '/api/quality/actions/submit-inspection',
        method: 'POST',
        data: input,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '提交质检结果失败')
    }
  }
}
