import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

function toList(value) {
  if (Array.isArray(value)) return value
  if (!value || typeof value !== 'object') return []
  return toList(value.rows || value.items || value.data)
}

function queryString(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

function success(data) {
  return { code: API_CODE_SUCCESS, message: 'success', data }
}

function failure(error, fallback) {
  return { code: 500, message: error?.message || fallback, data: [] }
}

function isLegacyNotificationMissing(error) {
  const message = String(error?.message || '')
  return message.includes('/api/ai/agent-notification') &&
    (message.includes('Not Found') || message.includes('Request failed (404)'))
}

/**
 * 与管理端 Agent Notification 保持同一协议：通知按 role_resident 隔离，
 * 已读状态由 ERP 统一保存，不在客户端维护副本。
 */
export const agentNotificationApi = {
  async listUnread({ roleResident, limit = 30 } = {}) {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 30, 1), 50)
      const payload = await http.get(`/api/ai/agent-notification/list${queryString({
        since_id: 0,
        limit: safeLimit,
        role_resident: roleResident
      })}`, null, { service: 'erp' })
      if (Number.isFinite(Number(payload?.code)) && Number(payload.code) !== API_CODE_SUCCESS) {
        throw new Error(payload?.msg || payload?.message || '读取 AI 通知失败')
      }
      return success(toList(payload))
    } catch (error) {
      if (isLegacyNotificationMissing(error)) return success([])
      return failure(error, '读取 AI 通知失败')
    }
  },

  async markRead(notificationId) {
    try {
      const payload = await http.post(`/api/ai/agent-notification/${encodeURIComponent(notificationId)}/read`, null, { service: 'erp' })
      if (Number.isFinite(Number(payload?.code)) && Number(payload.code) !== API_CODE_SUCCESS) {
        throw new Error(payload?.msg || payload?.message || '通知标记已读失败')
      }
      return success(null)
    } catch (error) {
      if (isLegacyNotificationMissing(error)) return success(null)
      return failure(error, '通知标记已读失败')
    }
  },

  async markAllRead(roleResident) {
    try {
      const payload = await http.post(`/api/ai/agent-notification/read-all${queryString({
        role_resident: roleResident
      })}`, null, { service: 'erp' })
      if (Number.isFinite(Number(payload?.code)) && Number(payload.code) !== API_CODE_SUCCESS) {
        throw new Error(payload?.msg || payload?.message || '全部标记已读失败')
      }
      return success(null)
    } catch (error) {
      if (isLegacyNotificationMissing(error)) return success(null)
      return failure(error, '全部标记已读失败')
    }
  }
}
