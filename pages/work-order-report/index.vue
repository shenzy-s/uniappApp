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
      @query="queryOrders"
    >
      <template #top>
        <view class="top-panel">
          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.orderNo"
              class="search-bar"
              radius="18"
              placeholder="工单 / 项目 / 模具 / 零件"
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
            <text class="section-title">工单管理</text>
            <text class="section-tip">{{ listTipText }}</text>
          </view>
        </view>
      </template>

      <view v-if="loaded && displayRows.length === 0" class="state-card empty-card">
        <uni-icons type="folder-add" size="28" color="#94a3b8" />
        <text class="empty-title">暂无工单</text>
        <text class="empty-desc">请调整关键词、事件类型或当前状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="option-list">
        <view
          v-for="(item, index) in displayRows"
          :key="orderKey(item, index)"
          class="option-card"
          @click="openExecutionPage(item)"
        >
          <view class="option-head">
            <view class="option-title-block">
              <text class="option-title">{{ item.orderNo || '-' }}</text>
              <text class="option-desc">{{ item.projectNo || '-' }} / {{ item.moldNo || '-' }}</text>
            </view>
            <view :class="statusPillClass(item.status)">
              <view class="status-dot"></view>
              <text>{{ formatStatus(item.status) }}</text>
            </view>
          </view>

          <view class="option-meta-grid">
            <view class="option-meta-item">
              <text class="meta-label">零件</text>
              <text class="meta-value">{{ item.partNo || '-' }}</text>
            </view>
            <view class="option-meta-item">
              <text class="meta-label">名称</text>
              <text class="meta-value">{{ item.partName || '-' }}</text>
            </view>
            <view class="option-meta-item">
              <text class="meta-label">设备</text>
              <text class="meta-value">{{ item.equipmentName || '未排设备' }}</text>
            </view>
          </view>

          <view class="metric-row">
            <view class="metric-item">
              <text class="metric-value">{{ item.planQuantity }}</text>
              <text class="metric-label">计划</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ item.completedQuantity }}</text>
              <text class="metric-label">完成</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ item.qualifiedQuantity }}</text>
              <text class="metric-label">合格</text>
            </view>
            <view class="metric-item warning">
              <text class="metric-value">{{ item.pendingInspectionQuantity }}</text>
              <text class="metric-label">待质检</text>
            </view>
          </view>

          <view class="status-row">
            <view :class="abnormalPillClass(item.abnormalStatus)">
              <view class="mini-dot"></view>
              <text>{{ formatAbnormalStatus(item.abnormalStatus) }}</text>
            </view>
            <text class="time-text">实际开始 {{ formatDateText(item.actualStartTime) }}</text>
          </view>

          <view class="option-footer">
            <text class="option-entry">{{ entryText(item) }}</text>
            <uni-icons type="right" size="18" color="#2f7df6" />
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选工单</text>
            <text class="popup-subtitle">同步电脑端工单管理筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">事件类型</text>
          <uni-data-checkbox
            v-model="queryForm.eventType"
            mode="button"
            :localdata="eventTypeOptions"
            selected-color="#2f7df6"
            @change="onEventTypeChange"
          />
        </view>

        <view class="field-block">
          <text class="label">当前状态</text>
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
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { workOrderApi } from '../../api/work/workOrder'
import { authGuard } from '../../router/guard'
import { useToast } from '../../hooks/useToast'
import { WORK_ORDER_REPORT_ACCESS_PERMISSIONS } from '../../constants/workReport'

const toast = useToast()
const PAGE_SIZE = 20

const loaded = ref(false)
const loading = ref(false)
const rows = ref([])
const displayRows = ref([])
const totalCount = ref(0)
const filterVisible = ref(false)
const paging = ref(null)
const filterPopup = ref(null)

const queryForm = reactive({
  orderNo: '',
  eventType: '',
  status: ''
})

const eventTypeOptions = [
  { text: '全部', value: '' },
  { text: '开工', value: 'start' },
  { text: '完工', value: 'finish' },
  { text: '质检', value: 'quality' },
  { text: '暂停', value: 'pause' },
  { text: '重排', value: 'reschedule' },
  { text: '整修', value: 'repair' }
]

