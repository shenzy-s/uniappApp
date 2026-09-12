import { http } from '../request'

function ensureSuccess(res, fallbackMessage) {
  if (res == null) throw new Error(fallbackMessage)
  if (res.code == null || res.code === 200) return res
  throw new Error(res.msg || res.message || fallbackMessage)
}

function sanitizeQuery(params) {
  const next = {}
  Object.keys(params || {}).forEach((key) => {
    const value = params[key]
    if (value !== undefined && value !== null && value !== '') next[key] = value
  })
  return next
}

function unwrapData(res, fallbackMessage) {
  const payload = ensureSuccess(res, fallbackMessage)
  return payload?.data ?? payload?.result ?? payload ?? {}
}

function numberValue(value) {
  if (value === undefined || value === null || value === '') return undefined
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : undefined
}

function parseStructured(value, fallback) {
  if (Array.isArray(value)) return value
  if (value && typeof value === 'object') return value
  if (typeof value !== 'string' || !value.trim()) return fallback
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : fallback
  } catch (error) {
    return fallback
  }
}

function normalizeAttachments(value) {
  const parsed = parseStructured(value, value)
  const rows = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object'
      ? [parsed]
      : String(parsed || '').split(',').map((item) => item.trim()).filter(Boolean)
  return rows.map((item, index) => {
    if (item && typeof item === 'object') {
      const url = item.url ?? item.fileUrl ?? item.file_url ?? item.path ?? item.resource ?? ''
      return {
        ...item,
        name: item.name ?? item.fileName ?? item.file_name ?? `附件${index + 1}`,
        url,
      }
    }
    return { name: String(item).split('/').pop() || `附件${index + 1}`, url: String(item) }
  }).filter((item) => item.url)
}

function normalizeAssignees(value) {
  const rows = parseStructured(value, [])
  return (Array.isArray(rows) ? rows : []).map((item = {}) => ({
    ...item,
    deptKey: item.deptKey ?? item.dept_key ?? item.dispatchDeptKey ?? item.dispatch_dept_key ?? '',
    deptLabel: item.deptLabel ?? item.dept_label ?? item.responsibleDeptName ?? item.responsible_dept_name ?? '',
    userId: numberValue(item.userId ?? item.user_id ?? item.responsibleUserId ?? item.responsible_user_id),
    userName: item.userName ?? item.user_name ?? item.responsibleUserName ?? item.responsible_user_name ?? '',
    solutionContent: item.solutionContent ?? item.solution_content ?? '',
    solutionAttachments: normalizeAttachments(item.solutionAttachments ?? item.solution_attachments),
  }))
}

function normalizeDispatchPlan(value) {
  const parsed = parseStructured(value, {})
  if (!parsed || Array.isArray(parsed)) return {}
  const plan = { ...parsed }
  const aliases = {
    executionMode: 'execution_mode',
    internalRequired: 'internal_required',
    internalCompleted: 'internal_completed',
    supplierRequired: 'supplier_required',
    supplierCompleted: 'supplier_completed',
    supplierActivated: 'supplier_activated',
    internalAssignees: 'internal_assignees',
    supplierCollaborations: 'supplier_collaborations',
  }
  Object.keys(aliases).forEach((key) => {
    if (plan[key] === undefined && plan[aliases[key]] !== undefined) plan[key] = plan[aliases[key]]
  })
  if (plan.internalAssignees !== undefined) plan.internalAssignees = normalizeAssignees(plan.internalAssignees)
  if (plan.assignees !== undefined) plan.assignees = normalizeAssignees(plan.assignees)
  if (plan.supplierCollaborations !== undefined) {
    const rows = parseStructured(plan.supplierCollaborations, [])
    plan.supplierCollaborations = (Array.isArray(rows) ? rows : []).map(normalizeSupplierCollaboration)
  }
  return plan
}

function normalizeSupplierCollaboration(value) {
  const source = value && typeof value === 'object' ? value : {}
  const detailIds = parseStructured(source.purchaseOrderDetailIds ?? source.purchase_order_detail_ids, [])
  return {
    ...source,
    supplierId: numberValue(source.supplierId ?? source.supplier_id),
    supplierName: source.supplierName ?? source.supplier_name ?? '',
    orderNo: source.orderNo ?? source.order_no ?? '',
    stage: source.stage ?? source.currentStage ?? source.current_stage ?? '',
    status: source.status ?? '',
    purchaseOrderId: numberValue(source.purchaseOrderId ?? source.purchase_order_id),
    purchaseOrderDetailIds: (Array.isArray(detailIds) ? detailIds : [])
      .map(numberValue)
      .filter((id) => id > 0),
  }
}

