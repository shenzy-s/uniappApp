<template>
  <workbench-reminder />
  <scroll-view class="page" scroll-y>
    <view class="card section-card">
      <view class="section-head">
        <view>
          <text class="section-title">{{ hasSelectedOrder ? '当前工序' : '选图报工' }}</text>
          <text class="section-tip">{{ hasSelectedOrder ? form.orderRef : (scanContext.stageHint || '选取图纸后自动匹配模具号、零件号与业务类型') }}</text>
        </view>
        <button class="ghost-btn" @click="resetForm">重置</button>
      </view>

      <view class="info-box">
        <view class="selected-head">
          <text class="selected-title">{{ displayText(form.moldCode) }} / {{ displayText(form.partCode) }} / {{ displayText(form.processName) }}</text>
          <text class="selected-ref">{{ hasSelectedOrder ? form.orderRef : (isPreScheduleStage ? '排产前报工' : '未关联工单') }}</text>
        </view>
        <view class="info-grid">
          <view class="info-item"><text class="info-label">模具号</text><text class="info-value">{{ displayText(form.moldCode) }}</text></view>
          <view class="info-item"><text class="info-label">零件号</text><text class="info-value">{{ displayText(form.partCode) }}</text></view>
          <view class="info-item"><text class="info-label">当前状态</text><text class="info-value">{{ operationStatusLabel(form.operationStatus) }}</text></view>
          <view class="info-item"><text class="info-label">排产状态</text><text class="info-value">{{ scheduleStatusLabel(form.operationplanStatus) }}</text></view>
        </view>
      </view>

      <view class="form-item">
        <view class="between">
          <text class="label required">业务类型</text>
          <text v-if="businessTypeLocked" class="mini-link business-type-lock-flag">已自动匹配</text>
        </view>
        <view class="business-type-grid">
          <view
            v-for="item in BUSINESS_TYPES"
            :key="item.value"
            :class="businessTypeChipClass(item.value)"
            @click="setBusinessType(item.value)"
          >
            <text :class="form.businessType === item.value ? 'business-type-text business-type-text-active' : 'business-type-text'">{{ item.label }}</text>
          </view>
        </view>
        <text v-if="businessTypeLocked" class="business-type-lock-tip">{{ businessTypeLockTip }}</text>
      </view>

      <view v-if="!hasSelectedOrder && preScheduleOperations.length" class="form-item">
        <view class="between"><text class="label required">报工工序</text><text class="mini-link">{{ `${preScheduleOperations.length} 道工序` }}</text></view>
        <picker mode="selector" :range="preScheduleOperationLabels" :value="preScheduleSelectedIndex" @change="handleProcessChange">
          <view class="picker-box">
            <text :class="form.processName ? 'picker-text' : 'picker-placeholder'">{{ form.processName || '请选择报工工序' }}</text>
            <text class="picker-arrow">›</text>
          </view>
        </picker>
      </view>

      <view class="form-item">
        <text class="label required">报工动作</text>
        <view class="report-type-grid">
          <view v-for="item in availableReportTypes" :key="item.value" :class="form.reportType === item.value ? 'report-type-chip report-type-chip-active' : 'report-type-chip'" @click="setReportType(item.value)">
            <text :class="form.reportType === item.value ? 'report-type-text report-type-text-active' : 'report-type-text'">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <view class="form-item"><text class="label">设备资源</text><input v-model="form.resource" class="input" placeholder="默认带出计划设备，可按现场调整" placeholder-class="placeholder" /></view>
      <view class="form-item"><text class="label">操作人员</text><input v-model="form.operator" class="input" placeholder="请输入操作人员" placeholder-class="placeholder" /></view>

      <view class="row">
        <view class="col"><text class="label">实际工时(h)</text><input v-model="form.actualHours" class="input" type="digit" placeholder="例如 2.5" placeholder-class="placeholder" /></view>
        <view class="col"><text class="label">准备工时(h)</text><input v-model="form.setupHours" class="input" type="digit" placeholder="例如 0.5" placeholder-class="placeholder" /></view>
      </view>

      <view v-if="form.reportType === 'progress' || form.reportType === 'pause' || form.reportType === 'complete'" class="form-item">
        <view class="between"><text class="label">当前进度</text><text class="progress-text">{{ form.progress }}%</text></view>
        <slider :value="Number(form.progress)" :min="0" :max="100" :step="1" activeColor="#2563eb" backgroundColor="#dbeafe" block-color="#2563eb" @changing="handleProgressChanging" @change="handleProgressChange" />
      </view>

      <view class="datetime-row">
        <view class="datetime-col">
          <view class="between"><text class="label">开始时间</text><text class="mini-link" @click="clearDateTime('delayStartTime')">清空</text></view>
          <view class="row">
            <picker class="col" mode="date" :value="getDateValue(form.delayStartTime)" @change="handleDateChange('delayStartTime', $event)">
              <view class="picker-box"><text :class="extractDatePart(form.delayStartTime) ? 'picker-text' : 'picker-placeholder'">{{ extractDatePart(form.delayStartTime) || '选择日期' }}</text><text class="picker-arrow">›</text></view>
            </picker>
            <picker class="col" mode="time" :value="getTimeValue(form.delayStartTime)" @change="handleTimeChange('delayStartTime', $event)">
              <view class="picker-box"><text :class="extractTimePart(form.delayStartTime) ? 'picker-text' : 'picker-placeholder'">{{ extractTimePart(form.delayStartTime) || '选择时间' }}</text><text class="picker-arrow">›</text></view>
            </picker>
          </view>
        </view>
        <view class="datetime-col">
          <view class="between"><text class="label">结束时间</text><text class="mini-link" @click="clearDateTime('delayEndTime')">清空</text></view>
          <view class="row">
            <picker class="col" mode="date" :value="getDateValue(form.delayEndTime)" @change="handleDateChange('delayEndTime', $event)">
              <view class="picker-box"><text :class="extractDatePart(form.delayEndTime) ? 'picker-text' : 'picker-placeholder'">{{ extractDatePart(form.delayEndTime) || '选择日期' }}</text><text class="picker-arrow">›</text></view>
            </picker>
            <picker class="col" mode="time" :value="getTimeValue(form.delayEndTime)" @change="handleTimeChange('delayEndTime', $event)">
              <view class="picker-box"><text :class="extractTimePart(form.delayEndTime) ? 'picker-text' : 'picker-placeholder'">{{ extractTimePart(form.delayEndTime) || '选择时间' }}</text><text class="picker-arrow">›</text></view>
            </picker>
          </view>
        </view>
      </view>

      <view v-if="form.reportType === 'progress'" class="form-item">
        <view class="between"><text class="label">预计完成</text><text class="mini-link" @click="clearDateTime('estimatedCompletion')">清空</text></view>
        <view class="row">
          <picker class="col" mode="date" :value="getDateValue(form.estimatedCompletion)" @change="handleDateChange('estimatedCompletion', $event)">
            <view class="picker-box"><text :class="extractDatePart(form.estimatedCompletion) ? 'picker-text' : 'picker-placeholder'">{{ extractDatePart(form.estimatedCompletion) || '选择日期' }}</text><text class="picker-arrow">›</text></view>
          </picker>
          <picker class="col" mode="time" :value="getTimeValue(form.estimatedCompletion)" @change="handleTimeChange('estimatedCompletion', $event)">
            <view class="picker-box"><text :class="extractTimePart(form.estimatedCompletion) ? 'picker-text' : 'picker-placeholder'">{{ extractTimePart(form.estimatedCompletion) || '选择时间' }}</text><text class="picker-arrow">›</text></view>
          </picker>
        </view>
      </view>

      <view class="form-item"><text class="label">备注</text><textarea v-model="form.remark" class="textarea" placeholder="补充现场执行说明、异常描述等信息" placeholder-class="placeholder" /></view>

      <view class="form-item">
        <view class="between"><text class="label">现场图片</text><text class="mini-link">{{ `${form.images.length}/6` }}</text></view>
        <view class="image-grid">
          <view v-for="(item, index) in form.images" :key="item.path" class="image-card">
            <image class="image-thumb" :src="item.url" mode="aspectFill" @click="previewImages(index)" />
            <view class="remove-btn" @click="removeImage(index)"><text class="remove-text">×</text></view>
          </view>
          <view v-if="form.images.length < 6" class="image-add" @click="chooseImages">
            <text class="image-add-plus">{{ imageUploading ? '...' : '+' }}</text>
            <text class="image-add-label">{{ imageUploading ? '上传中' : '添加图片' }}</text>
          </view>
        </view>
      </view>

      <view class="form-item">
        <view class="between">
          <text class="label">选取图纸</text>
          <text class="mini-link" @click="openDrawingPicker">检索图纸</text>
        </view>
        <view v-if="reservedDrawings.length" class="drawing-grid">
          <view v-for="(drawing, index) in reservedDrawings" :key="drawingKey(drawing, index)" class="drawing-card" @click="previewDrawing(index)">
            <image
              v-if="drawingThumbUrl(drawing)"
              :src="drawingThumbUrl(drawing)"
              mode="aspectFit"
              class="drawing-thumb"
            />
            <view v-else class="drawing-thumb drawing-thumb--placeholder"><text>图纸</text></view>
            <text class="drawing-part">{{ drawing.partCode || '-' }}</text>
          </view>
        </view>
        <text v-else class="drawing-empty">未选取图纸，点击「检索图纸」从拆图库选择</text>
      </view>

      <button class="primary-btn submit-btn" :disabled="saving || imageUploading" @click="submitForm">{{ saving ? '提交中...' : '提交报工' }}</button>
    </view>
  </scroll-view>

  <!-- 选取图纸：检索拆图图纸文件弹窗 -->
  <uni-popup ref="drawingPickerPopup" type="bottom" background-color="#ffffff" @change="onDrawingPickerChange">
    <view class="drawing-picker-panel">
      <view class="drawing-picker-head">
        <view>
          <text class="drawing-picker-title">选取图纸</text>
          <text class="drawing-picker-subtitle">按模具号 / 零件号检索拆图图纸文件</text>
        </view>
        <button class="popup-close" @click="closeDrawingPicker">
          <uni-icons type="closeempty" size="24" color="#64748b" />
        </button>
      </view>
      <view class="drawing-picker-search">
        <input v-model="drawingFilterMold" class="drawing-search-input" placeholder="模具号（可选）" placeholder-class="placeholder" @confirm="loadDrawingFiles" />
        <input v-model="drawingFilterPart" class="drawing-search-input" placeholder="零件号（可选）" placeholder-class="placeholder" @confirm="loadDrawingFiles" />
        <button class="primary-btn drawing-search-btn" @click="loadDrawingFiles">检索</button>
      </view>
      <scroll-view class="drawing-picker-list" scroll-y>
        <view v-if="!drawingLoading && !drawingFiles.length" class="empty-box">
          <text class="empty-text">未检索到图纸文件</text>
        </view>
        <view
          v-for="file in drawingFiles"
          :key="drawingFileKey(file)"
          class="drawing-file-row"
          :class="{ 'is-selected': isDrawingSelected(file) }"
          @click="toggleDrawingSelect(file)"
        >
          <view class="drawing-file-info">
            <text class="drawing-file-part">{{ file.partCode || '-' }}</text>
            <text class="drawing-file-meta">{{ file.moldCode || '-' }} · {{ file.fileName || '-' }}</text>
          </view>
          <text v-if="isDrawingSelected(file)" class="drawing-file-check">✓</text>
        </view>
      </scroll-view>
      <view class="drawing-picker-actions">
        <text class="drawing-picker-count">已选 {{ drawingSelectedFiles.length }} 份</text>
        <view class="drawing-picker-btns">
          <button class="ghost-btn action-btn" @click="closeDrawingPicker">取消</button>
          <button class="primary-btn action-btn" :disabled="!drawingSelectedFiles.length" @click="confirmDrawingPicked">确认选取</button>
        </view>
      </view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, BASE_URL } from './constants/app'
