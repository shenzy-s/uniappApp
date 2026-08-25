<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="displayRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      @query="queryList"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-head">
              <view class="summary-main">
                <text class="page-title">我的工单</text>
                <text class="page-subtitle">待接单 {{ pendingCount }} 张 / 进行中 {{ activeCount }} 张 / 共 {{ rows.length }} 张</text>
              </view>
            </view>

            <view class="status-tabs">
              <view
                v-for="item in stageOptions"
                :key="item.value"
                :class="stageTabClass(item.value)"
                @click="selectStage(item.value)"
              >
                <text>{{ item.label }}</text>
                <text class="status-count">{{ stageCount(item.value) }}</text>
              </view>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && displayRows.length === 0" class="empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">{{ emptyTitle }}</text>
        <text class="empty-desc">可切换阶段查看，或下拉刷新</text>
      </view>

      <view v-else class="card-list">
        <view v-for="item in displayRows" :key="item.id" class="order-card">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ displayText(item.order_no) }}</text>
              <text class="card-subtitle">{{ displayText(item.project_name) }} / {{ displayText(item.project_no) }}</text>
            </view>
            <uni-tag :text="displayOrderStatus(item)" :type="stageTagType(item)" size="small" :circle="true" />
          </view>

          <view class="order-highlight">
            <view class="highlight-item">
              <text class="highlight-label">金额</text>
              <text class="highlight-value price">{{ formatMoney(item.unit_price) }}</text>
            </view>
            <view class="highlight-item">
              <text class="highlight-label">交期</text>
              <text class="highlight-value">{{ formatDateText(item.delivery_date) }}</text>
            </view>
          </view>

          <view class="order-highlight detail-pairs">
            <view class="detail-item">
              <text class="detail-label">模具号</text>
              <text class="detail-value">{{ displayText(firstPartFromOrder(item).moldCode) }}</text>
            </view>
            <view class="detail-item">
              <text class="detail-label">委外类型</text>
              <text class="detail-value">{{ outsourceTypeText(item.outsource_type) }}</text>
            </view>
            <view class="detail-item">
              <text class="detail-label">制单日期</text>
              <text class="detail-value">{{ formatDateText(item.created_at, true) }}</text>
            </view>
            <view class="detail-item">
              <text class="detail-label">明细数量</text>
              <text class="detail-value">{{ (item.scope_json || []).length }} 项</text>
            </view>
          </view>

          <view class="quick-actions">
            <button v-if="isPendingAccept(item)" class="success-btn action-btn" :disabled="submitting" @click="handleAccept(item)">确认接单</button>
            <button v-if="isPendingAccept(item)" class="danger-btn action-btn" :disabled="submitting" @click="openReject(item)">拒绝</button>
            <button v-if="canReceiveMaterial(item)" class="ghost-btn action-btn" @click="goMaterialReceipt(item)">原料收货</button>
            <button v-if="canShipProduct(item)" class="ghost-btn action-btn" @click="goProductShip(item)">成品发货</button>
            <button class="ghost-btn icon-btn" @click="goDrawing(item)">
              <uni-icons type="folder-add" size="17" color="#334155" />
              <text>图纸</text>
            </button>
          </view>
        </view>
      </view>
    </z-paging>

    <uni-popup ref="rejectPopup" type="bottom" background-color="#ffffff">
      <view class="sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">拒绝接单</text>
            <text class="sheet-subtitle">{{ displayText(currentOrder.order_no) }}</text>
          </view>
          <button class="sheet-close" @click="closeReject">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="field-label">拒绝原因</text>
          <uni-data-checkbox v-model="rejectReasonCode" mode="button" :localdata="rejectReasonOptions" selected-color="#dc2626" />
        </view>
        <view class="sheet-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeReject">取消</button>
          <button class="danger-btn action-btn" :disabled="submitting" @click="confirmReject">确认拒绝</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { authGuard } from '../router/guard'
import { processorApi } from '../api/processor/processor'
import { useToast } from '../hooks/useToast'
import { displayText, firstPartFromScope, formatDateText, formatMoney, trimText } from '../shared'

