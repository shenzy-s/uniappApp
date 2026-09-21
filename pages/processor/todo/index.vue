<template>
  <view class="page">
    <z-paging ref="paging" v-model="rows" class="page-paging" bg-color="#f4f7fb" :fixed="false" :auto="false" :default-page-size="20" :hide-empty-view="true" @query="queryRows">
      <template #top>
        <view class="top-panel">
          <scroll-view scroll-x class="stats-scroll" :show-scrollbar="false"><view class="stats-row">
            <button v-for="item in statItems" :key="item.key" :class="filterType === item.type && filterStatus === item.status ? 'stat-item active' : 'stat-item'" @click="selectStat(item)"><text>{{ item.count }}</text><text>{{ item.label }}</text></button>
          </view></scroll-view>
          <view class="filter-row">
            <uni-data-checkbox v-model="filterStatus" mode="button" :localdata="statusOptions" selected-color="#2563eb" @change="reload" />
      <button class="refresh-btn app-refresh-button" @click="loadAll"><uni-icons type="refresh" size="19" color="#475569" /><text>刷新</text></button>
          </view>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="empty-card"><uni-icons type="checkbox" size="34" color="#94a3b8" /><text class="empty-title">暂无待办事项</text><text class="empty-desc">切换状态或下拉刷新后重试</text></view>
      <view v-else class="todo-list">
        <view v-for="(item, index) in rows" :key="item.id || index" :class="isUrgent(item) ? 'todo-card urgent' : 'todo-card'">
          <view class="card-head"><view class="type-wrap"><text :class="`type-tag ${typeClass(item.todoType)}`">{{ item.todoTypeLabel || typeText(item.todoType) }}</text><text v-if="isUrgent(item)" class="urgent-tag">催单</text></view><text :class="`status-tag ${item.status}`">{{ item.statusLabel || statusText(item.status) }}</text></view>
          <text class="todo-title">{{ text(item.title, '未命名待办') }}</text><text class="todo-desc">{{ text(item.description, '暂无说明') }}</text>
          <view class="meta-row"><text>截止 {{ dateTime(item.dueAt) || '-' }}</text><text v-if="Number(item.remindCount || 0)">催办 {{ item.remindCount }} 次</text></view>
          <view v-if="canOperate(item)" class="action-row">
            <button v-if="item.todoType === 'inquiry_response'" class="primary-btn" @click="goBusiness(item, 'inquiry')">填写报价</button>
            <button v-else-if="item.todoType === 'order_accept' || isPendingAcceptFollowup(item)" class="success-btn" @click="openOrderAction(item)">接单/拒单</button>
            <button v-else-if="item.todoType === 'followup_response'" class="warning-btn" @click="openFollowup(item)">回复催单</button>
            <button v-else-if="item.todoType === 'material_receipt_confirm'" class="primary-btn" @click="goBusiness(item, 'material')">确认收料</button>
            <button v-else-if="item.todoType === 'progress_report'" class="primary-btn" @click="goBusiness(item, 'progress')">上报进度</button>
            <button v-else class="primary-btn" @click="completeGeneric(item)">完成待办</button>
          </view>
          <text v-else-if="item.completedAt" class="completed-time">完成于 {{ dateTime(item.completedAt) }}</text>
        </view>
      </view>
      <view class="bottom-space" />
    </z-paging>

    <uni-popup ref="followupPopup" type="bottom" background-color="#fff">
      <view class="popup-panel"><view class="popup-head"><view><text class="popup-title">回复催单</text><text class="popup-subtitle">{{ followupForm.orderNo || text(activeTodo.title) }}</text></view><button class="icon-btn" @click="followupPopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <view class="reminder-box">{{ followupForm.reminderText || '请确认当前处理情况' }}</view>
        <view class="field-block"><text class="label">是否影响交期</text><uni-data-checkbox v-model="followupForm.affectsDelivery" mode="button" :localdata="affectsOptions" selected-color="#2563eb" /></view>
        <view v-if="followupForm.affectsDelivery" class="field-block"><text class="label required">新预计交期</text><picker mode="date" @change="followupForm.newDeliveryDate = $event.detail.value"><view class="picker-field">{{ followupForm.newDeliveryDate || '选择日期' }}<uni-icons type="calendar" size="17" color="#64748b" /></view></picker></view>
        <view class="field-block"><text class="label">备注说明</text><textarea v-model="followupForm.remark" class="text-input" maxlength="500" placeholder="填写交期说明" /></view>
        <view class="popup-actions"><button class="ghost-btn" @click="followupPopup?.close()">取消</button><button class="primary-btn" :disabled="submitting" @click="submitFollowup">确认回复</button></view>
      </view>
    </uni-popup>

    <uni-popup ref="orderPopup" type="bottom" background-color="#fff">
      <view class="popup-panel"><view class="popup-head"><view><text class="popup-title">工单接单确认</text><text class="popup-subtitle">{{ orderForm.orderNo || text(activeTodo.title) }}</text></view><button class="icon-btn" @click="orderPopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <view class="field-block"><text class="label">拒单原因</text><uni-data-checkbox v-model="orderForm.reasonCode" mode="button" :localdata="rejectReasonOptions" selected-color="#dc2626" /></view>
        <view class="popup-actions three"><button class="ghost-btn" @click="orderPopup?.close()">取消</button><button class="danger-btn" :disabled="submitting" @click="submitOrder(false)">拒绝</button><button class="success-btn" :disabled="submitting" @click="submitOrder(true)">接单</button></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { processorTodoApi } from '../api/processor/todo'
