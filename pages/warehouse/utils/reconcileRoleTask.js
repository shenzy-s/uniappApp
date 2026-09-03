export const PURCHASE_RECONCILE_SOURCE_BIZ_TYPE = 'purchase_reconcile_statement'

export const RECONCILE_TASK_TYPE_BY_NODE = Object.freeze({
  QUALITY_CONFIRM: 'reconcile_statement_quality_confirm',
  WAREHOUSE_CONFIRM: 'reconcile_statement_warehouse_confirm',
  PURCHASE_MANAGER_CONFIRM: 'reconcile_statement_purchase_confirm',
  DISPUTE_PURCHASE_MANAGER_REVIEW: 'reconcile_statement_purchase_dispute_review',
  FINANCE_CONFIRM: 'reconcile_statement_finance_confirm',
  GENERAL_MANAGER_CONFIRM: 'reconcile_statement_general_confirm'
})

export const RECONCILE_TASK_TYPE_BY_ROLE = Object.freeze({
  quality_user: 'reconcile_statement_quality_confirm',
  warehouse_user: 'reconcile_statement_warehouse_confirm',
  purchase_manager: 'reconcile_statement_purchase_confirm',
  finance_user: 'reconcile_statement_finance_confirm',
  general_manager: 'reconcile_statement_general_confirm'
})

const INTERNAL_RECONCILE_TASK_TYPES = new Set(Object.values(RECONCILE_TASK_TYPE_BY_NODE))

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function normalizedText(value) {
  return firstText(value).toLowerCase()
}

function mergeRecordFields(fallback = {}, preferred = {}) {
  const result = { ...record(fallback) }
  Object.entries(record(preferred)).forEach(([key, value]) => {
    const hasMeaningfulValue = value !== undefined
      && value !== null
      && (typeof value !== 'string' || value.trim())
    if (hasMeaningfulValue || !(key in result)) result[key] = value
  })
  return result
}

function mergeRecordSources(...values) {
  return values.reduce((result, value) => mergeRecordFields(result, value), {})
}

function taskRecords(task = {}) {
  const source = record(task)
  const payload = record(source.payload)
  return {
    source,
    payload,
    workflow: mergeRecordSources(source.workflow, payload.workflow),
    statement: mergeRecordSources(source.statement, payload.statement),
    routeQuery: mergeRecordSources(
      source.route_query,
      source.routeQuery,
      payload.route_query,
      payload.routeQuery
    ),
    nestedTask: mergeRecordSources(source.task, payload.task),
    businessData: mergeRecordSources(
      source.business_data,
      source.businessData,
      payload.business_data,
      payload.businessData
    )
  }
}

export function reconcileRoleTaskSourceBizType(task = {}) {
  const { source, payload, workflow, nestedTask, businessData } = taskRecords(task)
  return normalizedText(firstText(
    source.sourceBizType,
    source.source_biz_type,
    source.businessType,
    source.business_type,
    payload.sourceBizType,
    payload.source_biz_type,
    payload.businessType,
    payload.business_type,
    nestedTask.sourceBizType,
    nestedTask.source_biz_type,
    nestedTask.businessType,
    nestedTask.business_type,
    workflow.sourceBizType,
    workflow.source_biz_type,
    workflow.businessType,
    workflow.business_type,
    businessData.sourceBizType,
    businessData.source_biz_type,
    businessData.businessType,
    businessData.business_type
  ))
}

export function reconcileRoleTaskNodeCode(task = {}) {
  const { source, payload, workflow, routeQuery, nestedTask } = taskRecords(task)
  return firstText(
    source.nodeCode,
    source.node_code,
    source.currentNodeCode,
    source.current_node_code,
    payload.nodeCode,
    payload.node_code,
    payload.currentNodeCode,
    payload.current_node_code,
    workflow.stepCode,
    workflow.step_code,
    workflow.nodeCode,
    workflow.node_code,
    routeQuery.nodeCode,
    routeQuery.node_code,
    nestedTask.nodeCode,
    nestedTask.node_code
  ).toUpperCase()
}