import { workReportApi } from './api/work/workReport'
import { useToast } from './hooks/useToast'
import { authGuard } from './router/guard'
import { useUserStore } from './store/user'
import {
  BUSINESS_TYPES,
  REPORT_TYPES,
  businessTypeLabel,
  clampProgress,
  clearSelectedOrder,
  composeDateTime,
  createDefaultForm,
  displayText,
  extractDatePart,
  extractPickerValue,
  extractTimePart,
  formatHours,
  getDateValue,
  getSelectedOrder,
  getTimeValue,
  hasText,
  normalizeDateTimeText,
  operationStatusLabel,
  parseDateText,
  parseOptionalNumber,
  scheduleStatusLabel,
  trimText
} from './shared'
import {
  normalizeSchedulingProcessCode,
  parseRouteCodes,
  resolveSchedulingProcessLabel
} from './utils/processLabels'

const toast = useToast()
const userStore = useUserStore()
const saving = ref(false)
const imageUploading = ref(false)
const loaded = ref(false)
const form = reactive(createDefaultForm())

// 排产前报工模式（无工单、选图发起）：进入时不读/不清选中工序
const prescheduleMode = ref(false)

// 「选取图纸」：暂留图纸列表 + 检索弹窗状态
const reservedDrawings = ref([])
const drawingPickerPopup = ref(null)
const drawingFiles = ref([])
const drawingSelectedFiles = ref([])
const drawingFilterMold = ref('')
const drawingFilterPart = ref('')
const drawingLoading = ref(false)

