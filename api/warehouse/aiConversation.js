import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'

const ROLE_CONTEXT = {
  key: 'warehouse_user',
  label: '仓库人员',
  title: '仓库人员常驻会话'
}

const ROLE_LABELS = {
  buyer: '采购人员',
  purchase_user: '采购人员',
  purchase_manager: '采购主管',
  outsource_manager: '委外主管',
  'outsource-manager': '委外主管',
  outsource_supervisor: '委外主管',
  production_outsource_manager: '委外主管',
  production_planner: '排产人员',
  production_user: '排产人员',
  design_user: '设计人员',
  design_approver: '设计主管',
  design_manager: '设计主管',
  warehouse: '仓库人员',
  warehouse_user: '仓库人员',
  'warehouse-user': '仓库人员',
  supplier: '供应商',
  processor: '加工方',
  quality: '品质人员',
  quality_user: '品质人员'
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

function normalizeRoleContext(role = ROLE_CONTEXT) {
  const key = String(role?.key || role?.roleResident || role?.roleKey || ROLE_CONTEXT.key).trim() || ROLE_CONTEXT.key
  const label = String(role?.label || ROLE_LABELS[key] || ROLE_CONTEXT.label).trim()
  const title = String(role?.title || `${label}常驻会话`).trim()
  return { key, label, title }
}

export const warehouseAiConversationApi = {
  roleContext: ROLE_CONTEXT,
  roleLabels: ROLE_LABELS,

  normalizeRoleContext,

  async getErpContext() {
    try {
      const data = await caigouRequest({ url: '/api/auth/erp-context' })
      return success(data)
    } catch (error) {
      return failure(error, '加载 ERP 角色上下文失败')
    }
  },

  async createChatSession(title = '仓库人员对话', roleContext = ROLE_CONTEXT) {
    const role = normalizeRoleContext(roleContext)
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: role.key,
          roleContextLabel: role.label,
          roleContextTitle: role.title
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, `创建${role.label} AI 对话失败`, { state: {} })
    }
  },

  async getResidentSession(roleContext = ROLE_CONTEXT) {
    const role = normalizeRoleContext(roleContext)
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(role.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, `加载${role.label} AI 对话失败`, { state: {} })
    }
  },

  async getRoleQueueSummary(roleContext = ROLE_CONTEXT) {
    const role = normalizeRoleContext(roleContext)
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(role.key)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, `加载${role.label}待办摘要失败`)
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
      return failure(error, '发送 AI 消息失败')
    }
  }
}
