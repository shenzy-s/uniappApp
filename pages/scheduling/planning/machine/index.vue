<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleMachines"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="8"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多机台"
      loading-more-default-text="上拉加载更多机台"
      @query="queryMachines"
    >
      <view class="schedule-page">
        <view class="filter-bar">
          <view class="filter-line search-line">
            <view class="search-box">
              <uni-easyinput
                v-model="searchText"
                placeholder="搜索模具号/件号/任务号"
                :input-border="false"
                :styles="inputStyles"
                @confirm="reload"
              />
            </view>
            <button class="search-btn" @click="reload">
              <uni-icons type="search" size="16" color="#64748b" />
            </button>
          </view>
          <view class="filter-line tool-line">
            <view class="scale-filter">
              <text class="filter-label">时间刻度:</text>
              <view class="scale-group">
                <button
                  v-for="item in scaleOptions"
                  :key="item.value"
                  :class="viewScale === item.value ? 'scale-btn active' : 'scale-btn'"
                  @click="setViewScale(item.value)"
                >
                  {{ item.text }}
                </button>
              </view>
            </view>
            <view class="tool-actions">
              <view class="load-row" v-if="loadRate > 0">
                <text>负荷率:</text>
                <text :class="loadRate > 80 ? 'load-high' : 'load-ok'">{{ loadRate }}%</text>
              </view>
              <view class="pager">
                <button class="page-btn" :disabled="currentPage <= 1 || loading" @click="changePage(currentPage - 1)">
                  <uni-icons type="left" size="14" color="#64748b" />
                </button>
                <view class="page-mini">
                  <text>{{ currentPage }}</text>
                  <text>/</text>
                  <text>{{ pageTotal }}</text>
                </view>
                <button class="page-btn" :disabled="currentPage >= pageTotal || loading" @click="changePage(currentPage + 1)">
                  <uni-icons type="right" size="14" color="#64748b" />
                </button>
                <picker mode="selector" :range="pageSizeLabels" :value="pageSizeIndex" @change="handlePageSizeChange">
                  <view class="page-size">
                    <text>{{ pageSize }}/页</text>
                    <uni-icons type="down" size="12" color="#64748b" />
                  </view>
                </picker>
              </view>
            </view>
          </view>
          <view class="filter-line date-filter">
            <view class="date-box">
              <text class="date-label">开始</text>
              <uni-datetime-picker v-model="dateFrom" type="date" @change="reload" />
            </view>
            <text class="date-separator">→</text>
            <view class="date-box">
              <text class="date-label">结束</text>
              <uni-datetime-picker v-model="dateTo" type="date" @change="reload" />
            </view>
          </view>
        </view>

        <view v-if="loading" class="state-card board-state">
          <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
          <text class="empty-title">正在同步机台排程</text>
          <text class="empty-desc">从排产服务加载机台、任务和时间窗口</text>
        </view>

        <view v-else-if="initialized && !timelineMachines.length" class="state-card board-state">
          <uni-icons type="info" size="34" color="#94a3b8" />
          <text class="empty-title">暂无机台排程</text>
          <text class="empty-desc">请调整日期、机台或搜索条件后重试</text>
        </view>

        <view v-else class="schedule-board">
          <view :class="detailCollapsed ? 'left-panel collapsed' : 'left-panel'">
            <view class="panel-header">
              <view class="panel-title-row">
                <view class="panel-title-wrap">
                  <text class="panel-title">{{ detailCollapsed ? '机台任务' : '机台任务明细' }}</text>
                  <text class="panel-count">{{ totalMachines }}台</text>
                </view>
                <button class="detail-toggle-btn" @click="toggleDetailCollapsed">
                  {{ detailCollapsed ? '明细' : '窄栏' }}
                </button>
              </view>
              <view class="panel-actions">
                <button class="fold-btn" @click="toggleAll">
                  {{ allExpanded ? '收起全部 ▲' : '展开全部 ▼' }}
                </button>
              </view>
            </view>
            <scroll-view scroll-y class="panel-body">
              <view v-for="machine in timelineMachines" :key="'l-' + machine.name" class="machine-group">
                <view class="machine-group-header" @click="toggleMachine(machine)">
                  <text class="expand-icon">{{ machine.expanded ? '▼' : '▶' }}</text>
                  <text class="mg-name">{{ machine.name }}</text>
                  <text v-if="machine.type" class="mg-type">{{ machine.type }}</text>
                  <text :class="machineLoadRate(machine) > 90 ? 'mg-stats high' : 'mg-stats'">
                    {{ machine.tasks.length }}件 / {{ formatHours(machine.total_hours) }} / {{ machineLoadRate(machine) }}%
                  </text>
                </view>
                <template v-if="machine.expanded">
                  <view
                    v-for="(task, idx) in machine.tasks"
                    :key="'left-' + taskKey(task, idx)"
                    :class="isTaskActive(machine, task, idx) ? 'left-task-card active' : 'left-task-card'"
                    @click="focusTimelineTask(machine, task, idx)"
                  >
                    <view class="tc-row">
                      <text class="tc-item">{{ shortName(task.item) }}</text>
                      <text class="process-tag">{{ stageLabel(task.process_type) }}</text>
                    </view>
                    <view v-if="!detailCollapsed" class="tc-row tc-meta">
                      <text>模具: {{ displayText(task.mold_code) }}</text>
                      <text>项目: {{ displayText(task.project_code) }}</text>
                    </view>
                    <view v-if="!detailCollapsed" class="tc-row tc-meta">
                      <text>工单: {{ displayText(task.gongdan_id || task.reference) }}</text>
                      <text>数量: {{ displayText(task.quantity) }}</text>
                    </view>
                    <view v-if="!detailCollapsed" class="tc-row tc-meta">
                      <text>工序行号: {{ displayText(task.reference) }}</text>
                    </view>
                    <view v-if="!detailCollapsed" class="tc-row tc-meta">
                      <text>工时: {{ formatHours(displayTaskHours(task)) }}</text>
                      <text :class="['mini-status', statusClass(task.status)]">{{ statusText(task.status) }}</text>
                    </view>
                    <view v-if="!detailCollapsed && task.face_name" class="tc-row tc-meta">
                      <text>加工面: {{ task.face_name }}</text>
                    </view>
                    <view class="tc-time">{{ dateText(displayTaskStart(task)) }} ~ {{ dateText(displayTaskEnd(task)) }}</view>
                  </view>
                </template>
              </view>
            </scroll-view>
          </view>

          <view class="right-panel">
            <scroll-view scroll-x class="timeline-hscroll" :scroll-left="timelineScrollLeft" scroll-with-animation>
              <view class="timeline-canvas" :style="{ width: chartTrackWidth + 'rpx' }">
                <view class="timeline-header">
                  <view class="chart-label-header"></view>
                  <view
                    v-for="tick in timeTicks"
                    :key="'tick-' + tick.key"
                    class="time-tick"
                    :style="{ left: tick.left + 'rpx' }"
                  >
                    <text>{{ tick.text }}</text>
                  </view>
                </view>
                <scroll-view scroll-y class="timeline-vscroll" :scroll-into-view="activeChartRowId" scroll-with-animation>
                  <view class="timeline-body">
                    <view
                      v-for="row in timelineRows"
                      :key="'chart-' + row.key"
                      :id="chartRowDomId(row)"
                      :class="chartRowClass(row)"
                      @click="row.type === 'task' ? openChartTaskDetail(row.machine, row.task) : toggleMachine(row.machine)"
                    >
                      <view :class="row.type === 'machine' ? 'chart-label machine-label' : 'chart-label task-label'">
                        {{ row.type === 'machine' ? row.machine.name : shortName(row.task.item) }}
                      </view>
                      <view v-for="tick in timeTicks" :key="row.key + '-grid-' + tick.key" class="time-grid" :style="{ left: tick.left + 'rpx' }" />
                      <template v-if="row.type === 'machine'">
                        <template v-for="(task, idx) in row.machine.tasks" :key="'summary-' + row.machine.name + '-' + taskKey(task, idx)">
                          <view
                            v-if="barWidth(task) > 0"
                            :class="summaryGanttBarClass(row.machine, task, idx)"
                            :style="{ left: barLeft(task) + 'rpx', width: barWidth(task) + 'rpx', background: taskColor(task) }"
                            @click.stop="openChartTaskDetail(row.machine, task)"
                          >
                            <text v-if="barWidth(task) > 120">{{ formatHours(displayTaskHours(task)) }}</text>
                          </view>
                        </template>
                      </template>
                      <template v-if="row.type === 'task'">
                        <view class="row-line" />
                        <view
                          v-if="barWidth(row.task) > 0"
                          :class="ganttBarClass(row)"
                          :style="{ left: barLeft(row.task) + 'rpx', width: barWidth(row.task) + 'rpx', background: taskColor(row.task) }"
                        >
                          <text v-if="barWidth(row.task) > 90">{{ shortName(row.task.item) }} {{ formatHours(displayTaskHours(row.task)) }}</text>
                        </view>
                      </template>
                    </view>
                  </view>
                </scroll-view>
              </view>
            </scroll-view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space" />
    </z-paging>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detailTask.item || detailPart.item || detailTask.reference, '任务详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detailTask.gongdan_id || detailTask.reference) }} / {{ displayText(detailPart.mold_code || detailTask.mold_code) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view v-if="detailLoading" class="popup-loading">
          <uni-icons type="spinner-cycle" size="30" color="#2563eb" />
          <text>详情加载中...</text>
        </view>
        <template v-else>
          <view class="detail-section">
            <text class="detail-title">当前工序</text>
            <view class="detail-grid">
              <view><text>工序</text><text>{{ stageLabel(detailTask.process_type) }}</text></view>
              <view><text>机台</text><text>{{ displayText(detailTask.resource) }}</text></view>
              <view><text>状态</text><text>{{ detailTask.is_outsourced ? '委外' : statusText(detailTask.status) }}</text></view>
              <view><text>数量</text><text>{{ displayText(detailTask.quantity) }}</text></view>
              <view><text>工时</text><text>{{ formatHours(detailTask.hours) }}</text></view>
              <view><text>面别</text><text>{{ displayText(detailTask.face_name) }}</text></view>
              <view><text>开始</text><text>{{ dateText(detailTask.startdate) }}</text></view>
              <view><text>结束</text><text>{{ dateText(detailTask.enddate) }}</text></view>
            </view>
          </view>

          <view class="detail-section">
            <text class="detail-title">工件信息</text>
            <view class="detail-grid">
              <view><text>工件</text><text>{{ displayText(detailPart.item) }}</text></view>
              <view><text>模具</text><text>{{ displayText(detailPart.mold_code) }}</text></view>
              <view><text>项目</text><text>{{ displayText(detailPart.project_code) }}</text></view>
              <view><text>分类</text><text>{{ displayText(detailPart.category || detailPart.subcategory) }}</text></view>
            </view>
          </view>

          <view v-if="detailOperations.length" class="detail-section">
            <text class="detail-title">工序设备清单</text>
            <view v-for="operation in detailOperations" :key="operation.reference + '-' + operation.process_type" class="detail-operation">
              <view>
                <text>{{ stageLabel(operation.process_type) }}</text>
                <text>{{ displayText(operation.reference) }}</text>
              </view>
              <view>
                <text>{{ displayText(operation.resource || (operation.is_outsourced ? '委外' : '未分配')) }}</text>
                <text>{{ statusText(operation.status) }}</text>
              </view>
            </view>
          </view>
        </template>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { machineScheduleApi } from '../../api/scheduling/machineSchedule'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'