function normalizeWorkflowEvents(value) {
  const rows = parseStructured(value, [])
  return (Array.isArray(rows) ? rows : []).map((item = {}) => ({
    ...item,
    stage: item.stage ?? item.workflowStage ?? item.workflow_stage ?? '',
    eventName: item.eventName ?? item.event_name ?? '',
    eventTime: item.eventTime ?? item.event_time ?? item.createdAt ?? item.created_at ?? '',
    operatorName: item.operatorName ?? item.operator_name ?? '',
  }))
}

const SELECTABLE_INSPECTION_RESULTS = ['qualified', 'partial', 'unqualified']

export function qualityLineHasReportedException(line = {}) {
  return Boolean(line.reportedException ?? line.reported_exception)
    || String(line.reportedExceptionType ?? line.reported_exception_type ?? '').trim() === 'supplier_delivery_weight_mismatch'
}

export function qualitySelectableExternalLines(order = {}) {
  const lines = Array.isArray(order?.lines) ? order.lines : []
  return lines.filter((line) => {
    const inspectionResult = String(line?.inspectionResult ?? line?.inspection_result ?? '').trim()
    return qualityLineHasReportedException(line) || SELECTABLE_INSPECTION_RESULTS.includes(inspectionResult)
  })
}

export function resolveQualityExternalDefaults(orders = [], externalType = 'supplier') {
  const expectedOrderType = externalType === 'processor' ? 'outsource_order' : 'purchase_order'
  const candidates = (Array.isArray(orders) ? orders : []).filter((order) => (
    String(order?.orderType ?? order?.order_type ?? 'purchase_order') === expectedOrderType
  ))
  const reportedCandidates = candidates.filter((order) => (
    qualitySelectableExternalLines(order).some(qualityLineHasReportedException)
  ))
  const selectedOrder = reportedCandidates.length === 1
    ? reportedCandidates[0]
    : (candidates.length === 1 ? candidates[0] : undefined)
  if (!selectedOrder) return { purchaseOrderId: undefined, purchaseOrderDetailIds: [] }

  const selectableLines = qualitySelectableExternalLines(selectedOrder)
  const reportedLines = selectableLines.filter(qualityLineHasReportedException)
  const selectedLines = reportedLines.length ? reportedLines : (selectableLines.length === 1 ? selectableLines : [])
  const purchaseOrderDetailIds = [...new Set(selectedLines
    .map((line) => numberValue(line.purchaseOrderDetailId ?? line.purchase_order_detail_id))
    .filter((value) => value > 0))]
  return {
    purchaseOrderId: numberValue(selectedOrder.purchaseOrderId ?? selectedOrder.purchase_order_id),
    purchaseOrderDetailIds,
  }
}

function normalizeSupplierOrders(value) {
  return (Array.isArray(value) ? value : []).map((order = {}) => ({
    ...order,
    orderType: order.orderType ?? order.order_type ?? 'purchase_order',
    purchaseOrderId: numberValue(order.purchaseOrderId ?? order.purchase_order_id),
    orderLabel: order.orderLabel ?? order.order_label ?? '',
    orderNo: order.orderNo ?? order.order_no ?? '',
    supplierId: numberValue(order.supplierId ?? order.supplier_id),
    supplierName: order.supplierName ?? order.supplier_name ?? '',
    buyerId: numberValue(order.buyerId ?? order.buyer_id),
    buyerName: order.buyerName ?? order.buyer_name ?? '',
    lines: (Array.isArray(order.lines) ? order.lines : []).map((line = {}) => ({
      ...line,
      purchaseOrderDetailId: numberValue(line.purchaseOrderDetailId ?? line.purchase_order_detail_id),
      materialNo: line.materialNo ?? line.material_no ?? '',
      materialName: line.materialName ?? line.material_name ?? '',
      partNo: line.partNo ?? line.part_no ?? '',
      partName: line.partName ?? line.part_name ?? '',
      quantity: line.quantity,
      unit: line.unit ?? '',
      inspectionResult: line.inspectionResult ?? line.inspection_result ?? '',
      inspectionResultLabel: line.inspectionResultLabel ?? line.inspection_result_label ?? '',
      qualifiedQuantity: line.qualifiedQuantity ?? line.qualified_quantity,
      unqualifiedQuantity: line.unqualifiedQuantity ?? line.unqualified_quantity,
      inspectionReason: line.inspectionReason ?? line.inspection_reason ?? '',
      reportedException: line.reportedException ?? line.reported_exception ?? false,
      reportedExceptionType: line.reportedExceptionType ?? line.reported_exception_type ?? '',
      reportedExceptionLabel: line.reportedExceptionLabel ?? line.reported_exception_label ?? '',
      reportedExceptionReason: line.reportedExceptionReason ?? line.reported_exception_reason ?? '',
    })),
  }))
}

