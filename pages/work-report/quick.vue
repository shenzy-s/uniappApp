<template>
  <workbench-reminder />
  <scroll-view class="page" scroll-y>
    <view class="card section-card">
      <view class="section-head">
        <view>
          <text class="section-title">报工工作台</text>
          <text class="section-tip">{{ hasSelectedOrder ? form.orderRef : (scanContext.stageHint || '选取图纸后自动匹配模具号、零件号与业务类型') }}</text>
        </view>
        <view class="head-actions">
          <button class="ghost-btn head-btn" @click="openAdjustmentHistory">历史调整</button>
          <button class="ghost-btn head-btn" @click="resetForm">重置</button>
        </view>
      </view>

      <view class="info-box">
        <view class="selected-head">
          <text class="selected-title">{{ displayText(form.moldCode) }} / {{ displayText(form.partCode) }} / {{ displayText(form.processName) }}</text>
          <text class="selected-ref">{{ hasSelectedOrder ? form.orderRef : (isPreScheduleStage ? '排产前报工' : '未关联工单') }}</text>
        </view>
        <view class="info-grid">
          <view class="info-item"><text class="info-label">当前状态</text><text class="info-value">{{ operationStatusLabel(form.operationStatus) }}</text></view>
          <view class="info-item"><text class="info-label">排产状态</text><text class="info-value">{{ scheduleStatusLabel(form.operationplanStatus) }}</text></view>
        </view>
      </view>

      <view class="form-item field-auto">
        <text class="label required">模具号</text>
        <view class="ac-wrap">
          <input
            v-model="form.moldCode"
            class="input"
            placeholder="输入或下拉选择模具号"
            placeholder-class="placeholder"
            confirm-type="search"
            @input="handleMoldInput"
            @focus="openMoldPanel"
            @blur="scheduleClosePanel('mold')"
          />
          <view v-if="moldPanelOpen" class="ac-panel">
            <scroll-view scroll-y class="ac-scroll">
              <view v-if="!visibleMoldOptions.length" class="ac-empty">没有匹配的模具号</view>
              <view
                v-for="item in visibleMoldOptions"
                :key="item.moldNo"
                class="ac-item"
                @click="pickMold(item)"
              >
                <text class="ac-main">{{ item.moldNo }}</text>
                <text class="ac-sub">{{ item.moldSubtitle }}</text>
              </view>
            </scroll-view>
          </view>
        </view>
      </view>

      <view class="form-item field-auto">
        <text class="label required">零件号</text>
        <view class="ac-wrap">
          <input
            v-model="form.partCode"
            class="input"
            placeholder="输入或下拉选择零件号"
            placeholder-class="placeholder"
            confirm-type="search"
            @input="handlePartInput"
            @confirm="resolveManualPart"
            @focus="openPartPanel"
            @blur="scheduleClosePanel('part')"
          />
          <view v-if="partPanelOpen" class="ac-panel">
            <scroll-view scroll-y class="ac-scroll">
              <view v-if="!visiblePartOptions.length" class="ac-empty">没有匹配的零件号</view>
              <view
                v-for="item in visiblePartOptions"
                :key="item.partNo"
                class="ac-item"
                @click="pickPart(item)"
              >
                <text class="ac-main">{{ item.partNo }}</text>
                <text class="ac-sub">{{ item.partSubtitle }}</text>
              </view>
            </scroll-view>
          </view>
        </view>
      </view>

      <view class="form-item">
        <view class="between">
          <text class="label required">业务类型</text>
          <text v-if="businessTypeLockTip" class="mini-link business-type-lock-flag">自动判定</text>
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
        <text v-if="businessTypeLockTip" class="business-type-lock-tip">{{ businessTypeLockTip }}</text>
      </view>

      <view class="form-item">
        <view class="between"><text class="label">工艺路线</text><text class="mini-link">{{ preScheduleOperations.length }} 道工序</text></view>
        <scroll-view v-if="preScheduleOperations.length" scroll-x class="route-scroll">
          <view class="route-list">
            <view v-for="(item, index) in preScheduleOperations" :key="item.reference || index"
              class="route-step" :class="{ 'route-step-selected': form.orderRef ? form.orderRef === item.reference : form.processName === item.processName }"
              @click="selectReportOperation(item)">
              <text>{{ index + 1 }}. {{ item.processLabel || item.processName }}</text>
              <text class="route-step-status">{{ operationStatusLabel(item.operationplanStatus || item.status) }} · {{ item.reportedProgress || 0 }}%</text>
            </view>
          </view>
        </scroll-view>
        <text v-else class="section-tip">选择模具号、零件号及业务类型后显示对应工艺路线</text>
      </view>

      <view v-if="preScheduleOperations.length" class="form-item field-auto">
        <view class="between"><text class="label required">报工工序</text><text class="mini-link">{{ `${preScheduleOperations.length} 道工序` }}</text></view>
        <view class="ac-wrap">
          <input
            v-model="form.processName"
            class="input"
            placeholder="输入或下拉选择工序"
            placeholder-class="placeholder"
            confirm-type="search"
            @input="handleProcessInput"
            @focus="openProcessPanel"
            @blur="scheduleClosePanel('process')"
          />
          <view v-if="processPanelOpen" class="ac-panel">
            <scroll-view scroll-y class="ac-scroll">
              <view v-if="!visibleProcessOptions.length" class="ac-empty">没有匹配的工序</view>
              <view
                v-for="item in visibleProcessOptions"
                :key="item.value"
                class="ac-item"
                @click="pickProcess(item)"
              >
                <text class="ac-main">{{ item.label }}</text>
                <text v-if="item.subtitle" class="ac-sub">{{ item.subtitle }}</text>
              </view>
            </scroll-view>
          </view>
        </view>
      </view>

      <view class="form-item">
        <text class="label required">报工动作</text>
        <view class="report-type-grid">
          <view v-for="item in availableReportTypes" :key="item.value" :class="form.reportType === item.value ? 'report-type-chip report-type-chip-active' : 'report-type-chip'" @click="setReportType(item.value)">
            <text :class="form.reportType === item.value ? 'report-type-text report-type-text-active' : 'report-type-text'">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <view class="form-item">
        <text class="label">设备资源</text>
        <uni-data-select
          v-model="form.resource"
          :localdata="machineSelectOptions"
          placeholder="选择现场实际机台"
        />
      </view>
      <view v-if="form.autoReportPending" class="auto-report-tip">
        <text>{{ form.autoReportHint || '该工序等待数采自动报工，人工报工已锁定' }}</text>
        <button v-if="form.businessType === 'repair_modify'" class="mini-link" @click="verifyAcquisitionRepair">核实新模零件完工</button>
      </view>
      <view class="form-item field-auto">
        <text class="label">操作人员</text>
        <view class="ac-wrap">
          <input v-model="form.operator" class="input" placeholder="输入姓名或工号筛选"
            @focus="openWorkerPanel" @blur="scheduleClosePanel('worker')" />
          <view v-if="workerPanelOpen" class="ac-panel">
            <scroll-view scroll-y class="ac-scroll">
              <view v-if="!visibleWorkers.length" class="ac-empty">没有匹配的人员</view>
              <view v-for="worker in visibleWorkers" :key="worker.worker_code" class="ac-item"
                @click="form.operator = worker.worker_name; workerPanelOpen = false">
                <text class="ac-main">{{ worker.worker_name }}</text>
                <text class="ac-sub">{{ worker.worker_code }} · {{ worker.department }}</text>
              </view>
            </scroll-view>
          </view>
        </view>
      </view>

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

      <button v-if="form.orderRef && !isPreScheduleStage" class="mini-link" @click="openWorkException">报工异常上报</button>
      <text v-if="reportBlockingReason" class="form-error">{{ reportBlockingReason }}</text>
      <button class="primary-btn submit-btn" :disabled="saving || imageUploading || Boolean(reportBlockingReason)" @click="submitForm">{{ saving ? '提交中...' : '提交报工' }}</button>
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
  availableBusinessTypes: [],
  businessTypeAuto: '',
  processes: [],
  workOrders: [],
  stageHint: '',
  processId: null,
  newMoldCompleted: false,
  repairPrompt: ''
})

