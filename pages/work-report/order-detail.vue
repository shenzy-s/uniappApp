<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="detailRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="1"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      :loading-more-enabled="false"
      @query="queryDetail"
    >
      <view v-for="item in detailRows" :key="item.id" class="detail-wrap">
        <uni-transition
          :show="topNotice.visible"
          mode-class="slide-top"
          :duration="220"
          custom-class="top-notice-transition"
        >
          <view :class="topNotice.expanded ? 'top-notice expanded' : 'top-notice'" @click="toggleTopNotice">
            <view class="top-notice-icon">
              <uni-icons type="flag" size="18" color="#dc2626" />
            </view>
            <view class="top-notice-main">
              <text class="top-notice-title">{{ topNotice.title }}</text>
              <text class="top-notice-content">{{ topNotice.content }}</text>
            </view>
            <button class="top-notice-close" @click.stop="closeTopNotice">
              <uni-icons type="closeempty" size="18" color="#dc2626" />
            </button>
          </view>
        </uni-transition>

        <view v-if="hasOrder" class="card hero-card">
          <view class="hero-head">
            <view class="hero-main">
              <text class="hero-kicker">工序详情</text>
              <text class="hero-title">{{ order.gongdanId || order.reference || '-' }}</text>
              <text class="hero-subtitle">{{ order.partCode || '-' }} / {{ order.processName || '-' }}</text>
            </view>
            <view :class="displayStatusClass(order)">
              <view class="status-dot"></view>
              <text>{{ displayStatusText(order) }}</text>
            </view>
          </view>

          <view class="progress-block">
            <view class="progress-head">
              <text class="progress-label">当前进度</text>
              <text class="progress-value">{{ formatPercent(order.progress) }}</text>
            </view>
            <view class="progress-track">
              <view class="progress-fill" :style="{ width: progressWidth(order.progress) }"></view>
            </view>
          </view>

          <view class="hero-meta-grid">
            <view class="hero-meta-item">
              <text class="meta-label">项目</text>
              <text class="meta-value">{{ order.projectCode || '-' }}</text>
            </view>
            <view class="hero-meta-item">
              <text class="meta-label">模具</text>
              <text class="meta-value">{{ order.moldCode || '-' }}</text>
            </view>
            <view :class="isOverdue(order) ? 'hero-meta-item overdue' : 'hero-meta-item'">
              <text class="meta-label">计划结束</text>
              <text class="meta-value">{{ formatDateTime(order.endTime) }}</text>
            </view>
          </view>
        </view>

        <view v-if="hasOrder" class="card section-card">
          <view class="section-head">
            <text class="section-title">工序详情</text>
          </view>

          <view class="info-group">
            <text class="group-title">基础信息</text>
            <view class="info-grid">
              <view class="info-item wide"><text class="info-label">节点</text><text class="info-value">{{ order.reference || '-' }}</text></view>
              <view class="info-item"><text class="info-label">工单编号</text><text class="info-value">{{ order.gongdanId || '-' }}</text></view>
              <view class="info-item"><text class="info-label">项目编号</text><text class="info-value">{{ order.projectCode || '-' }}</text></view>
              <view class="info-item"><text class="info-label">模具编号</text><text class="info-value">{{ order.moldCode || '-' }}</text></view>
              <view class="info-item"><text class="info-label">零件编号</text><text class="info-value">{{ order.partCode || '-' }}</text></view>
              <view class="info-item"><text class="info-label">工序</text><text class="info-value">{{ order.processName || '-' }}</text></view>
              <view class="info-item"><text class="info-label">面别</text><text class="info-value">{{ order.faceDetail || '-' }}</text></view>
              <view class="info-item"><text class="info-label">计划设备</text><text class="info-value">{{ order.scheduledResource || '-' }}</text></view>
              <view class="info-item"><text class="info-label">设备</text><text class="info-value">{{ formatEquipment(order) }}</text></view>
              <view class="info-item"><text class="info-label">对应人员</text><text class="info-value">{{ order.operator || '-' }}</text></view>
              <view class="info-item"><text class="info-label">单位</text><text class="info-value">{{ order.unit || '-' }}</text></view>
              <view class="info-item"><text class="info-label">共料属性</text><text class="info-value">{{ order.sharedMaterialLabel || '-' }}</text></view>
              <view class="info-item"><text class="info-label">是否委外</text><text class="info-value">{{ order.isOutsourced ? '是' : '否' }}</text></view>
              <view class="info-item"><text class="info-label">状态</text><text class="info-value">{{ statusText(statusState(order)) }}</text></view>
              <view class="info-item"><text class="info-label">计划数量</text><text class="info-value">{{ formatQuantity(order.quantity) }}</text></view>
              <view class="info-item"><text class="info-label">已完成</text><text class="info-value">{{ formatQuantity(order.quantityCompleted) }}</text></view>
            </view>
          </view>

          <view class="info-group">
            <text class="group-title">时间信息</text>
            <view class="timeline-list">
              <view class="timeline-item">
                <text class="timeline-label">计划开始</text>
                <text class="timeline-value">{{ formatDateTime(order.startTime) }}</text>
              </view>
              <view :class="isOverdue(order) ? 'timeline-item overdue' : 'timeline-item'">
                <text class="timeline-label">计划结束</text>
                <text class="timeline-value">{{ formatDateTime(order.endTime) }}</text>
              </view>
              <view class="timeline-item">
                <text class="timeline-label">实际开始</text>
                <text class="timeline-value">{{ formatDateTime(order.actualStart) }}</text>
              </view>
              <view class="timeline-item">
                <text class="timeline-label">实际结束</text>
                <text class="timeline-value">{{ formatDateTime(order.actualEnd) }}</text>
              </view>
            </view>
          </view>
        </view>

        <view v-if="hasOrder" class="card section-card">
          <view class="section-head compact">
            <text class="section-title">操作</text>
            <text class="section-tip">{{ actionStateText }}</text>
          </view>
          <text v-if="!canOperate" class="permission-text">当前账号仅有查看权限，操作按钮不可用。</text>
          <view class="action-grid">
            <button
              v-for="action in ACTIONS"
              :key="action.type"
              :disabled="!canOperate || !canRowAction(order, action.type) || isActionLoading(order)"
              :class="`action-btn action-btn-${action.kind}`"
              @click="handleActionClick(order, action.type)"
            >
              <uni-icons
                :type="action.icon"
                size="17"
                :color="!canOperate || !canRowAction(order, action.type) || isActionLoading(order) ? '#94a3b8' : actionColor(action.kind)"
              />
              <text>{{ isActionLoading(order, action.type) ? '处理中...' : action.label }}</text>
            </button>
          </view>
        </view>

        <view v-if="!hasOrder" class="card section-card">
          <view class="empty-box">
            <text class="empty-text">当前没有可查看的工序。</text>
            <button class="primary-btn back-btn" @click="goBack">返回列表</button>
          </view>
        </view>
      </view>
      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="qualityPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">工序质检</text>
            <text class="popup-subtitle">{{ qualityForm.processName || '-' }} / {{ qualityForm.faceDetail || '-' }}</text>
          </view>
          <button class="popup-close" @click="closeQualityDialog">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="field-label">质检结果</text>
          <uni-data-checkbox
            v-model="qualityForm.qualityResult"
            mode="button"
            :localdata="qualityResultOptions"
            selected-color="#2f7df6"
            @change="onQualityResultChange"
          />
        </view>

        <view v-if="qualityForm.qualityResult === 'fail'" class="field-block">
          <text class="field-label">处置方式</text>
          <uni-data-checkbox
            v-model="qualityForm.qualityDisposition"
            mode="button"
            :localdata="qualityDispositionOptions"
            selected-color="#2f7df6"
          />
        </view>

        <view v-if="qualityForm.qualityResult === 'fail'" class="field-block">
          <text class="field-label required">不合格原因</text>
          <uni-easyinput
            v-model="qualityForm.qualityReason"
            type="textarea"
            :input-border="true"
            placeholder="请输入不合格原因"
            :styles="easyInputStyles"
          />
        </view>

        <view class="field-block">
          <text class="field-label">备注</text>
          <uni-easyinput
            v-model="qualityForm.remark"
            type="textarea"
            :input-border="true"
            placeholder="选填"
            :styles="easyInputStyles"
          />
        </view>

        <view class="popup-actions">
          <button class="ghost-btn popup-action" :disabled="isActionLoading(qualityForm, 'quality')" @click="closeQualityDialog">取消</button>
          <button class="primary-btn popup-action" :disabled="isActionLoading(qualityForm, 'quality')" @click="submitQualityDialog">
            {{ isActionLoading(qualityForm, 'quality') ? '提交中...' : '确定' }}
          </button>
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
import { authGuard, hasAnyPermission } from './router/guard'
import { useToast } from './hooks/useToast'
import { formatDate } from './utils/index'
import { getSelectedOrder, saveSelectedOrder } from './shared'

