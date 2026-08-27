export const AI_TODO_SOURCES = new Set(['ai', 'agent', 'agent_ai', 'agent/ai'])
export const ERP_APPROVAL_TODO_TYPES = new Set([
  'approval',
  'approval_todo',
  'erp_approval',
  'workflow_approval'
])

export function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim()
    }
  }
  return ''
}

export function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

export function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.tasks)) return value.tasks
  return []
}

export const RECONCILE_QUALITY_GATED_BIZ_TYPES = new Set([
  'material',
  'hardware',
  'part_outsource'
])

export function reconcileCandidateQualityStatus(row = {}) {
  return firstText(row.qualityReconcileStatus, row.quality_reconcile_status).toLowerCase()
}

export function reconcileCandidateQualityConfirmedAt(row = {}) {
  return firstText(row.qualityReconcileConfirmedAt, row.quality_reconcile_confirmed_at)
}

export function reconcileCandidateBlockedReasons(row = {}) {
  const value = row.blockedReasons ?? row.blocked_reasons
  const reasonText = (reason) => {
    if (reason && typeof reason === 'object' && !Array.isArray(reason)) {
      return firstText(reason.code, reason.reason, reason.message, reason.label)
    }
    return firstText(reason)
  }
  if (Array.isArray(value)) return value.map(reasonText).filter(Boolean)
  const text = firstText(value)
  if (!text) return []
  if (text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text)
      if (Array.isArray(parsed)) return parsed.map(reasonText).filter(Boolean)
    } catch (error) {
      // Keep the original backend reason when legacy payloads contain plain text.
    }
  }
  return [text]
}

export function normalizeReconcileCandidate(row = {}) {
  return {
    ...row,
    qualityReconcileStatus: reconcileCandidateQualityStatus(row),
    qualityReconcileConfirmedAt: reconcileCandidateQualityConfirmedAt(row),
    blockedReasons: reconcileCandidateBlockedReasons(row)
  }
}

export function normalizeReconcileCandidateRows(value) {
  return normalizeList(value).map((row) => normalizeReconcileCandidate(row))
}

export function reconcileCandidateEligible(row = {}) {
  const value = row.eligible ?? row.isEligible ?? row.is_eligible
  if (value === true || value === 1) return true
  const normalized = String(value ?? '').trim().toLowerCase()
  return normalized === 'true' || normalized === '1'
}

export function reconcileLedgerSelectionKey(row = {}) {
  return firstText(row.ledgerId, row.ledger_id)
}

export function allReconcileMoldLedgersSelected(rows = [], selectedMap = {}) {
  const eligibleRows = normalizeList(rows)
    .filter((row) => reconcileCandidateEligible(row) && reconcileLedgerSelectionKey(row))
  return eligibleRows.length > 0 &&
    eligibleRows.every((row) => Boolean(selectedMap[reconcileLedgerSelectionKey(row)]))
}

export function toggleReconcileMoldLedgerSelection(rows = [], selectedMap = {}) {
  const eligibleRows = normalizeList(rows)
    .filter((row) => reconcileCandidateEligible(row) && reconcileLedgerSelectionKey(row))
  if (!eligibleRows.length) return { ...selectedMap }

  const shouldSelect = !allReconcileMoldLedgersSelected(eligibleRows, selectedMap)
  const next = { ...selectedMap }
  eligibleRows.forEach((row) => {
    next[reconcileLedgerSelectionKey(row)] = shouldSelect
  })
  return next
}

export function reconcileResponseDetails(value = {}) {
  const data = record(value)
  const details = normalizeList(data.details)
  return details.length ? details : normalizeList(data.rows)
}

export function reconcileResponseData(value = {}) {
  const source = record(value)
  const preview = record(source.preview)
  const responseData = record(source.data)
  const base = Object.keys(preview).length
    ? preview
    : Object.keys(responseData).length
      ? responseData
      : source
  const statement = record(base.statement)
  if (!Object.keys(statement).length) return base
  return {
    ...statement,
    ...base,
    details: reconcileResponseDetails(base)
  }
}

function reconcileApprovalStatusLabel(status = '') {
  return {
    approved: '已通过',
    completed: '已完成',
    done: '已完成',
    pending: '待处理',
    rejected: '已退回',
    not_started: '未开始'
  }[status] || '未开始'
}

function mergedReconcileApprovalStatus(statuses = []) {
  if (statuses.includes('rejected')) return 'rejected'
  if (statuses.includes('pending')) return 'pending'
  if (statuses.length && statuses.every((status) => ['approved', 'completed', 'done'].includes(status))) {
    return 'completed'
  }
  return 'not_started'
}