const paging = ref(null)
const detailPopup = ref(null)
const toast = useToast()

const initialized = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const machines = ref([])
const visibleMachines = ref([])
const resources = ref([])
const selectedResource = ref('')
const searchText = ref('')
const dateFrom = ref(todayText())
const dateTo = ref(todayText())
const viewScale = ref('day')
const timeMin = ref('')
const timeMax = ref('')
const totalMachines = ref(0)
const currentPage = ref(1)
const pageSize = ref(8)
const windowDays = ref(1)
const detailData = ref({})
const allExpanded = ref(true)
const detailCollapsed = ref(false)
const activeTaskKey = ref('')
const activeChartRowId = ref('')
const timelineScrollLeft = ref(0)
const CHART_LABEL_WIDTH = 220
const pageSizeOptions = [6, 8, 12, 16]

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderRadius: '16rpx',
  color: '#0f172a',
}
const scaleOptions = [
  { value: '4h', text: '4小时' },
  { value: 'half', text: '半天' },
  { value: 'day', text: '按天' },
]
const statusTextMap = {
  pending: '待排',
  scheduled: '已排',
  running: '执行中',
  paused: '暂停',
  sendback: '已派回',
  completed: '完成',
  canceled: '已取消',
  proposed: '待排',
  approved: '已批',
  confirmed: '确认',
  closed: '关闭',
}
const stageMap = {
  S: 'CNC开粗',
  SS: 'CNC精铣',
  SS_PIN: 'CNC精铣-拼料',
  Z: '钻床',
  X: '铣床',
  CM: '粗磨',
  JM: '精磨',
  M: '大水磨',
  PM: '拼磨',
  YM: '小磨床',
  MZ: '磨直角',
  PTR: '普通热处理',
  ZKR: '真空热处理',
  SL: '深冷热处理',
  CSL: '超深冷热处理',
  CK: '车床',
  WZ: '中丝',
  WC: '快丝',
  WE: '慢丝',
  DK: '雕刻',
  EDM: '放电加工',
  QC: '质检',
  BH: '补焊',
  DH: '点焊',
  PG: '抛光',
  DG: '攻牙',
}
const colorMap = {
  S: '#2563eb',
  SS: '#1d4ed8',
  SS_PIN: '#3b82f6',
  Z: '#64748b',
  X: '#4f46e5',
  CM: '#16a34a',
  JM: '#22c55e',
  M: '#15803d',
  PM: '#65a30d',
  YM: '#84cc16',
  PTR: '#dc2626',
  ZKR: '#b91c1c',
  SL: '#ef4444',
  CSL: '#f87171',
  CK: '#0891b2',
  WZ: '#d97706',
  WC: '#f59e0b',
  WE: '#ea580c',
  DK: '#7c3aed',
  EDM: '#9333ea',
  QC: '#94a3b8',
}

