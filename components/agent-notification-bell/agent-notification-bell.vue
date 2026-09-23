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
            <text class="panel-title">&#25552;&#37266;&#20013;&#24515;</text>
            <text class="panel-subtitle">{{ panelSubtitle }}</text>
          </view>
          <view class="panel-head-actions">
            <button
              v-if="notifications.length"
              class="icon-action"
              :class="{ 'is-disabled': loading || Boolean(markingId) }"
              :disabled="loading || Boolean(markingId)"
              @click="markAllRead"
            >
              <uni-icons type="trash" size="16" color="#475569" />
            </button>
            <button class="icon-action app-refresh-button" :class="{ 'is-disabled': loading }" :disabled="loading" @click="refreshNotifications">
              <uni-icons type="refreshempty" size="17" color="#2563eb" />
              <text>刷新</text>
            </button>
            <button class="icon-action" @click="closePanel">
              <uni-icons type="closeempty" size="20" color="#64748b" />
            </button>
          </view>
        </view>

        <view v-if="errorMessage" class="state-card error-state">{{ errorMessage }}</view>
        <view v-else-if="loading && !notifications.length" class="state-card">&#27491;&#22312;&#21152;&#36733;&#25552;&#37266;...</view>
        <view v-else-if="!notifications.length" class="state-card empty-state">
          <uni-icons type="notification" size="24" color="#94a3b8" />
          <text>&#26242;&#26080;&#25552;&#37266;</text>
        </view>
        <scroll-view v-else scroll-y class="notification-list">
          <view v-for="notification in notifications" :key="notificationKey(notification)" class="notification-card">
            <view class="notification-head">
              <text class="notification-title">{{ notificationTitle(notification) }}</text>
              <text class="notification-time">{{ formatTime(notification.createdAt || notification.created_at) }}</text>
            </view>
            <text class="notification-message">{{ notificationMessage(notification) }}</text>
            <view class="notification-actions">
              <text v-if="notificationTarget(notification)" class="notification-target">{{ notificationTarget(notification) }}</text>
              <view class="notification-buttons">
                <button
                  v-if="hasOpenHandler"
                  class="read-button primary"
                  :class="{ 'is-disabled': Boolean(markingId) }"
                  :disabled="Boolean(markingId)"
                  @click="openNotification(notification)"
                >
                  &#26597;&#30475;
                </button>
                <button
                  class="read-button"
                  :class="{ 'is-disabled': markingId === notificationId(notification) || markingId === '__all__' }"
                  :disabled="markingId === notificationId(notification) || markingId === '__all__'"
                  @click="markRead(notification)"
                >
                  &#26631;&#35760;&#24050;&#35835;
                </button>
              </view>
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

const TEXT = {
  center: '\u63d0\u9192\u4e2d\u5fc3',
  noReminder: '\u6682\u65e0\u63d0\u9192',
  reminderCount: '\u6761\u63d0\u9192',
  loading: '\u6b63\u5728\u52a0\u8f7d',
  onlyRead: '\u4ec5\u4f9b\u9605\u8bfb',
  newBusiness: '\u6709\u65b0\u7684\u4e1a\u52a1\u9700\u8981\u5904\u7406\u3002',
  readFailed: '\u8bfb\u53d6\u63d0\u9192\u5931\u8d25',
  markFailed: '\u6807\u8bb0\u5df2\u8bfb\u5931\u8d25',
  markAllFailed: '\u5168\u90e8\u6807\u8bb0\u5df2\u8bfb\u5931\u8d25',
  roleReadMissing: '\u5f53\u524d\u9875\u9762\u672a\u63a5\u5165\u89d2\u8272\u63d0\u9192\u5df2\u8bfb\u80fd\u529b',
  roleClearMissing: '\u5f53\u524d\u9875\u9762\u672a\u63a5\u5165\u89d2\u8272\u63d0\u9192\u6e05\u7a7a\u80fd\u529b',
  roleClearFailed: '\u89d2\u8272\u63d0\u9192\u6e05\u7a7a\u5931\u8d25',
  pending: '\u5f85\u5904\u7406'
}

