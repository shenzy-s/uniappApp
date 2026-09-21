<template>
  <view v-if="loading || error || statements.length" class="reconcile-drawer-section">
    <view v-if="showHeader" class="reconcile-drawer-title">
      <view><uni-icons type="paperplane" size="16" color="#0f766e" /><text>进行中对账</text></view>
      <button class="app-refresh-button" :disabled="loading" @click="refresh"><uni-icons type="refreshempty" size="15" color="#64748b" /><text>刷新</text></button>
    </view>
    <text v-if="error" class="reconcile-drawer-empty error">{{ error }}</text>
    <text v-else-if="loading && !statements.length" class="reconcile-drawer-empty">正在读取正式对账单...</text>
    <view
      v-for="statement in statements"
      :key="statement.id"
      class="reconcile-drawer-row"
    >
      <button class="reconcile-drawer-entry" :disabled="openingId > 0" @click="openStatement(statement)">
        <text>{{ statement.businessTitle }}</text>
        <view><text>{{ openingId === statement.id ? '打开中...' : (statement.statusLabel || '进行中') }}</text></view>
      </button>
      <button
        v-if="statement.sessionId"
        class="reconcile-session-archive"
        :disabled="archivingId === statement.id"
        aria-label="归档对账会话"
        @click.stop="archiveStatementConversation(statement)"
      >
        <uni-icons :type="archivingId === statement.id ? 'spinner-cycle' : 'download'" size="15" color="#64748b" />
      </button>
    </view>
  </view>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import {
  isArchivedReconcileConversationSession,
  isReusableReconcileConversationSession,
  reconcileConversationNavigationApi,
} from '../../api/reconcile/conversationNavigation'

const props = defineProps({
  roleKey: { type: String, required: true },
  roleLabel: { type: String, required: true },
  showHeader: { type: Boolean, default: true }
})
const emit = defineEmits(['open-session'])
const statements = ref([])
const loading = ref(false)
const error = ref('')
const openingId = ref(0)
const archivingId = ref(0)
let refreshTimer = null
let disposed = false

async function refresh() {
  if (loading.value) return
  loading.value = true
  error.value = ''
  try {
    const [result, sessionsResult] = await Promise.all([
      reconcileConversationNavigationApi.listInProgressStatements(),
      reconcileConversationNavigationApi.listRoleSessionSummaries(props.roleKey)
    ])
    if (disposed) return
    if (result.code !== 200) throw new Error(result.message || '读取进行中对账单失败')
    const sessions = sessionsResult.code === 200 && Array.isArray(sessionsResult.data) ? sessionsResult.data : []
    statements.value = (Array.isArray(result.data?.rows) ? result.data.rows : []).map((statement) => {
      const session = sessions.find((item) => isReusableReconcileConversationSession(item, statement, props.roleKey))
      return { ...statement, sessionId: session?.sessionId || session?.session_id || session?.id || '' }
    }).filter((statement) => {
      const session = sessions.find((item) => isReusableReconcileConversationSession(item, statement, props.roleKey))
      return !session || !isArchivedReconcileConversationSession(session)
    })
  } catch (reason) {
    if (!disposed) error.value = reason?.message || '读取进行中对账单失败'
  } finally {
    if (!disposed) loading.value = false
  }
}

async function openStatement(statement) {
  if (openingId.value) return
  openingId.value = statement.id
  error.value = ''
  try {
    const result = await reconcileConversationNavigationApi.openStatementConversation(statement, {
      key: props.roleKey,
      label: props.roleLabel
    })
    if (result.code !== 200) throw new Error(result.message || '打开对账会话失败')
    emit('open-session', { ...result.data, statement })
  } catch (reason) {
    error.value = reason?.message || '打开对账会话失败'
  } finally {
    openingId.value = 0
  }
}

async function archiveStatementConversation(statement) {
  if (!statement?.sessionId || archivingId.value) return
  archivingId.value = statement.id
  error.value = ''
  try {
    const result = await reconcileConversationNavigationApi.archiveConversation(statement.sessionId)
    if (result.code !== 200) throw new Error(result.message || '归档对账会话失败')
    await refresh()
  } catch (reason) {
    error.value = reason?.message || '归档对账会话失败'
  } finally {
    archivingId.value = 0
  }
}

onMounted(() => {
  refresh()
  refreshTimer = setInterval(refresh, 15000)
})
onUnmounted(() => {
  disposed = true
  if (refreshTimer) clearInterval(refreshTimer)
})

defineExpose({ refresh })
</script>

<style scoped>
.reconcile-drawer-section{padding:0;border-bottom:1rpx solid #e2e8f0}.reconcile-drawer-title,.reconcile-drawer-title>view,.reconcile-drawer-entry>view{display:flex;align-items:center}.reconcile-drawer-title{justify-content:space-between;padding:0 12rpx 10rpx}.reconcile-drawer-title>view{gap:8rpx;color:#0f766e;font-size:25rpx;font-weight:900}.reconcile-drawer-title button{width:48rpx;height:48rpx;margin:0;padding:0;border:1rpx solid #cbd5e1;background:#fff}.reconcile-drawer-empty{display:block;padding:12rpx;color:#94a3b8;font-size:22rpx}.reconcile-drawer-empty.error{color:#dc2626}.reconcile-drawer-row{position:relative;width:100%;border-top:1rpx solid #e2e8f0}.reconcile-drawer-entry{display:block;width:100%;margin:0;padding:14rpx 58rpx 14rpx 12rpx;border:0;background:transparent;text-align:left;line-height:1.35}.reconcile-drawer-entry>text{display:block;overflow:hidden;color:#0f172a;font-size:23rpx;font-weight:800;text-overflow:ellipsis;white-space:nowrap}.reconcile-drawer-entry>view{justify-content:flex-start;gap:10rpx;margin-top:6rpx;color:#64748b;font-size:20rpx}.reconcile-drawer-entry>view text:first-child{color:#0f766e}.reconcile-session-archive{position:absolute;right:8rpx;top:50%;z-index:1;width:46rpx;height:46rpx;margin:-23rpx 0 0;padding:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center}
button.app-refresh-button { flex: 0 0 auto; width: auto; min-width: 104rpx; padding-right: 16rpx; padding-left: 16rpx; gap: 8rpx; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
button.app-refresh-button > text { flex: 0 0 auto; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
</style>
