import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'

const ROLE_CONTEXT = {
  key: 'production_planner',
  label: '排产人员',
  title: '排产人员待办事项'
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

function caigouUploadFile({ url, filePath, name = 'file', formData = {}, timeout = 120000 }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json'
  }
  if (hasText(token)) {
    header['x-procurement-token'] = `Bearer ${token}`
  }

  return new Promise((resolve, reject) => {
    uni.uploadFile({
      url: caigouUrl(url),
      filePath,
      name,
      formData,
      header,
      timeout,
      success: (res) => {
        const statusCode = Number(res.statusCode || 0)
        let payload = res.data
        if (typeof payload === 'string') {
          try {
            payload = JSON.parse(payload)
          } catch (error) {
            payload = { message: payload }
          }
        }
        if (statusCode >= 200 && statusCode < 300) {
          resolve(payload)
          return
        }
        const message = payload?.detail || payload?.message || payload?.msg || `CAI_GOU 上传失败 (${statusCode})`
        reject(new Error(String(message)))
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU 文件上传失败'))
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

export const productionPlannerAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async createChatSession(title = '排产人员对话') {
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
      return failure(error, '创建排产人员 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载排产人员 AI 对话失败', { state: {} })
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载排产人员待办失败')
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

  async listProductionOrders(params = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(ROLE_CONTEXT.key)}/production/orders${buildQuery(params)}`
      })
      return success(normalizeList(data), { raw: data })
    } catch (error) {
      return failure(error, '加载排产工单中心失败', { data: [], raw: {} })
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
      return failure(error, '发送排产人员 AI 消息失败')
    }
  },

  async importMoldZip(sessionId, filePath) {
    try {
      const data = await caigouUploadFile({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/mold-zip/import`,
        filePath,
        timeout: 600000
      })
      return success(data)
    } catch (error) {
      return failure(error, '模具 ZIP 上传失败')
    }
  },

  async previewCostSheet(sessionId, filePath, options = {}) {
    try {
      const data = await caigouUploadFile({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/cost-sheet/preview`,
        filePath,
        formData: {
          sheetScope: options.sheetScope || 'first',
          previewLimit: String(options.previewLimit || 200)
        },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '核算清单上传失败')
    }
  },

  async getMoldZipImportTask(sessionId, taskId) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/production/mold-zip/import-task/${encodeURIComponent(taskId)}`,
        timeout: 60000
      })
      return success(data)
    } catch (error) {
      return failure(error, '查询模具 ZIP 导入进度失败')
    }
  },

  async submitSchedulingAction(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/scheduling/actions`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '提交排产交互失败', { state: {} })
    }
  },

  async confirmOutsourceAward(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/outsource/award/confirm`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '提交委外定标失败', { state: {} })
    }
  }
}
