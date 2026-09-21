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
          <button class="icon-btn app-refresh-button" :disabled="loading" @click="reloadData">
            <uni-icons type="refresh" size="18" color="#2563eb" />
            <text>刷新</text>
          </button>
        </view>

        <view class="query-card">
          <uni-data-select v-model="selectedResourceId" :localdata="resourceOptions" :clear="false" />
          <uni-datetime-picker v-model="queryDate" type="date" :clear-icon="false" />
          <button class="query-btn" :disabled="reportLoading || !selectedResourceId" @click="querySelectedReport">
            <uni-icons type="search" size="16" color="#ffffff" />
            <text>查询</text>
          </button>
        </view>

        <view v-if="errorText" class="error-box">
          <uni-icons type="info-filled" size="17" color="#dc2626" />
          <text>{{ errorText }}</text>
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
        @click="openReport(item, queryDate)"
      >
        <view class="resource-head">
          <view class="resource-main">
            <text class="resource-title">{{ displayText(item.resource_name || item.resource_id, '未命名设备') }}</text>
            <text class="resource-subtitle">{{ displayText(item.category, '未分类') }} / {{ displayText(item.description, '暂无描述') }}{{ item.has_telemetry === false ? ' / 无采集数据' : '' }}</text>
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
            <text class="popup-subtitle">{{ displayText(report.category || currentResource.category, '未分类') }} / {{ displayText(report.machine_status || currentResource.machine_status, '-') }}</text>
            <text v-if="report.current_program" class="popup-context">程序：{{ report.current_program }}</text>
            <text v-if="report.last_sample_time" class="popup-context">采集至：{{ dateText(report.last_sample_time) }}</text>
          </view>
          <button class="popup-close" @click="closeReport">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="date-row">
          <uni-datetime-picker v-model="reportDate" type="date" :clear-icon="false" @change="loadReport" />
          <button class="date-btn app-refresh-button" :disabled="reportLoading" @click="loadReport"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
        </view>

        <view v-if="reportLoading" class="inline-state">报工记录加载中...</view>
        <template v-else>
          <view v-if="reportErrorText" class="error-box popup-error">
            <uni-icons type="info-filled" size="17" color="#dc2626" />
            <text>{{ reportErrorText }}</text>
          </view>
          <view v-else-if="report.date && report.telemetry && !report.telemetry.available" class="warning-box">
            当前设备在所选日期没有采集数据，正式报工以 ERP 记录为准。
          </view>

          <view class="report-summary">
            <view><text>完成工序件数</text><text>{{ numberText(report.completed_operation_quantity ?? report.completed_quantity) }}</text></view>
            <view><text>完成工序数</text><text>{{ numberText(report.completed_operation_count) }}</text></view>
            <view><text>完工零件数</text><text>{{ numberText(report.completed_part_count) }}</text></view>
            <view><text>开机时长</text><text>{{ hourText(report.runtime_hours) }}</text></view>
          </view>

          <view class="worker-card">
            <view class="section-head">
              <view class="section-title-wrap"><text>班次负责人</text><text>{{ currentWorkerNames.length }} 人</text></view>
              <text :class="['warning-chip', warningCount ? 'warn' : 'ok']">{{ warningCount ? `${warningCount} 条预警` : '正常' }}</text>
            </view>
            <view v-if="currentWorkers.length" class="worker-list">
              <view v-for="worker in currentWorkers" :key="workerRowKey(worker)" class="worker-row">
                <view>
                  <text>{{ displayText(worker.worker_name || worker.worker_code) }}</text>
                  <text>{{ displayText(worker.worker_code) }} / {{ displayText(worker.shift_name || worker.shift_code, '未命名班次') }}</text>
                </view>
                <text>{{ dateText(worker.effective_start) }} ~ {{ dateText(worker.effective_end) }}</text>
              </view>
            </view>
            <view v-else class="inline-empty">暂无当前班组人员</view>
            <view v-if="warningDetails.length" class="warning-list">
              <text v-for="warning in warningDetails" :key="warning" class="warning-detail">{{ warning }}</text>
            </view>
          </view>

          <view class="detail-card">
            <view class="section-head">
              <view class="section-title-wrap"><text>设备运行明细</text><text>{{ runtimeSegments.length }} 个状态片段</text></view>
              <text class="count-chip">{{ report.telemetry?.sample_count || 0 }} 个采集点</text>
            </view>
            <view v-if="runtimeSegments.length" class="runtime-list">
              <view v-for="segment in runtimeSegments" :key="runtimeSegmentKey(segment)" class="runtime-row">
                <view class="runtime-row-head">
                  <text :class="['report-type', runtimeStatusClass(segment.status)]">{{ displayText(segment.status_label || segment.status, '未知') }}</text>
                  <text>{{ formatDuration(segment.duration_seconds) }}</text>
                </view>
                <text class="runtime-program">{{ displayText(segment.program_name, '暂无加工程序') }}</text>
                <text class="runtime-time">{{ dateText(segment.start_time) }} ~ {{ dateText(segment.end_time) }} / {{ numberText(segment.sample_count) }} 采集点</text>
                <text class="runtime-code">原始状态码：{{ displayText(segment.raw_status_code) }}</text>
              </view>
            </view>
            <view v-else class="inline-empty">当前日期暂无设备运行片段</view>
          </view>

          <view class="detail-card">
            <view class="section-head">
              <view class="section-title-wrap"><text>工序报工汇总</text><text>{{ operationSummaries.length }} 道工序</text></view>
              <text v-if="coverageWorkerNames.length" class="count-chip">{{ coverageWorkerNames.length }} 名涉及人员</text>
            </view>
            <view v-if="operationSummaries.length" class="operation-list">
              <view v-for="operation in operationSummaries" :key="operationKey(operation)" class="operation-card">
                <view class="operation-head" @click="toggleOperation(operation)">
                  <view>
                    <text class="operation-title order-link" @click.stop="openDashboardOrder(operation)">{{ displayText(operation.gongdan_id || operation.reference, '未关联工单') }}</text>
                    <text class="operation-subtitle">{{ displayText(operation.operation_id, '未命名工序') }} / {{ displayText(operation.part_no || operation.part_name, '未关联零件') }}</text>
                  </view>
                  <view class="operation-status">
                    <text :class="['report-type', operationStatusClass(operation.status)]">{{ operationStatusText(operation.status) }}</text>
                    <uni-icons :type="expandedOperation === operationKey(operation) ? 'up' : 'down'" size="16" color="#64748b" />
                  </view>
                </view>
                <view class="operation-meta">
                  <view><text>计划时段</text><text>{{ dateText(operation.plan_start) }} ~ {{ dateText(operation.plan_end) }}</text></view>
                  <view><text>完成数量</text><text>{{ numberText(operation.quantity_completed) }}/{{ numberText(operation.quantity) }}</text></view>
                  <view><text>人员覆盖</text><text>{{ coverageStatusText(operation.coverage_status) }} {{ percentText(operation.coverage_ratio) }}</text></view>
                  <view><text>完工报工人</text><text>{{ displayText(operation.completion_operator, '未完工') }}</text></view>
                </view>
                <view v-if="expandedOperation === operationKey(operation)" class="operation-expanded">
                  <view class="expand-title"><text>人员覆盖区间</text><text v-if="operation.coverage_gaps?.length" class="warning-text">缺口 {{ operation.coverage_gaps.length }} 段</text><text v-else class="success-text">计划时段已完整覆盖</text></view>
                  <view v-if="operation.coverage_segments?.length" class="coverage-list">
                    <view v-for="segment in operation.coverage_segments" :key="coverageKey(segment)" class="coverage-row">
                      <text>{{ displayText(segment.worker_name || segment.worker_code) }} / {{ displayText(segment.shift_name || segment.shift_code) }}</text>
                      <text>{{ dateText(segment.start_time) }} ~ {{ dateText(segment.end_time) }} / {{ numberText(segment.duration_minutes) }} 分钟</text>
                    </view>
                  </view>
                  <view v-else class="inline-empty">计划时段暂无班次覆盖</view>
                  <view class="expand-title report-expand-title"><text>该工序全部报工记录</text><text>{{ operation.reports?.length || 0 }} 条</text></view>
                  <view v-if="operation.reports?.length" class="nested-report-list">
                    <view v-for="nestedReport in operation.reports" :key="reportKey(nestedReport)" class="nested-report-row">
                      <text :class="['report-type', reportTypeClass(nestedReport.report_type)]">{{ reportTypeText(nestedReport.report_type) }}</text>
                      <text>{{ dateText(nestedReport.report_time) }} / {{ displayText(nestedReport.operator) }} / {{ numberText(nestedReport.completed_qty) }}</text>
                      <text v-if="nestedReport.remark">{{ nestedReport.remark }}</text>
                    </view>
                  </view>
                  <view v-else class="inline-empty">该工序暂无报工记录</view>
                </view>
              </view>
            </view>
            <view v-else class="inline-empty">所选日期暂无排产工序</view>
          </view>

          <view class="report-list">
            <view class="section-head">
              <view class="section-title-wrap"><text>当日报工明细</text><text>{{ reportRows.length }} 条</text></view>
            </view>
            <view v-if="!reportRows.length" class="inline-empty">当前日期暂无设备报工记录</view>
            <view v-for="row in reportRows" :key="reportKey(row)" class="report-row">
              <view class="report-row-head">
                <view>
                  <text>{{ displayText(row.operation_name || row.operation_id || row.order_ref, '未命名工序') }}</text>
                  <text class="order-link" @click.stop="openDashboardOrder(row)">{{ displayText(row.gongdan_id || row.order_ref, '未关联工单') }}</text>
                  <text v-if="row.assigned_resource" class="report-resource">设备：{{ row.assigned_resource }}</text>
                </view>
                <text :class="['report-type', reportTypeClass(row.report_type)]">{{ reportTypeText(row.report_type) }}</text>
              </view>
              <view class="report-meta">
                <view><text>报工时间</text><text>{{ dateText(row.report_time) }}</text></view>
                <view><text>工时</text><text>{{ hourText(row.actual_hours) }}</text></view>
                <view><text>完成数量</text><text>{{ numberText(row.completed_qty ?? row.quantity_completed) }}</text></view>
                <view><text>操作员</text><text>{{ displayText(row.operator) }}</text></view>
              </view>
              <text class="report-time-range">加工时间：{{ dateText(row.start_time) }} ~ {{ dateText(row.end_time) }}</text>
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
const errorText = ref('')
const resources = ref([])
const visibleResources = ref([])
const searchText = ref('')
const selectedResourceId = ref('')
const queryDate = ref(todayText())
const currentResource = ref({})
const report = ref({})
const reportRows = ref([])
const reportLoading = ref(false)
const reportErrorText = ref('')
const reportDate = ref(todayText())
const expandedOperation = ref('')

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}

