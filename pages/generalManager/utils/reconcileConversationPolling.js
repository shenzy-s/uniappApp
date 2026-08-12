export const RECONCILE_CONVERSATION_POLL_INTERVAL = 15000

const RECONCILE_TERMINAL_STATUSES = new Set([
  'archived',
  'cancelled',
  'confirmed',
  'external_confirmed',
  'internal_withdrawn'
])

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function list(value) {
  return Array.isArray(value) ? value : []
}

function text(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function conversationDetail(value = {}) {
  const root = record(value)
  const data = record(root.data)
  return Object.keys(data).length ? data : root
}

function conversationStatement(value = {}) {
  const detail = conversationDetail(value)
  return record(detail.statement)
}

export function reconcileConversationStatementStatus(value = {}) {
  const detail = conversationDetail(value)
  const statement = conversationStatement(detail)
  const archiveStatus = text(
    statement.archiveStatus,
    statement.archive_status,
    detail.archiveStatus,
    detail.archive_status
  ).toLowerCase()
  if (archiveStatus === 'archived') return 'archived'
  return text(statement.status, detail.status).toLowerCase()
}

export function reconcileConversationIsTerminal(value = {}) {
  return RECONCILE_TERMINAL_STATUSES.has(reconcileConversationStatementStatus(value))
}

export function reconcileConversationProgressSignature(value = {}) {
  const detail = conversationDetail(value)
  const statement = conversationStatement(detail)
  const steps = list(
    detail.approvalSteps
    || detail.approval_steps
    || detail.workflowSteps
    || detail.workflow_steps
    || detail.steps
    || statement.approvalSteps
    || statement.approval_steps
  )
  return JSON.stringify({
    status: reconcileConversationStatementStatus(detail),
    revision: Number(
      statement.statementRevision
      ?? statement.statement_revision
      ?? detail.statementRevision
      ?? detail.statement_revision
      ?? 0
    ) || 0,
    approvalProgress: steps.map((step) => ({
      stepCode: text(step.stepCode, step.step_code).toUpperCase(),
      status: text(step.status).toLowerCase(),
      operatorName: text(step.operatorName, step.operator_name),
      operatedAt: text(step.operatedAt, step.operated_at)
    }))
  })
}