export function normalizeQualityOrder(source = {}) {
  const currentNode = source.currentNode ?? source.current_node ?? source.stage ?? source.subStatus ?? source.sub_status ?? ''
  return {
    ...source,
    id: numberValue(source.id ?? source.repairOrderId ?? source.repair_order_id),
    repairOrderId: numberValue(source.repairOrderId ?? source.repair_order_id ?? source.id),
    repairNo: source.repairNo ?? source.repair_no ?? '',
    pendingSource: source.pendingSource ?? source.pending_source ?? '',
    exceptionId: numberValue(source.exceptionId ?? source.exception_id ?? source.sourceId ?? source.source_id),
    flowType: source.flowType ?? source.flow_type ?? '',
    workflowType: source.workflowType ?? source.workflow_type ?? '',
    stage: source.stage ?? source.workflowStage ?? source.workflow_stage ?? currentNode,
    currentNode,
    status: numberValue(source.status),
    abnormalStage: numberValue(source.abnormalStage ?? source.abnormal_stage),
    repairLevel: numberValue(source.repairLevel ?? source.repair_level),
    abnormalDesc: source.abnormalDesc ?? source.abnormal_desc ?? source.abnormalReason ?? source.abnormal_reason ?? '',
    projectDisplay: source.projectDisplay ?? source.project_display ?? source.projectNo ?? source.project_no ?? '',
    moldDisplay: source.moldDisplay ?? source.mold_display ?? source.moldNo ?? source.mold_no ?? '',
    partDisplay: source.partDisplay ?? source.part_display ?? source.partNo ?? source.part_no ?? '',
    reporterUserId: numberValue(source.reporterUserId ?? source.reporter_user_id ?? source.createdBy ?? source.created_by),
    reporterUserName: source.reporterUserName ?? source.reporter_user_name ?? '',
    reporterDeptName: source.reporterDeptName ?? source.reporter_dept_name ?? '',
    responsibleUserId: numberValue(source.responsibleUserId ?? source.responsible_user_id),
    responsibleUserName: source.responsibleUserName ?? source.responsible_user_name ?? '',
    responsibleDeptName: source.responsibleDeptName ?? source.responsible_dept_name ?? '',
    dispatchAssignees: normalizeAssignees(source.dispatchAssignees ?? source.dispatch_assignees),
    dispatchPlan: normalizeDispatchPlan(source.dispatchPlan ?? source.dispatch_plan),
    supplierCollaboration: source.supplierCollaboration || source.supplier_collaboration
      ? normalizeSupplierCollaboration(source.supplierCollaboration ?? source.supplier_collaboration)
      : null,
    workflowEvents: normalizeWorkflowEvents(source.workflowEvents ?? source.workflow_events),
    solutionSubmittedCount: numberValue(source.solutionSubmittedCount ?? source.solution_submitted_count),
    solutionTotalCount: numberValue(source.solutionTotalCount ?? source.solution_total_count),
    solutionPendingNames: parseStructured(source.solutionPendingNames ?? source.solution_pending_names, []),
    solutionAllSubmitted: source.solutionAllSubmitted ?? source.solution_all_submitted,
    reportedAt: source.reportedAt ?? source.reported_at ?? '',
    createdAt: source.createdAt ?? source.created_at ?? '',
    updatedAt: source.updatedAt ?? source.updated_at ?? '',
    solutionContent: source.solutionContent ?? source.solution_content ?? '',
    handlingResult: source.handlingResult ?? source.handling_result ?? '',
    impactAmount: source.impactAmount ?? source.impact_amount,
    deductionRequired: numberValue(source.deductionRequired ?? source.deduction_required),
    deductionAmount: source.deductionAmount ?? source.deduction_amount,
    reporterConfirmResult: numberValue(source.reporterConfirmResult ?? source.reporter_confirm_result),
    reporterConfirmComment: source.reporterConfirmComment ?? source.reporter_confirm_comment ?? '',
    attachments: normalizeAttachments(source.attachments ?? source.evidenceFiles ?? source.evidence_files),
  }
}

