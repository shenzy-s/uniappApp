import { ref } from 'vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { roleHistoryApi } from '../api/ai/roleHistory'
import { normalizeSessionSummary } from '../utils/aiConversationContract'

export function useRoleAiConversation({ roleKey, residentSessionId, storageKey, filterSession } = {}) {
  const sessions = ref([])
  const historyLoading = ref(false)
  const pinnedStorageKey = `${storageKey}:pinned:${roleKey}`

  function pinnedIds() {
    const rows = uni.getStorageSync(pinnedStorageKey)
    return Array.isArray(rows) ? rows.map(String) : []
  }
  function decorateAndSort(rows) {
    const pinned = pinnedIds()
    return rows.map((item) => ({ ...item, pinned: pinned.includes(String(item.sessionId)) }))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0))
  }

  function isResident(item) {
    const sessionKind = String(item.sessionKind || item.session_kind || '').trim().toLowerCase()
    const conversationKind = String(item.conversationKind || item.conversation_kind || '').trim().toLowerCase()
    return Boolean(
      (item.sessionId && item.sessionId === residentSessionId?.value) ||
      sessionKind === `${roleKey}_resident` ||
      sessionKind.endsWith('_resident') ||
      conversationKind === 'todo'
    )
  }
  function isVisibleSession(item) {
    return Boolean(
      item?.sessionId &&
      !isResident(item) &&
      (typeof filterSession !== 'function' || filterSession(item))
    )
  }
  function readCache() {
    const rows = uni.getStorageSync(storageKey)
    sessions.value = decorateAndSort((Array.isArray(rows) ? rows : []).map(normalizeSessionSummary).filter(isVisibleSession))
    writeCache()
    return sessions.value
  }
  function writeCache() { uni.setStorageSync(storageKey, sessions.value.slice(0, 50)) }
  async function syncHistory() {
    if (historyLoading.value) return sessions.value
    historyLoading.value = true
    try {
      const response = await roleHistoryApi.list(roleKey)
      if (response.code !== API_CODE_SUCCESS) return readCache()
      const rows = Array.isArray(response.data) ? response.data : response.data?.items || []
      sessions.value = decorateAndSort(rows.map(normalizeSessionSummary).filter(isVisibleSession))
      writeCache()
      return sessions.value
    } finally { historyLoading.value = false }
  }
  function upsertSession(item) {
    const normalized = normalizeSessionSummary(item)
    if (!isVisibleSession(normalized)) return
    sessions.value = decorateAndSort([normalized, ...sessions.value.filter((row) => row.sessionId !== normalized.sessionId)])
    writeCache()
  }
  function removeSession(sessionId) { sessions.value = sessions.value.filter((row) => row.sessionId !== sessionId); writeCache() }
  async function markRead(sessionId) { return roleHistoryApi.markRead(sessionId) }
  async function archiveSession(sessionId, archived = true) { const res = await roleHistoryApi.archive(sessionId, archived); if (res.code === API_CODE_SUCCESS) await syncHistory(); return res }
  function togglePinned(sessionId) {
    const id = String(sessionId || '')
    if (!id) return
    const current = pinnedIds()
    uni.setStorageSync(pinnedStorageKey, current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
    sessions.value = decorateAndSort(sessions.value)
    writeCache()
  }

  return { sessions, historyLoading, readCache, syncHistory, upsertSession, removeSession, markRead, archiveSession, togglePinned }
}
