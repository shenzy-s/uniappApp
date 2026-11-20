<template>
  <view class="page">
    <view class="session-panel">
      <view class="panel-head">
        <view><text class="panel-title">会话列表</text><text :class="`connection ${socketStatus}`">{{ connectionText }}</text></view>
        <button v-if="!isProcessor" class="icon-btn primary" title="新建会话" @click="openCreate"><uni-icons type="plusempty" size="20" color="#fff" /></button>
      </view>
      <scroll-view scroll-x class="session-scroll" :show-scrollbar="false">
        <view class="session-row">
          <button v-for="session in sessions" :key="session.id" :class="activeSession?.id === session.id ? 'session-chip active' : 'session-chip'" @click="openSession(session)">
            <view class="session-chip-head"><text>{{ sessionName(session) }}</text><text v-if="session.unread" class="unread">{{ Math.min(Number(session.unread), 99) }}</text></view>
            <text class="session-preview">{{ session.lastMessage || '暂无消息' }}</text>
            <text class="session-time">{{ dateTime(session.lastMessageAt) }}</text>
          </button>
          <view v-if="!sessions.length && loaded" class="session-empty">暂无会话</view>
        </view>
      </scroll-view>
    </view>

    <view v-if="activeSession" class="chat-panel">
      <view class="chat-head">
        <view class="target-wrap"><text class="target-name">{{ sessionName(activeSession) }}</text><text>{{ statusText(activeSession.status) }}</text></view>
        <view class="chat-actions">
          <button class="icon-btn" title="置顶会话" @click="togglePin"><uni-icons type="top" size="20" color="#475569" /></button>
          <button class="icon-btn" title="更多操作" @click="actionPopup?.open()"><uni-icons type="more-filled" size="20" color="#475569" /></button>
        </view>
      </view>
      <scroll-view scroll-y class="message-scroll" :scroll-into-view="scrollTarget" :show-scrollbar="false">
        <view v-if="messagesLoading" class="loading-state"><uni-load-more status="loading" /></view>
        <view v-else-if="!messages.length" class="message-empty"><uni-icons type="chat" size="34" color="#94a3b8" /><text>发送第一条消息开始对话</text></view>
        <view v-for="message in messages" :id="`message-${message.id}`" :key="message.id" :class="message.messageType === 'system' ? 'message-row system' : message.senderType === mySenderType ? 'message-row mine' : 'message-row other'">
          <view class="message-bubble">
            <text v-if="message.messageType && !['text', 'system'].includes(message.messageType)" class="message-kind">{{ messageTypeText(message.messageType) }}</text>
            <text class="message-content">{{ message.content }}</text>
            <text class="message-time">{{ dateTime(message.createdAt) }}</text>
          </view>
        </view>
        <view id="message-bottom" class="message-bottom" />
      </scroll-view>
      <view class="input-bar">
        <textarea v-model="inputText" class="message-input" maxlength="4000" auto-height :adjust-position="true" placeholder="输入消息" :disabled="socketStatus !== 'connected'" />
        <button class="send-btn" :disabled="!inputText.trim() || socketStatus !== 'connected'" @click="sendMessage"><uni-icons type="paperplane" size="21" color="#fff" /></button>
      </view>
    </view>
    <view v-else class="no-session"><uni-icons type="chatboxes" size="42" color="#94a3b8" /><text>选择一个会话开始沟通</text></view>

    <uni-popup ref="createPopup" type="bottom" background-color="#fff">
      <view class="popup-panel">
        <view class="popup-head"><view><text class="popup-title">新建加工方会话</text><text class="popup-subtitle">选择加工方后进入会话</text></view><button class="icon-btn" @click="createPopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <view class="supplier-list">
          <button v-for="supplier in suppliers" :key="supplier.id" class="supplier-row" @click="createSession(supplier)"><view><text>{{ supplier.name || supplier.supplierName || supplier.partnerName || `加工方 ${supplier.id}` }}</text><text>{{ supplier.contactPerson || supplier.contactName || '未维护联系人' }}</text></view><uni-icons type="right" size="17" color="#94a3b8" /></button>
          <view v-if="!suppliers.length" class="inline-empty">暂无可选加工方</view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="actionPopup" type="bottom" background-color="#fff">
      <view class="action-sheet">
        <button @click="clearCurrentMessages"><uni-icons type="trash" size="20" color="#b45309" /><text>清空聊天记录</text></button>
        <button class="danger" @click="removeCurrentSession"><uni-icons type="trash-filled" size="20" color="#dc2626" /><text>删除会话</text></button>
        <button @click="actionPopup?.close()"><text>取消</text></button>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { entrustChatApi } from '../api/entrust/chat'
