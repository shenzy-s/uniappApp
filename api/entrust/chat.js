import { API_CODE_SUCCESS } from '../../constants/app'
import { http } from '../request'

async function execute(executor, fallback, defaults = {}) {
  try {
    const response = await executor()
    return { code: response?.code ?? API_CODE_SUCCESS, message: response?.msg || response?.message || 'success', ...defaults, ...response }
  } catch (error) {
    return { code: 500, message: error?.message || fallback, ...defaults }
  }
}

export const entrustChatApi = {
  sessions: () => execute(() => http.get('/entrust/chat/sessions'), '加载会话失败', { data: [] }),
  createSession: (supplierId) => execute(() => http.post(`/entrust/chat/sessions?supplier_id=${encodeURIComponent(supplierId)}`), '创建会话失败'),
  messages: (sessionId, query = {}) => execute(() => http.get(`/entrust/chat/messages/${encodeURIComponent(sessionId)}`, query), '加载消息失败', { data: [] }),
  removeSession: (sessionId) => execute(() => http.delete(`/entrust/chat/sessions/${encodeURIComponent(sessionId)}`), '删除会话失败'),
  clearMessages: (sessionId) => execute(() => http.delete(`/entrust/chat/messages/${encodeURIComponent(sessionId)}`), '清空消息失败'),
  togglePin: (sessionId) => execute(() => http.put(`/entrust/chat/sessions/${encodeURIComponent(sessionId)}/pin`), '更新置顶失败'),
  markRead: (sessionId) => execute(() => http.put(`/entrust/chat/sessions/${encodeURIComponent(sessionId)}/read`), '标记已读失败'),
  suppliers: () => execute(() => http.get('/entrust/supplier/list', { pageNum: 1, pageSize: 1000 }), '加载加工方失败', { rows: [] }),
}
