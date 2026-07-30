import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

const ROLE_CONTEXT = {
  key: 'supplier',
  label: '供应商',
  title: '供应商常驻会话'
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
        const message = res.data?.detail || res.data?.message || res.data?.msg || `CAI_GOU 请求失败 (${res.statusCode})`
        const error = new Error(String(message))
        error.statusCode = res.statusCode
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
    code: Number(error?.statusCode || 500),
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

export const supplierResidentAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '供应商对话') {
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: ROLE_CONTEXT.key,
          roleContextLabel: ROLE_CONTEXT.label,
          roleContextTitle: ROLE_CONTEXT.title
        },
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '创建供应商 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({ url: '/api/sessions/supplier-resident' })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      try {
        const data = await caigouRequest({
          url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
        })
        return success(data, { state: normalizeState(data) })
      } catch (fallbackError) {
        return failure(fallbackError, '加载供应商 AI 对话失败', { state: {} })
      }
    }
  },

  async getRoleQueueSummary(options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}${buildQuery({
          itemLimit: options.itemLimit || options.limit
        })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载供应商待办失败')
    }
  },

  async listSupplierTodoOrders(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/supplier-orders${buildQuery({
          scope: 'todo',
          limit: 200,
          includeDetails: true,
          ...params
        })}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载供应商实时待办失败', { data: [] })
    }
  },

  async listSupplierExceptions() {
    try {
      const data = await http.get('/api/agent/procurement/actions/production-exception-todos')
      const source = data?.data && typeof data.data === 'object' ? data.data : data
      return success({
        items: normalizeList(source?.items || source?.rows || source),
        archivedItems: normalizeList(source?.archivedItems || source?.archived_items)
      })
    } catch (error) {
      return failure(error, '加载供应商异常失败', {
        data: { items: [], archivedItems: [] }
      })
    }
  },

  async listAgentTasks(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(params.roleResident || params.roleContextKey || ROLE_CONTEXT.key)}${buildQuery({
          itemLimit: params.itemLimit || params.limit
        })}`
      })
      return success(normalizeList(data.items || data.tasks || data))
    } catch (error) {
      return failure(error, '加载供应商待办任务失败', { data: [] })
    }
  },

  async confirmOutsourceMaterialShipment(input = {}) {
    try {
      const data = await http.post(
        '/entrust/material-supply/supplier-tasks/confirm-shipped',
        {
          task_ids: input.taskIds ?? input.task_ids ?? [],
          logistics_company: input.logisticsCompany ?? input.logistics_company ?? null,
          tracking_no: input.trackingNo ?? input.tracking_no ?? null,
          remark: input.remark ?? null
        },
        { timeout: 120000 }
      )
      return success(data)
    } catch (error) {
      return failure(error, '委外原料发货确认失败')
    }
  },

  async listSupplierOrderCenter(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/supplier-orders${buildQuery({
          scope: 'order_center',
          q: params.q,
          shipmentStatus: params.shipmentStatus && params.shipmentStatus !== 'all' ? params.shipmentStatus : undefined,
          limit: params.limit || 200,
          includeDetails: params.includeDetails ?? true
        })}`
      })
      return success(normalizeList(data), { raw: data })
    } catch (error) {
      return failure(error, 'load supplier order center failed', { data: [], raw: {} })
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

  async getProjectSidebarTree(params = {}) {
    return success({ projects: [], state: params.state || 'active', keyword: params.keyword || '' })
  },

  async listSupplierOrders(params = {}) {
    try {
      const data = await http.get('/supplier/purchase-order/list', params)
      return success(normalizeList(data), { raw: data })
    } catch (error) {
      return failure(error, '加载供应商订单失败', { data: [], raw: {} })
    }
  },

  async querySupplierOrderStatus(input = {}) {
    const query = String(input.query || '').trim()
    const shipmentStatus = String(input.shipmentStatus || 'all').trim()
    const filters = { keyword: query }
    if (shipmentStatus && shipmentStatus !== 'all') filters.deliveryStatus = shipmentStatus
    try {
      const response = await http.post('/api/ai/procurement/query', {
        intent: 'list_orders',
        scope: 'current_user',
        question: query,
        filters,
        pageNum: 1,
        pageSize: Number(input.pageSize || 50),
        readOnly: true
      })
      if (response?.code !== undefined && Number(response.code) !== 200) {
        throw new Error(response?.msg || response?.message || '订单状态查询失败')
      }
      const result = response?.data || {}
      return success({
        total: Number(result.total || 0),
        orders: normalizeList(result.orders),
        dispatches: normalizeList(result.dispatches),
        projects: normalizeList(result.projects),
        batches: normalizeList(result.batches),
        hints: normalizeList(result.hints),
        searchedSources: normalizeList(result.searchedSources)
      })
    } catch (error) {
      return failure(error, '订单状态查询失败', { data: { orders: [] } })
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

  async archiveSession(sessionId, archived = true) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/archive`,
        method: 'PATCH',
        data: { archived }
      })
      return success(data)
    } catch (error) {
      return failure(error, archived ? '归档会话失败' : '取消归档失败')
    }
  },

  async createSupplierExceptionSession(orderSupplierId, title) {
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title: title || '供应商异常咨询',
          supplierOrderId: orderSupplierId,
          roleContextKey: ROLE_CONTEXT.key,
          roleContextLabel: ROLE_CONTEXT.label,
          roleContextTitle: ROLE_CONTEXT.title
        },
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '异常咨询会话创建失败', { state: {} })
    }
  },

  async ensureSupplierOrderSession(orderSupplierId) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/supplier-orders/${encodeURIComponent(orderSupplierId)}/supplier-session`,
        method: 'POST',
        data: {},
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '打开供应商订单会话失败', { state: {} })
    }
  },

  async replySupplierOrder(orderSupplierId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/supplier-orders/${encodeURIComponent(orderSupplierId)}/reply`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '提交接单回复失败')
    }
  },

  async sendMessage(sessionId, content, attachments = []) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
        method: 'POST',
        data: { content, attachments, activeRoleKey: ROLE_CONTEXT.key },
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '发送供应商 AI 消息失败', { state: {} })
    }
  }
}
