<template>
  <view v-if="roleResident" class="agent-notification-bell">
    <button class="bell-button" :aria-label="ariaLabel" @click="openPanel">
      <uni-icons :type="unreadCount ? 'notification-filled' : 'notification'" size="21" color="#2563eb" />
      <uni-badge v-if="unreadCount" class="bell-badge" :text="countLabel" type="error" size="small" />
    </button>

    <uni-popup ref="popup" type="bottom" background-color="#ffffff">
      <view class="notification-panel">
        <view class="panel-head">
          <view>
            <text class="panel-title">AI 通知</text>
            <text class="panel-subtitle">{{ loading ? '正在读取通知' : unreadCount ? `${countLabel} 条未读通知` : '暂无未读通知' }}</text>
          </view>
          <view class="panel-head-actions">
            <button v-if="notifications.length" class="read-all-button" :disabled="loading || Boolean(markingId)" @click="markAllRead">全部已读</button>
            <button class="refresh-button" :disabled="loading" @click="refreshNotifications">
              <uni-icons type="refreshempty" size="18" color="#2563eb" />
            </button>
            <button class="close-button" @click="closePanel">
              <uni-icons type="closeempty" size="22" color="#64748b" />
            </button>
          </view>
        </view>

        <view v-if="errorMessage" class="state-card error-state">{{ errorMessage }}</view>
        <view v-else-if="loading && !notifications.length" class="state-card">正在加载...</view>
        <view v-else-if="!notifications.length" class="state-card empty-state">
          <uni-icons type="notification" size="24" color="#94a3b8" />
          <text>暂无 AI 通知</text>
        </view>
        <scroll-view v-else scroll-y class="notification-list">
          <view v-for="notification in notifications" :key="notificationKey(notification)" class="notification-card">
            <view class="notification-head">
              <view class="notification-heading">
                <view class="tag-row">
                  <text class="tag blue">AI 通知</text>
                  <text class="tag warning">{{ notificationTypeLabel(notification) }}</text>
                </view>
                <text class="notification-title">{{ notificationTitle(notification) }}</text>
              </view>
              <text class="notification-time">{{ formatTime(notification.createdAt || notification.created_at) }}</text>
            </view>
            <text class="notification-message">{{ notificationMessage(notification) }}</text>
            <view class="notification-actions">
              <button class="action-button primary" :disabled="markingId === notificationId(notification)" @click="openNotification(notification)">查看</button>
              <button class="action-button" :disabled="markingId === notificationId(notification)" @click="markRead(notification)">已读</button>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, ref } from 'vue'
