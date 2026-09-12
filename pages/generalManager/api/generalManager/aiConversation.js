import {
  API_CODE_TOKEN_EXPIRED,
  CAIGOU_API_URL,
  STORAGE_KEY_TOKEN,
  STORAGE_KEY_USER_INFO,
  TIMEOUT
} from '../../constants/app'

const ROLE_CONTEXT = {
  key: 'general_manager',
  label: '董事长',
  title: '董事长工作台'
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

function firstNonEmptyText(...values) {
  for (const value of values) {
    if (hasText(value)) return String(value).trim()
  }
  return ''
}

function errorDetailMessage(detail) {
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (!item || typeof item !== 'object') return firstNonEmptyText(item)
        const loc = Array.isArray(item.loc) ? item.loc.filter((part) => part !== 'body').join('.') : ''
        const message = firstNonEmptyText(item.msg, item.message, item.detail)
        return [loc, message].filter(Boolean).join(': ')
      })
      .filter(Boolean)
      .join('；')
  }
  if (detail && typeof detail === 'object') {
    return firstNonEmptyText(detail.msg, detail.message, detail.detail) || JSON.stringify(detail)
  }
  return firstNonEmptyText(detail)
}

function responseErrorMessage(payload, fallback) {
  return firstNonEmptyText(
    errorDetailMessage(payload?.detail),
    payload?.message,
    payload?.msg,
    fallback
  )
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return String(path).startsWith('http') ? path : `${base}${String(path).startsWith('/') ? path : `/${path}`}`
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

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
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
        const error = new Error(
          responseErrorMessage(res.data, `CAIGOU 请求失败 (${res.statusCode})`)
        )
        error.statusCode = res.statusCode
        error.code = detail?.code
          || res.data?.code
          || res.data?.errorCode
          || res.data?.error_code
          || (res.statusCode === API_CODE_TOKEN_EXPIRED
            ? 'ERP_APPROVAL_UNAUTHORIZED'
            : res.statusCode === 403
              ? 'ERP_APPROVAL_FORBIDDEN'
              : null)
        error.traceId = detail?.traceId || detail?.trace_id || res.data?.traceId || res.data?.trace_id || ''
        reject(error)
      },
      fail: (error) => reject(new Error(error.errMsg || 'CAIGOU 缃戠粶璇锋眰澶辫触'))
    })
  })
}

function success(data, defaults = {}) {
  const semanticCode = data?.errorCode || data?.error_code || data?.data?.errorCode || data?.data?.error_code
  if (semanticCode === 'ERP_APPROVAL_UNAUTHORIZED') handleExpiredSession()
  return { code: 200, message: 'success', ...defaults, data }
}

