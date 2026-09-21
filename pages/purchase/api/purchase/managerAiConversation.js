import {
  API_CODE_TOKEN_EXPIRED,
  CAIGOU_API_URL,
  STORAGE_KEY_TOKEN,
  STORAGE_KEY_USER_INFO,
  TIMEOUT
} from '../../constants/app'
import { normalizeReconcileCandidateRows } from './managerAiConversationAdapter'

const ROLE_CONTEXT = {
  key: 'purchase_manager',
  label: '采购主管',
  title: '采购主管常驻会话'
}
let authRedirecting = false

function handleExpiredSession() {
  uni.removeStorageSync(STORAGE_KEY_TOKEN)
  uni.removeStorageSync(STORAGE_KEY_USER_INFO)
  if (authRedirecting) return
  authRedirecting = true
  uni.redirectTo({
    url: '/pages/login/login',
    complete: () => {
      setTimeout(() => { authRedirecting = false }, 1000)
    }
  })
}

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
        if (res.statusCode === API_CODE_TOKEN_EXPIRED) handleExpiredSession()
        const detail = res.data?.detail
        const message = detail?.message || detail || res.data?.message || res.data?.msg || `CAI_GOU 请求失败 (${res.statusCode})`
        const error = new Error(String(message))
        error.statusCode = res.statusCode
        error.code = detail?.code || res.data?.code || res.data?.errorCode || res.data?.error_code || (res.statusCode === API_CODE_TOKEN_EXPIRED ? 'ERP_APPROVAL_UNAUTHORIZED' : res.statusCode === 403 ? 'ERP_APPROVAL_FORBIDDEN' : null)
        reject(error)
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU 网络请求失败'))
      }
    })
  })
}

function success(data, defaults = {}) {
  const semanticCode = data?.errorCode || data?.error_code || data?.data?.errorCode || data?.data?.error_code
  if (semanticCode === 'ERP_APPROVAL_UNAUTHORIZED') handleExpiredSession()
  return {
    code: 200,
    message: 'success',
    ...defaults,
    data
  }
}

function failure(error, fallback, defaults = {}) {
  if (error?.code === 'ERP_APPROVAL_UNAUTHORIZED') handleExpiredSession()
  return {
    code: Number(error?.statusCode || 500),
    errorCode: error?.code || null,
    message: error?.message || fallback,
    ...defaults
  }
}

function normalizeState(response = {}) {
  return response.state || response.data?.state || {}
}

function normalizeList(response = {}) {
  if (Array.isArray(response)) return response
  const payload = response?.data
  if (Array.isArray(payload)) return payload
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.tasks)) return response.tasks
  if (Array.isArray(payload?.items)) return payload.items
  if (Array.isArray(payload?.tasks)) return payload.tasks
  if (Array.isArray(payload?.rows)) return payload.rows
  return Array.isArray(response?.rows) ? response.rows : []
}

function normalizeApprovalAgentResponse(data = {}) {
  const rawState = data?.data?.approvalState || data?.data?.approval_state
  if (!rawState || typeof rawState !== 'object' || Array.isArray(rawState)) {
    return success(data, { state: {} })
  }
  const rows = normalizeList(rawState.rows)
  const approvalState = {
    ...rawState,
    source: 'erp_workflow',
    rows,
    total: rows.length
  }
  return success(data, { state: { approvalState } })
}

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