export function groupReconcileApprovalSteps(steps = []) {
  const grouped = new Map()
  normalizeList(steps)
    .map(record)
    .filter((step) => {
      const stepCode = firstText(step.stepCode, step.step_code).toUpperCase()
      const stepName = firstText(step.stepName, step.step_name)
      return !['START', 'END'].includes(stepCode) &&
        !(!stepCode && ['开始', '结束'].includes(stepName))
    })
    .forEach((step, index) => {
      const parsedOrder = Number(step.stepOrder ?? step.step_order)
      const order = Number.isFinite(parsedOrder) && parsedOrder > 0 ? parsedOrder : 10000 + index
      grouped.set(order, [...(grouped.get(order) || []), step])
    })

  return Array.from(grouped.entries())
    .sort(([left], [right]) => left - right)
    .map(([order, groupSteps]) => {
      const statuses = groupSteps.map((step) => (
        firstText(step.status, 'not_started').toLowerCase()
      ))
      const status = mergedReconcileApprovalStatus(statuses)
      const stepNames = groupSteps.map((step) => (
        firstText(step.stepName, step.step_name, '审批节点')
      ))
      const title = stepNames.length === 1
        ? stepNames[0]
        : `${stepNames.map((name) => name.replace(/确认$/, '')).join('/')}并行确认`
      const people = groupSteps.flatMap((step) => {
        const role = firstText(step.stepName, step.step_name, '审批节点').replace(/确认$/, '')
        const stepStatus = firstText(step.status, 'not_started').toLowerCase()
        const operatorName = firstText(step.operatorName, step.operator_name)
        const configuredNames = Array.from(new Set(
          normalizeList(step.approverNames ?? step.approver_names)
            .map((name) => firstText(name))
            .filter(Boolean)
        ))
        const names = operatorName ? [operatorName] : configuredNames
        return names.map((name) => ({
          name,
          role,
          status: stepStatus,
          statusLabel: firstText(
            step.statusLabel,
            step.status_label,
            reconcileApprovalStatusLabel(stepStatus)
          )
        }))
      })
      const operatedTimes = groupSteps
        .map((step) => firstText(step.operatedAt, step.operated_at))
        .filter(Boolean)
        .sort()
      return {
        key: `approval-group-${order}`,
        order,
        title,
        status,
        statusLabel: reconcileApprovalStatusLabel(status),
        operatedAt: operatedTimes[operatedTimes.length - 1] || '',
        people,
        stepCodes: groupSteps
          .map((step) => firstText(step.stepCode, step.step_code).toUpperCase())
          .filter(Boolean)
      }
    })
}

function reconcileNumber(value) {
  const normalized = Number(value)
  return Number.isFinite(normalized) ? normalized : 0
}

export function combineReconcileSelectionResults(
  results = [],
  requests = [],
  selectedCandidates = [],
  mode = 'preview'
) {
  const candidates = normalizeList(selectedCandidates)
  const statements = normalizeList(results).map((result, index) => {
    const request = record(normalizeList(requests)[index])
    const data = reconcileResponseData(result)
    const requestCandidates = candidates.filter((candidate) => (
      normalizeList(request.ledgerIds).map(Number).includes(Number(candidate.ledgerId ?? candidate.ledger_id)) &&
      Number(candidate.partnerId ?? candidate.partner_id) === Number(request.partnerId) &&
      String(candidate.bizType ?? candidate.biz_type ?? '') === String(request.bizType ?? '')
    ))
    const details = reconcileResponseDetails(data)
    return {
      ...data,
      statementMonth: data.statementMonth ?? data.statement_month ?? request.statementMonth,
      partnerId: data.partnerId ?? data.partner_id ?? request.partnerId,
      partnerName: firstText(
        requestCandidates.find((candidate) => firstText(candidate.partnerName, candidate.partner_name))?.partnerName,
        requestCandidates.find((candidate) => firstText(candidate.partnerName, candidate.partner_name))?.partner_name,
        data.partnerName,
        data.partner_name,
        '-'
      ),
      bizType: data.bizType ?? data.biz_type ?? request.bizType,
      details: details.length ? details : requestCandidates,
      resultMode: mode
    }
  })
  if (statements.length === 1) return statements[0]

  const sum = (...keys) => statements.reduce((total, statement) => {
    const value = keys.map((key) => statement[key]).find((item) => item !== undefined)
    return total + reconcileNumber(value)
  }, 0)
  const uniqueText = (...keys) => Array.from(new Set(statements
    .map((statement) => firstText(...keys.map((key) => statement[key])))
    .filter(Boolean)))
    .join('、')
  const workflowStatement = statements.find((statement) => (
    normalizeList(statement.approvalSteps || statement.approval_steps).length > 0
  ))

  return {
    statementNo: `对账预览（${statements.length}张）`,
    partnerName: uniqueText('partnerName', 'partner_name') || '-',
    statementMonth: uniqueText('statementMonth', 'statement_month'),
    bizType: uniqueText('bizType', 'biz_type'),
    amountWithoutTax: sum('amountWithoutTax', 'amount_without_tax'),
    taxAmount: sum('taxAmount', 'tax_amount'),
    amountWithTax: sum('amountWithTax', 'amount_with_tax'),
    adjustmentAmount: sum('adjustmentAmount', 'adjustment_amount'),
    adjustmentBreakdown: statements.flatMap((statement) => normalizeList(
      statement.adjustmentBreakdown || statement.adjustment_breakdown
    )),
    roundingAmount: sum('roundingAmount', 'rounding_amount'),
    invoiceAmount: sum('invoiceAmount', 'invoice_amount'),
    exceptionCount: sum('exceptionCount', 'exception_count'),
    approvalSteps: workflowStatement?.approvalSteps ?? workflowStatement?.approval_steps ?? [],
    details: statements.flatMap((statement) => reconcileResponseDetails(statement)),
    statements,
    resultMode: mode
  }
}