const hasSelectedOrder = computed(() => hasText(form.orderRef))

// ==================== 报工上下文：业务类型匹配 / 排产前报工 ====================

const scanContext = reactive({
  stage: 'drawing',
  moldNo: '',
  partNo: '',
  moldBusinessType: '',
  processes: [],
  workOrders: [],
  stageHint: ''
})

// 选图读码带入的工艺路线（工序代号，按图纸顺序）
const qrRouteCodes = ref([])

// 业务类型锁定：已有正式工单（work_order）或已上传核算清单（cost_sheet）时，
// 类型由后端按 moldNo+partNo 自动匹配，匹配后不可手动切换；仅设计拆图（drawing）
// 阶段没有类型来源，允许手动选择新模/修模改模。
const businessTypeLocked = computed(() => ['work_order', 'cost_sheet'].includes(scanContext.stage))
const businessTypeLockTip = computed(() => {
  if (!businessTypeLocked.value) return ''
  const source = scanContext.stage === 'work_order' ? '正式工单' : '核算清单'
  const label = businessTypeLabel(form.businessType) || '新模'
  return `已按${source}自动匹配为「${label}」，不可更改`
})

// 是否处于排产前阶段（无正式工单，选图发起报工）
const isPreScheduleStage = computed(() => scanContext.stage === 'cost_sheet' || scanContext.stage === 'drawing')

// 排产前工序选项（无正式工单时，从工艺路线/历史报工构建）
const preScheduleOperations = computed(() => buildPreScheduleOperations(scanContext.processes || []))
const preScheduleOperationLabels = computed(() =>
  preScheduleOperations.value.map((item) => item.processName || item.processLabel || '-')
)

// 排产前报工不支持「暂停」（后端 pre-schedule 仅支持 start/progress/complete）
const availableReportTypes = computed(() =>
  isPreScheduleStage.value ? REPORT_TYPES.filter((item) => item.value !== 'pause') : REPORT_TYPES
)

function businessTypeChipClass(value) {
  const base = businessTypeLocked.value ? 'business-type-chip business-type-chip-locked' : 'business-type-chip'
  return form.businessType === value ? `${base} business-type-chip-active` : base
}

// 排产前工序选择器当前选中索引（未选中时回退 0，展示文本由 placeholder 控制）
const preScheduleSelectedIndex = computed(() => {
  const idx = preScheduleOperations.value.findIndex((item) => (item.processName || item.processLabel || '') === form.processName)
  return idx >= 0 ? idx : 0
})

