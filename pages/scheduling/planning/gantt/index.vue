<template>
  <view class="page">
    <scroll-view scroll-y class="page-scroll" :show-scrollbar="false">
      <view class="page-content">
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 计划排产</text>
            <text class="page-title">项目计划管理</text>
            <text class="page-subtitle">同步电脑端甘特计划，先查看项目计划节点，再选择模具和零件查看正式排产甘特图</text>
          </view>
          <view class="summary-badge">
            <text>{{ summaryCount }}</text>
            <text>{{ mode === 'gantt' ? '工序' : '节点' }}</text>
          </view>
        </view>

        <view class="selector-card">
          <text class="section-tip selector-scope">{{ activeScopeText }}</text>

          <view class="mode-row">
            <button :class="mode === 'plan' ? 'mode-btn active' : 'mode-btn'" @click="switchMode('plan')">二维图</button>
            <button :class="mode === 'gantt' ? 'mode-btn active' : 'mode-btn'" @click="switchMode('gantt')">甘特图</button>
          </view>

          <picker mode="selector" :range="projectLabels" :value="projectIndex" @change="handleProjectChange">
            <view class="picker-field">
              <text>{{ selectedProjectLabel }}</text>
              <uni-icons type="down" size="15" color="#94a3b8" />
            </view>
          </picker>

          <picker mode="selector" :range="moldLabels" :value="moldIndex" :disabled="!moldLabels.length" @change="handleMoldChange">
            <view :class="moldLabels.length ? 'picker-field' : 'picker-field disabled'">
              <text>{{ selectedMoldLabel }}</text>
              <uni-icons type="down" size="15" color="#94a3b8" />
            </view>
          </picker>

          <button class="part-picker" :disabled="!allParts.length || mode !== 'gantt'" @click="openPartPopup">
            <view>
              <text class="part-picker-title">工件筛选</text>
              <text class="part-picker-value">{{ selectedPartsLabel }}</text>
            </view>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </button>
        </view>

        <view v-if="mode === 'gantt' && ganttRows.length" class="chart-card">
          <view class="section-head">
            <view>
              <text class="section-title small">甘特图</text>
              <text class="section-tip">{{ activeGanttHint }}</text>
            </view>
            <view class="scale-control">
              <text class="scale-label">刻度</text>
              <button class="scale-step-btn" :disabled="scaleNum <= 1" @click.stop="stepScale(-1)">-</button>
              <input class="scale-input" type="number" :value="scaleNum" @input="handleScaleInput" />
              <picker mode="selector" :range="scaleUnitLabels" :value="scaleUnitIndex" @change="handleScaleUnitChange">
                <view class="scale-unit">
                  <text>{{ scaleUnitText }}</text>
                  <uni-icons type="down" size="12" color="#64748b" />
                </view>
              </picker>
              <button class="scale-step-btn" :disabled="scaleNum >= 99" @click.stop="stepScale(1)">+</button>
            </view>
          </view>
          <view v-if="activePreplanSessionId" class="preplan-alert">
            <uni-icons type="info" size="18" :color="preplanError ? '#faad14' : '#1677ff'" />
            <view>
              <text class="preplan-alert-title">{{ preplanError || (preplanSession?.session_code ? `正在对比预排产会话 ${preplanSession.session_code}` : '正在展示预排产结果') }}</text>
              <text class="preplan-alert-desc">{{ preplanLoading ? '正在加载预排产结果...' : '预排产页面带会话进入时，这里会额外展示预排产条形结果。' }}</text>
            </view>
          </view>
          <view v-if="preplanSummary && !preplanError" class="preplan-summary">
            <view class="preplan-summary-main">
              <text class="preplan-summary-badge">预排产</text>
              <text class="preplan-summary-code">{{ preplanSummary.sessionCode }}</text>
              <text class="preplan-summary-meta">{{ preplanSummary.modeText }}</text>
              <text class="preplan-summary-meta">{{ preplanSummary.scopeText }}</text>
            </view>
            <text class="preplan-summary-count">{{ preplanSummary.taskCount }} 道预排工序</text>
          </view>
          <view class="chart-wrap">
            <view class="chart-left">
              <view class="chart-head-cell">工序名称</view>
              <view
                v-for="row in ganttRows"
                :key="'label-' + row.key"
                :class="row.rowType === 'section' ? 'chart-section-label-row' : 'chart-label-row'"
                @click="row.rowType === 'section' ? null : openDetail(row)"
              >
                <template v-if="row.rowType === 'section'">
                  <text class="chart-section-label">{{ row.title }}</text>
                </template>
                <template v-else>
                  <view class="label-main-line">
                    <text class="chart-label-name">{{ compactOperationName(row) }}</text>
                  </view>
                  <view class="label-sub-line">
                    <text class="chart-label-time">{{ shortTime(row.startTime) }}</text>
                    <text v-if="row.resource" class="resource-tag">{{ row.resource }}</text>
                  </view>
                </template>
              </view>
            </view>
            <scroll-view scroll-x class="chart-right-scroll">
              <view class="chart-right" :style="{ width: chartTrackWidth + 'rpx' }">
                <view class="chart-time-head">
                  <view v-for="label in chartTimeLabels" :key="'head-' + label.key" class="chart-time-tick" :style="{ left: chartGridLeft(label) + 'rpx' }">
                    <text>{{ label.text }}</text>
                  </view>
                  <view v-if="todayVisible" class="today-line" :style="{ left: todayLeft + 'rpx' }">
                    <text>今日</text>
                  </view>
                </view>
                <view
                  v-for="row in ganttRows"
                  :key="'chart-' + row.key"
                  :class="row.rowType === 'section' ? 'chart-section-row' : 'chart-bar-row'"
                  @click="row.rowType === 'section' ? null : openDetail(row)"
                >
                  <template v-if="row.rowType === 'section'">
                    <view class="chart-section-band">{{ row.title }}</view>
                  </template>
                  <template v-else>
                    <view v-for="label in chartTimeLabels" :key="row.key + '-grid-' + label.key" class="chart-grid" :style="{ left: chartGridLeft(label) + 'rpx' }" />
                    <view class="chart-bg-line" />
                    <view
                      v-if="chartReserveWidth(row) > 0"
                      class="chart-reserve-tail"
                      :style="{ left: chartBarLeft(row) + chartBarWidth(row) + 'rpx', width: chartReserveWidth(row) + 'rpx' }"
                    />
                    <view
                      v-if="row.startTime && row.endTime"
                      class="chart-bar"
                      :style="{ left: chartBarLeft(row) + 'rpx', width: chartBarWidth(row) + 'rpx', background: barColor(row) }"
                    >
                      <text>{{ displayText(row.duration_display, '-') }}</text>
                    </view>
                  </template>
                </view>
              </view>
            </scroll-view>
          </view>
        </view>
      </view>

      <view v-if="loading || barsLoading" class="state-card">
        <uni-icons type="spinner-cycle" size="34" color="#2563eb" />
        <text class="empty-title">正在同步甘特计划</text>
        <text class="empty-desc">从电脑端排产服务加载计划节点和工序时间线</text>
      </view>

      <template v-else-if="mode === 'plan'">
        <view v-for="row in displayRows" :key="rowKey(row)" class="plan-card" @click="selectPlanRow(row)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ displayText(row.mold, '未关联模具') }}</text>
              <text class="card-subtitle">{{ displayText(row.project, '未关联项目') }} / {{ displayText(row.customer, '未关联客户') }}</text>
            </view>
            <view :class="['status-badge', planStatusClass(row)]">
              <text>{{ planStatusText(row) }}</text>
            </view>
          </view>
          <view class="progress-line">
            <view class="progress-bar" :class="row.is_overdue ? 'danger' : ''" :style="{ width: progressPercent(row.progress) + '%' }" />
          </view>
          <view class="meta-grid">
            <view><text>进度</text><text>{{ progressPercent(row.progress) }}%</text></view>
            <view><text>交期</text><text>{{ displayText(row.due) }}</text></view>
          </view>
          <view class="stage-grid">
            <view v-for="stage in stages" :key="stage" class="stage-cell">
              <text class="stage-name">{{ stage }}</text>
              <text :class="['stage-chip', stageState(row, stage).cls]">{{ stageState(row, stage).text }}</text>
            </view>
          </view>
        </view>
      </template>

      <template v-else>
        <view v-if="initialized && !displayRows.length" class="state-card">
          <uni-icons type="info" size="34" color="#94a3b8" />
          <text class="empty-title">{{ selectedParts.length ? '当前范围暂无排产数据' : '请选择零件查看甘特图' }}</text>
          <text class="empty-desc">先在二维图选择模具，或在筛选区选择模具后再选择零件</text>
        </view>
      </template>

      <view class="page-bottom-space" />
      </view>
    </scroll-view>

    <uni-popup ref="partPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择工件</text>
            <text class="popup-subtitle">可多选，甘特图会按所选工件过滤</text>
          </view>
          <button class="popup-close" @click="closePartPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="part-popup-scroll">
          <checkbox-group @change="handlePartCheckChange">
            <label v-for="part in allParts" :key="part" class="check-row">
              <view>
                <text class="check-title">{{ partLabel(part) }}</text>
                <text class="check-subtitle">{{ part }}</text>
              </view>
              <checkbox :value="part" :checked="selectedParts.includes(part)" color="#2563eb" />
            </label>
          </checkbox-group>
        </scroll-view>
        <view class="popup-actions">
          <button class="ghost-btn" @click="selectNoParts">清空</button>
          <button class="soft-btn" @click="selectAllParts">全选</button>
          <button class="primary-btn" @click="closePartPopup">完成</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.label || detail.operation_name, '工序详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.item, '未关联工件') }} / {{ displayText(detail.reference, '未关联工单') }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="detail-grid">
          <view class="detail-item"><text>工单</text><text>{{ displayText(detail.gongdan_id || detail.reference) }}</text></view>
          <view class="detail-item"><text>项目</text><text>{{ displayText(detail.project_code) }}</text></view>
          <view class="detail-item"><text>模具</text><text>{{ displayText(detail.mold_code) }}</text></view>
          <view class="detail-item"><text>工件</text><text>{{ displayText(detail.item) }}</text></view>
          <view class="detail-item"><text>工序</text><text>{{ displayText(detail.process_label || detail.operation_name || detail.label) }}</text></view>
          <view class="detail-item"><text>资源</text><text>{{ displayText(detail.resource) }}</text></view>
          <view class="detail-item"><text>状态</text><text>{{ detail.is_outsourced ? '委外' : statusText(detail.status) }}</text></view>
          <view class="detail-item"><text>数据库状态</text><text>{{ statusText(detail.db_status) }}</text></view>
          <view class="detail-item"><text>时长</text><text>{{ displayText(detail.duration_display) }}</text></view>
          <view class="detail-item"><text>开始</text><text>{{ dateText(detail.startdate) }}</text></view>
          <view class="detail-item"><text>结束</text><text>{{ dateText(detail.enddate) }}</text></view>
          <view class="detail-item"><text>占用结束</text><text>{{ dateText(detail.occupied_enddate || detail.enddate) }}</text></view>
          <view class="detail-item"><text>预留</text><text>{{ displayText(detail.reserve_hours_display) }}</text></view>
          <view class="detail-item"><text>面别</text><text>{{ displayText(detail.face_name) }}</text></view>
          <view class="detail-item"><text>工序序号</text><text>{{ displayText(detail.process_sequence) }}</text></view>
          <view class="detail-item"><text>共享工件</text><text>{{ sharedPartsText(detail) }}</text></view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { ganttApi } from '../../api/scheduling/gantt'
