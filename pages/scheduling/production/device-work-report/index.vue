<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleResources"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="12"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多设备"
      loading-more-default-text="上拉加载更多设备"
      @query="queryResources"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 生产现场</text>
            <text class="page-title">设备报工</text>
            <text class="page-subtitle">查看设备资源、当日报工明细和班组预警</text>
          </view>
          <view class="summary-badge">
            <text>{{ resources.length }}</text>
            <text>设备</text>
          </view>
        </view>

        <view class="stats-grid">
          <view><text>在用设备</text><text>{{ activeCount }}</text></view>
          <view><text>有人员</text><text>{{ staffedCount }}</text></view>
          <view><text>未配员</text><text>{{ unstaffedCount }}</text></view>
          <view><text>类别数</text><text>{{ categoryCount }}</text></view>
        </view>

        <view class="search-card">
          <uni-easyinput
            v-model="searchText"
            placeholder="搜索设备编号 / 类别 / 工人"
            :input-border="false"
            :styles="inputStyles"
            @confirm="reloadRows"
          />
          <button class="icon-btn" :disabled="loading" @click="reloadData">
            <uni-icons type="refresh" size="18" color="#2563eb" />
          </button>
        </view>

        <view class="filter-card">
          <uni-data-select v-model="statusFilter" :localdata="statusOptions" :clear="false" @change="reloadRows" />
          <uni-data-select v-model="workerFilter" :localdata="workerOptions" :clear="false" @change="reloadRows" />
        </view>
      </view>

      <view v-if="loading" class="state-card">
        <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
        <text class="empty-title">正在加载设备资源</text>
        <text class="empty-desc">同步设备、班组和报工基础信息</text>
      </view>

      <view v-else-if="loaded && !filteredResources.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无设备资源</text>
        <text class="empty-desc">请调整筛选条件或稍后刷新</text>
      </view>

      <view
        v-for="item in visibleResources"
        :key="item.resource_id"
        class="resource-card"
        @click="openReport(item)"
      >
        <view class="resource-head">
          <view class="resource-main">
            <text class="resource-title">{{ displayText(item.resource_name || item.resource_id, '未命名设备') }}</text>
            <text class="resource-subtitle">{{ displayText(item.category, '未分类') }} / {{ displayText(item.description, '暂无描述') }}</text>
          </view>
          <view :class="['status-badge', machineStatusClass(item.machine_status)]">{{ displayText(item.machine_status, '未知') }}</view>
        </view>

        <view class="metric-grid">
          <view><text>当前人员</text><text>{{ displayText(item.current_worker_name, '未配员') }}</text></view>
          <view><text>人员数</text><text>{{ item.current_worker_count || 0 }}</text></view>
          <view><text>工号</text><text>{{ workerCodes(item) }}</text></view>
        </view>

        <view class="card-footer">
          <text>{{ displayText(item.resource_id) }}</text>
          <view class="link-text">
            <text>查看报工</text>
            <uni-icons type="right" size="14" color="#2563eb" />
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="reportPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(report.resource_name || currentResource.resource_id, '设备') }} 报工</text>
            <text class="popup-subtitle">{{ displayText(report.category, '未分类') }} / {{ displayText(report.machine_status, '-') }}</text>
          </view>
          <button class="popup-close" @click="closeReport">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="date-row">
          <uni-datetime-picker v-model="reportDate" type="date" :clear-icon="false" @change="loadReport" />
          <button class="date-btn" :disabled="reportLoading" @click="loadReport">刷新</button>
        </view>

        <view v-if="reportLoading" class="inline-state">报工记录加载中...</view>
        <template v-else>
          <view class="report-summary">
            <view><text>完成数量</text><text>{{ numberText(report.completed_quantity) }}</text></view>
            <view><text>完成工序</text><text>{{ numberText(report.completed_operation_count) }}</text></view>
            <view><text>完工零件</text><text>{{ numberText(report.completed_part_count) }}</text></view>
            <view><text>运行工时</text><text>{{ hourText(report.runtime_hours) }}</text></view>
          </view>

          <view class="worker-card">
            <view class="section-head">
              <text>当前班组</text>
              <text :class="['warning-chip', warningCount ? 'warn' : 'ok']">{{ warningCount ? `${warningCount} 预警` : '正常' }}</text>
            </view>
            <view v-if="currentWorkers.length" class="worker-list">
              <text v-for="worker in currentWorkers" :key="worker.worker_code || worker.worker_name">
                {{ displayText(worker.worker_name || worker.worker_code) }}
              </text>
            </view>
            <view v-else class="inline-empty">暂无当前班组人员</view>
          </view>

          <view class="report-list">
            <view class="section-head">
              <text>报工明细</text>
              <text>{{ reportRows.length }} 条</text>
            </view>
            <view v-if="!reportRows.length" class="inline-empty">暂无当日报工记录</view>
            <view v-for="row in reportRows" :key="row.id || row.order_ref" class="report-row">
              <view class="report-row-head">
                <view>
                  <text>{{ displayText(row.operation_name || row.order_ref, '未命名工序') }}</text>
                  <text>{{ displayText(row.gongdan_id || row.order_ref, '未关联工单') }}</text>
                </view>
                <text :class="['report-type', reportTypeClass(row.report_type)]">{{ reportTypeText(row.report_type) }}</text>
              </view>
              <view class="report-meta">
                <view><text>报工时间</text><text>{{ dateText(row.report_time) }}</text></view>
                <view><text>工时</text><text>{{ hourText(row.actual_hours) }}</text></view>
                <view><text>完成</text><text>{{ numberText(row.quantity_completed) }}/{{ numberText(row.order_quantity) }}</text></view>
                <view><text>操作员</text><text>{{ displayText(row.operator) }}</text></view>
              </view>
              <text v-if="row.remark" class="remark-text">{{ row.remark }}</text>
            </view>
          </view>
        </template>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { deviceWorkReportApi } from '../../api/scheduling/deviceWorkReport'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const reportPopup = ref(null)