const ACTIONS = [
  { type: 'start', label: '开始', kind: 'primary', icon: 'paperplane' },
  { type: 'sendback', label: '派回', kind: 'primary', icon: 'undo' },
  { type: 'complete', label: '完成', kind: 'success', icon: 'checkmarkempty' },
  { type: 'cancel', label: '取消', kind: 'muted', icon: 'closeempty' },
  { type: 'pause', label: '暂停', kind: 'warning', icon: 'flag' }
]

const ACTION_LABEL_MAP = {
  start: '开始',
  sendback: '派回',
  complete: '完成',
  quality: '质检',
  cancel: '取消',
  pause: '暂停'
}

const toast = useToast()
const canOperate = ref(false)
const loadingDetail = ref(false)
const actionLoading = ref({})
const loaded = ref(false)
const paging = ref(null)
const detailRows = ref([{ id: 'detail' }])
const qualityPopup = ref(null)
const topNotice = reactive({
  visible: false,
  expanded: false,
  title: '提示',
  content: '',
  timer: null
})

const order = reactive(createEmptyOrder())
const hasOrder = computed(() => normalizeText(order.reference).length > 0)
const actionStateText = computed(() => {
  if (!canOperate.value) return '仅查看'
  const enabledActions = ACTIONS.filter((action) => canRowAction(order, action.type))
  if (!enabledActions.length) return '暂无可操作'
  return `可${enabledActions.map((item) => item.label).join(' / ')}`
})
const qualityForm = reactive({
  reference: '',
  processName: '',
  faceDetail: '',
  qualityResult: 'pass',
  qualityDisposition: '',
  qualityReason: '',
  remark: ''
})
const qualityResultOptions = [
  { text: '合格', value: 'pass' },
  { text: '不合格', value: 'fail' }
]
const qualityDispositionOptions = [
  { text: '零件报废', value: 'scrap' },
  { text: '零件返修', value: 'rework' }
]
const easyInputStyles = {
  color: '#111827',
  backgroundColor: '#f8fafc',
  borderColor: '#dce4ef'
}

