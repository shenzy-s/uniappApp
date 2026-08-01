<template>
  <view v-if="loading || error || statements.length" class="reconcile-drawer-section">
    <view class="reconcile-drawer-title">
      <view><uni-icons type="paperplane" size="16" color="#0f766e" /><text>进行中对账</text></view>
      <button :disabled="loading" @click="refresh"><uni-icons type="refreshempty" size="15" color="#64748b" /></button>
    </view>
    <text v-if="error" class="reconcile-drawer-empty error">{{ error }}</text>
    <text v-else-if="loading && !statements.length" class="reconcile-drawer-empty">正在读取正式对账单...</text>
    <button
      v-for="statement in statements"
      :key="statement.id"
      class="reconcile-drawer-row"
      :disabled="openingId > 0"
      @click="openStatement(statement)"
    >
      <text>{{ statement.businessTitle }}</text>
      <view><text>{{ statement.statusLabel || '进行中' }}</text><text>{{ openingId === statement.id ? '打开中...' : statement.statementNo }}</text></view>
      <text v-if="statement.sessionId" class="reconcile-session-archive" @click.stop="archiveStatementConversation(statement)">{{ archivingId === statement.id ? '归档中...' : '归档会话' }}</text>
    </button>
  </view>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import {
  isArchivedReconcileConversationSession,
  reconcileConversationNavigationApi,
  reconcileSessionMatchesStatement
} from '../../api/reconcile/conversationNavigation'

const props = defineProps({
  roleKey: { type: String, required: true },
  roleLabel: { type: String, required: true }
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
      const session = sessions.find((item) => reconcileSessionMatchesStatement(item, statement))
      if (session && isArchivedReconcileConversationSession(session)) return null
      return { ...statement, sessionId: session?.sessionId || session?.session_id || session?.id || '' }
    }).filter(Boolean)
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
.reconcile-drawer-section{padding:18rpx 0;border-bottom:1rpx solid #e2e8f0}.reconcile-drawer-title,.reconcile-drawer-title>view,.reconcile-drawer-row>view{display:flex;align-items:center}.reconcile-drawer-title{justify-content:space-between;padding:0 12rpx 10rpx}.reconcile-drawer-title>view{gap:8rpx;color:#0f766e;font-size:25rpx;font-weight:900}.reconcile-drawer-title button{width:48rpx;height:48rpx;margin:0;padding:0;border:1rpx solid #cbd5e1;background:#fff}.reconcile-drawer-empty{display:block;padding:12rpx;color:#94a3b8;font-size:22rpx}.reconcile-drawer-empty.error{color:#dc2626}.reconcile-drawer-row{display:block;width:100%;margin:0;padding:14rpx 12rpx;border:0;border-top:1rpx solid #e2e8f0;background:transparent;text-align:left;line-height:1.35}.reconcile-drawer-row>text{display:block;overflow:hidden;color:#0f172a;font-size:23rpx;font-weight:800;text-overflow:ellipsis;white-space:nowrap}.reconcile-drawer-row>view{justify-content:space-between;gap:10rpx;margin-top:6rpx;color:#64748b;font-size:20rpx}.reconcile-drawer-row>view text:first-child{color:#0f766e}.reconcile-session-archive{margin-top:8rpx;color:#2563eb!important;font-size:20rpx!important;text-align:right}
</style>
