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
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :empty-view-text="'暂无符合条件的数据'"
      @query="queryOrders"
    >
      <template #top>
        <view class="top-panel">
          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryParams.keyword"
              class="search-bar"
              radius="18"
              placeholder="工单 / 项目 / 模具 / 零件 / 工序"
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

          <view class="summary-grid">
            <view class="summary-item">
              <text class="summary-value">{{ summary.total }}</text>
              <text class="summary-label">工序</text>
            </view>
            <view class="summary-item">
              <text class="summary-value">{{ summary.running }}</text>
              <text class="summary-label">执行中</text>
            </view>
            <view class="summary-item">
              <text class="summary-value">{{ summary.overdue }}</text>
              <text class="summary-label">逾期</text>
            </view>
          </view>
        </view>
      </template>

      <view class="card section-card">
        <view class="section-head">
          <view>
            <text class="section-title">工序列表</text>
            <text class="section-tip">共 {{ filteredRows.length }} 条</text>
          </view>
        </view>

        <view class="option-list">
          <view
            v-for="(item, index) in displayRows"
            :key="orderKey(item, index)"
            :class="isOverdue(item) ? 'option-card overdue' : 'option-card'"
            @click="openOrderDetail(item)"
          >
            <view class="option-head">
              <view class="option-title-block">
                <text class="option-title">{{ item.gongdanId || item.reference || '-' }}</text>
                <text class="option-subtitle">{{ item.partCode || '-' }} / {{ item.processName || '-' }}</text>
              </view>
              <view :class="displayStatusClass(item)">
                <view class="status-dot"></view>
                <text>{{ displayStatusText(item) }}</text>
              </view>
            </view>
            <view class="option-meta-grid">
              <view class="option-meta-item">
                <text class="meta-label">项目</text>
                <text class="meta-value">{{ item.projectCode || '-' }}</text>
              </view>
              <view class="option-meta-item">
                <text class="meta-label">模具</text>
                <text class="meta-value">{{ item.moldCode || '-' }}</text>
              </view>
              <view class="option-meta-item">
                <text class="meta-label">面别</text>
                <text class="meta-value">{{ item.faceDetail || '-' }}</text>
              </view>
              <view class="option-meta-item">
                <text class="meta-label">设备</text>
                <text class="meta-value">{{ formatEquipment(item) }}</text>
              </view>
              <view class="option-meta-item">
                <text class="meta-label">对应人员</text>
                <text class="meta-value">{{ item.operator || '-' }}</text>
              </view>
              <view class="option-meta-item">
                <text class="meta-label">单位</text>
                <text class="meta-value">{{ item.unit || '-' }}</text>
              </view>
              <view class="option-meta-item">
                <text class="meta-label">是否委外</text>
                <text class="meta-value">{{ item.isOutsourced ? '是' : '否' }}</text>
              </view>
              <view class="option-meta-item">
                <text class="meta-label">计划数</text>
                <text class="meta-value">{{ formatQuantity(item.quantity) }}</text>
              </view>
              <view class="option-meta-item">
                <text class="meta-label">已完成</text>
                <text class="meta-value">{{ formatQuantity(item.quantityCompleted) }}</text>
              </view>
            </view>
            <view class="time-grid">
              <view class="time-item">
                <text class="time-label">计划开始</text>
                <text class="time-value">{{ formatDateTime(item.startTime) }}</text>
              </view>
              <view :class="isOverdue(item) ? 'time-item overdue' : 'time-item'">
                <text class="time-label">计划结束</text>
                <text class="time-value">{{ formatDateTime(item.endTime) }}</text>
              </view>
              <view class="time-item">
                <text class="time-label">实际开始</text>
                <text class="time-value">{{ formatDateTime(item.actualStart) }}</text>
              </view>
              <view class="time-item">
                <text class="time-label">实际结束</text>
                <text class="time-value">{{ formatDateTime(item.actualEnd) }}</text>
              </view>
            </view>
            <view class="progress-bar-row">
              <view class="progress-track">
                <view class="progress-fill" :style="{ width: progressWidth(item.progress) }"></view>
              </view>
              <text class="progress-percent">{{ formatPercent(item.progress) }}</text>
            </view>
            <view class="option-footer">
              <text class="option-entry">{{ optionEntryText(item) }}</text>
              <uni-icons type="right" size="18" color="#2f7df6" />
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
            <text class="popup-title">筛选工序</text>
            <text class="popup-subtitle">按进度状态和交期快速定位</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">状态筛选</text>
          <uni-data-checkbox
            v-model="activeFilter"
            mode="button"
            :localdata="filterOptions"
            selected-color="#2f7df6"
            @change="onFilterChange"
          />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置条件</button>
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
import { API_CODE_SUCCESS } from './constants/app'
import { workReportApi } from './api/work/workReport'
import { authGuard } from './router/guard'
import { useToast } from './hooks/useToast'
import { formatDate } from './utils/index'
import { saveSelectedOrder } from './shared'

