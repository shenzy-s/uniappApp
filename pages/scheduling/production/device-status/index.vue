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

        <view class="realtime-card">
          <view class="realtime-head">
            <view>
              <text>设备实时状态</text>
              <text>{{ summary.total || rowsCount }} 台设备</text>
            </view>
            <text class="source-pill">{{ sourceLabel }}</text>
          </view>
          <view class="realtime-controls">
            <view class="switch-control">
              <text>自动刷新</text>
              <switch :checked="autoRefresh" color="#2563eb" @change="changeAutoRefresh" />
            </view>
            <view class="switch-control">
              <text>自动同步</text>
              <switch :checked="autoSyncEnabled" color="#2563eb" @change="changeAutoSync" />
            </view>
            <picker :range="refreshIntervalOptions" range-key="text" @change="changeRefreshInterval">
              <view class="interval-picker">
                <text>{{ refreshInterval }}秒</text>
                <uni-icons type="down" size="14" color="#64748b" />
              </view>
            </picker>
          </view>
        </view>

        <view class="search-card">
          <uni-easyinput
            v-model="searchText"
            placeholder="搜索设备编号 / 类别 / 零件"
            :input-border="false"
            :styles="inputStyles"
            @confirm="reloadRows"
          />
          <button class="icon-btn app-refresh-button" :disabled="loading" @click="refreshRuntimeStatus">
            <uni-icons type="refresh" size="18" color="#2563eb" />
            <text>刷新</text>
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
            <text>{{ sourceLabel }}</text>
          </view>
          <view>
            <text>自动同步</text>
            <text>{{ autoSyncText }}</text>
          </view>
        </view>

        <view v-if="errorText" class="error-box">
          <uni-icons type="info-filled" size="17" color="#dc2626" />
          <text>{{ errorText }}</text>
        </view>

        <view class="auto-report-card">
          <view class="section-head">
            <view>
              <text>自动报工</text>
              <text>{{ autoReportStatusText }}</text>
            </view>
          <button class="small-btn app-refresh-button" :disabled="loading" @click="refreshAutoReport"><uni-icons type="refreshempty" size="15" color="#334155" /><text>{{ requestSource === 'device_event' ? '执行同步并自动报工' : '刷新自动报工' }}</text></button>
          </view>

          <view v-if="syncErrorText" class="warning-box">{{ syncErrorText }}</view>

          <view class="auto-toolbar">
            <uni-data-select v-model="requestSource" :localdata="sourceOptions" :clear="false" />
            <uni-easyinput
              v-model="inputPath"
              placeholder="CSV 路径，不填则使用默认路径"
              :input-border="false"
              :styles="inputStyles"
              @confirm="refreshAutoReport"
            />
          </view>

          <view class="auto-stats">
            <view><text>CSV 状态</text><text>{{ csvStatusText }}</text></view>
            <view><text>上次启动</text><text>{{ dateText(syncStatus.last_started_at) }}</text></view>
            <view><text>上次完成</text><text>{{ dateText(syncStatus.last_finished_at) }}</text></view>
            <view><text>本次导入事件</text><text>{{ numberText(autoReportMeta.importedRawEvents) }}</text></view>
          </view>

          <view class="auto-meta">
            <view><text>当前来源</text><text>{{ sourceLabel }}</text></view>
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
          <view><text>轮次</text><text>{{ displayText(item.cycle_no) }}</text></view>
        </view>

        <view class="part-box">
          <text>{{ displayText(item.part_name, '暂无当前加工零件') }}</text>
          <text>{{ dateText(item.process_start_time) }} ~ {{ dateText(item.estimated_end_time) }}</text>
        </view>

        <view class="telemetry-grid">
          <view><text>原始状态</text><text>{{ displayText(item.raw_status_code) }}</text></view>
          <view><text>设备时间</text><text>{{ dateText(item.device_time) }}</text></view>
          <view><text>服务时间</text><text>{{ dateText(item.server_time) }}</text></view>
        </view>

        <view class="card-footer">
          <text>上报 {{ dateText(item.updated_at || item.device_time || item.server_time) }}</text>
          <view class="link-text">
            <text>历史件数</text>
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
            <text class="popup-title">{{ displayText(currentDevice.resource_id, '设备') }} 历史件数</text>
            <text class="popup-subtitle">{{ displayText(currentDevice.part_name, '暂无当前程序/零件') }}</text>
          </view>
          <button class="popup-close" @click="closeHistory">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="history-filter">
          <uni-datetime-picker
            v-model="historyRange"
            type="datetimerange"
            :clear-icon="false"
            @change="loadHistory"
          />
          <button class="history-refresh app-refresh-button" :disabled="historyLoading" @click="loadHistory">
            <uni-icons type="refresh" size="16" color="#2563eb" />
            <text>刷新</text>
          </button>
        </view>

        <view v-if="historyLoading" class="inline-state">产出历史加载中...</view>
        <template v-else>
          <view class="history-stats">
            <view><text>今日件数</text><text>{{ numberText(historySummary.todayQuantity) }}</text></view>
            <view><text>指定范围</text><text>{{ numberText(historySummary.rangeQuantity) }}</text></view>
            <view><text>近7天件数</text><text>{{ numberText(historySummary.sevenDayQuantity) }}</text></view>
            <view><text>最近采样</text><text>{{ dateText(historySummary.lastSampleTime) }}</text></view>
          </view>

          <view class="trend-section">
            <view class="trend-head">
              <text>近7天趋势</text>
              <text>{{ historySourceText }}</text>
            </view>
            <view v-if="historySevenDayRows.length" class="trend-chart">
              <view v-for="row in historySevenDayRows" :key="row.time" class="trend-column">
                <text>{{ numberText(row.quantity) }}</text>
                <view class="trend-track"><view :style="{ height: historyBarHeight(row.quantity) }"></view></view>
                <text>{{ shortHistoryDate(row.time) }}</text>
              </view>
            </view>
            <view v-else class="inline-state compact">近7天暂无产出</view>
          </view>

          <view class="history-list">
            <view class="history-list-title">
              <text>当前筛选范围明细</text>
              <text>{{ historyGroupText }}</text>
            </view>
            <view v-if="!historyRowsCount" class="inline-state compact">暂无产出历史</view>
            <template v-else>
              <view v-for="row in historyRows" :key="row.time" class="history-row">
                <view>
                  <text>{{ historyTimeText(row.time) }}</text>
                  <text>{{ dateText(row.time) }}</text>
                </view>
                <text>{{ numberText(row.quantity) }}</text>
              </view>
            </template>
          </view>
        </template>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { onHide, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { deviceRuntimeApi } from '../../api/scheduling/deviceRuntime'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const historyPopup = ref(null)

const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const autoRefresh = ref(true)
const autoSyncEnabled = ref(true)
const refreshInterval = ref(3)
const errorText = ref('')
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
const historySevenDayRows = ref([])
const historySummary = ref({ todayQuantity: 0, rangeQuantity: 0, sevenDayQuantity: 0, lastSampleTime: '' })
const historyLoading = ref(false)
const historyGroupBy = ref('day')
const historyRange = ref([])

let refreshTimer = null
let dataRequesting = false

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
  { text: '数据库直读', value: 'database' },
  { text: '读取快照', value: 'snapshot' },
  { text: '立即同步CSV', value: 'device_event' },
]