// 选图读码带入的工艺路线（工序代号，按图纸顺序）
const qrRouteCodes = ref([])

// ==================== 模具号 / 零件号 / 工序：可输入 + 实时模糊筛选 ====================
// 现场有时拿不到图纸二维码，需要手工输入模具号或零件号；下拉候选按关键字
// 由后端模糊匹配，同时本地对已拉取结果再过滤一次，保证输入时即时响应。
const moldOptions = ref([])
const workerPanelOpen = ref(false)
const workers = ref([])
const machineOptions = ref([])
const machineSelectOptions = computed(() => {
  const rows = machineOptions.value.map((item) => ({
    text: [item.code, item.label && item.label !== item.code ? item.label : ''].filter(Boolean).join(' / '),
    value: item.code
  }))
  if (form.resource && !rows.some((item) => item.value === form.resource)) {
    rows.unshift({ text: form.resource, value: form.resource })
  }
  return rows
})
const visibleWorkers = computed(() => filterOptionList(workers.value, form.operator, ['worker_name', 'worker_code', 'team_name']))
async function openWorkerPanel() {
  cancelPanelClose()
  workerPanelOpen.value = true
  if (!workers.value.length) {
    try { workers.value = await workReportApi.fetchReportWorkers() }
    catch (error) { toast.showErrorToast(error.message || '人员名单读取失败') }
  }
}
const moldKeyword = ref('')
const moldPanelOpen = ref(false)
const partOptions = ref([])
const partKeyword = ref('')
const partPanelOpen = ref(false)
const processKeyword = ref('')
const processPanelOpen = ref(false)