const detailPart = computed(() => detailData.value?.part || {})
const detailTask = computed(() => detailData.value?.current_task || {})
const detailOperations = computed(() => detailData.value?.operations || [])
const timelineMachines = computed(() => (visibleMachines.value.length ? visibleMachines.value : machines.value))
const pageTotal = computed(() => Math.max(Math.ceil((totalMachines.value || 0) / Math.max(pageSize.value || 1, 1)), 1))
const pageSizeLabels = computed(() => pageSizeOptions.map((item) => `${item}/页`))
const pageSizeIndex = computed(() => Math.max(pageSizeOptions.indexOf(Number(pageSize.value)), 0))
const resourceLabels = computed(() => ['全部机台', ...resources.value])
const resourceIndex = computed(() => Math.max(resourceLabels.value.indexOf(selectedResource.value || '全部机台'), 0))
const totalTasks = computed(() => timelineMachines.value.reduce((sum, item) => sum + (item.tasks?.length || 0), 0))
const loadRate = computed(() => {
  const days = Math.max(Number(windowDays.value) || 1, 1)
  const used = timelineMachines.value.reduce((sum, item) => sum + Number(item.total_hours || 0), 0)
  const cap = timelineMachines.value.length * 24 * days
  return cap > 0 ? Math.round((used / cap) * 1000) / 10 : 0
})
const scopeText = computed(() => {
  const parts = [`${dateFrom.value || '-'} 至 ${dateTo.value || '-'}`]
  if (selectedResource.value) parts.push(selectedResource.value)
  if (searchText.value) parts.push(`搜索 ${searchText.value}`)
  return parts.join(' / ')
})
const chartTickCount = computed(() => {
  const { min, max } = timeRange.value
  return Math.max(Math.ceil((max - min) / getTickStep()) + 1, 4)
})
const chartTrackWidth = computed(() => {
  const ticks = chartTickCount.value
  const widthMap = { '4h': 210, half: 170, day: 150 }
  return CHART_LABEL_WIDTH + Math.max(ticks * (widthMap[viewScale.value] || 150), 620)
})
const timelineRows = computed(() => {
  const rows = []
  timelineMachines.value.forEach((machine) => {
    rows.push({ key: `m-${machine.name}`, type: 'machine', machine })
    if (machine.expanded) {
      ;(machine.tasks || []).forEach((task, index) => {
        rows.push({ key: `t-${machine.name}-${taskKey(task, index)}`, type: 'task', machine, task })
      })
    }
  })
  return rows
})
const timeRange = computed(() => {
  let min = parseTime(dateFrom.value ? `${dateFrom.value} 00:00:00` : timeMin.value)
  let max = parseTime(dateTo.value ? `${dateTo.value} 23:59:59` : timeMax.value)
  if (!min) min = parseTime(timeMin.value) || Date.now()
  if (!max || max <= min) max = min + 24 * 3600000
  return { min, max }
})
const timeTicks = computed(() => {
  const ticks = []
  const { min, max } = timeRange.value
  const step = getTickStep()
  let cursor = alignTick(min)
  while (cursor <= max) {
    ticks.push({
      key: cursor,
      left: timeToX(cursor),
      text: viewScale.value === 'day' ? formatDate(cursor, 'MM/DD') : formatDate(cursor, 'MM/DD HH:mm'),
    })
    cursor += step
  }
  return ticks
})