const refreshIntervalOptions = [
  { text: '3秒', value: 3 },
  { text: '5秒', value: 5 },
  { text: '10秒', value: 10 },
]

const failedCount = computed(() => summary.value.failed || summary.value.failure || 0)
const rowsCount = computed(() => safeRows(rows.value).length)
const autoReportRowsCount = computed(() => safeRows(autoReportRows.value).length)
const historyRowsCount = computed(() => safeRows(historyRows.value).length)
const autoSyncText = computed(() => autoSyncEnabled.value ? '开启' : '关闭')
const sourceLabel = computed(() => {
  if (syncStatus.value?.running) return '后台采样中'
  if (dataSource.value === 'snapshot') return '快照模式'
  if (dataSource.value === 'device_event') return '设备采样'
  return '数据库直读'
})
const historySourceText = computed(() => sourceText(history.value?.source || dataSource.value))
const historyGroupText = computed(() => historyGroupBy.value === 'hour' ? '按小时' : '按天')
const historyBarMax = computed(() => Math.max(1, ...safeRows(historySevenDayRows.value).map((row) => Number(row.quantity) || 0)))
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
  const text = String(value || '').replace('T', ' ')
  return historyGroupBy.value === 'hour' ? text.slice(5, 16) : text.slice(5, 10)
}