import { BASE_URL, STORAGE_KEY_TOKEN, STORAGE_KEY_USER_INFO } from '../constants/app'
import { authGuard } from '../router/guard'

const createPopup = ref(null)
const actionPopup = ref(null)
const sessions = ref([])
const suppliers = ref([])
const messages = ref([])
const activeSession = ref(null)
const inputText = ref('')
const loaded = ref(false)
const initialized = ref(false)
const messagesLoading = ref(false)
const socketStatus = ref('disconnected')
const scrollTarget = ref('')
let socketTask = null
let heartbeatTimer = null

const userInfo = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
const roles = (userInfo.roles || []).map((item) => typeof item === 'string' ? item : item.roleKey || item.role_key)
const isProcessor = computed(() => roles.includes('processor'))
const mySenderType = computed(() => isProcessor.value ? 'supplier' : 'our')
const connectionText = computed(() => ({ connected: '已连接', connecting: '连接中', disconnected: '已断开' })[socketStatus.value])

function dateTime(value) { const text = value == null ? '' : String(value).replace('T', ' '); return text ? text.slice(0, 16) : '' }
function sessionName(session) { return isProcessor.value ? (session.ourUserName || '我方联系人') : (session.supplierName || '加工方') }
function statusText(value) { return ({ inquiring: '询价中', quoted: '已报价', negotiating: '协商中', confirmed: '已确认', completed: '已完成' })[value] || '' }
function messageTypeText(value) { return ({ quotation: '报价信息', inquiry: '询价信息', file: '文件' })[value] || value }
function showError(response, fallback) { uni.showToast({ title: response?.message || fallback, icon: 'none' }) }
function confirmAction(title, content) { return new Promise((resolve) => uni.showModal({ title, content, success: (result) => resolve(Boolean(result.confirm)), fail: () => resolve(false) })) }

async function loadSessions(selectId) {
  const response = await entrustChatApi.sessions(); loaded.value = true
  if (response.code !== 200) return showError(response, '会话加载失败')
  sessions.value = Array.isArray(response.data) ? response.data : []
  const next = sessions.value.find((item) => String(item.id) === String(selectId || activeSession.value?.id))
  if (next) activeSession.value = next
}
async function loadSuppliers() { const response = await entrustChatApi.suppliers(); if (response.code === 200) suppliers.value = response.rows || response.data || [] }
async function openSession(session) {
  activeSession.value = session; messagesLoading.value = true
  const response = await entrustChatApi.messages(session.id, { limit: 100 })
  messagesLoading.value = false
  if (response.code !== 200) return showError(response, '消息加载失败')
  messages.value = Array.isArray(response.data) ? response.data : []
  if (session.unread) { session.unread = 0; entrustChatApi.markRead(session.id) }
  scrollToBottom()
}
async function openCreate() { await loadSuppliers(); createPopup.value?.open() }
async function createSession(supplier) {
  const response = await entrustChatApi.createSession(supplier.id)
  if (response.code !== 200) return showError(response, '创建会话失败')
  createPopup.value?.close(); await loadSessions(response.data)
  if (activeSession.value) await openSession(activeSession.value)
}
async function togglePin() { const response = await entrustChatApi.togglePin(activeSession.value.id); if (response.code !== 200) return showError(response, '置顶失败'); await loadSessions() }
async function clearCurrentMessages() {
  actionPopup.value?.close(); if (!await confirmAction('清空聊天记录', '此操作不可恢复，确认清空当前会话的全部消息？')) return
  const response = await entrustChatApi.clearMessages(activeSession.value.id); if (response.code !== 200) return showError(response, '清空失败'); messages.value = []; await loadSessions()
}
async function removeCurrentSession() {
  actionPopup.value?.close(); if (!await confirmAction('删除会话', '确认从会话列表中删除当前会话？')) return
  const response = await entrustChatApi.removeSession(activeSession.value.id); if (response.code !== 200) return showError(response, '删除失败'); activeSession.value = null; messages.value = []; await loadSessions()
}
function scrollToBottom() { nextTick(() => { scrollTarget.value = ''; nextTick(() => { scrollTarget.value = 'message-bottom' }) }) }

