import { API_CODE_SUCCESS, BASE_URL, CAIGOU_API_URL, STORAGE_KEY_TOKEN, TIMEOUT } from '../../constants/app'
import { http } from '../request'

function hasText(value) {
  return value !== undefined && value !== null && String(value).trim() !== ''
}

function caigouErrorMessage(value) {
  if (Array.isArray(value)) {
    return value.map(caigouErrorMessage).filter(Boolean).join('；')
  }
  if (value && typeof value === 'object') {
    const location = Array.isArray(value.loc)
      ? value.loc.filter((part) => String(part) !== 'body').join('.')
      : ''
    const message = caigouErrorMessage(value.msg ?? value.message ?? value.detail)
    return [location, message].filter(Boolean).join('：')
  }
  return hasText(value) ? String(value).trim() : ''
}

function caigouUrl(path) {
  const base = String(CAIGOU_API_URL || '').replace(/\/$/, '')
  return String(path).startsWith('http') ? path : `${base}${String(path).startsWith('/') ? path : `/${path}`}`
}

function erpApiUrl(path) {
  const base = String(BASE_URL || '').replace(/\/$/, '')
  return String(path).startsWith('http') ? path : `${base}${String(path).startsWith('/') ? path : `/${path}`}`
}

function procurementAuthHeader(activeRoleKey = '') {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const header = {
    Accept: 'application/json',
    'Content-Type': 'application/json'
  }
  if (hasText(token)) {
    header.Authorization = `Bearer ${token}`
    header['x-procurement-token'] = `Bearer ${token}`
    header['x-erp-token'] = `Bearer ${token}`
    header['x-erp-authorization'] = `Bearer ${token}`
  }
  if (hasText(activeRoleKey)) {
    header['x-agent-role-resident'] = String(activeRoleKey).trim().toLowerCase()
  }
  return header
}

function caigouRequest({ url, method = 'GET', data = null, timeout = TIMEOUT, activeRoleKey = '', header = null }) {
  return new Promise((resolve, reject) => {
    uni.request({
      url: caigouUrl(url),
      method,
      data,
      header: { ...procurementAuthHeader(activeRoleKey), ...(header || {}) },
      timeout,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        const message = caigouErrorMessage(res.data?.detail || res.data?.message || res.data?.msg)
        const error = new Error(message || `CAIGOU 请求失败 (${res.statusCode})`)
        error.statusCode = res.statusCode
        reject(error)
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'CAIGOU 网络请求失败'))
      }
    })
  })
}