const TYPE_LABELS = {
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
  follow_up: '跟进',
  production_material_handoff_batch: '\u7269\u6599\u51c6\u5907\u5f85\u529e',
  material_handoff_pending: '\u7269\u6599\u51c6\u5907\u5f85\u529e',
  material_handoff_reminder: '\u7269\u6599\u51c6\u5907\u5f85\u529e',
  outsource_material_supply_task: '\u59d4\u5916\u7269\u6599\u5f85\u529e',
  outsource_material_supply_group: '\u59d4\u5916\u7269\u6599\u5f85\u529e',
  production_finished_inbound_material_batch: '\u6210\u54c1\u5165\u5e93\u5f85\u529e',
  finished_inbound_material_batch: '\u6210\u54c1\u5165\u5e93\u5f85\u529e',
  design_approval_todo: '\u8bbe\u8ba1\u5ba1\u6279\u5f85\u529e',
  workflow_peer_approval_completed: '\u5ba1\u6279\u5b8c\u6210',
  workflow_approval_rejected: '\u5ba1\u6279\u9a73\u56de'
}

const props = defineProps({
  roleResident: { type: String, required: true },
  roleNotifications: { type: Array, default: null },
  markRoleNotificationRead: { type: Function, default: null },
  clearRoleNotificationList: { type: Function, default: null },
  refreshRoleNotificationList: { type: Function, default: null },
  roleNotificationTargetLabel: { type: Function, default: null }
})
const emit = defineEmits(['open', 'change'])
const instance = getCurrentInstance()

const popup = ref(null)
const erpNotifications = ref([])
const loading = ref(false)
const errorMessage = ref('')
const markingId = ref('')
let timer = null

const hasOpenHandler = computed(() => Boolean(instance?.vnode?.props?.onOpen))

const normalizedRoleNotifications = computed(() => (Array.isArray(props.roleNotifications) ? props.roleNotifications : []).map((notification, index) => ({
  ...notification,
  id: roleNotificationId(notification, index),
  notificationType: text(notification.topic || notification.notificationType || notification.notification_type, 'role_notification'),
  title: text(notification.title || payloadOf(notification).title),
  message: text(notification.content || notification.message || payloadOf(notification).message),
  createdAt: notification.createdAt || notification.created_at || null,
  read: notification.read === true,
  __notificationSource: 'role',
  __rawNotification: notification
})).filter((notification) => !notification.read))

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
const ariaLabel = computed(() => unreadCount.value ? `${TEXT.center}, ${countLabel.value} ${TEXT.reminderCount}` : `${TEXT.center}, ${TEXT.noReminder}`)
const panelSubtitle = computed(() => {
  if (loading.value && !notifications.value.length) return TEXT.loading
  return notifications.value.length ? `${notifications.value.length} ${TEXT.reminderCount} \u00b7 ${TEXT.onlyRead}` : TEXT.noReminder
})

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
  const id = notificationId(notification)
  return `${source}:${id || `${notification.title || 'notification'}-${notification.createdAt || notification.created_at || ''}`}`
}

function text(value, fallback = '') {
  const result = value == null ? '' : String(value).trim()
  return result || fallback
}

function sanitizeMessage(message) {
  return text(message).replace(/,\s*accept_task:\s*True/gi, '').replace(/accept_task:\s*True,?\s*/gi, '').trim()
}

function notificationTitle(notification = {}) {
  const payload = payloadOf(notification)
  return text(notification.title || payload.notificationTitle || payload.notification_title || payload.title, notificationTypeLabel(notification))
}

function notificationMessage(notification = {}) {
  const payload = payloadOf(notification)
  return sanitizeMessage(notification.content || notification.message || payload.message || payload.summary || payload.content) || TEXT.newBusiness
}

function notificationTarget(notification = {}) {
  if (notification.__notificationSource === 'role' && typeof props.roleNotificationTargetLabel === 'function') {
    return props.roleNotificationTargetLabel(notification.__rawNotification || notification)
  }
  const payload = payloadOf(notification)
  return text(notification.supplierName || notification.supplier_name || payload.supplierName || payload.supplier_name)
}

function notificationTypeLabel(notification = {}) {
  const payload = payloadOf(notification)
  const type = text(notification.notificationType || notification.notification_type || notification.topic || payload.notificationType || payload.notification_type || payload.type)
  return TYPE_LABELS[type] || type || TEXT.pending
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
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || TEXT.readFailed)
    erpNotifications.value = Array.isArray(result.data)
      ? result.data.filter((item) => !item?.readAt && !item?.read_at)
      : []
  } catch (error) {
    errorMessage.value = error?.message || TEXT.readFailed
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
      throw new Error(TEXT.roleReadMissing)
    }
    const result = isRoleNotification
      ? await props.markRoleNotificationRead(notification.__rawNotification || notification)
      : await agentNotificationApi.markRead(id)
    if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || TEXT.markFailed)
    if (!isRoleNotification) {
      erpNotifications.value = erpNotifications.value.filter((item) => notificationId(item) !== id)
    }
    emit('change', notifications.value)
    return true
  } catch (error) {
    errorMessage.value = error?.message || TEXT.markFailed
    return false
  } finally {
    markingId.value = ''
  }
}