const filterTabs = [
  { label: '全部', value: 'all' },
  { label: '未开始', value: 'not_started' },
  { label: '执行中', value: 'running' },
  { label: '3天内到期', value: 'due_3d' },
  { label: '逾期未完成', value: 'overdue' },
  { label: '本月逾期完成', value: 'month_overdue_done' },
  { label: '今日完成', value: 'today_done' },
  { label: '本月完成', value: 'month_done' }
]

const toast = useToast()
const loading = ref(false)
const loaded = ref(false)
const orderRows = ref([])
const displayRows = ref([])
const activeFilter = ref('all')
const filterVisible = ref(false)
const paging = ref(null)
const filterPopup = ref(null)

const queryParams = reactive({
  keyword: ''
})

const PAGE_SIZE = 20

const filterOptions = filterTabs.map((item) => ({ text: item.label, value: item.value }))

const filteredRows = computed(() => {
  const now = new Date()
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)
  const keyword = normalizeText(queryParams.keyword).toLowerCase()

  return orderRows.value.filter((item) => {
    const state = statusState(item)
    const endDate = toDate(item.endTime)
    const actualEnd = toDate(item.actualEnd)
    const completed = isCompletedStatus(state)

    if (keyword) {
      const haystack = [
        item.reference,
        item.gongdanId,
        item.projectCode,
        item.moldCode,
        item.partCode,
        item.processName,
        item.faceDetail,
        item.scheduledResource,
        item.resourceName,
        item.operator
      ]
      const matched = haystack.some((value) => normalizeText(value).toLowerCase().includes(keyword))
      if (!matched) return false
    }

    switch (activeFilter.value) {
      case 'not_started':
        return ['pending', 'scheduled', 'approved', 'canceled', 'sendback'].includes(state)
      case 'running':
        return ['running', 'paused'].includes(state)
      case 'due_3d':
        return Boolean(!completed && endDate && endDate >= now && endDate <= threeDaysLater)
      case 'overdue':
        return Boolean(!completed && endDate && endDate < now)
      case 'month_overdue_done':
        return Boolean(completed && endDate && actualEnd && actualEnd > endDate && isSameMonth(actualEnd, now))
      case 'today_done':
        return Boolean(completed && actualEnd && isSameDay(actualEnd, now))
      case 'month_done':
        return Boolean(completed && actualEnd && isSameMonth(actualEnd, now))
      default:
        return true
    }
  })
})

const summary = computed(() => ({
  total: filteredRows.value.length,
  running: filteredRows.value.filter((item) => ['running', 'paused'].includes(statusState(item))).length,
  overdue: filteredRows.value.filter((item) => isOverdue(item)).length
}))

const activeFilterCount = computed(() => {
  let count = 0
  if (normalizeText(queryParams.keyword)) count += 1
  if (activeFilter.value !== 'all') count += 1
  return count
})