let moldSearchTimer = null
let partSearchTimer = null
let panelCloseTimer = null

const processOptions = computed(() =>
  preScheduleOperations.value.map((item, index) => {
    const label = item.processName || item.processLabel || ''
    const statusText = item.status === 'completed'
      ? '已完工'
      : Number(item.reportedProgress || 0) > 0
        ? `已报 ${item.reportedProgress}%`
        : ''
    return {
      value: `${label}-${index}`,
      label,
      subtitle: [item.processCode, statusText].filter(Boolean).join(' · '),
      row: item
    }
  }).filter((item) => hasText(item.label))
)

const visibleMoldOptions = computed(() => filterOptionList(moldOptions.value, moldKeyword.value, ['moldNo', 'projectNo', 'moldSubtitle']))
const visiblePartOptions = computed(() => filterOptionList(partOptions.value, partKeyword.value, ['partNo', 'partSubtitle']))
const visibleProcessOptions = computed(() => filterOptionList(processOptions.value, processKeyword.value, ['label', 'subtitle']))

function filterOptionList(list, keyword, fields) {
  const rows = Array.isArray(list) ? list : []
  const kw = trimText(keyword).toUpperCase()
  if (!kw) return rows
  return rows.filter((item) =>
    fields.some((field) => trimText(item[field]).toUpperCase().includes(kw))
  )
}

function mapMoldOption(row = {}) {
  const moldNo = trimText(row.mold_no ?? row.moldNo)
  const projectNo = trimText(row.project_no ?? row.projectNo)
  const flags = []
  if (Number(row.has_repair_modify ?? row.hasRepairModify) > 0) flags.push('有改模清单')
  if (Number(row.has_new_mold ?? row.hasNewMold) > 0) flags.push('有新模清单')
  const workOrderCount = Number(row.work_order_count ?? row.workOrderCount) || 0
  if (workOrderCount > 0) flags.push(`工单 ${workOrderCount}`)
  return {
    moldNo,
    projectNo,
    moldSubtitle: flags.join(' · ') || projectNo || ''
  }
}

function mapPartOption(row = {}) {
  const partNo = trimText(row.part_no ?? row.partNo)
  const partName = trimText(row.part_name ?? row.partName)
  const lineType = trimText(row.line_type ?? row.lineType).toLowerCase()
  const typeLabel = lineType === 'new' ? '新增' : lineType === 'modify' ? '改模' : ''
  return {
    partNo,
    partName,
    partSubtitle: [partName && partName !== partNo ? partName : '', typeLabel].filter(Boolean).join(' · ')
  }
}

let moldOptionsRequest = 0
let partOptionsRequest = 0
async function loadMoldOptions(keyword = '') {
  const requestId = ++moldOptionsRequest
  const businessType = form.businessType
  const res = await workReportApi.fetchMoldOptions({ keyword, businessType: form.businessType, limit: 200 })
  if (requestId !== moldOptionsRequest || businessType !== form.businessType || res?.code !== API_CODE_SUCCESS) return
  const rows = Array.isArray(res.data) ? res.data : []
  moldOptions.value = rows.map(mapMoldOption).filter((item) => hasText(item.moldNo))
}

async function loadPartOptions(keyword = '') {
  const requestId = ++partOptionsRequest
  const businessType = form.businessType
  const moldNo = trimText(form.moldCode)
  if (!moldNo) {
    partOptions.value = []
    return
  }
  const res = await workReportApi.fetchPartOptions({
    moldNo,
    keyword,
    businessType: trimText(form.businessType)
  })
  if (requestId !== partOptionsRequest || moldNo !== trimText(form.moldCode) || businessType !== form.businessType || res?.code !== API_CODE_SUCCESS) return
  const rows = Array.isArray(res.data) ? res.data : []
  partOptions.value = rows.map(mapPartOption).filter((item) => hasText(item.partNo))
}

function openMoldPanel() {
  cancelPanelClose()
  moldPanelOpen.value = true
  moldKeyword.value = trimText(form.moldCode)
  if (!moldOptions.value.length) loadMoldOptions('')
}

function openPartPanel() {
  cancelPanelClose()
  partPanelOpen.value = true
  partKeyword.value = trimText(form.partCode)
  const moldNo = trimText(form.moldCode)
  if (!partOptions.value.length && moldNo) loadPartOptions('')
}

function openProcessPanel() {
  cancelPanelClose()
  processPanelOpen.value = true
  processKeyword.value = trimText(form.processName)
}

function cancelPanelClose() {
  if (panelCloseTimer) {
    clearTimeout(panelCloseTimer)
    panelCloseTimer = null
  }
}