import { schedulingPreplanApi } from '../../api/scheduling/preplan'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'

const partPopup = ref(null)
const detailPopup = ref(null)
const toast = useToast()

const initialized = ref(false)
const loading = ref(false)
const barsLoading = ref(false)
const preplanLoading = ref(false)
const mode = ref('gantt')
const planRows = ref([])
const bars = ref([])
const preplanSession = ref(null)
const preplanTasks = ref([])
const preplanError = ref('')
const allParts = ref([])
const selectedParts = ref([])
const filterProject = ref('')
const filterMold = ref('')
const detail = ref({})
const loadError = ref('')
const selectedPlanMold = ref('')
const scaleNum = ref(1)
const scaleUnit = ref('d')
const routeContext = ref({})
const pageStarted = ref(false)

const stages = ['CNC开粗', 'CNC精铣', '大水磨', '粗磨', '精磨', '小磨床', '慢丝', '中丝', '放电加工', '普通热处理', '真空热处理', '钻床', '攻牙']
const scaleUnits = [
  { value: 'h', text: '小时' },
  { value: 'd', text: '天' },
  { value: 'w', text: '周' },
]
const unitMs = { h: 3600000, d: 86400000, w: 604800000 }

const statusTextMap = {
  running: '执行中',
  paused: '暂停',
  scheduled: '已排',
  approved: '已批准',
  pending: '待排',
  sendback: '已驳回',
  completed: '完成',
  canceled: '取消',
  confirmed: '已确认',
  proposed: '计划中',
  closed: '关闭',
}
const statusColorMap = {
  running: '#52c41a',
  started: '#52c41a',
  paused: '#fa8c16',
  scheduled: '#1677ff',
  sendback: '#d4b106',
  completed: '#8c8c8c',
  canceled: '#ff4d4f',
  confirmed: '#52c41a',
  proposed: '#1677ff',
  closed: '#ff4d4f',
  outsourced: '#ff4d4f',
  outsource_ready: '#ff4d4f',
  outsource_in_progress: '#ff4d4f',
  '已排产': '#1677ff',
  '计划中': '#1677ff',
  '执行中': '#52c41a',
  '已开始': '#52c41a',
  '暂停': '#fa8c16',
  '已完成': '#8c8c8c',
  '已取消': '#ff4d4f',
  '委外': '#ff4d4f',
}

