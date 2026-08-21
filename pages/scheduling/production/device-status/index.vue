<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleRows"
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
      @query="queryRows"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 生产现场</text>
            <text class="page-title">设备状态</text>
            <text class="page-subtitle">同步设备运行状态、当前加工零件和产出历史</text>
          </view>
          <view class="summary-badge">
            <text>{{ summary.total || rowsCount }}</text>
            <text>设备</text>
          </view>
        </view>

        <view class="stats-grid">
          <view><text>生产中</text><text>{{ summary.running || 0 }}</text></view>
          <view><text>已暂停</text><text>{{ summary.paused || 0 }}</text></view>
          <view><text>完成</text><text>{{ summary.success || 0 }}</text></view>
          <view><text>异常</text><text>{{ failedCount }}</text></view>
        </view>

        <view class="search-card">
          <uni-easyinput
            v-model="searchText"
            placeholder="搜索设备编号 / 类别 / 零件"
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
          <uni-data-select v-model="sourceFilter" :localdata="sourceOptions" :clear="false" @change="changeSource" />
        </view>

        <view class="sync-card">
          <view>
            <text>更新时间</text>
            <text>{{ dateText(updatedAt) }}</text>
          </view>
          <view>
            <text>数据来源</text>
            <text>{{ sourceText(dataSource) }}</text>
          </view>
          <view>
            <text>自动同步</text>
            <text>{{ autoSyncText }}</text>
          </view>
        </view>

        <view class="auto-report-card">
          <view class="section-head">
            <view>
              <text>自动报工</text>
              <text>{{ autoReportStatusText }}</text>
            </view>
            <button class="small-btn" :disabled="loading" @click="reloadData">{{ requestSource === 'device_event' ? '执行同步' : '刷新自动报工' }}</button>
          </view>

          <view v-if="syncErrorText" class="warning-box">{{ syncErrorText }}</view>

          <view class="auto-toolbar">
            <uni-data-select v-model="requestSource" :localdata="sourceOptions" :clear="false" />
            <uni-easyinput
              v-model="inputPath"
              placeholder="CSV 路径，不填则使用默认路径"
              :input-border="false"
              :styles="inputStyles"
              @confirm="reloadData"
            />
          </view>

          <view class="auto-stats">
            <view><text>CSV 状态</text><text>{{ csvStatusText }}</text></view>
            <view><text>上次启动</text><text>{{ dateText(syncStatus.last_started_at) }}</text></view>
            <view><text>上次完成</text><text>{{ dateText(syncStatus.last_finished_at) }}</text></view>
            <view><text>本次导入事件</text><text>{{ numberText(autoReportMeta.importedRawEvents) }}</text></view>
          </view>

          <view class="auto-meta">
            <view><text>当前来源</text><text>{{ sourceText(dataSource) }}</text></view>
            <view><text>CSV 路径</text><text>{{ displayCsvPath }}</text></view>
            <view><text>文件名</text><text>{{ displayText(autoReportMeta.sourceFile) }}</text></view>
            <view><text>触发原因</text><text>{{ displayTriggerReason }}</text></view>
          </view>

          <view class="auto-stats summary">
            <view><text>动作总数</text><text>{{ autoReportSummary.total }}</text></view>
            <view><text>执行成功</text><text>{{ autoReportSummary.executed }}</text></view>
            <view><text>跳过/重复</text><text>{{ autoReportSummary.skipped + autoReportSummary.duplicate }}</text></view>
            <view><text>失败</text><text>{{ autoReportSummary.failed }}</text></view>
          </view>

          <view v-if="!autoReportRowsCount" class="inline-state compact">暂无自动报工动作</view>
          <view v-else class="auto-list">
            <view v-for="row in autoReportRows" :key="row.event_hash || `${row.resource_id}-${row.order_ref}-${row.action}`" class="auto-row">
              <view>
                <text>{{ displayText(row.resource_id) }} / {{ displayText(row.order_ref) }}</text>
                <text>{{ shortHash(row.event_hash) }}</text>
              </view>
              <view>
                <text :class="['auto-pill', autoReportActionClass(row.action)]">{{ autoReportActionText(row.action) }}</text>
                <text :class="['auto-pill', autoReportResultClass(row.result)]">{{ autoReportResultText(row.result) }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>

      <view v-if="loading" class="state-card">
        <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
        <text class="empty-title">正在同步设备状态</text>
        <text class="empty-desc">从排产服务加载设备实时状态和产出数据</text>
      </view>

      <view v-else-if="loaded && !filteredRowsCount" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无设备状态</text>
        <text class="empty-desc">请调整筛选条件或稍后刷新</text>
      </view>

      <view v-for="item in visibleRows" :key="item.resource_id" class="device-card" @click="openHistory(item)">
        <view class="device-head">
          <view class="device-main">
            <text class="device-title">{{ displayText(item.resource_id, '未命名设备') }}</text>
            <text class="device-subtitle">{{ displayText(item.category, '未分类') }} / {{ displayText(item.description, '暂无描述') }}</text>
          </view>
          <view :class="['runtime-badge', runtimeClass(item)]">{{ runtimeText(item) }}</view>
        </view>

        <view class="metric-grid">
          <view><text>基础状态</text><text>{{ displayText(item.machine_status, '-') }}</text></view>
          <view><text>加工数量</text><text>{{ numberText(item.easy_part_count) }}</text></view>
          <view><text>已加工</text><text>{{ hourText(item.current_processed_hours) }}</text></view>
        </view>

        <view class="part-box">
          <text>{{ displayText(item.part_name, '暂无当前加工零件') }}</text>
          <text>{{ dateText(item.process_start_time) }} ~ {{ dateText(item.estimated_end_time) }}</text>
        </view>

        <view class="card-footer">
          <text>上报 {{ dateText(item.updated_at || item.device_time || item.server_time) }}</text>
          <view class="link-text">
            <text>产出历史</text>
            <uni-icons type="right" size="14" color="#2563eb" />
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="historyPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(currentDevice.resource_id, '设备') }} 产出历史</text>
            <text class="popup-subtitle">累计产出 {{ numberText(history.total_quantity) }} / {{ historySourceText }}</text>
          </view>
          <button class="popup-close" @click="closeHistory">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="history-filter">
          <uni-data-select v-model="historyGroupBy" :localdata="historyGroupOptions" :clear="false" @change="loadHistory" />
          <uni-datetime-picker v-model="historyRange" type="daterange" :clear-icon="true" @change="loadHistory" />
        </view>

        <view v-if="historyLoading" class="inline-state">产出历史加载中...</view>
        <view v-else-if="!historyRowsCount" class="inline-state">暂无产出历史</view>
        <view v-else class="history-list">
          <view v-for="row in historyRows" :key="row.time" class="history-row">
            <view>
              <text>{{ historyTimeText(row.time) }}</text>
              <text>{{ row.time }}</text>
            </view>
            <text>{{ numberText(row.quantity) }}</text>
          </view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { deviceRuntimeApi } from '../../api/scheduling/deviceRuntime'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const historyPopup = ref(null)

const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const rows = ref([])
const visibleRows = ref([])
const summary = ref({})
const syncStatus = ref({})
const autoReportSummary = ref({ total: 0, executed: 0, skipped: 0, duplicate: 0, failed: 0 })
const autoReportRows = ref([])
const autoReportMeta = ref({ csvPath: '', sourceFile: '', importedRawEvents: 0 })
const updatedAt = ref('')
const dataSource = ref('database')
const requestSource = ref('database')
const inputPath = ref('')
const searchText = ref('')
const statusFilter = ref('all')
const sourceFilter = ref('database')
const currentDevice = ref({})
const history = ref({})
const historyRows = ref([])
const historyLoading = ref(false)
const historyGroupBy = ref('day')
const historyRange = ref([])

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}