const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const resources = ref([])
const visibleResources = ref([])
const searchText = ref('')
const statusFilter = ref('all')
const workerFilter = ref('all')
const currentResource = ref({})
const report = ref({})
const reportRows = ref([])
const reportLoading = ref(false)
const reportDate = ref(todayText())

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}

const statusOptions = [
  { text: '全部状态', value: 'all' },
  { text: '在用', value: 'active' },
  { text: '停用', value: 'inactive' },
  { text: '其他', value: 'other' },
]

const workerOptions = [
  { text: '全部人员', value: 'all' },
  { text: '已配员', value: 'staffed' },
  { text: '未配员', value: 'unstaffed' },
]

const activeCount = computed(() => resources.value.filter((item) => isActiveStatus(item.machine_status)).length)
const staffedCount = computed(() => resources.value.filter((item) => Number(item.current_worker_count || 0) > 0).length)
const unstaffedCount = computed(() => Math.max(resources.value.length - staffedCount.value, 0))
const categoryCount = computed(() => new Set(resources.value.map((item) => displayText(item.category, '')).filter(Boolean)).size)
const currentWorkers = computed(() => Array.isArray(report.value.current_workers) ? report.value.current_workers : [])
const warningCount = computed(() => Number(report.value.worker_warning_summary?.warning_count || 0))

const filteredResources = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return resources.value.filter((item) => {
    if (statusFilter.value !== 'all' && statusBucket(item.machine_status) !== statusFilter.value) return false
    if (workerFilter.value === 'staffed' && Number(item.current_worker_count || 0) <= 0) return false
    if (workerFilter.value === 'unstaffed' && Number(item.current_worker_count || 0) > 0) return false
    if (!keyword) return true
    return [
      item.resource_id,
      item.resource_name,
      item.description,
      item.category,
      item.machine_status,
      item.current_worker_name,
      ...(Array.isArray(item.current_worker_codes) ? item.current_worker_codes : []),
    ].some((value) => String(value || '').toLowerCase().includes(keyword))
  })
})

