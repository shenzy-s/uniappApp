import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http, request } from '../request'
import { designOrderApi } from './order'
import { prepareNamedWechatUpload } from '../../utils/wechatUploadFile'
import { uploadMultipartFile } from './uploadFileCompat'
import { markServiceNetworkFailure, resolveServiceUrl } from '../../utils/serviceEndpoint'

const ROLE_CONTEXT = {
  key: 'design_manager',
  label: '设计主管',
  title: '设计主管常驻会话'
}

const ROLE_CONTEXTS = Object.freeze({
  design_manager: ROLE_CONTEXT,
  mold_manager: {
    key: 'mold_manager',
    label: '模具总经理',
    title: '模具总经理工作台'
  }
})

const DESIGN_UPLOAD_TIMEOUT = 300000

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

function responseCandidates(payload) {
  if (!payload || typeof payload !== 'object') return []
  return [payload, payload.data, payload.result, payload.payload]
    .filter((item) => item && typeof item === 'object')
}

function designUploadResponseDecision(payload) {
  return firstNonEmptyText(
    ...responseCandidates(payload).flatMap((item) => [item.decision, item.decision_code, item.decisionCode])
  ).toLowerCase()
}

function designUploadResponseStatus(payload) {
  return firstNonEmptyText(
    ...responseCandidates(payload).flatMap((item) => [item.status, item.state, item.resultStatus, item.result_status])
  ).toLowerCase()
}

function designUploadBusinessFailure(payload) {
  if (!payload || typeof payload !== 'object') return true
  const candidates = responseCandidates(payload)
  const decision = designUploadResponseDecision(payload)
  const status = designUploadResponseStatus(payload)
  if (/(parse_failed|missing_token|unauthorized|forbidden|denied|failed|failure|error|rejected)/i.test(decision)) return true
  if (/(^|[._-])(failed|failure|error|rejected|unauthorized|forbidden)([._-]|$)/i.test(status)) return true
  return candidates.some((item) => {
    if (item.success === false || item.ok === false) return true
    const code = Number(item.code)
    return Number.isFinite(code) && code >= 400
  })
}

function designUploadBusinessMessage(payload, fallback) {
  const candidates = responseCandidates(payload)
  return firstNonEmptyText(
    ...candidates.flatMap((item) => [
      item.assistant_message,
      item.assistantMessage,
      item.error,
      item.error_message,
      item.errorMessage,
      responseErrorMessage(item, '')
    ]),
    fallback
  )
}

function fileNameFromPath(filePath) {
  return String(filePath || '').replace(/\\/g, '/').split('/').pop() || ''
}

function caigouUrl(path) {
  return resolveServiceUrl('agent', path)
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

  return request({ url, method, data, header, timeout, service: 'agent' })
}

async function caigouUploadFile({ url, filePath, fileName = '', name = 'file', formData = {}, timeout = 120000 }) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'x-client-surface': 'uniapp'
  }
  if (hasText(token)) {
    const authorization = `Bearer ${token}`
    header.Authorization = authorization
    header['x-procurement-token'] = authorization
    header['x-erp-token'] = authorization
    header['x-erp-authorization'] = authorization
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
  const state = response.state || response.data?.state || response.session?.state || {}
  const approvalState = response.approvalState || response.data?.approvalState || response.data?.data?.approvalState
  if (!approvalState || typeof approvalState !== 'object') return state
  const profile = String(approvalState.profile || currentRoleContext().key || '').trim().toLowerCase().replace(/-/g, '_')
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
          roleContextTitle: role.title
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '创建设计主管工作台失败', { state: {} })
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
      return failure(error, '加载设计主管工作台失败', { state: {} })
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

  /**
   * 读取 MoldPilot 部门排产待办的处理上下文（ERP 权威接口）。
   *
   * 返回 taskStatus / version / segments / feedback，提交前必须先取版本号，
   * 否则 ERP 会以 expectedVersion 不匹配为由拒绝。
   */
  async getMoldPilotLaneContext(notificationId) {
    const id = String(notificationId || '').trim()
    if (!id) return failure(new Error('缺少待办 ID'), '缺少待办 ID，请刷新后重试')
    try {
      const data = await caigouRequest({
        url: `/api/production/moldpilot-lane-todos/${encodeURIComponent(id)}`
      })
      return success(data)
    } catch (error) {
      return failure(error, '读取排产待办详情失败')
    }
  },

  /**
   * 提交 MoldPilot 部门排产待办的处理结果（ERP 权威契约，一次性提交）。
   *
   * payload 必须包含：decision、comment、segments（采购三类日期）、
   * expectedVersion、idempotencyKey；采购单外送 proposedStart/proposedEnd。
   * 旧的 finalize / nodes 两段式字段已停用，多传会被 ERP 以 extra=forbid 拒绝。
   */
  async submitMoldPilotLaneFeedback(notificationId, payload = {}) {
    const id = String(notificationId || '').trim()
    if (!id) return failure(new Error('缺少待办 ID'), '缺少待办 ID，请刷新后重试')
    try {
      const data = await caigouRequest({
        url: `/api/production/moldpilot-lane-todos/${encodeURIComponent(id)}/feedback`,
        method: 'POST',
        data: payload
      })
      return success(data)
    } catch (error) {
      return failure(error, '提交排产待办失败')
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
        data = await http.get('/workflow/myTodo', query)
      } catch (myTodoError) {
        data = await http.get('/workflow/roleTodo', {
          roleKey: 'mold_manager',
          ...query
        })
      }
      const rows = normalizeAttachedOrderCostingTodoRows(data)
      return success(rows)
    } catch (error) {
      return failure(error, '加载 ERP 业务待办失败', { data: [] })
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
      const response = await designOrderApi.detail(requestId)
      if (Number(response?.code) !== API_CODE_SUCCESS) {
        return {
          code: response?.code ?? 500,
          statusCode: response?.statusCode ?? response?.code ?? 500,
          message: response?.message || '设计订单详情读取失败',
          data: response?.data || {}
        }
      }
      const nested = response?.data
      const data = nested && typeof nested === 'object' && Object.keys(nested).length
        ? nested
        : response
      return success(data)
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
        normalized.file_name,
        fileNameFromPath(filePath)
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
      if (designUploadBusinessFailure(data)) {
        throw new Error(designUploadBusinessMessage(data, '设计上传解析失败'))
      }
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
