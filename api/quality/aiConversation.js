import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { AI_ROLE_PROFILES } from '../../config/aiRoleProfiles'
import { roleHistoryApi } from '../ai/roleHistory'
import { http } from '../request'
import { inspectionApi } from './inspection'

const ROLE_CONTEXT = AI_ROLE_PROFILES.quality_user

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return path.startsWith('http') ? path : `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function reconcileDownloadHeaders() {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'x-client-surface': 'uniapp'
  }
  if (hasText(token)) {
    const authorization = `Bearer ${token}`
    header.Authorization = authorization
    header['x-procurement-token'] = authorization
    header['x-erp-token'] = authorization
    header['x-erp-authorization'] = authorization
  }
  return header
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
        const detail = res.data?.detail
        const message = detail?.message || detail || res.data?.message || res.data?.msg || `CAI_GOU 请求失败 (${res.statusCode})`
        const error = new Error(String(message))
        error.statusCode = res.statusCode
        error.code = detail?.code || res.data?.code || res.data?.errorCode || res.data?.error_code || null
        reject(error)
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

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => hasText(value))
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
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
      return failure(error, '创建品质人员工作台失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载品质人员工作台失败', { state: {} })
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}?itemLimit=200`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载品质人员待办失败')
    }
  },

  async listPendingQualityDispatch(limit = 50, includeArchived = false) {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100)
      const archivedQuery = includeArchived ? '&includeArchived=true' : ''
      const data = await http.get(`/system/repair/quality/pending?limit=${encodeURIComponent(String(safeLimit))}${archivedQuery}`)
      return success(data)
    } catch (error) {
      return failure(error, '品质分发待办读取失败', { data: [] })
    }
  },

  async getReconcileStatement(statementId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '读取品质对账明细失败')
    }
  },

  async getReconcileStatementDetailDocumentChain(statementId, detailId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}/details/${encodeURIComponent(String(detailId))}/document-chain`
      })
      return success(data)
    } catch (error) {
      return failure(error, '读取对账单据链失败')
    }
  },

  async downloadReconcileStatement(statementId) {
    try {
      const tempFilePath = await new Promise((resolve, reject) => {
        uni.downloadFile({
          url: caigouUrl(`/api/reconcile/statements/${encodeURIComponent(String(statementId))}/export`),
          header: reconcileDownloadHeaders(),
          timeout: 120000,
          success: (res) => {
            if (res.statusCode >= 200 && res.statusCode < 300 && res.tempFilePath) {
              resolve(res.tempFilePath)
              return
            }
            reject(new Error(`下载对账单失败 (${res.statusCode})`))
          },
          fail: (error) => reject(new Error(error.errMsg || '下载对账单失败'))
        })
      })
      await new Promise((resolve, reject) => {
        uni.openDocument({
          filePath: tempFilePath,
          showMenu: true,
          success: resolve,
          fail: (error) => reject(new Error(error.errMsg || '打开对账单失败'))
        })
      })
      return success({ tempFilePath })
    } catch (error) {
      return failure(error, '下载对账单失败')
    }
  },

  async saveReconcileStatementDetailReview(statementId, detailId, input = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}/details/${encodeURIComponent(String(detailId))}/review${buildQuery({ roleKey: ROLE_CONTEXT.key })}`,
        method: 'PUT',
        data: {
          businessRevision: input.businessRevision,
          reviewRole: 'quality',
          remark: input.remark?.trim() || undefined,
          confirmed: input.confirmed !== false
        }
      })
      return success(data)
    } catch (error) {
      return failure(error, '保存品质对账明细复核失败')
    }
  },

  async submitReconcileWorkflowTask(taskId, action, input = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/workflow/tasks/${encodeURIComponent(String(taskId))}/${encodeURIComponent(String(action))}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`,
        method: 'POST',
        data: {
          businessRevision: input.businessRevision,
          comment: input.comment?.trim() || undefined
        }
      })
      return success(data)
    } catch (error) {
      return failure(error, '提交品质对账审批失败')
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
    const taskId = input.taskId ?? input.task_id
    if (!hasText(taskId)) return failure(null, '质检任务缺少 ERP 任务 ID')
    try {
      const data = await caigouRequest({
        url: '/api/quality/actions/claim-inspection',
        method: 'POST',
        data: { taskId }
      })
      return success(data)
    } catch (error) {
      return failure(error, '领取质检任务失败')
    }
  },

  async submitQualityInspection(input = {}) {
    const taskId = input.taskId ?? input.task_id
    if (!hasText(taskId)) return failure(null, '质检任务缺少 ERP 任务 ID')
    const payload = Object.assign({}, input)
    delete payload.taskId
    delete payload.task_id
    return inspectionApi.submit(taskId, payload)
  }
}