const filterButtonText = computed(() => {
  return activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选'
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

function onFilterChange(event) {
  const value = event?.detail?.value || activeFilter.value
  changeFilter(value)
}

function resetFilter() {
  queryParams.keyword = ''
  changeFilter('all')
  closeFilter()
  refreshList()
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function normalizeText(value) {
  return String(value ?? '').trim()
}

function normalizeNumber(value, fallback = 0) {
  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? numericValue : fallback
}

function normalizeStatus(value) {
  return normalizeText(value).toLowerCase()
}

function normalizeProcessName(value) {
  return normalizeText(value).replace(/-U[0-9A-Fa-f]{8}$/, '')
}

function clampProgress(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, normalizeNumber(value, 0)))
}

function safeJsonParse(value) {
  if (typeof value !== 'string') return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function resolveFaceDetail(row = {}) {
  const candidates = [
    row.faceDetail,
    row.face_detail,
    row.face,
    row.faceName,
    row.face_name,
    row.faceCode,
    row.face_code,
    row.surface,
    row.surfaceName,
    row.surface_name,
    row.faceDetailName,
    row.face_detail_name
  ]
  const direct = candidates.map((item) => normalizeText(item)).find(Boolean)
  if (direct) return direct

  const planObject =
    row.plan && typeof row.plan === 'object'
      ? row.plan
      : safeJsonParse(row.plan) || safeJsonParse(row.plan_json) || safeJsonParse(row.planJson)
  if (planObject && typeof planObject === 'object') {
    const faceCode = normalizeText(planObject.face_code ?? planObject.faceCode)
    const faceName = normalizeText(planObject.face_name ?? planObject.faceName)
    const merged = [faceCode, faceName].filter(Boolean).join(' ').trim()
    if (merged) return merged
  }
  return ''
}

function statusFromLatestReportType(reportType) {
  const normalized = normalizeStatus(reportType)
  return (
    {
      start: 'running',
      progress: 'running',
      pause: 'paused',
      complete: 'pending_quality',
      quality: 'completed',
      sendback: 'sendback',
      cancel: 'canceled',
      canceled: 'canceled',
      outsource: 'outsourced',
      outsourced: 'outsourced'
    }[normalized] || ''
  )
}

function normalizeOrderRow(row = {}) {
  const latestReportType = normalizeStatus(row.latestReportType ?? row.latest_report_type)
  return {
    reference: normalizeText(row.reference ?? row.action_reference),
    gongdanId: normalizeText(row.workOrderNo ?? row.work_order_no ?? row.gongdanId ?? row.gongdan_id),
    projectCode: normalizeText(row.projectCode ?? row.project_code),
    moldCode: normalizeText(row.moldCode ?? row.mold_code),
    partCode: normalizeText(row.partCode ?? row.part_code),
    processName: normalizeProcessName(row.processName ?? row.process_name ?? row.process_label),
    faceDetail: resolveFaceDetail(row),
    unit: normalizeText(row.unit) || '件',
    scheduledResource: normalizeText(row.scheduledResource ?? row.scheduled_resource ?? row.resource),
    resourceName: normalizeText(row.resourceName ?? row.resource_name),
    operator: normalizeText(row.operator ?? row.operatorName ?? row.operator_name),
    operationplanStatus: normalizeStatus(row.operationplanStatus ?? row.operationplan_status ?? row.db_status),
    operationStatus:
      normalizeStatus(row.operationStatus ?? row.operation_status ?? row.business_status ?? row.status) ||
      statusFromLatestReportType(latestReportType),
    latestReportType,
    progress: clampProgress(row.progress, 0, 100),
    quantity: normalizeNumber(row.quantity, 0),
    quantityCompleted: normalizeNumber(row.quantityCompleted ?? row.quantity_completed, 0),
    startTime: row.startTime ?? row.start_time ?? row.startdate ?? null,
    endTime: row.endTime ?? row.end_time ?? row.enddate ?? null,
    actualStart: row.actualStart ?? row.actual_start ?? null,
    actualEnd: row.actualEnd ?? row.actual_end ?? null,
    isOutsourced:
      Boolean(row.isOutsourced ?? row.is_outsourced) || ['outsource', 'outsourced'].includes(latestReportType),
    outsourceId: normalizeText(row.outsourceId ?? row.outsource_id)
  }
}

function orderKey(item, index) {
  return item?.reference || String(index)
}

function toDate(value) {
  if (!value) return null
  const text = normalizeText(value).replace(' ', 'T')
  const dateValue = new Date(text)
  return Number.isNaN(dateValue.getTime()) ? null : dateValue
}

function formatDateTime(value) {
  const dateValue = toDate(value)
  return dateValue ? formatDate(dateValue.getTime(), 'YYYY-MM-DD HH:mm:ss') : '-'
}

function formatPercent(value) {
  return Number.isFinite(Number(value)) ? `${Math.round(Number(value))}%` : '-'
}

function progressWidth(value) {
  return `${clampProgress(value)}%`
}

function formatQuantity(value) {
  return Number.isFinite(Number(value)) ? Number(value) : '-'
}

function formatEquipment(row = {}) {
  return normalizeText(row.scheduledResource || row.resourceName) || '-'
}

function isSameDay(left, right) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  )
}