function explicitTaskType(task = {}) {
  const { source, payload, workflow, nestedTask } = taskRecords(task)
  return normalizedText(firstText(
    source.taskType,
    source.task_type,
    source.kind,
    payload.taskType,
    payload.task_type,
    payload.todoType,
    payload.todo_type,
    nestedTask.taskType,
    nestedTask.task_type,
    nestedTask.kind,
    workflow.taskType,
    workflow.task_type
  ))
}

function taskDomain(task = {}) {
  const { source, payload } = taskRecords(task)
  return normalizedText(firstText(source.domain, payload.domain))
}

function normalizedRoleKey(task = {}, roleKey = '') {
  const { source, payload, workflow } = taskRecords(task)
  return normalizedText(firstText(
    roleKey,
    source.roleKey,
    source.role_key,
    payload.roleKey,
    payload.role_key,
    workflow.roleKey,
    workflow.role_key
  ))
}

export function reconcileRoleTaskType(task = {}, roleKey = '') {
  const directType = explicitTaskType(task)
  if (directType.startsWith('reconcile_statement_')) return directType

  const nodeType = RECONCILE_TASK_TYPE_BY_NODE[reconcileRoleTaskNodeCode(task)]
  if (nodeType) return nodeType

  const fallbackType = RECONCILE_TASK_TYPE_BY_ROLE[normalizedRoleKey(task, roleKey)] || ''
  if (!fallbackType) return directType

  const sourceBizType = reconcileRoleTaskSourceBizType(task)
  if (sourceBizType === PURCHASE_RECONCILE_SOURCE_BIZ_TYPE) return fallbackType
  if (taskDomain(task) === 'reconcile' && ['', 'approval_todo', 'reconcile_workflow_todo'].includes(directType)) {
    return fallbackType
  }
  return directType
}

export function isReconcileStatementRoleTask(task = {}, roleKey = '') {
  const taskType = reconcileRoleTaskType(task, roleKey)
  return taskType.startsWith('reconcile_statement_')
    || reconcileRoleTaskSourceBizType(task) === PURCHASE_RECONCILE_SOURCE_BIZ_TYPE
    || Boolean(RECONCILE_TASK_TYPE_BY_NODE[reconcileRoleTaskNodeCode(task)])
}

export function isReconcileRoleTask(task = {}, roleKey = '') {
  if (isReconcileStatementRoleTask(task, roleKey)) return true
  const taskType = reconcileRoleTaskType(task, roleKey)
  return taskDomain(task) === 'reconcile' || taskType.startsWith('reconcile_')
}

export function isPurchaseManagerReconcileTask(task = {}) {
  return [
    'reconcile_statement_purchase_confirm',
    'reconcile_statement_purchase_dispute_review'
  ].includes(reconcileRoleTaskType(task, 'purchase_manager'))
}

export function isPurchaseManagerDisputeReviewTask(task = {}) {
  return reconcileRoleTaskType(task, 'purchase_manager') === 'reconcile_statement_purchase_dispute_review'
    || reconcileRoleTaskNodeCode(task) === 'DISPUTE_PURCHASE_MANAGER_REVIEW'
}

export function reconcileRoleTaskWorkflowTaskId(task = {}) {
  const { source, payload, workflow, routeQuery, nestedTask } = taskRecords(task)
  return firstText(
    workflow.taskId,
    workflow.task_id,
    payload.taskId,
    payload.task_id,
    source.taskId,
    source.task_id,
    routeQuery.taskId,
    routeQuery.task_id,
    nestedTask.taskId,
    nestedTask.task_id
  )
}

