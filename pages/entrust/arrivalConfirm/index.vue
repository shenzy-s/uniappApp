<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">到货确认</text>
              <text class="page-subtitle">同步电脑端委外到货确认，查看发货、到货、异常和待入库状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索发货单/工单"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterOpen ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterOpen ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view v-for="item in statusTabs" :key="item.value" :class="arrivalStatus === item.value ? 'status-tab active' : 'status-tab'" @click="selectStatus(item.value)">
                <text>{{ item.label }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">到货通知列表</text>
              <text class="section-tip">共 {{ total }} 条，状态：{{ activeStatusLabel }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无到货确认</text>
        <text class="empty-desc">请调整搜索或筛选条件后重试</text>
      </view>

      <view v-else class="arrival-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="arrival-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ displayText(item.shipmentNo) }}</text>
              <text class="card-subtitle">{{ displayText(item.orderNo) }} / {{ displayText(item.supplierName) }}</text>
            </view>
            <view :class="statusClass(item.arrivalStatus)">
              <text>{{ displayText(item.arrivalStatusLabel, arrivalStatusText(item.arrivalStatus)) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.deliveryQty) }}</text>
              <text class="metric-label">发货</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.arrivalConfirmedQty) }}</text>
              <text class="metric-label">已到货</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.pendingArrivalQty) }}</text>
              <text class="metric-label">待确认</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">委外类型</text>
              <text class="info-value">{{ displayText(item.outsourceTypeLabel) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">待入库</text>
              <text class="info-value">{{ numberText(item.pendingInboundQty) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">异常数量</text>
              <text class="info-value danger">{{ numberText(item.arrivalExceptionQty) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">发货时间</text>
              <text class="info-value">{{ dateText(item.deliveryTime, true) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">点击查看到货明细</text>
            <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
          </view>
        </view>
      </view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选到货确认</text>
            <text class="popup-subtitle">按加工方和到货状态查询</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">加工方</text>
          <picker :range="supplierPickerLabels" :value="supplierPickerIndex" @change="onSupplierChange">
            <view class="picker-field">
              <text>{{ supplierPickerLabels[supplierPickerIndex] || '全部加工方' }}</text>
              <uni-icons type="bottom" size="16" color="#64748b" />
            </view>
          </picker>
        </view>

        <view class="field-block">
          <text class="label">到货状态</text>
          <uni-data-checkbox v-model="arrivalStatus" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ displayText(detail.shipmentNo, '到货详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.supplierName) }} / {{ displayText(detail.orderNo) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view v-if="detailLoading" class="detail-loading">加载到货详情中...</view>
          <template v-else>
            <view class="detail-grid">
              <view class="detail-item"><text>发货总数</text><text>{{ numberText(detail.deliveryQty) }}</text></view>
              <view class="detail-item"><text>仓库已收</text><text>{{ numberText(detail.arrivalConfirmedQty) }}</text></view>
              <view class="detail-item"><text>到货异常</text><text>{{ numberText(detail.arrivalExceptionQty) }}</text></view>
              <view class="detail-item"><text>待入库</text><text>{{ numberText(detail.pendingInboundQty) }}</text></view>
              <view class="detail-item"><text>物流单号</text><text>{{ displayText(detail.logisticsNo) }}</text></view>
              <view class="detail-item"><text>到货状态</text><text>{{ displayText(detail.arrivalStatusLabel, arrivalStatusText(detail.arrivalStatus)) }}</text></view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">到货明细</text>
                <text class="section-count">{{ detail.details.length }} 条</text>
              </view>
              <view v-if="!detail.details.length" class="mini-empty">暂无到货明细</view>
              <view v-for="line in detail.details" :key="detailKey(line)" class="line-card">
                <view class="line-head">
                  <view class="line-main">
                    <text class="line-title">{{ displayText(line.partNo || line.part_no) }}</text>
                    <text class="line-subtitle">{{ displayText(line.partName || line.part_name) }} / {{ displayText(line.moldNo || line.mold_no) }}</text>
                  </view>
                  <view class="warehouse-tag"><text>{{ displayText(line.targetWarehouse || line.target_warehouse) }}</text></view>
                </view>
                <view class="line-meta">
                  <text>发货 {{ numberText(line.deliveryQty) }}</text>
                  <text>已收 {{ numberText(line.arrivalConfirmedQty) }}</text>
                  <text>待收 {{ numberText(line.pendingArrivalQty) }}</text>
                  <text>待入库 {{ numberText(line.pendingInboundQty) }}</text>
                </view>
              </view>
            </view>
          </template>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { entrustArrivalConfirmApi } from '../api/entrust/arrivalConfirm'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['entrust:arrivalConfirm:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const rows = ref([])
const supplierOptions = ref([])
const initialized = ref(false)
const firstShowHandled = ref(false)
const loaded = ref(false)
const filterOpen = ref(false)
const detailLoading = ref(false)
const total = ref(0)
const keyword = ref('')
const arrivalStatus = ref('')
const supplierId = ref('')
const pendingShipmentId = ref('')

const detail = reactive({
  id: '',
  shipmentNo: '',
  orderNo: '',
  supplierName: '',
  deliveryQty: 0,
  arrivalConfirmedQty: 0,
  arrivalExceptionQty: 0,
  pendingInboundQty: 0,
  logisticsNo: '',
  arrivalStatus: '',
  arrivalStatusLabel: '',
  details: [],
})

const statusTabs = [
  { label: '全部', value: '' },
  { label: '待确认', value: 'pending_arrival_confirm' },
  { label: '部分确认', value: 'partial_arrival_confirmed' },
  { label: '已确认', value: 'arrival_confirmed' },
]

const statusOptions = statusTabs.map((item) => ({ text: item.label, value: item.value }))
const activeStatusLabel = computed(() => statusTabs.find((item) => item.value === arrivalStatus.value)?.label || '全部')
const supplierPickerLabels = computed(() => ['全部加工方', ...supplierOptions.value.map((item) => displayText(item.name || item.supplierName || item.supplier_name))])
const supplierPickerIndex = computed(() => {
  if (!supplierId.value) return 0
  const index = supplierOptions.value.findIndex((item) => String(item.id) === String(supplierId.value))
  return index >= 0 ? index + 1 : 0
})

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function displayText(value, fallback = '-') {
  return trimText(value) || fallback
}

function numberValue(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  return String(numberValue(value))
}

function dateText(value, withTime = false) {
  const text = trimText(value).replace('T', ' ')
  if (!text) return '-'
  return withTime ? text.slice(0, 16) : text.slice(0, 10)
}

function arrivalStatusText(status) {
  return {
    pending_arrival_confirm: '待到货确认',
    partial_arrival_confirmed: '部分到货确认',
    arrival_confirmed: '已到货确认',
  }[status] || displayText(status)
}

function statusClass(status) {
  if (status === 'arrival_confirmed') return 'status-pill success'
  if (status === 'partial_arrival_confirmed') return 'status-pill warning'
  return 'status-pill primary'
}

function normalizeRow(source = {}) {
  return {
    id: source.id,
    shipmentNo: source.shipmentNo ?? source.shipment_no,
    orderNo: source.orderNo ?? source.order_no,
    supplierName: source.supplierName ?? source.supplier_name,
    outsourceTypeLabel: source.outsourceTypeLabel ?? source.outsource_type_label,
    deliveryQty: source.deliveryQty ?? source.delivery_qty ?? 0,
    arrivalConfirmedQty: source.arrivalConfirmedQty ?? source.arrival_confirmed_qty ?? 0,
    arrivalExceptionQty: source.arrivalExceptionQty ?? source.arrival_exception_qty ?? 0,
    pendingArrivalQty: source.pendingArrivalQty ?? source.pending_arrival_qty ?? 0,
    pendingInboundQty: source.pendingInboundQty ?? source.pending_inbound_qty ?? 0,
    deliveryTime: source.deliveryTime ?? source.delivery_time,
    arrivalStatus: source.arrivalStatus ?? source.arrival_status,
    arrivalStatusLabel: source.arrivalStatusLabel ?? source.arrival_status_label,
  }
}

function normalizeDetail(source = {}) {
  return {
    ...normalizeRow(source),
    logisticsNo: source.logisticsNo ?? source.logistics_no,
    inboundReceivedQty: source.inboundReceivedQty ?? source.inbound_received_qty ?? 0,
    returnQty: source.returnQty ?? source.return_qty ?? 0,
    details: (source.details || []).map((item) => ({
      ...item,
      id: item.id,
      moldNo: item.moldNo ?? item.mold_no,
      partNo: item.partNo ?? item.part_no,
      partName: item.partName ?? item.part_name,
      targetWarehouse: item.targetWarehouse ?? item.target_warehouse,
      deliveryQty: item.deliveryQty ?? item.delivery_qty ?? 0,
      arrivalConfirmedQty: item.arrivalConfirmedQty ?? item.arrival_confirmed_qty ?? 0,
      pendingArrivalQty: item.pendingArrivalQty ?? item.pending_arrival_qty ?? 0,
      pendingInboundQty: item.pendingInboundQty ?? item.pending_inbound_qty ?? 0,
    })),
  }
}

function rowKey(item, index) {
  return item.id || item.shipmentNo || String(index)
}

function detailKey(item) {
  return item.id || `${item.partNo || item.part_no || 'line'}-${item.moldNo || item.mold_no || ''}`
}

function buildQuery(pageNo, pageSize) {
  const text = trimText(keyword.value)
  const looksLikeOrderNo = /^EO[-_]/i.test(text)
  return {
    pageNum: pageNo,
    pageSize,
    shipmentNo: looksLikeOrderNo ? '' : text,
    orderNo: looksLikeOrderNo ? text : '',
    supplierId: supplierId.value,
    arrivalStatus: arrivalStatus.value,
  }
}

async function loadSuppliers() {
  const res = await entrustArrivalConfirmApi.suppliers()
  if (res.code === API_CODE_SUCCESS) supplierOptions.value = Array.isArray(res.data) ? res.data : []
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    paging.value?.complete([])
    return
  }
  try {
    const res = await entrustArrivalConfirmApi.list(buildQuery(pageNo, pageSize))
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载到货确认失败')
      paging.value?.completeByError?.('加载失败')
      return
    }
    const list = (Array.isArray(res.rows) ? res.rows : []).map(normalizeRow)
    total.value = Number(res.total ?? list.length) || 0
    loaded.value = true
    if (paging.value?.completeByTotal) {
      paging.value.completeByTotal(list, total.value)
      openPendingDetail(list)
      return
    }
    paging.value?.complete?.(list)
    openPendingDetail(list)
  } catch (error) {
    loaded.value = true
    toast.showErrorToast(error?.message || '加载到货确认失败')
    paging.value?.completeByError?.('加载失败')
  }
}

function openPendingDetail(list = []) {
  if (!pendingShipmentId.value) return
  const target = list.find((item) => String(item.id) === String(pendingShipmentId.value)) || { id: pendingShipmentId.value, shipmentNo: keyword.value }
  pendingShipmentId.value = ''
  nextTick(() => openDetail(target))
}

function reload() {
  paging.value?.reload?.()
}

function handleSearch() {
  reload()
}

function selectStatus(status) {
  if (arrivalStatus.value === status) return
  arrivalStatus.value = status
  reload()
}

function openFilter() {
  filterPopup.value?.open()
}

function closeFilter() {
  filterPopup.value?.close()
}

function onFilterChange(event) {
  filterOpen.value = Boolean(event?.show)
}

function onSupplierChange(event) {
  const index = Number(event?.detail?.value || 0)
  const target = supplierOptions.value[index - 1]
  supplierId.value = target ? String(target.id) : ''
}

function resetFilter() {
  supplierId.value = ''
  arrivalStatus.value = ''
  keyword.value = ''
}

function confirmFilter() {
  closeFilter()
  reload()
}

function assignDetail(payload = {}) {
  const next = normalizeDetail(payload)
  Object.keys(detail).forEach((key) => delete detail[key])
  Object.assign(detail, next)
}

async function openDetail(item) {
  detailPopup.value?.open()
  detailLoading.value = true
  assignDetail(item)
  try {
    const res = await entrustArrivalConfirmApi.detail(item.id)
    if (res.code === API_CODE_SUCCESS) assignDetail(res.data || res)
    else toast.showErrorToast(res.message || '加载详情失败')
  } catch (error) {
    toast.showErrorToast(error?.message || '加载详情失败')
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close()
}

onLoad(async (options = {}) => {
  const passed = await authGuard(ACCESS_PERMISSIONS)
  if (!passed) return
  if (options.shipmentNo) keyword.value = String(options.shipmentNo)
  if (options.shipmentId) pendingShipmentId.value = String(options.shipmentId)
  initialized.value = true
  await loadSuppliers()
  nextTick(reload)
})

onShow(() => {
  if (!initialized.value) return
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  reload()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card, .arrival-card, .empty-card { background:#fff; border:2rpx solid #e6ebf2; border-radius:16rpx; box-shadow:0 10rpx 26rpx rgba(15,23,42,.06); }
.summary-card { display:flex; align-items:center; justify-content:space-between; gap:20rpx; padding:24rpx; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.25; font-weight:800; color:#162033; }
.page-subtitle, .card-subtitle, .section-tip, .empty-desc, .popup-subtitle, .line-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { flex-shrink:0; width:96rpx; height:96rpx; border-radius:18rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.summary-badge text:first-child { font-size:34rpx; line-height:1; font-weight:800; color:#2563eb; }
.summary-badge text:last-child { margin-top:6rpx; font-size:21rpx; color:#2563eb; font-weight:700; }
.query-toolbar, .card-head, .card-foot, .popup-head, .filter-actions, .line-head, .section-row { display:flex; align-items:center; }
.query-toolbar { gap:16rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; }
.filter-btn { flex-shrink:0; height:72rpx; min-height:0; margin:0; padding:0 22rpx; border:2rpx solid #dbe3ee; border-radius:14rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#334155; font-size:24rpx; font-weight:800; }
.filter-btn.active { border-color:#2f7df6; color:#2f7df6; background:#eef4ff; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab text { font-size:25rpx; font-weight:900; line-height:1; color:inherit; }
.list-head { margin-top:20rpx; }
.section-title { display:block; font-size:31rpx; line-height:1.2; font-weight:800; color:#0f172a; }
.arrival-list { padding:10rpx 24rpx 44rpx; }
.arrival-card { padding:22rpx; margin-top:16rpx; }
.card-head { justify-content:space-between; gap:16rpx; }
.card-main, .popup-title-wrap, .line-main { flex:1; min-width:0; }
.card-title, .popup-title, .line-title { display:block; font-size:28rpx; line-height:1.35; font-weight:800; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; padding:8rpx 14rpx; border-radius:999rpx; font-size:22rpx; font-weight:800; }
.status-pill.primary { background:#fff7ed; color:#d97706; }
.status-pill.warning { background:#fff7ed; color:#d97706; }
.status-pill.success { background:#ecfdf5; color:#16a34a; }
.metric-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12rpx; margin-top:18rpx; }
.metric-item, .info-item, .detail-item { min-width:0; padding:15rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.metric-item.primary { background:#eef4ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:30rpx; font-weight:800; color:#0f172a; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label, .info-label, .detail-item text:first-child { display:block; margin-top:6rpx; font-size:21rpx; color:#94a3b8; }
.info-grid, .detail-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:14rpx; }
.info-value, .detail-item text:last-child { display:block; margin-top:7rpx; font-size:23rpx; line-height:1.35; font-weight:700; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.info-value.danger { color:#dc2626; }
.card-foot { justify-content:space-between; gap:16rpx; margin-top:18rpx; }
.foot-text { font-size:23rpx; color:#64748b; }
.ghost-btn, .primary-btn { height:64rpx; min-height:0; margin:0; border:none; border-radius:12rpx; font-size:24rpx; font-weight:800; display:flex; align-items:center; justify-content:center; }
.ghost-btn { background:#fff; color:#334155; border:2rpx solid #dbe3ee; }
.primary-btn { background:#2f7df6; color:#fff; }
.mini-btn { height:58rpx; padding:0 20rpx; }
.empty-card { min-height:300rpx; margin:16rpx 24rpx 0; padding:22rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:14rpx; font-size:28rpx; font-weight:800; color:#334155; }
.popup-panel { padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); max-height:86vh; border-radius:28rpx 28rpx 0 0; background:#fff; }
.detail-panel { max-height:90vh; }
.popup-head { justify-content:space-between; gap:16rpx; }
.popup-close { flex-shrink:0; width:60rpx; height:60rpx; min-height:0; padding:0; margin:0; border:none; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; color:#334155; font-weight:800; }
.picker-field { height:72rpx; padding:0 18rpx; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; }
.picker-field text { font-size:25rpx; color:#334155; }
.filter-actions { gap:12rpx; margin-top:24rpx; }
.action-btn { flex:1; }
.detail-scroll { max-height:72vh; margin-top:22rpx; }
.detail-loading, .mini-empty { min-height:160rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.detail-section { margin-top:22rpx; }
.section-row { justify-content:space-between; gap:16rpx; }
.section-label { font-size:28rpx; font-weight:800; color:#162033; }
.section-count { font-size:23rpx; color:#94a3b8; }
.line-card { padding:18rpx; margin-top:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.line-head { justify-content:space-between; gap:16rpx; }
.warehouse-tag { flex-shrink:0; padding:8rpx 12rpx; border-radius:999rpx; background:#eef4ff; color:#2563eb; font-size:21rpx; font-weight:800; }
.line-meta { display:flex; flex-wrap:wrap; gap:10rpx; margin-top:14rpx; }
.line-meta text { padding:8rpx 12rpx; border-radius:999rpx; background:#fff; color:#64748b; font-size:22rpx; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.query-toolbar, .card-head, .card-foot, .popup-head, .filter-actions, .line-head, .section-row, .line-meta { gap:0; }
.query-toolbar > * + *, .card-head > * + *, .card-foot > * + *, .popup-head > * + *, .filter-actions > * + *, .line-head > * + *, .section-row > * + *, .line-meta > * + * { margin-left:12rpx; }
.metric-grid, .info-grid, .detail-grid { gap:0; }
.metric-grid > *:not(:nth-child(3n + 1)) { margin-left:12rpx; }
.info-grid > *:not(:nth-child(2n + 1)), .detail-grid > *:not(:nth-child(2n + 1)) { margin-left:12rpx; }
.info-grid > *:nth-child(n + 3), .detail-grid > *:nth-child(n + 3) { margin-top:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