function isSameMonth(left, right) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth()
}

function statusState(row) {
  if (row.isOutsourced) return 'outsourced'
  if (row.operationStatus) return row.operationStatus
  const operationplanStatusMap = {
    proposed: 'pending',
    approved: 'scheduled',
    confirmed: 'running',
    completed: 'completed',
    closed: 'closed'
  }
  return operationplanStatusMap[row.operationplanStatus] || 'pending'
}

function isCompletedStatus(status) {
  return ['completed', 'closed'].includes(status)
}

function isOverdue(row) {
  const endDate = toDate(row.endTime)
  if (!endDate) return false
  return !isCompletedStatus(statusState(row)) && endDate.getTime() < Date.now()
}

function statusText(status) {
  return (
    {
      outsourced: '委外',
      pending: '待排',
      scheduled: '已排未开工',
      approved: '已批准',
      running: '执行中',
      paused: '暂停中',
      pending_quality: '待质检',
      sendback: '已派回',
      completed: '已完成',
      canceled: '已取消',
      closed: '已关闭'
    }[status] || '待排'
  )
}

function statusTagType(status) {
  if (['running', 'completed', 'closed'].includes(status)) return 'success'
  if (['approved', 'paused', 'pending_quality', 'sendback', 'outsourced'].includes(status)) return 'warning'
  if (status === 'canceled') return 'error'
  return 'default'
}

function displayStatusText(item) {
  const text = statusText(statusState(item))
  return isOverdue(item) ? `逾期 · ${text}` : text
}

function displayStatusType(item) {
  return isOverdue(item) ? 'error' : statusTagType(statusState(item))
}

function displayStatusClass(item) {
  if (isOverdue(item)) return 'status-pill danger'
  const status = statusState(item)
  if (status === 'running') return 'status-pill primary'
  if (['completed', 'closed'].includes(status)) return 'status-pill success'
  if (['pending_quality', 'sendback', 'outsourced'].includes(status)) return 'status-pill warning'
  if (['approved', 'scheduled'].includes(status)) return 'status-pill info'
  if (status === 'paused') return 'status-pill orange'
  if (status === 'canceled') return 'status-pill muted'
  return 'status-pill info'
}

function optionEntryText(item) {
  if (isOverdue(item)) return '逾期工序，点击处理'
  const status = statusState(item)
  if (status === 'pending_quality') return '待质检，点击进入'
  if (['running', 'paused'].includes(status)) return '执行中，点击报工'
  if (['completed', 'closed'].includes(status)) return '已完成，点击查看'
  return '点击查看详情并操作'
}

function openOrderDetail(item) {
  saveSelectedOrder(item)
  uni.navigateTo({ url: '/pages/work-report/order-detail' })
}