const resourceOptions = computed(() => resources.value.map((item) => ({
  text: `${displayText(item.resource_name || item.resource_id)}${item.machine_status ? ` (${item.machine_status})` : ''}`,
  value: item.resource_id,
})))
const activeCount = computed(() => resources.value.filter((item) => isActiveStatus(item.machine_status)).length)
const staffedCount = computed(() => resources.value.filter((item) => Number(item.current_worker_count || 0) > 0).length)
const unstaffedCount = computed(() => Math.max(resources.value.length - staffedCount.value, 0))
const categoryCount = computed(() => new Set(resources.value.map((item) => displayText(item.category, '')).filter(Boolean)).size)
const currentWorkers = computed(() => Array.isArray(report.value.current_workers) ? report.value.current_workers : [])
const warningCount = computed(() => Number(report.value.worker_warning_summary?.warning_count || 0))
const currentWorkerNames = computed(() => Array.from(new Set(currentWorkers.value.map((worker) => displayText(worker.worker_name || worker.worker_code, '')).filter(Boolean))))
const runtimeSegments = computed(() => Array.isArray(report.value.runtime_segments) ? report.value.runtime_segments : (Array.isArray(report.value.telemetry?.segments) ? report.value.telemetry.segments : []))
const operationSummaries = computed(() => Array.isArray(report.value.operation_summaries) ? report.value.operation_summaries : [])
const coverageWorkerNames = computed(() => Array.isArray(report.value.coverage_worker_names) ? report.value.coverage_worker_names : [])
const workerWarningSummary = computed(() => report.value.worker_warning_summary || {})
const warningDetails = computed(() => {
  const details = []
  for (const item of workerWarningSummary.value.resource_idle_violations || []) {
    details.push(`设备空闲时段：${dateText(item.start_time)} ~ ${dateText(item.end_time)}`)
  }
  for (const item of workerWarningSummary.value.worker_conflicts || []) {
    details.push(`人员冲突：${displayText(item.worker_name || item.worker_code)} ${dateText(item.start_time)} ~ ${dateText(item.end_time)}`)
  }
  return details
})

