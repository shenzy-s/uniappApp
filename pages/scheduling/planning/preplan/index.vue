<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="30"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多预排内容了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="breadcrumb">排产管理 / 计划排产</text>
              <text class="page-title">预排产</text>
              <text class="page-subtitle">同步电脑端预排产工作台，支持模式推荐、单单/批量预排、差异、工时、资源和委外建议</text>
            </view>
            <view class="summary-badge">
              <text>{{ preplanOrderSummary.filtered }}</text>
              <text>工单</text>
            </view>
          </view>

          <view class="selector-card">
            <view class="selector-head">
              <view>
                <text class="section-title">工单识别</text>
                <text class="section-tip">{{ currentScopeText }}</text>
              </view>
            </view>

            <view class="field-block">
              <text class="label">模具筛选</text>
              <picker mode="selector" :range="moldPickerLabels" :value="moldPickerIndex" @change="handleMoldPickerChange">
                <view class="picker-field">
                  <text>{{ selectedMold || '全部模具' }}</text>
                  <uni-icons type="down" size="15" color="#94a3b8" />
                </view>
              </picker>
            </view>

            <view class="field-block">
              <text class="label">预排产工单</text>
              <picker mode="selector" :range="orderPickerLabels" :value="orderPickerIndex" @change="handleOrderPickerChange">
                <view class="picker-field">
                  <text>{{ selectedOrderLabel || '请选择预排产工单' }}</text>
                  <uni-icons type="down" size="15" color="#94a3b8" />
                </view>
              </picker>
            </view>

            <view class="field-block">
              <text class="label">零件范围</text>
              <picker
                mode="selector"
                :range="partPickerLabels"
                :value="partPickerIndex"
                :disabled="!canPickPart"
                @change="handlePartPickerChange"
              >
                <view :class="canPickPart ? 'picker-field' : 'picker-field disabled'">
                  <text>{{ selectedPart || '整单预排' }}</text>
                  <uni-icons type="down" size="15" color="#94a3b8" />
                </view>
              </picker>
            </view>

            <view class="field-block">
              <text class="label">物料状态</text>
              <uni-data-checkbox v-model="materialStatus" mode="button" :localdata="materialStatusOptions" selected-color="#2563eb" />
            </view>

            <view class="field-block">
              <text class="label">预计到料时间</text>
              <uni-datetime-picker v-model="materialEta" type="datetime" />
            </view>

            <view class="field-block">
              <text class="label">实际到料时间</text>
              <uni-datetime-picker v-model="materialArrivalAt" type="datetime" />
            </view>

            <view class="preplan-order-summary">
              <text>当前模具范围 {{ selectedMold || '全部模具' }}：{{ preplanOrderSummary.filtered }} 张预排产工单</text>
              <text v-if="selectedMold">全部 {{ preplanOrderSummary.total }} 张</text>
            </view>

            <view v-if="selectedOrder === ALL_ORDER_VALUE" class="identity-grid">
              <view class="identity-item">
                <text>预排工单数</text>
                <text>{{ preplanOrderSummary.filtered }} 个</text>
              </view>
              <view class="identity-item">
                <text>模具</text>
                <text>{{ selectedMold || '全部模具' }}</text>
              </view>
              <view class="identity-item">
                <text>筛选维度</text>
                <text>模具号</text>
              </view>
              <view class="identity-item">
                <text>预排范围</text>
                <text>当前范围全部工单</text>
              </view>
            </view>

            <view v-else-if="selectedOrderRecord" class="identity-grid">
              <view class="identity-item">
                <text>订单</text>
                <text>{{ displayText(selectedOrderRecord.name) }}</text>
              </view>
              <view class="identity-item">
                <text>模具</text>
                <text>{{ displayText(selectedOrderRecord.mold_code) }}</text>
              </view>
              <view class="identity-item">
                <text>项目</text>
                <text>{{ displayText(selectedOrderRecord.project_code) }}</text>
              </view>
              <view class="identity-item">
                <text>物料</text>
                <text>{{ materialText(selectedOrderRecord.material_status) }}</text>
              </view>
              <view class="identity-item">
                <text>交期</text>
                <text>{{ dateText(selectedOrderRecord.due || selectedOrderRecord.due_date) }}</text>
              </view>
              <view class="identity-item">
                <text>订单状态</text>
                <text>{{ orderStatusText(selectedOrderRecord) }}</text>
              </view>
              <view class="identity-item">
                <text>任务类型</text>
                <text>{{ orderTypeText(selectedOrderRecord) }}</text>
              </view>
              <view class="identity-item">
                <text>正式排产</text>
                <text>{{ formalScheduleText(selectedOrderRecord) }}</text>
              </view>
              <view class="identity-item">
                <text>预排范围</text>
                <text>{{ currentScopeText }}</text>
              </view>
            </view>

            <view v-else class="empty-order-placeholder">
              <uni-icons type="info" size="36" color="#334155" />
              <text class="placeholder-title">暂未选择工单</text>
              <text class="placeholder-desc">在上方选择订单与零件，系统将自动识别工单属性</text>
            </view>
          </view>

          <view class="control-card">
            <view class="selector-head">
              <view>
                <text class="section-title">排产设置与控制</text>
                <text class="section-tip">{{ controlTipText }}</text>
              </view>
            </view>

            <view class="field-block">
              <text class="label">排产模式</text>
              <view class="mode-row compact">
                <button
                  v-for="item in scheduleModeOptions"
                  :key="item.value"
                  :class="scheduleMode === item.value ? 'mode-chip active' : 'mode-chip'"
                  @click="setScheduleMode(item.value)"
                >
                  {{ item.text }}
                </button>
              </view>
            </view>

            <view class="field-block">
              <text class="label">重算起点</text>
              <uni-datetime-picker v-model="scheduleStart" type="datetime" />
            </view>

            <view class="field-block">
              <text class="label">设备启用比例</text>
              <uni-number-box v-model="activeEquipmentRatio" :min="0.1" :max="1" :step="0.05" />
            </view>

            <view class="switch-list">
              <view class="switch-line">
                <text>输出委外建议</text>
                <switch :checked="enableOutsourceSuggestion" color="#2563eb" @change="enableOutsourceSuggestion = $event.detail.value" />
              </view>
              <view class="switch-line">
                <text>锁定已开工工序</text>
                <switch :checked="respectLockedOperations" color="#2563eb" @change="respectLockedOperations = $event.detail.value" />
              </view>
              <view class="switch-line">
                <text>遵守当前边界</text>
                <switch :checked="respectNowBoundary" color="#2563eb" @change="respectNowBoundary = $event.detail.value" />
              </view>
            </view>

            <view v-if="recommendationText" class="notice-card">
              <text class="notice-title">{{ recommendationModeText }}</text>
              <text class="notice-desc">{{ recommendationText }}</text>
            </view>

            <view class="action-row">
              <button class="primary-btn action-btn" :disabled="previewLoading || !selectedOrder" @click="generatePreview">
                {{ previewLoading ? batchProgressText : generateButtonText }}
              </button>
              <button class="soft-btn action-btn" :disabled="recommendLoading || !canRecommend" @click="fetchRecommendation">
                {{ recommendLoading ? '建议中...' : '模式建议' }}
              </button>
            </view>
            <view class="action-row">
              <button class="soft-btn action-btn" :disabled="recalcLoading || !currentSessionId" @click="recalcPreview">
                {{ recalcLoading ? '试排中...' : '重新试排' }}
              </button>
              <button class="ghost-btn action-btn" :disabled="discardLoading || !currentSessionId" @click="discardPreview">
                {{ discardLoading ? '废弃中...' : '废弃草案' }}
              </button>
            </view>
          </view>

          <view v-if="previewReady" class="result-card">
            <view class="result-head">
              <view>
                <text class="section-title">预排摘要</text>
                <text class="section-tip">{{ previewSummary || riskSummary.core_message || '预排方案已生成' }}</text>
              </view>
              <view :class="riskBadgeClass(riskSummary.risk_level)">
                <text>{{ riskLevelText(riskSummary.risk_level) }}</text>
              </view>
            </view>

            <view v-if="workerWarningSummary.warning_count" class="warning-card">
              <text>人员/设备空闲预警 {{ workerWarningSummary.warning_count }} 条</text>
              <text>单机空闲 {{ workerWarningSummary.resource_idle_violations.length }} 条，多人多设备冲突 {{ workerWarningSummary.worker_conflicts.length }} 条</text>
            </view>

            <view class="metric-grid">
              <view class="metric-item primary">
                <text class="metric-value">{{ sessionModeText }}</text>
                <text class="metric-label">模式</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ formatDelay(riskSummary.max_delay_hours) }}</text>
                <text class="metric-label">最大延期</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ riskSummary.unscheduled_count ?? 0 }}</text>
                <text class="metric-label">未排入</text>
              </view>
            </view>

            <view class="info-grid">
              <view class="info-item">
                <text class="info-label">会话</text>
                <text class="info-value">{{ displayText(currentSession.session_code || currentSessionId || batchSessionText) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">{{ currentSession.schedule_mode === 'backward' ? '最晚开工' : '预计完工' }}</text>
                <text class="info-value">{{ dateText(summaryTime) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">延期工序</text>
                <text class="info-value">{{ riskSummary.delayed_count ?? 0 }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">锁定工序</text>
                <text class="info-value">{{ riskSummary.locked_count ?? 0 }}</text>
              </view>
              <view class="info-item wide">
                <text class="info-label">建议动作</text>
                <text class="info-value">{{ displayText(riskSummary.recommended_action) }}</text>
              </view>
            </view>

            <view v-if="topCandidateCoverageEntries.length" class="coverage-list">
              <view v-for="item in topCandidateCoverageEntries" :key="item.key" class="coverage-row">
                <text>{{ item.label }}</text>
                <text>{{ item.value }}</text>
              </view>
            </view>

            <view v-if="outsourceSuggestions.length && currentSessionId" class="action-row">
              <button class="primary-btn action-btn" :disabled="outsourceApproving" @click="approveOutsourceSuggestions">
                {{ outsourceApproving ? '提交中...' : `确认委外建议(${outsourceSuggestions.length})` }}
              </button>
            </view>
          </view>

          <view class="tab-row">
            <button
              v-for="item in tabOptions"
              :key="item.value"
              :class="activeTab === item.value ? 'tab-chip active' : 'tab-chip'"
              @click="switchTab(item.value)"
            >
              {{ item.text }}
            </button>
          </view>
      </view>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="calendar" size="32" color="#94a3b8" />
        <text class="empty-title">{{ emptyTitle }}</text>
        <text class="empty-desc">{{ emptyDesc }}</text>
      </view>

      <view v-else class="row-list">
        <view v-for="(item, index) in visibleRows" :key="rowKey(item, index)" class="row-card" @click="openRowDetail(item)">
          <view class="row-head">
            <view :class="rowBadgeClass(item)">
              <text>{{ rowBadgeText(item) }}</text>
            </view>
            <view class="row-main">
              <text class="row-title">{{ rowTitle(item) }}</text>
              <text class="row-subtitle">{{ rowSubtitle(item) }}</text>
            </view>
            <uni-icons type="right" size="16" color="#cbd5e1" />
          </view>
          <view class="row-meta">
            <text>{{ rowMetaLeft(item) }}</text>
            <text>{{ rowMetaRight(item) }}</text>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ detailTitle }}</text>
            <text class="popup-subtitle">{{ detailSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeRowDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view v-for="item in detailItems" :key="item.label" :class="item.wide ? 'detail-item wide' : 'detail-item'">
              <text>{{ item.label }}</text>
              <text>{{ displayText(item.value) }}</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { schedulingPreplanApi } from '../../api/scheduling/preplan'
import { authGuard } from '../../router/guard'
import { useToast } from '../../hooks/useToast'

const ALL_ORDER_VALUE = '__all__'
const paging = ref(null)
const detailPopup = ref(null)
const toast = useToast()

const initialized = ref(false)
const orders = ref([])
const parts = ref([])
const tasks = ref([])
const diffs = ref([])
const manHours = ref([])
const machineAssignments = ref([])
const outsourceSuggestions = ref([])
const sessions = ref([])
const batchSessionIds = ref([])
const visibleRows = ref([])
const loaded = ref(false)
const loading = ref(false)
const previewLoading = ref(false)
const recalcLoading = ref(false)
const discardLoading = ref(false)
const recommendLoading = ref(false)
const outsourceApproving = ref(false)

const selectedMold = ref('')
const selectedOrder = ref('')
const selectedPart = ref('')
const scheduleMode = ref('backward')
const materialStatus = ref('unknown')
const materialEta = ref('')
const materialArrivalAt = ref('')
const scheduleStart = ref('')
const activeEquipmentRatio = ref(0.7)
const enableOutsourceSuggestion = ref(true)
const respectLockedOperations = ref(true)
const respectNowBoundary = ref(true)
const currentSessionId = ref('')
const currentSession = ref({})
const riskSummary = ref({})
const previewSummary = ref('')
const recommendation = ref(null)
const activeTab = ref('tasks')
const detail = ref({})
const batchProgress = ref({ current: 0, total: 0, orderName: '' })

const scheduleModeOptions = [
  { text: '倒排', value: 'backward' },
  { text: '正排', value: 'forward' },
]
const materialStatusOptions = [
  { text: '未确认', value: 'unknown' },
  { text: '待到料', value: 'pending' },
  { text: '部分到料', value: 'partial' },
  { text: '已到料', value: 'arrived' },
  { text: '延期', value: 'delayed' },
]
const tabOptions = [
  { text: '工序', value: 'tasks' },
  { text: '差异', value: 'diffs' },
  { text: '委外', value: 'outsource' },
  { text: '工时', value: 'hours' },
  { text: '资源', value: 'resources' },
  { text: '历史', value: 'history' },
]

const preplanOrders = computed(() => orders.value.filter(isPreplanOrder))
const moldOptions = computed(() => [...new Set(preplanOrders.value.map((item) => trimText(item.mold_code)).filter(Boolean))].sort())
const filteredOrders = computed(() => {
  if (!selectedMold.value) return preplanOrders.value
  return preplanOrders.value.filter((item) => trimText(item.mold_code) === selectedMold.value)
})
const preplanOrderSummary = computed(() => ({
  total: preplanOrders.value.length,
  filtered: filteredOrders.value.length,
}))
const moldPickerLabels = computed(() => ['全部模具', ...moldOptions.value])
const moldPickerIndex = computed(() => Math.max(0, moldPickerLabels.value.findIndex((item) => item === (selectedMold.value || '全部模具'))))
const orderPickerRows = computed(() => {
  const rows = filteredOrders.value.map((item) => ({
    value: item.name,
    label: `${item.name}${item.mold_code ? ` / ${item.mold_code}` : ''}${item.material_status ? ` / ${materialText(item.material_status)}` : ''}`,
  }))
  return rows.length ? [{ value: ALL_ORDER_VALUE, label: `全部预排产工单 (${rows.length})` }, ...rows] : []
})
const orderPickerLabels = computed(() => orderPickerRows.value.map((item) => item.label))
const orderPickerIndex = computed(() => Math.max(0, orderPickerRows.value.findIndex((item) => item.value === selectedOrder.value)))
const selectedOrderRecord = computed(() => orders.value.find((item) => item.name === selectedOrder.value) || null)
const selectedOrderLabel = computed(() => orderPickerRows.value.find((item) => item.value === selectedOrder.value)?.label || '')
const partPickerRows = computed(() => [{ value: '', label: '整单预排' }, ...parts.value.map((item) => ({ value: item.name, label: item.description && item.description !== item.name ? `${item.name} / ${item.description}` : item.name }))])
const partPickerLabels = computed(() => partPickerRows.value.map((item) => item.label))
const partPickerIndex = computed(() => Math.max(0, partPickerRows.value.findIndex((item) => item.value === selectedPart.value)))
const canPickPart = computed(() => Boolean(selectedOrder.value && selectedOrder.value !== ALL_ORDER_VALUE))
const previewReady = computed(() => Boolean(currentSessionId.value || batchSessionIds.value.length || tasks.value.length || diffs.value.length))
const canRecommend = computed(() => selectedOrder.value && selectedOrder.value !== ALL_ORDER_VALUE)
const generateButtonText = computed(() => selectedOrder.value === ALL_ORDER_VALUE ? '批量生成预案' : '生成预案')
const batchProgressText = computed(() => batchProgress.value.total ? `${batchProgress.value.current}/${batchProgress.value.total}` : '生成中...')
const batchSessionText = computed(() => batchSessionIds.value.length ? `批量预案 ${batchSessionIds.value.length} 个会话` : '')
const sessionModeText = computed(() => modeText(currentSession.value?.schedule_mode || riskSummary.value?.schedule_mode || scheduleMode.value))
const recommendationModeText = computed(() => recommendation.value?.recommended_mode ? `系统建议：${modeText(recommendation.value.recommended_mode)}` : '')
const recommendationText = computed(() => recommendation.value?.reason || recommendation.value?.core_message || '')
const workerWarningSummary = computed(() => riskSummary.value?.worker_warning_summary || currentSession.value?.summary?.worker_warning_summary || {
  resource_idle_violations: [],
  worker_conflicts: [],
  warning_count: 0,
})
const summaryTime = computed(() => currentSession.value?.schedule_mode === 'backward'
  ? (riskSummary.value?.latest_start_time || riskSummary.value?.recommendation?.latest_start_time)
  : riskSummary.value?.estimated_completion_time)
const currentScopeText = computed(() => {
  if (selectedOrder.value === ALL_ORDER_VALUE) return `${selectedMold.value || '全部模具'}内全部预排产工单`
  if (selectedPart.value) return `零件 ${selectedPart.value}`
  return selectedOrder.value ? '整单预排' : '请选择预排产工单'
})
const controlTipText = computed(() => {
  if (materialStatus.value === 'arrived') return '已到料工单默认使用正排，生成预案不修改正式计划'
  return scheduleMode.value === 'forward' ? '正排用于到料后重算、延期评估和委外建议' : '倒排用于反推最晚到料和最晚开工窗口'
})
const showEmpty = computed(() => loaded.value && !loading.value && visibleRows.value.length === 0)
const emptyTitle = computed(() => activeTab.value === 'history' ? '暂无历史预案' : '暂无预排结果')
const emptyDesc = computed(() => activeTab.value === 'history' ? '选择工单后可查看最近预排会话' : '生成或加载预案后查看明细')
const detailTitle = computed(() => rowTitle(detail.value))
const detailSubtitle = computed(() => rowSubtitle(detail.value))
const detailItems = computed(() => buildDetailItems(detail.value))
const topCandidateCoverageEntries = computed(() => machineAssignments.value
  .map((item, index) => {
    const candidates = Array.isArray(item.candidates) ? item.candidates : []
    const label = [item.order_name, item.part_name, item.operation].filter(Boolean).join(' / ') || `资源参考 ${index + 1}`
    return {
      key: item.operation_key || `${label}-${index}`,
      label,
      count: candidates.length,
      value: candidates.length ? `${candidates.length} 个候选` : '无候选',
    }
  })
  .sort((left, right) => right.count - left.count)
  .slice(0, 5))

function trimText(value) { return value == null ? '' : String(value).trim() }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function dateText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function formatDelay(value) {
  const number = Number(value || 0)
  if (!Number.isFinite(number) || number <= 0) return '0h'
  return `${number.toFixed(number >= 10 ? 0 : 1)}h`
}
function formatHours(value) {
  const number = Number(value || 0)
  if (!Number.isFinite(number) || number <= 0) return '-'
  return `${number.toFixed(1)}h`
}
function modeText(value) { return value === 'forward' ? '正排' : value === 'mixed' ? '按工单规则' : '倒排' }
function materialText(value) {
  return { unknown: '未确认', pending: '待到料', pending_material: '待到料', partial: '部分到料', arrived: '已到料', delayed: '延期' }[value] || displayText(value)
}
function orderStatusText(record = {}) {
  const value = trimText(record.scheduling_status || record.status)
  return {
    pending: '待排产',
    partial: '部分已排产',
    scheduled: '已排未开工',
    running: '执行中',
    paused: '暂停中',
    sendback: '已派回',
    completed: '已完成',
    canceled: '已取消',
  }[value] || displayText(value)
}
function orderTypeText(record = {}) {
  const source = trimText(record.source).toLowerCase()
  const orderType = trimText(record.order_type).toLowerCase()
  if (source === 'erp_preplan' || orderType === 'preplan') return '外部预排产工单'
  return displayText(record.task_type || record.type || record.order_type, '生产工单')
}
function formalScheduleText(record = {}) {
  const value = trimText(record.formal_schedule_state || record.formal_status || record.scheduling_status || record.status)
  if (['pending', 'unscheduled', 'new'].includes(value)) return '未正式排产'
  if (['partial'].includes(value)) return '部分正式排产'
  if (['scheduled', 'running', 'completed'].includes(value)) return '已有正式计划'
  return displayText(value, '未正式排产')
}
function riskLevelText(value) { return { high: '高风险', medium: '中风险', low: '低风险' }[trimText(value).toLowerCase()] || '未评估' }
function riskBadgeClass(value) {
  if (value === 'high') return 'risk-badge risk-high'
  if (value === 'medium') return 'risk-badge risk-medium'
  return 'risk-badge risk-low'
}
function isPreplanOrder(record) {
  return trimText(record?.source).toLowerCase() === 'erp_preplan' || trimText(record?.order_type).toLowerCase() === 'preplan'
}
function responseOk(response) { return response?.code == null || response.code === 200 }
function normalizeMaterialStatus(value) {
  const normalized = trimText(value).toLowerCase()
  if (normalized === 'pending_material') return 'pending'
  return ['unknown', 'pending', 'partial', 'arrived', 'delayed'].includes(normalized) ? normalized : 'unknown'
}
function activeRows() {
  if (activeTab.value === 'history') return sessions.value
  if (activeTab.value === 'diffs') return diffs.value
  if (activeTab.value === 'outsource') return outsourceSuggestions.value
  if (activeTab.value === 'hours') return manHours.value
  if (activeTab.value === 'resources') return machineAssignments.value
  return tasks.value
}
function completeRows(rows) {
  visibleRows.value = rows
  paging.value?.completeByNoMore?.(rows, true)
}
function completeError(message) {
  visibleRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshRows() {
  paging.value?.reload ? paging.value.reload(true) : queryRows()
}
async function queryRows() {
  if (!initialized.value) {
    completeRows([])
    return
  }
  loading.value = true
  try {
    if (activeTab.value === 'history') await fetchSessions()
    loaded.value = true
    completeRows(activeRows())
  } catch (error) {
    loaded.value = true
    completeError(error?.message || '加载失败')
  } finally {
    loading.value = false
  }
}
async function fetchOrders() {
  const response = await schedulingPreplanApi.orders()
  if (!responseOk(response)) {
    toast.showErrorToast(response.msg)
    orders.value = []
    return
  }
  orders.value = response.data?.orders || []
}
async function fetchParts(orderName) {
  parts.value = []
  if (!orderName || orderName === ALL_ORDER_VALUE) return
  const response = await schedulingPreplanApi.parts(orderName)
  if (responseOk(response)) parts.value = response.data?.parts || []
}
async function fetchSessions() {
  if (!selectedOrder.value || selectedOrder.value === ALL_ORDER_VALUE) {
    sessions.value = []
    return
  }
  const response = await schedulingPreplanApi.sessions({
    order: selectedOrder.value,
    scope_type: selectedPart.value ? 'part' : 'order',
    part: selectedPart.value || null,
    status: 'active',
  })
  if (responseOk(response)) sessions.value = response.data?.sessions || response.data?.rows || []
}
async function fetchRecommendation() {
  if (!canRecommend.value) return
  recommendLoading.value = true
  try {
    const response = await schedulingPreplanApi.recommendMode({
      order: selectedOrder.value,
      scope_type: selectedPart.value ? 'part' : 'order',
      part: selectedPart.value || null,
      material_status: materialStatus.value,
      material_eta: materialEta.value || null,
      material_arrival_at: materialArrivalAt.value || null,
    })
    if (!responseOk(response)) {
      toast.showErrorToast(response.msg)
      return
    }
    recommendation.value = response.data || null
    if (recommendation.value?.recommended_mode && !currentSessionId.value) {
      scheduleMode.value = recommendation.value.recommended_mode
    }
  } finally {
    recommendLoading.value = false
  }
}
async function loadSession(sessionId, silent = false) {
  const target = sessionId || currentSessionId.value
  if (!target) return
  const response = await schedulingPreplanApi.result(target)
  if (!responseOk(response)) {
    if (!silent) toast.showErrorToast(response.msg)
    return
  }
  applyPreviewData(response.data || {})
  if (!silent) toast.showSuccessToast('预排结果已刷新')
}
function buildPreviewPayload(orderName = selectedOrder.value, mode = scheduleMode.value) {
  return {
    order: orderName,
    scope_type: selectedPart.value ? 'part' : 'order',
    part: selectedPart.value || null,
    schedule_mode: materialStatus.value === 'arrived' ? 'forward' : mode,
    material_status: materialStatus.value,
    material_eta: materialEta.value || null,
    material_arrival_at: materialArrivalAt.value || null,
    schedule_start: scheduleStart.value || null,
    solver_mode: 'enhanced',
    enable_outsource_suggestion: enableOutsourceSuggestion.value,
    respect_locked_operations: respectLockedOperations.value,
    respect_now_boundary: respectNowBoundary.value,
    active_equipment_ratio: activeEquipmentRatio.value,
  }
}
function resetPreviewData() {
  currentSessionId.value = ''
  currentSession.value = {}
  riskSummary.value = {}
  previewSummary.value = ''
  tasks.value = []
  diffs.value = []
  manHours.value = []
  machineAssignments.value = []
  outsourceSuggestions.value = []
  batchSessionIds.value = []
}
function applyPreviewData(data = {}) {
  currentSessionId.value = data.session_id || data.session?.session_id || ''
  currentSession.value = data.session || {}
  previewSummary.value = data.summary || data.risk_summary?.core_message || ''
  riskSummary.value = data.risk_summary || data.session?.summary || {}
  tasks.value = data.tasks || []
  diffs.value = data.diff_summary?.details || []
  manHours.value = data.man_hours || []
  machineAssignments.value = data.machine_assignments || []
  outsourceSuggestions.value = data.outsource_suggestions || []
  batchSessionIds.value = Array.isArray(data.batch_session_ids) ? data.batch_session_ids : []
  if (data.recommendation || data.risk_summary?.recommendation) recommendation.value = data.recommendation || data.risk_summary.recommendation
  if (data.session?.schedule_mode) scheduleMode.value = data.session.schedule_mode
}
function aggregateBatchPreviewResponse(results, totalOrders) {
  const successResults = results.filter((item) => item?.data)
  const allTasks = successResults.flatMap((item) => annotateRows(item.data.tasks, item.orderName, 'task'))
  const allDiffs = successResults.flatMap((item) => annotateRows(item.data.diff_summary?.details, item.orderName, 'diff'))
  const allHours = successResults.flatMap((item) => annotateRows(item.data.man_hours, item.orderName, 'hour'))
  const allMachines = successResults.flatMap((item) => annotateRows(item.data.machine_assignments, item.orderName, 'machine'))
  const allSuggestions = successResults.flatMap((item) => annotateRows(item.data.outsource_suggestions, item.orderName, 'suggestion'))
  const summaries = successResults.map((item) => item.data.risk_summary || {})
  const sessionIds = successResults.map((item) => item.data.session_id || item.data.session?.session_id).filter(Boolean)
  const modeCounts = successResults.reduce((counts, item) => {
    const mode = item.data?.session?.schedule_mode || item.data?.schedule_mode || 'backward'
    counts[mode] = (counts[mode] || 0) + 1
    return counts
  }, {})
  const workerWarnings = {
    resource_idle_violations: summaries.flatMap((item) => item.worker_warning_summary?.resource_idle_violations || []),
    worker_conflicts: summaries.flatMap((item) => item.worker_warning_summary?.worker_conflicts || []),
    warning_count: summaries.reduce((sum, item) => sum + Number(item.worker_warning_summary?.warning_count || 0), 0),
  }
  const risk = {
    risk_level: highestRisk(summaries.map((item) => item.risk_level)),
    delivery_risk: highestRisk(summaries.map((item) => item.delivery_risk)),
    delayed_count: sumNumbers(summaries.map((item) => item.delayed_count)),
    unscheduled_count: sumNumbers(summaries.map((item) => item.unscheduled_count)),
    locked_count: sumNumbers(summaries.map((item) => item.locked_count)),
    max_delay_hours: Math.max(0, ...summaries.map((item) => Number(item.max_delay_hours || 0))),
    estimated_completion_time: summaries.map((item) => item.estimated_completion_time).filter(Boolean).sort().at(-1) || null,
    core_message: `批量预排完成，成功 ${successResults.length}/${totalOrders} 个工单`,
    recommended_action: totalOrders - successResults.length > 0 ? `${totalOrders - successResults.length} 个工单预排失败` : '查看下方全部预排结果',
    batch_mode_counts: modeCounts,
    worker_warning_summary: workerWarnings,
  }
  return {
    session_id: '',
    batch_session_ids: sessionIds,
    session: {
      session_code: `批量预案 ${successResults.length}/${totalOrders}`,
      scope_type: 'batch',
      scope_label: '全部工单',
      schedule_mode: Object.keys(modeCounts).length === 1 ? Object.keys(modeCounts)[0] : 'mixed',
      summary: risk,
    },
    summary: risk.core_message,
    risk_summary: risk,
    tasks: allTasks,
    diff_summary: { details: allDiffs },
    man_hours: allHours,
    machine_assignments: allMachines,
    outsource_suggestions: allSuggestions,
  }
}
function annotateRows(rows = [], orderName, type) {
  return (rows || []).map((row, index) => ({
    ...row,
    order_name: row.order_name || orderName,
    batch_row_key: `${type}-${orderName}-${row.operation_key || row.operation_id || row.target_code || index}`,
  }))
}
function sumNumbers(values) {
  return values.reduce((sum, value) => sum + Number(value || 0), 0)
}
function highestRisk(values) {
  const rank = { high: 3, medium: 2, low: 1 }
  return values.reduce((best, value) => (rank[value] || 0) > (rank[best] || 0) ? value : best, '')
}
async function resolveScheduleModeForOrder(orderName) {
  try {
    const response = await schedulingPreplanApi.recommendMode({
      order: orderName,
      scope_type: 'order',
      part: null,
      material_status: materialStatus.value,
      material_eta: materialEta.value || null,
      material_arrival_at: materialArrivalAt.value || null,
    })
    if (responseOk(response) && ['forward', 'backward'].includes(response.data?.recommended_mode)) {
      return response.data.recommended_mode
    }
  } catch (error) {
    console.error('Recommend mode failed', error)
  }
  return materialStatus.value === 'arrived' ? 'forward' : scheduleMode.value
}
async function generatePreview() {
  if (!selectedOrder.value) {
    toast.showToast('请先选择预排产工单')
    return
  }
  if (selectedOrder.value === ALL_ORDER_VALUE) {
    await generateAllPreviews()
    return
  }
  previewLoading.value = true
  try {
    const response = await schedulingPreplanApi.preview(buildPreviewPayload())
    if (!responseOk(response)) {
      toast.showErrorToast(response.msg)
      return
    }
    applyPreviewData(response.data || {})
    await fetchSessions()
    activeTab.value = 'tasks'
    refreshRows()
    toast.showSuccessToast('预排方案已生成')
  } finally {
    previewLoading.value = false
  }
}
async function generateAllPreviews() {
  const orderNames = filteredOrders.value.map((item) => item.name).filter(Boolean)
  if (!orderNames.length) {
    toast.showToast('没有可预排工单')
    return
  }
  previewLoading.value = true
  batchProgress.value = { current: 0, total: orderNames.length, orderName: '' }
  const results = []
  try {
    for (const orderName of orderNames) {
      batchProgress.value.current += 1
      batchProgress.value.orderName = orderName
      try {
        const mode = await resolveScheduleModeForOrder(orderName)
        const response = await schedulingPreplanApi.preview(buildPreviewPayload(orderName, mode))
        if (responseOk(response)) results.push({ orderName, data: response.data || {} })
      } catch (error) {
        console.error('Batch preplan failed', orderName, error)
      }
    }
    if (!results.length) {
      toast.showErrorToast('批量预排失败')
      return
    }
    applyPreviewData(aggregateBatchPreviewResponse(results, orderNames.length))
    activeTab.value = 'tasks'
    refreshRows()
    toast.showSuccessToast(`批量预排完成 ${results.length}/${orderNames.length}`)
  } finally {
    previewLoading.value = false
  }
}
async function recalcPreview() {
  if (!currentSessionId.value) return
  recalcLoading.value = true
  try {
    const response = await schedulingPreplanApi.recalc({
      session_id: currentSessionId.value,
      ...buildPreviewPayload(),
    })
    if (!responseOk(response)) {
      toast.showErrorToast(response.msg)
      return
    }
    applyPreviewData(response.data || {})
    await fetchSessions()
    activeTab.value = 'tasks'
    refreshRows()
    toast.showSuccessToast('预排方案已重新试排')
  } finally {
    recalcLoading.value = false
  }
}
function discardPreview() {
  if (!currentSessionId.value) return
  uni.showModal({
    title: '废弃预排草案',
    content: '确认废弃当前预排草案？',
    confirmText: '废弃',
    success: async (res) => {
      if (!res.confirm) return
      discardLoading.value = true
      try {
        const response = await schedulingPreplanApi.discard(currentSessionId.value)
        if (!responseOk(response)) {
          toast.showErrorToast(response.msg)
          return
        }
        resetPreviewData()
        await fetchSessions()
        refreshRows()
        toast.showSuccessToast('预排草案已废弃')
      } finally {
        discardLoading.value = false
      }
    },
  })
}
function approveOutsourceSuggestions() {
  if (!currentSessionId.value || !outsourceSuggestions.value.length) return
  uni.showModal({
    title: '确认委外建议',
    content: `确认提交 ${outsourceSuggestions.value.length} 条委外建议？`,
    confirmText: '提交',
    success: async (res) => {
      if (!res.confirm) return
      outsourceApproving.value = true
      try {
        const decisions = outsourceSuggestions.value.map((item) => ({
          suggestion_id: item.suggestion_id,
          approval_status: 'approved',
        }))
        const response = await schedulingPreplanApi.approveOutsource({
          session_id: currentSessionId.value,
          decisions,
        })
        if (!responseOk(response)) {
          toast.showErrorToast(response.msg)
          return
        }
        await loadSession(currentSessionId.value, true)
        refreshRows()
        toast.showSuccessToast('委外建议已提交')
      } finally {
        outsourceApproving.value = false
      }
    },
  })
}
async function handleMoldPickerChange(event) {
  const value = moldPickerLabels.value[Number(event.detail.value)]
  selectedMold.value = value === '全部模具' ? '' : value
  selectedOrder.value = ''
  selectedPart.value = ''
  parts.value = []
  resetPreviewData()
  refreshRows()
}
async function handleOrderPickerChange(event) {
  const row = orderPickerRows.value[Number(event.detail.value)]
  selectedOrder.value = row?.value || ''
  selectedPart.value = ''
  resetPreviewData()
  await fetchParts(selectedOrder.value)
  const record = selectedOrderRecord.value
  if (record?.material_status) materialStatus.value = normalizeMaterialStatus(record.material_status)
  await fetchSessions()
  activeTab.value = selectedOrder.value === ALL_ORDER_VALUE ? 'tasks' : 'history'
  refreshRows()
  if (canRecommend.value) await fetchRecommendation()
}
async function handlePartPickerChange(event) {
  const row = partPickerRows.value[Number(event.detail.value)]
  selectedPart.value = row?.value || ''
  resetPreviewData()
  await fetchSessions()
  refreshRows()
  if (canRecommend.value) await fetchRecommendation()
}
function switchTab(value) {
  activeTab.value = value
  refreshRows()
}
function setScheduleMode(value) {
  if (materialStatus.value === 'arrived' && value !== 'forward') {
    toast.showToast('已到料状态使用正排')
    scheduleMode.value = 'forward'
    return
  }
  scheduleMode.value = value
}
function rowKey(item, index) {
  return item.batch_row_key || item.operation_key || item.operation_id || item.suggestion_id || item.session_id || `${activeTab.value}-${index}`
}
function rowTitle(item = {}) {
  if (activeTab.value === 'history' || item.session_id) return item.session_code || item.session_id || '历史预案'
  if (activeTab.value === 'diffs' || item.diff_type) return item.operation || item.operation_name || item.operation_id || item.operation_key || '差异记录'
  if (activeTab.value === 'outsource') return item.target_name || item.target_code || '委外建议'
  if (activeTab.value === 'hours') return item.operation || item.operation_key || '工时测算'
  if (activeTab.value === 'resources') return item.operation || item.operation_key || '候选资源'
  return item.operation || item.operation_name || item.operation_key || '预排工序'
}
function rowSubtitle(item = {}) {
  if (activeTab.value === 'history' || item.session_id) return `${modeText(item.schedule_mode)} · ${riskLevelText(item.risk_level)} · ${dateText(item.created_at)}`
  if (activeTab.value === 'diffs' || item.diff_type) return `${diffTypeText(item.diff_type)} · ${impactText(item.impact_level)}`
  if (activeTab.value === 'outsource') return `${suggestionTargetText(item.target_type)} · 收益 ${formatDelay(item.gain_vs_internal_hours)}`
  if (activeTab.value === 'hours') return `${displayText(item.part_name || item.order_name)} · ${formatHours(item.estimated_hours)}`
  if (activeTab.value === 'resources') return `${displayText(item.part_name || item.order_name)} · ${candidateText(item.candidates)}`
  return `${displayText(item.part_name || item.order_name)} · ${displayText(item.resource_id || item.recommended_resource_id, '未分配机台')}`
}
function rowMetaLeft(item = {}) {
  if (activeTab.value === 'history' || item.session_id) return item.scope_label || item.scope_display_name || '预排会话'
  if (activeTab.value === 'diffs' || item.diff_type) return item.impact_reason || item.summary || '查看差异'
  if (activeTab.value === 'outsource') return item.reason || '查看委外建议'
  if (activeTab.value === 'hours') return `基础 ${formatHours(item.base_hour)}`
  if (activeTab.value === 'resources') return visibleCandidateText(item.candidates)
  return `${dateText(item.startdate)} - ${dateText(item.enddate)}`
}
function rowMetaRight(item = {}) {
  if (activeTab.value === 'history' || item.session_id) return item.status || 'active'
  if (activeTab.value === 'diffs' || item.diff_type) return diffTypeText(item.diff_type)
  if (activeTab.value === 'outsource') return item.has_internal_slot_in_target_window ? '内部有空档' : '建议委外'
  if (activeTab.value === 'hours') return item.process_type || '-'
  if (activeTab.value === 'resources') return `${Array.isArray(item.candidates) ? item.candidates.length : 0} 个`
  return formatDelay(item.delay_hours)
}
function rowBadgeText(item = {}) {
  if (activeTab.value === 'history' || item.session_id) return modeText(item.schedule_mode).slice(0, 1)
  if (activeTab.value === 'diffs' || item.diff_type) return '差'
  if (activeTab.value === 'outsource') return '委'
  if (activeTab.value === 'hours') return '时'
  if (activeTab.value === 'resources') return '资'
  return item.is_outsourced ? '委' : '制'
}
function rowBadgeClass(item = {}) {
  if (activeTab.value === 'diffs' || item.diff_type) return 'row-badge badge-warning'
  if (activeTab.value === 'outsource' || item.is_outsourced) return 'row-badge badge-danger'
  if (activeTab.value === 'hours' || activeTab.value === 'resources') return 'row-badge badge-success'
  return 'row-badge badge-primary'
}
function diffTypeText(value) {
  return { added: '新增', removed: '移除', moved: '时间移动', resource_changed: '机台变化', delay_changed: '延期变化' }[value] || displayText(value)
}
function impactText(value) { return { high: '高影响', medium: '中影响', low: '低影响' }[value] || displayText(value) }
function suggestionTargetText(value) { return { operation: '工序', part: '零件' }[value] || displayText(value) }
function candidateText(candidates) {
  const count = Array.isArray(candidates) ? candidates.length : 0
  return count ? `${count} 个候选资源` : '暂无候选资源'
}
function visibleCandidateText(candidates) {
  if (!Array.isArray(candidates) || !candidates.length) return '暂无候选'
  return candidates.slice(0, 3).map((item) => item.machine || item).join(' / ')
}
function buildDetailItems(item = {}) {
  if (activeTab.value === 'history' || item.session_id) {
    return [
      { label: '会话', value: item.session_code || item.session_id },
      { label: '模式', value: modeText(item.schedule_mode) },
      { label: '风险', value: riskLevelText(item.risk_level) },
      { label: '创建时间', value: dateText(item.created_at) },
      { label: '范围', value: item.scope_label || item.scope_display_name },
      { label: '状态', value: item.status },
      { label: '摘要', value: item.summary?.core_message || item.summary_text, wide: true },
    ]
  }
  if (activeTab.value === 'diffs' || item.diff_type) {
    return [
      { label: '工序', value: rowTitle(item) },
      { label: '差异类型', value: diffTypeText(item.diff_type) },
      { label: '影响等级', value: impactText(item.impact_level) },
      { label: '影响原因', value: item.impact_reason || item.summary, wide: true },
      { label: '正式计划', value: formatDiffState(item.before_value), wide: true },
      { label: '预排结果', value: formatDiffState(item.after_value), wide: true },
    ]
  }
  if (activeTab.value === 'outsource') {
    return [
      { label: '目标', value: item.target_name || item.target_code },
      { label: '建议级别', value: suggestionTargetText(item.target_type) },
      { label: '推荐设备', value: item.recommended_resource_id },
      { label: '目标窗口', value: `${dateText(item.target_window_start)} - ${dateText(item.target_window_end)}` },
      { label: '委外收益', value: formatDelay(item.gain_vs_internal_hours) },
      { label: '原因', value: item.reason, wide: true },
    ]
  }
  if (activeTab.value === 'hours') {
    return [
      { label: '工单', value: item.order_name },
      { label: '零件', value: item.part_name },
      { label: '工序', value: item.operation },
      { label: '工艺', value: item.process_type },
      { label: '基础工时', value: formatHours(item.base_hour) },
      { label: '预计工时', value: formatHours(item.estimated_hours) },
    ]
  }
  if (activeTab.value === 'resources') {
    return [
      { label: '工单', value: item.order_name },
      { label: '零件', value: item.part_name },
      { label: '工序', value: item.operation },
      { label: '工艺', value: item.process_type },
      { label: '候选资源', value: visibleCandidateText(item.candidates), wide: true },
    ]
  }
  return [
    { label: '工单', value: item.order_name },
    { label: '零件', value: item.part_name },
    { label: '工序', value: rowTitle(item) },
    { label: '工艺', value: item.process_type },
    { label: '机台', value: item.resource_id || item.recommended_resource_id },
    { label: '人员', value: item.recommended_worker_display },
    { label: '开始', value: dateText(item.startdate) },
    { label: '结束', value: dateText(item.enddate) },
    { label: '最晚到料', value: dateText(item.latest_material_time) },
    { label: '最晚开工', value: dateText(item.latest_start_time) },
    { label: '延期', value: formatDelay(item.delay_hours) },
    { label: '候选资源', value: visibleCandidateText(item.candidate_resources), wide: true },
    { label: '建议', value: item.recommended_resource_reason || item.reason, wide: true },
  ]
}
function formatDiffState(value) {
  if (!value) return '-'
  if (typeof value === 'string') return value
  return Object.keys(value).map((key) => `${key}: ${value[key] || '-'}`).join('；')
}
function openRowDetail(item) {
  if ((activeTab.value === 'history' || item.session_id) && item.session_id) {
    loadSession(item.session_id, true).then(() => {
      activeTab.value = 'tasks'
      refreshRows()
    })
    return
  }
  detail.value = item || {}
  detailPopup.value?.open?.('bottom')
}
function closeRowDetail() { detailPopup.value?.close?.() }

watch(materialStatus, (value) => {
  if (value === 'arrived') scheduleMode.value = 'forward'
})

onLoad(async () => {
  initialized.value = await authGuard(['scheduling:preplan:query', 'scheduling:preplan:preview', 'scheduling:smart:list'])
  if (!initialized.value) return
  await fetchOrders()
  loaded.value = true
  refreshRows()
})

onShow(() => {
  if (initialized.value && loaded.value) refreshRows()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; box-sizing:border-box; }
.page-paging { background:#f4f7fb; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.selector-card,.control-card,.result-card,.row-card,.state-card,.notice-card,.warning-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.row-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:900; }
.page-title { display:block; margin-top:6rpx; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:104rpx; height:104rpx; border-radius:24rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:34rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.selector-card,.control-card,.result-card { margin-top:18rpx; padding:22rpx; }
.control-card { border-color:#bfdbfe; background:#fbfdff; }
.selector-head,.result-head,.row-head,.action-row,.mode-row,.tab-row,.row-meta,.popup-head,.coverage-row,.switch-line { display:flex; }
.selector-head,.result-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:31rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
button::after { border:0; }
.ghost-btn,.primary-btn,.soft-btn,.popup-close,.mode-chip,.tab-chip { margin:0; padding:0; border:0; }
.field-block { margin-top:18rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.picker-field { width:100%; min-height:74rpx; padding:0 18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.picker-field.disabled { opacity:.62; background:#f1f5f9; }
.picker-field > text { flex:1; min-width:0; color:#0f172a; font-size:25rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-field :deep(.uni-icons) { flex:0 0 auto; margin-left:auto; }
.mode-row,.tab-row { gap:12rpx; margin-top:18rpx; overflow-x:auto; }
.mode-row.compact { margin-top:0; }
.mode-chip,.tab-chip { flex-shrink:0; height:58rpx; padding:0 24rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#475569; font-size:23rpx; font-weight:900; }
.mode-chip.active,.tab-chip.active { background:#eff6ff; border-color:#93c5fd; color:#2563eb; }
.identity-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.identity-item { min-width:0; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.identity-item text:first-child { display:block; color:#64748b; font-size:21rpx; font-weight:800; }
.identity-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preplan-order-summary { margin-top:18rpx; padding:16rpx 18rpx; border-radius:16rpx; background:#f1f5f9; border:2rpx solid #e2e8f0; }
.preplan-order-summary text { display:block; color:#475569; font-size:23rpx; line-height:1.45; font-weight:800; }
.preplan-order-summary text + text { margin-top:4rpx; color:#2563eb; }
.empty-order-placeholder { min-height:210rpx; margin-top:18rpx; border:2rpx dashed #bfdbfe; border-radius:20rpx; background:#f8fbff; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:24rpx; box-sizing:border-box; }
.placeholder-title { display:block; margin-top:12rpx; color:#0f172a; font-size:27rpx; font-weight:900; }
.placeholder-desc { display:block; margin-top:10rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.switch-list { margin-top:18rpx; border-radius:18rpx; overflow:hidden; border:2rpx solid #dbe5f1; background:#fff; }
.switch-line { min-height:82rpx; padding:0 18rpx; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.switch-line + .switch-line { border-top:2rpx solid #eef2f7; }
.switch-line text { flex:1; min-width:0; color:#334155; font-size:24rpx; font-weight:900; }
.notice-card { margin-top:18rpx; padding:18rpx; background:#f8fbff; border-color:#bfdbfe; }
.notice-title { display:block; color:#2563eb; font-size:24rpx; font-weight:900; }
.notice-desc { display:block; margin-top:8rpx; color:#475569; font-size:22rpx; line-height:1.4; }
.warning-card { margin-top:18rpx; padding:16rpx; background:#fff7ed; border-color:#fed7aa; }
.warning-card text { display:block; color:#c2410c; font-size:22rpx; line-height:1.45; font-weight:800; }
.action-row { gap:14rpx; margin-top:18rpx; }
.action-btn { flex:1; min-height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; line-height:1.25; }
.primary-btn { background:#2563eb; color:#fff; }
.soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn[disabled],.soft-btn[disabled],.ghost-btn[disabled] { opacity:.55; }
.risk-badge { flex-shrink:0; max-width:150rpx; min-height:44rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.risk-badge text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.risk-high { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.risk-medium { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.risk-low { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.coverage-list { margin-top:18rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; }
.coverage-row { justify-content:space-between; gap:16rpx; padding:8rpx 0; }
.coverage-row text { color:#475569; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.row-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.row-card { padding:22rpx; }
.row-head { align-items:center; gap:12rpx; }
.row-badge { width:58rpx; height:58rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.row-badge text { font-size:24rpx; font-weight:900; }
.badge-primary { background:#eff6ff; color:#2563eb; }
.badge-warning { background:#fff7ed; color:#f97316; }
.badge-danger { background:#fef2f2; color:#dc2626; }
.badge-success { background:#ecfdf5; color:#16a34a; }
.row-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.row-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.row-meta { margin-top:16rpx; padding-top:14rpx; border-top:2rpx solid #eef2f7; justify-content:space-between; gap:16rpx; }
.row-meta text { min-width:0; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.state-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.detail-panel { min-height:62vh; }
.detail-scroll { max-height:54vh; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