export function normalizeQualityFlow(source = {}) {
  const orderSource = source.repairOrder ?? source.repair_order ?? source.order ?? source
  const actions = source.actions ?? source.actionList ?? source.action_list ?? []
  const hasAllowedActions = Object.prototype.hasOwnProperty.call(source, 'availableActions')
    || Object.prototype.hasOwnProperty.call(source, 'available_actions')
    || Object.prototype.hasOwnProperty.call(source, 'allowedActions')
    || Object.prototype.hasOwnProperty.call(source, 'allowed_actions')
  const availableActions = source.availableActions ?? source.available_actions
    ?? source.allowedActions ?? source.allowed_actions ?? []
  return {
    repairOrder: normalizeQualityOrder(orderSource || {}),
    actions: (Array.isArray(actions) ? actions : []).map((item = {}) => ({
      ...item,
      actionCode: item.actionCode ?? item.action_code ?? '',
      actionName: item.actionName ?? item.action_name ?? '',
      actionContent: item.actionContent ?? item.action_content ?? '',
      operatorName: item.operatorName ?? item.operator_name ?? '',
      createdAt: item.createdAt ?? item.created_at ?? '',
      attachments: normalizeAttachments(item.attachments),
    })),
    plans: source.plans ?? [],
    reviews: source.reviews ?? [],
    progressList: source.progressList ?? source.progress_list ?? [],
    acceptances: source.acceptances ?? [],
    availableActions: Array.isArray(availableActions) ? availableActions.map(String) : [],
    hasAllowedActions,
  }
}

export function normalizeQualityContext(source = {}) {
  const order = normalizeQualityOrder(source)
  return {
    ...source,
    ...order,
    supplierOrders: normalizeSupplierOrders(source.supplierOrders ?? source.supplier_orders),
    dispatchAssignees: normalizeAssignees(source.dispatchAssignees ?? source.dispatch_assignees),
    dispatchPlan: normalizeDispatchPlan(source.dispatchPlan ?? source.dispatch_plan),
    attachments: normalizeAttachments(source.attachments),
  }
}

export const repairApi = {
  async list(params = {}) {
    return ensureSuccess(await http.get('/system/repair/list', sanitizeQuery(params)), '加载整修单列表失败')
  },

  async get(id) {
    return ensureSuccess(await http.get(`/system/repair/${encodeURIComponent(id)}`), '加载整修单详情失败')
  },

  async flow(id) {
    return ensureSuccess(await http.get(`/system/repair/${encodeURIComponent(id)}/flow`), '加载整修流程失败')
  },

  async create(data) {
    return ensureSuccess(await http.post('/system/repair', data), '新增整修单失败')
  },

  async update(data) {
    return ensureSuccess(await http.put('/system/repair', data), '修改整修单失败')
  },

  async delete(ids) {
    return ensureSuccess(await http.delete(`/system/repair/${encodeURIComponent(ids)}`), '删除整修单失败')
  },

  async listProjects(params = {}) {
    return ensureSuccess(await http.get('/system/project/list', sanitizeQuery(params)), '加载项目列表失败')
  },

  async listMolds(params = {}) {
    return ensureSuccess(await http.get('/system/mold/list', sanitizeQuery(params)), '加载模具列表失败')
  },

  async listParts(params = {}) {
    return ensureSuccess(await http.get('/system/part/list', sanitizeQuery(params)), '加载零件列表失败')
  },

  async listDepartments(params = {}) {
    return ensureSuccess(await http.get('/system/dept/list', sanitizeQuery(params)), '加载部门列表失败')
  },

  async listUsers(params = {}) {
    return ensureSuccess(await http.get('/system/user/list', sanitizeQuery(params)), '加载用户列表失败')
  }
}