const filteredResources = computed(() => {
  const keyword = searchText.value.trim().toLowerCase()
  return resources.value.filter((item) => {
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
    sendback: '派回',
    cancel: '取消',
    quality: '质检',
  }
  return map[type] || displayText(type, '报工')
}

function reportTypeClass(type) {
  return ['start', 'progress', 'complete', 'pause', 'resume', 'sendback', 'cancel', 'quality'].includes(type) ? type : 'default'
}

function runtimeStatusClass(status) {
  return { running: 'complete', paused: 'pause', stopped: 'default', manual: 'progress', unknown: 'default' }[status] || 'default'
}

function operationStatusText(status) {
  return {
    completed: '已完成', running: '加工中', paused: '已暂停', pending_quality: '待质检',
    scheduled: '已排程', outsourced: '委外中', canceled: '已取消', sendback: '已派回', pending: '待开工',
  }[status] || displayText(status, '待处理')
}

function operationStatusClass(status) {
  return { completed: 'complete', running: 'progress', paused: 'pause', pending_quality: 'quality', canceled: 'cancel', sendback: 'pause' }[status] || 'default'
}

function coverageStatusText(status) {
  return { covered: '完整覆盖', partial: '部分覆盖', uncovered: '无覆盖', unknown: '未排定' }[status] || '未知'
}

function percentText(value) {
  const number = Number(value)
  return Number.isFinite(number) ? `${Math.round(number * 100)}%` : '0%'
}

function formatDuration(value) {
  const seconds = Math.max(0, Math.round(Number(value) || 0))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  return [hours, minutes, remainder].map((item) => String(item).padStart(2, '0')).join(':')
}

function operationKey(operation = {}) {
  return [operation.reference, operation.operation_id, operation.gongdan_id].join('|')
}

function coverageKey(segment = {}) {
  return [segment.assignment_id, segment.worker_code, segment.start_time, segment.end_time].join('|')
}

function runtimeSegmentKey(segment = {}) {
  return [segment.start_time, segment.end_time, segment.raw_status_code, segment.program_name].join('|')
}

function reportKey(row = {}) {
  return [row.report_source || 'report', row.id, row.report_time].join('|')
}

function workerRowKey(worker = {}) {
  return [worker.assignment_id, worker.worker_shift_id, worker.worker_id, worker.effective_start].join('|')
}

function toggleOperation(operation) {
  const key = operationKey(operation)
  expandedOperation.value = expandedOperation.value === key ? '' : key
}

function openDashboardOrder(record = {}) {
  const order = String(record.gongdan_id || record.order_ref || record.reference || '').trim()
  if (!order) return
  const resource = String(record.assigned_resource || record.resource_id || currentResource.value.resource_id || '').trim()
  const query = [`order=${encodeURIComponent(order)}`]
  if (resource) query.push(`resource=${encodeURIComponent(resource)}`)
  uni.navigateTo({ url: `/pages/scheduling/workbench/index?${query.join('&')}` })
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
      errorText.value = response.msg || '加载设备资源失败'
      uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
      loaded.value = true
      return
    }
    resources.value = Array.isArray(response.data?.rows) ? response.data.rows : []
    if (!resources.value.some((item) => item.resource_id === selectedResourceId.value)) {
      selectedResourceId.value = resources.value[0]?.resource_id || ''
    }
    errorText.value = ''
    loaded.value = true
  } finally {
    loading.value = false
  }
}