const statusOptions = [
  { text: '全部', value: '' },
  { text: '待开工', value: 0 },
  { text: '进行中', value: 1 },
  { text: '暂停', value: 2 },
  { text: '已完成', value: 3 },
  { text: '已关闭', value: 4 },
  { text: '待质检', value: 5 }
]

const activeFilterCount = computed(() => {
  let count = 0
  if (normalizeText(queryForm.orderNo)) count += 1
  if (normalizeText(queryForm.eventType)) count += 1
  if (queryForm.status !== '') count += 1
  return count
})

const filterButtonText = computed(() => {
  return activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选'
})

const activeStatusLabel = computed(() => {
  return statusOptions.find((item) => item.value === queryForm.status)?.text || '全部'
})

const activeEventTypeLabel = computed(() => {
  return eventTypeOptions.find((item) => item.value === queryForm.eventType)?.text || '全部'
})

const listTipText = computed(() => {
  if (!loaded.value && displayRows.value.length === 0) {
    return `事件：${activeEventTypeLabel.value}，状态：${activeStatusLabel.value}`
  }
  const total = totalCount.value || displayRows.value.length
  return `共 ${total} 条，事件：${activeEventTypeLabel.value}，状态：${activeStatusLabel.value}`
})

function openFilter() {
  filterVisible.value = true
  if (filterPopup.value) filterPopup.value.open('bottom')
}

function closeFilter() {
  filterVisible.value = false
  if (filterPopup.value) filterPopup.value.close()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function onEventTypeChange(event) {
  queryForm.eventType = event?.detail?.value ?? queryForm.eventType
}

function onStatusChange(event) {
  queryForm.status = event?.detail?.value ?? queryForm.status
}

function normalizeNumber(value) {
  const next = Number(value ?? 0)
  return Number.isNaN(next) ? 0 : next
}

function normalizeText(value) {
  return String(value ?? '').trim()
}

function normalizeRow(row = {}) {
  const planQuantity = normalizeNumber(row.planQuantity ?? row.plan_quantity)
  const completedQuantity = normalizeNumber(row.completedQuantity ?? row.completed_quantity)
  const qualifiedQuantity = normalizeNumber(row.qualifiedQuantity ?? row.qualified_quantity)
  const unqualifiedQuantity = normalizeNumber(row.unqualifiedQuantity ?? row.unqualified_quantity)

  return {
    id: row.id,
    orderNo: normalizeText(row.orderNo ?? row.order_no),
    projectNo: normalizeText(row.projectNo ?? row.project_no),
    moldNo: normalizeText(row.moldNo ?? row.mold_no),
    partNo: normalizeText(row.partNo ?? row.part_no),
    partName: normalizeText(row.partName ?? row.part_name),
    processName: normalizeText(row.processName ?? row.process_name),
    equipmentName: normalizeText(row.equipmentName ?? row.equipment_name),
    status: normalizeNumber(row.status),
    abnormalStatus: normalizeNumber(row.abnormalStatus ?? row.abnormal_status),
    rescheduleRequestStatus: normalizeNumber(row.rescheduleRequestStatus ?? row.reschedule_request_status),
    repairOrderNo: normalizeText(row.repairOrderNo ?? row.repair_order_no),
    actualStartTime: row.actualStartTime ?? row.actual_start_time ?? null,
    actualEndTime: row.actualEndTime ?? row.actual_end_time ?? null,
    planQuantity,
    completedQuantity,
    qualifiedQuantity,
    unqualifiedQuantity,
    pendingInspectionQuantity: Math.max(completedQuantity - qualifiedQuantity - unqualifiedQuantity, 0)
  }
}

function matchEventType(item, eventType) {
  if (!eventType) return true
  if (eventType === 'start') return Boolean(item.actualStartTime)
  if (eventType === 'finish') return Boolean(item.actualEndTime)
  if (eventType === 'quality') {
    return item.qualifiedQuantity > 0 || item.unqualifiedQuantity > 0 || Number(item.status) === 3
  }
  if (eventType === 'pause') return Number(item.status) === 2
  if (eventType === 'reschedule') {
    return item.rescheduleRequestStatus > 0 || Number(item.abnormalStatus) === 4
  }
  if (eventType === 'repair') {
    return Boolean(item.repairOrderNo) || Number(item.abnormalStatus) === 1
  }
  return true
}

function formatStatus(status) {
  const statusMap = {
    0: '待开工',
    1: '进行中',
    2: '暂停',
    3: '已完成',
    4: '已关闭',
    5: '待质检'
  }
  return statusMap[Number(status)] || '未设置'
}

function statusTagType(status) {
  const value = Number(status)
  if (value === 1 || value === 3) return 'success'
  if (value === 2 || value === 5) return 'warning'
  if (value === 4) return 'error'
  return 'default'
}

function statusPillClass(status) {
  const value = Number(status)
  if (value === 1) return 'status-pill primary'
  if (value === 3) return 'status-pill success'
  if (value === 5) return 'status-pill warning'
  if (value === 2) return 'status-pill orange'
  if (value === 4) return 'status-pill muted'
  return 'status-pill info'
}

function formatAbnormalStatus(status) {
  const value = Number(status)
  if (value === 1) return '异常挂起'
  if (value === 4) return '申请重排'
  return '正常'
}

function abnormalTagType(status) {
  const value = Number(status)
  if (value === 1) return 'error'
  if (value === 4) return 'warning'
  return 'success'
}

function abnormalPillClass(status) {
  const value = Number(status)
  if (value === 1) return 'mini-pill danger'
  if (value === 4) return 'mini-pill warning'
  return 'mini-pill success'
}

function formatDateText(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 16)
}

