import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http, request } from '../request'
import { designOrderApi } from './order'
import { prepareNamedWechatUpload } from '../../utils/wechatUploadFile'
import { uploadMultipartFile } from './uploadFileCompat'
import { markServiceNetworkFailure, resolveServiceUrl } from '../../utils/serviceEndpoint'

const ROLE_CONTEXT = {
  key: 'design_user',
  label: '设计人员',
  title: '设计人员常驻会话'
}
const DESIGN_UPLOAD_TIMEOUT = 300000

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
        const msg = firstNonEmptyText(item.msg, item.message, item.detail)
        return [loc, msg].filter(Boolean).join(': ')
      })
      .filter(Boolean)
      .join('；')
  }
  if (detail && typeof detail === 'object') {
    return firstNonEmptyText(detail.msg, detail.message, detail.detail, JSON.stringify(detail))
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
  return resolveServiceUrl('agent', path)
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

  return request({ url, method, data, header, timeout, service: 'agent' })
}

async function caigouUploadFile({ url, filePath, fileName = '', name = 'file', formData = {}, timeout = 120000 }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json'
  }
  if (hasText(token)) {
    header['x-procurement-token'] = `Bearer ${token}`
    header['x-erp-token'] = `Bearer ${token}`
    header['x-erp-authorization'] = `Bearer ${token}`
  }

  const prepared = await prepareNamedWechatUpload(filePath, fileName)
  try {
    const uploadUrl = caigouUrl(url)
    const nativeUpload = uploadMultipartFile({
      url: uploadUrl,
      filePath: prepared.filePath,
      fileName,
      name,
      formData,
      header,
      timeout,
    })
    if (nativeUpload) {
      try {
        return await nativeUpload
      } catch (error) {
        if (!error?.statusCode) markServiceNetworkFailure('agent', uploadUrl)
        throw error
      }
    }
    return await new Promise((resolve, reject) => {
      const uploadOptions = {
        url: uploadUrl,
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
        const message = responseErrorMessage(payload, `CAI_GOU 上传失败 (${statusCode})`)
        reject(new Error(String(message)))
        },
        fail: (error) => {
          markServiceNetworkFailure('agent', uploadUrl)
          reject(new Error(error.errMsg || 'CAI_GOU 文件上传失败'))
        }
      }
      if (typeof plus !== 'undefined') {
        uploadOptions.files = [{ name, uri: prepared.filePath }]
      } else {
        uploadOptions.filePath = prepared.filePath
        uploadOptions.fileName = fileName
        uploadOptions.name = name
      }
      uni.uploadFile(uploadOptions)
    })
  } finally {
    await prepared.cleanup()
  }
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
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.data?.rows)) return response.data.rows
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

function roleNotificationUrl(action, sessionId, notificationId) {
  const params = {}
  if (hasText(sessionId)) params.sessionId = String(sessionId)
  if (hasText(notificationId)) params.notificationId = String(notificationId)
  return `/api/role-notifications/${encodeURIComponent(ROLE_CONTEXT.key)}/${action}${buildQuery(params)}`
}

function normalizeDesignUploadOptions(sheetTypeOrOptions = 'hardware', legacyBusinessType = 'new_model') {
  const options = typeof sheetTypeOrOptions === 'object' && sheetTypeOrOptions !== null
    ? sheetTypeOrOptions
    : { sheetType: sheetTypeOrOptions, businessType: legacyBusinessType }
  const sheetType = hasText(options.sheetType) ? String(options.sheetType).trim() : 'hardware'
  const requestedBusinessType = hasText(options.businessType) ? String(options.businessType).trim() : 'new_model'
  const businessType = ['mold_repair', 'stock_prepare'].includes(sheetType) ? 'repair_other' : requestedBusinessType
  const designOrderType = businessType === 'new_model' ? 'new_model' : 'repair_other'
  const designOrderSubType = businessType === 'repair_model' || businessType === 'change_model'
    ? businessType
    : ''

  return {
    ...options,
    sheetType,
    businessType,
    designOrderType,
    designOrderSubType
  }
}

async function agentNotificationRequest(path, options = {}) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const url = `/api/ai${normalizedPath}`
  const method = String(options.method || 'GET').toUpperCase()
  const config = { ...(options.timeout ? { timeout: options.timeout } : {}), service: 'erp' }
  if (method === 'POST') {
    return http.post(url, options.data || null, config)
  }
  if (method === 'PUT') {
    return http.put(url, options.data || null, config)
  }
  if (method === 'DELETE') {
    return http.delete(url, options.data || null, config)
  }
  return http.get(url, options.data || null, config)
}