function todayText() {
  const date = new Date()
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}
function pad2(value) {
  return String(value).padStart(2, '0')
}
function trimText(value) {
  return String(value ?? '').trim()
}
function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}
function parseTime(value) {
  if (!value) return 0
  const raw = String(value)
  let time = new Date(raw).getTime()
  if (!Number.isFinite(time)) {
    time = new Date(raw.replace(/-/g, '/').replace('T', ' ')).getTime()
  }
  return Number.isFinite(time) ? time : 0
}
function formatDate(value, pattern = 'MM/DD HH:mm') {
  const date = value instanceof Date ? value : new Date(value)
  const time = date.getTime()
  if (!Number.isFinite(time)) return '-'
  const map = {
    YYYY: date.getFullYear(),
    MM: pad2(date.getMonth() + 1),
    DD: pad2(date.getDate()),
    HH: pad2(date.getHours()),
    mm: pad2(date.getMinutes()),
  }
  return pattern.replace(/YYYY|MM|DD|HH|mm/g, (key) => map[key])
}
function dateText(value) {
  const time = parseTime(value)
  return time ? formatDate(time) : '-'
}
function shortDate(value) {
  const time = parseTime(value)
  return time ? formatDate(time, 'MM/DD HH:mm') : '-'
}
function shortName(name) {
  const text = displayText(name)
  if (text === '-') return text
  const parts = text.split('-')
  return parts.length > 1 ? parts.slice(1).join('-') : text
}
function formatHours(value) {
  const number = Number(value)
  return Number.isFinite(number) ? `${number.toFixed(1)}h` : '-'
}
function getTickStep() {
  const stepMap = { '4h': 4 * 3600000, half: 12 * 3600000, day: 24 * 3600000 }
  return stepMap[viewScale.value] || stepMap.day
}
function stageLabel(value) {
  return stageMap[trimText(value).toUpperCase()] || displayText(value)
}
function processColor(value) {
  return colorMap[trimText(value).toUpperCase()] || '#2563eb'
}
function taskColor(task) {
  if (task?.is_outsourced) return 'repeating-linear-gradient(45deg,#ef4444,#ef4444 8rpx,#fca5a5 8rpx,#fca5a5 16rpx)'
  return processColor(task?.process_type)
}
function statusText(status) {
  return statusTextMap[trimText(status)] || displayText(status, '待排')
}
function statusClass(status) {
  const value = trimText(status)
  if (['completed', 'closed'].includes(value)) return 'success'
  if (['running', 'approved', 'confirmed'].includes(value)) return 'processing'
  if (['paused', 'sendback'].includes(value)) return 'warning'
  if (['canceled'].includes(value)) return 'danger'
  return 'default'
}
function progressWidth(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.max(0, Math.min(number, 100))
}
function machineLoadRate(machine) {
  const days = Math.max(Number(windowDays.value) || 1, 1)
  const total = Number(machine?.total_hours || 0)
  return Math.round((total / Math.max(24 * days, 1)) * 1000) / 10
}
function displayTaskStart(task) {
  return task?.startdate || task?.visible_startdate || ''
}
function displayTaskEnd(task) {
  return task?.enddate || task?.visible_enddate || ''
}
function displayTaskHours(task) {
  return task?.hours ?? task?.visible_hours ?? null
}
function taskKey(task, index) {
  return `${task?.reference || task?.item || 'task'}-${index}`
}
function safeDomId(value) {
  return String(value || 'row').replace(/[^a-zA-Z0-9_-]/g, '_')
}
function taskIdentity(machine, task, index = 0) {
  return `${machine?.name || 'machine'}::${taskKey(task, index)}`
}
function chartTaskDomId(machine, task, index = findTaskIndex(machine, task)) {
  return `machine-chart-${safeDomId(taskIdentity(machine, task, index))}`
}
function chartRowDomId(row) {
  if (row.type === 'machine') return `machine-chart-${safeDomId(row.machine?.name)}`
  return chartTaskDomId(row.machine, row.task)
}
function findTaskIndex(machine, task) {
  const tasks = Array.isArray(machine?.tasks) ? machine.tasks : []
  const reference = trimText(task?.reference)
  const item = trimText(task?.item)
  return Math.max(tasks.findIndex((row) => (
    (reference && trimText(row.reference) === reference)
    || (item && trimText(row.item) === item && trimText(row.startdate) === trimText(task?.startdate))
  )), 0)
}
function isTaskActive(machine, task, index = findTaskIndex(machine, task)) {
  return activeTaskKey.value === taskIdentity(machine, task, index)
}
function focusTimelineTask(machine, task, index = findTaskIndex(machine, task)) {
  activeTaskKey.value = taskIdentity(machine, task, index)
  activeChartRowId.value = chartTaskDomId(machine, task, index)
  timelineScrollLeft.value = Math.max(barLeft(task) - CHART_LABEL_WIDTH - 80, 0)
}
function chartRowClass(row) {
  if (row.type === 'machine') return 'chart-row machine-row'
  return isTaskActive(row.machine, row.task) ? 'chart-row task-row active' : 'chart-row task-row'
}
function ganttBarClass(row) {
  const classes = ['gantt-bar']
  if (row?.task?.is_outsourced) classes.push('outsourced')
  if (isTaskActive(row.machine, row.task)) classes.push('active')
  return classes.join(' ')
}
function summaryGanttBarClass(machine, task, index) {
  const classes = ['gantt-bar', 'summary-bar']
  if (task?.is_outsourced) classes.push('outsourced')
  if (isTaskActive(machine, task, index)) classes.push('active')
  return classes.join(' ')
}
function alignTick(min) {
  const date = new Date(min)
  date.setMinutes(0, 0, 0)
  if (viewScale.value === 'day') date.setHours(0)
  else if (viewScale.value === 'half') date.setHours(date.getHours() < 12 ? 0 : 12)
  else date.setHours(Math.floor(date.getHours() / 4) * 4)
  const value = date.getTime()
  if (value >= min) return value
  return value + getTickStep()
}
function timeToX(time) {
  const { min, max } = timeRange.value
  const span = Math.max(max - min, 1)
  const usableWidth = Math.max(chartTrackWidth.value - CHART_LABEL_WIDTH, 1)
  return CHART_LABEL_WIDTH + Math.max(0, Math.round(((time - min) / span) * usableWidth))
}
function barLeft(task) {
  const start = parseTime(displayTaskStart(task))
  if (!start) return 0
  return Math.max(0, Math.min(timeToX(start), chartTrackWidth.value))
}
function barWidth(task) {
  const start = parseTime(displayTaskStart(task))
  const end = parseTime(displayTaskEnd(task))
  if (!start || !end || end <= start) return 0
  return Math.max(timeToX(end) - timeToX(start), 14)
}
function normalizeMachine(machine = {}) {
  return {
    ...machine,
    expanded: allExpanded.value,
    tasks: Array.isArray(machine.tasks) ? machine.tasks : [],
  }
}
function completePaging(pageNo, pageRows, total) {
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(pageRows, total)
    return
  }
  paging.value?.complete?.(pageRows)
}
async function loadMachines(pageNo = 1, pageLimit = pageSize.value, replace = true) {
  if (!initialized.value) {
    paging.value?.complete?.([])
    return
  }
  currentPage.value = pageNo
  pageSize.value = pageLimit || 8
  loading.value = true
  try {
    const response = await machineScheduleApi.list({
      from: dateFrom.value,
      to: dateTo.value,
      search: searchText.value,
      resource: selectedResource.value,
      page: currentPage.value,
      page_size: pageSize.value,
    })
    if (response?.code !== 200 || response?.data?.error) {
      toast.showToast(response?.data?.error || response?.msg || '加载机台排程失败')
    }
    const data = response?.data || {}
    const nextMachines = (Array.isArray(data.machines) ? data.machines : []).map(normalizeMachine)
    machines.value = replace ? nextMachines : [...machines.value, ...nextMachines]
    visibleMachines.value = nextMachines
    resources.value = Array.isArray(data.resources) ? data.resources : resources.value
    timeMin.value = data.time_min || ''
    timeMax.value = data.time_max || ''
    totalMachines.value = Number(data.total || machines.value.length || 0)
    windowDays.value = Number(data.window_days || windowDays.value || 1)
    completePaging(pageNo, nextMachines, totalMachines.value)
  } catch (error) {
    toast.showToast(error?.message || '加载机台排程失败')
    paging.value?.complete?.(false)
  } finally {
    loading.value = false
  }
}
async function queryMachines(pageNo = 1, pageLimit = pageSize.value) {
  await loadMachines(pageNo, pageLimit, true)
}
function reload() {
  nextTick(() => loadMachines(1, pageSize.value, true))
}
function changePage(page) {
  const nextPage = Math.min(Math.max(Number(page) || 1, 1), pageTotal.value)
  if (nextPage === currentPage.value || loading.value) return
  loadMachines(nextPage, pageSize.value, true)
}
function handlePageSizeChange(event) {
  const nextSize = pageSizeOptions[Number(event.detail.value)] || pageSize.value
  if (nextSize === pageSize.value) return
  pageSize.value = nextSize
  loadMachines(1, nextSize, true)
}
function setViewScale(value) {
  viewScale.value = value
}
function handleResourceChange(event) {
  const label = resourceLabels.value[Number(event.detail.value)] || '全部机台'
  selectedResource.value = label === '全部机台' ? '' : label
  reload()
}
function toggleAll() {
  allExpanded.value = !allExpanded.value
  machines.value.forEach((machine) => {
    machine.expanded = allExpanded.value
  })
  visibleMachines.value.forEach((machine) => {
    machine.expanded = allExpanded.value
  })
}
function toggleDetailCollapsed() {
  detailCollapsed.value = !detailCollapsed.value
}
function toggleMachine(machine) {
  machine.expanded = !machine.expanded
}
function openChartTaskDetail(machine, task) {
  focusTimelineTask(machine, task)
  openTaskDetail(machine, task)
}
async function openTaskDetail(machine, task) {
  detailData.value = {
    part: {
      item: task?.item || '',
      mold_code: task?.mold_code || '',
      project_code: task?.project_code || '',
    },
    current_task: {
      ...task,
      resource: machine?.name || task?.resource || '',
    },
    operations: [],
  }
  detailPopup.value?.open?.('bottom')
  detailLoading.value = true
  const response = await machineScheduleApi.detail({
    reference: task?.reference,
    item: task?.item,
  })
  if (response?.code === 200 && !response?.data?.error) {
    detailData.value = response.data || detailData.value
  } else {
    toast.showToast(response?.data?.error || response?.msg || '加载详情失败')
  }
  detailLoading.value = false
}
function closeDetail() {
  detailPopup.value?.close?.()
}

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:machine:list', 'scheduling:smart:list', 'scheduling:preplan:query'])
  if (initialized.value) reload()
})
onShow(() => {
  if (initialized.value && !machines.value.length) reload()
})
</script>