async function queryOrders(pageNo = 1, pageSize = PAGE_SIZE) {
  loading.value = true
  try {
    const params = {
      filter: 'all',
      page_size: 1000
    }
    const keyword = normalizeText(queryParams.keyword)
    if (keyword) params.q = keyword

    const rows = await fetchAllDashboardOrders(params)
    if (Array.isArray(rows)) {
      orderRows.value = rows.map((item) => normalizeOrderRow(item))
      const pageRows = filteredRows.value.slice((pageNo - 1) * pageSize, pageNo * pageSize)
      completePaging(pageRows, pageNo * pageSize >= filteredRows.value.length)
      return
    }
    orderRows.value = []
    completePagingError(res.message || '加载失败')
    toast.showErrorToast(res.message || '加载失败')
  } catch (error) {
    orderRows.value = []
    completePagingError(error?.message || '加载失败')
    toast.showErrorToast(error?.message || '加载失败')
  } finally {
    loading.value = false
  }
}

async function fetchAllDashboardOrders(baseParams = {}) {
  const pageSize = Number(baseParams.page_size || baseParams.pageSize || 1000)
  const maxPages = 20
  const rows = []
  for (let page = 1; page <= maxPages; page += 1) {
    const res = await workReportApi.listDashboardOrders({ ...baseParams, page, page_size: pageSize })
    if (res.code !== API_CODE_SUCCESS || !Array.isArray(res.data?.rows)) {
      throw new Error(res.message || '加载失败')
    }
    rows.push(...res.data.rows)
    const total = Number(res.data.total || rows.length)
    if (res.data.rows.length < pageSize || rows.length >= total) break
  }
  return rows
}

function refreshList() {
  if (loading.value) return
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload(true)
    return
  }
  queryOrders()
}

function completePaging(list, noMore) {
  if (paging.value && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(list, noMore)
  } else {
    displayRows.value = list
  }
}

function completePagingError(message) {
  if (paging.value && typeof paging.value.completeByError === 'function') {
    paging.value.completeByError(message)
  }
}

function changeFilter(value) {
  if (activeFilter.value === value) return
  activeFilter.value = value
}

function handleSearch() {
  closeFilter()
  refreshList()
}

onLoad(async () => {
  const ok = await authGuard(['production:procedureWorkReport:list', 'production:workReport:list', 'work:report:list'])
  if (!ok) return
  await nextTick()
  refreshList()
  loaded.value = true
})