function createEmptyOrder() {
  return {
    reference: '',
    gongdanId: '',
    projectCode: '',
    moldCode: '',
    partCode: '',
    processName: '',
    faceDetail: '',
    unit: '件',
    scheduledResource: '',
    resourceName: '',
    operator: '',
    operationplanStatus: '',
    operationStatus: '',
    progress: 0,
    quantity: 0,
    quantityCompleted: 0,
    startTime: null,
    endTime: null,
    actualStart: null,
    actualEnd: null,
    startBlocked: false,
    startBlockReason: '',
    previousOperationCompleted: true,
    previousOperationName: '',
    sharedMaterialLabel: '独料板',
    isOutsourced: false,
    outsourceId: ''
  }
}

function normalizeText(value) {
  return String(value ?? '').trim()
}

function normalizeNumber(value, fallback = 0) {
  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? numericValue : fallback
}

function normalizeStatus(value) {
  return normalizeText(value).toLowerCase().replace(/^[|｜\s]+|[|｜\s]+$/g, '').trim()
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
      complete: 'completed',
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
  const outsourceId = normalizeText(row.outsourceId ?? row.outsource_id)
  const rawOperationStatus = normalizeStatus(row.operationStatus ?? row.operation_status ?? row.business_status ?? row.status)
  const rawOutsourceStatus = normalizeStatus(row.outsourceStatus ?? row.outsource_status)
  const isSharedMaterialOrder = Boolean(
    row.isSharedMaterialOrder ?? row.is_shared_material_order ??
    ['shared_board', 'shared_child'].includes(normalizeStatus(row.sharedMaterialType ?? row.shared_material_type))
  )
  const isOutsourced =
    Boolean(row.isOutsourced ?? row.is_outsourced) || Boolean(outsourceId) ||
    ['outsource', 'outsourced'].includes(latestReportType) ||
    ['outsource', 'outsourced', 'outsource_in_progress', 'outsource_completed'].includes(rawOperationStatus) ||
    ['outsource', 'outsourced', 'outsource_in_progress', 'outsource_completed'].includes(rawOutsourceStatus)
  return {
    reference: normalizeText(row.reference ?? row.action_reference),
    gongdanId: normalizeText(row.workOrderNo ?? row.work_order_no ?? row.gongdanId ?? row.gongdan_id),
    projectCode: normalizeText(row.projectCode ?? row.project_code),
    moldCode: normalizeText(row.moldCode ?? row.mold_code),
    partCode: normalizeText(row.partCode ?? row.part_code),
    processName: normalizeProcessName(row.processName ?? row.process_name ?? row.process_label),
    faceDetail: resolveFaceDetail(row),
    unit: normalizeText(row.unit) || '件',
    scheduledResource: normalizeText(row.scheduledResource ?? row.scheduled_resource ?? row.resourceId ?? row.resource_id ?? row.resource),
    resourceName: normalizeText(row.resourceName ?? row.resource_name),
    operator: normalizeText(row.operator ?? row.operatorName ?? row.operator_name),
    operationplanStatus: normalizeStatus(row.operationplanStatus ?? row.operationplan_status ?? row.db_status),
    operationStatus: rawOperationStatus || statusFromLatestReportType(latestReportType),
    latestReportType,
    progress: clampProgress(row.progress, 0, 100),
    quantity: normalizeNumber(row.quantity, 0),
    quantityCompleted: normalizeNumber(row.quantityCompleted ?? row.quantity_completed, 0),
    startTime: row.startTime ?? row.start_time ?? row.startdate ?? null,
    endTime: row.endTime ?? row.end_time ?? row.enddate ?? null,
    actualStart: row.actualStart ?? row.actual_start ?? null,
    actualEnd: row.actualEnd ?? row.actual_end ?? null,
    startBlocked: Boolean(row.startBlocked ?? row.start_blocked),
    startBlockReason: normalizeText(row.startBlockReason ?? row.start_block_reason),
    previousOperationCompleted: Boolean(row.previousOperationCompleted ?? row.previous_operation_completed ?? true),
    previousOperationName: normalizeText(row.previousOperationName ?? row.previous_operation_name),
    isSharedMaterialOrder,
    sharedMaterialLabel: normalizeText(row.sharedMaterialLabel ?? row.shared_material_label) || (isSharedMaterialOrder ? '共料板' : '独料板'),
    isOutsourced,
    outsourceId
  }
}

