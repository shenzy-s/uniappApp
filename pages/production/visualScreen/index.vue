<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="riskRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="30"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :loading-more-enabled="false"
      :show-loading-more-no-more-view="false"
      :hide-empty-view="true"
      @query="queryBoard"
    >
      <view class="top-panel">
          <view class="hero-card">
            <view class="hero-main">
              <text class="eyebrow">生产可视化</text>
              <text class="page-title">工单运营看板</text>
              <text class="page-subtitle">同步电脑端仪表盘，聚焦工单总览、执行态势、齐套异常和重点风险工单</text>
            </view>
            <view class="clock-card">
              <text>{{ currentTimeText }}</text>
              <text>{{ currentDateText }}</text>
            </view>
          </view>

          <scroll-view scroll-x class="term-scroll" :show-scrollbar="false">
            <view class="term-row">
              <view v-for="term in heroTerms" :key="term" class="term-chip">
                <text>{{ term }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="period-panel">
            <view v-for="item in periodOptions" :key="item.value" :class="periodType === item.value ? 'period-item active' : 'period-item'" @click="selectPeriod(item.value)">
              <text>{{ item.label }}</text>
            </view>
          </view>

          <view class="kpi-grid">
            <view v-for="item in heroKpis" :key="item.key" :class="['kpi-card', item.tone]">
              <text class="kpi-label">{{ item.label }}</text>
              <text class="kpi-value">{{ item.value }}</text>
              <text class="kpi-sub">{{ item.sub }}</text>
            </view>
          </view>

          <view class="panel focus-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">重点工单提醒</text>
                <text class="panel-subtitle">电脑端顶部提醒移动化展示</text>
              </view>
              <view class="focus-pill"><text>{{ riskFocusText }}</text></view>
            </view>
            <view class="focus-list">
              <view v-for="item in heroFocusItems" :key="item.time + item.text" class="focus-item">
                <text>{{ item.time }}</text>
                <text>{{ item.text }}</text>
              </view>
            </view>
          </view>

          <view class="panel side-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">运营概览</text>
                <text class="panel-subtitle">当前周期工单执行状态</text>
              </view>
              <view class="focus-pill"><text>{{ riskFocusText }}</text></view>
            </view>
            <view class="side-grid">
              <view v-for="item in sideKpis" :key="item.key" class="side-item">
                <text>{{ item.label }}</text>
                <text :class="item.tone">{{ item.value }}</text>
                <text>{{ item.sub }}</text>
              </view>
            </view>
            <view class="abnormal-alert">
              <text>异常挂起</text>
              <text>{{ numberText(abnormal.abnormalWorkOrders) }} 单</text>
            </view>
          </view>

          <view class="phase-grid">
            <view v-for="item in phaseCards" :key="item.key" :class="item.active ? 'phase-card active' : 'phase-card'">
              <text>{{ item.title }}</text>
              <text>{{ item.desc }}</text>
            </view>
          </view>

          <view class="panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">执行漏斗</text>
                <text class="panel-subtitle">从下达到归档的工单流转</text>
              </view>
            </view>
            <scroll-view scroll-x class="funnel-scroll" :show-scrollbar="false">
              <view class="funnel-row">
                <view v-for="item in funnelSteps" :key="item.key" :class="['funnel-step', item.tone]">
                  <text class="funnel-label">{{ item.label }}</text>
                  <text class="funnel-value">{{ item.value }}</text>
                  <text class="funnel-desc">{{ item.desc }}</text>
                </view>
              </view>
            </scroll-view>
          </view>

          <view class="panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">状态分布</text>
                <text class="panel-subtitle">电脑端柱状图移动化展示</text>
              </view>
            </view>
            <!-- #ifdef APP-PLUS || H5 -->
            <EchartsView chart-id="status-distribution-chart" :option="statusBarOption" />
            <!-- #endif -->
            <view class="bar-list">
              <view v-for="item in statusRows" :key="item.label" class="bar-row">
                <view class="bar-meta">
                  <text>{{ item.label }}</text>
                  <text>{{ item.value }}</text>
                </view>
                <view class="bar-track">
                  <view class="bar-fill" :class="toneClass(item.tone)" :style="{ width: percentWidth(item.value, maxStatusValue) }"></view>
                </view>
              </view>
            </view>
          </view>

          <view class="panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">执行趋势</text>
                <text class="panel-subtitle">开工与完工趋势</text>
              </view>
            </view>
            <!-- #ifdef APP-PLUS || H5 -->
            <EchartsView chart-id="trend-execution-chart" :option="trendExecutionOption" />
            <!-- #endif -->
            <scroll-view scroll-x class="trend-scroll" :show-scrollbar="false">
              <view class="trend-row">
                <view v-for="item in trendRows" :key="item.label" class="trend-item">
                  <view class="trend-bars">
                    <view class="trend-bar started" :style="{ height: trendHeight(item.started) }"></view>
                    <view class="trend-bar completed" :style="{ height: trendHeight(item.completed) }"></view>
                  </view>
                  <text class="trend-label">{{ item.label }}</text>
                </view>
              </view>
            </scroll-view>
            <view class="legend-row">
              <text><text class="dot started"></text>开工</text>
              <text><text class="dot completed"></text>完工</text>
            </view>
          </view>

          <view class="panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">生产实时播报</text>
                <text class="panel-subtitle">最新工单动作</text>
              </view>
            </view>
            <view class="broadcast-list">
              <view v-for="item in broadcastRows" :key="item.key" class="broadcast-row">
                <view class="broadcast-dot" :class="item.tone"></view>
                <view class="broadcast-main">
                  <text>{{ item.operator }} · {{ item.action }}</text>
                  <text>{{ item.text }}</text>
                </view>
                <text class="broadcast-time">{{ item.time }}</text>
              </view>
            </view>
          </view>

          <view class="panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">级联聚合</text>
                <text class="panel-subtitle">按合同、项目、模具、零件同步电脑端级联数据</text>
              </view>
              <view class="focus-pill"><text>{{ cascadeContracts.length }} 个合同</text></view>
            </view>
            <view class="cascade-summary-grid">
              <view v-for="item in cascadeSummaryCards" :key="item.key" class="cascade-summary-item">
                <text>{{ item.label }}</text>
                <text>{{ item.value }}</text>
              </view>
            </view>
            <view v-if="cascadeContracts.length" class="cascade-list">
              <view v-for="contract in cascadeContracts" :key="contract.key || contract.label" class="cascade-card">
                <view class="cascade-card-head">
                  <view>
                    <text class="cascade-title">{{ displayText(contract.label, '未关联合同') }}</text>
                    <text class="cascade-subtitle">{{ cascadeNodeSubtitle(contract) }}</text>
                  </view>
                  <text class="cascade-count">{{ numberText(contract.workOrderCount) }} 单</text>
                </view>
                <view class="cascade-project-list">
                  <view v-for="project in topChildren(contract.projects, 2)" :key="project.key || project.label" class="cascade-project">
                    <view>
                      <text>{{ displayText(project.label, '未关联项目') }}</text>
                      <text>{{ displayText(project.name, '项目') }}</text>
                    </view>
                    <text>{{ numberText(project.workOrderCount) }} 单</text>
                  </view>
                </view>
              </view>
            </view>
            <view v-else class="chart-fallback">
              <view class="chart-fallback-row">
                <text>暂无级联数据</text>
                <text>0</text>
              </view>
            </view>
          </view>

          <view class="panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">风险摘要</text>
                <text class="panel-subtitle">按风险类型汇总待跟进工单</text>
              </view>
            </view>
            <view class="risk-summary-grid">
              <view v-for="item in riskSummaryRows" :key="item.riskType || item.label" class="risk-summary-item">
                <text>{{ item.label || item.riskType }}</text>
                <text>{{ numberText(item.count) }}</text>
              </view>
            </view>
          </view>

          <view class="panel chart-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">零件齐套检查</text>
                <text class="panel-subtitle">按阻塞来源查看齐套风险占比</text>
              </view>
            </view>
            <!-- #ifdef APP-PLUS || H5 -->
            <EchartsView chart-id="block-source-pie" :option="blockSourcePieOption" />
            <!-- #endif -->
            <!-- #ifndef APP-PLUS || H5 -->
            <view class="chart-fallback">
              <view v-for="item in blockSourceRows" :key="item.name" class="chart-fallback-row">
                <text>{{ item.name }}</text>
                <text>{{ item.value }}</text>
              </view>
            </view>
            <!-- #endif -->
          </view>

          <view class="panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">风险分级矩阵</text>
                <text class="panel-subtitle">高、中、低风险工单聚合</text>
              </view>
            </view>
            <!-- #ifdef APP-PLUS || H5 -->
            <EchartsView chart-id="risk-matrix-chart" :option="riskMatrixOption" />
            <!-- #endif -->
            <view class="risk-matrix">
              <view v-for="(row, rowIndex) in riskMatrixRows" :key="rowIndex" class="risk-row">
                <view v-for="cell in row" :key="cell.title" :class="['risk-cell', riskLevelClass(cell.level)]">
                  <text>{{ cell.title }}</text>
                  <text>{{ numberText(cell.count) }}</text>
                  <text>{{ cell.desc }}</text>
                </view>
              </view>
            </view>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">重点风险工单</text>
              <text class="section-tip">共 {{ riskTotal }} 条待跟进</text>
            </view>
          </view>
      </view>

      <view v-if="loaded && !riskRows.length" class="empty-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无重点风险工单</text>
        <text class="empty-desc">当前周期暂未发现需重点跟进的工单</text>
      </view>

      <view v-else class="risk-list">
        <view v-for="(item, index) in riskRows" :key="rowKey(item, index)" class="risk-card" @click="openRisk(item)">
          <view class="risk-card-head">
            <view class="risk-mark"><text>{{ index + 1 }}</text></view>
            <view class="risk-main">
              <text class="risk-title">{{ displayText(item.orderNo || item.workOrderNo || item.order_no, '未命名工单') }}</text>
              <text class="risk-subtitle">{{ displayText(item.moldNo || item.mold_no) }} · {{ displayText(item.partName || item.partNo || item.part_no) }}</text>
            </view>
            <view :class="['risk-tag', riskTone(item)]"><text>{{ displayText(item.riskLabel || item.levelText || item.level, '风险') }}</text></view>
          </view>
          <text class="risk-reason">{{ displayText(item.reason || item.description || item.remark, '暂无风险说明') }}</text>
          <view class="risk-info">
            <view><text>负责人</text><text>{{ displayText(item.ownerName || item.responsibleName || item.operatorName) }}</text></view>
            <view><text>计划时间</text><text>{{ dateText(item.planEndTime || item.deadline || item.deliveryDate) }}</text></view>
          </view>
        </view>
      </view>

      <view class="bottom-space"></view>
    </z-paging>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="sheet">
        <view class="sheet-head">
          <view>
            <text class="sheet-title">{{ displayText(currentRisk.orderNo || currentRisk.workOrderNo || currentRisk.order_no, '风险工单') }}</text>
            <text class="sheet-subtitle">{{ displayText(currentRisk.riskLabel || currentRisk.levelText || currentRisk.level, '重点风险') }}</text>
          </view>
          <button class="sheet-close" @click="detailPopup?.close()"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="detail-grid">
          <view><text>模具</text><text>{{ displayText(currentRisk.moldNo || currentRisk.mold_no) }}</text></view>
          <view><text>零件</text><text>{{ displayText(currentRisk.partName || currentRisk.partNo || currentRisk.part_no) }}</text></view>
          <view><text>负责人</text><text>{{ displayText(currentRisk.ownerName || currentRisk.responsibleName || currentRisk.operatorName) }}</text></view>
          <view><text>计划时间</text><text>{{ dateText(currentRisk.planEndTime || currentRisk.deadline || currentRisk.deliveryDate) }}</text></view>
        </view>
        <view class="detail-block">
          <text>风险说明</text>
          <text>{{ displayText(currentRisk.reason || currentRisk.description || currentRisk.remark, '暂无风险说明') }}</text>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import EchartsView from '../../../components/EchartsView.vue'
import { productionVisualScreenApi } from '../api/production/visualScreen'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const ACCESS_PERMISSIONS = ['production:visualScreen:list']
const toast = useToast()
const paging = ref(null)
const detailPopup = ref(null)
const riskRows = ref([])
const overview = ref({})
const riskData = ref({})
const periodType = ref('month')
const initialized = ref(false)
const firstShowHandled = ref(false)
const loaded = ref(false)
const currentTime = ref(new Date())
const currentRisk = reactive({})

let clockTimer = null

const periodOptions = [
  { label: '今日', value: 'today' },
  { label: '近7天', value: '7days' },
  { label: '本月', value: 'month' },
]
const periodLabelMap = { today: '今日', '7days': '近7天', month: '本月' }
const heroTerms = ['工单总览', '执行态势', '报工进度', '完工跟进', '质检处理', '整修闭环', '延期预警', '风险工单']
const phaseCards = [
  { key: 'phase1', title: '阶段 1', desc: '工单总览、执行态势、风险暴露', active: true },
  { key: 'phase2', title: '阶段 2', desc: '工序报工、延期预警、执行联动' },
  { key: 'phase3', title: '阶段 3', desc: '排产、委外、试模、交付协同' },
  { key: 'phase4', title: '阶段 4', desc: '全屏展示、轮播、实时刷新优化' },
]
const fallbackRiskMatrixRows = [
  [
    { title: '受设变影响', count: 0, desc: '图纸/BOM变更待同步', level: 'is-mid' },
    { title: '齐套阻塞', count: 0, desc: '待排产齐套前置阻塞', level: 'is-warn' },
    { title: '异常挂起', count: 0, desc: '设备/工艺/质量异常', level: 'is-high' },
  ],
  [
    { title: '返工工单', count: 0, desc: '整修闭环待完成', level: 'is-low' },
    { title: '即将延期', count: 0, desc: '交期风险工单', level: 'is-warn' },
    { title: '待处理重排', count: 0, desc: '计划调整待确认', level: 'is-low' },
  ],
  [
    { title: '排产待确认', count: 0, desc: '资源窗口待锁定', level: 'is-low' },
    { title: '质检排队', count: 0, desc: '待检工单排队中', level: 'is-low' },
    { title: '外协待回厂', count: 0, desc: '外协件到厂波动', level: 'is-low' },
  ],
]

const summary = computed(() => overview.value.summary || {})
const execution = computed(() => overview.value.execution || {})
const abnormal = computed(() => overview.value.abnormal || {})
const periodLabel = computed(() => periodLabelMap[periodType.value] || '本月')
const currentTimeText = computed(() => formatClock(currentTime.value))
const currentDateText = computed(() => formatDate(currentTime.value))
const riskTotal = computed(() => Number(riskData.value.total ?? riskRows.value.length))
const riskFocusText = computed(() => `${riskTotal.value} 条待跟进`)
const heroFocusItems = computed(() => {
  const rows = riskRows.value.slice(0, 8).map((row) => ({
    time: row.orderNo || row.order_no || '--',
    text: row.reason || row.riskLabel || row.level || '--',
  }))
  return rows.length ? rows : [{ time: '--', text: '当前周期暂无重点工单' }]
})
const heroKpis = computed(() => [
  { key: 'started', label: `${periodLabel.value}开工`, value: numberText(execution.value.todayStartedWorkOrders), sub: `${periodLabel.value}实际开工`, tone: 'blue' },
  { key: 'completed', label: `${periodLabel.value}完工`, value: numberText(execution.value.todayCompletedWorkOrders), sub: `${periodLabel.value}实际完工`, tone: 'green' },
  { key: 'quality', label: '待质检', value: numberText(summary.value.pendingQualityWorkOrders), sub: '检验队列排队', tone: 'amber' },
  { key: 'rework', label: '整修中', value: numberText(abnormal.value.reworkWorkOrders), sub: '返工工单待复核', tone: 'red' },
  { key: 'overdue', label: '延期新增', value: numberText(summary.value.overdueWorkOrders), sub: '重点工单需跟进', tone: 'red' },
])
const sideKpis = computed(() => {
  const total = Number(summary.value.totalWorkOrders || 0)
  const inProgress = Number(summary.value.inProgressWorkOrders || 0)
  const rate = total ? Math.round((inProgress / total) * 100) : 0
  return [
    { key: 'total', label: '工单总数', value: numberText(summary.value.totalWorkOrders), sub: `待排产 ${numberText(summary.value.pendingScheduleWorkOrders)}`, tone: 'blue' },
    { key: 'progress', label: '执行中', value: numberText(summary.value.inProgressWorkOrders), sub: `在制占比 ${rate}%`, tone: 'green' },
    { key: 'overdue', label: '已延期', value: numberText(summary.value.overdueWorkOrders), sub: '需重点跟踪', tone: 'red' },
    { key: 'rate', label: '完成率', value: percentText(summary.value.completionRate), sub: `已完工 ${numberText(summary.value.completedWorkOrders)}`, tone: 'green' },
  ]
})
const funnelSteps = computed(() => [
  { key: 'issued', label: '下达', value: numberText(summary.value.totalWorkOrders), desc: '业务起点', tone: 'blue' },
  { key: 'material', label: '领料', value: numberText(summary.value.scheduledWorkOrders), desc: '进入备料', tone: 'blue' },
  { key: 'started', label: '开工', value: numberText(summary.value.inProgressWorkOrders), desc: '现场开工', tone: 'green' },
  { key: 'reported', label: '报工', value: numberText(execution.value.reportHours), desc: '执行确认', tone: 'amber' },
  { key: 'completed', label: '完工', value: numberText(summary.value.completedWorkOrders), desc: '完工闭环', tone: 'green' },
  { key: 'quality', label: '质检', value: numberText(summary.value.pendingQualityWorkOrders), desc: '质量放行', tone: 'amber' },
  { key: 'rework', label: '整修', value: numberText(abnormal.value.reworkWorkOrders), desc: '返工处理', tone: 'red' },
  { key: 'archived', label: '归档', value: numberText(summary.value.closedWorkOrders), desc: '流程闭环', tone: 'blue' },
])
const statusRows = computed(() => toArray(overview.value.statusDistribution).map((item) => ({
  label: item.label || item.name || '-',
  value: Number(item.value || 0),
  tone: item.tone || 'primary',
})))
const maxStatusValue = computed(() => Math.max(1, ...statusRows.value.map((item) => item.value)))
const trendRows = computed(() => {
  const trend = overview.value.trend || {}
  const labels = toArray(trend.labels)
  const started = toArray(trend.started)
  const completed = toArray(trend.completed)
  return labels.map((label, index) => ({
    label,
    started: Number(started[index] || 0),
    completed: Number(completed[index] || 0),
  }))
})
const maxTrendValue = computed(() => Math.max(1, ...trendRows.value.flatMap((item) => [item.started, item.completed])))
const broadcastRows = computed(() => buildBroadcastRows(overview.value.broadcast?.latestActions || []))
const riskSummaryRows = computed(() => toArray(riskData.value.summary))
const cascadeContracts = computed(() => toArray(overview.value.cascade?.contracts))
const cascadeSummary = computed(() => buildCascadeSummary(cascadeContracts.value))
const cascadeSummaryCards = computed(() => [
  { key: 'workOrders', label: '工单总数', value: numberText(cascadeSummary.value.workOrderCount) },
  { key: 'inProgress', label: '执行中', value: numberText(cascadeSummary.value.inProgressCount) },
  { key: 'completed', label: '已完工', value: numberText(cascadeSummary.value.completedCount) },
  { key: 'abnormal', label: '异常', value: numberText(cascadeSummary.value.abnormalCount) },
])
const statusBarOption = computed(() => ({
  color: ['#2563eb'],
  grid: { left: 12, right: 22, top: 12, bottom: 10, containLabel: true },
  xAxis: {
    type: 'value',
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: '#edf2f7' } },
    axisLabel: { color: '#64748b', fontSize: 10 },
  },
  yAxis: {
    type: 'category',
    data: statusRows.value.map((item) => item.label),
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: '#334155', fontSize: 11 },
  },
  series: [{
    type: 'bar',
    barWidth: 14,
    data: statusRows.value.map((item) => ({ value: item.value, itemStyle: { color: toneColor(item.tone) } })),
    label: { show: true, position: 'right', color: '#334155', fontSize: 11 },
  }],
}))
const trendExecutionOption = computed(() => ({
  color: ['#2563eb', '#16a34a'],
  tooltip: { trigger: 'axis' },
  legend: {
    bottom: 0,
    data: ['开工数量', '完工数量'],
    textStyle: { color: '#64748b', fontSize: 11 },
  },
  grid: { left: 14, right: 12, top: 18, bottom: 42, containLabel: true },
  xAxis: {
    type: 'category',
    data: trendRows.value.map((item) => item.label),
    axisLabel: { color: '#64748b', fontSize: 10 },
    axisTick: { show: false },
    axisLine: { lineStyle: { color: '#e2e8f0' } },
  },
  yAxis: {
    type: 'value',
    axisLabel: { color: '#64748b', fontSize: 10 },
    splitLine: { lineStyle: { color: '#edf2f7' } },
  },
  series: [
    { name: '开工数量', type: 'line', smooth: true, data: trendRows.value.map((item) => item.started) },
    { name: '完工数量', type: 'line', smooth: true, data: trendRows.value.map((item) => item.completed) },
  ],
}))
const blockSourceRows = computed(() => normalizeBlockSourceRows(riskData.value.blockSource))
const blockSourceTotal = computed(() => Number(riskData.value.blockSource?.partTotal ?? riskData.value.blockSource?.total ?? blockSourceRows.value.reduce((sum, item) => sum + Number(item.value || 0), 0)))
const blockSourceBlocked = computed(() => Number(riskData.value.blockSource?.blockedParts ?? 0))
const blockSourcePieOption = computed(() => ({
  color: ['#16a34a', '#d97706', '#2563eb', '#dc2626', '#7c3aed', '#0891b2'],
  tooltip: {
    trigger: 'item',
    formatter: '{b}: {c} ({d}%)',
  },
  legend: {
    bottom: 0,
    left: 'center',
    itemWidth: 10,
    itemHeight: 10,
    textStyle: {
      color: '#64748b',
      fontSize: 11,
    },
  },
  series: [
    {
      name: '零件齐套检查',
      type: 'pie',
      radius: ['38%', '68%'],
      center: ['50%', '42%'],
      avoidLabelOverlap: true,
      label: {
        formatter: '{b}\n{c}',
        color: '#334155',
        fontSize: 11,
      },
      labelLine: {
        length: 8,
        length2: 6,
      },
      data: blockSourceRows.value,
    },
  ],
  graphic: [
    {
      type: 'text',
      left: 'center',
      top: '33%',
      style: { text: '零件总数', fill: '#64748b', fontSize: 12, textAlign: 'center' },
    },
    {
      type: 'text',
      left: 'center',
      top: '41%',
      style: { text: String(blockSourceTotal.value), fill: '#0f172a', fontSize: 22, fontWeight: 900, textAlign: 'center' },
    },
    {
      type: 'text',
      left: 'center',
      top: '82%',
      style: { text: `阻塞零件 ${blockSourceBlocked.value}`, fill: '#64748b', fontSize: 11, textAlign: 'center' },
    },
  ],
}))
const riskMatrixRows = computed(() => {
  const rows = riskData.value.riskMatrix
  return Array.isArray(rows) && rows.length ? rows : fallbackRiskMatrixRows
})
const riskMatrixOption = computed(() => {
  const cells = riskMatrixRows.value.flatMap((row, rowIndex) =>
    row.map((item, colIndex) => ({
      value: [colIndex, rowIndex, Number(item.count || 0)],
      title: item.title,
      desc: item.desc,
      level: item.level,
    }))
  )
  return {
    tooltip: {
      formatter: (params) => `${params.data.title}<br/>数量：${params.data.value[2]}<br/>${params.data.desc || ''}`,
    },
    grid: { left: 10, right: 10, top: 18, bottom: 14, containLabel: true },
    xAxis: { type: 'category', data: ['影响', '阻塞', '异常'], show: false },
    yAxis: { type: 'category', data: ['高', '中', '低'], show: false },
    series: [{
      type: 'scatter',
      symbol: 'rect',
      symbolSize: [92, 58],
      data: cells.map((item) => ({
        ...item,
        itemStyle: { color: riskCellColor(item.level), borderColor: '#dbe5f1', borderWidth: 1 },
        label: {
          show: true,
          formatter: `${item.title}\n${item.value[2]}`,
          color: '#0f172a',
          fontSize: 10,
          fontWeight: 700,
        },
      })),
    }],
  }
})

