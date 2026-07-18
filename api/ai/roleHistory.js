import { apiFailure, apiSuccess, roleConversationRequest } from './roleConversation'

async function call(request, fallback, defaults = {}) {
  try { return apiSuccess(await roleConversationRequest(request)) }
  catch (error) { return apiFailure(error, fallback, defaults) }
}

export const roleHistoryApi = {
  list(roleKey) {
    return call({ url: `/api/sessions/sidebar-summaries/${encodeURIComponent(roleKey)}` }, '同步历史会话失败', { data: [] })
  },
  remove(sessionId) {
    return call({ url: `/api/sessions/${encodeURIComponent(sessionId)}`, method: 'DELETE' }, '删除会话失败')
  },
  archive(sessionId, archived = true) {
    return call({ url: `/api/sessions/${encodeURIComponent(sessionId)}/archive`, method: 'PATCH', data: { archived } }, archived ? '归档会话失败' : '取消归档失败')
  },
  markRead(sessionId) {
    return call({ url: `/api/sessions/${encodeURIComponent(sessionId)}/read`, method: 'POST' }, '标记会话已读失败')
  }
}