function normalizeApprovalActions(value) {
  return normalizeList(value)
    .map((action) => String(action?.value ?? action).trim().toLowerCase())
    .filter((action) => action === 'approve' || action === 'reject')
}

export function approvalActions(row = {}) {
  for (const source of [row.actions, row.availableActions, row.available_actions]) {
    if (Array.isArray(source)) return normalizeApprovalActions(source)
  }

  const interaction = record(row.interaction)
  for (const source of [interaction.actions, interaction.availableActions, interaction.available_actions]) {
    if (Array.isArray(source)) return normalizeApprovalActions(source)
  }

  const actionField = normalizeList(interaction.schema)
    .find((field) => firstText(field?.name).toLowerCase() === 'action')
  const schemaActions = normalizeApprovalActions(actionField?.options)
  if (schemaActions.length) return schemaActions

  // Web 端对正式 workflow 待办直接提供通过/驳回；Agent 列表目前不返回
  // actions 字段，因此在没有显式动作声明时按同一规则补齐。显式 [] 仍表示只读。
  const sourceMode = firstText(row.sourceMode, row.source_mode).toLowerCase()
  if (sourceMode === 'workflow' && hasStableApprovalIdentity(row) && approvalIsPending(row)) {
    return ['approve', 'reject']
  }
  return []
}

export function approvalBusinessKey(row = {}) {
  return firstText(
    row.businessKey,
    row.business_key,
    row.businessNo,
    row.business_no,
    row.requestNo,
    row.request_no
  )
}

export function approvalInstanceId(row = {}) {
  return firstText(
    row.processInstanceId,
    row.process_instance_id,
    row.instanceId,
    row.instance_id
  )
}

export function approvalIsPending(row = {}) {
  return firstText(row.status, 'pending').toLowerCase() === 'pending'
}

export function approvalRequiresVersion(row = {}) {
  const request = record(row.request)
  const task = record(row.task)
  return firstText(
    row.businessType,
    row.business_type,
    row.designOrderType,
    row.design_order_type,
    request.businessType,
    request.business_type,
    request.designOrderType,
    request.design_order_type,
    task.businessType,
    task.business_type
  ).toLowerCase() === 'purchase_manual_dispatch'
}

export function approvalReviewedVersion(detail = {}, interaction = {}, selected = {}) {
  const detailRecord = record(detail)
  const request = record(detailRecord.request)
  const task = record(detailRecord.task)
  const interactionRecord = record(interaction)
  const sources = [
    detailRecord,
    record(detailRecord.businessDetail),
    record(detailRecord.erpDetail),
    record(detailRecord.data),
    record(request.businessData || request.business_data),
    record(task.businessData || task.business_data),
    record(detailRecord.businessData || detailRecord.business_data),
    record(detailRecord.payload),
    request,
    task,
    record(interactionRecord.values),
    interactionRecord,
    record(selected)
  ]
  for (const source of sources) {
    const version = firstText(
      source.approvalVersion,
      source.approval_version,
      source.version,
      source.taskVersion,
      source.task_version,
      source.statusVersion,
      source.status_version,
      source.expectedVersion,
      source.expected_version
    )
    if (version) return version
  }
  return ''
}

export function hasStableApprovalIdentity(row = {}) {
  return Boolean(
    firstText(row.taskId, row.task_id) &&
    approvalInstanceId(row) &&
    approvalBusinessKey(row)
  )
}