function getCurrentUsername() {
  return trimText(userStore.userInfo.value?.nickName || userStore.userInfo.value?.nick_name || userStore.userInfo.value?.userName || userStore.userInfo.value?.username)
}

function syncImageUrls() { form.imageUrls = form.images.map((item) => item.path).join(',') }

function resetForm() {
  const selected = getSelectedOrder()
  Object.assign(form, createDefaultForm(getCurrentUsername()))
  applyOrderSnapshot(selected)
  qrRouteCodes.value = []
  reservedDrawings.value = []
  scanContext.stage = 'drawing'
  scanContext.moldNo = ''
  scanContext.partNo = ''
  scanContext.moldBusinessType = ''
  scanContext.processes = []
  scanContext.workOrders = []
  scanContext.stageHint = ''
}

function applyOrderSnapshot(payload = {}) {
  if (!payload) return
  form.orderRef = trimText(payload.reference ?? payload.orderRef ?? payload.order_ref)
  form.operationName = trimText(payload.operationName ?? payload.operation_name)
  form.moldCode = trimText(payload.moldCode ?? payload.mold_code)
  form.partCode = trimText(payload.partCode ?? payload.part_code)
  form.processName = trimText(payload.processName ?? payload.process_name)
  form.operationplanStatus = trimText(payload.operationplanStatus ?? payload.operationplan_status)
  form.operationStatus = trimText(payload.operationStatus ?? payload.operation_status)
  form.scheduledResource = trimText(payload.scheduledResource ?? payload.scheduled_resource)
  form.planHours = payload.planHours ?? payload.plan_hours ?? ''
  form.quantity = payload.quantity ?? ''
  form.quantityCompleted = payload.quantityCompleted ?? payload.quantity_completed ?? ''
  form.startTime = normalizeDateTimeText(payload.startTime ?? payload.start_time)
  form.endTime = normalizeDateTimeText(payload.endTime ?? payload.end_time)
  form.progress = clampProgress(payload.progress ?? form.progress ?? 0, form.reportType)
  form.resource = trimText(payload.resource) || form.scheduledResource
  form.operator = trimText(payload.operator) || getCurrentUsername()
  // 业务类型：有工单来源时自动匹配；无则保持手动选择
  const payloadBusinessType = trimText(payload.moldBusinessType ?? payload.mold_business_type ?? payload.businessType ?? payload.business_type)
  if (payloadBusinessType) form.businessType = payloadBusinessType
}

function hydrateFromStorage() {
  const selected = getSelectedOrder()
  Object.assign(form, createDefaultForm(getCurrentUsername()))
  applyOrderSnapshot(selected)
  // 已有选中工序（排产后）时，也要拉取 scan-context 匹配业务类型
  if (hasText(form.orderRef)) {
    refreshScanContext()
  }
}

// ==================== 排产前报工：工序构建与业务类型匹配 ====================

function preScheduleOperationRow(item, index) {
  const name = trimText(item.processName || item.processLabel)
  return {
    reference: name,
    processName: name,
    processLabel: name,
    processCode: trimText(item.processCode || ''),
    sequence: Number(item.sequence) || index + 1,
    status: item.status || 'proposed',
    reportedProgress: Number(item.reportedProgress) || 0,
    actualStart: item.actualStart || null,
    isOutsourced: Boolean(item.isOutsourced),
    source: item.source || '',
    newMoldCompleted: item.newMoldCompleted,
    preSchedule: true
  }
}

// 路线里的工序优先并保持图纸顺序；后端返回的工序用来补齐已有报工状态。
function buildPreScheduleOperations(contextRows) {
  const codes = qrRouteCodes.value
  const rows = Array.isArray(contextRows) ? contextRows : []
  if (!codes.length) return rows.map(preScheduleOperationRow)
  const byCode = new Map()
  rows.forEach((row) => {
    const key = normalizeSchedulingProcessCode(row.processCode || row.processName)
    if (key && !byCode.has(key)) byCode.set(key, row)
  })
  const used = new Set()
  const merged = []
  codes.forEach((code, index) => {
    used.add(code)
    merged.push(byCode.get(code) || {
      processName: resolveSchedulingProcessLabel(code, ''),
      processCode: code,
      sequence: index + 1,
      status: 'proposed',
      reportedProgress: 0,
      actualStart: null,
      isOutsourced: false,
      source: 'qr_route'
    })
  })
  rows.forEach((row) => {
    const key = normalizeSchedulingProcessCode(row.processCode || row.processName)
    if (key && used.has(key)) return
    if (key) used.add(key)
    merged.push(row)
  })
  return merged.map(preScheduleOperationRow)
}

function setBusinessType(value) {
  if (businessTypeLocked.value) return
  form.businessType = value
}

function handleProcessChange(event) {
  const index = Number(event?.detail?.value)
  const item = preScheduleOperations.value[index]
  if (!item) return
  form.processName = item.processName || item.processLabel || ''
  form.operationStatus = item.status || 'proposed'
}