// 点击候选项前会先触发 input 的 blur，延迟关闭可避免候选列表被提前收起
function scheduleClosePanel(panel) {
  cancelPanelClose()
  panelCloseTimer = setTimeout(() => {
    if (panel === 'mold') moldPanelOpen.value = false
    if (panel === 'part') partPanelOpen.value = false
    if (panel === 'worker') workerPanelOpen.value = false
    if (panel === 'process') processPanelOpen.value = false
  }, 120)
}

function handleMoldInput(event) {
  const value = trimText(event?.detail?.value ?? form.moldCode)
  moldKeyword.value = value
  form.orderRef = ''; form.partCode = ''; form.processName = ''
  partOptions.value = []
  partOptionsRequest++
  qrRouteCodes.value = []
  resetScanContext()
  moldPanelOpen.value = true
  if (moldSearchTimer) clearTimeout(moldSearchTimer)
  moldSearchTimer = setTimeout(() => { loadMoldOptions(value) }, 300)
}

function handlePartInput(event) {
  const value = trimText(event?.detail?.value ?? form.partCode)
  partKeyword.value = value
  form.orderRef = ''; form.processName = ''
  resetScanContext()
  partPanelOpen.value = true
  if (partSearchTimer) clearTimeout(partSearchTimer)
  partSearchTimer = setTimeout(() => { loadPartOptions(value) }, 300)
}

function handleProcessInput(event) {
  processKeyword.value = trimText(event?.detail?.value ?? form.processName)
  form.orderRef = ''
  processPanelOpen.value = true
}

async function pickMold(item) {
  cancelPanelClose()
  moldPanelOpen.value = false
  const moldNo = trimText(item?.moldNo)
  if (!moldNo) return
  form.moldCode = moldNo
  // 换模具后，原先选的零件、工序和工单都不再适用
  form.partCode = ''
  form.processName = ''
  form.orderRef = ''
  form.operationName = ''
  form.operationStatus = ''
  form.operationplanStatus = ''
  partOptions.value = []
  resetScanContext()
  await loadPartOptions('')
  partPanelOpen.value = true
}

async function resolveManualPart() {
  if (!trimText(form.moldCode) || !trimText(form.partCode)) return
  await refreshScanContext({ useCurrentType: true })
  applyFirstPendingOperation()
}

async function pickPart(item) {
  cancelPanelClose()
  partPanelOpen.value = false
  const partNo = trimText(item?.partNo)
  if (!partNo) return
  form.partCode = partNo
  form.processName = ''
  form.orderRef = ''
  form.operationName = ''
  form.operationStatus = ''
  form.operationplanStatus = ''
  await refreshScanContext({ useCurrentType: true })
  applyFirstPendingOperation()
}

function pickProcess(item) {
  cancelPanelClose()
  processPanelOpen.value = false
  const label = trimText(item?.label)
  if (!label) return
  selectReportOperation(item.row)
}

// 业务类型锁定：已有正式工单（work_order）或已上传核算清单（cost_sheet）时，
// 类型由后端按 moldNo+partNo 自动匹配，匹配后不可手动切换；仅设计拆图（drawing）
// 阶段没有类型来源，允许手动选择新模/修模改模。
// 业务类型始终允许手动切换：图纸二维码不带类型，后端按「同模号是否上传过
// 改模核算清单」自动判定，现场也可以切到另一类型查对应的工单/工序。
const businessTypeLocked = computed(() => false)
const businessTypeLockTip = computed(() => {
  const auto = scanContext.businessTypeAuto
  if (!auto) return ''
  const available = scanContext.availableBusinessTypes || []
  if (available.length <= 1) return ''
  const label = businessTypeLabel(auto) || '新模'
  return `已按上传的核算清单自动判定为「${label}」，可手动切换`
})

// 是否处于排产前阶段（无正式工单，选图发起报工）
const isPreScheduleStage = computed(() => scanContext.stage === 'cost_sheet' || scanContext.stage === 'drawing')

// 排产前工序选项（无正式工单时，从工艺路线/历史报工构建）
const preScheduleOperations = computed(() => isPreScheduleStage.value
  ? buildPreScheduleOperations(scanContext.processes || [])
  : (scanContext.processes || []).filter(row => row.reference))

const availableReportTypes = computed(() => REPORT_TYPES)

const ACTIVE_OPERATION_STATUSES = ['confirmed', 'running', 'in_progress']
const FINISHED_OPERATION_STATUSES = ['completed', 'closed', 'pending_quality', 'canceled', 'cancelled']
const reportBlockingReason = computed(() => {
  if (!hasSelectedOrder.value) return ''
  const status = trimText(form.operationplanStatus || form.operationStatus).toLowerCase()
  if (form.autoReportPending) return form.autoReportHint || '该工序等待数采自动报工'
  if (form.isOutsourced) return '该工序为委外工序，请在委外流程中报工'
  if (FINISHED_OPERATION_STATUSES.includes(status)) return '该工序已完工，无需重复报工'
  if (form.reportType === 'start' && ACTIVE_OPERATION_STATUSES.includes(status)) return '当前工序已开工，无需重复开工'
  if (form.reportType === 'progress' && (!ACTIVE_OPERATION_STATUSES.includes(status) || !form.actualStart)) return '请先完成开工报工，再更新进度'
  if (form.reportType === 'complete' && !ACTIVE_OPERATION_STATUSES.includes(status)) return '只有执行中的工序可以完工报工'
  return ''
})

