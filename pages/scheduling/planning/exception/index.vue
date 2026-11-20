<template>
  <view class="page">
    <z-paging
      v-if="!reportOnly"
      ref="paging"
      v-model="exceptionRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      loading-more-no-more-text="没有更多异常"
      loading-more-default-text="上拉加载更多异常"
      @query="queryExceptions"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 计划排产</text>
            <text class="page-title">异常管理</text>
            <text class="page-subtitle">同步排产异常，支持上报、处理、关闭和设备状态回填重排</text>
          </view>
          <view :class="activeCount > 0 ? 'state-badge danger' : 'state-badge success'">
            <text>{{ activeCount > 0 ? `${activeCount} 项需跟进` : '全部已处理' }}</text>
          </view>
        </view>

        <view class="stats-grid">
          <view><text>待处理总数</text><text>{{ activeCount }}</text></view>
          <view><text>待处理</text><text>{{ openCount }}</text></view>
          <view><text>处理中</text><text>{{ processingCount }}</text></view>
          <view><text>紧急异常</text><text>{{ urgentCount }}</text></view>
        </view>

        <view class="toolbar-card">
          <view class="filter-row">
            <uni-data-select v-model="filterLevel" :localdata="levelFilterOptions" placeholder="严重程度" @change="reloadList" />
            <uni-data-select v-model="filterType" :localdata="typeFilterOptions" placeholder="异常类型" @change="reloadList" />
          </view>
          <view class="action-row">
            <button class="secondary-btn" :disabled="backfilling" @click="backfillMachineStatus">
              {{ backfilling ? '回填中...' : '回填并重排' }}
            </button>
            <button class="primary-btn" @click="openReportPopup">上报异常</button>
          </view>
        </view>
      </view>

      <view v-for="item in exceptionRows" :key="item.id" class="exception-card" @click="openDetail(item)">
        <view class="exception-head">
          <view class="exception-main">
            <text class="exception-title">#{{ item.id }} {{ typeLabel(item.type) }}</text>
            <text class="exception-subtitle">影响资源 {{ displayText(item.affected_resource) }} / 人员 {{ displayText(item.worker_name) }}</text>
          </view>
          <view class="badge-stack">
            <text :class="['level-badge', levelClass(item.level)]">{{ levelLabel(item.level) }}</text>
            <text :class="['status-badge', statusClass(item.status)]">{{ statusLabel(item.status) }}</text>
          </view>
        </view>
        <text class="exception-desc">{{ displayText(item.description, '暂无描述') }}</text>
        <view class="meta-grid">
          <view><text>影响资源</text><text>{{ displayText(item.affected_resource) }}</text></view>
          <view><text>人员</text><text>{{ displayText(item.worker_name) }}</text></view>
          <view><text>工单</text><text>{{ displayText(item.work_id) }}</text></view>
          <view><text>零件</text><text>{{ displayText(partText(item)) }}</text></view>
          <view><text>上报时间</text><text>{{ formatDate(item.created_at) }}</text></view>
          <view><text>处理方式</text><text>{{ handleTypeLabel(item.handle_type) }}</text></view>
        </view>
        <view class="card-footer">
          <text>{{ statusLabel(item.status) }} / {{ levelLabel(item.level) }}</text>
          <view class="card-actions" @click.stop>
            <button v-if="item.status === 'open'" class="mini-btn" @click="processException(item)">处理</button>
            <button v-if="item.status === 'processing'" class="mini-btn success" @click="closeException(item)">关闭</button>
          </view>
        </view>
      </view>

      <view v-if="loaded && !exceptionRows.length" class="state-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无异常</text>
        <text class="empty-desc">当前筛选条件下没有待跟进异常</text>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <view v-if="reportOnly" class="top-panel">
      <view class="summary-card">
        <view class="summary-main">
          <text class="page-title">报工异常上报</text>
          <text class="page-subtitle">工单 {{ reportContext.work_id || '-' }} / 零件 {{ reportContext.part_id || '-' }}</text>
          <text class="page-subtitle">工序 {{ reportContext.operation_reference }}</text>
          <text v-if="reportSubmitted" class="page-subtitle">异常已上报，可返回继续报工</text>
        </view>
      </view>
      <button v-if="!reportSubmitted" class="primary-btn" @click="openReportPopup">填写异常</button>
      <button class="secondary-btn" @click="returnToReport">返回报工</button>
    </view>

    <uni-popup ref="scheduleAdjustmentPopup" type="bottom" background-color="#ffffff" :is-mask-click="!scheduleAdjustmentSubmitting">
      <view class="popup-panel schedule-adjustment-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">排程调整方案</text>
            <text class="popup-subtitle">确认设备调整后更新正式排程</text>
          </view>
          <button class="popup-close" :disabled="scheduleAdjustmentSubmitting" @click="closeScheduleAdjustmentPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view v-if="scheduleAdjustmentLoading" class="schedule-adjustment-state">正在加载调整方案...</view>
        <view v-else-if="scheduleAdjustmentError" class="schedule-adjustment-state error">{{ scheduleAdjustmentError }}</view>
        <template v-else-if="scheduleAdjustmentCase">
          <view class="schedule-adjustment-summary">
            <view><text>触发原因</text><text>{{ displayText(scheduleAdjustmentCase.causeMessage, '排程条件发生变化') }}</text></view>
            <view><text>状态</text><text>{{ adjustmentStatusLabel(scheduleAdjustmentCase.taskStatus) }}</text></view>
            <view><text>影响工单</text><text>{{ scheduleAdjustmentCase.affectedOrderCount || 0 }}</text></view>
            <view><text>影响工序</text><text>{{ scheduleAdjustmentCase.affectedOperationCount || 0 }} 道</text></view>
            <view><text>交期风险</text><text>{{ scheduleAdjustmentCase.delayedCount || 0 }} 道</text></view>
            <view><text>设备</text><text>{{ displayText(scheduleAdjustmentCase.resourceId, '多设备 / 待匹配') }}</text></view>
          </view>
          <view v-if="scheduleAdjustmentCase.staleReason" class="schedule-adjustment-warning">{{ scheduleAdjustmentCase.staleReason }}</view>
          <text class="schedule-adjustment-section-title">候选处理方案</text>
          <view class="schedule-strategy-list">
            <button
              v-for="strategy in scheduleAdjustmentStrategies"
              :key="strategy.id"
              :class="['schedule-strategy', { selected: selectedScheduleAdjustmentStrategyId === strategy.id, disabled: !strategy.feasible }]"
              :disabled="!strategy.feasible || scheduleAdjustmentSubmitting"
              @click="selectedScheduleAdjustmentStrategyId = strategy.id"
            >
              <view class="schedule-strategy-title-row">
                <text>{{ strategy.title }}</text>
                <text v-if="strategy.id === scheduleAdjustmentCase.recommendedStrategyId" class="schedule-strategy-recommended">推荐</text>
                <text v-else-if="!strategy.feasible" class="schedule-strategy-unavailable">不可执行</text>
              </view>
              <text class="schedule-strategy-reason">{{ displayText(strategy.reason, '已生成仿真方案') }}</text>
            </button>
          </view>
        </template>
        <view class="schedule-adjustment-foot">
          <button class="schedule-adjustment-cancel" :disabled="scheduleAdjustmentSubmitting" @click="closeScheduleAdjustmentPopup">关闭</button>
          <button v-if="scheduleAdjustmentCanRefresh" class="schedule-adjustment-refresh" :disabled="scheduleAdjustmentSubmitting" @click="refreshScheduleAdjustmentCase">重新仿真</button>
          <button class="schedule-adjustment-submit" :disabled="!canApplyScheduleAdjustment || scheduleAdjustmentSubmitting" @click="confirmScheduleAdjustment">确认并更新排程</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="reportPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">上报异常</text>
            <text class="popup-subtitle">提交后进入排产异常管理队列</text>
          </view>
          <button class="popup-close" @click="closeReportPopup">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="form-section">
          <text class="field-label required">异常类型</text>
          <uni-data-select v-model="form.type" :localdata="typeOptions" placeholder="选择类型" @change="onTypeChange" />

          <text class="field-label required">严重程度</text>
          <uni-data-select v-model="form.level" :localdata="levelOptions" placeholder="选择严重程度" />

          <template v-if="requiresDevice">
            <text class="field-label required">设备</text>
            <uni-data-select v-model="form.affected_resource" :disabled="Boolean(reportContext?.affected_resource)" :localdata="resourceOptions" placeholder="选择设备" @change="loadDeviceContext" />
            <view v-if="showDeviceContext" class="context-card">
              <text class="context-title">当前受影响工单</text>
              <view v-if="deviceContextLoading" class="inline-empty">加载中...</view>
              <view v-else-if="deviceContext?.has_active_context" class="context-grid">
                <view><text>工单</text><text>{{ displayText(deviceContext.work_id) }}</text></view>
                <view><text>零件</text><text>{{ displayText(deviceContext.part_id) }}</text></view>
                <view><text>模号</text><text>{{ displayText(deviceContext.mold_no) }}</text></view>
                <view><text>数量</text><text>{{ displayText(deviceContext.affected_qty) }}</text></view>
              </view>
              <text v-else class="context-empty">当前无受影响工单</text>
            </view>
            <text class="worker-text">人员：{{ selectedWorkerName || '-' }}</text>
          </template>

          <template v-if="requiresWorkOrder && reportOnly">
            <text class="field-label">工单：{{ form.work_id || '-' }}</text>
            <text class="field-label">零件：{{ form.part_id || '-' }}</text>
          </template>
          <template v-else-if="requiresWorkOrder">
            <text class="field-label required">工单</text>
            <view class="select-row">
              <uni-data-select v-model="form.work_id" :disabled="Boolean(reportContext)" :localdata="workOrderOptions" placeholder="选择工单" @change="onWorkOrderChange" />
              <button class="icon-btn app-refresh-button" @click="loadPartLinks">
                <uni-icons type="refresh" size="18" color="#2563eb" />
                <text>刷新</text>
              </button>
            </view>
            <text class="field-label required">零件</text>
            <uni-data-select v-model="form.part_id" :disabled="Boolean(reportContext)" :localdata="partOptions" placeholder="选择零件" />
          </template>

          <text v-if="reportOnly" class="worker-text">上报后由异常负责人跟进处理</text>
          <text v-if="!reportOnly" class="field-label">处理方式</text>
          <view v-if="!reportOnly" class="handle-tabs">
            <button
              v-for="item in handleOptions"
              :key="item.value"
              :class="form.handle_type === item.value ? 'handle-tab active' : 'handle-tab'"
              :disabled="requiresWorkOrder && item.value !== 'work_order_reschedule'"
              @click="form.handle_type = item.value"
            >
              {{ item.text }}
            </button>
          </view>

          <text class="field-label required">异常描述</text>
          <textarea v-model="form.description" class="desc-input" maxlength="300" placeholder="详细描述异常情况" />

          <text class="field-label">预估处理时间(小时)</text>
          <uni-number-box v-model="form.est_hours" :min="0" :step="0.5" />

          <button class="submit-btn" :disabled="saving" @click="submitException">
            {{ saving ? '提交中...' : '提交异常' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">异常详情 #{{ detailRecord.id || '-' }}</text>
            <text class="popup-subtitle">{{ typeLabel(detailRecord.type) }} / {{ statusLabel(detailRecord.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>

        <view class="detail-grid">
          <view><text>严重程度</text><text>{{ levelLabel(detailRecord.level) }}</text></view>
          <view><text>影响资源</text><text>{{ displayText(detailRecord.affected_resource) }}</text></view>
          <view><text>人员</text><text>{{ displayText(detailRecord.worker_name) }}</text></view>
          <view><text>责任部门</text><text>{{ displayText(detailRecord.owner_dept) }}</text></view>
          <view><text>工单</text><text>{{ displayText(detailRecord.work_id) }}</text></view>
          <view v-if="detailRecord.source_record_table === 'operationplan'"><text>工序节点</text><text>{{ detailRecord.source_record_no }}</text></view>
          <view><text>零件</text><text>{{ displayText(partText(detailRecord)) }}</text></view>
          <view><text>模具号</text><text>{{ displayText(detailRecord.mold_no) }}</text></view>
          <view><text>受影响数量</text><text>{{ displayText(detailRecord.affected_qty) }}</text></view>
          <view><text>处理方式</text><text>{{ handleTypeLabel(detailRecord.handle_type) }}</text></view>
          <view><text>上报时间</text><text>{{ formatDate(detailRecord.created_at) }}</text></view>
          <view><text>来源</text><text>{{ displayText(detailRecord.source) }}</text></view>
          <view><text>更新时间</text><text>{{ formatDate(detailRecord.lastmodified) }}</text></view>
        </view>
        <view class="desc-box">
          <text>异常描述</text>
          <text>{{ displayText(detailRecord.description, '暂无描述') }}</text>
        </view>
        <view class="desc-box">
          <text>处理备注</text>
          <text>{{ displayText(detailRecord.resolution, '暂无处理备注') }}</text>
        </view>
        <view class="timeline">
          <text class="timeline-title">处理时间线</text>
          <view class="timeline-row"><text></text><text>上报异常 - {{ formatDate(detailRecord.created_at) }}</text></view>
          <view v-if="detailRecord.status !== 'open'" class="timeline-row warning"><text></text><text>开始处理 - {{ displayText(detailRecord.handler, '系统') }}</text></view>
          <view v-if="detailRecord.status === 'closed'" class="timeline-row success"><text></text><text>异常关闭 - {{ formatDate(detailRecord.closed_at) }}</text></view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { schedulingExceptionApi } from '../../api/scheduling/exceptions'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'

const OWNER_DEPT = '生产部'

const paging = ref(null)
const reportPopup = ref(null)
const detailPopup = ref(null)
const scheduleAdjustmentPopup = ref(null)
const toast = useToast()

const initialized = ref(false)
const loaded = ref(false)
const saving = ref(false)
const backfilling = ref(false)
const deviceContextLoading = ref(false)
const filterLevel = ref('')
const filterType = ref('')
const exceptionRows = ref([])
const summaryRows = ref([])
const resourceRows = ref([])
const partLinks = ref([])
const deviceContext = ref(null)
const detailRecord = ref({})
const scheduleAdjustmentCase = ref(null)
const scheduleAdjustmentLoading = ref(false)
const scheduleAdjustmentSubmitting = ref(false)
const scheduleAdjustmentError = ref('')
const selectedScheduleAdjustmentStrategyId = ref('')
const pendingAdjustmentCaseId = ref('')

const form = ref(defaultForm())
const reportContext = ref(null)
const reportOnly = computed(() => Boolean(reportContext.value?.operation_reference))
const reportSubmitted = ref(false)
// 快捷报工页只要求登录，后端异常上报接口也只校验登录态。报工入口沿用同一边界，
// 避免生产账号因没有排产管理权限而被 authGuard 重定向到首页。
const REPORT_PERMISSIONS = []
const MANAGEMENT_PERMISSIONS = ['scheduling:exception:list', 'scheduling:smart:list', 'scheduling:preplan:query']

const typeOptions = [
  { text: '机台故障', value: 'machine_fault' },
  { text: '刀具异常', value: 'tool_broken' },
  { text: '刀具不兼容预警', value: 'tool_incompatible' },
  { text: '物料短缺', value: 'material_short' },
  { text: '质量问题', value: 'quality_issue' },
  { text: '工序延期', value: 'delay' },
  { text: '零件报废', value: 'scrap' },
  { text: '零件返修', value: 'rework' },
  { text: '修图改图', value: 'mold_repair_modify' },
  { text: '委外质量异常', value: 'outsourcing_quality_issue' },
  { text: '委外交期异常', value: 'outsourcing_delay' },
  { text: '入库后退货', value: 'post_inbound_return' },
  { text: '供应商退款', value: 'supplier_refund' },
  { text: '加工方退款', value: 'processor_refund' },
  { text: '品质缺陷', value: 'quality_defect' },
  { text: '其他异常', value: 'other_issue' },
]
const levelOptions = [
  { text: '紧急', value: 'urgent' },
  { text: '重要', value: 'important' },
  { text: '一般', value: 'normal' },
]
const handleOptions = [
  { text: '人工跟进', value: 'manual_followup' },
  { text: '自动排产', value: 'auto_schedule' },
  { text: '工单重排', value: 'work_order_reschedule' },
]
const typeFilterOptions = [{ text: '全部类型', value: '' }, ...typeOptions]
const levelFilterOptions = [{ text: '全部程度', value: '' }, ...levelOptions]
const statusPriority = { open: 0, processing: 1, closed: 2 }
const levelPriority = { urgent: 0, high: 0, warning: 0, important: 1, medium: 1, normal: 2, low: 2 }

const summarySourceRows = computed(() => summaryRows.value.length ? summaryRows.value : exceptionRows.value)
const activeCount = computed(() => summarySourceRows.value.length)
const openCount = computed(() => summarySourceRows.value.filter((item) => item.status === 'open').length)
const processingCount = computed(() => summarySourceRows.value.filter((item) => item.status === 'processing').length)
const urgentCount = computed(() => summarySourceRows.value.filter((item) => ['urgent', 'high', 'warning'].includes(canonicalLevel(item.level))).length)
const requiresWorkOrder = computed(() => ['scrap', 'rework'].includes(String(form.value.type || '').trim()))
const requiresDevice = computed(() => !requiresWorkOrder.value)
const showDeviceContext = computed(() => !reportContext.value && form.value.type === 'machine_fault' && Boolean(form.value.affected_resource))
const resourceOptions = computed(() => {
  const rows = resourceRows.value.map((row) => ({
  text: resourceLabel(row),
  value: row.resource_id,
  })).filter((row) => row.value)
  const resource = reportContext.value?.affected_resource
  if (resource && !rows.some((row) => row.value === resource)) rows.unshift({ text: resource, value: resource })
  return rows
})
const selectedResourceMeta = computed(() => resourceRows.value.find((row) => row.resource_id === form.value.affected_resource) || null)
const selectedWorkerName = computed(() => String(selectedResourceMeta.value?.current_worker_name || '').trim())
const workOrderOptions = computed(() => {
  const seen = new Set()
  return partLinks.value
    .filter((row) => {
      if (!row.work_id || seen.has(row.work_id)) return false
      seen.add(row.work_id)
      return true
    })
    .map((row) => ({ text: [row.work_id, row.mold_code, row.project_code].filter(Boolean).join(' / '), value: row.work_id }))
})
const partOptions = computed(() => {
  const seen = new Set()
  return partLinks.value
    .filter((row) => (!form.value.work_id || row.work_id === form.value.work_id) && row.part_id)
    .filter((row) => {
      if (seen.has(row.part_id)) return false
      seen.add(row.part_id)
      return true
    })
    .map((row) => ({
      text: row.part_description && row.part_description !== row.part_id ? `${row.part_id} / ${row.part_description}` : row.part_id,
      value: row.part_id,
    }))
})

function defaultForm() {
  return {
    type: '',
    level: 'normal',
    affected_resource: '',
    handle_type: 'manual_followup',
    owner_dept: OWNER_DEPT,
    work_id: '',
    part_id: '',
    description: '',
    est_hours: 0,
  }
}
function displayText(value, fallback = '-') {
  const text = String(value ?? '').trim()
  return text || fallback
}
function partText(item = {}) {
  return item.part_id || item.part_no || ''
}
function canonicalType(value) {
  const text = String(value || '').trim().toLowerCase()
  return text === 'quality' ? 'quality_issue' : text
}
function canonicalLevel(value) {
  const text = String(value || '').trim().toLowerCase()
  return text === 'warning' ? 'high' : text
}
function typeLabel(value) {
  return typeOptions.find((item) => item.value === canonicalType(value))?.text || displayText(value)
}
function levelLabel(value) {
  const normalized = canonicalLevel(value)
  return { urgent: '紧急', important: '重要', normal: '一般', high: '高', medium: '中', low: '低', warning: '预警' }[normalized] || displayText(value)
}
function statusLabel(value) {
  return { open: '待处理', processing: '处理中', closed: '已关闭' }[value] || displayText(value)
}
function handleTypeLabel(value) {
  return handleOptions.find((item) => item.value === String(value || '').trim())?.text || '人工跟进'
}
function levelClass(value) {
  const level = canonicalLevel(value)
  if (['urgent', 'high'].includes(level)) return 'danger'
  if (['important', 'medium'].includes(level)) return 'warning'
  return 'normal'
}
function statusClass(value) {
  if (value === 'closed') return 'success'
  if (value === 'processing') return 'warning'
  if (value === 'open') return 'danger'
  return 'default'
}
function formatDate(value) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  return text.length > 16 ? text.slice(0, 16) : text
}
function resourceLabel(row = {}) {
  const base = String(row.resource_name || row.resource_id || '').trim()
  const description = String(row.description || '').trim()
  const suffix = [description && description !== base ? description : '', row.category, row.machine_status].filter(Boolean).join(' / ')
  return suffix ? `${base} (${suffix})` : base
}
function sortExceptionRows(rows = []) {
  return [...rows].sort((a, b) => {
    const statusDiff = (statusPriority[a.status] ?? 99) - (statusPriority[b.status] ?? 99)
    if (statusDiff !== 0) return statusDiff

    const levelDiff = (levelPriority[canonicalLevel(a.level)] ?? 99) - (levelPriority[canonicalLevel(b.level)] ?? 99)
    if (levelDiff !== 0) return levelDiff

    return new Date(b.lastmodified || b.created_at || 0) - new Date(a.lastmodified || a.created_at || 0)
  })
}
function normalizePartLinks(rows = []) {
  return rows.map((row) => ({
    work_id: displayText(row.work_id, ''),
    part_id: displayText(row.part_id, ''),
    part_description: displayText(row.part_description, ''),
    mold_code: displayText(row.mold_code, ''),
    project_code: displayText(row.project_code, ''),
  })).filter((row) => row.work_id && row.part_id)
}
function completePaging(rows, total) {
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(rows, total)
  } else {
    paging.value?.complete?.(rows)
  }
}
async function queryExceptions(pageNo = 1, pageSize = 20) {
  const response = await schedulingExceptionApi.list({
    page: pageNo,
    page_size: pageSize,
    active_only: 1,
    level: filterLevel.value,
    type: filterType.value,
  })
  const rows = sortExceptionRows(Array.isArray(response.data?.rows) ? response.data.rows : [])
  if (pageNo === 1) summaryRows.value = rows
  loaded.value = true
  completePaging(rows, Number(response.data?.total || rows.length))
}
function reloadList() {
  if (reportOnly.value) return
  loadSummary()
  nextTick(() => paging.value?.reload?.())
}
async function loadSummary() {
  const response = await schedulingExceptionApi.list({
    page: 1,
    page_size: 500,
    active_only: 1,
    level: filterLevel.value,
    type: filterType.value,
  })
  summaryRows.value = sortExceptionRows(Array.isArray(response.data?.rows) ? response.data.rows : [])
}
async function loadResources() {
  const response = await schedulingExceptionApi.resources()
  resourceRows.value = Array.isArray(response.data?.rows) ? response.data.rows : []
}
async function loadPartLinks() {
  const response = await schedulingExceptionApi.partLinks({
    page: 1,
    page_size: 100,
    work_id: form.value.work_id,
    part_id: form.value.part_id,
  })
  partLinks.value = normalizePartLinks(response.data?.rows || [])
}
async function loadDeviceContext() {
  if (!showDeviceContext.value) {
    deviceContext.value = null
    return
  }
  deviceContextLoading.value = true
  const response = await schedulingExceptionApi.deviceContext({ resource_id: form.value.affected_resource })
  deviceContext.value = response.data || null
  deviceContextLoading.value = false
}
function onTypeChange() {
  deviceContext.value = null
  if (requiresWorkOrder.value) {
    form.value.handle_type = 'work_order_reschedule'
    form.value.affected_resource = reportContext.value?.affected_resource || ''
    loadPartLinks()
  } else {
    form.value.work_id = reportContext.value?.work_id || ''
    form.value.part_id = reportContext.value?.part_id || ''
    if (form.value.handle_type === 'work_order_reschedule') form.value.handle_type = 'manual_followup'
  }
}
function onWorkOrderChange() {
  const valid = partLinks.value.some((row) => row.work_id === form.value.work_id && row.part_id === form.value.part_id)
  if (!valid) form.value.part_id = ''
}
async function openReportPopup() {
  if (!initialized.value || reportSubmitted.value) return
  form.value = { ...defaultForm(), ...(reportContext.value || {}) }
  deviceContext.value = null
  partLinks.value = []
  if (!resourceRows.value.length) await loadResources()
  reportPopup.value?.open?.('bottom')
}
function returnToReport() {
  uni.navigateBack({ fail: () => uni.redirectTo({ url: '/pages/work-report/quick' }) })
}
function closeReportPopup() {
  reportPopup.value?.close?.()
}
function openDetail(row) {
  detailRecord.value = row || {}
  detailPopup.value?.open?.('bottom')
}
function closeDetail() {
  detailPopup.value?.close?.()
}
function adjustmentStatusLabel(status) {
  return ({ pending: '待确认', stale: '需重新仿真', failed: '执行失败', resolved: '已执行', rolled_back: '已回退' })[String(status || '').toLowerCase()] || '待确认'
}
function normalizeAdjustmentStrategy(strategy = {}) {
  const feasible = strategy.feasible ?? strategy.is_feasible ?? strategy.isFeasible
  return {
    ...strategy,
    id: String(strategy.id ?? strategy.strategy_id ?? strategy.strategyId ?? ''),
    title: String(strategy.title || strategy.name || '调整方案'),
    reason: String(strategy.reason || strategy.description || ''),
    feasible: feasible === undefined || feasible === null || feasible === true || feasible === 1 || String(feasible).toLowerCase() === 'true',
  }
}
function normalizeAdjustmentCase(value = {}) {
  const source = value && typeof value === 'object' ? value : {}
  return {
    ...source,
    caseId: String(source.caseId ?? source.case_id ?? source.adjustmentCaseId ?? source.adjustment_case_id ?? ''),
    taskStatus: String(source.taskStatus ?? source.task_status ?? source.status ?? 'pending'),
    causeMessage: source.causeMessage ?? source.cause_message,
    resourceId: source.resourceId ?? source.resource_id,
    affectedOrderCount: source.affectedOrderCount ?? source.affected_order_count ?? 0,
    affectedOperationCount: source.affectedOperationCount ?? source.affected_operation_count ?? 0,
    delayedCount: source.delayedCount ?? source.delayed_count ?? 0,
    recommendedStrategyId: String(source.recommendedStrategyId ?? source.recommended_strategy_id ?? ''),
    staleReason: source.staleReason ?? source.stale_reason,
    strategies: (Array.isArray(source.strategies) ? source.strategies : []).map(normalizeAdjustmentStrategy),
  }
}
const scheduleAdjustmentStrategies = computed(() => scheduleAdjustmentCase.value?.strategies || [])
const scheduleAdjustmentCanRefresh = computed(() => ['pending', 'stale', 'failed'].includes(String(scheduleAdjustmentCase.value?.taskStatus || '').toLowerCase()))
const selectedScheduleAdjustmentStrategy = computed(() => scheduleAdjustmentStrategies.value.find((item) => item.id === selectedScheduleAdjustmentStrategyId.value) || null)
const canApplyScheduleAdjustment = computed(() => Boolean(
  scheduleAdjustmentCase.value?.caseId
  && selectedScheduleAdjustmentStrategy.value?.id
  && selectedScheduleAdjustmentStrategy.value?.feasible
  && !selectedScheduleAdjustmentStrategy.value?.requiresExternalAction
  && scheduleAdjustmentCanRefresh.value
))
async function loadScheduleAdjustmentCase(caseId, openPopup = true) {
  if (!caseId) return
  scheduleAdjustmentLoading.value = true
  scheduleAdjustmentError.value = ''
  if (openPopup) scheduleAdjustmentPopup.value?.open?.('bottom')
  try {
    const response = await schedulingExceptionApi.scheduleAdjustments({ include_resolved: true })
    const rows = Array.isArray(response.data?.rows) ? response.data.rows : (Array.isArray(response.data) ? response.data : [])
    const current = rows.find((item) => String(item.caseId ?? item.case_id ?? item.adjustmentCaseId ?? item.adjustment_case_id ?? '') === String(caseId))
    if (!current) throw new Error('调整案例不存在或已失效，请刷新后重试')
    scheduleAdjustmentCase.value = normalizeAdjustmentCase(current)
    selectedScheduleAdjustmentStrategyId.value = scheduleAdjustmentCase.value.recommendedStrategyId || scheduleAdjustmentStrategies.value.find((item) => item.feasible)?.id || ''
  } catch (error) {
    scheduleAdjustmentError.value = error?.message || '加载排程调整案例失败'
  } finally {
    scheduleAdjustmentLoading.value = false
  }
}
function closeScheduleAdjustmentPopup() {
  if (!scheduleAdjustmentSubmitting.value) scheduleAdjustmentPopup.value?.close?.()
}
async function refreshScheduleAdjustmentCase() {
  const caseId = scheduleAdjustmentCase.value?.caseId
  if (!caseId || scheduleAdjustmentSubmitting.value) return
  scheduleAdjustmentSubmitting.value = true
  try {
    const response = await schedulingExceptionApi.refreshScheduleAdjustment(caseId)
    if (response.code !== 200 || response.data?.success === false) throw new Error(response.msg || '重新仿真失败')
    scheduleAdjustmentCase.value = normalizeAdjustmentCase(response.data?.data || response.data)
    selectedScheduleAdjustmentStrategyId.value = scheduleAdjustmentCase.value.recommendedStrategyId || scheduleAdjustmentStrategies.value.find((item) => item.feasible)?.id || ''
    toast.showSuccessToast('已按当前正式排程重新生成仿真方案')
  } catch (error) {
    scheduleAdjustmentError.value = error?.message || '重新仿真失败'
  } finally {
    scheduleAdjustmentSubmitting.value = false
  }
}
function confirmScheduleAdjustment() {
  const record = scheduleAdjustmentCase.value
  const strategy = selectedScheduleAdjustmentStrategy.value
  if (!record || !strategy || !canApplyScheduleAdjustment.value) return
  uni.showModal({
    title: `确认执行“${strategy.title}”`,
    content: '确认时系统会校验原排程版本，成功后更新正式排程。',
    confirmText: '确认执行',
    success: async (result) => {
      if (!result.confirm) return
      scheduleAdjustmentSubmitting.value = true
      try {
        const response = await schedulingExceptionApi.applyScheduleAdjustment(record.caseId, strategy.id)
        if (response.code !== 200 || response.data?.success === false) throw new Error(response.msg || '确认排程调整失败')
        closeScheduleAdjustmentPopup()
        toast.showSuccessToast('调整方案已更新正式排程')
        reloadList()
      } catch (error) {
        scheduleAdjustmentError.value = error?.message || '确认排程调整失败'
      } finally {
        scheduleAdjustmentSubmitting.value = false
      }
    },
  })
}
function createSuccessMessage(payload = {}) {
  const rescheduled = Number(payload.rescheduled_count || 0)
  if (payload.machine_status_changed && rescheduled > 0) return `异常已上报，设备状态已同步，并自动重排 ${rescheduled} 条任务`
  if (payload.machine_status_changed) return '异常已上报，设备状态已同步'
  if (rescheduled > 0) return `异常已上报，已自动重排 ${rescheduled} 条任务`
  return '异常已上报'
}
async function submitException() {
  if (!form.value.type || !form.value.description || (requiresDevice.value && !form.value.affected_resource)) {
    toast.showToast(requiresDevice.value ? '请选择设备并填写异常类型和描述' : '请填写异常类型和描述')
    return
  }
  if (requiresWorkOrder.value && !form.value.operation_reference && (!form.value.work_id || !form.value.part_id)) {
    toast.showToast('零件报废或返修必须选择工单和零件')
    return
  }
  saving.value = true
  const response = await schedulingExceptionApi.create({
    ...form.value,
    owner_dept: OWNER_DEPT,
    worker_name: selectedWorkerName.value,
  })
  saving.value = false
  if (response.code !== 200 || response.data?.success === false) {
    toast.showToast(response.data?.error || response.msg || '上报失败')
    return
  }
  toast.showSuccessToast(createSuccessMessage(response.data))
  closeReportPopup()
  if (reportOnly.value) {
    reportSubmitted.value = true
    return
  }
  reloadList()
}
async function processException(row) {
  const handleRes = await schedulingExceptionApi.handle({
    exception_type: row.type,
    machine_id: row.affected_resource || '',
    part_id: row.part_id || '',
    severity: row.level,
    description: row.description,
  })
  const details = Array.isArray(handleRes.data?.action_details) ? handleRes.data.action_details : []
  const resolution = details.length ? details.map((item) => item.description).join('; ') : '处理中'
  const response = await schedulingExceptionApi.update({
    id: row.id,
    action: 'process',
    handler: '管理员',
    resolution,
  })
  if (response.code === 200) {
    toast.showSuccessToast('已开始处理')
    reloadList()
  } else {
    toast.showToast(response.msg || '处理失败')
  }
}
function closeException(row) {
  uni.showModal({
    title: '关闭异常',
    content: `确认关闭异常 #${row.id}？`,
    confirmText: '关闭',
    success: async (res) => {
      if (!res.confirm) return
      const response = await schedulingExceptionApi.update({ id: row.id, action: 'close' })
      if (response.code === 200) {
        toast.showSuccessToast('异常已关闭')
        reloadList()
      } else {
        toast.showToast(response.msg || '关闭失败')
      }
    },
  })
}
function backfillMachineStatus() {
  uni.showModal({
    title: '回填设备状态并重排',
    content: '将把待处理/处理中机台故障回填到设备主状态，并重排这些设备上的未来工单。',
    confirmText: '开始',
    success: async (res) => {
      if (!res.confirm) return
      backfilling.value = true
      const response = await schedulingExceptionApi.backfillMachineStatus({ reschedule: true })
      backfilling.value = false
      if (response.code === 200) {
        toast.showSuccessToast(response.data?.message || '回填完成')
        reloadList()
      } else {
        toast.showToast(response.msg || '回填失败')
      }
    },
  })
}

onMounted(async () => {
  initialized.value = await authGuard(reportOnly.value ? REPORT_PERMISSIONS : MANAGEMENT_PERMISSIONS)
  if (initialized.value) {
    if (reportOnly.value) {
      await openReportPopup()
    } else {
      loadResources()
      reloadList()
    }
    if (pendingAdjustmentCaseId.value) loadScheduleAdjustmentCase(String(pendingAdjustmentCaseId.value))
  }
})
onShow(() => {
  if (initialized.value && !exceptionRows.value.length) reloadList()
})
onLoad((options = {}) => {
  if (options.operation) {
    reportContext.value = { operation_reference: String(options.operation),
      work_id: String(options.order || ''), part_id: String(options.part || ''), affected_resource: String(options.device || '') }
    if (initialized.value) openReportPopup()
  }
  const caseId = options.adjustmentCase || options.adjustment_case || options.adjustmentCaseId || options.adjustment_case_id
  if (caseId) {
    pendingAdjustmentCaseId.value = String(caseId)
    if (initialized.value) loadScheduleAdjustmentCase(pendingAdjustmentCaseId.value)
  }
})
</script>

<style scoped>
.page,.page-paging { min-height:100vh; background:#f4f7fb; box-sizing:border-box; }
.top-panel { padding:20rpx 24rpx 8rpx; }
.summary-card,.toolbar-card,.exception-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); box-sizing:border-box; }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.exception-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:900; }
.page-title { display:block; margin-top:8rpx; color:#020617; font-size:38rpx; line-height:1.16; font-weight:900; }
.page-subtitle { display:block; margin-top:10rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.state-badge { min-width:100rpx; height:54rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; flex-shrink:0; }
.state-badge.success { background:#ecfdf5; color:#16a34a; }
.state-badge.danger { background:#fff1f2; color:#e11d48; }
.stats-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(4,1fr); gap:10rpx; }
.stats-grid view { min-width:0; padding:14rpx 10rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.stats-grid text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.stats-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:27rpx; font-weight:900; }
.toolbar-card { margin-top:16rpx; padding:14rpx; }
.filter-row,.action-row,.select-row { display:flex; gap:10rpx; align-items:center; }
.filter-row uni-data-select,.select-row uni-data-select { flex:1; min-width:0; }
.action-row { margin-top:12rpx; display:grid; grid-template-columns:1fr 1fr; }
button::after { border:0; }
.primary-btn,.secondary-btn,.mini-btn,.popup-close,.icon-btn,.handle-tab,.submit-btn { margin:0; padding:0; border:0; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.primary-btn,.secondary-btn,.submit-btn { height:68rpx; border-radius:16rpx; font-size:25rpx; font-weight:900; }
.primary-btn,.submit-btn { background:#2563eb; color:#fff; }
.secondary-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.exception-card { margin:16rpx 24rpx 0; padding:20rpx; }
.exception-head,.card-footer,.popup-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.exception-title { display:block; color:#0f172a; font-size:29rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.exception-subtitle,.popup-subtitle { display:block; margin-top:7rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.badge-stack { display:flex; flex-direction:column; gap:8rpx; align-items:flex-end; flex-shrink:0; }
.level-badge,.status-badge { height:34rpx; padding:0 10rpx; border-radius:999rpx; font-size:19rpx; line-height:34rpx; font-weight:900; }
.level-badge.danger,.status-badge.danger { background:#fff1f2; color:#e11d48; }
.level-badge.warning,.status-badge.warning { background:#fffbeb; color:#b45309; }
.level-badge.normal { background:#eff6ff; color:#2563eb; }
.status-badge.success { background:#ecfdf5; color:#16a34a; }
.exception-desc { display:block; margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; color:#334155; font-size:23rpx; line-height:1.45; }
.meta-grid,.detail-grid,.context-grid { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:14rpx; }
.meta-grid view,.detail-grid view,.context-grid view { min-width:0; padding:12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; box-sizing:border-box; }
.meta-grid text:first-child,.detail-grid text:first-child,.context-grid text:first-child { display:block; color:#64748b; font-size:19rpx; font-weight:800; }
.meta-grid text:last-child,.detail-grid text:last-child,.context-grid text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-footer { margin-top:14rpx; align-items:center; color:#94a3b8; font-size:21rpx; }
.card-actions { display:flex; gap:10rpx; }
.mini-btn { min-width:88rpx; height:48rpx; padding:0 14rpx; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; }
.mini-btn.success { background:#ecfdf5; color:#16a34a; }
.state-card { margin:16rpx 24rpx 0; min-height:260rpx; padding:24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { display:block; margin-top:16rpx; color:#0f172a; font-size:29rpx; font-weight:900; }
.empty-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.page-bottom-space { height:90rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; overflow:auto; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.25; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; flex-shrink:0; }
.form-section { margin-top:18rpx; }
.field-label { display:block; margin:18rpx 0 10rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.field-label.required::after { content:' *'; color:#e11d48; }
.context-card { margin-top:12rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; }
.context-title { display:block; color:#0f172a; font-size:23rpx; font-weight:900; }
.context-empty,.worker-text,.inline-empty { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.icon-btn { width:68rpx; height:68rpx; border-radius:16rpx; background:#eff6ff; flex-shrink:0; }
.handle-tabs { display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; }
.handle-tab { min-height:58rpx; padding:0 8rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#475569; font-size:22rpx; font-weight:900; line-height:1.2; }
.handle-tab.active { background:#2563eb; border-color:#2563eb; color:#fff; }
.handle-tab[disabled] { opacity:.45; }
.desc-input { width:100%; min-height:150rpx; padding:18rpx; border-radius:16rpx; border:2rpx solid #dbe5f1; background:#f8fafc; color:#0f172a; font-size:24rpx; line-height:1.5; box-sizing:border-box; }
.submit-btn { margin-top:24rpx; width:100%; }
.detail-panel { min-height:55vh; }
.schedule-adjustment-panel { max-height:88vh; }
.schedule-adjustment-state { padding:36rpx 12rpx; color:#64748b; text-align:center; font-size:23rpx; }
.schedule-adjustment-state.error { color:#b91c1c; }
.schedule-adjustment-summary { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:18rpx; }
.schedule-adjustment-summary view { min-width:0; padding:14rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#f8fafc; }
.schedule-adjustment-summary text { display:block; min-width:0; word-break:break-word; }
.schedule-adjustment-summary text:first-child { color:#64748b; font-size:19rpx; font-weight:800; }
.schedule-adjustment-summary text:last-child { margin-top:7rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.schedule-adjustment-warning { margin-top:14rpx; padding:14rpx; border:2rpx solid #fed7aa; border-radius:14rpx; background:#fff7ed; color:#9a3412; font-size:22rpx; line-height:1.45; }
.schedule-adjustment-section-title { display:block; margin-top:18rpx; color:#0f172a; font-size:25rpx; font-weight:900; }
.schedule-strategy-list { display:grid; gap:10rpx; margin-top:10rpx; }
.schedule-strategy { width:100%; min-height:0; margin:0; padding:14rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; color:#0f172a; text-align:left; box-sizing:border-box; }
.schedule-strategy.selected { border-color:#2563eb; background:#eff6ff; }
.schedule-strategy.disabled { opacity:.55; }
.schedule-strategy-title-row { display:flex; align-items:center; gap:8rpx; }
.schedule-strategy-title-row > text:first-child { min-width:0; flex:1; font-size:23rpx; font-weight:900; }
.schedule-strategy-recommended,.schedule-strategy-unavailable { flex:0 0 auto; padding:3rpx 8rpx; border-radius:999rpx; font-size:18rpx; font-weight:900; }
.schedule-strategy-recommended { color:#166534; background:#dcfce7; }
.schedule-strategy-unavailable { color:#64748b; background:#e2e8f0; }
.schedule-strategy-reason { display:block; margin-top:7rpx; color:#64748b; font-size:21rpx; line-height:1.45; word-break:break-word; }
.schedule-adjustment-foot { display:flex; gap:10rpx; margin-top:20rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.schedule-adjustment-foot button { flex:1; height:66rpx; min-height:66rpx; margin:0; border-radius:14rpx; font-size:22rpx; font-weight:900; }
.schedule-adjustment-cancel { background:#fff; color:#334155; border:2rpx solid #dbe5f1; }
.schedule-adjustment-refresh { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.schedule-adjustment-submit { background:#2563eb; color:#fff; border:0; }
.schedule-adjustment-submit[disabled],.schedule-adjustment-refresh[disabled] { opacity:.5; }
.desc-box { margin-top:16rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.desc-box text:first-child { display:block; color:#64748b; font-size:20rpx; font-weight:900; }
.desc-box text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; line-height:1.5; }
.timeline { margin-top:18rpx; }
.timeline-title { display:block; color:#0f172a; font-size:27rpx; font-weight:900; }
.timeline-row { display:flex; gap:12rpx; align-items:flex-start; margin-top:14rpx; color:#334155; font-size:23rpx; }
.timeline-row text:first-child { width:18rpx; height:18rpx; margin-top:7rpx; border-radius:50%; background:#2563eb; flex-shrink:0; }
.timeline-row.warning text:first-child { background:#f59e0b; }
.timeline-row.success text:first-child { background:#16a34a; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