function failure(error, fallback, defaults = {}) {
  if (error?.code === 'ERP_APPROVAL_UNAUTHORIZED') handleExpiredSession()
  return {
    code: Number(error?.statusCode || 500),
    errorCode: error?.code || null,
    message: error?.message || fallback,
    traceId: error?.traceId || '',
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

export const generalManagerAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '董事长工作台') {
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
      return failure(error, '鍒涘缓璐㈠姟浜哄憳 AI 瀵硅瘽澶辫触', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '鍔犺浇璐㈠姟浜哄憳 AI 瀵硅瘽澶辫触', { state: {} })
    }
  },

  async getRoleQueueSummary(options = {}) {
    const itemLimit = Math.min(Math.max(Number(options.itemLimit || options.limit || 200) || 200, 1), 200)
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}${buildQuery({ itemLimit })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '鍔犺浇璐㈠姟浜哄憳寰呭姙澶辫触', { data: [] })
    }
  },

  async listSidebarSummaries() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '鍔犺浇璐㈠姟浜哄憳鍘嗗彶浼氳瘽澶辫触', { data: [] })
    }
  },

  async getProjectSidebarTree(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/sidebar-tree${buildQuery({
          roleKey: ROLE_CONTEXT.key,
          state: params.state || 'active',
          keyword: params.keyword
        })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '读取董事长项目列表失败', { data: { projects: [] } })
    }
  },

  async getSession(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}?roleResident=${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '鍔犺浇浼氳瘽澶辫触', { state: {} })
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
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '鍙戦€佽储鍔′汉鍛?AI 娑堟伅澶辫触', { state: {} })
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
      return failure(error, '董事长审批待办读取失败', { state: {} })
    }
  },

  async listAiTodos() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}?itemLimit=200`
      })
      return success(data)
    } catch (error) {
      return failure(error, '董事长工作台待办读取失败', { data: { items: [] } })
    }
  },

  async getApprovalHistory(options = {}) {
    const limit = Math.min(Math.max(Number(options.limit || 100) || 100, 1), 200)
    try {
      const data = await caigouRequest({
        url: `/api/sessions/approval-history/${encodeURIComponent(ROLE_CONTEXT.key)}${buildQuery({ limit })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '读取董事长已处理记录失败', {
        data: { roleKey: ROLE_CONTEXT.key, items: [] }
      })
    }
  },

  async getReconcileStatement(statementId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '读取董事长对账明细失败', { data: null })
    }
  },

  async getReconcileStatementDetailDocumentChain(statementId, detailId) {
    try {
      const data = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}/details/${encodeURIComponent(String(detailId))}/document-chain`
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '读取对账单据链失败', { data: null })
    }
  },

  async submitReconcileWorkflowTask(taskId, action, input = {}) {
    try {
      if (!['approve', 'reject'].includes(action)) throw new Error('董事长对账审批动作无效')
      const data = await caigouRequest({
        url: `/api/reconcile/workflow/tasks/${encodeURIComponent(String(taskId))}/${encodeURIComponent(action)}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`,
        method: 'POST',
        data: input
      })
      return success(data?.data || data)
    } catch (error) {
      return failure(error, action === 'approve' ? '董事长确认对账失败' : '董事长退回对账失败')
    }
  },

  async openPriceApprovalDetail(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/detail`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '董事长价格审批详情打开失败', { state: {} })
    }
  },

  async updateDesignOrderItem(sessionId, detailId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/design-order/item/${encodeURIComponent(detailId)}`,
        method: 'PUT',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '修改设计订单明细失败')
    }
  },

  async getPriceApprovalTodo(todoId) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/price-approval/todos/${encodeURIComponent(String(todoId))}`,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '董事长价格审批详情打开失败', { data: null })
    }
  },

  async handlePriceApprovalTodo(todoId, action, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/price-approval/todos/${encodeURIComponent(String(todoId))}/${encodeURIComponent(String(action))}`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, action === 'approve' ? '董事长价格审批通过失败' : '董事长价格审批驳回失败', { data: null })
    }
  },

  async submitPriceApprovalAction(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/action`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '董事长价格审批提交失败', { state: {} })
    }
  },

  async listArchivedStatements() {
    try {
      const response = await caigouRequest({
        url: `/api/reconcile/statements${buildQuery({ archiveStatus: 'archived', pageNum: 1, pageSize: 200 })}`
      })
      if (response && typeof response === 'object' && response.code !== undefined && Number(response.code) !== 200) {
        throw new Error(response.message || response.msg || '加载已归档对账记录失败')
      }
      const rows = normalizeList(response)
      const total = response?.total ?? response?.data?.total ?? rows.length
      return success(rows, { total })
    } catch (error) {
      return failure(error, '加载已归档对账记录失败', { data: [], total: 0 })
    }
  },

  async getStatementDetail(statementId) {
    try {
      const response = await caigouRequest({
        url: `/api/reconcile/statements/${encodeURIComponent(String(statementId))}${buildQuery({ roleKey: ROLE_CONTEXT.key })}`
      })
      if (response && typeof response === 'object' && response.code !== undefined && Number(response.code) !== 200) {
        throw new Error(response.message || response.msg || '加载对账单详情失败')
      }
      return success(response?.data || response)
    } catch (error) {
      return failure(error, '加载对账单详情失败', { data: null })
    }
  },

  async findStatementByNo(statementNo) {
    try {
      const response = await caigouRequest({
        url: `/api/reconcile/statements/by-no/${encodeURIComponent(String(statementNo))}`
      })
      if (response && typeof response === 'object' && response.code !== undefined && Number(response.code) !== 200) {
        throw new Error(response.message || response.msg || '按对账单号查找失败')
      }
      return success(response?.data || response || null)
    } catch (error) {
      return failure(error, '按对账单号查找失败', { data: null })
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

  async searchFlowTraces(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/traces${buildQuery({ ...params, role_key: ROLE_CONTEXT.key })}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '褰撳墠瑙掕壊鏆傛湭鎺ュ叆娴佺▼杩借釜', { data: [] })
    }
  }
}