<style scoped>
.page,.page-paging { min-height:100vh; background:#f0f2f5; box-sizing:border-box; }
.schedule-page { min-height:100vh; padding:12rpx 14rpx 0; box-sizing:border-box; background:#f0f2f5; }
.filter-bar { padding:12rpx; background:#fff; border:2rpx solid #e8edf5; border-radius:12rpx 12rpx 0 0; display:flex; flex-direction:column; gap:10rpx; box-sizing:border-box; overflow:visible; }
.filter-line { width:100%; display:flex; align-items:center; gap:8rpx; min-width:0; box-sizing:border-box; }
.search-line { height:56rpx; gap:0; border:2rpx solid #dbe5f1; border-radius:10rpx; background:#f8fafc; overflow:hidden; }
.search-box { flex:1; min-width:0; height:56rpx; overflow:hidden; border:0; border-radius:0; box-sizing:border-box; }
.search-box :deep(.uni-easyinput__content) { min-height:56rpx; height:56rpx; background:#f8fafc !important; border:0 !important; }
.search-box :deep(.uni-easyinput__content-input) { height:56rpx; min-height:56rpx; padding-left:18rpx !important; font-size:23rpx; color:#0f172a; }
.search-box :deep(.uni-easyinput__placeholder-class) { color:#94a3b8; font-size:22rpx; }
button::after { border:0; }
.search-btn,.fold-btn,.detail-toggle-btn,.scale-btn,.page-btn { margin:0; padding:0; border:0; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.search-btn { width:58rpx; height:56rpx; border:0; border-left:2rpx solid #e2e8f0; border-radius:0; background:#fff; flex-shrink:0; }
.filter-label { color:#334155; font-size:23rpx; white-space:nowrap; }
.tool-line { min-height:48rpx; justify-content:space-between; }
.scale-filter { flex:1; min-width:0; display:flex; align-items:center; gap:8rpx; }
.scale-group { display:flex; align-items:center; gap:4rpx; flex-wrap:nowrap; }
.scale-btn { height:48rpx; min-width:76rpx; padding:0 14rpx; border-radius:8rpx; background:#fff; border:2rpx solid #dbe5f1; color:#0f172a; font-size:22rpx; line-height:48rpx; white-space:nowrap; flex-shrink:0; }
.scale-btn.active { background:#2563eb; border-color:#2563eb; color:#fff; }
.date-filter { min-width:0; height:60rpx; gap:8rpx; }
.date-box { flex:1; min-width:0; height:60rpx; padding:0 10rpx; border:2rpx solid #dbe5f1; border-radius:10rpx; background:#f8fafc; display:flex; align-items:center; gap:7rpx; box-sizing:border-box; overflow:hidden; }
.date-label { color:#64748b; font-size:19rpx; font-weight:900; flex-shrink:0; }
.date-box :deep(.uni-date) { flex:1; min-width:0; width:auto; }
.date-box :deep(.uni-date-editor) { height:54rpx; min-height:54rpx; padding:0 !important; border:0 !important; background:transparent !important; }
.date-box :deep(.uni-date__x-input) { height:54rpx; line-height:54rpx; font-size:23rpx; color:#0f172a; }
.date-box :deep(.uni-date-x) { background:transparent !important; }
.date-box :deep(.uni-icons) { font-size:18px !important; color:#94a3b8 !important; }
.date-separator { width:24rpx; text-align:center; color:#94a3b8; font-size:22rpx; flex-shrink:0; }
.tool-actions { display:flex; align-items:center; gap:8rpx; flex-shrink:0; }
.load-row { display:flex; align-items:center; gap:4rpx; color:#334155; font-size:20rpx; white-space:nowrap; }
.load-high { color:#ef4444; font-weight:900; }
.load-ok { color:#16a34a; font-weight:900; }
.pager { display:flex; align-items:center; gap:5rpx; flex-shrink:0; }
.page-btn { width:42rpx; height:48rpx; border-radius:8rpx; background:#fff; border:2rpx solid #dbe5f1; }
.page-btn[disabled] { opacity:.42; background:#f8fafc; }
.page-mini { height:48rpx; min-width:82rpx; padding:0 12rpx; border-radius:8rpx; background:#eff6ff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; gap:4rpx; color:#2563eb; font-size:22rpx; font-weight:900; box-sizing:border-box; }
.page-size { height:48rpx; min-width:94rpx; padding:0 10rpx; border-radius:8rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:4rpx; color:#334155; font-size:21rpx; font-weight:800; box-sizing:border-box; white-space:nowrap; }
@media screen and (max-width: 430px) {
  .tool-line { flex-wrap:wrap; gap:8rpx; }
  .scale-filter { flex:1 1 100%; }
  .scale-group { flex:1; }
  .scale-btn { flex:1; min-width:0; padding:0 8rpx; }
  .tool-actions { width:100%; justify-content:flex-end; }
  .load-row { margin-right:auto; }
  .page-size { min-width:86rpx; padding:0 8rpx; }
}
.schedule-board { height:calc(100vh - 188rpx); min-height:720rpx; display:flex; gap:12rpx; padding-top:10rpx; box-sizing:border-box; overflow:hidden; }
.left-panel,.right-panel { background:#fff; border:2rpx solid #e8edf5; border-radius:10rpx; box-shadow:0 2rpx 8rpx rgba(15,23,42,.04); overflow:hidden; box-sizing:border-box; }
.left-panel { width:420rpx; min-width:420rpx; display:flex; flex-direction:column; transition:width .18s ease,min-width .18s ease; }
.left-panel.collapsed { width:300rpx; min-width:300rpx; }
.right-panel { flex:1; min-width:0; display:flex; flex-direction:column; }
.panel-header { min-height:58rpx; padding:8rpx 10rpx; border-bottom:2rpx solid #eef2f7; background:#fafafa; display:flex; flex-direction:column; gap:6rpx; box-sizing:border-box; }
.panel-title-row { width:100%; display:flex; align-items:center; justify-content:space-between; gap:8rpx; min-width:0; }
.panel-title-wrap { flex:1; min-width:0; display:flex; align-items:center; gap:8rpx; }
.panel-title { color:#0f172a; font-size:24rpx; line-height:1.2; font-weight:900; }
.panel-count { min-width:58rpx; height:34rpx; padding:0 10rpx; border-radius:6rpx; border:2rpx solid #93c5fd; background:#eff6ff; color:#2563eb; font-size:20rpx; line-height:30rpx; font-weight:900; box-sizing:border-box; }
.panel-actions { width:100%; display:flex; align-items:center; justify-content:flex-end; gap:6rpx; flex-shrink:0; }
.detail-toggle-btn { margin:0; padding:0 10rpx; height:38rpx; border:0; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; line-height:38rpx; font-weight:900; white-space:nowrap; box-sizing:border-box; }
.fold-btn { height:38rpx; padding:0 8rpx; background:transparent; color:#0f172a; font-size:20rpx; line-height:38rpx; white-space:nowrap; }
.panel-body { flex:1; min-height:0; height:100%; }
.machine-group { border-bottom:2rpx solid #f1f5f9; }
.machine-group-header { min-height:54rpx; padding:8rpx 10rpx; background:#fafafa; border-bottom:2rpx solid #eef2f7; display:flex; align-items:center; gap:7rpx; box-sizing:border-box; }
.expand-icon { width:22rpx; color:#94a3b8; font-size:18rpx; flex-shrink:0; }
.mg-name { color:#0f172a; font-size:22rpx; font-weight:900; }
.mg-type { color:#94a3b8; font-size:18rpx; white-space:nowrap; }
.mg-stats { margin-left:auto; color:#2563eb; font-size:20rpx; line-height:1.25; text-align:right; }
.mg-stats.high { color:#ef4444; font-weight:900; }
.left-task-card { margin:6rpx 8rpx; padding:10rpx 12rpx; border-radius:8rpx; border:2rpx solid #e2e8f0; background:#fff; box-sizing:border-box; }
.left-task-card.active { border-color:#2563eb; background:#eff6ff; box-shadow:0 0 0 2rpx rgba(37,99,235,.12); }
.left-panel.collapsed .panel-header { gap:0; padding:8rpx; }
.left-panel.collapsed .panel-title { display:block; font-size:22rpx; }
.left-panel.collapsed .panel-title-wrap { flex-direction:column; align-items:flex-start; gap:4rpx; }
.left-panel.collapsed .panel-count { display:inline-flex; align-items:center; justify-content:center; }
.left-panel.collapsed .panel-actions { display:none; }
.left-panel.collapsed .detail-toggle-btn { padding:0 8rpx; min-width:62rpx; }
.left-panel.collapsed .machine-group-header { padding:8rpx; gap:5rpx; }
.left-panel.collapsed .mg-type { display:none; }
.left-panel.collapsed .mg-stats { max-width:88rpx; font-size:18rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.left-panel.collapsed .left-task-card { margin:5rpx 6rpx; padding:8rpx; }
.left-panel.collapsed .tc-row { margin-bottom:0; gap:6rpx; }
.left-panel.collapsed .tc-time { margin-top:6rpx; font-size:18rpx; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.left-panel.collapsed .process-tag { max-width:82rpx; height:30rpx; line-height:26rpx; font-size:17rpx; padding:0 6rpx; }
.tc-row { display:flex; align-items:center; gap:8rpx; margin-bottom:4rpx; min-width:0; }
.tc-row:last-child { margin-bottom:0; }
.tc-item { flex:1; min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.process-tag { max-width:112rpx; height:34rpx; padding:0 8rpx; border-radius:6rpx; background:#eff6ff; border:2rpx solid #93c5fd; color:#2563eb; font-size:18rpx; line-height:30rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; flex-shrink:0; }
.tc-meta { color:#64748b; font-size:19rpx; line-height:1.35; flex-wrap:wrap; }
.tc-time { margin-top:6rpx; color:#2563eb; font-size:19rpx; line-height:1.35; font-weight:800; }
.mini-status { height:32rpx; padding:0 10rpx; border-radius:999rpx; font-size:18rpx; line-height:32rpx; font-weight:900; }
.mini-status.default { background:#eff6ff; color:#2563eb; }
.mini-status.processing { background:#ecfeff; color:#0891b2; }
.mini-status.success { background:#ecfdf5; color:#16a34a; }
.mini-status.warning { background:#fffbeb; color:#b45309; }
.mini-status.danger { background:#fff1f2; color:#e11d48; }
.timeline-hscroll { flex:1; min-height:0; height:100%; white-space:nowrap; }
.timeline-canvas { min-height:100%; background:#fff; position:relative; }
.timeline-header { position:relative; height:58rpx; border-bottom:2rpx solid #e8edf5; background:#fafafa; box-sizing:border-box; }
.chart-label-header { position:absolute; left:0; top:0; bottom:0; width:220rpx; border-right:2rpx solid #e8edf5; background:#fafafa; z-index:4; }
.time-tick { position:absolute; top:0; bottom:0; border-left:2rpx solid #e8edf5; box-sizing:border-box; }
.time-tick text { display:block; margin-top:18rpx; margin-left:8rpx; color:#64748b; font-size:20rpx; font-weight:800; white-space:nowrap; }
.timeline-vscroll { height:calc(100vh - 210rpx); min-height:700rpx; }
.timeline-body { position:relative; min-height:100%; }
.chart-row { position:relative; border-bottom:2rpx solid #f1f5f9; box-sizing:border-box; }
.machine-row { height:54rpx; background:#fafafa; border-bottom-color:#e8edf5; }
.task-row { height:68rpx; background:#fff; }
.task-row:active { background:#eff6ff; }
.task-row.active { background:#eff6ff; }
.chart-label { position:absolute; left:0; top:0; bottom:0; width:220rpx; padding:0 14rpx; border-right:2rpx solid #e8edf5; background:rgba(255,255,255,.97); display:flex; align-items:center; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; z-index:3; }
.machine-label { background:#fafafa; color:#0f172a; font-weight:900; }
.task-label { padding-left:26rpx; color:#475569; font-weight:700; }
.time-grid { position:absolute; top:0; bottom:0; width:2rpx; background:#eef2f7; z-index:1; }
.row-line { position:absolute; left:220rpx; right:0; top:33rpx; height:2rpx; background:#edf2f7; z-index:1; }
.gantt-bar { position:absolute; top:22rpx; height:28rpx; min-width:14rpx; border-radius:6rpx; box-shadow:0 2rpx 8rpx rgba(37,99,235,.2); z-index:2; display:flex; align-items:center; justify-content:center; overflow:hidden; box-sizing:border-box; }
.gantt-bar.summary-bar { top:18rpx; height:18rpx; min-width:8rpx; border-radius:5rpx; opacity:.82; z-index:3; }
.gantt-bar.outsourced { border:2rpx solid #fca5a5; }
.gantt-bar.active { top:18rpx; height:36rpx; z-index:5; box-shadow:0 6rpx 18rpx rgba(37,99,235,.34); }
.gantt-bar.summary-bar.active { top:14rpx; height:26rpx; opacity:1; }
.gantt-bar text { max-width:100%; padding:0 10rpx; color:#fff; font-size:18rpx; line-height:28rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.state-card { margin:20rpx 24rpx 0; min-height:260rpx; padding:24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; box-sizing:border-box; }
.board-state { height:520rpx; margin-left:0; margin-right:0; }
.empty-title { display:block; margin-top:16rpx; color:#0f172a; font-size:29rpx; font-weight:900; }
.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.page-bottom-space { height:100rpx; padding-bottom:env(safe-area-inset-bottom); box-sizing:border-box; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow:auto; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.25; }
.popup-close { margin:0; padding:0; width:56rpx; height:56rpx; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.popup-loading { min-height:180rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:12rpx; color:#64748b; font-size:24rpx; }
.detail-section { margin-top:22rpx; }
.detail-title { display:block; color:#0f172a; font-size:27rpx; font-weight:900; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:14rpx; }
.detail-grid view { min-width:0; padding:12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; box-sizing:border-box; }
.detail-grid text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; }
.detail-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-operation { margin-top:12rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; display:flex; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.detail-operation view { flex:1; min-width:0; }
.detail-operation view:last-child { text-align:right; }
.detail-operation text:first-child { display:block; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-operation text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
