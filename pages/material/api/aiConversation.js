import { normalizeHandoffConfirmation, confirmFinishedInboundBatch } from '../../../utils/handoffConfirmation'
import { roleHistoryApi } from '../../../api/ai/roleHistory'
import { roleConversationRequest, apiFailure, apiSuccess } from '../../../api/ai/roleConversation'
import { AI_ROLE_PROFILES } from '../../../config/aiRoleProfiles'

const ROLE_CONTEXT = AI_ROLE_PROFILES.material_user

function stateOf(response = {}) {
  const direct = response?.state || response?.data?.state || response?.data || response || {}
  if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
    const nested = direct.data
    if (nested && typeof nested === 'object' && !Array.isArray(nested)) return nested
  }
  return direct
}

function listOf(response = {}) {
  const state = stateOf(response)
  if (Array.isArray(state)) return state
  const candidates = [
    state.items,
    state.activeTasks,
    state.active_tasks,
    state.tasks,
    state.rows,
    state.list,
    state.data
  ]
  return candidates.find(Array.isArray) || []
}

async function call(request, fallback, defaults = {}) {
  try { return apiSuccess(await roleConversationRequest(request)) }
  catch (error) { return apiFailure(error, fallback, defaults) }
}

export const materialAiConversationApi = {
  roleContext: ROLE_CONTEXT,
  async createChatSession(title = ROLE_CONTEXT.title) {
    return call({ url: '/api/sessions', method: 'POST', data: {
      title, roleContextKey: ROLE_CONTEXT.key, roleContextLabel: ROLE_CONTEXT.label, roleContextTitle: ROLE_CONTEXT.title
    } }, '创建物料人员工作台失败', { state: {} })
  },
  async getRoleQueueSummary(options = {}) {
    const itemLimit = Math.min(Math.max(Number(options.itemLimit || 200) || 200, 1), 200)
    const query = [`itemLimit=${itemLimit}`, `syncErpState=${options.syncErpState === false ? 'false' : 'true'}`]
    if (options.forceRefresh) query.push('forceRefresh=true')
    return call({ url: `/api/sessions/role-queue/${encodeURIComponent(ROLE_CONTEXT.key)}?${query.join('&')}` }, '加载物料人员待办失败', { data: [] })
  },
  async getSession(sessionId) {
    return call({ url: `/api/sessions/${encodeURIComponent(sessionId)}?roleResident=${encodeURIComponent(ROLE_CONTEXT.key)}` }, '加载会话失败', { state: {} })
  },
  async sendMessage(sessionId, content, attachments = []) {
    return call({
      url: `/api/sessions/${encodeURIComponent(sessionId)}/messages`, method: 'POST',
      data: { content, displayContent: content, attachments, activeRoleKey: ROLE_CONTEXT.key }, timeout: 120000
    }, '发送物料人员 AI 消息失败', { state: {} })
  },
  async selectHandoffTasks(taskIds, selected) {
    return call({
      url: '/api/material-handoff/selection', method: 'POST',
      data: { taskIds, selected }
    }, '更新物料待办选择失败', { data: {} })
  },
  async confirmHandoffTasks(stage, taskIds, materialSelections = []) {
    return normalizeHandoffConfirmation(await call({
      url: '/api/material-handoff/confirm', method: 'POST',
      data: { stage, taskIds, materialSelections }
    }, '处理物料待办失败', { data: {} }), taskIds)
  },
  async confirmFinishedInboundTasks(inventoryIds = []) {
    return confirmFinishedInboundBatch(id => roleConversationRequest({
      url: '/api/finished-inbound/confirm', method: 'POST',
      data: { stage: 'material', inventoryIds: [id] }
    }), inventoryIds)
  },
  listSidebarSummaries() { return roleHistoryApi.list(ROLE_CONTEXT.key) },
  deleteSession(sessionId) { return roleHistoryApi.remove(sessionId) },
  normalizeState: stateOf,
  normalizeList: listOf
}