async function markAllRead() {
  if (!notifications.value.length || markingId.value) return
  markingId.value = '__all__'
  try {
    if (erpNotifications.value.length) {
      const result = await agentNotificationApi.markAllRead(props.roleResident)
      if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || TEXT.markAllFailed)
      erpNotifications.value = []
    }
    if (normalizedRoleNotifications.value.length) {
      if (typeof props.clearRoleNotificationList !== 'function') {
        throw new Error(TEXT.roleClearMissing)
      }
      const result = await props.clearRoleNotificationList()
      if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || TEXT.roleClearFailed)
    }
    emit('change', [])
  } catch (error) {
    errorMessage.value = error?.message || TEXT.markAllFailed
  } finally {
    markingId.value = ''
  }
}

function openNotification(notification) {
  emit('open', notification, async (handled) => {
    if (!handled) return false
    const marked = await markRead(notification)
    if (marked) popup.value?.close?.()
    return marked
  })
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
.agent-notification-bell { flex: 0 0 76rpx; width: 76rpx; height: 76rpx; display: flex; align-items: center; justify-content: center; overflow: visible; }
.bell-button { position: relative; width: 60rpx; height: 60rpx; min-height: 60rpx; margin: 0; padding: 0; border: 1rpx solid #bfdbfe; border-radius: 14rpx; background: #eff6ff; display: flex; align-items: center; justify-content: center; box-sizing: border-box; overflow: visible; }
.bell-button::after { border: 0; }
.bell-badge { position: absolute; top: -10rpx; right: -12rpx; z-index: 2; line-height: 1; }
.notification-panel { height: 72vh; padding: 26rpx 24rpx calc(22rpx + env(safe-area-inset-bottom)); background: #f8fafc; border-radius: 28rpx 28rpx 0 0; box-sizing: border-box; display: flex; flex-direction: column; }
.panel-head { flex: 0 0 auto; padding-bottom: 20rpx; border-bottom: 1rpx solid #dbe4ef; display: flex; align-items: center; justify-content: space-between; gap: 18rpx; }
.panel-title { display: block; font-size: 32rpx; line-height: 1.25; color: #0f172a; font-weight: 900; }
.panel-subtitle { display: block; margin-top: 6rpx; color: #64748b; font-size: 23rpx; }
.panel-head-actions { flex: 0 0 auto; display: flex; align-items: center; gap: 10rpx; }
.icon-action { width: 56rpx; height: 56rpx; min-height: 56rpx; margin: 0; padding: 0; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; display: flex; align-items: center; justify-content: center; }
.icon-action::after { border: 0; }
.state-card { margin-top: 24rpx; padding: 32rpx 20rpx; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; color: #64748b; text-align: center; font-size: 25rpx; }
.error-state { border-color: #fecaca; background: #fff1f2; color: #b91c1c; }
.empty-state { display: flex; flex-direction: column; align-items: center; gap: 12rpx; }
.notification-list { flex: 1; min-height: 0; padding-top: 20rpx; }
.notification-card { margin-bottom: 16rpx; padding: 20rpx; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; }
.notification-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.notification-title { min-width: 0; flex: 1; color: #0f172a; font-size: 27rpx; line-height: 1.45; font-weight: 900; word-break: break-all; }
.notification-time { flex: 0 0 auto; color: #64748b; font-size: 21rpx; line-height: 1.45; }
.notification-message { display: block; margin-top: 14rpx; color: #475569; font-size: 23rpx; line-height: 1.55; word-break: break-word; }
.notification-actions { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; margin-top: 16rpx; }
.notification-target { min-width: 0; flex: 1; color: #64748b; font-size: 21rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.notification-buttons { flex: 0 0 auto; display: flex; align-items: center; gap: 10rpx; }
.read-button { flex: 0 0 auto; width: auto; min-width: 128rpx; height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #bfdbfe; border-radius: 10rpx; background: #fff; color: #2563eb; font-size: 22rpx; font-weight: 800; }
.read-button.primary { background: #2563eb; border-color: #2563eb; color: #fff; }
.read-button::after { border: 0; }
.icon-action.is-disabled,.read-button.is-disabled { opacity: .55; }
button.app-refresh-button { flex: 0 0 auto; width: auto; min-width: 104rpx; padding-right: 16rpx; padding-left: 16rpx; gap: 8rpx; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
button.app-refresh-button > text { flex: 0 0 auto; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
</style>