const projectValues = computed(() => ['', ...new Set(planRows.value.map((item) => trimText(item.project)).filter(Boolean))].sort((a, b) => {
  if (!a) return -1
  if (!b) return 1
  return a.localeCompare(b, 'zh-Hans-CN')
}))
const projectLabels = computed(() => projectValues.value.map((item) => item || '全部项目'))
const projectIndex = computed(() => Math.max(0, projectValues.value.indexOf(filterProject.value)))
const selectedProjectLabel = computed(() => filterProject.value || '全部项目')

const filteredMolds = computed(() => {
  const rows = filterProject.value
    ? planRows.value.filter((item) => trimText(item.project) === filterProject.value)
    : planRows.value
  return [...new Set(rows.map((item) => trimText(item.mold)).filter(Boolean))].sort()
})
const moldValues = computed(() => ['', ...filteredMolds.value])
const moldLabels = computed(() => moldValues.value.map((item) => item || '全部模具'))
const moldIndex = computed(() => Math.max(0, moldValues.value.indexOf(filterMold.value)))
const selectedMoldLabel = computed(() => filterMold.value || '全部模具')

const activePreplanSessionId = computed(() => trimText(routeContext.value?.preplanSession))
const preplanTaskParts = computed(() => [...new Set(preplanTasks.value.map((item) => resolvePartName(item)).filter(Boolean))].sort())

const filteredPlanRows = computed(() => {
  let rows = planRows.value
  if (filterProject.value) rows = rows.filter((item) => trimText(item.project) === filterProject.value)
  if (filterMold.value) rows = rows.filter((item) => trimText(item.mold) === filterMold.value)
  return rows
})

const ganttRows = computed(() => {
  const selected = selectedParts.value
  if (!selected.length) return []
  const rows = bars.value
    .filter((item) => {
      return selected.some((part) => matchesPart(item, part))
    })
    .map((item, index) => ({
      ...item,
      key: `${item.reference || item.operation_name || item.item || item.part_name || 'bar'}-${index}`,
      startTime: parseTime(item.startdate),
      endTime: parseTime(item.enddate),
      occupiedEndTime: parseTime(item.occupied_enddate || item.enddate),
      workOrder: getFormalWorkOrder(item),
    }))
    .sort(compareGanttTimeRows)

  const grouped = {}
  rows.forEach((item) => {
    const workOrder = item.workOrder || '未分工单'
    grouped[workOrder] = grouped[workOrder] || []
    grouped[workOrder].push(item)
  })
  const result = []
  Object.entries(grouped)
    .sort((left, right) => compareWorkOrderNames(left[0], right[0]))
    .forEach(([workOrder, workRows]) => {
      const moldCodes = [...new Set(workRows.map((item) => trimText(item.mold_code)).filter(Boolean))]
      const titleSuffix = moldCodes.length === 1 ? ` · 模具 ${moldCodes[0]}` : ''
      result.push({
        rowType: 'section',
        key: `section-${workOrder}`,
        title: `正式排产 · 工单 ${workOrder}${titleSuffix}`,
      })
      result.push(...workRows)
    })
  if (activePreplanSessionId.value && preplanBarRows.value.length) {
    result.push({
      rowType: 'section',
      source: 'preplan',
      key: 'section-preplan',
      title: `预排产结果 · ${preplanSession.value?.session_code || activePreplanSessionId.value}`,
    })
    result.push(...preplanBarRows.value)
  }
  return result
})

const displayRows = computed(() => mode.value === 'plan' ? filteredPlanRows.value : ganttRows.value)
const operationGanttRows = computed(() => ganttRows.value.filter((item) => item.rowType !== 'section'))
const summaryCount = computed(() => mode.value === 'plan' ? filteredPlanRows.value.length : operationGanttRows.value.length)
const activeScopeText = computed(() => `${selectedProjectLabel.value} / ${selectedMoldLabel.value} / ${selectedPartsLabel.value}`)
const activeGanttHint = computed(() => {
  const moldText = selectedPlanMold.value ? `模具 ${selectedPlanMold.value}` : '全部模具'
  if (!selectedParts.value.length) return `${moldText} · 请选择零件`
  return `${moldText} · ${selectedParts.value.length} 个零件 (${operationGanttRows.value.length} 道工序)`
})
const selectedPartsLabel = computed(() => {
  if (mode.value !== 'gantt') return '节点表不使用工件筛选'
  if (!allParts.value.length) return '暂无工件'
  if (!selectedParts.value.length) return '请选择零件'
  if (selectedParts.value.length === allParts.value.length) return `全部工件 (${allParts.value.length})`
  return `${selectedParts.value.length} 个工件`
})