function hydrateOrder(payload = null) {
  Object.assign(order, createEmptyOrder(), normalizeOrderRow(payload || getSelectedOrder() || {}))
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

function formatQuantity(value) {
  return Number.isFinite(Number(value)) ? Number(value) : '-'
}

function formatEquipment(row = {}) {
  return normalizeText(row.scheduledResource || row.resourceName) || '-'
}

function formatPercent(value) {
  return Number.isFinite(Number(value)) ? `${Math.round(Number(value))}%` : '-'
}

function progressWidth(value) {
  return `${clampProgress(value, 0, 100)}%`
}

function statusState(row) {
  const formalStatus = normalizeStatus(row.operationplanStatus)
  const businessStatus = normalizeStatus(row.operationStatus)
  if (normalizeStatus(row.latestReportType) === 'quality' || normalizeStatus(row.latestReportType) === 'complete') {
    return formalStatus === 'closed' ? 'closed' : 'completed'
  }
  if (['outsource_in_progress', 'outsource_completed'].includes(businessStatus)) return businessStatus
  if (formalStatus === 'pending_quality' || businessStatus === 'pending_quality') return 'completed'
  if (['completed', 'closed'].includes(formalStatus)) return formalStatus
  if (['completed', 'closed'].includes(businessStatus)) return businessStatus
  if (formalStatus === 'paused') return 'paused'
  if (row.isOutsourced) return 'outsourced'
  if (['approved', 'scheduled', 'confirmed', 'running'].includes(formalStatus) && ['', 'pending', 'proposed', 'open'].includes(businessStatus)) {
    return ['confirmed', 'running'].includes(formalStatus) ? 'running' : 'scheduled'
  }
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

function statusText(status) {
  return (
    {
      outsourced: '委外',
      outsource_in_progress: '委外中',
      outsource_completed: '委外完成',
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

function isCompletedStatus(status) {
  return ['completed', 'closed', 'outsource_completed'].includes(status)
}

function isOverdue(row) {
  const endDate = toDate(row.endTime)
  if (!endDate) return false
  return !isCompletedStatus(statusState(row)) && endDate.getTime() < Date.now()
}

function statusTagType(status) {
  if (['running', 'completed', 'closed'].includes(status)) return 'success'
  if (['approved', 'paused', 'pending_quality', 'sendback', 'outsourced'].includes(status)) return 'warning'
  if (status === 'canceled') return 'error'
  return 'default'
}

function displayStatusText(row) {
  const text = statusText(statusState(row))
  return isOverdue(row) ? `逾期 · ${text}` : text
}

function displayStatusType(row) {
  return isOverdue(row) ? 'error' : statusTagType(statusState(row))
}

function displayStatusClass(row) {
  if (isOverdue(row)) return 'status-pill danger'
  const status = statusState(row)
  if (['running'].includes(status)) return 'status-pill primary'
  if (['completed', 'closed'].includes(status)) return 'status-pill success'
  if (['pending_quality', 'sendback', 'outsourced'].includes(status)) return 'status-pill warning'
  if (['approved', 'scheduled'].includes(status)) return 'status-pill info'
  if (['paused'].includes(status)) return 'status-pill orange'
  if (['canceled'].includes(status)) return 'status-pill muted'
  return 'status-pill info'
}

function actionColor(kind) {
  return {
    primary: '#2f7df6',
    success: '#16a34a',
    warning: '#d97706',
    danger: '#dc2626',
    muted: '#64748b'
  }[kind] || '#64748b'
}

function canRowAction(row, actionType) {
  const dbStatus = normalizeStatus(row.operationplanStatus)
  const businessStatus = normalizeStatus(row.operationStatus || row.status)
  const outsourceReadyToComplete =
    row.isOutsourced && actionType === 'complete' && businessStatus === 'outsource_completed' && !['completed', 'closed'].includes(dbStatus)
  if (row.isOutsourced && !outsourceReadyToComplete) return false
  if (actionType === 'start') {
    if (row.startBlocked || row.previousOperationCompleted === false) return false
    return dbStatus === 'approved' || ['paused', 'sendback'].includes(businessStatus)
  }
  if (actionType === 'sendback') {
    return Boolean(row.actualStart) || dbStatus === 'confirmed' || ['running', 'paused'].includes(businessStatus)
  }
  if (actionType === 'complete') {
    return outsourceReadyToComplete || dbStatus === 'confirmed' || ['running', 'paused'].includes(businessStatus)
  }
  if (actionType === 'quality') {
    if (row.latestReportType === 'quality' || businessStatus === 'completed') return false
    return (
      ['completed', 'closed'].includes(dbStatus) ||
      ['pending_quality', 'closed'].includes(businessStatus) ||
      Boolean(row.actualEnd) ||
      (Number(row.quantity || 0) > 0 && Number(row.quantityCompleted || 0) >= Number(row.quantity || 0))
    )
  }
  if (actionType === 'cancel') {
    return dbStatus === 'approved' && !row.actualStart && !row.actualEnd && Number(row.quantityCompleted || 0) <= 0
  }
  if (actionType === 'pause') {
    return businessStatus === 'running'
  }
  return false
}

function isActionLoading(row, actionType = null) {
  const currentAction = actionLoading.value[row.reference]
  return actionType ? currentAction === actionType : Boolean(currentAction)
}

function setActionLoading(reference, actionType) {
  actionLoading.value = {
    ...actionLoading.value,
    [reference]: actionType
  }
}

function clearActionLoading(reference) {
  const nextLoading = { ...actionLoading.value }
  delete nextLoading[reference]
  actionLoading.value = nextLoading
}

function buildActionPayload(row, actionType) {
  const dashboardAction = {
    start: 'start',
    sendback: 'sendback',
    complete: 'finish',
    quality: 'quality',
    cancel: 'cancel',
    pause: 'pause'
  }[actionType]
  return {
    reference: row.reference,
    action: dashboardAction,
    qualityResult: actionType === 'quality' ? qualityForm.qualityResult : undefined,
    qualityDisposition: actionType === 'quality' ? qualityForm.qualityDisposition || undefined : undefined,
    qualityReason: actionType === 'quality' ? qualityForm.qualityReason || undefined : undefined,
    remark: actionType === 'quality' ? qualityForm.remark || undefined : undefined
  }
}

function handleActionClick(row, actionType) {
  if (actionType === 'quality') {
    openQualityDialog(row)
    return
  }
  runRowAction(row, actionType)
}

function openQualityDialog(row) {
  if (!canOperate.value) {
    toast.showToast('暂无操作权限')
    return
  }
  if (!row?.reference || !canRowAction(row, 'quality') || isActionLoading(row)) return
  qualityForm.reference = row.reference
  qualityForm.processName = row.processName || ''
  qualityForm.faceDetail = row.faceDetail || ''
  qualityForm.qualityResult = 'pass'
  qualityForm.qualityDisposition = ''
  qualityForm.qualityReason = ''
  qualityForm.remark = ''
  if (qualityPopup.value) qualityPopup.value.open('bottom')
}

function closeQualityDialog() {
  if (qualityPopup.value) qualityPopup.value.close()
}

function onQualityResultChange(event) {
  const value = event?.detail?.value || qualityForm.qualityResult
  qualityForm.qualityResult = value
  if (value === 'pass') {
    qualityForm.qualityDisposition = ''
    qualityForm.qualityReason = ''
    return
  }
  if (!qualityForm.qualityDisposition) {
    qualityForm.qualityDisposition = 'scrap'
  }
}

function submitQualityDialog() {
  if (qualityForm.qualityResult === 'fail') {
    if (!qualityForm.qualityDisposition) {
      toast.showToast('请选择不合格处置方式')
      return
    }
    if (!normalizeText(qualityForm.qualityReason)) {
      toast.showToast('请输入不合格原因')
      return
    }
  }
  runRowAction(order, 'quality')
}

function showTopNotice(message, title = '提示') {
  const text = normalizeText(message)
  if (!text) {
    toast.showToast(title)
    return
  }
  if (text.length <= 18 && !/[，。；、:：\n]/.test(text)) {
    toast.showToast(text)
    return
  }
  if (topNotice.timer) {
    clearTimeout(topNotice.timer)
  }
  topNotice.title = title
  topNotice.content = text
  topNotice.expanded = false
  topNotice.visible = true
  topNotice.timer = setTimeout(() => {
    closeTopNotice()
    topNotice.timer = null
  }, text.length > 42 ? 6000 : 4200)
}

function toggleTopNotice() {
  topNotice.expanded = !topNotice.expanded
}

function closeTopNotice() {
  if (topNotice.timer) {
    clearTimeout(topNotice.timer)
    topNotice.timer = null
  }
  topNotice.visible = false
}

async function runRowAction(row, actionType) {
  if (!canOperate.value) {
    toast.showToast('暂无操作权限')
    return
  }
  if (!row?.reference || !canRowAction(row, actionType) || isActionLoading(row)) return

  setActionLoading(row.reference, actionType)
  try {
    const payload = buildActionPayload(row, actionType)
    const res = await workReportApi.runDashboardOrderAction(payload)

    if (res.code === API_CODE_SUCCESS) {
      toast.showSuccessToast(`${ACTION_LABEL_MAP[actionType] || '操作'}成功`)
      if (actionType === 'quality') closeQualityDialog()
      await refreshDetail()
      return
    }
    showTopNotice(res.message || `${ACTION_LABEL_MAP[actionType] || '操作'}失败`, `${ACTION_LABEL_MAP[actionType] || '操作'}失败`)
  } catch (error) {
    showTopNotice(error?.message || `${ACTION_LABEL_MAP[actionType] || '操作'}失败`, `${ACTION_LABEL_MAP[actionType] || '操作'}失败`)
  } finally {
    clearActionLoading(row.reference)
  }
}

function completePaging(success = true) {
  const rows = detailRows.value.length > 0 ? detailRows.value : [{ id: 'detail' }]
  detailRows.value = rows
  if (!paging.value) return
  if (!success && typeof paging.value.completeByError === 'function') {
    paging.value.completeByError()
    return
  }
  if (typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(rows, true)
    return
  }
  paging.value.complete?.(rows)
}

async function queryDetail() {
  await loadLatestDetail({ fromPaging: true })
}

async function loadLatestDetail(options = {}) {
  const fromPaging = Boolean(options.fromPaging)
  if (!hasOrder.value || loadingDetail.value) {
    if (fromPaging) completePaging(true)
    return
  }
  loadingDetail.value = true
  let success = false
  try {
    const res = await workReportApi.listDashboardOrders({
      filter: 'all',
      page: 1,
      page_size: 1000,
      search: order.reference
    })
    if (res.code !== API_CODE_SUCCESS || !Array.isArray(res.data?.rows)) {
      showTopNotice(res.message || '刷新失败', '刷新失败')
      return
    }
    const matched = res.data.rows.find((item) => normalizeText(item.reference) === normalizeText(order.reference))
    if (!matched) {
      success = true
      return
    }
    const normalized = normalizeOrderRow(matched)
    Object.assign(order, normalized)
    saveSelectedOrder(normalized)
    success = true
  } catch (error) {
    showTopNotice(error?.message || '刷新失败', '刷新失败')
  } finally {
    loadingDetail.value = false
    if (fromPaging) completePaging(success)
  }
}

async function refreshDetail() {
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload()
    return
  }
  await loadLatestDetail()
}

function goBack() {
  uni.navigateBack({
    fail: () => {
      uni.redirectTo({ url: '/pages/work-report/index' })
    }
  })
}

onLoad(async () => {
  const ok = await authGuard(['production:procedureWorkReport:list', 'production:workReport:list', 'work:report:list'])
  if (!ok) return
  canOperate.value = hasAnyPermission([
    'production:procedureWorkReport:add',
    'production:workReport:add',
    'work:report:add'
  ])
  hydrateOrder()
  loaded.value = true
  await nextTick()
  await refreshDetail()
})

onShow(() => {
  if (!loaded.value) return
  hydrateOrder()
  refreshDetail()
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
.detail-wrap {
  width: 100%;
  padding: 20rpx 0 20rpx;
  box-sizing: border-box;
}
.page-bottom-space {
  height: 20rpx;
}
.top-notice-transition {
  position: fixed;
  top: calc(var(--window-top) + 8rpx);
  left: 16rpx;
  right: 16rpx;
  z-index: 1200;
}
.top-notice {
  box-sizing: border-box;
  padding: 18rpx 16rpx;
  border: 2rpx solid #fecaca;
  border-radius: 18rpx;
  background: #fef2f2;
  box-shadow: 0 16rpx 38rpx rgba(127, 29, 29, 0.16);
  display: flex;
  align-items: flex-start;
  gap: 12rpx;
}
.top-notice-icon {
  flex-shrink: 0;
  width: 40rpx;
  height: 40rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fee2e2;
}
.top-notice-main {
  flex: 1;
  min-width: 0;
}
.top-notice-title {
  display: block;
  font-size: 25rpx;
  font-weight: 800;
  color: #b91c1c;
}
.top-notice-content {
  display: -webkit-box;
  margin-top: 4rpx;
  overflow: hidden;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  font-size: 24rpx;
  line-height: 1.45;
  color: #dc2626;
  word-break: break-all;
}
.top-notice.expanded .top-notice-content {
  display: block;
  max-height: 280rpx;
  overflow-y: auto;
}
.top-notice-close {
  flex-shrink: 0;
  width: 44rpx;
  height: 44rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
}
.card {
  margin: 0 24rpx 20rpx;
  background: var(--app-surface);
  border-radius: 24rpx;
  border: 2rpx solid var(--app-border);
  box-shadow: var(--app-shadow);
}
.hero-card,
.section-card {
  padding: 28rpx 24rpx;
}
.hero-head,
.section-head,
.progress-head,
.action-btn,
.timeline-item {
  display: flex;
  align-items: center;
}
.hero-head,
.section-head,
.progress-head {
  justify-content: space-between;
  gap: 16rpx;
}
.hero-main {
  flex: 1;
  min-width: 0;
}
.hero-kicker {
  display: block;
  font-size: 22rpx;
  font-weight: 700;
  color: var(--app-primary);
}
.hero-title {
  display: block;
  margin-top: 6rpx;
  font-size: 34rpx;
  font-weight: 800;
  color: var(--app-text);
  word-break: break-all;
}
.hero-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 24rpx;
  line-height: 1.5;
  color: var(--app-text-muted);
}
.status-pill {
  flex-shrink: 0;
  max-width: 240rpx;
  min-height: 46rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
  background: #64748b;
  box-shadow: 0 8rpx 16rpx rgba(15, 23, 42, 0.12);
}
.status-pill text {
  min-width: 0;
  font-size: 22rpx;
  line-height: 1;
  font-weight: 800;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.status-dot {
  width: 10rpx;
  height: 10rpx;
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
.progress-block {
  margin-top: 24rpx;
}
.progress-label {
  font-size: 23rpx;
  color: var(--app-text-muted);
}
.progress-value {
  font-size: 28rpx;
  font-weight: 800;
  color: var(--app-primary);
}
.progress-track {
  height: 16rpx;
  margin-top: 12rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: #e5ebf3;
}
.progress-fill {
  height: 100%;
  border-radius: 999rpx;
  background: var(--app-primary);
}
.hero-meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 22rpx;
}
.hero-meta-item {
  min-width: 0;
  padding: 16rpx 12rpx;
  border-radius: 18rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}
.hero-meta-item.overdue {
  border-color: #fecaca;
  background: #fff7f7;
}
.meta-label,
.meta-value {
  display: block;
  text-align: center;
}
.meta-label {
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.meta-value {
  margin-top: 6rpx;
  font-size: 23rpx;
  font-weight: 700;
  color: var(--app-text);
  word-break: break-all;
}
.hero-meta-item.overdue .meta-value {
  color: #dc2626;
}
.section-head {
  margin-bottom: 20rpx;
}
.section-head.compact {
  margin-bottom: 14rpx;
}
.section-title {
  display: block;
  font-size: 30rpx;
  font-weight: 800;
  color: var(--app-text);
}
.section-tip {
  flex-shrink: 0;
  max-width: 420rpx;
  font-size: 22rpx;
  color: var(--app-text-muted);
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ghost-btn,
.primary-btn,
.action-btn {
  margin: 0;
  border: 0;
  border-radius: 18rpx;
  font-size: 26rpx;
  font-weight: 700;
}
.ghost-btn {
  min-height: 72rpx;
  padding: 0 20rpx;
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
  border: 2rpx solid var(--app-border);
}
.primary-btn {
  min-height: 80rpx;
  background: var(--app-primary);
  color: #fff;
}
.info-group + .info-group {
  margin-top: 24rpx;
}
.group-title {
  display: block;
  margin-bottom: 12rpx;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--app-text-secondary);
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}
.info-item {
  min-width: 0;
  padding: 16rpx;
  border-radius: 18rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}
.info-item.wide {
  grid-column: 1 / -1;
}
.info-label,
.info-value {
  display: block;
}
.info-label {
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.info-value {
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.42;
  color: var(--app-text);
  word-break: break-all;
}
.timeline-list {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
}
.timeline-item {
  justify-content: space-between;
  gap: 18rpx;
  padding: 16rpx 18rpx;
  border-radius: 18rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}
.timeline-item.overdue {
  border-color: #fecaca;
  background: #fff7f7;
}
.timeline-label {
  flex-shrink: 0;
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.timeline-value {
  flex: 1;
  min-width: 0;
  text-align: right;
  font-size: 24rpx;
  color: var(--app-text);
  word-break: break-all;
}
.timeline-item.overdue .timeline-value {
  color: #dc2626;
  font-weight: 800;
}
.permission-text {
  display: block;
  margin-bottom: 14rpx;
  font-size: 23rpx;
  color: var(--app-warning);
}
.action-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}
.action-btn {
  min-width: 0;
  min-height: 76rpx;
  padding: 0 18rpx;
  justify-content: center;
  gap: 8rpx;
  font-size: 24rpx;
  border: 2rpx solid transparent;
}
.action-btn-primary {
  background: var(--app-primary-soft);
  color: var(--app-primary);
  border-color: rgba(47, 125, 246, 0.18);
}
.action-btn-success {
  background: var(--app-success-soft);
  color: var(--app-success);
  border-color: rgba(34, 160, 107, 0.18);
}
.action-btn-warning {
  background: var(--app-warning-soft);
  color: var(--app-warning);
  border-color: rgba(197, 138, 17, 0.2);
}
.action-btn-danger {
  background: var(--app-danger-soft);
  color: var(--app-danger);
  border-color: rgba(209, 67, 67, 0.2);
}
.action-btn-muted {
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
  border-color: var(--app-border);
}
.action-btn[disabled] {
  opacity: 0.45;
}
.back-btn {
  width: 100%;
  margin-top: 18rpx;
}
.empty-box {
  padding: 22rpx;
  border-radius: 20rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}
.empty-text {
  color: var(--app-text-muted);
  font-size: 24rpx;
  line-height: 1.8;
}
.popup-panel {
  max-height: 86vh;
  box-sizing: border-box;
  padding: 28rpx 24rpx calc(28rpx + env(safe-area-inset-bottom));
  overflow-y: auto;
  border-radius: 28rpx 28rpx 0 0;
  background: var(--app-surface);
}
.popup-head,
.popup-actions {
  display: flex;
  align-items: center;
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
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--app-surface-soft);
}
.field-block {
  margin-top: 24rpx;
}
.field-label {
  display: block;
  margin-bottom: 14rpx;
  font-size: 24rpx;
  font-weight: 700;
  color: var(--app-text-secondary);
}
.required::before {
  content: '* ';
  color: var(--app-danger);
}
.popup-actions {
  gap: 16rpx;
  margin-top: 28rpx;
}
.popup-action {
  flex: 1;
  min-width: 0;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.top-notice {
  gap: 0;
}

.top-notice > * + * {
  margin-left: 12rpx;
}

.hero-head,
.section-head,
.progress-head,
.status-pill {
  gap: 0;
}

.hero-head > * + *,
.section-head > * + *,
.progress-head > * + * {
  margin-left: 16rpx;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.hero-meta-grid {
  gap: 0;
}

.hero-meta-grid {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

.hero-meta-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 0;
}

.hero-meta-grid > *:nth-child(n + 4) {
  margin-top: 0;
}

.hero-meta-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 12rpx;
}

.hero-meta-grid > *:nth-child(n + 3) {
  margin-top: 12rpx;
}

.hero-meta-grid > *:nth-child(3) {
  grid-column: 1 / -1;
  margin-left: 0 !important;
}

.timeline-list {
  gap: 0;
}

.timeline-list > * + * {
  margin-top: 12rpx;
}

.timeline-item {
  gap: 0;
}

.timeline-item > * + * {
  margin-left: 18rpx;
}

.action-grid {
  gap: 0;
}

.action-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 12rpx;
}

.action-grid > *:nth-child(n + 3) {
  margin-top: 12rpx;
}

.action-btn {
  gap: 0;
}

.action-btn > * + * {
  margin-left: 8rpx;
}

.popup-head {
  gap: 0;
}

.popup-head > * + * {
  margin-left: 16rpx;
}

.popup-actions {
  gap: 0;
}

.popup-actions > * + * {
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