function shortHistoryDate(value) {
  return String(value || '').replace('T', ' ').slice(5, 10)
}

function historyBarHeight(value) {
  const quantity = Math.max(0, Number(value) || 0)
  if (!quantity) return '0%'
  return `${Math.max(8, Math.round((quantity / historyBarMax.value) * 100))}%`
}

function padDatePart(value) {
  return String(value).padStart(2, '0')
}

function formatDateTime(value) {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())} ${padDatePart(date.getHours())}:${padDatePart(date.getMinutes())}:${padDatePart(date.getSeconds())}`
}

function defaultHistoryRange() {
  const end = new Date()
  const start = new Date(end)
  start.setDate(start.getDate() - 6)
  start.setHours(0, 0, 0, 0)
  return [formatDateTime(start), formatDateTime(end)]
}

function toApiDateTime(value) {
  const text = String(value || '').trim()
  return text ? text.replace(' ', 'T') : ''
}

function inferHistoryGroupBy(range) {
  if (!Array.isArray(range) || range.length !== 2) return 'day'
  const start = new Date(String(range[0]).replace(' ', 'T')).getTime()
  const end = new Date(String(range[1]).replace(' ', 'T')).getTime()
  if (!Number.isFinite(start) || !Number.isFinite(end)) return 'day'
  return end - start <= 48 * 60 * 60 * 1000 ? 'hour' : 'day'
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
    await loadData(false, requestSource.value)
  }
  completePaging(pageNo, pageSize)
}

async function loadData(silent = false, requestedSource = 'database') {
  if (dataRequesting) return false
  dataRequesting = true
  if (!silent) loading.value = true
  try {
    const params = { auto_sync: autoSyncEnabled.value ? '1' : '0' }
    const selectedSource = requestedSource || requestSource.value || sourceFilter.value
    if (selectedSource && selectedSource !== 'database') params.source = selectedSource
    if (inputPath.value) params.input = inputPath.value
    const response = await deviceRuntimeApi.status(params)
    if (response.code !== API_CODE_SUCCESS) {
      errorText.value = response.msg || '加载设备状态失败'
      loaded.value = true
      if (!silent) uni.showToast({ title: errorText.value, icon: 'none' })
      return false
    }
    const data = response.data || {}
    rows.value = (Array.isArray(data.rows) ? data.rows : []).slice().sort((a, b) => String(a.resource_id || '').localeCompare(String(b.resource_id || '')))
    summary.value = data.summary || {}
    syncStatus.value = data.sync_status || {}
    resetAutoReportPayload(data)
    updatedAt.value = data.updated_at || data.snapshot_generated_at || ''
    dataSource.value = data.source || selectedSource || sourceFilter.value
    sourceFilter.value = dataSource.value || sourceFilter.value
    loaded.value = true
    errorText.value = ''
    return true
  } finally {
    dataRequesting = false
    if (!silent) loading.value = false
  }
}

function reloadRows() {
  paging.value?.reload()
}

function syncVisibleRows() {
  const list = safeRows(filteredRows.value)
  const visibleCount = Math.max(12, safeRows(visibleRows.value).length)
  visibleRows.value = list.slice(0, visibleCount)
}

function changeSource(value) {
  requestSource.value = value || 'database'
  reloadData(false, requestSource.value)
}

async function reloadData(silent = false, requestedSource = requestSource.value) {
  const refreshed = await loadData(silent, requestedSource)
  if (!refreshed) return
  if (silent) {
    syncVisibleRows()
    return
  }
  reloadRows()
}

function refreshAutoReport() {
  reloadData(false, requestSource.value)
}

function refreshRuntimeStatus() {
  reloadData(false, 'database')
}

function stopPolling() {
  if (!refreshTimer) return
  clearInterval(refreshTimer)
  refreshTimer = null
}

function startPolling() {
  stopPolling()
  if (!autoRefresh.value || !initialized.value) return
  refreshTimer = setInterval(() => {
    reloadData(true, 'database')
  }, refreshInterval.value * 1000)
}

function changeAutoRefresh(event) {
  autoRefresh.value = Boolean(event?.detail?.value)
  startPolling()
}

function changeAutoSync(event) {
  autoSyncEnabled.value = Boolean(event?.detail?.value)
}

function changeRefreshInterval(event) {
  const index = Number(event?.detail?.value || 0)
  refreshInterval.value = Number(refreshIntervalOptions[index]?.value || 3)
  startPolling()
}

async function openHistory(item) {
  currentDevice.value = item || {}
  historyRange.value = defaultHistoryRange()
  historyGroupBy.value = 'day'
  history.value = {}
  historyRows.value = []
  historySevenDayRows.value = []
  historySummary.value = { todayQuantity: 0, rangeQuantity: 0, sevenDayQuantity: 0, lastSampleTime: '' }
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
    const now = new Date()
    const todayStart = new Date(now)
    todayStart.setHours(0, 0, 0, 0)
    const sevenDayStart = new Date(now)
    sevenDayStart.setDate(sevenDayStart.getDate() - 6)
    sevenDayStart.setHours(0, 0, 0, 0)
    const range = Array.isArray(historyRange.value) && historyRange.value.length === 2
      ? historyRange.value
      : defaultHistoryRange()
    historyRange.value = range
    historyGroupBy.value = inferHistoryGroupBy(range)

    const [todayResponse, sevenDayResponse, rangeResponse] = await Promise.all([
      deviceRuntimeApi.outputHistory({
        resource_id: resourceId,
        start: toApiDateTime(formatDateTime(todayStart)),
        end: toApiDateTime(formatDateTime(now)),
        group_by: 'hour',
      }),
      deviceRuntimeApi.outputHistory({
        resource_id: resourceId,
        start: toApiDateTime(formatDateTime(sevenDayStart)),
        end: toApiDateTime(formatDateTime(now)),
        group_by: 'day',
      }),
      deviceRuntimeApi.outputHistory({
        resource_id: resourceId,
        start: toApiDateTime(range[0]),
        end: toApiDateTime(range[1]),
        group_by: historyGroupBy.value,
      }),
    ])
    const failedResponse = [todayResponse, sevenDayResponse, rangeResponse].find((response) => response.code !== API_CODE_SUCCESS)
    if (failedResponse) {
      uni.showToast({ title: failedResponse.msg || '加载产出历史失败', icon: 'none' })
      return
    }
    const todayData = todayResponse.data || {}
    const sevenDayData = sevenDayResponse.data || {}
    const rangeData = rangeResponse.data || {}
    history.value = rangeData
    historySummary.value = {
      todayQuantity: Number(todayData.total_quantity || 0),
      rangeQuantity: Number(rangeData.total_quantity || 0),
      sevenDayQuantity: Number(sevenDayData.total_quantity || 0),
      lastSampleTime: rangeData.last_sample_time || sevenDayData.last_sample_time || todayData.last_sample_time || '',
    }
    historySevenDayRows.value = safeRows(sevenDayData.trend).map((row) => ({ ...row, quantity: Number(row.quantity || 0) }))
    historyRows.value = safeRows(rangeData.trend).map((row) => ({ ...row, quantity: Number(row.quantity || 0) }))
  } finally {
    historyLoading.value = false
  }
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:deviceRuntime:list', 'scheduling:deviceStatus:list', 'scheduling:machine:list'])
  if (initialized.value) {
    paging.value?.reload()
    startPolling()
  }
})

onShow(() => {
  if (initialized.value && !loaded.value) {
    paging.value?.reload()
  }
  startPolling()
})

onHide(stopPolling)
onUnload(stopPolling)
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 10rpx; }
.summary-card,.realtime-card,.search-card,.filter-card,.sync-card,.auto-report-card,.device-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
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
.realtime-card { margin-top:18rpx; padding:18rpx; }
.realtime-head,.realtime-controls,.switch-control,.interval-picker { display:flex; align-items:center; }
.realtime-head { justify-content:space-between; gap:16rpx; }
.realtime-head > view { min-width:0; display:flex; align-items:baseline; gap:12rpx; }
.realtime-head > view text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; }
.realtime-head > view text:last-child { color:#64748b; font-size:20rpx; }
.source-pill { flex:none; padding:6rpx 12rpx; border-radius:12rpx; background:#fff7ed; color:#c2410c; font-size:20rpx; font-weight:800; }
.realtime-controls { margin-top:16rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; justify-content:space-between; gap:10rpx; }
.switch-control { min-width:0; gap:6rpx; color:#475569; font-size:21rpx; }
.switch-control switch { transform:scale(.72); transform-origin:center; margin:0 -8rpx; }
.interval-picker { width:104rpx; height:52rpx; padding:0 12rpx; box-sizing:border-box; justify-content:space-between; border:2rpx solid #dbe5f1; border-radius:14rpx; color:#0f172a; font-size:21rpx; font-weight:800; }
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
.error-box { margin-top:14rpx; padding:14rpx 16rpx; border:2rpx solid #fecaca; border-radius:16rpx; background:#fef2f2; color:#b91c1c; display:flex; align-items:flex-start; gap:10rpx; font-size:22rpx; line-height:1.45; }
.error-box text { flex:1; min-width:0; word-break:break-all; }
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
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2,1fr); gap:12rpx; }
.metric-grid view { min-width:0; padding:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.metric-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-grid text:first-child { color:#64748b; font-size:20rpx; }
.metric-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.part-box { margin-top:16rpx; padding:16rpx; background:#f8fafc; border-radius:16rpx; }
.part-box text { display:block; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-all; }
.part-box text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.telemetry-grid { margin-top:12rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; display:grid; grid-template-columns:.75fr 1fr 1fr; gap:10rpx; }
.telemetry-grid view { min-width:0; }
.telemetry-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.telemetry-grid text:first-child { color:#94a3b8; font-size:19rpx; }
.telemetry-grid text:last-child { margin-top:4rpx; color:#475569; font-size:20rpx; font-weight:800; }
.card-footer { margin-top:16rpx; display:flex; align-items:center; justify-content:space-between; gap:16rpx; color:#64748b; font-size:22rpx; }
.link-text { display:flex; align-items:center; gap:4rpx; color:#2563eb; font-weight:800; }
.popup-panel { max-height:82vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow-y:auto; }
.popup-head { display:flex; align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.popup-close { width:64rpx; height:64rpx; border-radius:999rpx; background:#f8fafc; }
.history-filter { margin-top:18rpx; display:grid; grid-template-columns:1fr 64rpx; gap:12rpx; align-items:center; }
.history-filter :deep(.uni-date-x) { border-color:#dbe5f1; border-radius:16rpx; }
.history-refresh { width:64rpx; height:64rpx; min-height:64rpx; padding:0; margin:0; border:2rpx solid #bfdbfe; border-radius:16rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.history-refresh[disabled] { opacity:.55; }
.inline-state { padding:50rpx 20rpx; color:#64748b; text-align:center; font-size:24rpx; }
.history-stats { margin-top:18rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.history-stats view { min-width:0; padding:14rpx; border:2rpx solid #e2e8f0; border-radius:14rpx; background:#f8fafc; }
.history-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.history-stats text:first-child { color:#64748b; font-size:20rpx; }
.history-stats text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.trend-section { margin-top:22rpx; padding-top:18rpx; border-top:2rpx solid #eef2f7; }
.trend-head,.history-list-title { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.trend-head text:first-child,.history-list-title text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.trend-head text:last-child,.history-list-title text:last-child { color:#64748b; font-size:20rpx; }
.trend-chart { height:230rpx; margin-top:16rpx; display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); align-items:end; gap:8rpx; }
.trend-column { min-width:0; height:100%; display:flex; flex-direction:column; align-items:center; }
.trend-column > text:first-child { height:30rpx; color:#2563eb; font-size:18rpx; font-weight:900; }
.trend-column > text:last-child { margin-top:7rpx; color:#64748b; font-size:17rpx; white-space:nowrap; }
.trend-track { width:24rpx; height:150rpx; margin-top:4rpx; border-radius:8rpx 8rpx 3rpx 3rpx; background:#eef2f7; display:flex; align-items:flex-end; overflow:hidden; }
.trend-track view { width:100%; min-height:0; border-radius:8rpx 8rpx 3rpx 3rpx; background:#2563eb; }
.history-list { margin-top:18rpx; }
.history-list-title { padding-bottom:8rpx; }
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