/**
 * 品质异常处理的唯一移动端 API 入口。
 * 所有方法都复用 Web 端现有 URL，并把 ResponseUtil 的 data 层解包。
 */
export const qualityRepairApi = {
  async getFlow(repairId) {
    const data = unwrapData(
      await http.get(`/system/repair/${encodeURIComponent(repairId)}/flow`),
      '加载品质处理流程失败'
    )
    return normalizeQualityFlow(data)
  },

  async getContext(repairId) {
    const data = unwrapData(
      await http.get(`/system/repair/${encodeURIComponent(repairId)}/quality/context`),
      '加载品质处理上下文失败'
    )
    return normalizeQualityContext(data)
  },

  async listPending(params = {}) {
    const data = unwrapData(
      await http.get('/system/repair/quality/pending', sanitizeQuery(params)),
      '加载品质待办失败'
    )
    const rows = Array.isArray(data) ? data : data.rows ?? data.data ?? data.list ?? []
    const list = Array.isArray(rows) ? rows : []
    return {
      rows: list.map(normalizeQualityOrder),
      total: Number(Array.isArray(data) ? list.length : data.total ?? list.length),
    }
  },

  async listDeptUsers(dispatchDeptKey, repairOrderId) {
    const data = unwrapData(
      await http.get('/system/repair/quality/dept-users', sanitizeQuery({ dispatchDeptKey, repairOrderId })),
      '加载部门人员失败'
    )
    return Array.isArray(data.rows ?? data.data) ? (data.rows ?? data.data) : []
  },

  async dispatch(repairId, payload) {
    return unwrapData(
      await http.post(`/system/repair/${encodeURIComponent(repairId)}/quality/dispatch`, payload),
      '品质分发失败'
    )
  },

  async submitSolution(repairId, payload) {
    return unwrapData(
      await http.post(`/system/repair/${encodeURIComponent(repairId)}/quality/solution`, payload),
      '解决方法提交失败'
    )
  },

  async confirm(repairId, payload) {
    return unwrapData(
      await http.post(`/system/repair/${encodeURIComponent(repairId)}/quality/confirm`, payload),
      '方案确认失败'
    )
  },

  async remindReporter(repairId) {
    return unwrapData(
      await http.post(`/system/repair/${encodeURIComponent(repairId)}/quality/remind-confirm`),
      '提醒上报方失败'
    )
  },

  async archive(repairId, payload) {
    return unwrapData(
      await http.post(`/system/repair/${encodeURIComponent(repairId)}/quality/archive`, payload),
      '品质归档失败'
    )
  },

  async close(repairId, payload) {
    return unwrapData(
      await http.post(`/system/repair/${encodeURIComponent(repairId)}/quality/close`, payload),
      '品质关单失败'
    )
  },

  async getSupplierReturnSummary(inboundId) {
    return unwrapData(
      await http.get(`/purchase/supplier-return/inbound/${encodeURIComponent(inboundId)}/summary`),
      '加载供应商退货摘要失败'
    )
  },

  async createSupplierReturn(inboundId, payload = {}) {
    return unwrapData(
      await http.post(`/purchase/supplier-return/inbound/${encodeURIComponent(inboundId)}`, payload),
      '提交供应商退货失败'
    )
  },

  async listSettlementAdjustments(exceptionId) {
    return unwrapData(
      await http.get(`/production/exception/${encodeURIComponent(exceptionId)}/settlement-adjustments`),
      '加载结算差额失败'
    )
  },

  async createSettlementAdjustment(exceptionId, payload = {}) {
    return unwrapData(
      await http.post(`/production/exception/${encodeURIComponent(exceptionId)}/settlement-adjustments`, payload),
      '记录结算差额失败'
    )
  },

  async reverseSettlementAdjustment(exceptionId, adjustmentId, payload = {}) {
    return unwrapData(
      await http.post(`/production/exception/${encodeURIComponent(exceptionId)}/settlement-adjustments/${encodeURIComponent(adjustmentId)}/reverse`, payload),
      '冲销结算差额失败'
    )
  },

  async reopenProductionException(payload = {}) {
    const idempotencyKey = String(payload.idempotencyKey ?? payload.idempotency_key ?? '').trim()
    return unwrapData(
      await http.post('/api/agent/procurement/actions/production-exception-negotiation/reopen', payload, {
        timeout: 120000,
        header: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      }),
      '重开供应商异常失败'
    )
  },
}