const toast = useToast()
const paging = ref(null)
const rejectPopup = ref(null)
const rows = ref([])
const displayRows = ref([])
const stage = ref('')
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const submitting = ref(false)
const currentOrder = ref({})
const rejectReasonCode = ref('')
const rejectReasonOptions = ref([])
const routeKeyword = ref('')
const routeTarget = ref({ orderId: '', orderNo: '', autoOpen: false, attempted: false })

const stageOptions = [
  { label: '全部', value: '' },
  { label: '待接', value: 'pending_accept' },
  { label: '收货', value: 'material_receiving' },
  { label: '生产', value: 'producing' },
  { label: '在途', value: 'shipping' },
  { label: '交付', value: 'delivered' },
]

const filteredList = computed(() => {
  const word = routeKeyword.value.toLowerCase()
  return rows.value.filter((item) => {
    if (stage.value === 'pending_accept' && !isPendingAccept(item)) return false
    if (stage.value && stage.value !== 'pending_accept' && item.stage !== stage.value) return false
    if (!word) return true
    return [item.id, item.order_no, item.orderNo, item.project_no, item.projectNo, item.mold_no, item.moldNo].join(' ').toLowerCase().includes(word)
  })
})
const activeStageLabel = computed(() => stageOptions.find((item) => item.value === stage.value)?.label || '全部')
const pendingCount = computed(() => rows.value.filter(isPendingAccept).length)
const activeCount = computed(() =>
  rows.value.filter((item) => item.status === 'open' && !['pending_accept', 'delivered'].includes(item.stage)).length
)
const emptyTitle = computed(() => (stage.value ? `暂无${activeStageLabel.value}工单` : '暂无工单'))

function stageCount(value) {
  if (!value) return rows.value.length
  if (value === 'pending_accept') return rows.value.filter(isPendingAccept).length
  return rows.value.filter((item) => item.stage === value).length
}

function stageTabClass(value) {
  const active = stage.value === value ? ' active' : ''
  return `stage-tab ${value || 'all'}${active}`
}

function isPendingAccept(order = {}) {
  return order.status === 'open' && order.stage === 'pending_accept'
}

function displayOrderStatus(order = {}) {
  if (order.status === 'rejected') return '已拒绝'
  if (order.status === 'cancelled') return '已取消'
  if (order.status === 'closed' || order.stage === 'delivered') return '已交付'
  if (order.stage === 'material_receiving' && String(order.outsource_type ?? order.outsourceType ?? '').trim().toLowerCase() === 'operation') {
    return '我方备料完成，请安排取货'
  }
  return {
    pending_accept: '待接单',
    accepted: '已接单',
    material_receiving: '原料收货',
    producing: '生产中',
    shipping: '成品在途',
    delivered: '已交付',
  }[order.stage] || displayText(order.stage || order.status)
}

function stageTagType(order = {}) {
  if (order.status === 'rejected' || order.status === 'cancelled') return 'error'
  if (order.stage === 'delivered' || order.status === 'closed') return 'success'
  if (order.stage === 'pending_accept') return 'warning'
  return 'primary'
}

function outsourceTypeText(type) {
  return type === 'operation' ? '工序委外' : '零件委外'
}
function canReceiveMaterial(order = {}) {
  const outsourceType = String(order.outsource_type ?? order.outsourceType ?? '').trim().toLowerCase()
  return order.stage === 'material_receiving' && outsourceType !== 'operation'
}

function firstPartFromOrder(order = {}) {
  const part = firstPartFromScope(order.scope_json || [])
  return {
    moldCode: part.moldCode,
    partCode: part.partCode,
  }
}

function canShipProduct(order = {}) {
  return order.status === 'open' && ['material_receiving', 'producing', 'shipping'].includes(order.stage)
}

function completePaging(success = true) {
  if (!paging.value) return
  if (success && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(filteredList.value, true)
    return
  }
  if (success && typeof paging.value.complete === 'function') paging.value.complete(filteredList.value)
  if (!success && typeof paging.value.completeByError === 'function') paging.value.completeByError('加载失败')
}

function refreshList() {
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload()
    return
  }
  queryList()
}

function selectStage(value) {
  if (stage.value === value) return
  stage.value = value
  displayRows.value = filteredList.value
  completePaging(true)
}

