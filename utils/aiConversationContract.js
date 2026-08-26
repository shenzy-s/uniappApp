function isRecord(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

export function getRecord(value, fallback = {}) {
  return isRecord(value) ? value : fallback
}

export function getArray(value, fallback = []) {
  return Array.isArray(value) ? value : fallback
}

export function resolveSessionState(response = {}) {
  const root = getRecord(response)
  const data = getRecord(root.data)
  return getRecord(root.state, getRecord(data.state, Object.keys(data).length ? data : {}))
}

export function resolveSessionId(response = {}) {
  const root = getRecord(response)
  const data = getRecord(root.data, root)
  const state = resolveSessionState(response)
  return firstText(
    data.session_id,
    data.sessionId,
    data.id,
    root.session_id,
    root.sessionId,
    root.id,
    state.session_id,
    state.sessionId,
    state.id
  )
}

export function normalizeAiUiAction(raw = {}, index = 0) {
  const action = getRecord(raw)
  if (!Object.keys(action).length) return null
  const payload = getRecord(action.payload)
  return {
    ...action,
    id: firstText(action.id, action.key, `action-${index}`),
    title: firstText(action.title, action.label, action.name),
    label: firstText(action.label, action.title, action.name),
    description: firstText(action.description, action.desc, action.summary),
    actionType: firstText(action.actionType, action.action_type, action.type),
    prompt: firstText(action.prompt, action.question, action.content, payload.prompt, payload.question, payload.content),
    routePath: firstText(action.routePath, action.route_path, payload.routePath, payload.route_path),
    routeQuery: getRecord(action.routeQuery, getRecord(action.route_query, getRecord(payload.routeQuery, getRecord(payload.route_query)))),
    riskLevel: firstText(action.riskLevel, action.risk_level, 'low'),
    payload
  }
}

export function normalizeAiInteraction(raw = {}) {
  const interaction = getRecord(raw)
  if (!Object.keys(interaction).length) return null
  return {
    ...interaction,
    actionType: firstText(interaction.actionType, interaction.action_type, interaction.type),
    riskLevel: firstText(interaction.riskLevel, interaction.risk_level, 'low'),
    submitLabel: firstText(interaction.submitLabel, interaction.submit_label),
    summaryItems: getArray(interaction.summaryItems, getArray(interaction.summary_items)),
    previewRows: getArray(interaction.previewRows, getArray(interaction.preview_rows)),
    tableColumns: getArray(interaction.tableColumns, getArray(interaction.table_columns)),
    options: getArray(interaction.options),
    values: getRecord(interaction.values, getRecord(interaction.draftData, getRecord(interaction.draft_data)))
  }
}

export function normalizeAiMessage(raw = {}, index = 0) {
  const message = getRecord(raw)
  const role = firstText(message.role, message.sender, message.messageRole, 'assistant')
  return {
    ...message,
    id: firstText(message.id, message.messageId, message.message_id, `message-${index}`),
    role: role === 'human' ? 'user' : role,
    content: firstText(message.content, message.text, message.displayContent, message.display_content, message.assistant_message),
    createdAt: firstText(message.createdAt, message.created_at, message.timestamp, message.time),
    widgets: getArray(message.widgets, getArray(message.messageWidgets, getArray(message.message_widgets, getArray(message.dataWidgets, getArray(message.data_widgets))))),
    uiActions: getArray(message.uiActions, getArray(message.ui_actions, getArray(message.actions)))
      .map(normalizeAiUiAction)
      .filter(Boolean),
    interaction: normalizeAiInteraction(message.interaction || message.interaction_request)
  }
}

export function normalizeRoleTask(raw = {}, index = 0) {
  const task = getRecord(raw)
  const payload = getRecord(task.payload)
  return {
    ...task,
    id: firstText(task.id, task.task_id, task.sourceBizId, task.source_biz_id, `task-${index}`),
    domain: firstText(task.domain, payload.domain),
    taskType: firstText(task.task_type, task.taskType, task.kind, payload.todoType, payload.todo_type),
    status: firstText(task.status, payload.status),
    version: task.version ?? payload.version ?? null,
    title: firstText(task.title, payload.title, '待办事项'),
    summary: firstText(task.summary, task.subtitle, task.description, payload.summary, payload.subtitle),
    sourceBizId: firstText(task.sourceBizId, task.source_biz_id, payload.sourceBizId, payload.source_biz_id),
    sourceBizType: firstText(task.sourceBizType, task.source_biz_type, payload.sourceBizType, payload.source_biz_type),
    updatedAt: firstText(task.updatedAt, task.updated_at, task.createdAt, task.created_at),
    payload
  }
}

export function normalizeSessionSummary(raw = {}) {
  const item = getRecord(raw)
  return {
    ...item,
    sessionId: resolveSessionId(item),
    title: firstText(item.title, item.name, 'AI 对话'),
    updatedAt: firstText(item.updatedAt, item.updated_at, item.createdAt, item.created_at),
    archived: item.archived === true || item.status === 'archived' || item.archiveState === 'archived',
    hasUnread: item.hasUnread === true || item.unread === true,
    roleResidentKey: firstText(item.roleResidentKey, item.role_resident_key)
  }
}
