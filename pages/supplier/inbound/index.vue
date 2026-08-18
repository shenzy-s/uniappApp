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
      @query="queryInbound"
    >
      <template #top>
        <view class="top-panel">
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
              <text class="section-title">物料商入库结果</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmptyInbound" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无入库结果</text>
        <text class="empty-desc">请调整入库单号或状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="inbound-list">
        <view
          v-for="(item, index) in displayInboundRows"
          :key="inboundKey(item, index)"
          class="inbound-card"
          @click="goDetail(item)"
        >
          <view class="inbound-head">
            <view class="inbound-main">
              <text class="inbound-title">{{ displayText(item.inboundNo) }}</text>
              <text class="inbound-subtitle">{{ displayText(item.orderNo) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <view class="status-icon">
                <uni-icons :type="statusIcon(item.status)" size="14" :color="statusColor(item.status)" />
              </view>
              <text class="status-text">{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ formatNumberText(item.totalQuantity, 3) }}</text>
              <text class="metric-label">总数量</text>
            </view>
            <view class="metric-item">
              <text :class="inspectMetricClass(item.inspectResult)">{{ inspectResultText(item.inspectResult) }}</text>
              <text class="metric-label">检验结果</text>
            </view>
            <view class="metric-item">
              <text class="metric-value date-value">{{ formatDateText(item.inboundDate, true) }}</text>
              <text class="metric-label">入库日期</text>
            </view>
          </view>

          <view class="card-footer">
            <view v-if="hasRemark(item)" class="remark-badge">
              <uni-icons type="info" size="15" color="#ea580c" />
              <text>有异常/备注</text>
            </view>
            <view class="detail-hint">
              <text>详情</text>
              <uni-icons type="right" size="14" color="#2f7df6" />
            </view>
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
            <text class="popup-subtitle">同步电脑端物料商入库结果状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox
            v-model="queryForm.status"
            mode="button"
            :localdata="statusOptions"
            selected-color="#2f7df6"
            @change="onStatusChange"
          />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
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
import { supplierApi } from '../api/supplier/supplier'
import { displayText, formatDateText, formatNumberText, trimText } from '../shared'

const STORAGE_KEY = 'supplier_inbound_detail_current'
const PAGE_SIZE = 20

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const filterVisible = ref(false)
const loaded = ref(false)
const loading = ref(false)
const inboundRows = ref([])
const cachedInboundRows = ref([])
const total = ref(0)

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

const activeFilterCount = computed(() => {
  let count = 0
  if (trimText(queryForm.inboundNo)) count += 1
  if (queryForm.status !== '') count += 1
  return count
})

const filterButtonText = computed(() => activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选')
const activeStatusLabel = computed(() => {
  return statusOptions.find((item) => String(item.value) === String(queryForm.status))?.text || '全部'
})
const listTipText = computed(() => `共 ${total.value || inboundRows.value.length} 条，状态：${activeStatusLabel.value}`)
const displayInboundRows = computed(() => {
  if (loading.value && cachedInboundRows.value.length > 0) return cachedInboundRows.value
  return inboundRows.value
})
const showEmptyInbound = computed(() => loaded.value && !loading.value && displayInboundRows.value.length === 0)

function normalizeNumber(value) {
  const next = Number(value ?? 0)
  return Number.isNaN(next) ? 0 : next
}

function normalizeInbound(row = {}) {
  return {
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

function statusClass(value) {
  if (Number(value) === 1) return 'status-pill status-success'
  if (Number(value) === 2) return 'status-pill status-muted'
  return 'status-pill status-warning'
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

function inspectResultText(value) {
  if (Number(value) === 1) return '合格'
  if (Number(value) === 2) return '不合格'
  return '待检'
}

function inspectMetricClass(value) {
  if (Number(value) === 1) return 'metric-value inspect-success'
  if (Number(value) === 2) return 'metric-value inspect-danger'
  return 'metric-value inspect-pending'
}

function inboundKey(item, index) {
  return item?.id || item?.inboundNo || String(index)
}

function hasRemark(item) {
  return trimText(item?.remark).length > 0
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

function onStatusChange(event) {
  queryForm.status = event?.detail?.value ?? queryForm.status
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
  }
  if (trimText(queryForm.inboundNo)) {
    query.inboundNo = trimText(queryForm.inboundNo)
  }
  if (queryForm.status !== '') {
    query.status = queryForm.status
  }
  return query
}

async function queryInbound(pageNo = 1, pageSize = PAGE_SIZE) {
  loading.value = true
  try {
    const response = await supplierApi.listInboundResults(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      completePagingError(response.message || '加载入库结果失败')
      toast.showErrorToast(response.message || '加载入库结果失败')
      return
    }

    const list = (Array.isArray(response.rows) ? response.rows : []).map((item) => normalizeInbound(item))
    total.value = normalizeNumber(response.total ?? list.length)
    loaded.value = true
    completePaging(list, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载入库结果失败')
    toast.showErrorToast(error?.message || '加载入库结果失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  inboundRows.value = list
  cachedInboundRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryInbound()
}

function handleSearch() {
  closeFilter()
  refreshList()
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

function goDetail(item) {
  uni.setStorageSync(STORAGE_KEY, item)
  uni.navigateTo({ url: '/pages/supplier/inbound/detail' })
}

onLoad(async () => {
  const passed = await authGuard(['supplier:inbound:list'], ['supplier'])
  if (!passed) return
  await nextTick()
  if (!paging.value) refreshList()
})

onShow(() => {
  if (loaded.value) refreshList()
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: #f4f7fb;
}
.page-paging {
  height: 100%;
}
.top-panel {
  padding: 20rpx 24rpx 10rpx;
  box-sizing: border-box;
}
.query-toolbar,
.inbound-head,
.filter-actions,
.popup-head {
  display: flex;
}
.query-toolbar {
  align-items: center;
  gap: 14rpx;
}
.search-bar {
  flex: 1;
  min-width: 0;
  padding: 0 !important;
}
.search-bar :deep(.uni-searchbar) {
  padding: 0 !important;
}
.search-bar :deep(.uni-searchbar__box) {
  height: 76rpx;
  border: 2rpx solid #dbe5f1;
  box-sizing: border-box;
}
.filter-btn,
.popup-close,
.ghost-btn,
.primary-btn {
  margin: 0;
  padding: 0;
  border: 0;
}
.filter-btn {
  width: 148rpx;
  height: 76rpx;
  border-radius: 18rpx;
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
}
.filter-btn.active {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #2f7df6;
}
.list-head {
  margin-top: 18rpx;
  padding: 0 2rpx;
  box-sizing: border-box;
}
.section-title {
  display: block;
  font-size: 32rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #0f172a;
}
.section-tip,
.inbound-subtitle,
.empty-desc,
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.inbound-list {
  padding: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.inbound-card,
.state-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 18rpx;
  box-shadow: 0 8rpx 22rpx rgba(15, 23, 42, 0.035);
}
.inbound-card {
  padding: 20rpx 22rpx 18rpx;
}
.inbound-head {
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}
.inbound-main {
  flex: 1;
  min-width: 0;
}
.inbound-title,
.popup-title,
.empty-title {
  display: block;
  font-size: 31rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.status-pill {
  flex-shrink: 0;
  min-width: 126rpx;
  min-height: 48rpx;
  padding: 0 14rpx 0 12rpx;
  border-radius: 999rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: 2rpx solid transparent;
}
.status-icon {
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.status-text {
  font-size: 22rpx;
  line-height: 1;
  font-weight: 800;
  white-space: nowrap;
}
.status-warning {
  background: #fffbeb;
  border-color: #fde68a;
  color: #d97706;
}
.status-success {
  background: #ecfdf5;
  border-color: #bbf7d0;
  color: #16a34a;
}
.status-muted {
  background: #f1f5f9;
  border-color: #e2e8f0;
  color: #64748b;
}
.metric-grid {
  margin-top: 16rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.metric-item {
  min-height: 88rpx;
  padding: 12rpx 8rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.metric-item + .metric-item {
  border-left: 2rpx solid #edf2f7;
}
.metric-value {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 26rpx;
  line-height: 1.15;
  font-weight: 800;
  color: #0f172a;
}
.date-value {
  font-size: 21rpx;
}
.inspect-success {
  color: #16a34a;
}
.inspect-danger {
  color: #ef4444;
}
.inspect-pending {
  color: #64748b;
}
.metric-label {
  display: block;
  margin-top: 7rpx;
  font-size: 21rpx;
  color: #64748b;
}
.card-footer {
  margin-top: 14rpx;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  min-height: 44rpx;
}
.remark-badge {
  min-height: 40rpx;
  padding: 0 12rpx;
  border-radius: 999rpx;
  background: #fff7ed;
  color: #ea580c;
  display: flex;
  align-items: center;
  gap: 6rpx;
  font-size: 21rpx;
  font-weight: 700;
}
.detail-hint {
  margin-left: auto;
  min-height: 40rpx;
  display: flex;
  align-items: center;
  gap: 4rpx;
  font-size: 23rpx;
  font-weight: 800;
  color: #2f7df6;
}
.state-card {
  margin: 16rpx 24rpx 0;
  min-height: 240rpx;
  padding: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 14rpx;
}
.reload-btn {
  width: 180rpx;
  height: 70rpx;
}
.page-bottom-space {
  height: 70rpx;
}
.popup-panel {
  padding: 28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  border-radius: 28rpx 28rpx 0 0;
}
.popup-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}
.popup-close {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}
.field-block {
  margin-top: 24rpx;
}
.label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
}
.filter-actions {
  gap: 16rpx;
  margin-top: 30rpx;
}
.ghost-btn,
.primary-btn {
  min-height: 78rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 27rpx;
  font-weight: 800;
}
.ghost-btn {
  background: #f8fafc;
  color: #475569;
  border: 2rpx solid #dbe5f1;
}
.primary-btn {
  background: #2f7df6;
  color: #ffffff;
}
.action-btn {
  flex: 1;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.query-toolbar {
  gap: 0;
}

.query-toolbar > * + * {
  margin-left: 14rpx;
}

.filter-btn {
  gap: 0;
}

.filter-btn > * + * {
  margin-left: 8rpx;
}

.inbound-list {
  gap: 0;
}

.inbound-list > * + * {
  margin-top: 14rpx;
}

.inbound-head {
  gap: 0;
}

.inbound-head > * + * {
  margin-left: 18rpx;
}

.status-pill {
  gap: 0;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.metric-grid {
  gap: 0;
}

.card-footer {
  gap: 0;
}

.card-footer > * + * {
  margin-left: 14rpx;
}

.remark-badge {
  gap: 0;
}

.remark-badge > * + * {
  margin-left: 6rpx;
}

.detail-hint {
  gap: 0;
}

.detail-hint > * + * {
  margin-left: 4rpx;
}

.state-card {
  gap: 0;
}

.state-card > * + * {
  margin-top: 14rpx;
}

.popup-head {
  gap: 0;
}

.popup-head > * + * {
  margin-left: 18rpx;
}

.filter-actions {
  gap: 0;
}

.filter-actions > * + * {
  margin-left: 16rpx;
}
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