let scanContextRequestId = 0
async function refreshScanContext() {
  const moldNo = trimText(form.moldCode)
  const partNo = trimText(form.partCode)
  if (!moldNo || !partNo) {
    scanContext.stage = 'drawing'
    scanContext.moldNo = ''
    scanContext.partNo = ''
    scanContext.moldBusinessType = ''
    scanContext.processes = []
    scanContext.workOrders = []
    scanContext.stageHint = ''
    return null
  }
  const requestId = ++scanContextRequestId
  try {
    const res = await workReportApi.fetchScanContext({ moldNo, partNo })
    if (requestId !== scanContextRequestId) return null
    const data = res?.data || {}
    scanContext.stage = String(data.stage || 'work_order')
    scanContext.moldNo = String(data.moldNo || moldNo)
    scanContext.partNo = String(data.partNo || partNo)
    scanContext.moldBusinessType = String(data.moldBusinessType || '')
    scanContext.processes = Array.isArray(data.processes) ? data.processes : []
    scanContext.workOrders = Array.isArray(data.workOrders) ? data.workOrders : []
    scanContext.stageHint = String(data.stageHint || '')
    if (data.moldBusinessType && ['new_mold', 'repair_modify'].includes(data.moldBusinessType)) {
      form.businessType = data.moldBusinessType
    }
    return scanContext
  } catch (error) {
    if (requestId === scanContextRequestId) {
      scanContext.stage = 'drawing'
    }
    return null
  }
}

function setReportType(value) {
  form.reportType = value
  syncReportTypeDefaults()
}

function syncReportTypeDefaults() {
  form.progress = clampProgress(form.progress, form.reportType)
  if (form.reportType === 'complete' || form.reportType === 'start') form.estimatedCompletion = ''
}

function handleDateChange(field, event) { const nextDate = extractPickerValue(event); if (nextDate) form[field] = composeDateTime(nextDate, extractTimePart(form[field]) || '00:00') }
function handleTimeChange(field, event) { const nextTime = extractPickerValue(event); if (nextTime) form[field] = composeDateTime(extractDatePart(form[field]) || getDateValue(''), nextTime) }
function clearDateTime(field) { form[field] = '' }
function handleProgressChanging(event) { form.progress = clampProgress(event?.detail?.value ?? 0, form.reportType) }
function handleProgressChange(event) { form.progress = clampProgress(event?.detail?.value ?? 0, form.reportType) }

function validateNumberText(value, label) {
  const text = trimText(value)
  if (!text) return true
  if (Number.isNaN(Number(text))) {
    toast.showToast(`${label}必须为数字`)
    return false
  }
  return true
}

function validateForm() {
  // 排产前报工（无工序节点）：必须有模具号、零件号、业务类型、工序
  if (!hasSelectedOrder.value) {
    if (!hasText(form.moldCode)) { toast.showToast('请先选取图纸确定模具号'); return false }
    if (!hasText(form.partCode)) { toast.showToast('请先选取图纸确定零件号'); return false }
    if (!hasText(form.businessType)) { toast.showToast('请选择业务类型（新模/修模改模）'); return false }
    if (!hasText(form.processName)) { toast.showToast('请选择报工工序'); return false }
  } else if (!hasText(form.orderRef)) {
    toast.showToast('请先选择工序节点'); return false
  }
  if (!validateNumberText(form.actualHours, '实际工时')) return false
  if (!validateNumberText(form.setupHours, '准备工时')) return false
  const startTimestamp = parseDateText(form.delayStartTime)
  const endTimestamp = parseDateText(form.delayEndTime)
  if (startTimestamp != null && endTimestamp != null && startTimestamp > endTimestamp) { toast.showToast('开始时间不能晚于结束时间'); return false }
  if (imageUploading.value) { toast.showToast('图片上传中，请稍候'); return false }
  return true
}

function buildPayload() {
  syncImageUrls()
  return {
    report_type: form.reportType,
    order_ref: trimText(form.orderRef),
    resource: trimText(form.resource) || null,
    operator: trimText(form.operator) || null,
    actual_hours: parseOptionalNumber(form.actualHours),
    setup_hours: parseOptionalNumber(form.setupHours),
    progress: clampProgress(form.progress, form.reportType),
    delay_start_time: normalizeDateTimeText(form.delayStartTime) || null,
    delay_end_time: normalizeDateTimeText(form.delayEndTime) || null,
    estimated_completion: form.reportType === 'progress' ? normalizeDateTimeText(form.estimatedCompletion) || null : null,
    image_urls: trimText(form.imageUrls) || null,
    remark: trimText(form.remark) || null
  }
}

function buildPreSchedulePayload() {
  return {
    mold_no: trimText(form.moldCode),
    part_no: trimText(form.partCode),
    process_name: trimText(form.processName),
    mold_business_type: form.businessType || 'new_mold',
    report_type: form.reportType,
    progress: clampProgress(form.progress, form.reportType),
    operator: trimText(form.operator) || null,
    machine_no: trimText(form.resource) || null,
    actual_hours: parseOptionalNumber(form.actualHours),
    setup_hours: parseOptionalNumber(form.setupHours),
    ...(trimText(form.remark) ? { remark: trimText(form.remark) } : {})
  }
}

async function chooseImages() {
  if (imageUploading.value) return
  const remainCount = 6 - form.images.length
  if (remainCount <= 0) { toast.showToast('最多上传 6 张图片'); return }
  try {
    const chooseResult = await new Promise((resolve, reject) => {
      uni.chooseImage({ count: remainCount, sizeType: ['compressed'], sourceType: ['album', 'camera'], success: resolve, fail: reject })
    })
    const tempFilePaths = chooseResult?.tempFilePaths || []
    if (!Array.isArray(tempFilePaths) || tempFilePaths.length === 0) return
    imageUploading.value = true
    for (const filePath of tempFilePaths) {
      const uploadResult = await workReportApi.uploadImage(filePath)
      form.images.push({ path: uploadResult.fileName, url: uploadResult.url })
    }
    syncImageUrls()
    toast.showSuccessToast('图片上传成功')
  } catch (error) {
    if (error?.errMsg && String(error.errMsg).includes('cancel')) return
    toast.showErrorToast(error.message || '图片上传失败')
  } finally {
    imageUploading.value = false
  }
}