import { authGuard } from '../router/guard'

const paging = ref(null)
const followupPopup = ref(null)
const orderPopup = ref(null)
const rows = ref([])
const stats = ref({})
const activeTodo = ref({})
const initialized = ref(false)
const loaded = ref(false)
const submitting = ref(false)
const filterStatus = ref('pending')
const filterType = ref('')
const rejectReasonOptions = ref([])
const followupForm = reactive({ orderNo: '', reminderText: '', affectsDelivery: false, newDeliveryDate: '', remark: '' })
const orderForm = reactive({ orderId: '', orderNo: '', reasonCode: '' })
const statusOptions = [{ text: '待处理', value: 'pending' }, { text: '处理中', value: 'processing' }, { text: '已完成', value: 'completed' }]
const affectsOptions = [{ text: '不影响交期', value: false }, { text: '影响交期', value: true }]
const typeDefinitions = [{ key: 'inquiryResponse', type: 'inquiry_response', label: '询价回复' }, { key: 'orderAccept', type: 'order_accept', label: '工单接单' }, { key: 'followupResponse', type: 'followup_response', label: '催单回复' }, { key: 'progressReport', type: 'progress_report', label: '进度上报' }, { key: 'materialReceiptConfirm', type: 'material_receipt_confirm', label: '来料确认' }]
const statItems = computed(() => [{ key: 'pending', status: 'pending', type: '', label: '待处理', count: stats.value.pending || 0 }, ...typeDefinitions.map((item) => ({ ...item, status: '', count: stats.value[item.key] || 0 }))])

function text(value, fallback = '-') { const result = value == null ? '' : String(value).trim(); return result || fallback }
function dateTime(value) { const result = value == null ? '' : String(value).replace('T', ' '); return result.slice(0, 16) }
function statusText(value) { return ({ pending: '待处理', processing: '处理中', completed: '已完成', cancelled: '已取消', expired: '已过期' })[value] || text(value) }
function typeText(value) { return typeDefinitions.find((item) => item.type === value)?.label || text(value) }
function typeClass(value) { return ({ inquiry_response: 'blue', order_accept: 'green', followup_response: 'orange', progress_report: 'violet', material_receipt_confirm: 'cyan' })[value] || 'muted' }
function isUrgent(item) { return Number(item.remindCount || item.remind_count || 0) > 0 || String(item.title || '').includes('催单') }
function canOperate(item) { return ['pending', 'processing'].includes(item.status) }
function isPendingAcceptFollowup(item) { const stage = item.payload?.stage || ''; return item.todoType === 'followup_response' && (stage === 'pending_accept' || String(item.description || '').includes('待接单')) }
function reload() { paging.value?.reload() }
function showError(response, fallback) { uni.showToast({ title: response?.message || fallback, icon: 'none' }) }

