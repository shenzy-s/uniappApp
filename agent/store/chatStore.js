import { reactive } from 'vue'
import { getCurrentUser } from './userStore'
import {
  getBackendAgentConversation,
  listBackendAgentConversations
} from '../api/agentback'

// 每个用户独立的存储 key，按 userId 隔离对话
function getStorageKeys() {
  const user = getCurrentUser()
  const uid = user ? user.id : 'guest'
  return {
    convKey: 'zjx_conversations_' + uid,
    curKey: 'zjx_current_conv_' + uid
  }
}

function textValue(value, fallback = '') {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    return value.map((item) => textValue(item)).filter(Boolean).join('')
  }
  if (value && typeof value === 'object') {
    return textValue(value.title || value.text || value.content || value.name || value.label, fallback)
  }
  return fallback
}

function normalizeConversations(value) {
  if (!Array.isArray(value)) return []
  return value
    .filter((item) => item && typeof item === 'object')
    .map((item, index) => {
      const now = Date.now() - index
      const messages = Array.isArray(item.messages)
        ? item.messages.filter((message) => message && typeof message === 'object')
        : []
      return {
        ...item,
        id: textValue(item.id, 'c' + now + index),
        title: textValue(item.title, '新对话') || '新对话',
        messages,
        createdAt: Number(item.createdAt) || now,
        updatedAt: Number(item.updatedAt) || Number(item.createdAt) || now
      }
    })
}

export const chatState = reactive({
  conversations: [],
  currentId: null,
  initialized: false
})

const BACKEND_CONVERSATION_SYNC_LIMIT = 20
const BACKEND_CONVERSATION_DETAIL_LIMIT = 8

export function initStore() {
  if (chatState.initialized) return
  const { convKey, curKey } = getStorageKeys()
  try {
    const raw = uni.getStorageSync(convKey)
    chatState.conversations = normalizeConversations(raw ? JSON.parse(raw) : [])
  } catch (e) {
    chatState.conversations = []
  }
  try {
    chatState.currentId = textValue(uni.getStorageSync(curKey), '') || null
  } catch (e) {
    chatState.currentId = null
  }
  if (chatState.currentId && !getConversation(chatState.currentId)) {
    chatState.currentId = null
  }
  if (!chatState.currentId) {
    createConversation()
  }
  persist()
  chatState.initialized = true
}

// 切换用户后重新加载对应用户的对话
export function reloadForUser() {
  chatState.initialized = false
  chatState.conversations = []
  chatState.currentId = null
  initStore()
}

export function getConversation(id) {
  return chatState.conversations.find((c) => c.id === id)
}

export function createConversation() {
  const user = getCurrentUser()
  const conv = {
    id: 'c' + Date.now() + Math.floor(Math.random() * 1000),
    title: '新对话',
    messages: [],
    userId: user ? user.id : null,
    createdAt: Date.now(),
    updatedAt: Date.now()
  }
  chatState.conversations.unshift(conv)
  chatState.currentId = conv.id
  persist()
  return conv
}

export function selectConversation(id) {
  if (getConversation(id)) {
    chatState.currentId = id
    persistCurrent()
  }
}

export function deleteConversation(id) {
  const idx = chatState.conversations.findIndex((c) => c.id === id)
  if (idx >= 0) chatState.conversations.splice(idx, 1)
  if (chatState.currentId === id) {
    if (chatState.conversations.length > 0) {
      chatState.currentId = chatState.conversations[0].id
    } else {
      createConversation()
      return
    }
  }
  persist()
}

export function appendMessage(convId, msg) {
  const conv = getConversation(convId)
  if (!conv) return null
  conv.messages.push(msg)
  conv.updatedAt = Date.now()
  if (conv.title === '新对话' && msg.role === 'user') {
    conv.title = String(msg.content || '').slice(0, 12) || '新对话'
  }
  persist()
  return msg
}

export function updateMessage(convId, msgId, patch) {
  const conv = getConversation(convId)
  if (!conv) return
  const msg = conv.messages.find((m) => m.id === msgId)
  if (msg) Object.assign(msg, patch)
}

export function persist() {
  const { convKey } = getStorageKeys()
  try {
    uni.setStorageSync(convKey, JSON.stringify(chatState.conversations))
    persistCurrent()
  } catch (e) {
    console.error('persist conversations failed', e)
  }
}