async function queryList() {
  if (!initialized.value) {
    completePaging(true)
    return
  }
  loading.value = true
  try {
    const res = await processorApi.listOrders()
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载工单失败')
      completePaging(false)
      return
    }
    rows.value = res.data || []
    displayRows.value = filteredList.value
    loaded.value = true
    completePaging(true)
    applyRouteTarget(rows.value)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载工单失败')
    completePaging(false)
  } finally {
    loading.value = false
  }
}

function applyRouteTarget(list = []) {
  const target = routeTarget.value
  if (!target.autoOpen || target.attempted) return
  target.attempted = true
  const order = list.find((item) =>
    (target.orderId && String(item.id) === String(target.orderId)) ||
    (target.orderNo && String(item.order_no || item.orderNo) === String(target.orderNo))
  )
  if (!order) { toast.showToast('未找到指定加工订单，请检查订单状态'); return }
  stage.value = order.stage || stage.value
  displayRows.value = filteredList.value
  uni.showModal({
    title: displayText(order.order_no || order.orderNo, '加工订单'),
    content: `当前状态：${displayOrderStatus(order)}\n项目：${displayText(order.project_no || order.projectNo)}`,
    showCancel: false,
    confirmText: '知道了'
  })
}

async function handleAccept(order) {
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '确认接单',
      content: `确认接单「${displayText(order.order_no)}」？`,
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false),
    })
  })
  if (!confirmed) return
  submitting.value = true
  try {
    const res = await processorApi.acceptOrder(order.id)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '接单失败')
      return
    }
    toast.showSuccessToast('已确认接单')
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function loadRejectReasonOptions() {
  rejectReasonOptions.value = []
  const res = await processorApi.listOrderRejectReasons()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载拒单原因失败')
    return false
  }
  rejectReasonOptions.value = (Array.isArray(res.data) ? res.data : [])
    .map((item) => ({ value: trimText(item?.code), text: trimText(item?.label) }))
    .filter((item) => item.value && item.text)
  if (!rejectReasonOptions.value.length) {
    toast.showErrorToast('暂无可用拒单原因，请联系管理员配置')
    return false
  }
  return true
}

async function openReject(order) {
  if (!await loadRejectReasonOptions()) return
  currentOrder.value = order
  rejectReasonCode.value = ''
  rejectPopup.value?.open()
}

function closeReject() {
  rejectPopup.value?.close()
}

async function confirmReject() {
  if (!currentOrder.value?.id) return
  if (!rejectReasonCode.value) {
    toast.showErrorToast('请选择拒单原因')
    return
  }
  submitting.value = true
  try {
    const res = await processorApi.rejectOrder(currentOrder.value.id, rejectReasonCode.value)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '拒绝失败')
      return
    }
    toast.showSuccessToast('已拒绝接单')
    closeReject()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function goMaterialReceipt() {
  uni.navigateTo({ url: '/pages/processor/material-receipt/index' })
}

function goProductShip() {
  uni.navigateTo({ url: '/pages/processor/product-ship/index' })
}

function goDrawing(order) {
  const part = firstPartFromOrder(order)
  uni.navigateTo({ url: `/pages/processor/drawing/index?moldCode=${encodeURIComponent(part.moldCode)}&partCode=${encodeURIComponent(part.partCode)}` })
}

async function initPage(options = {}) {
  const passed = await authGuard(['entrust:processor:order'], ['processor'])
  if (!passed) return
  if (options.stage) stage.value = String(options.stage)
  routeKeyword.value = trimText(options.keyword)
  routeTarget.value = { orderId: trimText(options.orderId || options.order_id), orderNo: trimText(options.orderNo || options.order_no), autoOpen: String(options.autoOpen || options.auto_open) === '1', attempted: false }
  initialized.value = true
  nextTick(refreshList)
}