async function queryRows(pageNum, pageSize) {
  if (!initialized.value) return paging.value?.complete(false)
  const response = await processorTodoApi.list({ status: filterStatus.value || undefined, todo_type: filterType.value || undefined, page_num: pageNum, page_size: pageSize })
  loaded.value = true
  if (response.code !== 200) { showError(response, '待办加载失败'); return paging.value?.complete(false) }
  paging.value?.complete(response.rows || response.data || [])
}
async function loadStats() { const response = await processorTodoApi.stats(); if (response.code === 200) stats.value = response.data || {} }
function loadAll() { loadStats(); reload() }
function selectStat(item) { filterStatus.value = item.status; filterType.value = item.type; reload() }
async function markStarted(item) { if (item.status !== 'pending') return true; const response = await processorTodoApi.start(item.id); if (response.code !== 200) { showError(response, '开始处理失败'); return false } return true }
async function goBusiness(item, type) {
  if (!await markStarted(item)) return
  const payload = item.payload || {}; const orderId = payload.orderId || item.refId; const invitationId = payload.invitationId || item.refId
  const paths = { inquiry: `/pages/processor/inquiry/index?invitation_id=${encodeURIComponent(invitationId || '')}&action=quote`, material: `/pages/processor/material-receipt/index?order_id=${encodeURIComponent(orderId || '')}${payload.shipmentId ? `&shipment_id=${encodeURIComponent(payload.shipmentId)}` : ''}`, progress: `/pages/processor/progress/index?order_id=${encodeURIComponent(orderId || '')}&order_no=${encodeURIComponent(payload.orderNo || '')}` }
  uni.navigateTo({ url: paths[type] })
}
async function completeGeneric(item) { if (!await markStarted(item)) return; const response = await processorTodoApi.complete(item.id, {}); if (response.code !== 200) return showError(response, '完成失败'); uni.showToast({ title: '待办已完成', icon: 'success' }); loadAll() }
async function openFollowup(item) {
  if (!await markStarted(item)) return; activeTodo.value = item; Object.assign(followupForm, { orderNo: item.payload?.orderNo || '', reminderText: item.payload?.reminderText || item.description || '', affectsDelivery: false, newDeliveryDate: '', remark: '' }); followupPopup.value?.open()
}
async function submitFollowup() {
  if (followupForm.affectsDelivery && !followupForm.newDeliveryDate) return uni.showToast({ title: '请选择新预计交期', icon: 'none' })
  submitting.value = true
  const response = await processorTodoApi.respondFollowup(activeTodo.value.id, { affects_delivery: followupForm.affectsDelivery, new_delivery_date: followupForm.newDeliveryDate || null, remark: followupForm.remark.trim() || null })
  submitting.value = false
  if (response.code !== 200) return showError(response, '回复失败'); followupPopup.value?.close(); uni.showToast({ title: '回复已提交', icon: 'success' }); loadAll()
}
async function loadRejectReasonOptions() {
  rejectReasonOptions.value = []
  const response = await processorTodoApi.listOrderRejectReasons()
  if (response.code !== 200) { showError(response, '加载拒单原因失败'); return false }
  rejectReasonOptions.value = (Array.isArray(response.data) ? response.data : [])
    .map((item) => ({ value: text(item?.code, ''), text: text(item?.label, '') }))
    .filter((item) => item.value && item.text)
  if (!rejectReasonOptions.value.length) { uni.showToast({ title: '暂无可用拒单原因，请联系管理员配置', icon: 'none' }); return false }
  return true
}
async function openOrderAction(item) {
  await loadRejectReasonOptions()
  if (!await markStarted(item)) return
  activeTodo.value = item
  Object.assign(orderForm, { orderId: item.payload?.orderId || item.refId, orderNo: item.payload?.orderNo || '', reasonCode: '' })
  orderPopup.value?.open()
}
async function submitOrder(accept) {
  if (!accept && !orderForm.reasonCode) {
    return uni.showToast({ title: rejectReasonOptions.value.length ? '请选择拒单原因' : '暂无可用拒单原因，请联系管理员配置', icon: 'none' })
  }
  submitting.value = true
  const operation = accept ? await processorTodoApi.acceptOrder(orderForm.orderId) : await processorTodoApi.rejectOrder(orderForm.orderId, orderForm.reasonCode)
  const selectedReason = rejectReasonOptions.value.find((item) => item.value === orderForm.reasonCode)
  if (operation.code === 200) await processorTodoApi.complete(activeTodo.value.id, { accepted: accept, reasonCode: accept ? '' : orderForm.reasonCode, reason: accept ? '' : selectedReason?.text || '' })
  submitting.value = false
  if (operation.code !== 200) return showError(operation, accept ? '接单失败' : '拒单失败'); orderPopup.value?.close(); uni.showToast({ title: accept ? '已确认接单' : '已拒绝接单', icon: 'success' }); loadAll()
}
async function initialize() { if (initialized.value) return; initialized.value = await authGuard(['entrust:todo:list', 'entrust:processor:view'], ['processor']); if (initialized.value) loadAll() }
onLoad(initialize)
onShow(() => { if (!initialized.value) initialize(); else loadAll() })
</script>