function todayText() {
  const date = new Date()
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function numberText(value) {
  const number = Number(value)
  return Number.isFinite(number) ? String(number) : '0'
}

function hourText(value) {
  const number = Number(value)
  return Number.isFinite(number) ? `${number.toFixed(number >= 10 ? 0 : 1)}h` : '-'
}

function dateText(value) {
  const text = String(value || '').trim()
  if (!text) return '-'
  return text.replace('T', ' ').replace(/\.\d+/, '').slice(0, 16)
}

function isActiveStatus(value) {
  const text = String(value || '').trim()
  return text === '在用' || /active|enabled|running/i.test(text)
}

function statusBucket(value) {
  const text = String(value || '').trim()
  if (isActiveStatus(text)) return 'active'
  if (text === '停用' || /inactive|disabled|stopped/i.test(text)) return 'inactive'
  return 'other'
}

function machineStatusClass(value) {
  return statusBucket(value)
}

function workerCodes(item = {}) {
  const codes = Array.isArray(item.current_worker_codes) ? item.current_worker_codes.filter(Boolean) : []
  return codes.length ? codes.join('、') : '-'
}

function reportTypeText(type) {
  const map = {
    start: '开工',
    progress: '进度',
    complete: '完工',
    pause: '暂停',
    resume: '复工',
  }
  return map[type] || displayText(type, '报工')
}

function reportTypeClass(type) {
  return ['start', 'progress', 'complete', 'pause', 'resume'].includes(type) ? type : 'default'
}

function completePaging(pageNo, pageSize) {
  const list = filteredResources.value
  const start = (pageNo - 1) * pageSize
  const pageRows = list.slice(start, start + pageSize)
  paging.value?.completeByTotal(pageRows, list.length)
}

async function queryResources(pageNo = 1, pageSize = 12) {
  if (!loaded.value) {
    await loadResources()
  }
  completePaging(pageNo, pageSize)
}

async function loadResources() {
  loading.value = true
  try {
    const response = await deviceWorkReportApi.resources()
    if (response.code !== API_CODE_SUCCESS) {
      uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
    }
    resources.value = Array.isArray(response.data?.rows) ? response.data.rows : []
    loaded.value = true
  } finally {
    loading.value = false
  }
}

function reloadRows() {
  paging.value?.reload()
}

async function reloadData() {
  loaded.value = false
  resources.value = []
  await loadResources()
  reloadRows()
}

async function openReport(item) {
  currentResource.value = item || {}
  report.value = {}
  reportRows.value = []
  reportDate.value = todayText()
  reportPopup.value?.open()
  await loadReport()
}

function closeReport() {
  reportPopup.value?.close()
}

async function loadReport() {
  const resourceId = currentResource.value?.resource_id
  if (!resourceId) return
  reportLoading.value = true
  try {
    const response = await deviceWorkReportApi.detail({
      resource_id: resourceId,
      date: reportDate.value,
    })
    if (response.code !== API_CODE_SUCCESS) {
      uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
    }
    report.value = response.data || {}
    reportRows.value = Array.isArray(report.value.rows) ? report.value.rows : []
  } finally {
    reportLoading.value = false
  }
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:deviceWorkReport:list', 'scheduling:workReport:list', 'scheduling:machine:list'])
  if (initialized.value) {
    paging.value?.reload()
  }
})