onShow(() => {
  if (loaded.value) refreshList()
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: var(--app-bg);
}
.page-paging {
  height: 100%;
}
.top-panel {
  padding: 20rpx 24rpx 16rpx;
  background: var(--app-bg);
}
.query-toolbar,
.section-head,
.option-head,
.option-footer,
.popup-head,
.filter-actions {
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
  border: 2rpx solid var(--app-border);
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
  border: 2rpx solid var(--app-border);
  background: #fff;
  color: var(--app-text-secondary);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 68rpx;
}
.filter-btn.active {
  border-color: #2f7df6;
  background: #eaf2ff;
  color: #2f7df6;
}
.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 16rpx;
}
.summary-item {
  min-width: 0;
  padding: 16rpx 12rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 18rpx;
  background: #fff;
}
.summary-value,
.summary-label {
  display: block;
  text-align: center;
}
.summary-value {
  font-size: 32rpx;
  font-weight: 800;
  color: var(--app-text);
}
.summary-label {
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.card {
  margin: 0 24rpx 20rpx;
  background: var(--app-surface);
  border-radius: 24rpx;
  border: 2rpx solid var(--app-border);
  box-shadow: var(--app-shadow);
}
.section-card {
  padding: 24rpx;
}
.section-head {
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 20rpx;
}
.section-title {
  display: block;
  font-size: 31rpx;
  font-weight: 700;
  color: var(--app-text);
}
.section-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--app-text-muted);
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
  border: 2rpx solid var(--app-border);
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
}
.primary-btn {
  background: var(--app-primary);
  color: #fff;
}
.option-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.option-card {
  position: relative;
  padding: 22rpx 22rpx 18rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 20rpx;
  background: #fff;
  overflow: hidden;
}
.option-card.overdue {
  border-color: #fecaca;
  background: #fff7f7;
}
.option-card.overdue::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 8rpx;
  background: #dc2626;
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
  color: var(--app-text);
  word-break: break-all;
}
.option-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.4;
  color: var(--app-text-secondary);
  word-break: break-all;
}
.status-pill {
  flex-shrink: 0;
  max-width: 220rpx;
  min-height: 42rpx;
  padding: 0 14rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
  background: #64748b;
}
.status-pill text {
  min-width: 0;
  font-size: 21rpx;
  line-height: 1;
  color: #fff;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
.status-pill.danger {
  background: #dc2626;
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
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}
.meta-label,
.meta-value {
  display: block;
  text-align: center;
}
.meta-label {
  font-size: 20rpx;
  color: var(--app-text-muted);
}
.meta-value {
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.25;
  font-weight: 700;
  color: var(--app-text);
  word-break: break-all;
}
.option-progress {
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 14rpx;
}
.progress-info {
  flex: 1;
  min-width: 0;
}
.progress-info.right {
  flex: 0 0 150rpx;
  text-align: right;
}
.progress-info text {
  display: block;
  font-size: 21rpx;
  line-height: 1.35;
  color: var(--app-text-muted);
}
.progress-info text:last-child {
  margin-top: 4rpx;
  font-size: 23rpx;
  font-weight: 700;
  color: var(--app-text-secondary);
}
.deadline-text.overdue {
  color: #dc2626;
  font-weight: 800;
}
.time-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 14rpx;
}
.time-item {
  min-width: 0;
  padding: 12rpx;
  border-radius: 14rpx;
  background: #f8fafc;
  border: 2rpx solid #e5eaf2;
}
.time-item.overdue {
  border-color: #fecaca;
  background: #fff7f7;
}
.time-label,
.time-value {
  display: block;
}
.time-label {
  font-size: 20rpx;
  color: var(--app-text-muted);
}
.time-value {
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.25;
  font-weight: 700;
  color: var(--app-text-secondary);
  word-break: break-all;
}
.time-item.overdue .time-value {
  color: #dc2626;
}
.progress-bar-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 14rpx;
}
.progress-track {
  flex: 1;
  height: 14rpx;
  border-radius: 999rpx;
  background: #e5eaf2;
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: 999rpx;
  background: linear-gradient(90deg, #2f7df6, #16a34a);
}
.progress-percent {
  width: 78rpx;
  text-align: right;
  color: var(--app-text-secondary);
  font-size: 22rpx;
  font-weight: 800;
}
.option-footer {
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 2rpx solid var(--app-border);
}
.option-entry {
  flex: 1;
  min-width: 0;
  font-size: 22rpx;
  color: var(--app-primary);
  font-weight: 600;
}
.popup-panel {
  max-height: 82vh;
  box-sizing: border-box;
  padding: 28rpx 24rpx calc(28rpx + env(safe-area-inset-bottom));
  overflow-y: auto;
  border-radius: 28rpx 28rpx 0 0;
  background: var(--app-surface);
}
.popup-head {
  justify-content: space-between;
  gap: 16rpx;
}
.popup-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: var(--app-text);
}
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: var(--app-text-muted);
}
.popup-close {
  flex-shrink: 0;
  width: 64rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--app-surface-soft);
}
.field-block {
  margin-top: 24rpx;
}
.label {
  display: block;
  margin-bottom: 14rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--app-text-secondary);
}
.filter-actions {
  gap: 16rpx;
  margin-top: 28rpx;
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

.summary-grid {
  gap: 0;
}

.summary-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 12rpx;
}

.summary-grid > *:nth-child(n + 4) {
  margin-top: 12rpx;
}

.section-head {
  gap: 0;
}

.section-head > * + * {
  margin-left: 16rpx;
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
.option-progress {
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

.option-progress > * + * {
  margin-left: 16rpx;
}

.time-grid {
  gap: 0;
}

.time-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 10rpx;
}

.time-grid > *:nth-child(n + 3) {
  margin-top: 10rpx;
}

.progress-bar-row {
  gap: 0;
}

.progress-bar-row > * + * {
  margin-left: 14rpx;
}

.popup-head {
  gap: 0;
}

.popup-head > * + * {
  margin-left: 16rpx;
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
/* #endif */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
