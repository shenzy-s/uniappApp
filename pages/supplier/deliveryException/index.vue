<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="exceptionRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryExceptions"
    >
      <template #top>
        <view class="top-panel">
          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.deliveryNo"
              class="search-bar"
              radius="18"
              placeholder="搜索发货单号"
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
              <text class="section-title">物料商发货异常</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无发货异常</text>
        <text class="empty-desc">请调整发货单号、采购单号或异常状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="exception-list">
        <view
          v-for="(item, index) in displayExceptionRows"
          :key="exceptionKey(item, index)"
          class="exception-card"
          @click="goDetail(item)"
        >
          <view class="exception-head">
            <view class="exception-main">
              <text class="exception-title">{{ displayText(item.deliveryNo) }}</text>
              <text class="exception-subtitle">{{ displayText(item.purchaseOrderNo) }}</text>
            </view>
            <view :class="statusClass(item.processStatus)">
              <view class="status-icon">
                <uni-icons :type="statusIcon(item.processStatus)" size="14" :color="statusColor(item.processStatus)" />
              </view>
              <text class="status-text">{{ processStatusText(item.processStatus) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ formatNumberText(item.exceptionQty, 3) }}</text>
              <text class="metric-label">退回数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value type-value">{{ exceptionTypeText(item.exceptionType) }}</text>
              <text class="metric-label">异常类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value date-value">{{ formatDateText(item.createdAt, true) }}</text>
              <text class="metric-label">记录时间</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">物料</text>
              <text class="info-value">{{ displayText(item.materialName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">物流单号</text>
              <text class="info-value">{{ displayText(item.logisticsNo) }}</text>
            </view>
          </view>

          <view class="card-footer">
            <view v-if="hasText(item.processRemark)" class="remark-badge done">
              <uni-icons type="info" size="15" color="#16a34a" />
              <text>有处理说明</text>
            </view>
            <view v-else-if="hasText(item.remark)" class="remark-badge">
              <uni-icons type="info" size="15" color="#d97706" />
              <text>有异常说明</text>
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
            <text class="popup-title">筛选发货异常</text>
            <text class="popup-subtitle">同步电脑端采购管理中的发货异常筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">采购单号</text>
          <uni-easyinput
            v-model="queryForm.purchaseOrderNo"
            class="field-input"
            placeholder="请输入采购单号"
            :input-border="false"
            :styles="inputStyles"
          />
        </view>

        <view class="field-block">
          <text class="label">异常类型</text>
          <uni-data-checkbox
            v-model="queryForm.exceptionType"
            mode="button"
            :localdata="exceptionTypeOptions"
            selected-color="#2f7df6"
            @change="onExceptionTypeChange"
          />
        </view>

        <view class="field-block">
          <text class="label">处理状态</text>
          <uni-data-checkbox
            v-model="queryForm.processStatus"
            mode="button"
            :localdata="processStatusOptions"
            selected-color="#2f7df6"
            @change="onProcessStatusChange"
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
import { displayText, formatDateText, formatNumberText, hasText, trimText } from '../shared'

const STORAGE_KEY = 'supplier_delivery_exception_detail_current'
const PAGE_SIZE = 20

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const filterVisible = ref(false)
const loaded = ref(false)
const loading = ref(false)
const exceptionRows = ref([])
const cachedExceptionRows = ref([])
const total = ref(0)

const queryForm = reactive({
  deliveryNo: '',
  purchaseOrderNo: '',
  exceptionType: '',
  processStatus: '',
})

const exceptionTypeOptions = [
  { text: '全部', value: '' },
  { text: '数量不符', value: 'quantity_mismatch' },
  { text: '包装破损', value: 'package_damage' },
  { text: '材质问题', value: 'material_issue' },
  { text: '质检不合格', value: 'quality_ng' },
  { text: '其他', value: 'other' },
]

const processStatusOptions = [
  { text: '全部', value: '' },
  { text: '已登记', value: 'created' },
  { text: '处理中', value: 'processing' },
  { text: '已关闭', value: 'closed' },
]

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '16rpx',
  color: '#0f172a'
}

const displayExceptionRows = computed(() => {
  if (loading.value && cachedExceptionRows.value.length > 0) return cachedExceptionRows.value
  return exceptionRows.value
})
const showEmpty = computed(() => loaded.value && !loading.value && displayExceptionRows.value.length === 0)
const activeFilterCount = computed(() => {
  let count = 0
  if (trimText(queryForm.deliveryNo)) count += 1
  if (trimText(queryForm.purchaseOrderNo)) count += 1
  if (trimText(queryForm.exceptionType)) count += 1
  if (trimText(queryForm.processStatus)) count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选')
const activeStatusLabel = computed(() => optionText(processStatusOptions, queryForm.processStatus, '全部'))
const activeTypeLabel = computed(() => optionText(exceptionTypeOptions, queryForm.exceptionType, '全部'))
const listTipText = computed(() => `共 ${total.value || exceptionRows.value.length} 条，类型：${activeTypeLabel.value}，状态：${activeStatusLabel.value}`)

function optionText(options, value, fallback = '-') {
  return options.find((item) => String(item.value) === String(value))?.text || fallback
}

function normalizeNumber(value) {
  const next = Number(value ?? 0)
  return Number.isNaN(next) ? 0 : next
}

function normalizeException(row = {}) {
  return {
    id: row.id,
    deliveryNo: row.deliveryNo ?? row.delivery_no,
    purchaseOrderNo: row.purchaseOrderNo ?? row.purchase_order_no,
    materialName: row.materialName ?? row.material_name,
    exceptionQty: row.exceptionQty ?? row.exception_qty ?? 0,
    exceptionType: row.exceptionType ?? row.exception_type,
    processStatus: row.processStatus ?? row.process_status ?? 'created',
    processRemark: row.processRemark ?? row.process_remark,
    logisticsNo: row.logisticsNo ?? row.logistics_no,
    createdAt: row.createdAt ?? row.created_at,
    remark: row.remark,
  }
}

function exceptionTypeText(value) {
  return optionText(exceptionTypeOptions, value, displayText(value))
}

function processStatusText(value) {
  return optionText(processStatusOptions, value || 'created', '已登记')
}

function statusClass(value) {
  if (value === 'closed') return 'status-pill status-success'
  if (value === 'processing') return 'status-pill status-warning'
  return 'status-pill status-info'
}

function statusIcon(value) {
  if (value === 'closed') return 'checkmarkempty'
  if (value === 'processing') return 'spinner-cycle'
  return 'info'
}

function statusColor(value) {
  if (value === 'closed') return '#16a34a'
  if (value === 'processing') return '#d97706'
  return '#64748b'
}

function exceptionKey(item, index) {
  return item?.id || `${item?.deliveryNo || 'exception'}-${index}`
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

function onExceptionTypeChange(event) {
  queryForm.exceptionType = event?.detail?.value ?? queryForm.exceptionType
}

function onProcessStatusChange(event) {
  queryForm.processStatus = event?.detail?.value ?? queryForm.processStatus
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
  }
  if (trimText(queryForm.deliveryNo)) query.deliveryNo = trimText(queryForm.deliveryNo)
  if (trimText(queryForm.purchaseOrderNo)) query.purchaseOrderNo = trimText(queryForm.purchaseOrderNo)
  if (trimText(queryForm.exceptionType)) query.exceptionType = trimText(queryForm.exceptionType)
  if (trimText(queryForm.processStatus)) query.processStatus = trimText(queryForm.processStatus)
  return query
}

async function queryExceptions(pageNo = 1, pageSize = PAGE_SIZE) {
  loading.value = true
  try {
    const response = await supplierApi.listDeliveryExceptions(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      completePagingError(response.message || '加载发货异常失败')
      toast.showErrorToast(response.message || '加载发货异常失败')
      return
    }

    const list = (Array.isArray(response.rows) ? response.rows : []).map((item) => normalizeException(item))
    total.value = normalizeNumber(response.total ?? list.length)
    loaded.value = true
    completePaging(list, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载发货异常失败')
    toast.showErrorToast(error?.message || '加载发货异常失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  exceptionRows.value = list
  cachedExceptionRows.value = list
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
  paging.value?.reload ? paging.value.reload(true) : queryExceptions()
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
  queryForm.deliveryNo = ''
  queryForm.purchaseOrderNo = ''
  queryForm.exceptionType = ''
  queryForm.processStatus = ''
  closeFilter()
  refreshList()
}

function goDetail(item) {
  uni.setStorageSync(STORAGE_KEY, item)
  uni.navigateTo({ url: '/pages/supplier/deliveryException/detail' })
}

onLoad(async () => {
  const passed = await authGuard(['supplier:deliveryException:list'], ['supplier'])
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
.exception-head,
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
.exception-subtitle,
.empty-desc,
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.exception-list {
  padding: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.exception-card,
.state-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 18rpx;
  box-shadow: 0 8rpx 22rpx rgba(15, 23, 42, 0.035);
}
.exception-card {
  padding: 20rpx 22rpx 18rpx;
}
.exception-head {
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
}
.exception-main {
  flex: 1;
  min-width: 0;
}
.exception-title,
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
.status-info {
  background: #f1f5f9;
  border-color: #e2e8f0;
  color: #64748b;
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
.type-value,
.date-value {
  font-size: 21rpx;
}
.metric-label {
  display: block;
  margin-top: 7rpx;
  font-size: 21rpx;
  color: #64748b;
}
.info-grid {
  margin-top: 12rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.info-item {
  min-height: 82rpx;
  padding: 12rpx 14rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  box-sizing: border-box;
}
.info-label {
  display: block;
  font-size: 22rpx;
  color: #64748b;
}
.info-value {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.4;
  color: #0f172a;
  word-break: break-all;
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
  background: #fffbeb;
  color: #d97706;
  display: flex;
  align-items: center;
  gap: 6rpx;
  font-size: 21rpx;
  font-weight: 700;
}
.remark-badge.done {
  background: #ecfdf5;
  color: #16a34a;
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
.field-input :deep(.uni-easyinput__content) {
  min-height: 78rpx;
}
.field-input :deep(.uni-easyinput__content-input) {
  min-height: 78rpx;
  padding: 0 18rpx !important;
  font-size: 25rpx;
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

.filter-btn,
.status-pill,
.remark-badge,
.detail-hint {
  gap: 0;
}

.filter-btn > * + *,
.status-pill > * + * {
  margin-left: 8rpx;
}

.exception-list {
  gap: 0;
}

.exception-list > * + * {
  margin-top: 14rpx;
}

.exception-head,
.popup-head {
  gap: 0;
}

.exception-head > * + *,
.popup-head > * + * {
  margin-left: 18rpx;
}

.metric-grid {
  gap: 0;
}

.info-grid {
  gap: 0;
}

.info-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 10rpx;
}

.info-grid > *:nth-child(n + 3) {
  margin-top: 10rpx;
}

.card-footer {
  gap: 0;
}

.card-footer > * + * {
  margin-left: 14rpx;
}

.remark-badge > * + * {
  margin-left: 6rpx;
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