function previewImages(index) {
  uni.previewImage({ current: form.images[index]?.url, urls: form.images.map((item) => item.url) })
}

function removeImage(index) {
  form.images.splice(index, 1)
  syncImageUrls()
}

// ==================== 选取图纸 ====================

function drawingKey(drawing = {}, index = 0) {
  return `${drawing.drawingId || ''}|${drawing.moldCode || ''}|${drawing.partCode || ''}|${index}`
}

function drawingFileKey(file = {}) {
  return `${file.drawingId || ''}|${file.moldCode || ''}|${file.partCode || ''}`
}

function isDrawingSelected(file) {
  return drawingSelectedFiles.value.some((item) => drawingFileKey(item) === drawingFileKey(file))
}

function toggleDrawingSelect(file) {
  const idx = drawingSelectedFiles.value.findIndex((item) => drawingFileKey(item) === drawingFileKey(file))
  if (idx >= 0) {
    drawingSelectedFiles.value.splice(idx, 1)
  } else {
    drawingSelectedFiles.value.push(file)
  }
}

/** 暂留图纸缩略图：优先 preview-file/{id}，目录来源回退同名 .png 路径 */
function drawingThumbUrl(drawing = {}) {
  if (drawing.drawingId) {
    const base = String(BASE_URL || '').replace(/\/$/, '')
    return `${base}/entrust/drawing/preview-file/${drawing.drawingId}`
  }
  const fp = String(drawing.filePath || '')
  if (!fp) return ''
  return fp.replace(/\.[^.]+$/, '.png')
}

function openDrawingPicker() {
  // 带入当前工序的零件号作为初始检索条件（移动端无模具号字段）
  drawingFilterPart.value = trimText(form.partCode)
  drawingFilterMold.value = ''
  drawingSelectedFiles.value = []
  drawingFiles.value = []
  drawingPickerPopup.value?.open()
  loadDrawingFiles()
}

function closeDrawingPicker() {
  drawingPickerPopup.value?.close()
}

function onDrawingPickerChange(event) {
  // 弹窗关闭时无需特殊处理
}

async function loadDrawingFiles() {
  drawingLoading.value = true
  try {
    const res = await workReportApi.listPartDrawingFiles({
      mold_code: trimText(drawingFilterMold.value),
      part_code: trimText(drawingFilterPart.value)
    })
    if (res.code === API_CODE_SUCCESS) {
      drawingFiles.value = Array.isArray(res.data) ? res.data : []
    } else {
      drawingFiles.value = []
    }
  } catch (error) {
    drawingFiles.value = []
  } finally {
    drawingLoading.value = false
  }
}

async function confirmDrawingPicked() {
  reservedDrawings.value = drawingSelectedFiles.value.map((item) => ({ ...item }))
  closeDrawingPicker()
  if (!reservedDrawings.value.length) return

  // 回填：优先取首份图纸的模具号/零件号；现场一次通常只对单一零件报工。
  const first = reservedDrawings.value[0]
  const moldChanged = Boolean(first?.moldCode && first.moldCode !== form.moldCode)
  const partChanged = Boolean(first?.partCode && first.partCode !== form.partCode)
  if (first?.moldCode) form.moldCode = first.moldCode
  if (first?.partCode) form.partCode = first.partCode
  qrRouteCodes.value = []

  // 读图纸二维码：优先用码内内容覆盖模具号/零件号，并带入工艺路线
  let qrHit = false
  if (first?.moldCode && first?.partCode) {
    try {
      const res = await workReportApi.readDrawingQrContent({ mold_code: first.moldCode, part_code: first.partCode })
      const qr = res?.data || {}
      if (qr?.ok && (qr.moldNo || qr.partNo || qr.route)) {
        if (qr.moldNo) form.moldCode = qr.moldNo
        if (qr.partNo) form.partCode = qr.partNo
        if (qr.route) qrRouteCodes.value = parseRouteCodes(qr.route)
        qrHit = true
      }
    } catch (error) {
      // 读码失败静默降级为文件名回填，不阻断选图
    }
  }

  if (qrHit) {
    const routeText = qrRouteCodes.value.length ? ` · ${qrRouteCodes.value.join('-')}` : ''
    toast.showSuccessToast(`已读取图纸二维码：${form.moldCode || ''} / ${form.partCode || ''}${routeText}`)
  } else if (moldChanged || partChanged) {
    toast.showSuccessToast(`已选取图纸 ${first.partCode || ''}，模具号/零件号已带入`)
  } else {
    toast.showSuccessToast(`已选取 ${reservedDrawings.value.length} 份图纸`)
  }

  // 匹配业务类型（scan-context），并把排产前工序选项带出来
  if (form.moldCode && form.partCode) {
    await refreshScanContext()
  }
}

