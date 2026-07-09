import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return String(path).startsWith('http') ? path : `${base}${String(path).startsWith('/') ? path : `/${path}`}`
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
        const message = res.data?.detail || res.data?.message || res.data?.msg || `CAIGOU 请求失败 (${res.statusCode})`
        reject(new Error(String(message)))
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAIGOU 网络请求失败'))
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
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

export const purchaseAiWorkbenchApi = {
  async createPurchaseChatSession(title = '采购人员AI对话') {
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: 'purchase_user',
          roleContextLabel: '采购人员',
          roleContextTitle: '采购人员AI对话'
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '创建采购人员 AI 对话失败', { state: {} })
    }
  },

  async getBuyerResidentSession() {
    try {
      const data = await caigouRequest({ url: '/api/sessions/buyer-resident' })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载采购人员工作台失败', { state: {} })
    }
  },

  async getRoleQueueSummary(roleKey = 'purchase_user') {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(roleKey)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载采购人员待办失败')
    }
  },

  async listSidebarSessionSummaries(roleKey = 'purchase_user') {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(roleKey)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载历史会话失败', { data: [] })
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

  async getEventSnapshot(sessionId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/events/snapshot`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载采购人员待办事件失败', { data: [] })
    }
  },

  async listProcurementRoleTodos(roleKey = 'purchase_user') {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/role-todos${buildQuery({ role_key: roleKey })}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载 ERP 业务待办失败', { data: [] })
    }
  },
  async listPurchaseOrders() {
    try {
      const data = await caigouRequest({ url: '/api/procurement/purchase-orders' })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '采购订单读取失败', { data: [] })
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

  async markProcurementTracesRead(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/traces/read${buildQuery(params)}`,
        method: 'POST',
        data: {}
      })
      return success(data)
    } catch (error) {
      return failure(error, '订单中心已读同步失败')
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
      return failure(error, '发送采购人员 AI 消息失败')
    }
  },

  async listBuyerTaskReceiveSites() {
    try {
      const data = await caigouRequest({
        url: '/api/procurement/buyer-tasks/receive-sites'
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '读取收货点失败', { data: [] })
    }
  },

  async refreshSplitDetail(taskId) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/buyer-tasks/${encodeURIComponent(taskId)}/refresh-split-detail`,
        method: 'POST',
        data: {},
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '刷新 ERP 拆单分组失败', { state: {} })
    }
  },

  async publishInquiry(taskId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/buyer-tasks/${encodeURIComponent(taskId)}/publish-inquiry`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发布询价失败')
    }
  },

  async submitQuotes(purchaseOrderId) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/purchase-orders/${encodeURIComponent(purchaseOrderId)}/submit-quotes`,
        method: 'POST',
        data: {},
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '截单比价失败')
    }
  },

  async submitPriceApproval(purchaseOrderId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/purchase-orders/${encodeURIComponent(purchaseOrderId)}/price-approval`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '提交价格审批失败')
    }
  },

  async remindQuote(payload = {}) {
    try {
      const data = await caigouRequest({
        url: '/api/procurement/quote-reminders',
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '提醒报价失败')
    }
  }
}