async function loadMachineOptions(processCode = '') {
  const res = await workReportApi.fetchMachineOptions(processCode)
  if (res?.code !== API_CODE_SUCCESS) {
    machineOptions.value = []
    return
  }
  machineOptions.value = Array.isArray(res.data) ? res.data : []
}

function businessTypeChipClass(value) {
  const base = businessTypeLocked.value ? 'business-type-chip business-type-chip-locked' : 'business-type-chip'
  return form.businessType === value ? `${base} business-type-chip-active` : base
}

function getCurrentUsername() {
  return trimText(userStore.userInfo.value?.nickName || userStore.userInfo.value?.nick_name || userStore.userInfo.value?.userName || userStore.userInfo.value?.username)
}

function syncImageUrls() { form.imageUrls = form.images.map((item) => item.path).join(',') }

// 工艺调整历史：跨工单查看模具主管的路线调整记录
function openAdjustmentHistory() {
  uni.navigateTo({
    url: '/pages/work-report/adjustment-history/index',
    fail: () => toast.showErrorToast('打开历史调整记录失败'),
  })
}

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
  scanContext.processId = null
  scanContext.newMoldCompleted = false
  scanContext.repairPrompt = ''
}

function applyOrderSnapshot(payload = {}) {
  if (!payload) return
  form.orderRef = trimText(payload.reference ?? payload.orderRef ?? payload.order_ref)
  form.workOrderNo = trimText(payload.workOrderNo ?? payload.gongdan_id ?? payload.order_no)
  form.operationName = trimText(payload.operationName ?? payload.operation_name)
  form.moldCode = trimText(payload.moldCode ?? payload.mold_code)
  form.partCode = trimText(payload.partCode ?? payload.part_code)
  form.processName = trimText(payload.processName ?? payload.process_name)
  form.operationplanStatus = trimText(payload.operationplanStatus ?? payload.operationplan_status)
  form.operationStatus = trimText(payload.operationStatus ?? payload.operation_status)
  form.actualStart = normalizeDateTimeText(payload.actualStart ?? payload.actual_start)
  form.reportedProgress = Number(payload.reportedProgress ?? payload.reported_progress ?? 0) || 0
  form.latestReportType = trimText(payload.latestReportType ?? payload.latest_report_type)
  form.autoReportPending = Boolean(payload.autoReportPending ?? payload.auto_report_pending)
  form.autoReportHint = trimText(payload.autoReportHint ?? payload.auto_report_hint)
  form.autoReportDevice = trimText(payload.autoReportDevice ?? payload.auto_report_device)
  form.isOutsourced = Boolean(payload.isOutsourced ?? payload.is_outsourced)
  form.scheduledResource = trimText(payload.scheduledResource ?? payload.scheduled_resource)
  form.planHours = payload.planHours ?? payload.plan_hours ?? ''
  form.quantity = payload.quantity ?? ''
  form.quantityCompleted = payload.quantityCompleted ?? payload.quantity_completed ?? ''
  form.startTime = normalizeDateTimeText(payload.startTime ?? payload.start_time)
  form.endTime = normalizeDateTimeText(payload.endTime ?? payload.end_time)
  form.progress = clampProgress(payload.progress ?? payload.reportedProgress ?? payload.reported_progress ?? form.progress ?? 0, form.reportType)
  form.resource = trimText(payload.resource) || form.scheduledResource
  form.operator = getCurrentUsername() || trimText(payload.operator)
  // 业务类型：有工单来源时自动匹配；无则保持手动选择
  const payloadBusinessType = trimText(payload.moldBusinessType ?? payload.mold_business_type ?? payload.businessType ?? payload.business_type)
  if (payloadBusinessType) form.businessType = payloadBusinessType
  if (form.orderRef) void loadMachineOptions(payload.processCode ?? payload.process_code ?? form.processName)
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
  // 已上传清单/正式路线是工序来源；扫码只负责自动填写，不覆盖业务路线。
  if (rows.length || scanContext.stage !== 'drawing') return rows.map(preScheduleOperationRow)
  if (!codes.length) return []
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

// 扫码进入后自动选中第一道尚未报完的工序，现场无需再点一次下拉
function applyFirstPendingOperation() {
  const rows = preScheduleOperations.value
  if (!rows.length) return
  const pending = rows.find(item => !['completed', 'closed'].includes(item.operationplanStatus || item.status)
    && Number(item.reportedProgress || 0) < 100) || rows[0]
  selectReportOperation(pending)
}

function selectReportOperation(row) {
  if (!isPreScheduleStage.value && row.reference) {
    applyOrderSnapshot({ ...row, partCode: scanContext.partNo, moldCode: scanContext.moldNo })
    const status = trimText(row.operationplanStatus ?? row.operationplan_status ?? row.status).toLowerCase()
    form.reportType = ACTIVE_OPERATION_STATUSES.includes(status) ? 'progress' : 'start'
    if (status === 'paused') form.reportType = 'start'
    syncReportTypeDefaults()
    void loadMachineOptions(row.processCode || row.processName || row.processLabel)
    return
  }
  form.orderRef = ''
  form.processName = row.processName || row.processLabel || ''
  form.operationStatus = row.status || 'proposed'
  form.reportedProgress = Number(row.reportedProgress) || 0
  form.progress = form.reportedProgress
  form.actualStart = normalizeDateTimeText(row.actualStart)
  form.reportType = row.status === 'confirmed' ? 'progress' : 'start'
  void loadMachineOptions(row.processCode || row.processName)
}

async function setBusinessType(value) {
  if (form.businessType === value) return
  form.businessType = value
  // 新模与修模改模对应不同工单/工序集：先清掉已选工序，再按新类型重拉上下文
  form.orderRef = ''
  form.operationName = ''
  form.processName = ''
  form.operationplanStatus = ''
  form.operationStatus = ''
  partOptions.value = []
  resetScanContext()
  void loadMoldOptions('')
  if (hasText(form.moldCode)) loadPartOptions('')
  if (!hasText(form.moldCode) || !hasText(form.partCode)) return
  await refreshScanContext({ useCurrentType: true })
  applyFirstPendingOperation()
}

let scanContextRequestId = 0
// useCurrentType=false 时由后端按「同模号是否上传过改模核算清单」自动判型；
// 切类型后传 true，让后端只返回该类型下的工单与工序。
async function refreshScanContext(options = {}) {
  const { useCurrentType = false } = options
  const moldNo = trimText(form.moldCode)
  const partNo = trimText(form.partCode)
  if (!moldNo || !partNo) {
    resetScanContext()
    return null
  }
  const params = { moldNo, partNo }
  const currentType = trimText(form.businessType)
  if (useCurrentType && currentType) params.businessType = currentType
  const requestId = ++scanContextRequestId
  try {
    const res = await workReportApi.fetchScanContext(params)
    if (requestId !== scanContextRequestId) return null
    if (res?.code !== API_CODE_SUCCESS) throw new Error(res?.message || '报工上下文读取失败')
    const data = res?.data || {}
    scanContext.stage = String(data.stage || 'work_order')
    scanContext.moldNo = String(data.moldNo || moldNo)
    scanContext.partNo = String(data.partNo || partNo)
    scanContext.moldBusinessType = String(data.moldBusinessType || '')
    scanContext.availableBusinessTypes = Array.isArray(data.availableBusinessTypes) ? data.availableBusinessTypes : []
    scanContext.businessTypeAuto = String(data.businessTypeAuto || '')
    scanContext.processes = Array.isArray(data.processes) ? data.processes : []
    scanContext.workOrders = Array.isArray(data.workOrders) ? data.workOrders : []
    scanContext.stageHint = String(data.stageHint || '')
    scanContext.processId = data.processId ?? null
    scanContext.newMoldCompleted = Boolean(data.newMoldCompleted)
    scanContext.repairPrompt = String(data.repairPrompt || '')
    const selectedFormalOperation = scanContext.processes.find((item) =>
      trimText(item.reference ?? item.orderRef ?? item.order_ref) === trimText(form.orderRef)
    )
    if (selectedFormalOperation) {
      applyOrderSnapshot({ ...selectedFormalOperation, partCode: scanContext.partNo, moldCode: scanContext.moldNo })
    }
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

function resetScanContext() {
  scanContextRequestId++
  scanContext.stage = 'drawing'
  scanContext.moldNo = ''
  scanContext.partNo = ''
  scanContext.moldBusinessType = ''
  scanContext.availableBusinessTypes = []
  scanContext.businessTypeAuto = ''
  scanContext.processes = []
  scanContext.workOrders = []
  scanContext.stageHint = ''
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
  if (reportBlockingReason.value) {
    toast.showToast(reportBlockingReason.value)
    return false
  }
  // 排产前报工（无工序节点）：必须有模具号、零件号、业务类型、工序
  if (!hasSelectedOrder.value) {
    if (scanContext.stage === 'work_order' || scanContext.moldNo !== form.moldCode || scanContext.partNo !== form.partCode) {
      toast.showToast('请从候选中选择当前零件及其工序'); return false
    }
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
  // 键必须含文件名：同一零件的多张图纸（不同文件名）要能各自独立选中/取消
  return `${file.drawingId || ''}|${file.moldCode || ''}|${file.partCode || ''}|${file.fileName || ''}`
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

/** 暂留图纸缩略图：优先 preview-file/{id}，目录来源走 part-file-preview 懒生成 PNG */
function drawingThumbUrl(drawing = {}) {
  const base = String(BASE_URL || '').replace(/\/$/, '')
  if (drawing.drawingId) {
    return `${base}/entrust/drawing/preview-file/${drawing.drawingId}`
  }
  // 目录扫描来源（无 drawingId，filePath 是服务器本地路径不能直接当 URL）：
  // 与后端选取接口一致，按「模具号+零件号」走懒生成缩略图接口。
  if (drawing.moldCode && drawing.partCode) {
    const query = `mold_code=${encodeURIComponent(drawing.moldCode)}&part_code=${encodeURIComponent(drawing.partCode)}`
    return `${base}/entrust/drawing/part-file-preview?${query}`
  }
  return ''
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
  let qrIdentityMismatch = false
  if (first?.moldCode && first?.partCode) {
    try {
      const res = await workReportApi.readDrawingQrContent({ mold_code: first.moldCode, part_code: first.partCode })
      const qr = res?.data || {}
      if (qr?.reason === 'drawing_qr_identity_mismatch') {
        qrIdentityMismatch = true
        uni.showModal({
          title: '图纸二维码不一致',
          content: qr.message || '二维码与所选模具、零件不一致，请核对源图二维码',
          showCancel: false
        })
      }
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
  } else if (!qrIdentityMismatch && (moldChanged || partChanged)) {
    toast.showSuccessToast(`已选取图纸 ${first.partCode || ''}，模具号/零件号已带入`)
  } else if (!qrIdentityMismatch) {
    toast.showSuccessToast(`已选取 ${reservedDrawings.value.length} 份图纸`)
  }

  // 匹配业务类型（scan-context），并把排产前工序选项带出来
  if (form.moldCode && form.partCode) {
    await refreshScanContext()
  }
}

function previewDrawing(index) {
  const drawing = reservedDrawings.value[index]
  if (!drawing) return
  // 图纸放大预览改为内嵌 H5 页渲染原始 DXF（web-view），不再用 uni.previewImage 显示 PNG。
  const moldCode = trimText(drawing.moldCode || form.moldCode)
  const partCode = trimText(drawing.partCode || form.partCode)
  if (!moldCode || !partCode) {
    toast.showErrorToast('缺少模具号/零件号，无法预览图纸')
    return
  }
  uni.navigateTo({
    url: `/pages/work-report/drawing-preview/index?mold_code=${encodeURIComponent(moldCode)}&part_code=${encodeURIComponent(partCode)}`
  })
}

function openWorkException() {
  const context = { operation: form.orderRef, order: form.workOrderNo, part: form.partCode, device: form.scheduledResource || form.resource }
  const query = Object.entries(context).map(([key, value]) => key + '=' + encodeURIComponent(value || '')).join('&')
  uni.navigateTo({ url: '/pages/scheduling/planning/exception/index?' + query })
}

async function verifyAcquisitionRepair() {
  const payload = { order_ref: trimText(form.orderRef), report_type: 'start' }
  const first = await workReportApi.save(payload)
  if (!first.data?.confirmationRequired) {
    toast.showToast(first.message || first.data?.message || '当前无需人工核实')
    return
  }
  const confirmed = await new Promise(resolve => uni.showModal({
    title: '核实新模零件完工', content: first.data.message, confirmText: '已核实', cancelText: '返回',
    success: result => resolve(result.confirm), fail: () => resolve(false)
  }))
  if (!confirmed) return
  const receipt = await workReportApi.save({ ...payload, repair_confirmation: first.data.repairConfirmation })
  if (receipt.code === API_CODE_SUCCESS && receipt.data?.confirmationOnly) {
    toast.showSuccessToast(receipt.data.message || '已记录核实，等待数采报工')
    return
  }
  toast.showToast(receipt.message || receipt.data?.message || '核实失败')
}

async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    // 排产前报工：无正式工单（无工序节点，或 scan-context 判定为核算清单/设计拆图阶段）
    const preSchedule = !hasSelectedOrder.value || isPreScheduleStage.value
    const send = preSchedule ? workReportApi.createPreScheduleReport : workReportApi.save
    const payload = preSchedule ? buildPreSchedulePayload() : buildPayload()
    let res = await send(payload)
    if (res.data?.confirmationRequired) {
      const confirmed = await new Promise(resolve => uni.showModal({
        title: '核实新模零件完工', content: res.data.message, confirmText: '已核实',
        cancelText: '返回', success: result => resolve(result.confirm), fail: () => resolve(false)
      }))
      if (!confirmed) return
      res = await send({ ...payload, repair_confirmation: res.data.repairConfirmation })
      if (res.data?.confirmationRequired) throw new Error(res.data.message)
    }
    if (res.code === API_CODE_SUCCESS) {
      toast.showSuccessToast(res.data?.confirmationOnly ? res.data.message :
        (preSchedule ? '排产前报工已提交，转正后自动回填工单' : '报工提交成功'))
      const selectedProcess = form.processName
      await refreshScanContext({ useCurrentType: true })
      const current = preScheduleOperations.value.find(item => item.processName === selectedProcess)
      if (current) selectReportOperation(current)
      else applyFirstPendingOperation()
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
  const scanMold = trimText(options?.moldNo)
  const scanPart = trimText(options?.partNo)
  const scanRoute = trimText(options?.route)
  const fromScan = String(options?.from || '') === 'scan' || Boolean(scanMold || scanPart)
  // 排产前报工（选图发起）或图纸二维码扫码进入：清空已选工序，按带入参数重新开始
  if (options?.mode === 'preschedule' || fromScan) {
    prescheduleMode.value = true
    clearSelectedOrder()
    Object.assign(form, createDefaultForm(getCurrentUsername()))
    if (fromScan) {
      if (scanMold) form.moldCode = scanMold
      if (scanPart) form.partCode = scanPart
      // 图纸二维码里的工艺代号按图纸顺序带入，工序下拉据此排列
      if (scanRoute) qrRouteCodes.value = parseRouteCodes(scanRoute)
      // 每次扫码都重新检测：同模号已上传改模核算清单则自动判为「修模改模」，
      // 只上传过新模清单则为「新模」；判定结果由后端返回，现场仍可手动切换。
      form.businessType = ''
      form.operator = getCurrentUsername()
      if (form.moldCode && form.partCode) {
        await refreshScanContext()
        if (!hasText(form.businessType)) form.businessType = 'new_mold'
        applyFirstPendingOperation()
        // 扫的是新模图纸，但同零件的新模已完工入库、且存在改模工单时，
        // 明确提示本次要按「修模改模」报工，避免现场以为新模漏报。
        if (hasText(scanContext.repairPrompt)) {
          uni.showModal({
            title: '提示',
            content: scanContext.repairPrompt,
            showCancel: false,
            confirmText: '去报工'
          })
        }
      } else {
        form.businessType = 'new_mold'
      }
    }
  } else {
    prescheduleMode.value = false
    hydrateFromStorage()
  }
  loaded.value = true
  // 预取模具号候选：现场手输时能立刻看到模糊匹配结果，不必等第一次输入
  loadMoldOptions('')
})

onShow(() => {
  if (!loaded.value) return
  void loadMoldOptions('')
  if (form.moldCode && form.partCode) void refreshScanContext({ useCurrentType: true })
})
</script>

<style scoped>
.route-scroll { width: 100%; white-space: nowrap; }
.route-list { display: inline-flex; gap: 14rpx; padding: 10rpx 0; }
.route-step { display: flex; flex-direction: column; gap: 8rpx; padding: 18rpx; border: 2rpx solid var(--app-border); border-radius: 12rpx; font-size: 25rpx; }
.route-step-selected { border-color: #2f7df6; background: #eef5ff; }
.route-step-status { font-size: 22rpx; color: var(--app-text-muted); }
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
.head-actions { display: flex; align-items: center; gap: 12rpx; flex-shrink: 0; }
.head-btn { width: auto; margin: 0; padding: 0 22rpx; font-size: 24rpx; min-height: 68rpx; }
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

/* 可输入 + 下拉候选：现场手输模具号/零件号/工序时实时模糊筛选 */
.field-auto { position: relative; }
.ac-wrap { position: relative; }
.ac-panel {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(100% + 8rpx);
  z-index: 30;
  background: var(--app-surface);
  border: 2rpx solid var(--app-border);
  border-radius: 20rpx;
  box-shadow: 0 12rpx 32rpx rgba(15, 23, 42, 0.16);
  overflow: hidden;
}
.ac-scroll { max-height: 420rpx; }
.ac-item {
  padding: 20rpx 24rpx;
  border-bottom: 2rpx solid var(--app-border);
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.ac-item:last-child { border-bottom: none; }
.ac-main { font-size: 28rpx; font-weight: 600; color: var(--app-text); }
.ac-sub { font-size: 22rpx; color: var(--app-text-secondary); }
.ac-empty { padding: 28rpx 24rpx; font-size: 24rpx; color: var(--app-text-muted); text-align: center; }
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
.auto-report-tip {
  margin: 8rpx 0 20rpx;
  padding: 18rpx 20rpx;
  border-radius: 14rpx;
  color: #166534;
  background: #f0fdf4;
  border: 2rpx solid #bbf7d0;
  font-size: 24rpx;
}
.auto-report-tip .mini-link {
  margin-top: 12rpx;
}
.form-error {
  display: block;
  margin: 12rpx 0;
  color: #b45309;
  font-size: 24rpx;
}
</style>