function previewDrawing(index) {
  const urls = reservedDrawings.value.map((drawing) => drawingThumbUrl(drawing)).filter(Boolean)
  if (!urls.length) return
  uni.previewImage({ current: urls[index] || urls[0], urls })
}

async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    // 排产前报工：无正式工单（无工序节点，或 scan-context 判定为核算清单/设计拆图阶段）
    const preSchedule = !hasSelectedOrder.value || isPreScheduleStage.value
    const res = preSchedule
      ? await workReportApi.createPreScheduleReport(buildPreSchedulePayload())
      : await workReportApi.save(buildPayload())
    if (res.code === API_CODE_SUCCESS) {
      toast.showSuccessToast(preSchedule ? '排产前报工已提交，转正后自动回填工单' : '报工提交成功')
      resetForm()
      return
    }
    toast.showErrorToast(res.message || '报工提交失败')
  } catch (error) {
    toast.showErrorToast(error.message || '报工提交失败')
  } finally {
    saving.value = false
  }
}

function goSelectOrder() {
  uni.navigateBack({
    fail: () => {
      uni.redirectTo({ url: '/pages/work-report/index' })
    }
  })
}

onLoad(async (options) => {
  const ok = await authGuard()
  if (!ok) return
  // 排产前报工模式（无工单、选图发起）：清空选中工序，从选图开始
  if (options?.mode === 'preschedule') {
    prescheduleMode.value = true
    clearSelectedOrder()
    Object.assign(form, createDefaultForm(getCurrentUsername()))
  } else {
    prescheduleMode.value = false
    hydrateFromStorage()
  }
  loaded.value = true
})

onShow(() => {
  if (loaded.value && !prescheduleMode.value) hydrateFromStorage()
})
</script>

<style scoped>
.page { min-height: 100vh; background: var(--app-bg); padding: 20rpx 0 40rpx; }
.page-head,.card { margin: 0 24rpx 20rpx; }
.page-head { padding: 12rpx 6rpx 4rpx; }
.page-title { display: block; font-size: 38rpx; font-weight: 700; color: var(--app-text); }
.page-subtitle { display: block; margin-top: 10rpx; font-size: 24rpx; line-height: 1.6; color: var(--app-text-muted); }
.card { background: var(--app-surface); border-radius: 28rpx; border: 2rpx solid var(--app-border); box-shadow: var(--app-shadow); }
.section-card { padding: 28rpx 24rpx; }
.section-head,.row,.between,.selected-head { display: flex; }
.section-head,.between,.selected-head { justify-content: space-between; align-items: center; }
.section-head { margin-bottom: 24rpx; gap: 16rpx; }
.section-title { display: block; font-size: 31rpx; font-weight: 700; color: var(--app-text); }
.section-tip { display: block; margin-top: 8rpx; font-size: 22rpx; color: var(--app-text-muted); }
.ghost-btn,.primary-btn { min-height: 76rpx; border-radius: 18rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; font-weight: 600; }
.ghost-btn { background: var(--app-surface-soft); color: var(--app-text-secondary); border: 2rpx solid var(--app-border); }
.primary-btn { background: var(--app-primary); color: #fff; }
.info-box,.empty-box { padding: 22rpx; border-radius: 20rpx; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); }
.selected-head { margin-bottom: 18rpx; }
.selected-title { font-size: 30rpx; font-weight: 700; color: var(--app-text); }
.selected-ref,.placeholder,.picker-placeholder,.mini-link,.empty-text { color: var(--app-text-muted); }
.selected-ref { font-size: 22rpx; }
.info-grid,.report-type-grid,.image-grid { display: grid; }
.info-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14rpx; }
.info-item { padding: 16rpx 18rpx; border-radius: 16rpx; background: #fff; }
.info-label { display: block; font-size: 22rpx; color: var(--app-text-muted); }
.info-value { display: block; margin-top: 8rpx; font-size: 24rpx; line-height: 1.6; color: var(--app-text); word-break: break-all; }
.form-item { margin-top: 24rpx; }
.label { display: block; margin-bottom: 12rpx; font-size: 24rpx; color: var(--app-text-secondary); }
.required::before { content: '* '; color: var(--app-danger); }
.report-type-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14rpx; }
.report-type-chip { min-height: 88rpx; padding: 0 20rpx; border-radius: 20rpx; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); display: flex; align-items: center; justify-content: center; }
.report-type-chip-active { background: var(--app-primary-soft); border-color: var(--app-primary); }
.report-type-text { font-size: 28rpx; font-weight: 600; color: var(--app-text-secondary); }
.report-type-text-active { color: var(--app-primary); }
.business-type-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14rpx; }
.business-type-chip { min-height: 88rpx; padding: 0 20rpx; border-radius: 20rpx; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); display: flex; align-items: center; justify-content: center; }
.business-type-chip-active { background: var(--app-primary-soft); border-color: var(--app-primary); }
.business-type-chip-locked { opacity: 0.75; }
.business-type-text { font-size: 28rpx; font-weight: 600; color: var(--app-text-secondary); }
.business-type-text-active { color: var(--app-primary); }
.business-type-lock-flag { color: var(--app-primary); }
.business-type-lock-tip { display: block; margin-top: 10rpx; font-size: 22rpx; color: var(--app-primary); }
.input,.textarea,.picker-box { width: 100%; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); border-radius: 20rpx; }
.input,.picker-box { min-height: 86rpx; padding: 0 24rpx; display: flex; align-items: center; }
.textarea { min-height: 180rpx; padding: 18rpx 24rpx; font-size: 28rpx; color: var(--app-text); }
.col,.datetime-col { flex: 1; min-width: 0; }
.row { gap: 16rpx; }
.picker-text { color: var(--app-text); }
.picker-arrow { margin-left: auto; font-size: 32rpx; color: var(--app-text-muted); }
.progress-text { font-size: 26rpx; font-weight: 700; color: var(--app-primary); }
.datetime-row { display: flex; flex-direction: column; gap: 20rpx; margin-top: 24rpx; }
.image-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16rpx; }
.image-card,.image-add { position: relative; height: 180rpx; border-radius: 18rpx; overflow: hidden; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); }
.image-thumb { width: 100%; height: 100%; }
.image-add { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8rpx; }
.image-add-plus { font-size: 46rpx; color: var(--app-primary); }
.image-add-label { font-size: 22rpx; color: var(--app-text-secondary); }
.remove-btn { position: absolute; right: 10rpx; top: 10rpx; width: 38rpx; height: 38rpx; border-radius: 19rpx; background: rgba(15, 23, 42, 0.58); display: flex; align-items: center; justify-content: center; }
.remove-text { color: #fff; font-size: 24rpx; line-height: 1; }
.submit-btn,.back-btn { margin-top: 24rpx; min-height: 84rpx; font-size: 30rpx; }


/* #ifdef APP-PLUS */
.section-head {
  gap: 0;
}

.section-head > * + * {
  margin-left: 16rpx;
}

.info-grid {
  gap: 0;
}

.info-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 14rpx;
}