import { onHide, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { agentNotificationApi } from '../../api/common/agentNotification'

const props = defineProps({
  roleResident: { type: String, required: true },
  roleNotifications: { type: Array, default: null },
  markRoleNotificationRead: { type: Function, default: null },
  clearRoleNotificationList: { type: Function, default: null },
  refreshRoleNotificationList: { type: Function, default: null }
})
const emit = defineEmits(['open', 'change'])

const popup = ref(null)
const instance = getCurrentInstance()
const erpNotifications = ref([])
const loading = ref(false)
const errorMessage = ref('')
const markingId = ref('')
let timer = null

const normalizedRoleNotifications = computed(() => (Array.isArray(props.roleNotifications) ? props.roleNotifications : []).map((notification, index) => ({
  ...notification,
  id: roleNotificationId(notification, index),
  notificationType: text(notification.topic || notification.notificationType || notification.notification_type, 'role_notification'),
  title: text(notification.title || payloadOf(notification).title),
  message: text(notification.content || notification.message || payloadOf(notification).message),
  createdAt: notification.createdAt || notification.created_at || null,
  __notificationSource: 'role',
  __rawNotification: notification
})))
const notifications = computed(() => [
  ...erpNotifications.value.map((notification) => ({ ...notification, __notificationSource: 'erp' })),
  ...normalizedRoleNotifications.value
].sort((left, right) => notificationTimestamp(right) - notificationTimestamp(left)))
const usesRoleNotificationSource = computed(() => (
  props.roleNotifications !== null ||
  typeof props.refreshRoleNotificationList === 'function' ||
  typeof props.markRoleNotificationRead === 'function' ||
  typeof props.clearRoleNotificationList === 'function'
))
const unreadCount = computed(() => notifications.value.length)
const countLabel = computed(() => unreadCount.value > 99 ? '99+' : String(unreadCount.value))
const ariaLabel = computed(() => unreadCount.value ? `AI 通知，${countLabel.value} 条未读` : 'AI 通知，暂无未读')

function payloadOf(notification = {}) {
  if (notification?.payload && typeof notification.payload === 'object') return notification.payload
  if (typeof notification?.payload !== 'string' || !notification.payload.trim()) return {}
  try {
    const payload = JSON.parse(notification.payload)
    return payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {}
  } catch {
    return {}
  }
}

function notificationId(notification = {}) {
  return String(notification.id ?? notification.notificationId ?? notification.notification_id ?? '')
}

function stableNotificationDigest(value = '') {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function roleNotificationId(notification = {}, index = 0) {
  const explicitId = notificationId(notification)
  if (explicitId) return explicitId
  const topic = text(notification.topic, 'system')
  const createdAt = text(notification.createdAt || notification.created_at)
  const content = text(notification.content)
  return `legacy:${topic}:${createdAt}:${stableNotificationDigest(content)}:${index}`
}

function notificationKey(notification = {}) {
  const source = notification.__notificationSource || 'erp'
  return `${source}:${notificationId(notification) || `${notification.title || 'notification'}-${notification.createdAt || notification.created_at || ''}`}`
}

function text(value, fallback = '') {
  const result = value == null ? '' : String(value).trim()
  return result || fallback
}

function notificationTitle(notification = {}) {
  const payload = payloadOf(notification)
  return text(
    notification.title || payload.title,
    notification.__notificationSource === 'role' ? notificationTypeLabel(notification) : 'AI 通知'
  )
}

function notificationMessage(notification = {}) {
  const payload = payloadOf(notification)
  return text(notification.content || notification.message || payload.message || payload.summary, '有新的业务需要处理。')
}

function notificationTypeLabel(notification = {}) {
  const payload = payloadOf(notification)
  const type = text(notification.notificationType || notification.notification_type || payload.type)
  return ({
    purchase_quote_pending: '采购待报价',
    processor_inquiry_received: '加工询价',
    processor_inquiry_tax_prompt: '报价含税确认',
    processor_inquiry_delivery_prompt: '承诺交期确认',
    processor_delivery_review_rejected: '交期协商',
    processor_inquiry_needed: '加工询价',
    processor_formal_quote_urge: '正式报价提醒',
    processor_quote_time_closed: '报价截止',
    processor_order_pending_accept: '待接单',
    processor_order_accepted: '已接单',
    processor_order_rejected: '订单已拒绝',
    processor_order_cancelled: '订单已取消',
    processor_quote_submitted: '报价已提交',
    processor_material_shipped: '来料待确认',
    processor_material_receipt_confirmed: '来料已确认',
    processor_followup_remind: '进度跟进',
    processor_task_received: '加工任务',
    processor_delivery_risk: '交付风险',
    processor_exception_reported: '加工异常',
    processor_drawing_anomaly_reported: '图纸型号异常',
    processor_progress_reported: '进度上报',
    mold_repair_drawing_changed: '图纸变更',
    rejected: '驳回',
    delete: '删除',
    deleted: '删除',
    follow: '跟进',
    follow_up: '跟进'
  })[type] || type || '待处理'
}

function notificationTimestamp(notification = {}) {
  const value = notification.createdAt || notification.created_at
  const timestamp = value ? Date.parse(value) : 0
  return Number.isNaN(timestamp) ? 0 : timestamp
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function loadNotifications() {
  if (loading.value || !props.roleResident) return
  if (usesRoleNotificationSource.value) {
    erpNotifications.value = []
    errorMessage.value = ''
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await agentNotificationApi.listUnread({ roleResident: props.roleResident, limit: 30 })
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取 AI 通知失败')
    erpNotifications.value = Array.isArray(result.data)
      ? result.data.filter((item) => !item?.readAt && !item?.read_at)
      : []
  } catch (error) {
    erpNotifications.value = []
    errorMessage.value = ''
  } finally {
    loading.value = false
  }
}

async function refreshNotifications() {
  await Promise.all([
    loadNotifications(),
    typeof props.refreshRoleNotificationList === 'function'
      ? props.refreshRoleNotificationList()
      : Promise.resolve()
  ])
}

async function markRead(notification) {
  const id = notificationId(notification)
  if (!id || markingId.value) return false
  markingId.value = id
  try {
    const isRoleNotification = notification.__notificationSource === 'role'
    if (isRoleNotification && typeof props.markRoleNotificationRead !== 'function') {
      throw new Error('当前页面未接入角色提醒已读能力')
    }
    const result = isRoleNotification
      ? await props.markRoleNotificationRead(notification.__rawNotification || notification)
      : await agentNotificationApi.markRead(id)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '通知标记已读失败')
    if (!isRoleNotification) {
      erpNotifications.value = erpNotifications.value.filter((item) => notificationId(item) !== id)
    }
    emit('change', notifications.value)
    return true
  } catch (error) {
    errorMessage.value = error?.message || '通知标记已读失败'
    return false
  } finally {
    markingId.value = ''
  }
}

async function openNotification(notification) {
  if (instance?.vnode?.props?.onOpen) {
    emit('open', notification, async (handled) => {
      if (!handled) return false
      const marked = await markRead(notification)
      if (marked) popup.value?.close?.()
      return marked
    })
    return
  }
  uni.showModal({
    title: notificationTitle(notification),
    content: notificationMessage(notification),
    showCancel: false,
    confirmText: '知道了',
    success: async (result) => { if (result.confirm) await markRead(notification) }
  })
}

async function markAllRead() {
  if (!notifications.value.length || markingId.value) return
  markingId.value = '__all__'
  try {
    if (erpNotifications.value.length) {
      const result = await agentNotificationApi.markAllRead(props.roleResident)
      if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '全部标记已读失败')
      erpNotifications.value = []
    }
    if (normalizedRoleNotifications.value.length) {
      if (typeof props.clearRoleNotificationList !== 'function') {
        throw new Error('当前页面未接入角色提醒清空能力')
      }
      const result = await props.clearRoleNotificationList()
      if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '角色提醒清空失败')
    }
    emit('change', [])
  } catch (error) {
    errorMessage.value = error?.message || '全部标记已读失败'
  } finally {
    markingId.value = ''
  }
}