async function queryBoard() {
  if (!initialized.value) {
    completePaging([])
    return
  }
  try {
    const params = { period_type: periodType.value }
    const [overviewRes, riskRes] = await Promise.all([
      productionVisualScreenApi.overview(params),
      productionVisualScreenApi.riskList({ ...params, limit: 50 }),
    ])
    overview.value = responseData(overviewRes)
    riskData.value = responseData(riskRes)
    const rows = toArray(riskData.value.rows)
    loaded.value = true
    completePaging(rows)
  } catch (error) {
    loaded.value = true
    toast.showErrorToast(error?.message || '加载工单运营看板失败')
    paging.value?.completeByError?.('加载失败')
  }
}

function completePaging(rows = []) {
  riskRows.value = rows
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(rows, true)
    return
  }
  paging.value?.complete?.(rows)
}

function reload() {
  loaded.value = false
  paging.value?.reload?.()
}

function selectPeriod(value) {
  if (periodType.value === value) return
  periodType.value = value
  reload()
}

function openRisk(row) {
  Object.keys(currentRisk).forEach((key) => delete currentRisk[key])
  Object.assign(currentRisk, row || {})
  detailPopup.value?.open()
}

function responseData(response) {
  return response?.data ?? response?.result ?? response ?? {}
}

function buildBroadcastRows(actions = []) {
  const rows = toArray(actions).slice(0, 8).map((item, index) => {
    const action = item.action || resolveBroadcastAction(item)
    const orderNo = item.orderNo || item.order_no || resolveBroadcastOrderNo(item.title) || '--'
    const objectName = item.objectName && item.objectName !== '--' ? ` / ${item.objectName}` : ''
    return {
      key: item.id || `${item.type || 'broadcast'}-${item.time || index}`,
      time: formatTime(item.time),
      operator: item.operatorName || item.workerName || '系统',
      action,
      text: `工单 ${orderNo}${objectName}`,
      tone: broadcastTone(action, item.type),
    }
  })
  return rows.length ? rows : [{ key: 'empty', time: '--', operator: '系统', action: '暂无播报', text: '工单 --', tone: 'blue' }]
}

