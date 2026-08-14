<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="orderRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryOrders"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">物料商订单</text>
              <text class="page-subtitle">同步采购管理物料商订单，查看接单状态、发货数量和明细进度</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || orderRows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.orderNo"
              class="search-bar"
              radius="18"
              placeholder="搜索订单号"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ filterButtonText }}</text>
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">订单列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !orderRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无物料商订单</text>
        <text class="empty-desc">请调整订单号或接单状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="order-list">
        <view v-for="(item, index) in orderRows" :key="orderKey(item, index)" class="order-card">
          <view class="order-head" @click="openDetail(item)">
            <view class="order-main">
              <text class="order-title">{{ displayText(item.orderNo) }}</text>
              <text class="order-subtitle">{{ displayText(item.moldNo, '未关联模具') }}</text>
            </view>
            <view :class="statusClass(item)">
              <text>{{ statusText(item) }}</text>
            </view>
          </view>

          <view class="metric-grid" @click="openDetail(item)">
            <view class="metric-item">
              <text class="metric-value">{{ formatDate(item.expectedDate) }}</text>
              <text class="metric-label">预计到货</text>
            </view>
            <view class="metric-item primary">
              <text class="metric-value">{{ money(item.totalAmount) }}</text>
              <text class="metric-label">金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.pendingDeliveryQuantity) }}</text>
              <text class="metric-label">待发</text>
            </view>
          </view>

          <view class="info-grid" @click="openDetail(item)">
            <view class="info-item">
              <text class="info-label">供应商</text>
              <text class="info-value">{{ displayText(item.partnerName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">已发</text>
              <text class="info-value">{{ numberText(orderDeliveryQuantity(item)) }}</text>
            </view>
          </view>

          <view v-if="item.hasPendingCancelConfirm" class="warning-box">
            <text>{{ displayText(item.pendingProcessRequestReason, '采购发起撤单确认') }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.supplierConfirmRemark, '暂无备注') }}</text>
            <button class="ghost-btn mini-btn" @click="openDetail(item)">详情</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选物料商订单</text>
            <text class="popup-subtitle">按订单号和接单状态查询</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">接单状态</text>
          <uni-data-checkbox
            v-model="queryForm.supplierConfirmStatus"
            mode="button"
            :localdata="statusOptions"
            selected-color="#2f7df6"
          />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ detailTitle }}</text>
            <text class="popup-subtitle">{{ detailSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view v-if="detailLoading" class="detail-loading">加载订单详情中...</view>
          <template v-else>
            <view class="detail-section">
              <view class="detail-grid">
                <view class="detail-item">
                  <text>订单号</text>
                  <text>{{ displayText(detail.orderNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>供应商</text>
                  <text>{{ displayText(detail.partnerName) }}</text>
                </view>
                <view class="detail-item">
                  <text>模具号</text>
                  <text>{{ displayText(detail.moldNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>预计到货</text>
                  <text>{{ formatDate(detail.expectedDate) }}</text>
                </view>
                <view class="detail-item">
                  <text>金额</text>
                  <text>{{ money(detail.totalAmount) }}</text>
                </view>
                <view class="detail-item">
                  <text>接单状态</text>
                  <text>{{ statusText(detail) }}</text>
                </view>
                <view class="detail-item">
                  <text>已发</text>
                  <text>{{ numberText(orderDeliveryQuantity(detail)) }}</text>
                </view>
                <view class="detail-item">
                  <text>待发</text>
                  <text>{{ numberText(detail.pendingDeliveryQuantity) }}</text>
                </view>
              </view>
              <view v-if="hasText(detail.supplierConfirmRemark)" class="remark-box">
                <text>{{ trimText(detail.supplierConfirmRemark) }}</text>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">订单明细</text>
                <text class="section-count">{{ detail.details.length }} 条</text>
              </view>
              <view v-if="!detail.details.length" class="mini-empty">暂无订单明细</view>
              <view v-for="item in detail.details" :key="detailKey(item)" class="material-card">
                <view class="material-head">
                  <view class="material-main">
                    <text class="material-title">{{ displayText(item.materialName) }}</text>
                    <text class="material-subtitle">{{ displayText(item.partNo || item.materialNo) }} · {{ displayText(item.specification) }}</text>
                  </view>
                  <view :class="delayClass(item)">
                    <text>{{ item.delayFlag ? '延期' : `${numberText(item.supplierProgressPercent)}%` }}</text>
                  </view>
                </view>
                <view class="material-meta">
                  <text>数量 {{ numberText(item.quantity) }}</text>
                  <text>已入库 {{ numberText(item.receivedQuantity) }}</text>
                  <text>已发 {{ numberText(item.supplierDeliveryQuantity) }}</text>
                  <text>已退回 {{ numberText(item.supplierReturnQuantity) }}</text>
                  <text>待供 {{ numberText(item.supplyRemainingQuantity) }}</text>
                </view>
                <view class="progress-line">
                  <view class="progress-track">
                    <view class="progress-bar" :style="{ width: `${progressPercent(item)}%` }"></view>
                  </view>
                  <text>{{ formatDate(item.supplierEstFinishTime) }} / {{ formatDate(item.latestExpectedDate) }}</text>
                </view>
              </view>
            </view>
          </template>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { purchaseSupplierOrderApi } from '../api/purchase/supplierOrder'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['supplier:purchaseOrder:list']
const ACCESS_ROLES = ['supplier']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const orderRows = ref([])
const total = ref(0)

const queryForm = reactive({
  orderNo: '',
  supplierConfirmStatus: '',
})

const detail = reactive({
  id: null,
  orderNo: '',
  details: [],
})

const statusOptions = [
  { text: '全部', value: '' },
  { text: '待接单', value: 0 },
  { text: '已接单', value: 1 },
  { text: '已拒绝', value: 2 },
]

const activeStatusLabel = computed(() => statusOptions.find((item) => String(item.value) === String(queryForm.supplierConfirmStatus))?.text || '全部')
const filterButtonText = computed(() => queryForm.supplierConfirmStatus !== '' ? activeStatusLabel.value : '筛选')
const listTipText = computed(() => `共 ${total.value || orderRows.value.length} 条，接单状态：${activeStatusLabel.value}`)
const detailTitle = computed(() => displayText(detail.orderNo, '物料商订单详情'))
const detailSubtitle = computed(() => `${displayText(detail.partnerName, '供应商')} · ${statusText(detail)}`)

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}

function numberValue(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  return numberValue(value).toFixed(3).replace(/\.?0+$/, '') || '0'
}

function money(value) {
  return numberValue(value).toFixed(2).replace(/\.?0+$/, '') || '0'
}

function formatDate(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 10) : '-'
}

function normalizeOrder(row = {}) {
  return {
    ...row,
    id: row.id ?? row.orderId ?? row.order_id,
    orderNo: row.orderNo ?? row.order_no,
    projectNo: row.projectNo ?? row.project_no,
    moldNo: row.moldNo ?? row.mold_no,
    partnerName: row.partnerName ?? row.partner_name ?? row.supplierName ?? row.supplier_name,
    expectedDate: row.expectedDate ?? row.expected_date,
    totalAmount: row.totalAmount ?? row.total_amount ?? 0,
    deliveryQuantity: row.deliveryQuantity ?? row.delivery_quantity ?? 0,
    factoryDeliveryQuantity: row.factoryDeliveryQuantity ?? row.factory_delivery_quantity ?? 0,
    outsourceDeliveryQuantity: row.outsourceDeliveryQuantity ?? row.outsource_delivery_quantity ?? 0,
    pendingDeliveryQuantity: row.pendingDeliveryQuantity ?? row.pending_delivery_quantity ?? 0,
    supplierConfirmStatus: row.supplierConfirmStatus ?? row.supplier_confirm_status ?? 0,
    supplierConfirmStatusLabel: row.supplierConfirmStatusLabel ?? row.supplier_confirm_status_label,
    currentStageCode: row.currentStageCode ?? row.current_stage_code,
    currentStageLabel: row.currentStageLabel ?? row.current_stage_label,
    receiveMode: row.receiveMode ?? row.receive_mode,
    receiveModeLabel: row.receiveModeLabel ?? row.receive_mode_label,
    receivePartyName: row.receivePartyName ?? row.receive_party_name,
    supplierConfirmRemark: row.supplierConfirmRemark ?? row.supplier_confirm_remark,
    hasPendingCancelConfirm: row.hasPendingCancelConfirm ?? row.has_pending_cancel_confirm,
    pendingProcessRequestReason: row.pendingProcessRequestReason ?? row.pending_process_request_reason,
  }
}

function normalizeDetail(row = {}) {
  return {
    ...row,
    id: row.id ?? row.orderDetailId ?? row.order_detail_id,
    moldNo: row.moldNo ?? row.mold_no,
    partNo: row.partNo ?? row.part_no ?? row.materialNo ?? row.material_no,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    specification: row.specification,
    quantity: row.quantity,
    receivedQuantity: row.receivedQuantity ?? row.received_quantity ?? row.inboundQuantity ?? row.inbound_quantity,
    supplierDeliveryQuantity: row.supplierDeliveryQuantity ?? row.supplier_delivery_quantity ?? 0,
    factoryDeliveryQuantity: row.factoryDeliveryQuantity ?? row.factory_delivery_quantity ?? 0,
    outsourceDeliveryQuantity: row.outsourceDeliveryQuantity ?? row.outsource_delivery_quantity ?? 0,
    supplierReturnQuantity: row.supplierReturnQuantity ?? row.supplier_return_quantity ?? 0,
    supplyRemainingQuantity: row.supplyRemainingQuantity ?? row.supply_remaining_quantity ?? 0,
    supplierProgressPercent: row.supplierProgressPercent ?? row.supplier_progress_percent ?? 0,
    supplierEstFinishTime: row.supplierEstFinishTime ?? row.supplier_est_finish_time,
    latestExpectedDate: row.latestExpectedDate ?? row.latest_expected_date,
    delayFlag: row.delayFlag ?? row.delay_flag,
  }
}

function resetDetail(payload = {}) {
  const order = normalizeOrder(payload)
  Object.keys(detail).forEach((key) => delete detail[key])
  Object.assign(detail, order, {
    details: (payload.detailList || payload.detail_list || payload.details || []).map(normalizeDetail),
  })
}

function orderDeliveryQuantity(row = {}) {
  const direct = row.deliveryQuantity ?? row.delivery_quantity
  if (direct !== undefined && direct !== null) return direct
  return numberValue(row.factoryDeliveryQuantity ?? row.factory_delivery_quantity) + numberValue(row.outsourceDeliveryQuantity ?? row.outsource_delivery_quantity)
}

function statusText(row = {}) {
  const status = Number(row.supplierConfirmStatus ?? row.supplier_confirm_status ?? 0)
  if (status === 1) return '已接单'
  if (status === 2) return '已拒绝'
  return '待接单'
}

function statusClass(row = {}) {
  const status = Number(row.supplierConfirmStatus ?? row.supplier_confirm_status ?? 0)
  if (status === 1) return 'status-pill status-success'
  if (status === 2) return 'status-pill status-danger'
  return 'status-pill status-warning'
}

function delayClass(item = {}) {
  return item.delayFlag ? 'item-status status-danger' : 'item-status status-primary'
}

function progressPercent(item = {}) {
  return Math.max(0, Math.min(100, numberValue(item.supplierProgressPercent)))
}

function orderKey(item, index) {
  return item.id || item.orderNo || String(index)
}

function detailKey(item) {
  return item.id || `${item.partNo || item.materialNo || 'detail'}-${item.specification || ''}`
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  if (trimText(queryForm.orderNo)) query.orderNo = trimText(queryForm.orderNo)
  if (queryForm.supplierConfirmStatus !== '') query.supplierConfirmStatus = queryForm.supplierConfirmStatus
  return query
}

async function queryOrders(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await purchaseSupplierOrderApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载物料商订单失败')
      toast.showErrorToast(response.message || '加载物料商订单失败')
      return
    }
    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeOrder)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载物料商订单失败')
    toast.showErrorToast(error?.message || '加载物料商订单失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  orderRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  orderRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryOrders()
}

function handleSearch() {
  closeFilter()
  refreshList()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterVisible.value = false
  filterPopup.value?.close?.()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function resetFilter() {
  queryForm.orderNo = ''
  queryForm.supplierConfirmStatus = ''
  closeFilter()
  refreshList()
}

async function openDetail(row = {}) {
  if (!row.id) {
    toast.showToast('当前订单缺少主键，暂时无法查看')
    return
  }
  resetDetail(row)
  detailLoading.value = true
  detailPopup.value?.open?.('bottom')
  try {
    const response = await purchaseSupplierOrderApi.detail(row.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载订单详情失败')
      closeDetail()
      return
    }
    resetDetail(response.data || row)
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) resetDetail({})
}

async function initPage() {
  const ok = await authGuard(ACCESS_PERMISSIONS, ACCESS_ROLES)
  if (!ok) return
  initialized.value = true
  await nextTick()
  refreshList()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.order-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.order-main,.popup-title-wrap,.material-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.order-head,.card-foot,.filter-actions,.popup-head,.form-actions,.section-row,.material-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.order-subtitle,.empty-desc,.popup-subtitle,.material-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.order-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.order-card { padding:22rpx; }
.order-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.order-title,.popup-title,.empty-title,.material-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr .8fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.warning-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fffbeb; color:#92400e; font-size:23rpx; line-height:1.45; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll { max-height:70vh; }
.detail-loading,.mini-empty { min-height:160rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fffbeb; color:#92400e; font-size:23rpx; line-height:1.45; }
.section-row,.material-head { align-items:center; justify-content:space-between; gap:16rpx; }
.section-label { font-size:27rpx; font-weight:900; color:#0f172a; }
.section-count { color:#94a3b8; font-size:22rpx; }
.material-card { margin-top:14rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.item-status { flex-shrink:0; padding:7rpx 12rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; }
.item-status text { font-size:21rpx; font-weight:900; }
.item-status.status-danger { background:#fef2f2; color:#dc2626; }
.material-meta { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:12rpx; }
.material-meta text { padding:7rpx 12rpx; border-radius:999rpx; background:#fff; color:#64748b; font-size:21rpx; }
.progress-line { margin-top:14rpx; display:flex; flex-direction:column; gap:8rpx; }
.progress-track { height:12rpx; border-radius:999rpx; background:#e2e8f0; overflow:hidden; }
.progress-bar { height:100%; border-radius:999rpx; background:#2563eb; }
.progress-line text { color:#64748b; font-size:21rpx; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.filter-actions,.form-actions,.material-meta { gap:0; }
.query-toolbar > * + *,.filter-actions > * + *,.form-actions > * + *,.material-meta > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