const statusOptions = [
  { text: '全部状态', value: 'all' },
  { text: '生产中', value: 'running' },
  { text: '已暂停', value: 'paused' },
  { text: '待生产', value: 'scheduled' },
  { text: '生产完成', value: 'success' },
  { text: '生产失败', value: 'failed' },
  { text: '未上报', value: 'unknown' },
]

const sourceOptions = [
  { text: '数据库', value: 'database' },
  { text: '快照', value: 'snapshot' },
  { text: '同步设备事件', value: 'device_event' },
]

const historyGroupOptions = [
  { text: '按天', value: 'day' },
  { text: '按小时', value: 'hour' },
]

const failedCount = computed(() => summary.value.failed || summary.value.failure || 0)
const rowsCount = computed(() => safeRows(rows.value).length)
const autoReportRowsCount = computed(() => safeRows(autoReportRows.value).length)
const historyRowsCount = computed(() => safeRows(historyRows.value).length)
const autoSyncText = computed(() => syncStatus.value?.enabled === false ? '关闭' : '开启')
const historySourceText = computed(() => sourceText(history.value?.source))
const syncRunning = computed(() => Boolean(syncStatus.value?.running))
const syncErrorText = computed(() => String(syncStatus.value?.last_error || '').trim())
const csvStatusText = computed(() => {
  if (syncRunning.value) return '同步中'
  if (!syncStatus.value?.csv_exists) return '未找到文件'
  if (syncStatus.value?.csv_changed) return '有新文件'
  return '无新变更'
})
const autoReportStatusText = computed(() => {
  if (syncRunning.value) return '后台执行中'
  if (autoReportSummary.value.failed > 0) return '有失败'
  if (autoReportSummary.value.executed > 0) return '有新报工'
  return '无新动作'
})
const displayCsvPath = computed(() => {
  const rawPath = String(autoReportMeta.value.csvPath || syncStatus.value?.csv_path || syncStatus.value?.last_csv_path || '').trim()
  if (!rawPath) return '-'
  const normalized = rawPath.replace(/\\/g, '/')
  return normalized.split('/').filter(Boolean).pop() || rawPath
})
const displayTriggerReason = computed(() => {
  const rawReason = String(syncStatus.value?.last_trigger_reason || '').trim().toLowerCase()
  return {
    poll: '页面轮询自动检查',
    auto: '后台自动同步',
    manual_switch: '手动切换数据源',
    manual: '手动触发同步',
  }[rawReason] || (rawReason ? rawReason : '-')
})