function resolveBroadcastAction(item = {}) {
  const reportTypeMap = { 1: '开工', 2: '报工', 3: '完工', 4: '关闭', 5: '质检' }
  const reportType = Number(item.meta?.reportType)
  if (reportTypeMap[reportType]) return reportTypeMap[reportType]
  if (item.type === 'work_order') return '状态更新'
  return '执行'
}

function resolveBroadcastOrderNo(title = '') {
  const match = String(title || '').match(/工单\s*([^\s]+)/)
  return match?.[1] || ''
}

function broadcastTone(action, type) {
  if (action === '完工' || action === '质检') return 'green'
  if (action === '报工' || action === '开工') return 'blue'
  if (action === '暂停' || action === '待质检') return 'amber'
  if (type === 'work_order') return 'blue'
  return 'blue'
}

function normalizeBlockSourceRows(blockSource = {}) {
  const candidates = [
    blockSource.rows,
    blockSource.items,
    blockSource.data,
    Array.isArray(blockSource) ? blockSource : null,
  ].find(Array.isArray)
  const rows = toArray(candidates).map((item) => ({
    name: item.name || item.label || item.source || item.title || '-',
    value: Number(item.value ?? item.count ?? item.total ?? 0),
  })).filter((item) => item.value > 0)
  if (rows.length) return rows
  const objectRows = Object.keys(blockSource || {})
    .filter((key) => typeof blockSource[key] === 'number')
    .map((key) => ({ name: blockSourceLabel(key), value: Number(blockSource[key] || 0) }))
    .filter((item) => item.value > 0)
  return objectRows.length ? objectRows : [{ name: '暂无阻塞', value: 1 }]
}