function connectSocket() {
  disconnectSocket()
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  if (!token) return
  socketStatus.value = 'connecting'
  const wsBase = String(BASE_URL).replace(/^http/i, 'ws').replace(/\/$/, '')
  socketTask = uni.connectSocket({ url: `${wsBase}/entrust/chat/ws?token=${encodeURIComponent(`Bearer ${token}`)}` })
  socketTask.onOpen(() => { socketStatus.value = 'connected'; heartbeatTimer = setInterval(() => socketTask?.send({ data: JSON.stringify({ type: 'ping' }) }), 30000) })
  socketTask.onMessage((event) => {
    try {
      const payload = JSON.parse(event.data)
      if (payload.type === 'new_message') {
        if (String(payload.data?.sessionId) === String(activeSession.value?.id)) { messages.value.push(payload.data); scrollToBottom(); entrustChatApi.markRead(activeSession.value.id) }
        loadSessions()
      }
    } catch {}
  })
  socketTask.onClose(() => { socketStatus.value = 'disconnected'; if (heartbeatTimer) clearInterval(heartbeatTimer) })
  socketTask.onError(() => { socketStatus.value = 'disconnected' })
}
function disconnectSocket() { if (heartbeatTimer) clearInterval(heartbeatTimer); heartbeatTimer = null; socketTask?.close({ code: 1000 }); socketTask = null }
async function sendMessage() {
  const content = inputText.value.trim(); if (!content || !activeSession.value || socketStatus.value !== 'connected') return
  socketTask.send({ data: JSON.stringify({ type: 'send_message', data: { session_id: activeSession.value.id, content, message_type: 'text' } }) })
  inputText.value = ''
}
async function initialize(options = {}) {
  if (initialized.value) return
  initialized.value = await authGuard(['entrust:chat:list'])
  if (!initialized.value) return
  const requestedSessionId = options.sessionId || options.session_id || ''
  const requestedSupplierId = options.supplierId || options.supplier_id || ''
  await loadSessions(requestedSessionId)
  connectSocket()
  let targetSession = sessions.value.find((item) => String(item.id) === String(requestedSessionId))
    || sessions.value.find((item) => String(item.supplierId || item.supplier_id) === String(requestedSupplierId))
    || activeSession.value
  if (!targetSession && requestedSupplierId && !isProcessor.value) {
    const response = await entrustChatApi.createSession(requestedSupplierId)
    if (response.code === 200) {
      const createdId = response.data?.id || response.data?.sessionId || response.data?.session_id || response.data
      await loadSessions(createdId)
      targetSession = sessions.value.find((item) => String(item.id) === String(createdId)) || activeSession.value
    } else {
      showError(response, '创建会话失败')
    }
  }
  if (!targetSession) targetSession = sessions.value[0]
  if (targetSession) await openSession(targetSession)
}
onLoad(initialize)
onShow(() => { if (!initialized.value) initialize(); else if (socketStatus.value === 'disconnected') connectSocket() })
onUnload(disconnectSocket)
</script>

