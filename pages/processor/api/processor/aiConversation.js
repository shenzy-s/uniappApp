import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { AI_ROLE_PROFILES } from '../../config/aiRoleProfiles'
import { roleHistoryApi } from '../ai/roleHistory'

const ROLE_CONTEXT = AI_ROLE_PROFILES.processor

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function caigouHeaders(extra = {}) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'x-client-surface': 'uniapp',
    ...extra
  }
  if (hasText(token)) {
    header['x-procurement-token'] = `Bearer ${token}`
    header['x-erp-token'] = `Bearer ${token}`
    header['x-erp-authorization'] = `Bearer ${token}`
  }
  return header
}

function errorMessage(value, fallback) {
  if (value instanceof Error && hasText(value.message)) return String(value.message).trim()
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (Array.isArray(value)) {
    const messages = value.map((item) => errorMessage(item, '')).filter(Boolean)
    return messages.length ? messages.join('；') : fallback
  }
  if (value && typeof value === 'object') {
    const nested = value.message ?? value.msg ?? value.detail ?? value.error ?? value.errors
    if (nested !== undefined && nested !== value) return errorMessage(nested, fallback)
  }
  return fallback
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  return new Promise((resolve, reject) => {
    uni.request({
      url: caigouUrl(url),
      method,
      data,
      header: caigouHeaders(),
      timeout,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        reject(new Error(errorMessage(
          res.data?.detail ?? res.data?.message ?? res.data?.msg,
          `CAI_GOU 请求失败 (${res.statusCode})`
        )))
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU 网络请求失败'))
      }
    })
  })
}

function caigouUploadFile({ url, filePath, fileName = '', timeout = 120000 }) {
  const header = caigouHeaders({ Accept: 'application/json' })
  delete header['Content-Type']
  if (header['x-procurement-token']) header.Authorization = header['x-procurement-token']
  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: caigouUrl(url),
      filePath,
      name: 'file',
      formData: fileName ? { fileName } : {},
      header,
      timeout,
      success: (res) => {
        let payload = res.data
        if (typeof payload === 'string') {
          try {
            payload = JSON.parse(payload)
          } catch {
            payload = { message: payload }
          }
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(payload)
          return
        }
        reject(new Error(errorMessage(payload, `附件上传失败 (${res.statusCode})`)))
      },
      fail: (error) => reject(new Error(errorMessage(error, '附件上传失败')))
    })
  })
}

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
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
  if (Array.isArray(response?.data?.list)) return response.data.list
  if (Array.isArray(response?.data?.items)) return response.data.items
  if (Array.isArray(response?.data?.tasks)) return response.data.tasks
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.list)) return response.list
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.tasks)) return response.tasks
  return []
}

function roleNotificationUrl(action, sessionId, notificationId) {
  const params = []
  if (hasText(sessionId)) {
    params.push(`sessionId=${encodeURIComponent(String(sessionId))}`)
  }
  if (hasText(notificationId)) {
    params.push(`notificationId=${encodeURIComponent(String(notificationId))}`)
  }
  const query = params.length ? `?${params.join('&')}` : ''
  return `/api/role-notifications/${encodeURIComponent(ROLE_CONTEXT.key)}/${action}${query}`
}