.info-grid > *:nth-child(n + 3) {
  margin-top: 14rpx;
}

.report-type-grid {
  gap: 0;
}

.report-type-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 14rpx;
}

.report-type-grid > *:nth-child(n + 3) {
  margin-top: 14rpx;
}

.business-type-grid {
  gap: 0;
}

.business-type-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 14rpx;
}

.business-type-grid > *:nth-child(n + 3) {
  margin-top: 14rpx;
}

.row {
  gap: 0;
}

.row > * + * {
  margin-left: 16rpx;
}

.datetime-row {
  gap: 0;
}

.datetime-row > * + * {
  margin-top: 20rpx;
}

.image-grid {
  gap: 0;
}

.image-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 16rpx;
}

.image-grid > *:nth-child(n + 4) {
  margin-top: 16rpx;
}

.image-add {
  gap: 0;
}

.image-add > * + * {
  margin-top: 8rpx;
}
/* #endif */

/* ==================== 选取图纸 ==================== */
.drawing-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16rpx;
}
.drawing-card {
  width: 160rpx;
  border-radius: 16rpx;
  overflow: hidden;
  border: 2rpx solid var(--app-border);
  background: var(--app-surface-soft);
}
.drawing-thumb {
  width: 160rpx;
  height: 120rpx;
  display: block;
  background: var(--app-surface-soft);
}
.drawing-thumb--placeholder {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--app-text-muted);
  font-size: 22rpx;
}
.drawing-part {
  display: block;
  padding: 8rpx 12rpx;
  font-size: 22rpx;
  font-weight: 600;
  color: var(--app-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.drawing-empty {
  display: block;
  font-size: 24rpx;
  color: var(--app-text-muted);
  padding: 20rpx 0;
}

/* 图纸检索弹窗 */
.drawing-picker-panel {
  padding: 28rpx 24rpx;
  max-height: 70vh;
  display: flex;
  flex-direction: column;
}
.drawing-picker-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 20rpx;
}
.drawing-picker-title {
  display: block;
  font-size: 32rpx;
  font-weight: 700;
  color: var(--app-text);
}
.drawing-picker-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.popup-close {
  background: transparent;
  padding: 4rpx;
  line-height: 1;
}
.drawing-picker-search {
  display: flex;
  gap: 12rpx;
  align-items: center;
  margin-bottom: 16rpx;
}
.drawing-search-input {
  flex: 1;
  min-width: 0;
  min-height: 72rpx;
  padding: 0 20rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
  border-radius: 16rpx;
  font-size: 26rpx;
  color: var(--app-text);
}
.drawing-search-btn {
  min-height: 72rpx;
  padding: 0 28rpx;
  flex: 0 0 auto;
}
.drawing-picker-list {
  flex: 1;
  min-height: 240rpx;
  max-height: 42vh;
}
.drawing-file-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18rpx 20rpx;
  border-radius: 16rpx;
  border: 2rpx solid var(--app-border);
  margin-bottom: 12rpx;
  background: var(--app-surface);
}
.drawing-file-row.is-selected {
  border-color: var(--app-primary);
  background: var(--app-primary-soft);
}
.drawing-file-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4rpx;
}
.drawing-file-part {
  font-size: 28rpx;
  font-weight: 600;
  color: var(--app-text);
}
.drawing-file-meta {
  font-size: 22rpx;
  color: var(--app-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.drawing-file-check {
  color: var(--app-primary);
  font-size: 32rpx;
  font-weight: 700;
  margin-left: 16rpx;
}
.drawing-picker-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 16rpx;
}
.drawing-picker-count {
  font-size: 24rpx;
  color: var(--app-text-muted);
}
.drawing-picker-btns {
  display: flex;
  gap: 16rpx;
}
.action-btn {
  min-height: 72rpx;
  padding: 0 28rpx;
}
</style>
