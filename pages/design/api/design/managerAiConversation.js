import { CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'
import { designOrderApi } from './order'
import { prepareNamedWechatUpload } from '../../utils/wechatUploadFile'
import { uploadMultipartFile } from './uploadFileCompat'

const ROLE_CONTEXT = {
  key: 'design_manager',
  label: '设计主管',
  title: '设计主管常驻会话'
}

const ROLE_CONTEXTS = Object.freeze({
  design_manager: ROLE_CONTEXT,
  mold_manager: {
    key: 'mold_manager',
    label: '模具主管',
    title: '模具主管常驻会话'
  }
})

let activeRoleContext = ROLE_CONTEXT

export function setManagerAiRoleContext(roleKey = 'design_manager') {
  const normalizedRoleKey = String(roleKey).trim().toLowerCase().replace(/-/g, '_')
  activeRoleContext = ROLE_CONTEXTS[normalizedRoleKey] || ROLE_CONTEXT
  return activeRoleContext
}

function currentRoleContext() {
  return activeRoleContext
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

function numericIdText(value) {
  const text = firstNonEmptyText(value)
  return /^\d+$/.test(text) ? text : ''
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
    const code = firstNonEmptyText(detail.code, detail.errorCode, detail.error_code)
    const message = firstNonEmptyText(detail.msg, detail.message, detail.detail)
    return [code, message].filter(Boolean).join(': ') || JSON.stringify(detail)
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
        const message = responseErrorMessage(
          res.data,
          `CAI_GOU 请求失败 (${res.statusCode})`
        )
        reject(new Error(message))
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAI_GOU 网络请求失败'))
      }
    })
  })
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
    const nativeUpload = uploadMultipartFile({
      url: caigouUrl(url),
      filePath: prepared.filePath,
      fileName,
      name,
      formData,
      header,
      timeout,
    })
    if (nativeUpload) return await nativeUpload
    return await new Promise((resolve, reject) => {
      const uploadOptions = {
        url: caigouUrl(url),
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
  const state = response.state || response.data?.state || response.session?.state || {}
  const approvalState = response.approvalState || response.data?.approvalState || response.data?.data?.approvalState
  if (!approvalState || typeof approvalState !== 'object') return state
  const profile = String(approvalState.profile || '').trim()
  const key = profile === 'mold_manager_approval' || profile === 'mold_manager'
    ? 'mold_manager_approval'
    : profile === 'design_manager_approval' || profile === 'design_manager'
      ? 'design_order_transfer'
      : 'procurement_approval'
  return {
    ...state,
    [key]: approvalState
  }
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

const ATTACHED_ORDER_COSTING_BUSINESS_TYPE = 'purchase_attached_order_costing'

function normalizeRoleKey(roleKey = '') {
  return String(roleKey || currentRoleContext().key || '').trim().toLowerCase().replace(/-/g, '_')
}

function normalizeAttachedOrderCostingTodoRows(response = {}) {
  return normalizeList(response).map((row = {}) => {
    const payload = row && typeof row.payload === 'object' && !Array.isArray(row.payload) ? row.payload : {}
    const taskId = firstNonEmptyText(
      row.taskId,
      row.task_id,
      row.businessId,
      row.business_id,
      payload.taskId,
      payload.task_id,
      payload.businessId,
      payload.business_id
    )
    const todoId = firstNonEmptyText(
      row.todoId,
      row.todo_id,
      payload.todoId,
      payload.todo_id,
      numericIdText(row.id),
      numericIdText(payload.id)
    )
    return {
      ...payload,
      ...row,
      id: todoId || row.id,
      todoId,
      todo_id: todoId,
      taskId,
      task_id: taskId,
      businessId: taskId,
      business_id: taskId,
      businessType: ATTACHED_ORDER_COSTING_BUSINESS_TYPE,
      business_type: ATTACHED_ORDER_COSTING_BUSINESS_TYPE,
      type: 'attached_order_costing_todo',
      taskType: 'attached_order_costing_todo',
      task_type: 'attached_order_costing_todo',
      title: firstNonEmptyText(row.title, row.businessTitle, row.business_title, payload.title, payload.businessTitle, payload.business_title, 'Attached order costing'),
      summary: firstNonEmptyText(row.summary, row.description, row.businessNo, row.business_no, payload.summary, payload.description, payload.businessNo, payload.business_no, 'Pending costing'),
      payload: {
        ...payload,
        businessType: ATTACHED_ORDER_COSTING_BUSINESS_TYPE,
        business_type: ATTACHED_ORDER_COSTING_BUSINESS_TYPE,
        todoId,
        todo_id: todoId,
        taskId,
        task_id: taskId,
        businessId: taskId,
        business_id: taskId
      }
    }
  })
}

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

function roleNotificationUrl(action, sessionId, notificationId, roleKey = currentRoleContext().key) {
  const params = {}
  if (hasText(sessionId)) params.sessionId = String(sessionId)
  if (hasText(notificationId)) params.notificationId = String(notificationId)
  return `/api/role-notifications/${encodeURIComponent(roleKey)}/${action}${buildQuery(params)}`
}

function normalizeDesignUploadOptions(sheetTypeOrOptions = 'hardware', legacyBusinessType = 'new_model') {
  const options = typeof sheetTypeOrOptions === 'object' && sheetTypeOrOptions !== null
    ? sheetTypeOrOptions
    : { sheetType: sheetTypeOrOptions, businessType: legacyBusinessType }
  const sheetType = hasText(options.sheetType) ? String(options.sheetType).trim() : 'hardware'
  const businessType = hasText(options.businessType) ? String(options.businessType).trim() : 'new_model'
  const designOrderType = businessType === 'new_model' ? 'new_model' : 'repair_other'
  const designOrderSubType = businessType === 'repair_model' || businessType === 'change_model'
    ? businessType
    : ''

  return {
    sheetType,
    businessType,
    designOrderType,
    designOrderSubType,
    ...options
  }
}

export const designManagerAiConversationApi = {
  get roleContext() {
    return currentRoleContext()
  },
  normalizeDesignUploadOptions,

  async getErpContext() {
    try {
      const data = await caigouRequest({ url: '/api/auth/erp-context' })
      return success(data)
    } catch (error) {
      return failure(error, '加载 ERP 角色上下文失败')
    }
  },

  async createChatSession(title = '') {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title: title || `${role.label}对话`,
          roleContextKey: role.key,
          roleContextLabel: role.label,
          roleContextTitle: role.title,
          activeRoleKey: role.key
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '创建设计主管 AI 对话失败', { state: {} })
    }
  },

  async getResidentSession() {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-resident/${encodeURIComponent(role.key)}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载设计主管 AI 对话失败', { state: {} })
    }
  },

  async markRoleNotificationRead(notificationId, sessionId) {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: roleNotificationUrl('read', sessionId, notificationId, role.key),
        method: 'POST'
      })
      return success(data)
    } catch (error) {
      return failure(error, '设计主管提醒标记已读失败')
    }
  },

  async clearRoleNotifications(sessionId) {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: roleNotificationUrl('clear', sessionId, '', role.key),
        method: 'POST'
      })
      return success(data)
    } catch (error) {
      return failure(error, '设计主管提醒清空失败')
    }
  },

  async getApprovalHistory(roleKey = currentRoleContext().key, limit = 50) {
    const role = String(roleKey || currentRoleContext().key).trim().toLowerCase()
    try {
      const data = await caigouRequest({
        url: `/api/sessions/approval-history/${encodeURIComponent(role)}${buildQuery({ limit: Math.min(Math.max(Number(limit) || 50, 1), 200) })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '审批记录读取失败', { data: { items: [] } })
    }
  },

  async getRoleQueueSummary() {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: `/api/sessions/role-queue/${encodeURIComponent(role.key)}${buildQuery({ itemLimit: 100, forceRefresh: true })}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '加载设计主管待办失败')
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

  async getSession(sessionId) {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}${buildQuery({ roleResident: role.key })}`
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '加载会话失败', { state: {} })
    }
  },

  async listSidebarSummaries() {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(role.key)}`
      })
      return success(normalizeList(data))
    } catch (error) {
      return failure(error, '加载历史会话失败', { data: [] })
    }
  },

  async listProcurementRoleTodos(roleKey = ROLE_CONTEXT.key) {
    try {
      if (normalizeRoleKey(roleKey) !== 'mold_manager') return success([])
      const query = {
        businessType: ATTACHED_ORDER_COSTING_BUSINESS_TYPE,
        pageNum: 1,
        pageSize: 50
      }
      let data
      try {
        data = await http.get('/workflow/roleTodo', {
          roleKey: 'mold_manager',
          ...query
        })
      } catch (roleTodoError) {
        data = await http.get('/workflow/myTodo', query)
      }
      const rows = normalizeAttachedOrderCostingTodoRows(data)
      return success(rows)
    } catch (error) {
      return failure(error, '加载 ERP 业务待办失败', { data: [] })
    }
  },

  async listPendingQualityDispatch(limit = 50) {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 50)
      const data = await http.get(`/system/repair/quality/pending?limit=${encodeURIComponent(String(safeLimit))}`)
      return success(data)
    } catch (error) {
      return failure(error, '品质分发待办读取失败', { data: [] })
    }
  },

  async listDesignOrders(params = {}) {
    try {
      const data = await designOrderApi.list(params)
      return success(normalizeList(data.rows || data), { total: data.total ?? normalizeList(data.rows || data).length })
    } catch (error) {
      return failure(error, '设计订单读取失败', { data: [], total: 0 })
    }
  },

  async getDesignOrderDetail(requestId) {
    try {
      const data = await designOrderApi.detail(requestId)
      return success(data?.data || data)
    } catch (error) {
      return failure(error, '设计订单详情读取失败', { data: {} })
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
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
        method: 'POST',
        data: { content, attachments, activeRoleKey: role.key },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发送设计主管 AI 消息失败')
    }
  },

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
        timeout: 120000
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

  async bootstrapApproval(sessionId) {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/bootstrap`,
        method: 'POST',
        data: { activeRoleKey: role.key, roleResident: role.key },
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '设计主管审批待办读取失败', { state: {} })
    }
  },

  async openApprovalDetail(sessionId, payload = {}) {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/detail`,
        method: 'POST',
        data: { ...payload, activeRoleKey: role.key, roleResident: role.key },
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '设计主管审批详情打开失败', { state: {} })
    }
  },

  async submitApprovalAction(sessionId, payload = {}) {
    const role = currentRoleContext()
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/procurement/approval/action`,
        method: 'POST',
        data: { ...payload, activeRoleKey: role.key, roleResident: role.key },
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '设计主管审批提交失败', { state: {} })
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
  }
}
