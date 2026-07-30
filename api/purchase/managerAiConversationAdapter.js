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
    )
  }
}

export function isPurchaseManagerSession(session = {}) {
  return session.roleKey === 'purchase_manager'
}