function entryText(item) {
  const status = Number(item?.status)
  if ([0, 1, 5].includes(status)) return '执行报工'
  return '查看详情'
}

function orderKey(item, index) {
  return item?.id || item?.orderNo || String(index)
}

async function queryOrders(pageNo = 1, pageSize = PAGE_SIZE) {
  const firstLoad = !loaded.value && displayRows.value.length === 0
  loading.value = true
  if (firstLoad) {
    displayRows.value = []
  }
  try {
    const response = await workOrderApi.list({
      pageNum: pageNo,
      pageSize,
      orderNo: normalizeText(queryForm.orderNo) || undefined,
      status: queryForm.status === '' ? undefined : queryForm.status
    })

    const eventType = normalizeText(queryForm.eventType)
    const list = Array.isArray(response.rows)
      ? response.rows.map((item) => normalizeRow(item)).filter((item) => matchEventType(item, eventType))
      : []
    displayRows.value = list
    totalCount.value = eventType ? list.length : normalizeNumber(response.total ?? list.length)
    loaded.value = true
    completePaging(list, totalCount.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载工单失败')
    toast.showErrorToast(error?.message || '加载工单失败')
  } finally {
    loading.value = false
  }
}

function refreshList() {
  if (loading.value) return
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload(true)
    return
  }
  queryOrders()
}

function completePaging(list, total, pageSize) {
  rows.value = list
  if (paging.value && typeof paging.value.completeByTotal === 'function') {
    paging.value.completeByTotal(list, total)
    return
  }
  if (paging.value && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(list, list.length < pageSize)
    return
  }
}

function completePagingError(message) {
  rows.value = []
  displayRows.value = []
  if (paging.value && typeof paging.value.completeByError === 'function') {
    paging.value.completeByError(message)
  }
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
  queryForm.orderNo = ''
  queryForm.eventType = ''
  queryForm.status = ''
  closeFilter()
  refreshList()
}

function openExecutionPage(row) {
  if (!row?.id) {
    toast.showToast('当前工单缺少主键，暂时无法进入')
    return
  }
  uni.navigateTo({
    url: `/pages/work-order-report/detail?id=${encodeURIComponent(row.id)}`
  })
}

