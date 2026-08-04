import { apiFailure, apiSuccess, roleConversationRequest } from '../ai/roleConversation'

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

function number(value) {
  const result = Number(value)
  return Number.isInteger(result) && result > 0 ? result : 0
}

function responseRows(response) {
  const root = record(response)
  const data = record(root.data)
  return list(root.rows).length ? list(root.rows) : (list(data.rows).length ? list(data.rows) : list(data.list))
}

function sessionContext(session = {}) {
  const row = record(session)
  const state = record(row.state)
  return record(
    row.procurementContext
      ?? row.procurement_context
      ?? state.procurementContext
      ?? state.procurement_context
  )
}

export function isReconcileConversationSession(session = {}) {
  const context = sessionContext(session)
  return text(context.businessContextKind, context.business_context_kind).toLowerCase() === 'reconcile'
}

export function normalizeReconcileStatementSummary(statement = {}) {
  const row = record(statement)
  const id = number(row.id ?? row.statementId ?? row.statement_id)
  const statementNo = text(row.statementNo, row.statement_no)
  if (!id || !statementNo) return null
  return {
    id,
    statementNo,
    statementMonth: text(row.statementMonth, row.statement_month),
    businessTitle: text(row.businessTitle, row.business_title, `${statementNo} 对账`),
    status: text(row.status),
    statusLabel: text(row.statusLabel, row.status_label, row.archiveStatusLabel, row.archive_status_label),
    updatedAt: text(row.updatedAt, row.updated_at, row.createdAt, row.created_at)
  }
}

export function reconcileStatementReferenceKey(value = {}) {
  const statementNo = text(value.statementNo, value.statement_no)
  if (statementNo) return `statement-no:${statementNo}`
  const statementId = number(value.statementId ?? value.statement_id ?? value.id)
  return statementId > 0 ? `statement-id:${statementId}` : ''
}

export function reconcileSessionMatchesStatement(session = {}, statement = {}) {
  const context = sessionContext(session)
  if (text(context.businessContextKind, context.business_context_kind).toLowerCase() !== 'reconcile') return false
  const contextId = number(context.statementId ?? context.statement_id)
  const contextNo = text(context.statementNo, context.statement_no)
  const statementId = number(statement.id ?? statement.statementId ?? statement.statement_id)
  const statementNo = text(statement.statementNo, statement.statement_no)
  return (contextId > 0 && contextId === statementId) || (contextNo && contextNo === statementNo)
}

export function isArchivedReconcileConversationSession(session = {}) {
  const row = record(session)
  const state = record(row.state)
  const context = sessionContext(row)
  const values = [
    row.archiveState,
    row.archive_state,
    row.status,
    state.archiveState,
    state.archive_state,
    state.status,
    context.archiveState,
    context.archive_state
  ].map((value) => text(value).toLowerCase())
  return values.some((value) => value === 'archived' || value.includes('archived'))
}

function sessionRoleKey(session = {}) {
  const row = record(session)
  const state = record(row.state)
  return text(
    row.roleResidentKey,
    row.role_resident_key,
    row.roleContextKey,
    row.role_context_key,
    state.roleResidentKey,
    state.role_resident_key,
    state.roleContextKey,
    state.role_context_key
  ).toLowerCase()
}

export function isReusableReconcileConversationSession(session = {}, statement = {}, roleKey = '') {
  if (!reconcileSessionMatchesStatement(session, statement)) return false
  if (isArchivedReconcileConversationSession(session)) return false
  const expectedRole = text(roleKey).toLowerCase()
  const actualRole = sessionRoleKey(session)
  return !expectedRole || !actualRole || actualRole === expectedRole
}

export const reconcileConversationNavigationApi = {
  async listInProgressStatements() {
    try {
      const response = await roleConversationRequest({
        url: '/api/reconcile/statements?archiveStatus=in_progress&pageNum=1&pageSize=200'
      })
      const rows = responseRows(response)
        .map(normalizeReconcileStatementSummary)
        .filter(Boolean)
        .sort((left, right) => String(right.updatedAt).localeCompare(String(left.updatedAt)))
      return apiSuccess({ rows, total: Number(response?.total ?? response?.data?.total ?? rows.length) || rows.length })
    } catch (error) {
      return apiFailure(error, '读取进行中对账单失败', { data: { rows: [], total: 0 } })
    }
  },

  async listRoleSessionSummaries(roleKey) {
    try {
      const response = await roleConversationRequest({
        url: `/api/sessions/sidebar-summaries/${encodeURIComponent(text(roleKey))}`
      })
      const rows = (Array.isArray(response)
        ? response
        : (Array.isArray(response?.data) ? response.data : responseRows(response)))
      return apiSuccess(rows)
    } catch (error) {
      return apiFailure(error, '读取会话摘要失败', { data: [] })
    }
  },

  async archiveConversation(sessionId) {
    try {
      await roleConversationRequest({
        url: `/api/sessions/${encodeURIComponent(text(sessionId))}/archive`,
        method: 'PATCH',
        data: { archived: true }
      })
      return apiSuccess(true)
    } catch (error) {
      return apiFailure(error, '归档对账会话失败')
    }
  },

  async openStatementConversation(statement, role = {}) {
    const roleKey = text(role.key, role.roleKey)
    const roleLabel = text(role.label)
    if (!roleKey || !roleLabel) return apiFailure(new Error('角色信息不完整'), '打开对账会话失败')
    try {
      const summariesResult = await reconcileConversationNavigationApi.listRoleSessionSummaries(roleKey)
      const summaries = summariesResult.code === 200 && Array.isArray(summariesResult.data) ? summariesResult.data : []
      const existing = summaries.find((session) => isReusableReconcileConversationSession(session, statement, roleKey))
      const existingId = text(existing?.sessionId, existing?.session_id, existing?.id)
      if (existingId) return apiSuccess({ sessionId: existingId, title: text(existing?.title, statement.businessTitle), reused: true })

      const procurementContext = {
        businessContextKind: 'reconcile',
        statementId: number(statement.id),
        statementNo: text(statement.statementNo)
      }
      const created = await roleConversationRequest({
        url: '/api/sessions',
        method: 'POST',
        data: {
          title: text(statement.businessTitle, `${statement.statementNo} 对账`),
          conversationKind: 'chat',
          roleContextKey: roleKey,
          roleContextLabel: roleLabel,
          roleContextTitle: `${roleLabel}对账`,
          procurementContext
        }
      })
      const sessionId = text(created?.session_id, created?.sessionId, created?.id, created?.session?.id)
      if (!sessionId) throw new Error('创建成功但未返回 sessionId')
      return apiSuccess({ sessionId, title: text(created?.title, statement.businessTitle), reused: false })
    } catch (error) {
      return apiFailure(error, '打开对账会话失败')
    }
  }
}