<style lang="scss" scoped>
.page{min-height:100vh;background:#f4f7fb;color:#172033}.page-paging{height:100vh}button{margin:0;padding:0;line-height:1;background:transparent}button::after{border:0}.top-panel{padding:20rpx 24rpx 14rpx}.stats-scroll{width:100%}.stats-row{display:flex;gap:12rpx}.stat-item{width:152rpx;height:112rpx;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8rpx;border:1rpx solid #dbe3ef;border-radius:8rpx;background:#fff}.stat-item text:first-child{font-size:32rpx;font-weight:800}.stat-item text:last-child{color:#64748b;font-size:22rpx}.stat-item.active{border-color:#60a5fa;background:#eff6ff;color:#1d4ed8}.filter-row{display:flex;align-items:center;justify-content:space-between;gap:10rpx;margin-top:16rpx}.refresh-btn{width:68rpx;height:68rpx;display:flex;align-items:center;justify-content:center;border:1rpx solid #dbe3ef;border-radius:8rpx;background:#fff}.todo-list{padding:6rpx 24rpx;display:flex;flex-direction:column;gap:18rpx}.todo-card{padding:23rpx;border:1rpx solid #e2e8f0;border-radius:8rpx;background:#fff;box-shadow:0 8rpx 24rpx rgba(25,44,78,.06)}.todo-card.urgent{border-left:6rpx solid #dc2626}.card-head,.type-wrap,.meta-row,.action-row,.popup-head,.popup-actions{display:flex;align-items:center}.card-head,.meta-row,.popup-head{justify-content:space-between}.type-wrap{gap:9rpx}.type-tag,.urgent-tag,.status-tag{padding:8rpx 13rpx;border-radius:6rpx;font-size:21rpx}.type-tag.blue{color:#1d4ed8;background:#dbeafe}.type-tag.green{color:#047857;background:#d1fae5}.type-tag.orange{color:#b45309;background:#ffedd5}.type-tag.violet{color:#6d28d9;background:#ede9fe}.type-tag.cyan{color:#0e7490;background:#cffafe}.type-tag.muted{color:#475569;background:#e2e8f0}.urgent-tag{color:#fff;background:#dc2626}.status-tag.pending{color:#a16207;background:#fef3c7}.status-tag.processing{color:#1d4ed8;background:#dbeafe}.status-tag.completed{color:#047857;background:#d1fae5}.todo-title{display:block;margin-top:18rpx;font-size:29rpx;font-weight:700}.todo-desc{display:block;margin-top:10rpx;color:#475569;font-size:24rpx;line-height:1.55}.meta-row{margin-top:18rpx;padding-top:15rpx;border-top:1rpx solid #eef2f7;color:#94a3b8;font-size:21rpx}.meta-row text:last-child{color:#dc2626}.action-row{justify-content:flex-end;margin-top:17rpx}.primary-btn,.success-btn,.warning-btn,.danger-btn,.ghost-btn{height:68rpx;padding:0 24rpx;display:flex;align-items:center;justify-content:center;border-radius:8rpx;font-size:25rpx}.primary-btn{color:#fff;background:#2563eb}.success-btn{color:#fff;background:#059669}.warning-btn{color:#fff;background:#d97706}.danger-btn{color:#fff;background:#dc2626}.ghost-btn{color:#334155;border:1rpx solid #cbd5e1;background:#fff}.completed-time{display:block;margin-top:15rpx;color:#94a3b8;font-size:21rpx;text-align:right}.empty-card{margin:70rpx 24rpx;padding:70rpx;display:flex;flex-direction:column;align-items:center;gap:14rpx;border-radius:8rpx;background:#fff}.empty-title{font-size:29rpx;font-weight:700}.empty-desc{color:#64748b;font-size:24rpx}.popup-panel{padding:28rpx 28rpx calc(28rpx + env(safe-area-inset-bottom))}.popup-head{padding-bottom:22rpx;border-bottom:1rpx solid #e2e8f0}.popup-head>view{display:flex;flex-direction:column;gap:6rpx}.popup-title{font-size:31rpx;font-weight:700}.popup-subtitle{color:#64748b;font-size:23rpx}.icon-btn{width:64rpx;height:64rpx}.reminder-box{margin-top:22rpx;padding:18rpx;border-radius:8rpx;background:#fff7ed;color:#9a3412;font-size:24rpx;line-height:1.5}.field-block{margin-top:24rpx}.label{display:block;margin-bottom:12rpx;font-size:25rpx;font-weight:600}.label.required::after{content:' *';color:#dc2626}.picker-field,.text-input{box-sizing:border-box;width:100%;border:1rpx solid #dbe3ef;border-radius:8rpx;background:#f8fafc}.picker-field{height:76rpx;padding:0 18rpx;display:flex;align-items:center;justify-content:space-between;font-size:25rpx}.text-input{height:170rpx;padding:17rpx;font-size:25rpx;line-height:1.5}.popup-actions{gap:14rpx;margin-top:28rpx}.popup-actions button{flex:1}.popup-actions.three button{padding:0 12rpx}.bottom-space{height:calc(36rpx + env(safe-area-inset-bottom))}
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