export function canOpenApproval(row = {}) {
  return hasStableApprovalIdentity(row) &&
    approvalIsPending(row) &&
    approvalActions(row).length > 0
}

export function authoritativeApprovalRows(state = {}) {
  const sourceRows = state.rows
  const rows = Array.isArray(sourceRows) ? sourceRows.map(record) : []
  if (
    !Array.isArray(sourceRows) ||
    state.source !== 'erp_workflow' ||
    Number(state.total) !== rows.length
  ) {
    const error = new Error('ERP 审批返回的数据契约无效')
    error.code = 'ERP_APPROVAL_CONTRACT_INVALID'
    throw error
  }
  return rows
}

export function aiTodoId(todo = {}) {
  return firstText(todo.todoId, todo.todo_id, todo.id)
}

export function aiTodoType(todo = {}) {
  return firstText(todo.todoType, todo.todo_type, todo.task_type, todo.kind)
}

export function aiTodoStatus(todo = {}) {
  return firstText(todo.status, 'pending').toLowerCase()
}

export function aiTodoStatusLabel(todo = {}) {
  return firstText(todo.statusLabel, todo.status_label, todo.status, 'pending')
}

export function aiTodoActionType(todo = {}) {
  return firstText(
    todo.actionType,
    todo.action_type,
    todo.payload?.actionType,
    todo.payload?.action_type
  )
}

export function aiTodoBlockedBy(todo = {}) {
  const blockedBy = record(
    todo.blockedBy || todo.blocked_by || todo.payload?.blockedBy || todo.payload?.blocked_by
  )
  if (blockedBy.type !== 'erp_approval') return ''
  return firstText(
    blockedBy.businessKey,
    blockedBy.business_key,
    blockedBy.processInstanceId,
    blockedBy.process_instance_id,
    'ERP审批'
  )
}

export function isAiTodo(todo = {}) {
  const source = firstText(
    todo.source,
    todo.sourceSystem,
    todo.source_system,
    todo.createdBy,
    todo.created_by
  ).toLowerCase()
  const type = aiTodoType(todo).toLowerCase()
  const domain = firstText(todo.domain).toLowerCase()
  return Boolean(aiTodoId(todo)) &&
    (AI_TODO_SOURCES.has(source) || source.startsWith('agent')) &&
    domain !== 'approval' &&
    !ERP_APPROVAL_TODO_TYPES.has(type)
}

export function aiTodoActionable(todo = {}) {
  return !['blocked', 'completed', 'cancelled'].includes(aiTodoStatus(todo)) &&
    Boolean(aiTodoActionType(todo))
}

export function authoritativeAiTodos(value) {
  const items = normalizeList(value)
  const invalid = items.find((item) => (
    !isAiTodo(item) ||
    !aiTodoType(item) ||
    !aiTodoActionType(item) ||
    !firstText(item.createdBy, item.created_by) ||
    !firstText(item.createdAt, item.created_at) ||
    !firstText(item.updatedAt, item.updated_at)
  ))
  if (invalid) {
    const error = new Error('AI 待办返回的数据契约无效，请联系管理员。')
    error.code = 'AI_TODO_CONTRACT_INVALID'
    throw error
  }
  return items
}

export function normalizeManagerSession(session = {}) {
  const state = record(session.state)
  const procurementContext = record(
    session.procurementContext
      ?? session.procurement_context
      ?? state.procurementContext
      ?? state.procurement_context
  )
  return {
    id: firstText(session.sessionId, session.session_id, session.id),
    title: firstText(session.title, session.name, '采购主管对话'),
    roleKey: firstText(
      session.roleResidentKey,
      session.role_resident_key,
      session.roleContextKey,
      session.role_context_key
    ),
    updatedAt: firstText(
      session.updatedAt,
      session.updated_at,
      session.createdAt,
      session.created_at
    ),
    conversationKind: firstText(
      session.conversationKind,
      session.conversation_kind,
      session.sessionKind,
      session.session_kind,
      state.conversationKind,
      state.conversation_kind,
      state.sessionKind,
      state.session_kind
    ),
    referenceKind: firstText(
      session.referenceKind,
      session.reference_kind,
      state.referenceKind,
      state.reference_kind
    ),
    procurementContext,
    state
  }
}

export function isPurchaseManagerSession(session = {}) {
  return session.roleKey === 'purchase_manager'
}

export function isReconcileConversationSession(session = {}) {
  const context = record(session.procurementContext ?? session.procurement_context ?? record(session.state).procurementContext)
  return firstText(context.businessContextKind, context.business_context_kind).toLowerCase() === 'reconcile'
}