function buildCascadeSummary(contracts = []) {
  return contracts.reduce((summary, contract) => {
    summary.workOrderCount += Number(contract.workOrderCount || 0)
    summary.inProgressCount += Number(contract.inProgressCount || 0)
    summary.completedCount += Number(contract.completedCount || 0)
    summary.pendingScheduleCount += Number(contract.pendingScheduleCount || 0)
    summary.abnormalCount += Number(contract.abnormalCount || 0)
    return summary
  }, {
    workOrderCount: 0,
    inProgressCount: 0,
    completedCount: 0,
    pendingScheduleCount: 0,
    abnormalCount: 0,
  })
}

function cascadeNodeSubtitle(node = {}) {
  return `执行中 ${numberText(node.inProgressCount)} · 完工 ${numberText(node.completedCount)} · 异常 ${numberText(node.abnormalCount)}`
}

function topChildren(children = [], limit = 2) {
  return toArray(children).slice(0, limit)
}

function blockSourceLabel(key) {
  return ({
    material: '物料',
    process: '工艺',
    design: '设计',
    purchase: '采购',
    outsource: '委外',
    quality: '质检',
    warehouse: '仓库',
    unknown: '其他',
  })[key] || key
}

function riskTone(item = {}) {
  const text = String(item.level || item.riskLevel || item.tone || item.riskLabel || '').toLowerCase()
  if (/high|danger|高|严重/.test(text)) return 'red'
  if (/mid|warn|warning|中|延期/.test(text)) return 'amber'
  return 'blue'
}