function reconcileRoleTaskStatementIdentity(task = {}) {
  const { source, payload, statement, routeQuery, businessData } = taskRecords(task)
  const id = firstText(
    statement.statementId,
    statement.statement_id,
    statement.id,
    payload.statementId,
    payload.statement_id,
    payload.businessId,
    payload.business_id,
    payload.sourceBizId,
    payload.source_biz_id,
    source.statementId,
    source.statement_id,
    source.businessId,
    source.business_id,
    source.sourceBizId,
    source.source_biz_id,
    routeQuery.statementId,
    routeQuery.statement_id,
    routeQuery.businessId,
    routeQuery.business_id,
    businessData.statementId,
    businessData.statement_id,
    businessData.businessId,
    businessData.business_id,
    businessData.sourceBizId,
    businessData.source_biz_id
  )
  const no = firstText(
    statement.statementNo,
    statement.statement_no,
    payload.statementNo,
    payload.statement_no,
    payload.businessNo,
    payload.business_no,
    payload.sourceBizNo,
    payload.source_biz_no,
    source.statementNo,
    source.statement_no,
    source.businessNo,
    source.business_no,
    routeQuery.statementNo,
    routeQuery.statement_no,
    routeQuery.businessNo,
    routeQuery.business_no,
    businessData.statementNo,
    businessData.statement_no,
    businessData.businessNo,
    businessData.business_no,
    businessData.sourceBizNo,
    businessData.source_biz_no
  )
  return { id, no }
}

export function reconcileRoleTaskBusinessIdentity(task = {}) {
  const identity = reconcileRoleTaskStatementIdentity(task)
  if (identity.id) return `statement-id:${identity.id}`
  return identity.no ? `statement-no:${identity.no.toLowerCase()}` : ''
}

function reconcileRoleTaskPreference(task = {}) {
  const directType = explicitTaskType(task)
  if (INTERNAL_RECONCILE_TASK_TYPES.has(directType)) return 3
  if (RECONCILE_TASK_TYPE_BY_NODE[reconcileRoleTaskNodeCode(task)]) return 2
  if (reconcileRoleTaskSourceBizType(task) === PURCHASE_RECONCILE_SOURCE_BIZ_TYPE) return 1
  return 0
}

export function normalizeReconcileRoleTask(task = {}, roleKey = '') {
  const source = record(task)
  if (!isReconcileStatementRoleTask(source, roleKey)) return source

  const { payload, workflow, statement, routeQuery, nestedTask, businessData } = taskRecords(source)
  const taskType = reconcileRoleTaskType(source, roleKey)
  const nodeCode = reconcileRoleTaskNodeCode(source)
  const workflowTaskId = reconcileRoleTaskWorkflowTaskId(source)
  const identity = reconcileRoleTaskStatementIdentity(source)
  const sourceBizType = reconcileRoleTaskSourceBizType(source) || PURCHASE_RECONCILE_SOURCE_BIZ_TYPE
  const normalizedWorkflow = {
    ...workflow,
    ...(workflowTaskId ? { taskId: workflowTaskId } : {}),
    ...(nodeCode ? { stepCode: nodeCode } : {})
  }
  const normalizedStatement = {
    ...statement,
    ...(identity.id ? { statementId: identity.id } : {}),
    ...(identity.no ? { statementNo: identity.no } : {})
  }

  return {
    ...source,
    domain: 'reconcile',
    task_type: taskType,
    taskType,
    kind: taskType,
    source_biz_type: sourceBizType,
    sourceBizType: sourceBizType,
    ...(identity.id ? {
      source_biz_id: firstText(source.source_biz_id, source.sourceBizId, identity.id),
      sourceBizId: firstText(source.sourceBizId, source.source_biz_id, identity.id)
    } : {}),
    payload: {
      ...payload,
      businessType: sourceBizType,
      ...(nodeCode ? { nodeCode } : {}),
      ...(taskType ? { taskType } : {}),
      ...(Object.keys(normalizedStatement).length ? { statement: normalizedStatement } : {}),
      ...(Object.keys(normalizedWorkflow).length ? { workflow: normalizedWorkflow } : {}),
      ...(Object.keys(routeQuery).length ? { routeQuery } : {}),
      ...(Object.keys(nestedTask).length ? { task: nestedTask } : {}),
      ...(Object.keys(businessData).length ? { businessData } : {})
    }
  }
}