onLoad(async () => {
  const ok = await authGuard(WORK_ORDER_REPORT_ACCESS_PERMISSIONS)
  if (!ok) return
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
  padding: 20rpx 24rpx 18rpx;
  background: #f4f7fb;
}
.query-toolbar,
.option-head,
.option-footer,
.popup-head,
.filter-actions,
.status-row {
  display: flex;
  align-items: center;
}
.query-toolbar {
  gap: 12rpx;
}
.search-bar {
  flex: 1;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 0 !important;
  display: flex;
}
.search-bar :deep(.uni-searchbar) {
  width: 100%;
  box-sizing: border-box;
  padding: 0 !important;
}
.search-bar :deep(.uni-searchbar__box) {
  width: 100%;
  height: 72rpx;
  box-sizing: border-box;
  border: 2rpx solid #dce4ef;
}
.filter-btn,
.popup-close,
.ghost-btn,
.primary-btn {
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 18rpx;
}
.filter-btn {
  flex-shrink: 0;
  min-width: 132rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: 2rpx solid #dce4ef;
  background: #fff;
  color: #64748b;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 68rpx;
}
.filter-btn.active {
  border-color: #2f7df6;
  background: #eaf2ff;
  color: #2f7df6;
}
.list-head {
  margin-top: 18rpx;
  padding: 0 2rpx;
}
.section-title {
  display: block;
  font-size: 31rpx;
  font-weight: 700;
  color: #111827;
}
.section-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  line-height: 1.45;
  color: #64748b;
}
.option-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
  padding: 0 24rpx;
}
.state-card {
  min-height: 260rpx;
  margin: 0 24rpx;
  padding: 40rpx 24rpx;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 2rpx solid #e2e8f0;
  border-radius: 20rpx;
  background: #ffffff;
}
.empty-card {
  min-height: 340rpx;
}
.empty-title {
  display: block;
  margin-top: 14rpx;
  font-size: 28rpx;
  font-weight: 700;
  color: #334155;
}
.empty-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: #64748b;
  text-align: center;
}
.reload-btn {
  min-width: 180rpx;
  margin-top: 24rpx;
}
.option-card {
  box-sizing: border-box;
  padding: 22rpx 22rpx 18rpx;
  border: 2rpx solid #e2e8f0;
  border-radius: 20rpx;
  background: #fff;
  box-shadow: 0 10rpx 24rpx rgba(15, 23, 42, 0.05);
}
.option-head,
.option-footer {
  justify-content: space-between;
  gap: 14rpx;
}
.option-title-block {
  flex: 1;
  min-width: 0;
}
.option-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.25;
  font-weight: 800;
  color: #111827;
  word-break: break-all;
}
.option-desc {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.4;
  color: #475569;
  word-break: break-all;
}
.status-pill {
  flex-shrink: 0;
  min-height: 42rpx;
  padding: 0 14rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
  background: #64748b;
}
.status-pill text {
  font-size: 21rpx;
  line-height: 1;
  color: #fff;
  font-weight: 800;
  white-space: nowrap;
}
.status-dot {
  width: 9rpx;
  height: 9rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 0 0 4rpx rgba(255, 255, 255, 0.18);
}
.status-pill.primary {
  background: #2f7df6;
}
.status-pill.success {
  background: #16a34a;
}
.status-pill.warning {
  background: #f59e0b;
}
.status-pill.orange {
  background: #ea580c;
}
.status-pill.info,
.status-pill.muted {
  background: #64748b;
}
.option-meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 16rpx;
}
.option-meta-item {
  min-width: 0;
  padding: 12rpx;
  border-radius: 14rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.meta-label,
.meta-value {
  display: block;
  text-align: center;
}
.meta-label {
  font-size: 20rpx;
  color: #64748b;
}
.meta-value {
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.25;
  font-weight: 700;
  color: #111827;
  word-break: break-all;
}
.metric-row {
  display: flex;
  flex-direction: row;
  margin-top: 16rpx;
}
.metric-item {
  flex: 1;
  min-width: 0;
  margin-right: 10rpx;
  padding: 12rpx 8rpx;
  border-radius: 14rpx;
  background: #f8fafc;
}
.metric-item:last-child {
  margin-right: 0;
}
.metric-item.warning {
  background: #fff7ed;
}
.metric-item:nth-child(2) {
  background: #ecfdf5;
}
.metric-item:nth-child(3) {
  background: #eff6ff;
}
.metric-value,
.metric-label {
  display: block;
  text-align: center;
}
.metric-value {
  font-size: 27rpx;
  font-weight: 800;
  color: #111827;
}
.metric-label {
  margin-top: 4rpx;
  font-size: 21rpx;
  color: #64748b;
}
.status-row {
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 14rpx;
}
.mini-pill {
  flex-shrink: 0;
  min-height: 38rpx;
  padding: 0 12rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  gap: 6rpx;
  border: 2rpx solid #bbf7d0;
  background: #ecfdf5;
  color: #16a34a;
}
.mini-pill text {
  font-size: 20rpx;
  line-height: 1;
  font-weight: 800;
  color: currentColor;
  white-space: nowrap;
}
.mini-dot {
  width: 8rpx;
  height: 8rpx;
  border-radius: 999rpx;
  background: currentColor;
}
.mini-pill.warning {
  border-color: #fde68a;
  background: #fffbeb;
  color: #d97706;
}
.mini-pill.danger {
  border-color: #fecaca;
  background: #fef2f2;
  color: #dc2626;
}
.time-text {
  flex: 1;
  min-width: 0;
  text-align: right;
  font-size: 22rpx;
  color: #64748b;
}
.option-footer {
  margin-top: 14rpx;
  padding-top: 14rpx;
  border-top: 2rpx solid #e2e8f0;
}
.option-entry {
  flex: 1;
  min-width: 0;
  font-size: 22rpx;
  color: #2f7df6;
  font-weight: 600;
}
.popup-panel {
  max-height: 82vh;
  box-sizing: border-box;
  padding: 28rpx 24rpx calc(28rpx + env(safe-area-inset-bottom));
  overflow-y: auto;
  border-radius: 28rpx 28rpx 0 0;
  background: #ffffff;
}
.popup-head {
  justify-content: space-between;
  gap: 16rpx;
}
.popup-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: #111827;
}
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: #64748b;
}
.popup-close {
  flex-shrink: 0;
  width: 64rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f1f5f9;
}
.field-block {
  margin-top: 24rpx;
}
.field-block :deep(.checklist-group) {
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
}
.field-block :deep(.checklist-box) {
  margin-right: 0 !important;
}
.label {
  display: block;
  margin-bottom: 14rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: #334155;
}
.filter-actions {
  gap: 16rpx;
  margin-top: 28rpx;
}
.ghost-btn,
.primary-btn {
  min-height: 72rpx;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 72rpx;
}
.ghost-btn {
  border: 2rpx solid #dce4ef;
  background: #f8fafc;
  color: #475569;
}
.primary-btn {
  background: #2f7df6;
  color: #fff;
}
.action-btn {
  flex: 1;
  min-width: 0;
}
.page-bottom-space {
  height: 40rpx;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.query-toolbar {
  gap: 0;
}

.query-toolbar > * + * {
  margin-left: 12rpx;
}

.filter-btn {
  gap: 0;
}

.filter-btn > * + * {
  margin-left: 8rpx;
}

.option-list {
  gap: 0;
}

.option-list > * + * {
  margin-top: 14rpx;
}

.option-head,
.option-footer,
.status-pill,
.status-row,
.mini-pill {
  gap: 0;
}

.option-head > * + *,
.option-footer > * + * {
  margin-left: 14rpx;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.option-meta-grid {
  gap: 0;
}

.option-meta-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 10rpx;
}

.option-meta-grid > *:nth-child(n + 4) {
  margin-top: 10rpx;
}

.status-row > * + * {
  margin-left: 12rpx;
}

.mini-pill > * + * {
  margin-left: 6rpx;
}

.popup-head {
  gap: 0;
}

.popup-head > * + * {
  margin-left: 16rpx;
}

.field-block :deep(.checklist-group) {
  gap: 0;
}

.field-block :deep(.checklist-box) {
  margin-right: 12rpx !important;
  margin-bottom: 12rpx !important;
}

.filter-actions {
  gap: 0;
}

.filter-actions > * + * {
  margin-left: 16rpx;
}
/* #endif */

/* #ifdef APP-PLUS */
/* App端弹窗内gap支持不稳定，统一用margin补齐弹窗间距。 */
.popup-panel,.sheet,.selector-sheet,.detail-panel,.form-panel,.filter-panel,.option-panel { box-sizing:border-box; }
.popup-head,.sheet-head,.selector-head,.panel-head,.detail-card-head,.line-head,.line-control,.option-row,.picker-query,.inventory-query,.overview-card { gap:0; }
.popup-head > * + *,.sheet-head > * + *,.selector-head > * + *,.panel-head > * + *,.detail-card-head > * + *,.line-head > * + *,.line-control > * + *,.option-row > * + *,.picker-query > * + *,.inventory-query > * + *,.overview-card > * + * { margin-left:14rpx; }
.popup-head > view,.sheet-head > view,.selector-head > view,.panel-head > view { flex:1; min-width:0; }
.popup-close,.sheet-close { flex-shrink:0; }
.field-grid,.filter-field-grid,.detail-grid,.detail-line-grid,.two-col,.query-grid,.form-grid,.choice-grid,.popup-stats,.preview-detail-grid,.message-notice-grid,.notice-mini-grid { display:flex; flex-wrap:wrap; gap:0; }
.field-grid > view,.filter-field-grid > view,.detail-grid > view,.detail-line-grid > view,.two-col > view,.query-grid > view,.form-grid > view,.choice-grid > view,.popup-stats > view,.preview-detail-grid > view,.message-notice-grid > view,.notice-mini-grid > view { width:48%; margin-right:4%; margin-bottom:14rpx; box-sizing:border-box; }
.field-grid > view:nth-child(2n),.filter-field-grid > view:nth-child(2n),.detail-grid > view:nth-child(2n),.detail-line-grid > view:nth-child(2n),.two-col > view:nth-child(2n),.query-grid > view:nth-child(2n),.form-grid > view:nth-child(2n),.choice-grid > view:nth-child(2n),.popup-stats > view:nth-child(2n),.preview-detail-grid > view:nth-child(2n),.message-notice-grid > view:nth-child(2n),.notice-mini-grid > view:nth-child(2n) { margin-right:0; }
.field-grid > .wide,.filter-field-grid > .wide,.detail-grid > .wide,.detail-line-grid > .wide,.two-col > .wide,.query-grid > .wide,.form-grid > .wide,.choice-grid > .wide,.detail-item.wide,.field-block.wide { width:100%; margin-right:0; }
.field-block,.detail-item,.filter-field,.query-field { min-width:0; }
.filter-actions,.form-actions,.confirm-actions,.popup-actions,.sheet-actions,.bottom-actions,.detail-actions,.notice-actions,.approval-actions { gap:0; }
.filter-actions > * + *,.form-actions > * + *,.confirm-actions > * + *,.popup-actions > * + *,.sheet-actions > * + *,.bottom-actions > * + *,.detail-actions > * + *,.notice-actions > * + *,.approval-actions > * + * { margin-left:14rpx; }
.selector-search,.picker-search { margin-top:16rpx; }
.selector-list > view + view,.picker-list > view + view,.option-list > view + view,.line-list > view + view,.detail-list > view + view,.notice-list > view + view,.chain-list > view + view,.flow-list > view + view { margin-top:12rpx; }
.selector-item,.picker-option,.option-card,.line-item,.detail-line,.notice-card,.chain-node,.chain-ledger,.flow-card { gap:0; }
.selector-item > * + *,.picker-option > * + *,.option-card > * + *,.line-item > * + *,.detail-line > * + *,.notice-card > * + *,.chain-node > * + *,.chain-ledger > * + *,.flow-card > * + * { margin-left:12rpx; }
.tag-row,.material-meta,.message-meta,.notice-meta { gap:0; }
.tag-row > *,.material-meta > *,.message-meta > *,.notice-meta > * { margin-right:10rpx; margin-bottom:10rpx; }
/* #endif */</style>