function erpRequest({ url, method = 'GET', data = null, timeout = TIMEOUT }) {
  return new Promise((resolve, reject) => {
    uni.request({
      url: erpApiUrl(url),
      method,
      data,
      header: procurementAuthHeader(),
      timeout,
      success: (res) => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data)
          return
        }
        const message = caigouErrorMessage(res.data?.detail || res.data?.message || res.data?.msg)
        reject(new Error(message || `ERP 请求失败 (${res.statusCode})`))
      },
      fail: (error) => {
        reject(new Error(error.errMsg || 'ERP 网络请求失败'))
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

function unwrapDataEnvelope(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value
  if (value.data !== undefined && (value.code !== undefined || value.success !== undefined)) return value.data
  return value
}

function failure(error, fallback, defaults = {}) {
  return {
    code: 500,
    message: error?.message || fallback,
    ...(Number(error?.statusCode) ? { statusCode: Number(error.statusCode) } : {}),
    ...defaults
  }
}

function assertErpSuccess(response = {}, fallback = '请求失败') {
  const source = record(response)
  const code = Number(source.code)
  if (
    source.success === false ||
    (source.code !== undefined && code !== 0 && code !== API_CODE_SUCCESS)
  ) {
    const error = new Error(source.message || source.msg || fallback)
    if (Number.isFinite(code)) error.statusCode = code
    throw error
  }
}

async function submitProductionExceptionAction(url, payload = {}, fallback = '异常处理提交失败') {
  const data = await http.post(url, payload, {
    timeout: 120000,
    header: {
      ...procurementAuthHeader(),
      ...(payload.idempotencyKey ? { 'Idempotency-Key': payload.idempotencyKey } : {})
    }
  })
  assertErpSuccess(data, fallback)
  return success(data?.data || data)
}

function normalizeState(response = {}) {
  return response.state || response.data?.state || {}
}

function normalizeList(response = {}) {
  if (Array.isArray(response)) return response
  let current = response
  for (let depth = 0; depth < 3 && current && typeof current === 'object'; depth += 1) {
    for (const key of ['items', 'tasks', 'rows', 'records', 'list', 'results']) {
      if (Array.isArray(current[key])) return current[key]
    }
    if (Array.isArray(current.data)) return current.data
    current = current.data
  }
  return []
}

function recordRows(value) {
  return Array.isArray(value)
    ? value.filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    : []
}

function normalizeProductionExceptionTodoView(response = {}) {
  assertErpSuccess(response, '供应商异常待办读取失败')
  if (Array.isArray(response)) return { items: recordRows(response), archivedItems: [] }
  const payload = response?.data !== undefined ? response.data : response
  if (Array.isArray(payload)) return { items: recordRows(payload), archivedItems: [] }
  const source = record(payload)
  return {
    items: recordRows(source.items || source.rows || response?.items || response?.rows),
    archivedItems: recordRows(
      source.archivedItems || source.archived_items || response?.archivedItems || response?.archived_items
    )
  }
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function buildQuery(params = {}) {
  const query = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&')
  return query ? `?${query}` : ''
}

function getRecordArray(value) {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === 'object' && !Array.isArray(item)) : []
}

function compactScalar(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const text = String(value).trim()
  return text || null
}

function numericScalar(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!text) return null
  const number = Number(text)
  return Number.isFinite(number) ? number : null
}

function purchaseWorkbenchSplitRowsFromResponse(response = {}) {
  const payload = unwrapDataEnvelope(response)
  if (Array.isArray(payload)) return getRecordArray(payload)
  const source = record(payload)
  for (const key of ['rows', 'items', 'records', 'list', 'results', 'data']) {
    const rows = getRecordArray(source[key])
    if (rows.length) return rows
  }
  return []
}

function splitWorkbenchNumericRequestId(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  const text = String(value).trim()
  if (/^\d+$/.test(text)) return text
  const match = text.match(/(?:erp:(?:request|split):|(?:request|split)[:#-]?)(\d+)$/i)
  return match?.[1] || null
}

async function resolvePurchaseWorkbenchSplitRequestId(requestIdOrNo) {
  const directRequestId = splitWorkbenchNumericRequestId(requestIdOrNo)
  if (directRequestId) return directRequestId
  const requestNo = String(requestIdOrNo || '').trim().toUpperCase()
  if (!requestNo) throw new Error('缺少采购申请号，无法加载拆单详情。')
  const response = await http.get('/purchase/workbench/split/list')
  const matched = purchaseWorkbenchSplitRowsFromResponse(response)
    .find((row) => String(row.requestNo ?? row.request_no ?? '').trim().toUpperCase() === requestNo)
  const resolvedRequestId = splitWorkbenchNumericRequestId(matched?.requestId ?? matched?.request_id ?? matched?.id)
  if (!resolvedRequestId) {
    throw new Error(`未找到 ${requestNo} 对应的待拆单申请，请刷新订单中心后重试。`)
  }
  return resolvedRequestId
}

function splitDetailCandidateRecords(root = {}) {
  const source = record(root)
  const payload = record(source.payload)
  const data = record(source.data)
  return [
    source,
    record(source.detail),
    record(source.splitDetail),
    record(source.split_detail),
    record(source.erpSplitDetail),
    record(source.erp_split_detail),
    data,
    record(data.detail),
    record(data.splitDetail),
    record(data.split_detail),
    record(data.erpSplitDetail),
    record(data.erp_split_detail),
    payload,
    record(payload.detail),
    record(payload.splitDetail),
    record(payload.split_detail),
    record(payload.erpSplitDetail),
    record(payload.erp_split_detail)
  ].filter((item) => Object.keys(item).length)
}

function purchaseWorkbenchSplitDetailHasData(detail = {}) {
  return [
    detail.pendingDetails,
    detail.pending_details,
    detail.details,
    detail.requestDetails,
    detail.request_details,
    detail.groupDetails,
    detail.group_details,
    detail.groups,
    detail.splitGroups,
    detail.split_groups
  ].some((value) => getRecordArray(value).length > 0)
}

function purchaseWorkbenchSplitDetailFromResponse(response = {}) {
  const payload = unwrapDataEnvelope(response)
  const root = record(payload)
  return splitDetailCandidateRecords(root).find(purchaseWorkbenchSplitDetailHasData) || root
}

function buyerSplitConfirmAssignments(groups = []) {
  const assignments = getRecordArray(groups).flatMap((group, groupIndex) => {
    const targetGroupKey = compactScalar(
      group.targetGroupKey ||
        group.groupKey ||
        group.erpGroupKey ||
        group.erpSplitGroupKey ||
        group.erpGroupId ||
        group.erpSplitGroupId ||
        group.groupNo
    )
    if (!targetGroupKey) {
      throw new Error(`拆单组 ${groupIndex + 1} 缺少 ERP groupKey。`)
    }
    const groupReceiveSiteId = numericScalar(group.receiveSiteId)
    const groupReceiveSiteName = compactScalar(group.receiveSiteName)
    const groupReceiveSiteType = compactScalar(group.receiveSiteType)
    const groupReceiveAddressSnapshot = compactScalar(group.receiveAddressSnapshot)
    return getRecordArray(group.details).map((detail, detailIndex) => {
      const requestDetailId = numericScalar(
        detail.requestDetailId || detail.request_detail_id || detail.detailId || detail.detail_id || detail.id
      )
      if (requestDetailId === null) {
        throw new Error(`拆单组 ${groupIndex + 1} 第 ${detailIndex + 1} 条明细缺少 requestDetailId。`)
      }
      return {
        requestDetailId,
        targetGroupKey,
        receiveSiteId: numericScalar(detail.receiveSiteId) ?? groupReceiveSiteId,
        receiveSiteName: compactScalar(detail.receiveSiteName) ?? groupReceiveSiteName,
        receiveSiteType: compactScalar(detail.receiveSiteType) ?? groupReceiveSiteType,
        receiveAddressSnapshot:
          compactScalar(detail.receiveAddressSnapshot) ??
          groupReceiveAddressSnapshot ??
          compactScalar(detail.receiveSiteName) ??
          groupReceiveSiteName
      }
    })
  })
  if (!assignments.length) {
    throw new Error('当前拆单组无法构造 ERP 发布询价明细。')
  }
  return assignments
}

export const purchaseAiWorkbenchApi = {
  async queryProcurementStatus(input = {}) {
    const query = String(input.query || '').trim()
    const shipmentStatus = String(input.shipmentStatus || 'all').trim()
    if (!query) {
      return failure(new Error('请输入模具号、申请单或订单号'), '采购状态查询失败', { data: { orders: [] } })
    }
    const filters = { keyword: query }
    if (shipmentStatus && shipmentStatus !== 'all') filters.deliveryStatus = shipmentStatus
    try {
      const response = await http.post('/api/ai/procurement/query', {
        intent: 'list_orders',
        scope: 'current_user',
        question: query,
        filters,
        pageNum: 1,
        pageSize: 50,
        readOnly: true
      })
      if (response?.code !== undefined && Number(response.code) !== 200) {
        throw new Error(response?.msg || response?.message || '采购状态查询失败')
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
      return failure(error, '采购状态查询失败', { data: { orders: [] } })
    }
  },

  async createPurchaseChatSession(title = '采购人员工作台') {
    try {
      const data = await caigouRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title,
          roleContextKey: 'purchase_user',
          roleContextLabel: '采购人员',
          roleContextTitle: '采购人员长期对话'
        }
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '创建采购人员工作台失败', { state: {} })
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
      // 当前 management-system 已不再提供 /api/procurement/role-todos；
      // 采购待办由采购订单执行列表和 role-queue 摘要承接，这里保留空结果兼容旧 UI。
      return success([])
    } catch (error) {
      return failure(error, '加载 ERP 业务待办失败', { data: [] })
    }
  },

  async listProductionExceptionTodos() {
    try {
      const data = await http.get('/api/agent/procurement/actions/production-exception-todos')
      return success(normalizeProductionExceptionTodoView(data))
    } catch (error) {
      return failure(error, '供应商异常待办读取失败', { data: { items: [], archivedItems: [] } })
    }
  },

  async listProductionExceptionLaunchOptions() {
    try {
      const data = await http.get('/api/agent/procurement/actions/production-exception-negotiation/launch-options')
      assertErpSuccess(data, '跟单供应商读取失败')
      return success({
        orders: recordRows(data?.data?.orders || data?.orders)
      })
    } catch (error) {
      return failure(error, '跟单供应商读取失败', { data: { orders: [] } })
    }
  },

  async submitProductionExceptionApproval(payload = {}) {
    try {
      return await submitProductionExceptionAction(
        '/api/agent/procurement/actions/production-exception-negotiation/approval-decision',
        payload,
        '供应商异常审批失败'
      )
    } catch (error) {
      return failure(error, '供应商异常审批失败')
    }
  },

  async startProductionExceptionNegotiation(payload = {}) {
    try {
      return await submitProductionExceptionAction(
        '/api/agent/procurement/actions/production-exception-negotiation',
        payload,
        '发起供应商异常协商失败'
      )
    } catch (error) {
      return failure(error, '发起供应商异常协商失败')
    }
  },

  async confirmProductionExceptionNegotiation(payload = {}) {
    try {
      return await submitProductionExceptionAction(
        '/api/agent/procurement/actions/production-exception-negotiation/buyer-confirm',
        payload,
        '确认供应商异常方案失败'
      )
    } catch (error) {
      return failure(error, '确认供应商异常方案失败')
    }
  },

  async archiveProductionExceptionNegotiation(payload = {}) {
    try {
      return await submitProductionExceptionAction(
        '/api/agent/procurement/actions/production-exception-negotiation/archive',
        payload,
        '归档供应商异常失败'
      )
    } catch (error) {
      return failure(error, '归档供应商异常失败')
    }
  },

  async reopenProductionExceptionNegotiation(payload = {}) {
    try {
      return await submitProductionExceptionAction(
        '/api/agent/procurement/actions/production-exception-negotiation/reopen',
        payload,
        '重开供应商异常失败'
      )
    } catch (error) {
      return failure(error, '重开供应商异常失败')
    }
  },

  async listPendingQualityDispatch(limit = 50) {
    try {
      const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 50)
      const data = await http.get(`/system/repair/quality/pending?limit=${encodeURIComponent(String(safeLimit))}`)
      return success(normalizeList(data?.data?.rows || data?.rows || data?.data || data))
    } catch (error) {
      return failure(error, '品质分发待办读取失败', { data: [] })
    }
  },

  async listPurchaseOrders(params = {}, options = {}) {
    return this.listProcurementPurchaseOrders(params, options)
  },

  async listProcurementPurchaseOrders(params = {}, options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/purchase-orders${buildQuery(params)}`,
        activeRoleKey: options.activeRoleKey,
        timeout: options.timeout || TIMEOUT
      })
      return success(normalizeList(data))
    } catch (error) {
      const statusCode = Number(error?.statusCode) || 500
      return failure(error, '采购订单读取失败', { code: statusCode, statusCode, data: [] })
    }
  },

  async listPurchaseTodoContext(params = {}, options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/purchase-todo-context${buildQuery(params)}`,
        activeRoleKey: options.activeRoleKey,
        timeout: options.timeout || TIMEOUT
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      const statusCode = Number(error?.statusCode) || 500
      return failure(error, '采购工作台摘要读取失败', { code: statusCode, statusCode, data: null })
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

  async sendMessage(sessionId, content, attachments = [], options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`,
        method: 'POST',
        data: {
          content,
          attachments,
          activeRoleKey: options.activeRoleKey || undefined,
          displayContent: options.displayContent || undefined
        },
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '发送采购人员 AI 消息失败')
    }
  },

  async ensurePurchaseExecutionSession(input = {}) {
    try {
      const data = await caigouRequest({
        url: '/api/procurement/purchase-execution-sessions/ensure',
        method: 'POST',
        data: input,
        timeout: 120000
      })
      return success(data, { state: normalizeState(data) })
    } catch (error) {
      return failure(error, '打开采购执行会话失败', { state: {} })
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

  async getSplitDetail(requestIdOrNo) {
    try {
      const requestId = await resolvePurchaseWorkbenchSplitRequestId(requestIdOrNo)
      const data = await http.get(`/purchase/workbench/split/${encodeURIComponent(requestId)}`, null, {
        timeout: 120000
      })
      return success(purchaseWorkbenchSplitDetailFromResponse(data))
    } catch (error) {
      return failure(error, '加载 ERP 拆单详情失败', { data: {} })
    }
  },

  async claimPurchaseRequest(requestId, expectedVersion = 0) {
    try {
      // The summary endpoint may identify a pending request by request number
      // (or a prefixed key) instead of the numeric ERP id. Resolve it through
      // the same split-list lookup used by the detail endpoint before claiming.
      const rawRequestId = String(requestId ?? '').trim()
      const needsLookup = !/^\d+$/.test(rawRequestId) && /^(?:PR\d|erp:(?:request|split):|(?:request|split)[:#-]?)/i.test(rawRequestId)
      requestId = needsLookup
        ? await resolvePurchaseWorkbenchSplitRequestId(rawRequestId)
        : rawRequestId
      if (!requestId) throw new Error('缺少采购申请号，无法领取采购申请')
      const response = await http.post(`/purchase/workbench/requests/${encodeURIComponent(requestId)}/claim`, {
        expectedVersion: Number(expectedVersion) || 0
      }, {
        timeout: 120000
      })
      if (response?.code !== undefined && Number(response.code) !== API_CODE_SUCCESS) {
        throw new Error(response?.msg || response?.message || '领取采购申请失败')
      }
      return success(unwrapDataEnvelope(response), {
        message: response?.msg || response?.message || '领取成功'
      })
    } catch (error) {
      return failure(error, '领取采购申请失败')
    }
  },

  async getSplitAdjustmentContext(requestId, options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/split-adjustments/context/${encodeURIComponent(requestId)}`,
        activeRoleKey: options.activeRoleKey,
        timeout: 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '读取 ERP 临时分组信息失败')
    }
  },

  async saveSplitTemporaryGroup(requestId, payload = {}, options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/split-adjustments/context/${encodeURIComponent(requestId)}/temporary-groups`,
        method: 'PUT',
        data: payload,
        activeRoleKey: options.activeRoleKey,
        timeout: 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '保存 ERP 临时分组失败')
    }
  },

  async deleteSplitTemporaryGroup(requestId, clientGroupKey, options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/split-adjustments/context/${encodeURIComponent(requestId)}/temporary-groups/${encodeURIComponent(clientGroupKey)}`,
        method: 'DELETE',
        activeRoleKey: options.activeRoleKey,
        timeout: 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '删除 ERP 临时分组失败')
    }
  },

  async previewSplitAdjustment(payload = {}, options = {}) {
    try {
      const data = await caigouRequest({
        url: '/api/procurement/split-adjustments/preview',
        method: 'POST',
        data: payload,
        activeRoleKey: options.activeRoleKey,
        timeout: 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '保存 ERP 拆单分组方案失败')
    }
  },

  async submitSplitAdjustment(adjustmentId, payload = {}, idempotencyKey = '', options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/split-adjustments/${encodeURIComponent(adjustmentId)}/submit`,
        method: 'POST',
        data: payload,
        header: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : null,
        activeRoleKey: options.activeRoleKey,
        timeout: 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '确认执行 ERP 已保存分组失败')
    }
  },

  async listSplitAdjustments(requestId, options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/split-adjustments?requestId=${encodeURIComponent(requestId)}`,
        activeRoleKey: options.activeRoleKey,
        timeout: 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '读取 ERP 拆单调整记录失败')
    }
  },

  async publishBuyerTaskInquiry(taskId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/buyer-tasks/${encodeURIComponent(taskId)}/publish-inquiry`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '采购任务拆单提交失败')
    }
  },

  async previewSplitMode(payload = {}) {
    try {
      const response = await http.post('/purchase/workbench/split/mode-preview', {
        requestId: Number(payload.requestId),
        splitMode: payload.splitMode || 'auto_split'
      }, {
        timeout: 120000
      })
      if (response?.code !== undefined && Number(response.code) !== API_CODE_SUCCESS) {
        throw new Error(response?.msg || response?.message || '钢料处理方式预览失败')
      }
      return success(unwrapDataEnvelope(response), {
        message: response?.msg || response?.message || 'success'
      })
    } catch (error) {
      return failure(error, '钢料处理方式预览失败')
    }
  },

  async publishInquiry(requestId, payload = {}) {
    try {
      const splitMode = payload.splitMode || undefined
      const readyAdjustmentId = payload.expectedAdjustmentId ?? undefined
      const confirmPayload = {
        requestId: Number(requestId),
        splitMode,
        expectedSplitModeVersion: payload.expectedSplitModeVersion ?? undefined,
        expectedAdjustmentId: readyAdjustmentId,
        assignments: splitMode === 'no_split' || readyAdjustmentId ? [] : buyerSplitConfirmAssignments(payload.groups),
        receiveSiteId: splitMode === 'no_split' ? Number(payload.receiveSiteId) : undefined,
        autoRoute: payload.autoRoute !== false
      }
      const response = await http.post('/purchase/workbench/split/confirm', {
        ...confirmPayload
      }, {
        timeout: 120000
      })
      if (response?.code !== undefined && Number(response.code) !== 200) {
        throw new Error(response?.msg || response?.message || '拆单提交失败')
      }
      return success(response?.data ?? response, { message: response?.msg || response?.message || 'success' })
    } catch (error) {
      return failure(error, '拆单提交失败')
    }
  },

  async submitQuotes(purchaseOrderId, payload = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/purchase-orders/${encodeURIComponent(purchaseOrderId)}/submit-quotes`,
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '截单比价失败')
    }
  },

  async listPriceApprovalApprovers() {
    try {
      const data = await erpRequest({
        url: erpApiUrl('/purchase/price-approval/approvers'),
        timeout: 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '价格审批人加载失败')
    }
  },

  async getPurchaseOrder(purchaseOrderId, options = {}) {
    try {
      const query = buildQuery({
        includeAuthoritative: options.includeAuthoritative,
        view: options.view
      })
      const data = await caigouRequest({
        url: `/api/procurement/purchase-orders/${encodeURIComponent(purchaseOrderId)}${query}`,
        activeRoleKey: options.activeRoleKey,
        timeout: options.timeout || 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '采购订单详情读取失败')
    }
  },

  async getPurchaseOrderDetails(purchaseOrderId, options = {}) {
    return this.getPurchaseOrderTab(purchaseOrderId, 'details', options)
  },

  async getPurchaseOrderQuotes(purchaseOrderId, options = {}) {
    return this.getPurchaseOrderTab(purchaseOrderId, 'quotes', options)
  },

  async getPurchaseOrderFulfillment(purchaseOrderId, options = {}) {
    return this.getPurchaseOrderTab(purchaseOrderId, 'fulfillment', options)
  },

  async getPurchaseOrderTab(purchaseOrderId, tab, options = {}) {
    try {
      const data = await caigouRequest({
        url: `/api/procurement/purchase-orders/${encodeURIComponent(purchaseOrderId)}/${encodeURIComponent(tab)}`,
        activeRoleKey: options.activeRoleKey,
        timeout: options.timeout || 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '采购订单详情读取失败')
    }
  },

  async getQuoteApprovalPreview(groupId) {
    try {
      const data = await http.get(`/purchase/decision/${encodeURIComponent(groupId)}/quote-approval-preview`, null, {
        timeout: 120000
      })
      return success(unwrapDataEnvelope(data))
    } catch (error) {
      return failure(error, '加载报价比价数据失败')
    }
  },

  async submitPriceApproval(purchaseOrderId, payload = {}) {
    try {
      const groupId = payload.groupId ?? payload.group_id
      const data = await erpRequest({
        url: erpApiUrl(`/purchase/decision/${encodeURIComponent(groupId)}/hardware-quote`),
        method: 'POST',
        data: {
          approverId: payload.approverId ?? payload.approver_id,
          remark: payload.remark
        },
        timeout: 120000
      })
      return success(unwrapDataEnvelope(data))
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
  },

  async submitProcurementExceptionReport(payload = {}) {
    try {
      const data = await caigouRequest({
        url: '/api/procurement/exception-reports',
        method: 'POST',
        data: payload,
        timeout: 120000
      })
      return success(data)
    } catch (error) {
      return failure(error, '采购异常上报失败')
    }
  }
}