function persistCurrent() {
  const { curKey } = getStorageKeys()
  try {
    uni.setStorageSync(curKey, chatState.currentId)
  } catch (e) {
    console.error('persist current failed', e)
  }
}

export function clearAll() {
  const { convKey, curKey } = getStorageKeys()
  try {
    uni.removeStorageSync(convKey)
    uni.removeStorageSync(curKey)
  } catch (e) {
    console.error('clear storage failed', e)
  }
  chatState.conversations = []
  chatState.currentId = null
  chatState.initialized = false
  initStore()
}

function backendTaskMessage(task, fallback = '') {
  if (!task || typeof task !== 'object') return fallback
  return String(
    task.final_message
      || task.error_message
      || task.paused_reason
      || fallback
      || ''
  )
}

function reportFromToolCalls(toolCalls, names) {
  if (!Array.isArray(toolCalls)) return null
  const result = toolCalls.find((call) => call && names.includes(call.name))?.result
  return result && typeof result === 'object' ? result : null
}

function productionReportFromToolCalls(toolCalls) {
  const result = reportFromToolCalls(toolCalls, ['production_summary'])
  if (!result) return null
  if (result.report && typeof result.report === 'object') return result.report
  const lineSummaries = Array.isArray(result.line_summaries) ? result.line_summaries : []
  const productRows = Array.isArray(result.product_rows) ? result.product_rows : []
  if (!lineSummaries.length && !productRows.length && !Array.isArray(result.rows)) return null
  return {
    ...result,
    rows: Array.isArray(result.rows) && result.rows.length
      ? result.rows
      : lineSummaries.map((row) => ({
          ...row,
          quantity: row.quantity == null ? (row.total_count || 0) : row.quantity,
          generated_at: result.latest_recorded_at || null
        })),
    product_rows: productRows,
    total_quantity: result.total_quantity == null ? (result.total_count || 0) : result.total_quantity
  }
}

function reportsFromToolCalls(toolCalls) {
  return {
    productionReport: productionReportFromToolCalls(toolCalls),
    productionPlanReport: reportFromToolCalls(toolCalls, ['production_plan_summary']),
    attendanceReport: reportFromToolCalls(toolCalls, ['attendance_report']),
    defectReport: reportFromToolCalls(toolCalls, ['defects']),
    payrollReport: reportFromToolCalls(toolCalls, ['payroll', 'payroll_report']),
    personalWageReport: reportFromToolCalls(toolCalls, ['my_work_summary']),
    coefficientReport: reportFromToolCalls(toolCalls, ['people_coefficients']),
    auditReport: reportFromToolCalls(toolCalls, ['audit_log_report']),
    shiftSettlementReport: reportFromToolCalls(toolCalls, ['shift_settlement_report']),
    materialIssueReport: reportFromToolCalls(toolCalls, ['material_issue_report']),
    warehouseReceiptReport: reportFromToolCalls(toolCalls, ['warehouse_receipt_report'])
  }
}

function backendTaskForAssistant(tasks, userMessageId, content, usedTasks) {
  const matchingUser = tasks.find((task) => (
    !usedTasks.has(task.public_id)
      && userMessageId != null
      && Number(task.user_message_id) === Number(userMessageId)
  ))
  if (matchingUser) return matchingUser
  return tasks.find((task) => (
    !usedTasks.has(task.public_id)
      && backendTaskMessage(task) === String(content || '')
  )) || null
}

function localMessageFromBackend(raw, task = null) {
  const role = String(raw && raw.role || '')
  const content = String(raw && raw.content || '')
  const createdAt = raw && raw.created_at ? raw.created_at : Date.now()
  if (role === 'user') {
    return {
      id: 'backend-message-' + String(raw.id),
      role: 'user',
      content,
      createdAt
    }
  }
  const reports = reportsFromToolCalls(task && task.tool_calls)
  return {
    id: 'backend-message-' + String(raw && raw.id || Date.now()),
    role: 'assistant',
    content: task ? backendTaskMessage(task, content) : content,
    status: 'done',
    cards: [],
    thinking: '',
    backend: true,
    toolCalls: Array.isArray(task && task.tool_calls) ? task.tool_calls : [],
    ...reports,
    pendingConfirmation: task && task.pending_confirmation ? task.pending_confirmation : null,
    taskId: task && task.public_id ? task.public_id : null,
    taskStatus: task && task.status ? task.status : null,
    uiAction: task && task.ui_action ? task.ui_action : null,
    taskEvents: Array.isArray(task && task.events) ? task.events : [],
    createdAt
  }
}