function riskLevelClass(level) {
  const text = String(level || '').toLowerCase()
  if (text.includes('high')) return 'red'
  if (text.includes('warn') || text.includes('mid')) return 'amber'
  return 'blue'
}

function riskCellColor(level) {
  const text = String(level || '').toLowerCase()
  if (text.includes('high')) return '#fff1f2'
  if (text.includes('warn') || text.includes('mid')) return '#fff7ed'
  return '#eff6ff'
}

function toneColor(tone) {
  return ({
    primary: '#2563eb',
    success: '#16a34a',
    warning: '#d97706',
    danger: '#dc2626',
    info: '#64748b',
    blue: '#2563eb',
    green: '#16a34a',
    amber: '#d97706',
    red: '#dc2626',
  })[tone] || '#2563eb'
}

function toneClass(tone) {
  return ({ success: 'green', warning: 'amber', danger: 'red', primary: 'blue', info: 'blue' })[tone] || tone || 'blue'
}

function percentWidth(value, max) {
  return `${Math.max(4, Math.min(100, Math.round((Number(value || 0) / Number(max || 1)) * 100)))}%`
}

function trendHeight(value) {
  return `${Math.max(8, Math.round((Number(value || 0) / maxTrendValue.value) * 92))}rpx`
}

function rowKey(item = {}, index = 0) {
  return String(item.id || item.orderNo || item.order_no || index)
}

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function displayText(value, fallback = '-') {
  return trimText(value) || fallback
}