function sameReconcileIdentity(left = {}, right = {}) {
  const leftTaskId = reconcileRoleTaskWorkflowTaskId(left)
  const rightTaskId = reconcileRoleTaskWorkflowTaskId(right)
  if (leftTaskId && rightTaskId) return leftTaskId === rightTaskId

  const leftIdentity = reconcileRoleTaskStatementIdentity(left)
  const rightIdentity = reconcileRoleTaskStatementIdentity(right)
  if (leftIdentity.id && rightIdentity.id && leftIdentity.id === rightIdentity.id) return true
  return Boolean(
    leftIdentity.no
    && rightIdentity.no
    && leftIdentity.no.toLowerCase() === rightIdentity.no.toLowerCase()
  )
}

function mergeReconcileRoleTask(preferred = {}, fallback = {}, roleKey = '') {
  const preferredRecords = taskRecords(preferred)
  const fallbackRecords = taskRecords(fallback)
  const workflow = mergeRecordFields(fallbackRecords.workflow, preferredRecords.workflow)
  const statement = mergeRecordFields(fallbackRecords.statement, preferredRecords.statement)
  const routeQuery = mergeRecordFields(fallbackRecords.routeQuery, preferredRecords.routeQuery)
  const nestedTask = mergeRecordFields(fallbackRecords.nestedTask, preferredRecords.nestedTask)
  const businessData = mergeRecordFields(fallbackRecords.businessData, preferredRecords.businessData)
  const payload = mergeRecordFields(fallbackRecords.payload, preferredRecords.payload)
  const merged = {
    ...fallbackRecords.source,
    ...preferredRecords.source,
    payload
  }

  if (Object.keys(workflow).length) {
    merged.workflow = workflow
    payload.workflow = workflow
  }
  if (Object.keys(statement).length) {
    merged.statement = statement
    payload.statement = statement
  }
  if (Object.keys(routeQuery).length) {
    merged.routeQuery = routeQuery
    payload.routeQuery = routeQuery
  }
  if (Object.keys(nestedTask).length) {
    merged.task = nestedTask
    payload.task = nestedTask
  }
  if (Object.keys(businessData).length) {
    merged.businessData = businessData
    payload.businessData = businessData
  }

  return normalizeReconcileRoleTask(merged, roleKey)
}

export function dedupeReconcileRoleTasks(tasks = [], roleKey = '') {
  const result = []
  const preferences = []
  const rows = Array.isArray(tasks) ? tasks : []

  rows.forEach((task) => {
    const normalizedTask = normalizeReconcileRoleTask(task, roleKey)
    if (!isReconcileStatementRoleTask(normalizedTask, roleKey)) {
      result.push(normalizedTask)
      preferences.push(0)
      return
    }

    const duplicateIndex = result.findIndex((existing) => (
      isReconcileStatementRoleTask(existing, roleKey)
      && sameReconcileIdentity(existing, normalizedTask)
    ))
    const preference = reconcileRoleTaskPreference(task)
    if (duplicateIndex < 0) {
      result.push(normalizedTask)
      preferences.push(preference)
      return
    }
    const replaceExisting = preference > preferences[duplicateIndex]
    const preferred = replaceExisting ? normalizedTask : result[duplicateIndex]
    const fallback = replaceExisting ? result[duplicateIndex] : normalizedTask
    result[duplicateIndex] = mergeReconcileRoleTask(preferred, fallback, roleKey)
    preferences[duplicateIndex] = Math.max(preferences[duplicateIndex], preference)
  })

  return result
}