export const purchaseManagerAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '采购主管对话', options = {}) {
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: ROLE_CONTEXT.key,
          roleContextLabel: ROLE_CONTEXT.label,
          roleContextTitle: options.roleContextTitle || ROLE_CONTEXT.title,
          conversationKind: options.conversationKind || undefined,
          procurementContext: options.procurementContext || undefined
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '创建采购主管工作台失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载采购主管工作台失败', { state: {} })
    }
  },

  async getRoleQueueSummary(itemLimit = 100) {
    try {
      const safeLimit = Math.min(Math.max(Number(itemLimit) || 100, 1), 200)
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}${buildQuery({ itemLimit: safeLimit })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载采购主管待办失败')
    }
  },

  async listApprovalHistory(limit = 50) {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 200)
      const data = await caigouRequest({
        url: `/api/sessions/approval-history/${encodeURIComponent(ROLE_CONTEXT.key)}${buildQuery({ limit: safeLimit })}`
      })
      const payload = data?.data || data || {}
      return success({
        items: normalizeList(payload.items || payload),
        roleKey: payload.roleKey || payload.role_key || ROLE_CONTEXT.key
      })
    } catch (error) {
      return failure(error, '读取采购主管已处理审批记录失败', { data: { items: [] } })
    }
  },

  async listAiTodos() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}?itemLimit=200`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载采购主管 AI 待办失败', { data: { items: [] } })
    }
  },

  async getReconcileLaunchBootstrap(forceRefresh = false) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/launch-bootstrap${buildQuery({ refresh: forceRefresh || undefined })}`
      })
      const payload = data?.data || data || {}
      return success({
        ...payload,
        candidates: normalizeReconcileCandidateRows(payload.candidates)
      })
    } catch (error) {
      return failure(error, '读取对账发起数据失败', { data: {} })
    }
  },

  async listReconcileCandidates(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/candidates${buildQuery(params)}`
      })
      const payload = data?.data || data || {}
      return success({
        rows: normalizeReconcileCandidateRows(Array.isArray(payload.rows) ? payload.rows : payload),
        total: Number(payload.total || data?.total || 0)
      })
    } catch (error) {
      return failure(error, '读取未对账明细失败', { data: { rows: [], total: 0 } })
    }
  },

  async listReconcileStatements(status = 'active') {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements${buildQuery({
          archiveStatus: status === 'archived' ? 'archived' : 'in_progress',
          pageNum: 1,
          pageSize: 200
        })}`
      })
      const payload = data?.data || data || {}
      return success({
        rows: Array.isArray(payload.rows) ? payload.rows : normalizeList(payload),
        total: Number(payload.total || data?.total || 0)
      })
    } catch (error) {
      return failure(error, status === 'archived' ? '读取已归档对账单失败' : '读取进行中对账单失败', { data: [] })
    }
  },

  async previewReconcileSelection(input = {}) {
    try {
      const response = await caigouRequest({
        url: '/api/reconcile/preview',
        method: 'POST',
        data: input,
        timeout: 120000
      })
      return success(response)
    } catch (error) {
      return failure(error, '对账预览失败')
    }
  },

  async generateReconcileSelection(input = {}) {
    try {
      const response = await caigouRequest({
        url: '/api/reconcile/generate',
        method: 'POST',
        data: input,
        timeout: 120000
      })
      return success(response)
    } catch (error) {
      return failure(error, '生成对账单失败')
    }
  },

  async getReconcileStatement(statementId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '读取对账单明细失败')
    }
  },

  async submitReconcileWorkflowTask(taskId, action, input = {}) {
    try {
      if (!['approve', 'reject'].includes(action)) throw new Error('对账审批动作无效')
      const data = await caigouRequest({
        url: `/api/reconcile/workflow/tasks/${encodeURIComponent(String(taskId))}/${encodeURIComponent(action)}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`,
        method: 'POST',
        data: input
      })
      return success(data)
    } catch (error) {
      return failure(error, action === 'approve' ? '确认对账失败' : '退回对账失败')
    }
  },

  async submitReconcileDisputeReview(statementId, action, input = {}) {
    try {
      if (!['accept', 'reject'].includes(action)) throw new Error('供应商异议复核动作无效')
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}/dispute/handle${buildQuery({ roleKey: ROLE_CONTEXT.key })}`,
        method: 'PUT',
        data: {
          action,
          taskId: Number(input.taskId),
          businessRevision: Number(input.businessRevision),
          disputeId: Number(input.disputeId),
          idempotencyKey: String(input.idempotencyKey || '').trim(),
          comment: String(input.comment || '').trim() || undefined
        }
      })
      return success(data)
    } catch (error) {
      return failure(error, '供应商异议复核失败')
    }
  },

  async getReconcileStatementByNo(statementNo, taskId = '') {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/by-no/${encodeURIComponent(String(statementNo).trim())}${buildQuery({
          taskId: String(taskId || '').trim() || undefined
        })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '读取对账单明细失败')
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

  async getReconcileLedgerDocumentChain(ledgerId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/ledgers/${encodeURIComponent(String(ledgerId))}/document-chain`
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

  async listOrders(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/purchase-orders${buildQuery({ stage: 'all', pageSize: 100, ...params })}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '采购主管订单中心加载失败', { data: [] })
    }
  },

  async listProcurementTraces(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/traces${buildQuery({
          role_key: ROLE_CONTEXT.key,
          limit: 160,
          completed_only: true,
          search_payload: false,
          include_reconcile: true,
          ...params
        })}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '采购与对账进度加载失败', { data: [] })
    }
  },

  async listSidebarSessionSummaries() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      const rows = Array.isArray(data) ? data : Array.isArray(data?.data) ? data.data : Array.isArray(data?.items) ? data.items : []
      return success(rows)
    } catch (error) {
      return failure(error, '加载采购主管历史会话失败', { data: [] })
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

  async sendMessage(sessionId, content, attachments = [], options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
        method: 'POST',
        data: {
          content,
          attachments,
          activeRoleKey: options.activeRoleKey || ROLE_CONTEXT.key,
          displayContent: options.displayContent || undefined
        },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发送采购主管 AI 消息失败')
    }
  },

  async bootstrapApproval(sessionId) {
    try {
      if (!sessionId) throw new Error('采购主管常驻会话缺少 sessionId')
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/bootstrap`,
        method: 'POST',
        timeout: 120000
      })
      if (String(data?.decision || '').endsWith('.missing_token')) {
        const error = new Error(data?.assistant_message || '登录凭证已失效，请重新登录后读取 ERP 审批。')
        error.statusCode = API_CODE_TOKEN_EXPIRED
        error.code = 'ERP_APPROVAL_UNAUTHORIZED'
        throw error
      }
      return normalizeApprovalAgentResponse(data)
    } catch (error) {
      return failure(error, '采购主管审批待办读取失败', { state: {} })
    }
  },

  async openApprovalDetail(sessionId, payload = {}) {
    try {
      const taskId = payload.taskId || payload.task_id
      if (!sessionId) throw new Error('采购主管常驻会话缺少 sessionId')
      if (!taskId) throw new Error('ERP 审批详情缺少 taskId')
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/detail`,
        method: 'POST',
        data: {
          ...payload,
          taskId
        },
        timeout: 120000
      })
      return normalizeApprovalAgentResponse(data)
    } catch (error) {
      return failure(error, '采购主管审批详情打开失败', { state: {} })
    }
  },

  async submitApprovalAction(sessionId, payload = {}) {
    try {
      const taskId = payload.taskId || payload.task_id
      const action = String(payload.action || '').trim().toLowerCase()
      if (!sessionId) throw new Error('采购主管常驻会话缺少 sessionId')
      if (!taskId) throw new Error('ERP 审批提交缺少 taskId')
      if (!['approve', 'reject'].includes(action)) throw new Error('ERP 审批动作无效')
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/action`,
        method: 'POST',
        data: {
          ...payload,
          taskId,
          action,
          comment: payload.comment,
          approvalVersion: payload.approvalVersion || payload.approval_version || payload.version,
          idempotencyKey: payload.idempotencyKey || payload.idempotency_key
        },
        timeout: 120000
      })
      return normalizeApprovalAgentResponse(data)
    } catch (error) {
      return failure(error, '采购主管审批提交失败', { state: {} })
    }
  }
}