function openPanel() {
  popup.value?.open?.()
  void refreshNotifications()
}

function closePanel() {
  popup.value?.close?.()
}

function startPolling() {
  stopPolling()
  void refreshNotifications()
  timer = setInterval(refreshNotifications, 10000)
}

function stopPolling() {
  if (timer) clearInterval(timer)
  timer = null
}

onMounted(startPolling)
onShow(startPolling)
onHide(stopPolling)

onBeforeUnmount(stopPolling)

defineExpose({ refresh: refreshNotifications, markRead })
</script>

<style scoped>
.agent-notification-bell { flex:0 0 auto; margin-left:auto; }
.bell-button { position:relative; width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.bell-badge { position:absolute; top:-10rpx; right:-12rpx; line-height:1; }
.notification-panel { height:72vh; padding:26rpx 24rpx calc(22rpx + env(safe-area-inset-bottom)); background:#f8fafc; border-radius:28rpx 28rpx 0 0; box-sizing:border-box; display:flex; flex-direction:column; }
.panel-head { flex:0 0 auto; padding-bottom:20rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; }
.panel-title { display:block; font-size:32rpx; line-height:1.25; color:#0f172a; font-weight:900; }
.panel-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:23rpx; }
.panel-head-actions { display:flex; align-items:center; gap:10rpx; }
.refresh-button,.close-button { width:56rpx; height:56rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eef2f7; display:flex; align-items:center; justify-content:center; }
.read-all-button { width:auto; height:56rpx; min-height:56rpx; margin:0; padding:0 14rpx; border:0; border-radius:12rpx; background:#eff6ff; color:#2563eb; font-size:21rpx; font-weight:800; }
.state-card { margin-top:24rpx; padding:32rpx 20rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; color:#64748b; text-align:center; font-size:25rpx; }
.error-state { border-color:#fecaca; background:#fff1f2; color:#b91c1c; }
.empty-state { display:flex; flex-direction:column; align-items:center; gap:12rpx; }
.notification-list { flex:1; min-height:0; padding-top:20rpx; }
.notification-card { margin-bottom:16rpx; padding:20rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; }
.notification-head { display:flex; justify-content:space-between; gap:16rpx; }
.notification-heading { min-width:0; }
.tag-row { display:flex; flex-wrap:wrap; gap:8rpx; }
.tag { padding:4rpx 10rpx; border-radius:999rpx; font-size:20rpx; line-height:1.25; font-weight:800; }
.tag.blue { background:#dbeafe; color:#1d4ed8; }
.tag.warning { background:#ffedd5; color:#c2410c; }
.notification-title { display:block; margin-top:10rpx; color:#0f172a; font-size:27rpx; line-height:1.45; font-weight:800; }
.notification-time { flex:0 0 auto; color:#64748b; font-size:21rpx; }
.notification-message { display:block; margin-top:14rpx; padding:14rpx; border-radius:10rpx; background:#f8fafc; color:#475569; font-size:23rpx; line-height:1.55; }
.notification-actions { display:flex; justify-content:flex-end; gap:12rpx; margin-top:16rpx; }
.action-button { min-width:94rpx; height:54rpx; margin:0; padding:0 16rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; color:#334155; font-size:23rpx; font-weight:800; }
.action-button.primary { border-color:#2563eb; background:#2563eb; color:#fff; }
</style>