const preplanBarRows = computed(() => {
  if (!activePreplanSessionId.value) return []
  const selected = selectedParts.value
  return preplanTasks.value
    .filter((item) => !selected.length || selected.some((part) => matchesPart(item, part)))
    .map((item, index) => normalizePreplanTask(item, index))
    .filter((item) => item.startTime && item.endTime)
    .sort(compareGanttTimeRows)
})
const preplanSummary = computed(() => {
  if (!activePreplanSessionId.value || !preplanSession.value) return null
  const session = preplanSession.value
  return {
    sessionCode: session.session_code || activePreplanSessionId.value,
    modeText: session.schedule_mode === 'forward' ? '正排预案' : '倒排预案',
    scopeText: session.scope_label || session.part_name || '订单级预案',
    orderName: session.order_name || routeContext.value?.order || '-',
    moldCode: session.mold_code || filterMold.value || '-',
    taskCount: preplanBarRows.value.length,
  }
})

const timeRange = computed(() => {
  const rows = operationGanttRows.value.filter((item) => item.startTime && item.endTime)
  if (!rows.length) return { min: 0, max: 0 }
  const min = Math.min(...rows.map((item) => item.startTime))
  const max = Math.max(...rows.map((item) => item.occupiedEndTime || item.endTime))
  const pad = Math.max((max - min) * 0.04, 3600000 * 3)
  return { min: min - pad, max: max + pad }
})
const chartLabelWidth = 280
const chartTrackWidth = computed(() => Math.max(1100, chartTimeLabels.value.length * scaleMinPx.value))
const timelineWidth = computed(() => chartLabelWidth + chartTrackWidth.value + 36)
const timeLabels = computed(() => {
  if (!timeRange.value.min || !timeRange.value.max) return []
  const range = timeRange.value.max - timeRange.value.min
  const step = scaleStep.value
  const labels = []
  let current = Math.ceil(timeRange.value.min / step) * step
  while (current < timeRange.value.max) {
    labels.push({
      key: current,
      left: ((current - timeRange.value.min) / range) * 100,
      text: formatScaleDate(current),
    })
    current += step
  }
  return labels
})
const chartTimeLabels = computed(() => timeLabels.value.length ? timeLabels.value : [
  { key: 'start', left: 0, text: '开始' },
  { key: 'middle', left: 50, text: '进行中' },
  { key: 'end', left: 100, text: '结束' },
])
const todayLeft = computed(() => {
  const range = timeRange.value.max - timeRange.value.min
  if (!range) return 0
  return Math.round(((Date.now() - timeRange.value.min) / range) * chartTrackWidth.value)
})
const todayVisible = computed(() => todayLeft.value > 0 && todayLeft.value < chartTrackWidth.value)
const scaleStep = computed(() => Math.max(1, Number(scaleNum.value) || 1) * (unitMs[scaleUnit.value] || unitMs.d))
const scaleMinPx = computed(() => scaleUnit.value === 'h' ? 120 : 96)
const scaleUnitLabels = computed(() => scaleUnits.map((item) => item.text))
const scaleUnitIndex = computed(() => Math.max(0, scaleUnits.findIndex((item) => item.value === scaleUnit.value)))
const scaleUnitText = computed(() => scaleUnits.find((item) => item.value === scaleUnit.value)?.text || '天')