<style lang="scss" scoped>
.page{height:100vh;display:flex;flex-direction:column;background:#f4f7fb;color:#172033;overflow:hidden}button{margin:0;padding:0;line-height:1;background:transparent}button::after{border:0}.session-panel{flex:none;padding:20rpx 22rpx 14rpx;background:#fff;border-bottom:1rpx solid #e2e8f0}.panel-head,.panel-head>view,.chat-head,.chat-actions,.session-chip-head,.popup-head,.supplier-row{display:flex;align-items:center}.panel-head,.chat-head,.popup-head,.supplier-row{justify-content:space-between}.panel-title{font-size:29rpx;font-weight:700}.connection{margin-left:12rpx;font-size:21rpx}.connection.connected{color:#047857}.connection.connecting{color:#b45309}.connection.disconnected{color:#dc2626}.icon-btn{width:64rpx;height:64rpx;display:flex;align-items:center;justify-content:center;border-radius:8rpx}.icon-btn.primary{background:#2563eb}.session-scroll{width:100%;margin-top:14rpx}.session-row{display:flex;gap:12rpx;min-width:100%;padding-bottom:2rpx}.session-chip{box-sizing:border-box;width:240rpx;height:126rpx;flex:none;padding:15rpx;border:1rpx solid #dbe3ef;border-radius:8rpx;background:#f8fafc;text-align:left}.session-chip.active{border-color:#60a5fa;background:#eff6ff}.session-chip-head{justify-content:space-between;gap:8rpx}.session-chip-head>text:first-child{max-width:170rpx;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:24rpx;font-weight:700}.unread{min-width:30rpx;height:30rpx;display:flex;align-items:center;justify-content:center;border-radius:15rpx;background:#dc2626;color:#fff;font-size:18rpx}.session-preview,.session-time{display:block;margin-top:8rpx;overflow:hidden;color:#64748b;font-size:20rpx;text-overflow:ellipsis;white-space:nowrap}.session-time{margin-top:5rpx;color:#94a3b8}.session-empty{padding:38rpx;color:#94a3b8;font-size:24rpx}.chat-panel{min-height:0;display:flex;flex:1;flex-direction:column}.chat-head{height:92rpx;flex:none;padding:0 24rpx;background:#fff;border-bottom:1rpx solid #e2e8f0}.target-wrap{min-width:0;display:flex;flex-direction:column;gap:5rpx;color:#64748b;font-size:21rpx}.target-name{color:#172033;font-size:28rpx;font-weight:700}.chat-actions{gap:4rpx}.message-scroll{min-height:0;flex:1;padding:22rpx;box-sizing:border-box}.message-row{display:flex;margin-bottom:18rpx}.message-row.mine{justify-content:flex-end}.message-row.other{justify-content:flex-start}.message-row.system{justify-content:center}.message-bubble{max-width:75%;padding:16rpx 18rpx;border:1rpx solid #dbe3ef;border-radius:8rpx;background:#fff}.mine .message-bubble{border-color:#93c5fd;background:#dbeafe}.system .message-bubble{max-width:86%;border:0;background:#e2e8f0;color:#475569;text-align:center}.message-kind{display:block;margin-bottom:7rpx;color:#6d28d9;font-size:21rpx;font-weight:700}.message-content{font-size:26rpx;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}.message-time{display:block;margin-top:8rpx;color:#94a3b8;font-size:19rpx;text-align:right}.message-empty,.no-session{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14rpx;color:#94a3b8;font-size:24rpx}.message-empty{height:50vh}.no-session{flex:1}.loading-state{padding:60rpx}.message-bottom{height:2rpx}.input-bar{flex:none;padding:14rpx 18rpx calc(14rpx + env(safe-area-inset-bottom));display:flex;align-items:flex-end;gap:12rpx;background:#fff;border-top:1rpx solid #e2e8f0}.message-input{box-sizing:border-box;min-height:70rpx;max-height:190rpx;flex:1;padding:15rpx 18rpx;border:1rpx solid #dbe3ef;border-radius:8rpx;background:#f8fafc;font-size:26rpx;line-height:1.45}.send-btn{width:72rpx;height:72rpx;display:flex;align-items:center;justify-content:center;border-radius:8rpx;background:#2563eb}.send-btn[disabled]{opacity:.45}.popup-panel{padding:28rpx 28rpx calc(28rpx + env(safe-area-inset-bottom));max-height:80vh}.popup-head{padding-bottom:22rpx;border-bottom:1rpx solid #e2e8f0}.popup-head>view{display:flex;flex-direction:column;gap:6rpx}.popup-title{font-size:31rpx;font-weight:700}.popup-subtitle{color:#64748b;font-size:23rpx}.supplier-list{max-height:60vh;overflow:auto}.supplier-row{width:100%;box-sizing:border-box;padding:20rpx 4rpx;border-bottom:1rpx solid #eef2f7;text-align:left}.supplier-row>view{display:flex;flex-direction:column;gap:7rpx}.supplier-row text:first-child{font-size:26rpx;font-weight:700}.supplier-row text:last-child{color:#64748b;font-size:22rpx}.inline-empty{padding:60rpx;text-align:center;color:#94a3b8}.action-sheet{padding:12rpx 24rpx calc(18rpx + env(safe-area-inset-bottom))}.action-sheet button{width:100%;height:88rpx;display:flex;gap:12rpx;align-items:center;justify-content:center;border-bottom:1rpx solid #eef2f7;color:#334155;font-size:27rpx}.action-sheet button.danger{color:#dc2626}
@media (max-width: 480px){.session-panel{padding-left:16rpx;padding-right:16rpx}.session-chip{width:220rpx}.message-bubble{max-width:88%}}
.page{height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));min-height:0}
</style>