export const designAiConversationApi = {
  roleContext: ROLE_CONTEXT,

  async getErpContext() {
    try {
      const data = await caigouRequest({ url: '/api/auth/erp-context' })
      return success(data)
    } catch (error) {
      return failure(error, '加载 ERP 角色上下文失败')
    }
  },

  async createChatSession(title = '设计人员对话') {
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
      return failure(error, '创建设计人员工作台失败', { state: {} })
    }
  },

  async getResidentSession() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载设计人员工作台失败', { state: {} })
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
      return failure(error, '设计人员提醒标记已读失败')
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
      return failure(error, '设计人员提醒清空失败')
    }
  },

  async getRoleQueueSummary() {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载设计人员待办失败')
    }
  },

  async listProcurementRoleTodos(roleKey = ROLE_CONTEXT.key) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(roleKey)}${buildQuery({ itemLimit: 200 })}`
      })
      return success(data)
    } catch (error) {
      if (/404|not found|502|bad gateway|econnrefused|无法连接/i.test(String(error?.message || ''))) {
        return success({ items: [] })
      }
      return failure(error, 'AI 业务待办读取失败', { data: { items: [] } })
    }
  },

  async listAiTodos(roleKey = ROLE_CONTEXT.key) {
    return this.listProcurementRoleTodos(roleKey)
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
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(ROLE_CONTEXT.key)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '同步设计人员历史会话失败', { data: [] })
    }
  },

  async listDesignOrders(params = {}) {
    try {
      const data = await designOrderApi.list(params)
      if (data && data.code !== undefined && Number(data.code) !== API_CODE_SUCCESS) return data
      const rows = normalizeList(data)
      return success(rows, { total: data?.total ?? data?.data?.total ?? rows.length })
    } catch (error) {
      return failure(error, '设计订单读取失败', { data: [], total: 0 })
    }
  },

  async getDesignOrderDetail(requestId) {
    try {
      const data = await designOrderApi.detail(requestId)
      if (data && data.code !== undefined && Number(data.code) !== API_CODE_SUCCESS) return data
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '设计订单详情读取失败', { data: {} })
    }
  },

  async saveDesignOrderItemScrapDecision(sessionId, detailId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/design-order/item/${encodeURIComponent(detailId)}/scrap-decision`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '保存闲置料决策失败')
    }
  },

  async saveDesignOrderDraftItemScrapDecision(sessionId, draftId, seq, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/design-order/draft/${encodeURIComponent(draftId)}/item/${encodeURIComponent(seq)}/scrap-decision`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '保存闲置料决策失败')
    }
  },

  async releaseDesignOrderItemScrapDecision(sessionId, detailId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/design-order/item/${encodeURIComponent(detailId)}/scrap-release`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '释放闲置料失败')
    }
  },

  async releaseDesignOrderDraftItemScrapDecision(sessionId, draftId, seq) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/design-order/draft/${encodeURIComponent(draftId)}/item/${encodeURIComponent(seq)}/scrap-release`,
        method: 'POST',
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '释放闲置料失败')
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
        data: { archived: Boolean(archived) }
      })
      return success(data)
    } catch (error) {
      return failure(error, '归档会话失败')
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
      return failure(error, '发送设计人员 AI 消息失败')
    }
  },

  normalizeDesignUploadOptions,

  async parseDesignUpload(sessionId, filePath, options = 'hardware', legacyBusinessType = 'new_model') {
    try {
      const normalized = normalizeDesignUploadOptions(options, legacyBusinessType)
      const originalFilename = firstNonEmptyText(
        normalized.originalFilename,
        normalized.original_filename,
        normalized.fileName,
        normalized.file_name
      )
      const data = await caigouUploadFile({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/design-upload/parse`,
        filePath,
        fileName: originalFilename,
        formData: {
          sheetType: normalized.sheetType,
          designOrderType: normalized.designOrderType,
          designOrderSubType: normalized.designOrderSubType,
          originalFilename
        },
        timeout: DESIGN_UPLOAD_TIMEOUT
      })
      return success(data)
    } catch (error) {
      return failure(error, '设计上传失败')
    }
  },

  async confirmDesignImport(sessionId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/design-import/confirm`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '设计采购申请提交失败')
    }
  },

  async getDesignUploadDrawingStatus(uploadSessionId, includeResult = false) {
    try {
      const query = includeResult ? '?includeResult=true' : ''
      const data = await http.get(`/design/upload/session/${encodeURIComponent(uploadSessionId)}/drawing-status${query}`)
      return success(data)
    } catch (error) {
      return failure(error, '图纸处理状态读取失败', { data: {} })
    }
  },

  async getDesignUploadResult(uploadSessionId) {
    try {
      const data = await http.get(`/design/upload/session/${encodeURIComponent(uploadSessionId)}/result`)
      return success(data)
    } catch (error) {
      return failure(error, '设计上传结果读取失败', { data: {} })
    }
  },

  async getDesignUploadApprovalLaunchConfig(uploadSessionId, designOrderType = 'new_model') {
    try {
      const data = await http.get(
        `/design/upload/session/${encodeURIComponent(uploadSessionId)}/approval-launch-config?designOrderType=${encodeURIComponent(designOrderType)}`
      )
      return success(data)
    } catch (error) {
      return failure(error, '审批流程配置读取失败', { data: null })
    }
  },

  async rematchDesignUploadNoDrawing(uploadSessionId) {
    try {
      const data = await http.post(
        `/design/upload/session/${encodeURIComponent(uploadSessionId)}/rematch-no-drawing`,
        {},
        { timeout: 10 * 60 * 1000 }
      )
      return success(data)
    } catch (error) {
      return failure(error, '无图明细重新匹配失败')
    }
  },

  async getWorkflowLaunchConfig(processCode) {
    try {
      const data = await http.get(`/workflow/process/${encodeURIComponent(processCode)}/launchConfig`)
      return success(data)
    } catch (error) {
      return failure(error, '审批流程配置读取失败', { data: null })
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

  async listAgentNotifications({ sinceId = 0, limit = 20, roleResident = ROLE_CONTEXT.key } = {}) {
    try {
      const data = await agentNotificationRequest(
        `/agent-notification/list${buildQuery({
          since_id: sinceId,
          limit,
          role_resident: roleResident
        })}`
      )
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '设计通知读取失败', { data: [] })
    }
  },

  async markAgentNotificationRead(notificationId) {
    try {
      const data = await agentNotificationRequest(`/agent-notification/${encodeURIComponent(notificationId)}/read`, {
        method: 'POST'
      })
      return success(data)
    } catch (error) {
      return failure(error, '通知标记已读失败')
    }
  },

  async markAllAgentNotificationsRead() {
    try {
      const data = await agentNotificationRequest('/agent-notification/read-all', {
        method: 'POST'
      })
      return success(data)
    } catch (error) {
      return failure(error, '全部通知标记已读失败')
    }
  }
}