const filteredRows = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return safeRows(rows.value).filter((row) => {
    const statusOk = statusFilter.value === 'all' || normalizedRuntime(row) === statusFilter.value
    if (!statusOk) return false
    if (!keyword) return true
    return [
      row.resource_id,
      row.category,
      row.description,
      row.machine_status,
      row.runtime_status,
      row.part_name,
    ].some((value) => String(value || '').toLowerCase().includes(keyword))
  })
})
const filteredRowsCount = computed(() => safeRows(filteredRows.value).length)

function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function safeRows(value) {
  return Array.isArray(value) ? value : []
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

function historyTimeText(value) {
  const text = String(value || '')
  return historyGroupBy.value === 'hour' ? text.slice(5, 16) : text.slice(5, 10)
}

function normalizedRuntime(row = {}) {
  const status = String(row.result_code || row.runtime_status || '').toLowerCase()
  if (status.includes('running') || status.includes('生产中')) return 'running'
  if (status.includes('paused') || status.includes('暂停')) return 'paused'
  if (status.includes('scheduled') || status.includes('待生产')) return 'scheduled'
  if (status.includes('success') || status.includes('完成')) return 'success'
  if (status.includes('failed') || status.includes('失败')) return 'failed'
  return 'unknown'
}

function runtimeText(row = {}) {
  const map = {
    running: '生产中',
    paused: '已暂停',
    scheduled: '待生产',
    success: '生产完成',
    failed: '生产失败',
    unknown: '未上报',
  }
  return map[normalizedRuntime(row)] || displayText(row.runtime_status)
}

function runtimeClass(row = {}) {
  return normalizedRuntime(row)
}

function sourceText(value) {
  const map = {
    database: '数据库',
    snapshot: '快照',
    device_event: '设备事件',
    device_output_history: '设备产出',
    operationplan: '排产计划',
  }
  return map[value] || displayText(value)
}

function resetAutoReportPayload(data = {}) {
  const autoReport = data.auto_report && typeof data.auto_report === 'object' ? data.auto_report : {}
  const summaryPayload = autoReport.summary && typeof autoReport.summary === 'object' ? autoReport.summary : {}
  autoReportSummary.value = {
    total: Number(summaryPayload.total || 0),
    executed: Number(summaryPayload.executed || 0),
    skipped: Number(summaryPayload.skipped || 0),
    duplicate: Number(summaryPayload.duplicate || 0),
    failed: Number(summaryPayload.failed || 0),
  }
  autoReportRows.value = Array.isArray(autoReport.rows) ? autoReport.rows : []
  autoReportMeta.value = {
    csvPath: data.csv_path || data.sync_status?.csv_path || data.sync_status?.last_csv_path || '',
    sourceFile: data.source_file || '',
    importedRawEvents: Number(data.imported_raw_events || 0),
  }
}

function shortHash(value) {
  const text = String(value || '').trim()
  return text ? text.slice(0, 10) : '-'
}

function autoReportActionText(action) {
  return { start: '开工', progress: '进度', pause: '暂停', complete: '完工' }[action] || displayText(action)
}

function autoReportResultText(result) {
  return { executed: '执行成功', skipped: '已跳过', duplicate: '重复', failed: '失败' }[result] || displayText(result)
}

function autoReportActionClass(action) {
  return { start: 'blue', progress: 'orange', pause: 'orange', complete: 'green' }[action] || 'default'
}

function autoReportResultClass(result) {
  return { executed: 'green', skipped: 'orange', duplicate: 'default', failed: 'red' }[result] || 'default'
}

function completePaging(pageNo, pageSize) {
  const list = safeRows(filteredRows.value)
  const start = (pageNo - 1) * pageSize
  const pageRows = list.slice(start, start + pageSize)
  paging.value?.completeByTotal(pageRows, list.length)
}

async function queryRows(pageNo = 1, pageSize = 12) {
  if (!loaded.value) {
    await loadData()
  }
  completePaging(pageNo, pageSize)
}

async function loadData() {
  loading.value = true
  try {
    const params = { auto_sync: '1' }
    const selectedSource = requestSource.value || sourceFilter.value
    if (selectedSource && selectedSource !== 'database') params.source = selectedSource
    if (inputPath.value) params.input = inputPath.value
    const response = await deviceRuntimeApi.status(params)
    if (response.code !== API_CODE_SUCCESS) {
      uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
    }
    const data = response.data || {}
    rows.value = Array.isArray(data.rows) ? data.rows : []
    summary.value = data.summary || {}
    syncStatus.value = data.sync_status || {}
    resetAutoReportPayload(data)
    updatedAt.value = data.updated_at || data.snapshot_generated_at || ''
    dataSource.value = data.source || selectedSource || sourceFilter.value
    sourceFilter.value = dataSource.value || sourceFilter.value
    loaded.value = true
  } finally {
    loading.value = false
  }
}

function reloadRows() {
  paging.value?.reload()
}

function changeSource(value) {
  requestSource.value = value || 'database'
  reloadData()
}

async function reloadData() {
  loaded.value = false
  rows.value = []
  await loadData()
  reloadRows()
}

async function openHistory(item) {
  currentDevice.value = item || {}
  historyRange.value = []
  historyGroupBy.value = 'day'
  historyPopup.value?.open()
  await loadHistory()
}

function closeHistory() {
  historyPopup.value?.close()
}

async function loadHistory() {
  const resourceId = currentDevice.value?.resource_id
  if (!resourceId) return
  historyLoading.value = true
  try {
    const [start, end] = Array.isArray(historyRange.value) ? historyRange.value : []
    const response = await deviceRuntimeApi.outputHistory({
      resource_id: resourceId,
      start,
      end,
      group_by: historyGroupBy.value,
    })
    if (response.code !== API_CODE_SUCCESS) {
      uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
    }
    history.value = response.data || {}
    historyRows.value = Array.isArray(history.value.trend) ? history.value.trend : []
  } finally {
    historyLoading.value = false
  }
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:deviceRuntime:list', 'scheduling:deviceStatus:list', 'scheduling:machine:list'])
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
.summary-card,.search-card,.filter-card,.sync-card,.auto-report-card,.device-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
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
.sync-card { margin-top:14rpx; padding:16rpx; display:grid; grid-template-columns:1.2fr .8fr .7fr; gap:12rpx; }
.sync-card text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sync-card text:first-child { color:#64748b; font-size:20rpx; }
.sync-card text:last-child { margin-top:6rpx; color:#0f172a; font-size:22rpx; font-weight:800; }
.auto-report-card { margin-top:14rpx; padding:18rpx; }
.section-head { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.section-head view { min-width:0; }
.section-head text { display:block; }
.section-head text:first-child { color:#0f172a; font-size:27rpx; font-weight:900; }
.section-head text:last-child { margin-top:5rpx; color:#64748b; font-size:21rpx; }
.small-btn { flex:none; height:52rpx; min-height:52rpx; margin:0; padding:0 18rpx; border:0; border-radius:14rpx; background:#2563eb; color:#fff; font-size:21rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.small-btn[disabled] { opacity:.58; }
.warning-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fffbeb; color:#b45309; font-size:22rpx; line-height:1.45; }
.auto-toolbar { margin-top:16rpx; display:grid; grid-template-columns:210rpx 1fr; gap:12rpx; align-items:center; }
.auto-toolbar :deep(.uni-select) { border-color:#dbe5f1; border-radius:16rpx; }
.auto-stats { margin-top:14rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.auto-stats.summary { grid-template-columns:repeat(4,1fr); }
.auto-stats view,.auto-meta view { min-width:0; padding:12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; box-sizing:border-box; }
.auto-stats text,.auto-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.auto-stats text:first-child,.auto-meta text:first-child { color:#64748b; font-size:19rpx; font-weight:800; }
.auto-stats text:last-child,.auto-meta text:last-child { margin-top:6rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.auto-meta { margin-top:12rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.inline-state.compact { padding:26rpx 10rpx; font-size:22rpx; }
.auto-list { margin-top:12rpx; }
.auto-row { padding:16rpx 0; border-top:2rpx solid #eef2f7; display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.auto-row view:first-child { flex:1; min-width:0; }
.auto-row view:last-child { flex:none; display:flex; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.auto-row text { display:block; }
.auto-row view:first-child text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.auto-row view:first-child text:last-child { margin-top:4rpx; color:#94a3b8; font-size:19rpx; }
.auto-pill { padding:5rpx 10rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; font-size:19rpx; font-weight:900; }
.auto-pill.blue { background:#eff6ff; color:#2563eb; }
.auto-pill.orange { background:#fffbeb; color:#b45309; }
.auto-pill.green { background:#ecfdf5; color:#16a34a; }
.auto-pill.red { background:#fff1f2; color:#e11d48; }
.state-card { margin:24rpx; padding:60rpx 24rpx; display:flex; flex-direction:column; align-items:center; text-align:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.device-card { margin:18rpx 24rpx 0; padding:22rpx; }
.device-head { display:flex; align-items:center; gap:16rpx; }
.device-main { flex:1; min-width:0; }
.device-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.3; font-weight:900; word-break:break-all; }
.device-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.runtime-badge { flex:none; padding:8rpx 14rpx; border-radius:999rpx; font-size:22rpx; font-weight:900; }
.runtime-badge.running { color:#047857; background:#d1fae5; }
.runtime-badge.paused { color:#b45309; background:#fef3c7; }
.runtime-badge.scheduled { color:#1d4ed8; background:#dbeafe; }
.runtime-badge.success { color:#15803d; background:#dcfce7; }
.runtime-badge.failed { color:#be123c; background:#ffe4e6; }
.runtime-badge.unknown { color:#64748b; background:#f1f5f9; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,1fr); gap:12rpx; }
.metric-grid view { min-width:0; padding:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.metric-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-grid text:first-child { color:#64748b; font-size:20rpx; }
.metric-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.part-box { margin-top:16rpx; padding:16rpx; background:#f8fafc; border-radius:16rpx; }
.part-box text { display:block; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-all; }
.part-box text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.card-footer { margin-top:16rpx; display:flex; align-items:center; justify-content:space-between; gap:16rpx; color:#64748b; font-size:22rpx; }
.link-text { display:flex; align-items:center; gap:4rpx; color:#2563eb; font-weight:800; }
.popup-panel { max-height:78vh; padding:24rpx; border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow-y:auto; }
.popup-head { display:flex; align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.popup-close { width:64rpx; height:64rpx; border-radius:999rpx; background:#f8fafc; }
.history-filter { margin-top:18rpx; display:grid; grid-template-columns:180rpx 1fr; gap:12rpx; align-items:center; }
.history-filter :deep(.uni-select),.history-filter :deep(.uni-date-x) { border-color:#dbe5f1; border-radius:16rpx; }
.inline-state { padding:50rpx 20rpx; color:#64748b; text-align:center; font-size:24rpx; }
.history-list { margin-top:18rpx; }
.history-row { padding:18rpx 0; border-bottom:2rpx solid #eef2f7; display:flex; align-items:center; justify-content:space-between; gap:20rpx; }
.history-row view { min-width:0; }
.history-row text { display:block; }
.history-row view text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; }
.history-row view text:last-child { margin-top:4rpx; color:#94a3b8; font-size:20rpx; }
.history-row > text { color:#2563eb; font-size:30rpx; font-weight:900; }
.page-bottom-space { height:34rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