function conversationFromBackend(detail) {
  const rawMessages = Array.isArray(detail && detail.messages)
    ? detail.messages.filter((item) => item && ['user', 'assistant'].includes(String(item.role)))
    : []
  const tasks = Array.isArray(detail && detail.tasks) ? detail.tasks : []
  const usedTasks = new Set()
  const taskByUserMessageId = new Map()
  tasks.forEach((task) => {
    if (!task || task.user_message_id == null || !task.public_id) return
    taskByUserMessageId.set(Number(task.user_message_id), task)
  })
  const messages = []
  let lastUserMessageId = null
  let pendingTask = null

  const appendPendingTask = () => {
    if (!pendingTask || usedTasks.has(pendingTask.public_id)) return
    const content = backendTaskMessage(pendingTask)
    if (content || !['queued', 'running'].includes(String(pendingTask.status || ''))) {
      usedTasks.add(pendingTask.public_id)
      messages.push(localMessageFromBackend({
        id: 'task-' + pendingTask.public_id,
        role: 'assistant',
        content,
        created_at: pendingTask.completed_at || pendingTask.last_event_at
      }, pendingTask))
    }
  }

  rawMessages.forEach((raw) => {
    if (String(raw.role) === 'user') {
      appendPendingTask()
      lastUserMessageId = raw.id
      messages.push(localMessageFromBackend(raw))
      pendingTask = taskByUserMessageId.get(Number(raw.id)) || null
      return
    }
    const task = backendTaskForAssistant(tasks, lastUserMessageId, raw.content, usedTasks)
    if (task && task.public_id) usedTasks.add(task.public_id)
    messages.push(localMessageFromBackend(raw, task))
    if (task && pendingTask && task.public_id === pendingTask.public_id) pendingTask = null
  })

  appendPendingTask()

  tasks.forEach((task) => {
    if (!task || !task.public_id || usedTasks.has(task.public_id)) return
    const content = backendTaskMessage(task)
    if (!content && ['queued', 'running'].includes(String(task.status || ''))) return
    usedTasks.add(task.public_id)
    messages.push(localMessageFromBackend({
      id: 'task-' + task.public_id,
      role: 'assistant',
      content,
      created_at: task.completed_at || task.last_event_at
    }, task))
  })

  const updatedAt = detail && (detail.last_message_at || detail.updated_at || detail.created_at)
  return {
    id: 'backend-conversation-' + String(detail.public_id),
    backendConversationId: String(detail.public_id),
    title: String(detail.title || '新对话'),
    messages,
    userId: detail.user_id == null ? null : detail.user_id,
    createdAt: detail.created_at || Date.now(),
    updatedAt: updatedAt || Date.now()
  }
}

function conversationSummaryFromBackend(summary, existing = null) {
  const updatedAt = summary && (
    summary.last_message_at
      || summary.updated_at
      || summary.created_at
  )
  return {
    id: existing && existing.id
      ? existing.id
      : 'backend-conversation-' + String(summary.public_id),
    backendConversationId: String(summary.public_id),
    title: String((summary && summary.title) || (existing && existing.title) || '新对话'),
    messages: Array.isArray(existing && existing.messages) ? existing.messages : [],
    userId: summary && summary.user_id != null ? summary.user_id : null,
    createdAt: (summary && summary.created_at) || (existing && existing.createdAt) || Date.now(),
    updatedAt: updatedAt || (existing && existing.updatedAt) || Date.now(),
    taskId: (summary && summary.latest_task_id) || (existing && existing.taskId) || null,
    taskStatus: (summary && summary.latest_task_status) || (existing && existing.taskStatus) || null
  }
}

const richMessageFields = [
  'cards',
  'productionReport',
  'productionPlanReport',
  'attendanceReport',
  'defectReport',
  'payrollReport',
  'workerWageReport',
  'personalWageReport',
  'coefficientReport',
  'auditReport',
  'shiftSettlementReport',
  'materialIssueReport',
  'warehouseReceiptReport',
  'retrievedContext',
  'sources',
  'toolCalls',
  'taskEvents',
  'uiAction',
  'pendingConfirmation'
]

function hasMessageValue(value) {
  if (value == null) return false
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'string') return value.length > 0
  return true
}

