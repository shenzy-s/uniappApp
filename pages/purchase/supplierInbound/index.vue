<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="inboundRows"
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
              <text class="page-title">物料商入库结果</text>
              <text class="page-subtitle">同步采购管理入库结果，查看采购订单、数量、检验状态和异常备注</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || inboundRows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.inboundNo"
              class="search-bar"
              radius="18"
              placeholder="搜索入库单号"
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
              <text class="section-title">入库结果</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !inboundRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无入库结果</text>
        <text class="empty-desc">请调整入库单号或状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="inbound-list">
        <view v-for="(item, index) in inboundRows" :key="rowKey(item, index)" class="inbound-card" @click="openDetail(item)">
          <view class="inbound-head">
            <view class="inbound-main">
              <text class="inbound-title">{{ displayText(item.inboundNo) }}</text>
              <text class="inbound-subtitle">{{ displayText(item.orderNo, '未关联采购订单') }} · 模具 {{ displayText(item.moldNo) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.totalQuantity) }}</text>
              <text class="metric-label">总数量</text>
            </view>
            <view class="metric-item">
              <text :class="inspectMetricClass(item.inspectResult)">{{ inspectText(item.inspectResult) }}</text>
              <text class="metric-label">检验结果</text>
            </view>
            <view class="metric-item">
              <text class="metric-value date-value">{{ dateText(item.inboundDate, true) }}</text>
              <text class="metric-label">入库日期</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">零件号</text>
              <text class="info-value">{{ displayText(item.partNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">异常/备注</text>
              <text class="info-value">{{ displayText(item.remark, '无') }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ statusTip(item.status) }}</text>
            <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选入库结果</text>
            <text class="popup-subtitle">同步电脑端入库单号和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.inboundNo, '入库结果详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.orderNo, '采购订单') }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-icon">
              <uni-icons :type="statusIcon(detail.status)" size="20" :color="statusColor(detail.status)" />
            </view>
            <view class="overview-main">
              <text class="overview-title">{{ statusText(detail.status) }}</text>
              <text class="overview-desc">{{ statusTip(detail.status) }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="section-row">
              <text class="section-label">基础信息</text>
            </view>
            <view class="detail-grid">
              <view class="detail-item">
                <text>入库单号</text>
                <text>{{ displayText(detail.inboundNo) }}</text>
              </view>
              <view class="detail-item">
                <text>采购订单</text>
                <text>{{ displayText(detail.orderNo) }}</text>
              </view>
              <view class="detail-item">
                <text>模具号</text>
                <text>{{ displayText(detail.moldNo) }}</text>
              </view>
              <view class="detail-item">
                <text>零件号</text>
                <text>{{ displayText(detail.partNo) }}</text>
              </view>
            </view>
          </view>

          <view class="detail-section">
            <view class="section-row">
              <text class="section-label">结果信息</text>
            </view>
            <view class="detail-grid">
              <view class="detail-item">
                <text>总数量</text>
                <text>{{ numberText(detail.totalQuantity) }}</text>
              </view>
              <view class="detail-item">
                <text>入库日期</text>
                <text>{{ dateText(detail.inboundDate, true) }}</text>
              </view>
              <view class="detail-item">
                <text>状态</text>
                <text>{{ statusText(detail.status) }}</text>
              </view>
              <view class="detail-item">
                <text>检验结果</text>
                <text>{{ inspectText(detail.inspectResult) }}</text>
              </view>
            </view>
          </view>

          <view class="detail-section">
            <view class="section-row">
              <text class="section-label">异常/备注</text>
            </view>
            <view :class="hasText(detail.remark) ? 'remark-card warning' : 'remark-card'">
              <uni-icons :type="hasText(detail.remark) ? 'info' : 'checkmarkempty'" size="18" :color="hasText(detail.remark) ? '#ea580c' : '#16a34a'" />
              <text>{{ displayText(detail.remark, '当前没有异常或备注') }}</text>
            </view>
          </view>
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
import { API_CODE_SUCCESS } from '../../../constants/app'
import { useToast } from '../../../hooks/useToast'
import { authGuard } from '../../../router/guard'
import { purchaseSupplierInboundApi } from '../../../api/purchase/supplierInbound'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['supplier:inbound:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const inboundRows = ref([])
const total = ref(0)
const detail = ref({})

const queryForm = reactive({
  inboundNo: '',
  status: '',
})

const statusOptions = [
  { text: '全部', value: '' },
  { text: '待入库', value: 0 },
  { text: '已入库', value: 1 },
  { text: '已取消', value: 2 },
]

const activeStatusLabel = computed(() => statusOptions.find((item) => String(item.value) === String(queryForm.status))?.text || '全部')
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(queryForm.inboundNo)) count += 1
  if (queryForm.status !== '') count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || inboundRows.value.length} 条，状态：${activeStatusLabel.value}`)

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

function dateText(value, withTime = false) {
  const text = trimText(value).replace('T', ' ')
  if (!text) return '-'
  return withTime ? text.slice(0, 16) : text.slice(0, 10)
}

function normalizeInbound(row = {}) {
  return {
    ...row,
    id: row.id,
    inboundNo: row.inboundNo ?? row.inbound_no,
    orderNo: row.orderNo ?? row.order_no,
    moldNo: row.moldNo ?? row.mold_no,
    partNo: row.partNo ?? row.part_no,
    totalQuantity: row.totalQuantity ?? row.total_quantity ?? 0,
    inboundDate: row.inboundDate ?? row.inbound_date,
    status: row.status ?? 0,
    inspectResult: row.inspectResult ?? row.inspect_result ?? 0,
    remark: row.remark,
  }
}

function statusText(value) {
  if (Number(value) === 1) return '已入库'
  if (Number(value) === 2) return '已取消'
  return '待入库'
}

function statusTip(value) {
  if (Number(value) === 1) return '物料已完成入库，可核对数量和检验结果'
  if (Number(value) === 2) return '该入库结果已取消，仅保留历史记录'
  return '等待仓库入库确认，请关注入库日期和检验状态'
}

function statusClass(value) {
  if (Number(value) === 1) return 'status-pill status-success'
  if (Number(value) === 2) return 'status-pill status-muted'
  return 'status-pill status-warning'
}

function overviewClass(value) {
  if (Number(value) === 1) return 'overview-card status-success'
  if (Number(value) === 2) return 'overview-card status-muted'
  return 'overview-card status-warning'
}

function statusIcon(value) {
  if (Number(value) === 1) return 'checkmarkempty'
  if (Number(value) === 2) return 'closeempty'
  return 'spinner-cycle'
}

function statusColor(value) {
  if (Number(value) === 1) return '#16a34a'
  if (Number(value) === 2) return '#64748b'
  return '#d97706'
}

function inspectText(value) {
  if (Number(value) === 1) return '合格'
  if (Number(value) === 2) return '不合格'
  return '待检'
}

function inspectMetricClass(value) {
  if (Number(value) === 1) return 'metric-value inspect-success'
  if (Number(value) === 2) return 'metric-value inspect-danger'
  return 'metric-value inspect-pending'
}

function rowKey(item, index) {
  return item.id || item.inboundNo || String(index)
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  if (hasText(queryForm.inboundNo)) query.inboundNo = trimText(queryForm.inboundNo)
  if (queryForm.status !== '') query.status = queryForm.status
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await purchaseSupplierInboundApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载物料商入库结果失败')
      toast.showErrorToast(response.message || '加载物料商入库结果失败')
      return
    }
    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeInbound)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载物料商入库结果失败')
    toast.showErrorToast(error?.message || '加载物料商入库结果失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  inboundRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  inboundRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryRows()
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
  queryForm.inboundNo = ''
  queryForm.status = ''
  closeFilter()
  refreshList()
}

function openDetail(row = {}) {
  detail.value = normalizeInbound(row)
  detailPopup.value?.open?.('bottom')
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) detail.value = {}
}

async function initPage() {
  const ok = await authGuard(ACCESS_PERMISSIONS)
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
.summary-card,.inbound-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.inbound-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.inbound-head,.card-foot,.filter-actions,.popup-head,.form-actions,.section-row,.overview-card,.remark-card { display:flex; }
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
.section-tip,.inbound-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.inbound-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.inbound-card { padding:22rpx; }
.inbound-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.inbound-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-muted { background:#f1f5f9; border-color:#e2e8f0; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.date-value { font-size:24rpx; }
.inspect-success { color:#16a34a; }
.inspect-danger { color:#dc2626; }
.inspect-pending { color:#d97706; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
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
.overview-card { align-items:center; gap:16rpx; margin-top:20rpx; padding:18rpx; border-radius:18rpx; border:2rpx solid transparent; }
.overview-icon { width:56rpx; height:56rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; background:#fff; }
.overview-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:14rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.section-row { align-items:center; justify-content:space-between; gap:16rpx; }
.section-label { font-size:27rpx; font-weight:900; color:#0f172a; }
.remark-card { align-items:flex-start; gap:12rpx; margin-top:14rpx; padding:18rpx; border-radius:16rpx; background:#ecfdf5; color:#166534; font-size:24rpx; line-height:1.5; }
.remark-card.warning { background:#fffbeb; color:#92400e; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.filter-actions,.form-actions,.overview-card,.remark-card { gap:0; }
.query-toolbar > * + *,.filter-actions > * + *,.form-actions > * + *,.overview-card > * + *,.remark-card > * + * { margin-left:12rpx; }
/* #endif */
</style>