function reloadRows() {
  paging.value?.reload()
}

async function reloadData() {
  await loadResources()
  reloadRows()
}

async function openReport(item, date = queryDate.value) {
  currentResource.value = item || {}
  report.value = {}
  reportRows.value = []
  reportErrorText.value = ''
  expandedOperation.value = ''
  queryDate.value = date || todayText()
  reportDate.value = queryDate.value
  reportPopup.value?.open()
  await loadReport()
}

async function querySelectedReport() {
  const resource = resources.value.find((item) => item.resource_id === selectedResourceId.value)
  if (!resource) {
    uni.showToast({ title: '请选择设备', icon: 'none' })
    return
  }
  await openReport(resource, queryDate.value)
}

function closeReport() {
  reportPopup.value?.close()
}

async function loadReport() {
  const resourceId = currentResource.value?.resource_id
  if (!resourceId) return
  queryDate.value = reportDate.value || queryDate.value
  reportLoading.value = true
  try {
    const response = await deviceWorkReportApi.detail({
      resource_id: resourceId,
      date: reportDate.value,
    })
    if (response.code !== API_CODE_SUCCESS) {
      reportErrorText.value = response.msg || '加载设备报工失败'
      uni.showToast({ title: response.msg || '加载失败', icon: 'none' })
      return
    }
    report.value = response.data || {}
    reportRows.value = Array.isArray(report.value.rows) ? report.value.rows : []
    reportErrorText.value = ''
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
.summary-card,.search-card,.query-card,.resource-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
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
.query-card { margin-top:14rpx; padding:12rpx; display:grid; grid-template-columns:1fr 1fr 132rpx; gap:12rpx; align-items:center; }
.query-card :deep(.uni-select),.query-card :deep(.uni-date-x) { border-color:#dbe5f1; border-radius:16rpx; }
.query-btn { height:72rpx; min-height:72rpx; margin:0; padding:0 14rpx; border:0; border-radius:16rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; }
.query-btn[disabled] { opacity:.55; }
.error-box { margin-top:14rpx; padding:14rpx 16rpx; border:2rpx solid #fecaca; border-radius:16rpx; background:#fef2f2; color:#b91c1c; display:flex; align-items:flex-start; gap:10rpx; font-size:22rpx; line-height:1.45; }
.error-box text { flex:1; min-width:0; word-break:break-all; }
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
.popup-context { display:block; margin-top:4rpx; color:#2563eb; font-size:20rpx; }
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
.section-title-wrap { min-width:0; display:flex; align-items:baseline; gap:10rpx; }
.section-title-wrap > text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.section-title-wrap > text:last-child { color:#64748b; font-size:21rpx; }
.worker-list { display:block; }
.worker-row { padding:14rpx 0; border-top:2rpx solid #eef2f7; display:flex; justify-content:space-between; align-items:flex-start; gap:12rpx; }
.worker-row view { min-width:0; flex:1; }
.worker-row text { display:block; }
.worker-row view text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.worker-row view text:last-child,.worker-row > text { margin-top:4rpx; color:#64748b; font-size:20rpx; }
.worker-row > text { flex:none; max-width:52%; text-align:right; }
.warning-list { margin-top:12rpx; padding:12rpx; border-radius:12rpx; background:#fffbeb; }
.warning-detail { display:block; color:#b45309; font-size:20rpx; line-height:1.5; }
.detail-card { margin-top:18rpx; padding:18rpx; background:#fff; border:2rpx solid #dbe5f1; border-radius:18rpx; }
.count-chip { flex:none; color:#2563eb; font-size:20rpx; }
.runtime-list,.operation-list { margin-top:12rpx; }
.runtime-row { padding:14rpx 0; border-top:2rpx solid #eef2f7; }
.runtime-row-head,.operation-head,.operation-status,.expand-title { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.runtime-row-head > text:last-child { color:#475569; font-size:21rpx; font-weight:800; }
.runtime-program { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.runtime-time,.runtime-code { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.4; }
.operation-card { margin-top:12rpx; padding:14rpx; border:2rpx solid #e2e8f0; border-radius:14rpx; background:#f8fafc; }
.operation-head { align-items:flex-start; }
.operation-head > view:first-child { min-width:0; flex:1; }
.operation-title,.operation-subtitle { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.operation-title { color:#0f172a; font-size:24rpx; font-weight:900; }
.order-link { color:#2563eb; }
.operation-subtitle { margin-top:4rpx; color:#64748b; font-size:20rpx; }
.operation-status { flex:none; }
.operation-meta { margin-top:12rpx; display:grid; grid-template-columns:1fr 1fr; gap:8rpx; }
.operation-meta view { min-width:0; }
.operation-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.operation-meta text:first-child { color:#94a3b8; font-size:19rpx; }
.operation-meta text:last-child { margin-top:4rpx; color:#334155; font-size:20rpx; font-weight:800; }
.operation-expanded { margin-top:14rpx; padding-top:14rpx; border-top:2rpx solid #e2e8f0; }
.expand-title { color:#475569; font-size:21rpx; font-weight:800; }
.warning-text { color:#b45309; }
.success-text { color:#15803d; }
.coverage-list,.nested-report-list { margin-top:8rpx; }
.coverage-row,.nested-report-row { padding:10rpx 0; border-top:2rpx solid #eef2f7; }
.coverage-row text,.nested-report-row text { display:block; color:#475569; font-size:20rpx; line-height:1.45; }
.coverage-row text:first-child,.nested-report-row text:first-child { color:#0f172a; font-weight:800; }
.report-expand-title { margin-top:16rpx; }
.nested-report-row { display:grid; grid-template-columns:100rpx 1fr; gap:8rpx; align-items:start; }
.nested-report-row text:last-child { grid-column:1 / -1; color:#64748b; }
.report-row { margin-top:14rpx; padding:18rpx; background:#f8fafc; border:2rpx solid #e2e8f0; border-radius:16rpx; }
.report-row-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.report-row-head view { flex:1; min-width:0; }
.report-row-head view text { display:block; }
.report-row-head view text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; word-break:break-all; }
.report-row-head view text:last-child { margin-top:4rpx; color:#64748b; font-size:22rpx; }
.report-row-head view text.report-resource { margin-top:3rpx; color:#94a3b8; font-size:19rpx; }
.report-type { flex:none; padding:6rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; color:#2563eb; background:#dbeafe; }
.report-type.complete { color:#047857; background:#d1fae5; }
.report-type.pause { color:#b45309; background:#fef3c7; }
.report-meta { margin-top:14rpx; display:grid; grid-template-columns:1.2fr .7fr .9fr 1fr; gap:10rpx; }
.report-meta view { min-width:0; }
.report-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.report-meta text:first-child { color:#94a3b8; font-size:19rpx; }
.report-meta text:last-child { margin-top:4rpx; color:#334155; font-size:21rpx; font-weight:800; }
.report-time-range { display:block; margin-top:10rpx; color:#64748b; font-size:20rpx; }
.remark-text { display:block; margin-top:12rpx; padding:12rpx; background:#fff; border-radius:12rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.page-bottom-space { height:34rpx; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