function trimText(value) {
  return String(value ?? '').trim()
}
function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}
function parseTime(value) {
  if (!value) return 0
  let time = new Date(value).getTime()
  if (!Number.isFinite(time)) {
    time = new Date(String(value).replace(/-/g, '/').replace('T', ' ')).getTime()
  }
  return Number.isFinite(time) ? time : 0
}
function compareGanttTimeRows(left = {}, right = {}) {
  const leftStart = left.startTime || Number.POSITIVE_INFINITY
  const rightStart = right.startTime || Number.POSITIVE_INFINITY
  if (leftStart !== rightStart) return leftStart - rightStart

  const leftEnd = left.endTime || Number.POSITIVE_INFINITY
  const rightEnd = right.endTime || Number.POSITIVE_INFINITY
  if (leftEnd !== rightEnd) return leftEnd - rightEnd

  return JSON.stringify([
    trimText(left.reference),
    trimText(left.resource),
    trimText(left.operation_name || left.label),
  ]).localeCompare(JSON.stringify([
    trimText(right.reference),
    trimText(right.resource),
    trimText(right.operation_name || right.label),
  ]), 'zh-Hans-CN')
}
function compareWorkOrderNames(left, right) {
  return String(left || '').localeCompare(
    String(right || ''),
    'zh-Hans-CN',
    { numeric: true, sensitivity: 'base' },
  )
}
function getFormalWorkOrder(item = {}) {
  return trimText(
    item.workOrder
    || item.work_order
    || item.work_order_no
    || item.workOrderNo
    || item.gongdan_id
    || item.reference
    || item.order
    || '',
  )
}
function dateText(value) {
  const time = parseTime(value)
  if (!time) return '-'
  const date = new Date(time)
  const pad = (num) => String(num).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
function formatShortDate(time) {
  const date = new Date(time)
  const pad = (num) => String(num).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:00`
}
function formatScaleDate(time) {
  const date = new Date(time)
  const pad = (num) => String(num).padStart(2, '0')
  if (scaleUnit.value === 'h') {
    return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:00`
  }
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
}
function shortTime(time) {
  if (!time) return '未排'
  const date = new Date(time)
  const pad = (num) => String(num).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
function progressPercent(value) {
  const num = Number(value)
  if (!Number.isFinite(num)) return 0
  return Math.max(0, Math.min(100, Math.round(num)))
}
function formatHours(value) {
  const num = Number(value || 0)
  if (!Number.isFinite(num) || num <= 0) return '-'
  return `${num.toFixed(num >= 10 ? 0 : 1)}h`
}
function normalizeSharedParts(value) {
  if (Array.isArray(value)) return value.map(trimText).filter(Boolean)
  if (typeof value === 'string') return value.split(/[,\s，、]+/).map(trimText).filter(Boolean)
  return []
}
function resolvePartName(item = {}) {
  return trimText(item.item || item.item_name || item.part_name || item.part || item.material || '')
}
function normalizeBars(rows = []) {
  return rows.map((item) => {
    const partName = resolvePartName(item)
    const startdate = item.startdate || item.start || item.start_time || item.startDate || ''
    const enddate = item.enddate || item.end || item.end_time || item.endDate || ''
    const occupiedEnddate = item.occupied_enddate || item.occupiedEndDate || item.occupied_end || enddate
    return {
      ...item,
      item: partName,
      label: item.label || item.operation_label || item.operation_name || item.name || '未命名工序',
      operation_name: item.operation_name || item.operation || item.name || item.label || '',
      startdate,
      enddate,
      occupied_enddate: occupiedEnddate,
      duration_display: item.duration_display || item.duration || item.duration_hours || '-',
      resource: item.resource || item.resource_id || item.machine || item.machine_id || '',
      status: item.status || item.business_status || item.mo_status || '',
      shared_parts: normalizeSharedParts(item.shared_parts || item.sharedParts),
      mold_code: item.mold_code || item.mold || filterMold.value,
      project_code: item.project_code || item.project || filterProject.value,
      reference: item.reference || item.mo_ref || item.order_ref || item.gongdan_id || '',
    }
  })
}
function normalizePreplanTask(item = {}, index = 0) {
  const startdate = item.startdate || item.start || item.start_time || item.startDate || ''
  const enddate = item.enddate || item.end || item.end_time || item.endDate || ''
  const occupiedEnddate = item.occupied_enddate || item.occupiedEndDate || item.occupied_end || enddate
  const operation = item.operation || item.operation_name || item.name || item.label || '预排工序'
  const partName = resolvePartName(item)
  const resource = item.recommended_resource_id || item.resource_id || item.resource || item.machine || item.machine_id || ''
  return {
    ...item,
    source: 'preplan',
    key: `preplan-${item.operation_key || item.operation_id || index}`,
    item: partName,
    label: operation,
    operation_name: operation,
    startdate,
    enddate,
    occupied_enddate: occupiedEnddate,
    startTime: parseTime(startdate),
    endTime: parseTime(enddate),
    occupiedEndTime: parseTime(occupiedEnddate),
    duration_display: item.duration_display || formatHours(item.estimated_hours || item.duration_hours || item.base_hour),
    resource,
    status: item.is_outsourced ? 'outsourced' : (item.status || item.schedule_type || 'preplan'),
    reference: item.order_name || preplanSession.value?.order_name || routeContext.value?.order || '',
    gongdan_id: item.order_name || preplanSession.value?.order_name || routeContext.value?.order || '',
    mold_code: item.mold_code || preplanSession.value?.mold_code || filterMold.value,
    project_code: item.project_code || preplanSession.value?.project_code || filterProject.value,
  }
}
function matchesPart(item, part) {
  const target = trimText(part)
  if (!target) return false
  return resolvePartName(item) === target || normalizeSharedParts(item.shared_parts || item.sharedParts).includes(target)
}
function partLabel(part) {
  const segments = trimText(part).split('-').filter(Boolean)
  return segments.length > 1 ? segments.slice(1).join('-') : trimText(part)
}
function compactPartName(partName) {
  const text = trimText(partName)
  const parts = text.split('-').filter(Boolean)
  if (parts.length >= 3) return parts.slice(-2).join('-')
  if (parts.length >= 2) return parts.slice(-1).join('-')
  return text
}
function compactOperationName(row = {}) {
  const label = displayText(row.label || row.operation_name, '未命名工序')
  const part = resolvePartName(row)
  const shortPart = compactPartName(part)
  if (part && label.startsWith(part)) {
    return `${shortPart}${label.slice(part.length)}`
  }
  const mold = trimText(row.mold_code)
  if (mold && label.startsWith(mold)) {
    return label.slice(mold.length).replace(/^-/, '')
  }
  return label
}
function rowKey(row) {
  return `${row.project || 'project'}-${row.mold || 'mold'}`
}
function stageState(row, stage) {
  const info = row?.stages?.[stage]
  return {
    text: info?.text || '-',
    cls: info?.cls || 'empty',
  }
}
function planStatusText(row) {
  if (row?.is_overdue) return '延期'
  if (progressPercent(row?.progress) >= 100) return '完成'
  return '进行中'
}
function planStatusClass(row) {
  if (row?.is_overdue) return 'danger'
  if (progressPercent(row?.progress) >= 100) return 'success'
  return 'processing'
}
function statusText(status) {
  return statusTextMap[trimText(status)] || displayText(status)
}
function statusClass(status) {
  const value = trimText(status)
  if (['completed', 'closed', 'confirmed', 'running'].includes(value)) return 'success'
  if (['paused', 'sendback', 'pending'].includes(value)) return 'warning'
  if (['canceled'].includes(value)) return 'danger'
  return 'default'
}
function barColor(row = {}) {
  if (row.source === 'preplan') return '#13c2c2'
  if (row.resource_blocked || row.resourceBlocked) return '#ff4d4f'
  const rawStatus = trimText(row.status || row.status_label || row.statusLabel)
  const statusKey = rawStatus.toLowerCase()
  const outsourced = row.is_outsourced || row.isOutsourced || row.outsourced || /outsource|委外/i.test(rawStatus)
  if (outsourced) return '#ff4d4f'
  return statusColorMap[statusKey] || statusColorMap[rawStatus] || '#1677ff'
}
function sharedPartsText(row = {}) {
  const parts = normalizeSharedParts(row.shared_parts || row.sharedParts)
  return parts.length ? parts.join(' / ') : '-'
}
function barStyle(row) {
  const range = timeRange.value.max - timeRange.value.min
  if (!range || !row.startTime || !row.endTime) return { left: '0%', width: '36%' }
  const left = Math.max(0, ((row.startTime - timeRange.value.min) / range) * 100)
  const width = Math.max(8, ((row.endTime - row.startTime) / range) * 100)
  return { left: `${Math.min(left, 96)}%`, width: `${Math.min(width, 100 - left)}%` }
}
function chartGridLeft(label) {
  const left = Number(label?.left || 0)
  if (!Number.isFinite(left)) return 0
  return Math.max(0, Math.min(chartTrackWidth.value, Math.round((left / 100) * chartTrackWidth.value)))
}
function chartBarLeft(row) {
  const range = timeRange.value.max - timeRange.value.min
  if (!range || !row.startTime) return 0
  const left = ((row.startTime - timeRange.value.min) / range) * chartTrackWidth.value
  return Math.max(0, Math.min(chartTrackWidth.value - 16, Math.round(left)))
}
function chartBarWidth(row) {
  const range = timeRange.value.max - timeRange.value.min
  if (!range || !row.startTime || !row.endTime) return 28
  const width = ((row.endTime - row.startTime) / range) * chartTrackWidth.value
  const maxWidth = chartTrackWidth.value - chartBarLeft(row)
  return Math.max(16, Math.min(maxWidth, Math.round(width)))
}
function chartReserveWidth(row) {
  const range = timeRange.value.max - timeRange.value.min
  if (!range || !row.endTime || !row.occupiedEndTime || row.occupiedEndTime <= row.endTime) return 0
  const width = ((row.occupiedEndTime - row.endTime) / range) * chartTrackWidth.value
  const maxWidth = chartTrackWidth.value - chartBarLeft(row) - chartBarWidth(row)
  return Math.max(0, Math.min(maxWidth, Math.round(width)))
}

function reloadRows() {
}
function clampScale(value) {
  const num = Math.round(Number(value) || 1)
  return Math.max(1, Math.min(99, num))
}
function stepScale(delta) {
  scaleNum.value = clampScale(scaleNum.value + delta)
}
function handleScaleInput(event) {
  scaleNum.value = clampScale(event.detail?.value)
}
function handleScaleUnitChange(event) {
  scaleUnit.value = scaleUnits[Number(event.detail.value)]?.value || 'd'
}

async function loadPlan() {
  loading.value = true
  loadError.value = ''
  try {
    const response = await ganttApi.plan()
    if (response?.code !== 200 || response?.data?.error) {
      loadError.value = response?.data?.error || response?.msg || '加载甘特计划失败'
      toast.showToast(loadError.value)
    }
    planRows.value = Array.isArray(response?.data?.plan_rows) ? response.data.plan_rows : []
    const routeTarget = resolveRoutePlanContext()
    if (routeTarget.mold) {
      filterProject.value = routeTarget.project
      filterMold.value = routeTarget.mold
      selectedPlanMold.value = filterMold.value
      selectedParts.value = []
      await loadPreplanResult()
      await loadBars()
    } else {
      filterProject.value = trimText(routeTarget.project)
      filterMold.value = ''
      selectedPlanMold.value = ''
      selectedParts.value = []
      await loadPreplanResult()
      await loadBars()
    }
  } finally {
    loading.value = false
    reloadRows()
  }
}
async function loadBars() {
  barsLoading.value = true
  try {
    const response = await ganttApi.bars({
      project: filterProject.value || undefined,
      mold: filterMold.value || undefined,
    })
    if (response?.code !== 200 || response?.data?.error) {
      loadError.value = response?.data?.error || response?.msg || '加载甘特工序失败'
      toast.showToast(loadError.value)
    }
    bars.value = normalizeBars(Array.isArray(response?.data?.bars) ? response.data.bars : [])
    const partSet = new Set()
    bars.value.forEach((item) => {
      const itemName = resolvePartName(item)
      if (itemName) partSet.add(itemName)
      normalizeSharedParts(item.shared_parts || item.sharedParts).forEach((part) => partSet.add(part))
    })
    preplanTaskParts.value.forEach((part) => partSet.add(part))
    allParts.value = [...partSet].sort()
    selectedParts.value = selectedParts.value.filter((part) => allParts.value.includes(part))
    applyRoutePartContext()
    if (!selectedParts.value.length && allParts.value.length) selectedParts.value = [...allParts.value]
  } finally {
    barsLoading.value = false
    reloadRows()
  }
}
async function loadPreplanResult() {
  const sessionId = activePreplanSessionId.value
  preplanSession.value = null
  preplanTasks.value = []
  preplanError.value = ''
  if (!sessionId) return
  preplanLoading.value = true
  try {
    const response = await schedulingPreplanApi.result(sessionId)
    if (response?.code !== 200 || response?.data?.error) {
      preplanError.value = response?.data?.error || response?.msg || '预排产结果加载失败'
      toast.showToast(preplanError.value)
      return
    }
    const data = response.data || {}
    preplanSession.value = data.session || {}
    preplanTasks.value = Array.isArray(data.tasks) ? data.tasks : []
    if (preplanSession.value?.project_code && !filterProject.value) filterProject.value = preplanSession.value.project_code
    if (preplanSession.value?.mold_code && !filterMold.value) {
      filterMold.value = preplanSession.value.mold_code
      selectedPlanMold.value = preplanSession.value.mold_code
    }
  } finally {
    preplanLoading.value = false
    reloadRows()
  }
}
function switchMode(nextMode) {
  mode.value = nextMode
  if (nextMode === 'gantt' && !bars.value.length) {
    loadBars()
  }
  reloadRows()
}
function handleProjectChange(event) {
  filterProject.value = projectValues.value[Number(event.detail.value)] || ''
  filterMold.value = ''
  selectedPlanMold.value = ''
  selectedParts.value = []
  loadBars()
  reloadRows()
}
function handleMoldChange(event) {
  filterMold.value = moldValues.value[Number(event.detail.value)] || ''
  selectedPlanMold.value = filterMold.value
  selectedParts.value = []
  if (filterMold.value) {
    mode.value = 'gantt'
    loadBars()
  } else {
    loadBars()
    reloadRows()
  }
}
function selectPlanRow(row) {
  filterProject.value = trimText(row.project)
  filterMold.value = trimText(row.mold)
  selectedPlanMold.value = filterMold.value
  mode.value = 'gantt'
  selectedParts.value = []
  loadBars()
}
function openPartPopup() {
  partPopup.value?.open?.('bottom')
}
function closePartPopup() {
  partPopup.value?.close?.()
  reloadRows()
}
function handlePartCheckChange(event) {
  selectedParts.value = event.detail.value || []
}
function selectAllParts() {
  selectedParts.value = [...allParts.value]
}
function selectNoParts() {
  selectedParts.value = []
}
function openDetail(row) {
  detail.value = row || {}
  detailPopup.value?.open?.('bottom')
}
function closeDetail() {
  detailPopup.value?.close?.()
}

function decodeRouteValue(value) {
  try {
    return decodeURIComponent(String(value ?? '')).trim()
  } catch (error) {
    return String(value ?? '').trim()
  }
}
function parseRouteContext(options = {}) {
  return {
    project: decodeRouteValue(options.project || options.projectNo || options.project_no),
    mold: decodeRouteValue(options.mold || options.moldNo || options.mold_no),
    part: decodeRouteValue(options.part || options.partNo || options.part_no || options.item),
    order: decodeRouteValue(options.order || options.work_order || options.workOrder),
    preplanSession: decodeRouteValue(options.preplan_session || options.preplanSession || options.session_id),
    keyword: decodeRouteValue(options.keyword || options.search || options.q)
  }
}
function routeContextText() {
  const ctx = routeContext.value || {}
  return [ctx.project, ctx.mold, ctx.part, ctx.keyword].filter(Boolean).join(' ').toLowerCase()
}
function resolveRoutePlanContext() {
  const ctx = routeContext.value || {}
  const keyword = routeContextText()
  const matched = planRows.value.find((row) => {
    const rowText = [row.project, row.mold, row.customer, row.name, row.title].filter(Boolean).join(' ').toLowerCase()
    return (ctx.mold && trimText(row.mold) === ctx.mold) || (keyword && rowText.includes(keyword))
  })
  return {
    project: trimText(ctx.project || matched?.project || ''),
    mold: trimText(ctx.mold || matched?.mold || '')
  }
}
function applyRoutePartContext() {
  const ctx = routeContext.value || {}
  const part = trimText(ctx.part)
  if (!part || !allParts.value.length) return
  const matched = allParts.value.filter((item) => item === part || item.includes(part) || part.includes(item))
  if (matched.length) selectedParts.value = matched
}
async function startPage() {
  if (pageStarted.value) return
  pageStarted.value = true
  initialized.value = await authGuard(['scheduling:machine:list', 'scheduling:smart:list', 'scheduling:preplan:query'])
  if (initialized.value) await loadPlan()
}
onLoad((options = {}) => {
  routeContext.value = parseRouteContext(options)
  startPage()
})
onMounted(startPage)
onShow(() => {
  if (initialized.value && !loading.value && !barsLoading.value) loadPlan()
})
</script>

<style scoped>
.page { width:100vw; height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; overflow:hidden; box-sizing:border-box; }
.page-scroll { width:100%; height:100%; min-height:0; -webkit-overflow-scrolling:touch; box-sizing:border-box; }
.page-content { min-height:100%; background:#f4f7fb; box-sizing:border-box; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.selector-card,.chart-card,.plan-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.card-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:900; }
.page-title { display:block; margin-top:8rpx; color:#020617; font-size:38rpx; line-height:1.16; font-weight:900; }
.page-subtitle { display:block; margin-top:10rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.summary-badge { width:104rpx; height:104rpx; border-radius:24rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; flex-shrink:0; }
.summary-badge text:first-child { font-size:34rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.selector-card,.chart-card { margin-top:18rpx; padding:22rpx; }
.section-head,.card-head,.popup-head,.popup-actions { display:flex; }
.section-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:31rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-title.small { font-size:26rpx; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.preplan-alert { margin-top:18rpx; padding:18rpx; border:2rpx solid #91caff; border-radius:14rpx; background:#e6f4ff; display:grid; grid-template-columns:auto 1fr; gap:14rpx; align-items:start; box-sizing:border-box; }
.preplan-alert-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.4; font-weight:900; word-break:break-word; }
.preplan-alert-desc { display:block; margin-top:8rpx; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.preplan-summary { margin-top:14rpx; padding:16rpx 18rpx; border:2rpx solid #b5f5ec; border-radius:14rpx; background:#e6fffb; display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.preplan-summary-main { flex:1; min-width:0; display:flex; flex-wrap:wrap; gap:10rpx; align-items:center; }
.preplan-summary-badge { flex-shrink:0; padding:6rpx 12rpx; border-radius:999rpx; background:#13c2c2; color:#fff; font-size:20rpx; line-height:1.2; font-weight:900; }
.preplan-summary-code,.preplan-summary-meta,.preplan-summary-count { color:#0f766e; font-size:22rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.preplan-summary-count { flex-shrink:0; text-align:right; }
.selector-scope { margin-top:0; }
button::after { border:0; }
.mode-btn,.part-picker,.ghost-btn,.soft-btn,.primary-btn,.popup-close { margin:0; padding:0; border:0; }
.mode-row { margin-top:18rpx; padding:6rpx; border-radius:18rpx; background:#f1f5f9; display:grid; grid-template-columns:1fr 1fr; gap:6rpx; }
.mode-btn { height:62rpx; border-radius:14rpx; background:transparent; color:#475569; font-size:24rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.mode-btn.active { background:#2563eb; color:#fff; }
.picker-field,.part-picker { width:100%; min-height:74rpx; margin-top:18rpx; padding:0 18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.picker-field.disabled,.part-picker[disabled] { opacity:.62; background:#f1f5f9; }
.picker-field > text { flex:1; min-width:0; color:#0f172a; font-size:25rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-field :deep(.uni-icons),.part-picker :deep(.uni-icons) { flex:0 0 auto; margin-left:auto; }
.part-picker { height:auto; padding-top:14rpx; padding-bottom:14rpx; text-align:left; }
.part-picker view { flex:1; min-width:0; }
.part-picker-title { display:block; color:#334155; font-size:22rpx; font-weight:900; }
.part-picker-value { display:block; margin-top:6rpx; color:#0f172a; font-size:25rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.scale-control { flex-shrink:0; display:flex; align-items:center; gap:6rpx; padding:6rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.scale-label { color:#475569; font-size:20rpx; font-weight:900; }
.scale-step-btn { width:42rpx; height:42rpx; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:25rpx; line-height:42rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.scale-step-btn[disabled] { opacity:.45; }
.scale-input { width:58rpx; height:42rpx; min-height:42rpx; padding:0; border-radius:10rpx; background:#fff; border:2rpx solid #dbe5f1; color:#0f172a; font-size:22rpx; font-weight:900; text-align:center; box-sizing:border-box; }
.scale-unit { height:42rpx; min-width:78rpx; padding:0 10rpx; border-radius:10rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:4rpx; box-sizing:border-box; }
.scale-unit text { color:#0f172a; font-size:21rpx; font-weight:900; }
.chart-wrap { margin-top:16rpx; display:flex; border-radius:10rpx; border:2rpx solid #dbe5f1; background:#fff; overflow:hidden; }
.chart-left { width:280rpx; min-width:280rpx; background:#fff; border-right:2rpx solid #dbe5f1; }
.chart-head-cell { height:64rpx; padding:0 16rpx; display:flex; align-items:center; color:#334155; font-size:22rpx; font-weight:900; border-bottom:2rpx solid #dbe5f1; box-sizing:border-box; }
.chart-label-row { height:64rpx; padding:7rpx 10rpx; border-bottom:2rpx solid #eef2f7; box-sizing:border-box; }
.chart-label-row:last-child { border-bottom:0; }
.chart-section-label-row { height:50rpx; padding:0 12rpx; border-bottom:2rpx solid #bbf7d0; background:#f0fdf4; display:flex; align-items:center; box-sizing:border-box; }
.chart-section-label { color:#16a34a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.label-main-line { min-width:0; display:flex; align-items:center; }
.label-sub-line { margin-top:6rpx; display:flex; align-items:center; gap:8rpx; min-width:0; }
.chart-label-time { flex:1; min-width:0; color:#64748b; font-size:18rpx; line-height:1.15; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chart-label-name { flex:1; min-width:0; color:#0f172a; font-size:20rpx; line-height:1.15; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.resource-tag { max-width:76rpx; height:28rpx; padding:0 7rpx; border-radius:6rpx; border:2rpx solid #93c5fd; background:#eff6ff; color:#2563eb; font-size:17rpx; line-height:26rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; flex-shrink:0; }
.chart-right-scroll { flex:1; min-width:0; white-space:nowrap; }
.chart-right { position:relative; background:#f8fafc; }
.chart-time-head { position:relative; height:64rpx; border-bottom:2rpx solid #dbe5f1; box-sizing:border-box; }
.chart-time-tick { position:absolute; top:0; bottom:0; border-left:2rpx solid #dbe5f1; }
.chart-time-tick text { display:block; margin-left:8rpx; margin-top:20rpx; color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.today-line { position:absolute; top:0; bottom:-9999rpx; width:2rpx; background:#ef4444; z-index:5; }
.today-line text { position:absolute; top:2rpx; left:6rpx; color:#ef4444; font-size:18rpx; font-weight:900; white-space:nowrap; }
.chart-bar-row { position:relative; height:64rpx; border-bottom:2rpx solid #eef2f7; box-sizing:border-box; }
.chart-bar-row:last-child { border-bottom:0; }
.chart-section-row { position:relative; height:50rpx; border-bottom:2rpx solid #bbf7d0; box-sizing:border-box; background:#f0fdf4; }
.chart-section-band { position:absolute; left:0; right:0; top:0; bottom:0; padding:0 14rpx; color:#16a34a; font-size:22rpx; line-height:50rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.chart-grid { position:absolute; top:0; bottom:0; width:2rpx; background:#e2e8f0; opacity:.9; }
.chart-bg-line { position:absolute; left:0; right:0; top:30rpx; height:2rpx; background:#e2e8f0; }
.chart-reserve-tail { position:absolute; top:18rpx; height:30rpx; border-radius:0 8rpx 8rpx 0; background:repeating-linear-gradient(135deg,#fed7aa 0,#fed7aa 6rpx,#fdba74 6rpx,#fdba74 12rpx); border:2rpx solid #fdba74; box-sizing:border-box; z-index:2; }
.chart-bar { position:absolute; top:17rpx; height:32rpx; min-width:16rpx; border-radius:7rpx; background:#1677ff; display:flex; align-items:center; justify-content:center; box-shadow:0 4rpx 10rpx rgba(22,119,255,.18); box-sizing:border-box; z-index:3; }
.chart-bar text { max-width:100%; padding:0 12rpx; color:#fff; font-size:18rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.plan-card { margin:16rpx 24rpx 0; padding:20rpx; }
.card-head { align-items:flex-start; justify-content:space-between; gap:14rpx; }
.card-title { display:block; color:#0f172a; font-size:28rpx; line-height:1.32; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-subtitle { display:block; margin-top:7rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-badge { flex-shrink:0; min-width:86rpx; height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.status-badge text { font-size:20rpx; font-weight:900; }
.status-badge.default { background:#f1f5f9; color:#64748b; }
.status-badge.processing { background:#eff6ff; color:#2563eb; }
.status-badge.success { background:#ecfdf5; color:#16a34a; }
.status-badge.warning { background:#fffbeb; color:#b45309; }
.status-badge.danger { background:#fff1f2; color:#e11d48; }
.progress-line { margin-top:18rpx; height:16rpx; border-radius:999rpx; overflow:hidden; background:#e2e8f0; }
.progress-bar { height:100%; border-radius:999rpx; background:#2563eb; }
.progress-bar.danger { background:#e11d48; }
.meta-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:16rpx; }
.meta-grid view,.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.meta-grid text:first-child,.detail-item text:first-child { display:block; color:#64748b; font-size:20rpx; font-weight:800; }
.meta-grid text:last-child,.detail-item text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.stage-grid { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:16rpx; }
.stage-cell { min-width:0; padding:12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; box-sizing:border-box; }
.stage-name { display:block; color:#64748b; font-size:20rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.stage-chip { display:inline-block; max-width:100%; height:38rpx; margin-top:8rpx; padding:0 12rpx; border-radius:999rpx; font-size:20rpx; line-height:38rpx; font-weight:900; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.stage-chip.done { background:#ecfdf5; color:#16a34a; }
.stage-chip.running { background:#eff6ff; color:#2563eb; }
.stage-chip.outsourced { background:#fff7ed; color:#ea580c; }
.stage-chip.wait { background:#f1f5f9; color:#64748b; }
.stage-chip.empty { background:#f8fafc; color:#94a3b8; border:2rpx solid #e2e8f0; }
.state-card { margin:16rpx 24rpx 0; min-height:260rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:24rpx; }
.empty-title { display:block; margin-top:16rpx; color:#0f172a; font-size:29rpx; font-weight:900; }
.page-bottom-space { height:calc(120rpx + env(safe-area-inset-bottom)); }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.25; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.part-popup-scroll { max-height:58vh; }
.check-row { min-height:88rpx; padding:16rpx 0; border-bottom:2rpx solid #f1f5f9; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.check-row view { flex:1; min-width:0; }
.check-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.check-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.popup-actions { gap:14rpx; margin-top:22rpx; }
.ghost-btn,.soft-btn,.primary-btn { flex:1; height:66rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.ghost-btn { background:#f8fafc; color:#475569; border:2rpx solid #dbe5f1; }
.soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.primary-btn { background:#2563eb; color:#fff; }
</style>