onLoad(initPage)
onShow(() => {
  if (initialized.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card, .order-card, .empty-card { background:#fff; border:2rpx solid #e6ebf2; border-radius:16rpx; box-shadow:0 10rpx 26rpx rgba(15,23,42,.06); }
.summary-card { padding:24rpx; }
.summary-head, .card-head, .quick-actions, .sheet-head, .sheet-actions { display:flex; align-items:center; }
.summary-head, .card-head, .sheet-head { justify-content:space-between; gap:16rpx; }
.summary-main, .card-main, .sheet-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.25; font-weight:800; color:#162033; }
.page-subtitle, .card-subtitle, .empty-desc, .sheet-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.sheet-close { flex-shrink:0; width:60rpx; height:60rpx; min-height:0; padding:0; margin:0; border:none; border-radius:999rpx; background:#eef4ff; display:flex; align-items:center; justify-content:center; }
.status-tabs { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:8rpx; margin-top:18rpx; }
.stage-tab { min-width:0; height:84rpx; padding:9rpx 2rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; text-align:center; box-sizing:border-box; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.stage-tab text:first-child { display:block; max-width:100%; font-size:22rpx; line-height:1.15; color:#334155; font-weight:700; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-count { display:block; margin-top:6rpx; font-size:20rpx; line-height:1; color:#94a3b8; }
.stage-tab.active { background:#eef4ff; border-color:#2f7df6; box-shadow:0 8rpx 18rpx rgba(47,125,246,.14); }
.stage-tab.active text:first-child, .stage-tab.active .status-count { color:#2f7df6; }
.stage-tab.pending_accept.active { background:#fff7ed; border-color:#f59e0b; box-shadow:0 8rpx 18rpx rgba(245,158,11,.14); }
.stage-tab.pending_accept.active text:first-child, .stage-tab.pending_accept.active .status-count { color:#d97706; }
.stage-tab.delivered.active { background:#eaf7ef; border-color:#18a058; box-shadow:0 8rpx 18rpx rgba(24,160,88,.14); }
.stage-tab.delivered.active text:first-child, .stage-tab.delivered.active .status-count { color:#18a058; }
.card-list { padding:10rpx 24rpx 44rpx; }
.order-card { padding:22rpx; margin-top:16rpx; }
.card-title, .sheet-title { display:block; font-size:28rpx; line-height:1.35; font-weight:800; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-highlight { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:18rpx; }
.highlight-item, .detail-item { min-width:0; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.highlight-label, .detail-label { display:block; font-size:22rpx; color:#94a3b8; line-height:1.2; }
.highlight-value, .detail-value { display:block; margin-top:7rpx; font-size:25rpx; line-height:1.35; font-weight:800; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.highlight-value.price { color:#dc2626; }
.detail-pairs { margin-top:14rpx; }
.detail-pairs .detail-item:nth-child(n + 3) { margin-top:12rpx; }
.detail-value { font-size:23rpx; font-weight:700; }
.quick-actions { flex-wrap:wrap; gap:10rpx; margin-top:18rpx; }
.success-btn, .danger-btn, .ghost-btn, .icon-btn { height:64rpx; min-height:0; margin:0; border:none; border-radius:12rpx; font-size:24rpx; font-weight:700; display:flex; align-items:center; justify-content:center; }
.success-btn { background:#18a058; color:#fff; }
.danger-btn { background:#dc2626; color:#fff; }
.ghost-btn, .icon-btn { background:#fff; color:#334155; border:2rpx solid #dbe3ee; }
.action-btn { flex:1; min-width:160rpx; }
.icon-btn { flex:1; min-width:150rpx; }
.icon-btn text { margin-left:6rpx; }
.empty-card { min-height:300rpx; margin:16rpx 24rpx 0; padding:22rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:14rpx; font-size:28rpx; font-weight:800; color:#334155; }
.sheet { padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); max-height:82vh; border-radius:28rpx 28rpx 0 0; background:#fff; }
.sheet-close { background:#f8fafc; }
.field-block { margin-top:22rpx; }
.field-label { display:block; margin-bottom:10rpx; font-size:24rpx; color:#334155; font-weight:700; }
.textarea { width:100%; box-sizing:border-box; min-height:150rpx; padding:18rpx; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#162033; font-size:26rpx; }
.placeholder { color:#94a3b8; }
.sheet-actions { gap:12rpx; margin-top:22rpx; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.summary-head, .card-head, .quick-actions, .sheet-head, .sheet-actions { gap:0; }
.summary-head > * + *, .card-head > * + *, .quick-actions > * + *, .sheet-head > * + *, .sheet-actions > * + * { margin-left:12rpx; }
.status-tabs, .order-highlight { gap:0; }
.status-tabs > *:not(:nth-child(6n + 1)) { margin-left:8rpx; }
.order-highlight > *:not(:nth-child(2n + 1)) { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