export const processorAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '加工商对话') {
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
      return failure(error, '创建加工商 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载加工商 AI 对话失败', { state: {} })
    }
  },

  async markRoleNotificationRead(notificationId, sessionId) {
    try {
      const data = await caigouRequest({
        url: roleNotificationUrl('read', sessionId, notificationId),
        method: 'POST'
      })
      return success(data)
    } catch (error) {
      return failure(error, '加工商提醒标记已读失败')
    }
  },

  async clearRoleNotifications(sessionId) {
    try {
      const data = await caigouRequest({
        url: roleNotificationUrl('clear', sessionId),
        method: 'POST'
      })
      return success(data)
    } catch (error) {
      return failure(error, '加工商提醒清空失败')
    }
  },

  async getRoleQueueSummary(options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}${buildQuery({
          itemLimit: options.itemLimit || 200
        })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载加工商待办失败')
    }
  },

  async getReconcileStatement(statementId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(statementId)}${buildQuery({
          roleKey: ROLE_CONTEXT.key
        })}`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '加载对账单详情失败', { data: {} })
    }
  },

  async getReconcileContinuation(statementId, taskId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(statementId)}/continuation${buildQuery({
          taskId
        })}`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '读取对账续办状态失败', { data: {} })
    }
  },

  async getReconcileDocumentChain(statementId, detailId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(statementId)}/details/${encodeURIComponent(detailId)}/document-chain`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '加载单据链失败', { data: {} })
    }
  },

  async submitReconcileExternalAction(statementId, action, input = {}) {
    try {
      if (!['confirm', 'dispute'].includes(action)) throw new Error('不支持的对账动作')
      const requestData = {
        detailIds: Array.isArray(input.detailIds) ? input.detailIds : [],
        detailItems: Array.isArray(input.detailItems) ? input.detailItems : []
      }
      const reason = typeof input.reason === 'string' ? input.reason.trim() : ''
      if (action === 'dispute' && reason) requestData.reason = reason
      if (action === 'dispute' && ['statement', 'line'].includes(input.scope)) {
        requestData.scope = input.scope
      }
      if (action === 'dispute' && input.requestedFinalAmount !== undefined && input.requestedFinalAmount !== null) {
        requestData.requestedFinalAmount = input.requestedFinalAmount
      }
      if (action === 'dispute' && Array.isArray(input.attachmentRefs) && input.attachmentRefs.length) {
        requestData.attachmentRefs = input.attachmentRefs
      }
      if (Number.isInteger(Number(input.businessRevision)) && Number(input.businessRevision) > 0) {
        requestData.businessRevision = Number(input.businessRevision)
      }
      if (action === 'dispute' && hasText(input.idempotencyKey)) {
        requestData.idempotencyKey = String(input.idempotencyKey).trim()
      }
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(statementId)}/external/${encodeURIComponent(action)}`,
        method: 'POST',
        data: requestData
      })
      if (data && typeof data === 'object' && data.code !== undefined && Number(data.code) !== 200) {
        throw new Error(errorMessage(data.detail ?? data.message ?? data.msg, action === 'confirm' ? '确认对账失败' : '提交对账异议失败'))
      }
      return success(data?.data || data)
    } catch (error) {
      return failure(error, action === 'confirm' ? '确认对账失败' : '提交对账异议失败')
    }
  },

  async listArchivedReconcileStatements() {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements${buildQuery({
          archiveStatus: 'archived',
          pageNum: 1,
          pageSize: 200
        })}`
      })
      if (data && typeof data === 'object' && data.code !== undefined && Number(data.code) !== 200) {
        throw new Error(errorMessage(data.detail ?? data.message ?? data.msg, '加载已归档对账失败'))
      }
      const payload = data?.data || data || {}
      const rows = normalizeList(data)
      return success({
        rows,
        total: Number(data?.total ?? payload?.total ?? rows.length) || rows.length
      })
    } catch (error) {
      return failure(error, '加载已归档对账失败', { data: { rows: [], total: 0 } })
    }
  },

  async downloadReconcileStatement(statementId) {
    return new Promise((resolve, reject) => {
      uni.downloadFile({
        url: caigouUrl(`/api/reconcile/statements/${encodeURIComponent(statementId)}/export`),
        header: caigouHeaders({ Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        timeout: 120000,
        success: (res) => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(res)
            return
          }
          reject(new Error(`下载对账单失败 (${res.statusCode})`))
        },
        fail: (error) => reject(new Error(error.errMsg || '下载对账单失败'))
      })
    })
  },

  async uploadReconcileAttachment(filePath, fileName = '') {
    try {
      const data = await caigouUploadFile({
        url: '/common/upload',
        filePath,
        fileName
      })
      const payload = data?.data || data || {}
      const url = String(payload.fileName || payload.url || '').trim()
      if (!url) throw new Error('附件上传成功，但未返回文件地址')
      return success({
        name: fileName || String(payload.originalFilename || payload.original_filename || '附件'),
        url
      })
    } catch (error) {
      return failure(error, '异议附件上传失败', { data: {} })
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
        data: { content, attachments },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发送加工商 AI 消息失败')
    }
  }
}