function numberText(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? String(number) : '0'
}

function percentText(value) {
  const number = Number(value || 0)
  return `${Number.isFinite(number) ? number.toFixed(0) : '0'}%`
}

function toArray(value) {
  return Array.isArray(value) ? value : []
}

function formatClock(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function formatDate(date) {
  const week = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][date.getDay()]
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${week}`
}

function formatTime(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(5, 16) : '--'
}

function dateText(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 16) : '-'
}

function startClock() {
  if (clockTimer) return
  clockTimer = setInterval(() => {
    currentTime.value = new Date()
  }, 1000)
}

onLoad(async () => {
  const passed = await authGuard(ACCESS_PERMISSIONS)
  if (!passed) return
  initialized.value = true
  startClock()
  nextTick(reload)
})

onShow(() => {
  if (!initialized.value) return
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  reload()
})

onUnload(() => {
  if (clockTimer) {
    clearInterval(clockTimer)
    clockTimer = null
  }
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top)); background:#f4f7fb; overflow:hidden; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 0; box-sizing:border-box; }
.hero-card,.panel,.risk-card,.empty-card { border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; box-shadow:0 10rpx 28rpx rgba(15,23,42,.05); }
.hero-card { min-height:178rpx; padding:26rpx; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.hero-main { flex:1; min-width:0; }
.eyebrow { display:block; color:#2563eb; font-size:22rpx; font-weight:900; letter-spacing:2rpx; }
.page-title { display:block; margin-top:8rpx; color:#0f172a; font-size:40rpx; line-height:1.2; font-weight:900; }
.page-subtitle,.panel-subtitle,.section-tip,.empty-desc,.sheet-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.clock-card { width:150rpx; margin-left:18rpx; padding:18rpx 10rpx; border-radius:18rpx; background:#eff6ff; text-align:center; flex-shrink:0; }
.clock-card text:first-child { display:block; color:#2563eb; font-size:31rpx; font-weight:900; }
.clock-card text:last-child { display:block; margin-top:8rpx; color:#475569; font-size:19rpx; line-height:1.3; }
.term-scroll { width:100%; margin-top:16rpx; white-space:nowrap; }
.term-row { display:inline-flex; align-items:center; min-width:100%; }
.term-chip { flex-shrink:0; margin-right:12rpx; padding:12rpx 18rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#335b8c; font-size:22rpx; font-weight:900; box-sizing:border-box; }
.period-panel { margin-top:18rpx; padding:8rpx; border-radius:999rpx; background:#e2e8f0; display:flex; }
.period-item { flex:1; height:58rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; color:#475569; font-size:25rpx; font-weight:900; }
.period-item.active { background:#fff; color:#2563eb; box-shadow:0 8rpx 18rpx rgba(37,99,235,.14); }
.kpi-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14rpx; }
.kpi-card { min-height:134rpx; padding:18rpx; border-radius:16rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.kpi-card.blue { background:#eff6ff; border-color:#bfdbfe; }
.kpi-card.green { background:#f0fdf4; border-color:#bbf7d0; }
.kpi-card.amber { background:#fff7ed; border-color:#fed7aa; }
.kpi-card.red { background:#fff1f2; border-color:#fecdd3; }
.kpi-label,.kpi-sub { display:block; color:#64748b; font-size:22rpx; }
.kpi-value { display:block; margin-top:8rpx; color:#0f172a; font-size:36rpx; line-height:1; font-weight:900; }
.kpi-sub { margin-top:9rpx; }
.panel { margin-top:18rpx; padding:22rpx; box-sizing:border-box; }
.chart-panel { padding-bottom:10rpx; }
.panel-head,.list-head,.risk-card-head,.sheet-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.panel-title,.section-title,.sheet-title { display:block; color:#0f172a; font-size:31rpx; line-height:1.25; font-weight:900; }
.focus-pill { flex-shrink:0; padding:8rpx 14rpx; border-radius:999rpx; background:#fff7ed; color:#d97706; font-size:22rpx; font-weight:900; }
.focus-list { margin-top:16rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.focus-item { min-height:74rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; box-sizing:border-box; }
.focus-item text:first-child { display:block; color:#2563eb; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.focus-item text:last-child { display:block; margin-top:6rpx; color:#334155; font-size:21rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.side-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:18rpx; }
.side-item { min-height:112rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; box-sizing:border-box; }
.side-item text:first-child,.side-item text:last-child { display:block; color:#64748b; font-size:21rpx; }
.side-item text:nth-child(2) { display:block; margin-top:8rpx; color:#0f172a; font-size:32rpx; font-weight:900; }
.side-item text:nth-child(2).blue { color:#2563eb; }
.side-item text:nth-child(2).green { color:#16a34a; }
.side-item text:nth-child(2).red { color:#dc2626; }
.abnormal-alert { margin-top:14rpx; min-height:72rpx; padding:0 18rpx; border-radius:16rpx; background:#fff1f2; border:2rpx solid #fecdd3; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.abnormal-alert text:first-child { color:#64748b; font-size:23rpx; font-weight:900; }
.abnormal-alert text:last-child { color:#dc2626; font-size:28rpx; font-weight:900; }
.phase-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.phase-card { min-height:104rpx; padding:16rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.phase-card.active { background:#eff6ff; border-color:#93c5fd; }
.phase-card text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.phase-card text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:21rpx; line-height:1.35; }
.funnel-scroll,.trend-scroll { width:100%; margin-top:18rpx; white-space:nowrap; }
.funnel-row { display:inline-flex; min-width:100%; padding-bottom:2rpx; }
.funnel-step { width:150rpx; min-height:112rpx; margin-right:12rpx; padding:16rpx; border-radius:16rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; flex-shrink:0; }
.funnel-step.blue { background:#eff6ff; border-color:#bfdbfe; }
.funnel-step.green { background:#f0fdf4; border-color:#bbf7d0; }
.funnel-step.amber { background:#fff7ed; border-color:#fed7aa; }
.funnel-step.red { background:#fff1f2; border-color:#fecdd3; }
.funnel-label,.funnel-desc { display:block; color:#64748b; font-size:21rpx; }
.funnel-value { display:block; margin-top:9rpx; color:#0f172a; font-size:31rpx; font-weight:900; }
.funnel-desc { margin-top:8rpx; }
.bar-list { margin-top:16rpx; }
.bar-row + .bar-row { margin-top:14rpx; }
.bar-meta { display:flex; align-items:center; justify-content:space-between; color:#334155; font-size:23rpx; font-weight:800; }
.bar-track { height:16rpx; margin-top:9rpx; border-radius:999rpx; background:#eef2f7; overflow:hidden; }
.bar-fill { height:100%; border-radius:999rpx; }
.bar-fill.blue,.broadcast-dot.blue { background:#2563eb; }
.bar-fill.green,.broadcast-dot.green { background:#16a34a; }
.bar-fill.amber,.broadcast-dot.amber { background:#d97706; }
.bar-fill.red,.broadcast-dot.red { background:#dc2626; }
.trend-row { display:inline-flex; min-width:100%; align-items:flex-end; padding-top:14rpx; }
.trend-item { width:86rpx; margin-right:14rpx; flex-shrink:0; text-align:center; }
.trend-bars { height:104rpx; display:flex; align-items:flex-end; justify-content:center; gap:8rpx; }
.trend-bar { width:18rpx; min-height:8rpx; border-radius:999rpx 999rpx 4rpx 4rpx; }
.trend-bar.started { background:#2563eb; }
.trend-bar.completed { background:#16a34a; }
.trend-label { display:block; margin-top:10rpx; color:#64748b; font-size:20rpx; }
.legend-row { margin-top:14rpx; display:flex; justify-content:center; gap:28rpx; color:#64748b; font-size:22rpx; }
.dot { display:inline-block; width:16rpx; height:16rpx; margin-right:8rpx; border-radius:50%; vertical-align:middle; }
.dot.started { background:#2563eb; }
.dot.completed { background:#16a34a; }
.broadcast-list { margin-top:10rpx; }
.broadcast-row { min-height:72rpx; display:flex; align-items:center; border-bottom:1rpx solid #edf2f7; }
.broadcast-row:last-child { border-bottom:0; }
.broadcast-dot { width:18rpx; height:18rpx; margin-right:14rpx; border-radius:50%; flex-shrink:0; }
.broadcast-main { flex:1; min-width:0; }
.broadcast-main text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.broadcast-main text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.broadcast-time { margin-left:12rpx; color:#64748b; font-size:21rpx; flex-shrink:0; }
.cascade-summary-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10rpx; }
.cascade-summary-item { min-height:84rpx; padding:12rpx 8rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; text-align:center; box-sizing:border-box; }
.cascade-summary-item text:first-child { display:block; color:#64748b; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cascade-summary-item text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:29rpx; line-height:1; font-weight:900; }
.cascade-list { margin-top:16rpx; }
.cascade-card { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #e6ebf2; box-sizing:border-box; }
.cascade-card + .cascade-card { margin-top:12rpx; }
.cascade-card-head,.cascade-project { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.cascade-card-head > view,.cascade-project > view { flex:1; min-width:0; }
.cascade-title { display:block; color:#0f172a; font-size:26rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cascade-subtitle { display:block; margin-top:7rpx; color:#64748b; font-size:21rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cascade-count { flex-shrink:0; color:#2563eb; font-size:25rpx; font-weight:900; }
.cascade-project-list { margin-top:12rpx; border-top:1rpx solid #e2e8f0; }
.cascade-project { min-height:58rpx; padding-top:12rpx; }
.cascade-project text:first-child { display:block; color:#334155; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cascade-project text:nth-child(2) { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cascade-project > text { flex-shrink:0; color:#0f172a; font-size:22rpx; font-weight:900; }
.risk-summary-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.risk-summary-item { min-height:86rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; box-sizing:border-box; }
.risk-summary-item text:first-child { display:block; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.risk-summary-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:31rpx; font-weight:900; }
.chart-fallback { margin-top:16rpx; border-radius:16rpx; overflow:hidden; border:1rpx solid #e6ebf2; }
.chart-fallback-row { min-height:68rpx; padding:0 18rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; color:#334155; font-size:24rpx; }
.chart-fallback-row + .chart-fallback-row { border-top:1rpx solid #e6ebf2; }
.chart-fallback-row text:last-child { color:#0f172a; font-weight:900; }
.risk-matrix { margin-top:16rpx; }
.risk-row { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10rpx; }
.risk-row + .risk-row { margin-top:10rpx; }
.risk-cell { min-height:128rpx; padding:13rpx; border-radius:14rpx; border:2rpx solid #e6ebf2; box-sizing:border-box; overflow:hidden; }
.risk-cell.blue { background:#eff6ff; border-color:#bfdbfe; }
.risk-cell.amber { background:#fff7ed; border-color:#fed7aa; }
.risk-cell.red { background:#fff1f2; border-color:#fecdd3; }
.risk-cell text:first-child { display:block; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.risk-cell text:nth-child(2) { display:block; margin-top:8rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.risk-cell text:last-child { display:block; margin-top:7rpx; color:#64748b; font-size:19rpx; line-height:1.35; }
.list-head { margin-top:22rpx; }
.risk-list { padding:8rpx 24rpx 140rpx; }
.risk-card { margin-top:16rpx; padding:22rpx; box-sizing:border-box; }
.risk-mark { width:56rpx; height:56rpx; margin-right:14rpx; border-radius:16rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; flex-shrink:0; font-size:24rpx; font-weight:900; }
.risk-main { flex:1; min-width:0; }
.risk-title { display:block; color:#0f172a; font-size:29rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.risk-subtitle { display:block; margin-top:7rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.risk-tag { flex-shrink:0; margin-left:12rpx; padding:8rpx 14rpx; border-radius:999rpx; font-size:21rpx; font-weight:900; }
.risk-tag.blue { background:#eff6ff; color:#2563eb; }
.risk-tag.amber { background:#fff7ed; color:#d97706; }
.risk-tag.red { background:#fff1f2; color:#dc2626; }
.risk-reason { display:block; margin-top:16rpx; padding:15rpx; border-radius:14rpx; background:#f8fafc; color:#334155; font-size:24rpx; line-height:1.45; }
.risk-info,.detail-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:14rpx; }
.risk-info view,.detail-grid view { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; box-sizing:border-box; }
.risk-info text:first-child,.detail-grid text:first-child { display:block; color:#64748b; font-size:21rpx; }
.risk-info text:last-child,.detail-grid text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.empty-card { min-height:280rpx; margin:16rpx 24rpx 0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { display:block; margin-top:14rpx; color:#334155; font-size:28rpx; font-weight:900; }
.bottom-space { height:calc(72rpx + env(safe-area-inset-bottom)); }
.sheet { max-height:84vh; padding:26rpx 24rpx calc(26rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; overflow:auto; }
.sheet-close { width:58rpx; height:58rpx; min-height:0; margin:0; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.detail-block { margin-top:16rpx; padding:18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.detail-block text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:900; }
.detail-block text:last-child { display:block; margin-top:10rpx; color:#334155; font-size:25rpx; line-height:1.5; }
button::after { border:none; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