function mergeConversationMessages(localMessages, remoteMessages) {
  const local = Array.isArray(localMessages) ? localMessages : []
  const remote = Array.isArray(remoteMessages) ? remoteMessages : []
  const usedLocal = new Set()
  const merged = remote.map((remoteMessage, index) => {
    const role = String(remoteMessage && remoteMessage.role || '')
    const content = String(remoteMessage && remoteMessage.content || '')
    let localIndex = local.findIndex((localMessage, candidateIndex) => (
      !usedLocal.has(candidateIndex)
      && String(localMessage && localMessage.role || '') === role
      && String(localMessage && localMessage.content || '') === content
    ))
    if (localIndex < 0) {
      localIndex = local.findIndex((localMessage, candidateIndex) => (
        !usedLocal.has(candidateIndex)
        && String(localMessage && localMessage.role || '') === role
      ))
    }
    if (localIndex < 0) return remoteMessage

    usedLocal.add(localIndex)
    const localMessage = local[localIndex]
    const result = { ...localMessage, ...remoteMessage, id: localMessage.id || remoteMessage.id || `message-${index}` }
    richMessageFields.forEach((field) => {
      if (hasMessageValue(localMessage[field]) && !hasMessageValue(remoteMessage[field])) {
        result[field] = localMessage[field]
      }
    })
    return result
  })

  // Keep local messages that have not reached the backend yet.
  local.forEach((message, index) => {
    if (!usedLocal.has(index)) merged.push(message)
  })
  return merged
}

export async function syncBackendConversations(options = {}) {
  const requestedLimit = Math.floor(Number(options.limit))
  const requestedDetailLimit = Math.floor(Number(options.detailLimit))
  const limit = requestedLimit > 0
    ? Math.min(80, Math.max(1, requestedLimit))
    : BACKEND_CONVERSATION_SYNC_LIMIT
  const detailLimit = requestedDetailLimit >= 0
    ? Math.min(limit, requestedDetailLimit)
    : BACKEND_CONVERSATION_DETAIL_LIMIT
  const summaries = await listBackendAgentConversations(limit, 0)
  const items = Array.isArray(summaries) ? summaries : []

  const activeConversation = getConversation(chatState.currentId)
  const currentBackendId = activeConversation && activeConversation.backendConversationId
  const detailIds = []
  items.forEach((item) => {
    if (!item || !item.public_id || detailIds.length >= detailLimit) return
    detailIds.push(String(item.public_id))
  })
  if (currentBackendId && !detailIds.includes(String(currentBackendId))) {
    detailIds.push(String(currentBackendId))
  }

  const details = []
  for (const id of detailIds) {
    try {
      details.push(await getBackendAgentConversation(id))
    } catch (error) {
      console.warn('[chat-sync] conversation detail failed', error)
    }
  }
  const detailedIds = new Set(
    details
      .filter((item) => item && item.public_id)
      .map((item) => String(item.public_id))
  )
  const remoteConversations = details
    .filter((item) => item && item.public_id)
    .map(conversationFromBackend)
  items.forEach((item) => {
    if (!item || !item.public_id || detailedIds.has(String(item.public_id))) return
    const existing = chatState.conversations.find((conversation) => (
      conversation.backendConversationId === String(item.public_id)
    ))
    remoteConversations.push(conversationSummaryFromBackend(item, existing))
  })

  remoteConversations.forEach((remote) => {
    const existing = chatState.conversations.find((item) => (
      item.backendConversationId === remote.backendConversationId
    ))
    if (existing) {
      const pinned = !!existing.pinned
      const localId = existing.id
      const messages = mergeConversationMessages(existing.messages, remote.messages)
      Object.assign(existing, remote, { id: localId, pinned, messages })
    } else {
      chatState.conversations.push(remote)
    }
  })

  chatState.conversations = chatState.conversations
    .filter((item) => item.messages.length || item.backendConversationId)
    .sort((left, right) => (
      Number(new Date(right.updatedAt)) - Number(new Date(left.updatedAt))
    ))

  const current = getConversation(chatState.currentId)
  if (!current || (!current.messages.length && remoteConversations.length)) {
    chatState.currentId = remoteConversations[0]
      ? remoteConversations[0].id
      : (chatState.conversations[0] && chatState.conversations[0].id)
  }
  if (!chatState.currentId) createConversation()
  persist()
  return remoteConversations
}