onShow(() => {
  if (initialized.value && !loaded.value) {
    paging.value?.reload()
  }
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 10rpx; }
.summary-card,.search-card,.filter-card,.resource-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:800; }
.page-title { display:block; margin-top:8rpx; color:#0f172a; font-size:36rpx; line-height:1.2; font-weight:900; }
.page-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:24rpx; line-height:1.45; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eff6ff; color:#2563eb; display:flex; flex-direction:column; align-items:center; justify-content:center; font-weight:900; }
.summary-badge text:first-child { font-size:34rpx; line-height:1; }
.summary-badge text:last-child { margin-top:6rpx; font-size:20rpx; }
.stats-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:12rpx; }
.stats-grid view { min-width:0; padding:16rpx 8rpx; background:#fff; border:2rpx solid #e2e8f0; border-radius:18rpx; text-align:center; }
.stats-grid text { display:block; }
.stats-grid text:first-child { color:#64748b; font-size:20rpx; }
.stats-grid text:last-child { margin-top:8rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.search-card { margin-top:18rpx; padding:12rpx; display:flex; align-items:center; gap:12rpx; }
.search-card :deep(.uni-easyinput) { flex:1; min-width:0; }
.icon-btn,.popup-close { border:0; padding:0; margin:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.icon-btn { width:72rpx; height:72rpx; border-radius:18rpx; background:#eff6ff; }
.filter-card { margin-top:14rpx; padding:12rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.filter-card :deep(.uni-select) { border-color:#dbe5f1; border-radius:16rpx; }
.state-card { margin:24rpx; padding:60rpx 24rpx; display:flex; flex-direction:column; align-items:center; text-align:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.resource-card { margin:18rpx 24rpx 0; padding:22rpx; }
.resource-head { display:flex; align-items:center; gap:16rpx; }
.resource-main { flex:1; min-width:0; }
.resource-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.resource-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-badge { flex:none; padding:8rpx 14rpx; border-radius:999rpx; font-size:22rpx; font-weight:900; }
.status-badge.active { color:#047857; background:#d1fae5; }
.status-badge.inactive { color:#be123c; background:#ffe4e6; }
.status-badge.other { color:#64748b; background:#f1f5f9; }
.metric-grid { margin-top:18rpx; display:flex; align-items:stretch; width:100%; }
.metric-grid view { flex:10 1 0; width:0; min-width:0; padding:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; box-sizing:border-box; }
.metric-grid view + view { margin-left:12rpx; }
.metric-grid view:first-child { flex-grow:13; }
.metric-grid view:nth-child(2) { flex-grow:7; }
.metric-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-grid text:first-child { color:#64748b; font-size:20rpx; }
.metric-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.card-footer { margin-top:16rpx; display:flex; align-items:center; justify-content:space-between; gap:16rpx; color:#64748b; font-size:22rpx; }
.link-text { display:flex; align-items:center; gap:4rpx; color:#2563eb; font-weight:800; }
.popup-panel { max-height:82vh; padding:24rpx; border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow-y:auto; }
.popup-head,.section-head { display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.popup-head { padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.popup-close { width:64rpx; height:64rpx; border-radius:999rpx; background:#f8fafc; }
.date-row { margin-top:18rpx; display:grid; grid-template-columns:1fr 132rpx; gap:12rpx; align-items:center; }
.date-row :deep(.uni-date-x) { border-color:#dbe5f1; border-radius:16rpx; }
.date-btn { height:72rpx; border:0; border-radius:16rpx; background:#2563eb; color:#fff; font-size:24rpx; font-weight:900; }
.inline-state,.inline-empty { padding:36rpx 20rpx; color:#64748b; text-align:center; font-size:24rpx; }
.report-summary { margin-top:18rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:12rpx; }
.report-summary view { min-width:0; padding:16rpx 8rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; text-align:center; }
.report-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.report-summary text:first-child { color:#64748b; font-size:20rpx; }
.report-summary text:last-child { margin-top:6rpx; color:#0f172a; font-size:26rpx; font-weight:900; }
.worker-card,.report-list { margin-top:18rpx; padding:18rpx; background:#fff; border:2rpx solid #dbe5f1; border-radius:18rpx; }
.section-head > text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.section-head > text:last-child { color:#64748b; font-size:22rpx; }
.warning-chip { padding:6rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.warning-chip.ok { color:#047857; background:#d1fae5; }
.warning-chip.warn { color:#b45309; background:#fef3c7; }
.worker-list { margin-top:14rpx; display:flex; flex-wrap:wrap; gap:10rpx; }
.worker-list text { padding:8rpx 14rpx; border-radius:999rpx; color:#2563eb; background:#eff6ff; font-size:22rpx; font-weight:800; }
.report-row { margin-top:14rpx; padding:18rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.report-row-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.report-row-head view { flex:1; min-width:0; }
.report-row-head view text { display:block; }
.report-row-head view text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; word-break:break-all; }
.report-row-head view text:last-child { margin-top:4rpx; color:#64748b; font-size:22rpx; }
.report-type { flex:none; padding:6rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; color:#2563eb; background:#dbeafe; }
.report-type.complete { color:#047857; background:#d1fae5; }
.report-type.pause { color:#b45309; background:#fef3c7; }
.report-meta { margin-top:14rpx; display:grid; grid-template-columns:1.2fr .7fr .9fr 1fr; gap:10rpx; }
.report-meta view { min-width:0; }
.report-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.report-meta text:first-child { color:#94a3b8; font-size:19rpx; }
.report-meta text:last-child { margin-top:4rpx; color:#334155; font-size:21rpx; font-weight:800; }
.remark-text { display:block; margin-top:12rpx; padding:12rpx; background:#fff; border-radius:12rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.page-bottom-space { height:34rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
