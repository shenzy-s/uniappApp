import {
  API_CODE_TOKEN_EXPIRED,
  CAIGOU_API_URL,
  STORAGE_KEY_TOKEN,
  STORAGE_KEY_USER_INFO,
  TIMEOUT
} from '../../constants/app'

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

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'x-client-surface': 'uniapp'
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
  return Array.isArray(response) ? response : response?.data || response?.items || response?.tasks || []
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

  async createChatSession(title = '采购主管对话') {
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
      return failure(error, '创建采购主管 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载采购主管 AI 对话失败', { state: {} })
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载采购主管待办失败')
    }
  },

  async listAiTodos() {
    try {
      const data = await caigouRequest({
        url: `/api/ai-todos/me?roleKey=${encodeURIComponent(ROLE_CONTEXT.key)}&itemLimit=200`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载采购主管 AI 待办失败', { data: { items: [] } })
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
      return failure(error, '发送采购主管 AI 消息失败')
    }
  },

  async bootstrapApproval(sessionId) {
    try {
      const data = await caigouRequest({
        url: '/api/erp-approvals/me?profile=purchase_manager',
        timeout: 120000
      })
      const approvalState = {
        status: 'listed',
        source: data.source,
        profile: data.profile,
        rows: normalizeList(data.items),
        total: Number(data.total || 0),
        rawTotal: data.rawTotal,
        normalizedTotal: data.normalizedTotal,
        traceId: data.traceId,
        updatedAt: data.updatedAt
      }
      return success({
        decision: `${data.profile}.listed`,
        assistant_message: '',
        approvalState
      }, { state: { approvalState } })
    } catch (error) {
      return failure(error, '采购主管审批待办读取失败', { state: {} })
    }
  },

  async openApprovalDetail(sessionId, payload = {}) {
    try {
      const taskId = payload.taskId || payload.task_id
      if (!taskId) throw new Error('ERP 审批详情缺少 taskId')
      const data = await caigouRequest({
        url: `/api/erp-approvals/tasks/${encodeURIComponent(taskId)}?profile=purchase_manager`,
        timeout: 120000
      })
      const approvalState = { status: 'detail_loaded', profile: data.profile, detail: data }
      return success({
        decision: `${data.profile}.detail_loaded`,
        assistant_message: '',
        approvalState,
        data: { interaction: data.interaction || {} }
      }, { state: { approvalState } })
    } catch (error) {
      return failure(error, '采购主管审批详情打开失败', { state: {} })
    }
  },

  async submitApprovalAction(sessionId, payload = {}) {
    try {
      const taskId = payload.taskId || payload.task_id
      const action = String(payload.action || '').trim().toLowerCase()
      if (!taskId) throw new Error('ERP 审批提交缺少 taskId')
      if (!['approve', 'reject'].includes(action)) throw new Error('ERP 审批动作无效')
      const data = await caigouRequest({
        url: `/api/erp-approvals/tasks/${encodeURIComponent(taskId)}/${encodeURIComponent(action)}?profile=purchase_manager`,
        method: 'POST',
        data: {
          comment: payload.comment,
          version: payload.version || payload.approvalVersion || payload.approval_version,
          idempotencyKey: payload.idempotencyKey || payload.idempotency_key
        },
        timeout: 120000
      })
      return success({
        decision: `${data.profile}.submitted`,
        assistant_message: '',
        approvalResult: data
      })
    } catch (error) {
      return failure(error, '采购主管审批提交失败', { state: {} })
    }
  }
}
