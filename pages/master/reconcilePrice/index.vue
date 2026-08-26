<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      :auto="false"
      :fixed="false"
      :hide-empty-view="true"
      @query="load"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">{{ title }}</text>
              <text class="page-subtitle">{{ pageSubtitle }}</text>
            </view>
            <view class="summary-badge">
              <text>{{ total }}</text>
              <text>条</text>
            </view>
          </view>
          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              :placeholder="placeholder"
              cancel-button="none"
              @confirm="reload"
              @clear="reload"
            />
          </view>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="empty-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无{{ title }}数据</text>
        <text class="empty-desc">可调整搜索条件后重试</text>
      </view>

      <view class="list">
        <template v-if="isConfigMode">
          <view v-for="(item, index) in rows" :key="item.id || index" class="card config-card">
            <view class="card-head">
              <view class="card-main">
                <text class="card-title">{{ displayText(item.partnerName, '通用配置') }}</text>
                <text class="card-subtitle">{{ displayText(item.configName || item.configCode) }} · {{ bizTypeText(item.bizType) }}</text>
              </view>
              <text :class="statusClass(item)">{{ statusText(item) }}</text>
            </view>

            <view class="config-grid">
              <view class="config-item">
                <text>自动生成</text>
                <text>{{ enabledText(item.autoGenerateEnabled) }}</text>
              </view>
              <view class="config-item">
                <text>允许抹零</text>
                <text>{{ enabledFlag(item.roundingEnabled) ? '10元以内' : '不允许' }}</text>
              </view>
              <view class="config-item wide">
                <text>执行计划</text>
                <text>{{ scheduleText(item) }}</text>
              </view>
              <view class="config-item">
                <text>对账范围</text>
                <text>{{ scopeText(item.reconcileScopeType) }}</text>
              </view>
              <view class="config-item">
                <text>触发方式</text>
                <text>{{ triggerText(item.triggerMode) }}</text>
              </view>
            </view>

            <view v-if="hasText(item.lastError)" class="error-box">
              <text>最近执行失败：{{ trimText(item.lastError) }}</text>
            </view>
            <text v-else-if="hasText(item.remark)" class="remark">{{ trimText(item.remark) }}</text>

            <view class="card-foot">
              <text class="foot-text">{{ formalConfig(item) ? displayText(item.configCode) : '历史配置仅供读取' }}</text>
              <view v-if="canEdit && formalConfig(item)" class="card-actions">
                <button class="action-btn soft" @click="openEdit(item)">编辑</button>
                <button
                  class="action-btn"
                  :class="item.effectiveStatus === 'active' ? 'warning' : 'success-action'"
                  :disabled="togglingId === item.id"
                  @click="confirmToggle(item)"
                >
                  {{ togglingId === item.id ? '处理中' : item.effectiveStatus === 'active' ? '停用' : '启用' }}
                </button>
              </view>
            </view>
          </view>
        </template>

        <template v-else>
          <view v-for="(item, index) in rows" :key="item.id || index" class="card">
            <view class="card-head">
              <view class="card-main">
                <text class="card-title">{{ primary(item) }}</text>
                <text class="card-subtitle">{{ secondary(item) }}</text>
              </view>
              <text :class="statusClass(item)">{{ statusText(item) }}</text>
            </view>
            <view class="generic-grid">
              <view v-for="field in fields" :key="field.key">
                <text>{{ field.label }}</text>
                <text>{{ value(item, field.key) }}</text>
              </view>
            </view>
            <text v-if="remark(item)" class="remark">{{ remark(item) }}</text>
          </view>
        </template>
        <view class="page-bottom-space"></view>
      </view>
    </z-paging>

    <button v-if="isConfigMode && canAdd" class="add-fab" @click="openAdd">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">按供应商或加工方维护自动对账计划与抹零策略</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">配置名称</text>
            <uni-easyinput v-model="form.configName" placeholder="请输入配置名称" :input-border="false" :styles="inputStyles" />
          </view>

          <view class="field-block">
            <text class="label required">业务类型</text>
            <uni-data-checkbox
              v-model="form.bizType"
              mode="button"
              :localdata="bizTypeOptions"
              selected-color="#2563eb"
              @change="handleBizTypeChange"
            />
          </view>

          <view class="field-block">
            <text :class="enabledFlag(form.autoGenerateEnabled) ? 'label required' : 'label'">供应商/加工方</text>
            <button class="selector-button" @click="openPartnerSelector">
              <view>
                <text>{{ displayText(form.partnerName, '请选择供应商或加工方') }}</text>
                <text v-if="hasText(form.partnerCode)">{{ trimText(form.partnerCode) }}</text>
              </view>
              <uni-icons type="right" size="17" color="#94a3b8" />
            </button>
          </view>

          <view class="switch-row">
            <view>
              <text class="switch-title">自动生成对账单</text>
              <text class="switch-desc">生成后仍按后台审批流程流转</text>
            </view>
            <switch :checked="enabledFlag(form.autoGenerateEnabled)" color="#2563eb" @change="handleAutoGenerateChange" />
          </view>

          <view class="field-block">
            <text class="label required">对账范围</text>
            <uni-data-checkbox
              v-model="form.reconcileScopeType"
              mode="button"
              :localdata="scopeOptions"
              selected-color="#2563eb"
              @change="handleScopeChange"
            />
          </view>

          <view class="field-block">
            <text class="label required">触发方式</text>
            <uni-data-checkbox
              v-model="form.triggerMode"
              mode="button"
              :localdata="triggerOptions"
              selected-color="#2563eb"
            />
          </view>

          <view v-if="dateScheduleEnabled" class="schedule-fields">
            <view class="field-block">
              <text class="label required">每月执行日</text>
              <picker mode="selector" :range="executeDayLabels" :value="executeDayIndex" @change="handleExecuteDayChange">
                <view class="picker-button">{{ form.executeDay ? `每月 ${form.executeDay} 日` : '请选择执行日' }}</view>
              </picker>
            </view>
            <view class="field-block">
              <text class="label required">执行时间</text>
              <picker mode="time" :value="timePickerValue" @change="handleExecuteTimeChange">
                <view class="picker-button">{{ form.executeTime ? trimText(form.executeTime).slice(0, 5) : '请选择执行时间' }}</view>
              </picker>
            </view>
            <view class="field-block">
              <text class="label required">时区</text>
              <uni-easyinput v-model="form.timezone" placeholder="例如 Asia/Shanghai" :input-border="false" :styles="inputStyles" />
              <text class="field-tip">使用 IANA 时区名称，国内业务建议 Asia/Shanghai</text>
            </view>
          </view>

          <view class="switch-row rounding-row">
            <view>
              <text class="switch-title">允许抹零</text>
              <text class="switch-desc">扣款后金额向下取到 10 元整数倍，最多抹零 10 元以内</text>
            </view>
            <switch :checked="enabledFlag(form.roundingEnabled)" color="#16a34a" @change="handleRoundingChange" />
          </view>

          <view class="field-block">
            <text class="label">备注</text>
            <uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" />
          </view>

          <view v-if="editingId && (hasText(form.lastRunAt) || hasText(form.lastSuccessScopeKey) || hasText(form.lastError))" class="runtime-box">
            <text>最近运行：{{ displayText(form.lastRunAt) }}</text>
            <text>最近成功范围：{{ displayText(form.lastSuccessScopeKey) }}</text>
            <text :class="hasText(form.lastError) ? 'runtime-error' : ''">最近错误：{{ displayText(form.lastError) }}</text>
          </view>

          <view v-if="formError" class="form-error">
            <text>{{ formError }}</text>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="form-button ghost" :disabled="submitting" @click="closeForm">取消</button>
          <button class="form-button primary" :disabled="submitting" @click="submitForm">
            {{ submitting ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="partnerPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel selector-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">选择供应商/加工方</text>
            <text class="popup-subtitle">自动生成必须绑定一个具体对账单位</text>
          </view>
          <button class="popup-close" @click="closePartnerSelector">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <uni-search-bar v-model="partnerKeyword" class="selector-search" radius="18" placeholder="搜索名称或编码" cancel-button="none" />
        <scroll-view scroll-y class="selector-scroll">
          <button v-if="!enabledFlag(form.autoGenerateEnabled)" class="selector-row" @click="clearPartner">
            <view>
              <text>通用配置</text>
              <text>不绑定具体伙伴</text>
            </view>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </button>
          <button v-for="item in filteredPartners" :key="item.id" class="selector-row" @click="selectPartner(item)">
            <view>
              <text>{{ displayText(item.partnerName) }}</text>
              <text>{{ displayText(item.partnerCode, '未维护编码') }}</text>
            </view>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </button>
          <view v-if="!partnersLoading && !filteredPartners.length" class="selector-empty">
            <text>暂无可选供应商或加工方</text>
          </view>
          <view v-if="partnersLoading" class="selector-empty">
            <text>正在加载...</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { reconcilePriceApi as api } from '../api/master/reconcilePrice'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { API_CODE_SUCCESS } from '../constants/app'

const FORMAL_BIZ_TYPES = ['material', 'hardware', 'part_outsource', 'process_outsource']
const PAGE_SIZE = 20
const paging = ref(null)
const formPopup = ref(null)
const partnerPopup = ref(null)
const rows = ref([])
const total = ref(0)
const loaded = ref(false)
const initialized = ref(false)
const keyword = ref('')
const type = ref('approval')
const submitting = ref(false)
const togglingId = ref(null)
const editingId = ref(null)
const formError = ref('')
const partnerKeyword = ref('')
const partnerOptions = ref([])
const partnersLoading = ref(false)
const optionData = ref({ bizTypes: [], sourceOrderTypes: [], priceSourceTypes: [] })
const toast = useToast()

const configs = {
  approval: {
    title: '价格审批',
    subtitle: '查看采购价格调整和审批状态',
    permission: 'purchase:priceApproval:list',
    placeholder: '物料或供应商',
    fields: [['价格类型', 'priceType'], ['操作类型', 'actionType'], ['调整前', 'beforePrice'], ['调整后', 'afterPrice']],
  },
  config: {
    title: '供应商对账配置',
    subtitle: '维护伙伴对账日期、触发方式和抹零策略',
    permission: 'master:supplierReconciliationConfig:list',
    placeholder: '供应商/加工方',
    fields: [],
  },
  outsource: {
    title: '委外价格本',
    subtitle: '查看委外零件与工序价格',
    permission: 'master:outsourcePrice:list',
    placeholder: '供应商/模具/零件',
    fields: [['模具', 'moldNo'], ['零件', 'partNo'], ['工序', 'processName'], ['单价', 'unitPrice']],
  },
}

const current = computed(() => configs[type.value])
const title = computed(() => current.value.title)
const pageSubtitle = computed(() => current.value.subtitle)
const placeholder = computed(() => current.value.placeholder)
const fields = computed(() => current.value.fields.map(([label, key]) => ({ label, key })))
const isConfigMode = computed(() => type.value === 'config')
const canAdd = computed(() => hasAnyPermission(['master:supplierReconciliationConfig:add']))
const canEdit = computed(() => hasAnyPermission(['master:supplierReconciliationConfig:edit']))
const formTitle = computed(() => editingId.value ? '编辑供应商对账配置' : '新增供应商对账配置')
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const executeDayLabels = Array.from({ length: 31 }, (_, index) => `${index + 1} 日`)
const executeDayIndex = computed(() => Math.max(0, Number(form.executeDay || 1) - 1))
const timePickerValue = computed(() => trimText(form.executeTime || '09:00').slice(0, 5))
const dateScheduleEnabled = computed(() => enabledFlag(form.autoGenerateEnabled) && form.reconcileScopeType === 'partner_month')

const fallbackBizTypes = [
  { text: '原材', value: 'material' },
  { text: '五金', value: 'hardware' },
  { text: '零件委外', value: 'part_outsource' },
  { text: '工序委外', value: 'process_outsource' },
]
const bizTypeOptions = computed(() => {
  const source = optionData.value.bizTypes || []
  return source.length ? source.map((item) => ({ text: item.label || item.text, value: item.value })) : fallbackBizTypes
})
const scopeOptions = computed(() => {
  const result = [{ text: '按月度日期', value: 'partner_month' }]
  if (isOutsourceBizType(form.bizType)) result.push({ text: '按组装事件', value: 'mold_batch' })
  return result
})
const triggerOptions = computed(() => form.reconcileScopeType === 'mold_batch'
  ? [
      { text: '正在组装时触发', value: 'assembly_in_progress' },
      { text: '组装完成时触发', value: 'assembly_completed' },
    ]
  : [{ text: '每月定时触发', value: 'monthly_manual' }])
const filteredPartners = computed(() => {
  const query = trimText(partnerKeyword.value).toLowerCase()
  return partnerOptions.value.filter((item) => !query || `${item.partnerName} ${item.partnerCode}`.toLowerCase().includes(query))
})

const form = reactive(defaultForm())

function defaultForm() {
  return {
    id: undefined,
    configName: '原材对账',
    bizType: 'material',
    sourceOrderType: 'purchase_order',
    partnerId: undefined,
    partnerCode: '',
    partnerName: '',
    materialCategory: '',
    priceSourceType: 'order_price',
    currency: 'CNY',
    taxRate: 13,
    taxIncluded: 1,
    qtyTolerance: 0,
    quantityTolerance: 0.000001,
    amountTolerance: 0,
    priceTolerance: 0,
    priceToleranceRate: 0,
    autoPassEnabled: 0,
    roundingEnabled: 0,
    reconcileScopeType: 'partner_month',
    triggerMode: 'monthly_manual',
    allowSupplemental: 1,
    statementTemplateCode: 'default',
    templateVersion: 'reconcile-workbook-v2',
    autoGenerateEnabled: 0,
    executeDay: null,
    executeTime: null,
    timezone: null,
    effectiveStatus: 'active',
    priority: 100,
    remark: '',
    rules: [],
    unitConversions: [],
    lastRunAt: null,
    lastSuccessScopeKey: null,
    lastError: null,
  }
}

function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function enabledFlag(value) { return value === true || Number(value) === 1 }
function enabledText(value) { return enabledFlag(value) ? '已启用' : '未启用' }
function value(row, key) { return displayText(row?.[key]) }
function dataOf(response) { return response?.data ?? response ?? {} }
function formalConfig(row) { return FORMAL_BIZ_TYPES.includes(trimText(row?.bizType)) }
function isOutsourceBizType(value) { return ['part_outsource', 'process_outsource'].includes(trimText(value)) }

function primary(row) {
  return type.value === 'approval' ? displayText(row.materialName || row.materialNo) : displayText(row.partnerName)
}
function secondary(row) {
  return type.value === 'approval'
    ? displayText(row.supplierName)
    : [row.priceCode, row.partName].filter(Boolean).join(' · ') || '-'
}
function statusText(row) {
  const status = trimText(row.status || row.effectiveStatus || row.approvalStatus)
  return ({ active: '启用', inactive: '停用', approved: '已通过', pending: '待处理', rejected: '已驳回' })[status] || status || '-'
}
function statusClass(row) {
  const status = trimText(row.status || row.effectiveStatus || row.approvalStatus)
  return ['active', 'approved'].includes(status) ? 'status success' : 'status'
}
function remark(row) { return row.applyReason || row.remark || '' }
function bizTypeText(value) {
  const option = bizTypeOptions.value.find((item) => item.value === value)
  return option?.text || ({ steel: '原材（历史）', outsource: '委外（历史）' })[value] || displayText(value, '历史业务')
}
function scopeText(value) { return value === 'mold_batch' ? '按组装事件' : value === 'partner_month' ? '按月度日期' : displayText(value) }
function triggerText(value) {
  return ({
    monthly_manual: '每月定时触发',
    assembly_in_progress: '正在组装时触发',
    assembly_completed: '组装完成时触发',
  })[value] || displayText(value)
}
function scheduleText(row = {}) {
  if (!enabledFlag(row.autoGenerateEnabled)) return '未启用'
  if (row.reconcileScopeType === 'mold_batch') return triggerText(row.triggerMode)
  const day = row.executeDay ? `每月 ${row.executeDay} 日` : '日期未配置'
  const time = hasText(row.executeTime) ? trimText(row.executeTime).slice(0, 8) : '时间未配置'
  return `${day} ${time}（${displayText(row.timezone, '时区未配置')}）`
}

function buildQuery(pageNum, pageSize) {
  const query = { pageNum, pageSize }
  const search = trimText(keyword.value)
  if (search) query[type.value === 'approval' ? 'materialName' : 'partnerName'] = search
  return query
}

async function load(pageNum = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    paging.value?.completeByTotal?.([], 0)
    return
  }
  const method = type.value === 'approval' ? 'approvals' : type.value === 'config' ? 'configs' : 'outsource'
  const response = await api[method](buildQuery(pageNum, pageSize))
  loaded.value = true
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message)
    paging.value?.completeByError?.(response.message)
    return
  }
  const sourceRows = Array.isArray(response.rows) ? response.rows : []
  const pageRows = isConfigMode.value ? sourceRows.map(normalizeConfig) : sourceRows
  total.value = Number(response.total ?? pageRows.length) || 0
  paging.value?.completeByTotal?.(pageRows, total.value)
}

function reload() { paging.value?.reload?.(true) }
function resetForm() {
  Object.assign(form, defaultForm())
  editingId.value = null
  formError.value = ''
}

async function loadConfigMetadata() {
  const [optionsResponse, partnersResponse] = await Promise.all([api.configOptions(), api.partners()])
  if (optionsResponse.code === API_CODE_SUCCESS) {
    optionData.value = { ...optionData.value, ...dataOf(optionsResponse) }
  } else {
    toast.showErrorToast(optionsResponse.message)
  }
  if (partnersResponse.code === API_CODE_SUCCESS) {
    const source = partnersResponse.rows || partnersResponse.data?.rows || partnersResponse.data || []
    partnerOptions.value = (Array.isArray(source) ? source : []).map(normalizePartner)
  } else {
    toast.showErrorToast(partnersResponse.message)
  }
}

function normalizePartner(item = {}) {
  return {
    id: item.id,
    partnerCode: item.partnerCode ?? item.partner_code ?? '',
    partnerName: item.partnerName ?? item.partner_name ?? '',
  }
}

function normalizeConfig(item = {}) {
  const value = { ...item }
  const aliases = {
    configName: 'config_name',
    bizType: 'biz_type',
    sourceOrderType: 'source_order_type',
    partnerId: 'partner_id',
    partnerCode: 'partner_code',
    partnerName: 'partner_name',
    materialCategory: 'material_category',
    priceSourceType: 'price_source_type',
    taxRate: 'tax_rate',
    taxIncluded: 'tax_included',
    qtyTolerance: 'qty_tolerance',
    quantityTolerance: 'quantity_tolerance',
    amountTolerance: 'amount_tolerance',
    priceTolerance: 'price_tolerance',
    priceToleranceRate: 'price_tolerance_rate',
    autoPassEnabled: 'auto_pass_enabled',
    roundingEnabled: 'rounding_enabled',
    reconcileScopeType: 'reconcile_scope_type',
    triggerMode: 'trigger_mode',
    allowSupplemental: 'allow_supplemental',
    statementTemplateCode: 'statement_template_code',
    templateVersion: 'template_version',
    autoGenerateEnabled: 'auto_generate_enabled',
    executeDay: 'execute_day',
    executeTime: 'execute_time',
    unitConversions: 'unit_conversions',
    lastRunAt: 'last_run_at',
    lastSuccessScopeKey: 'last_success_scope_key',
    lastError: 'last_error',
    effectiveStatus: 'effective_status',
  }
  Object.keys(aliases).forEach((key) => {
    if (value[key] === undefined && value[aliases[key]] !== undefined) value[key] = value[aliases[key]]
    delete value[aliases[key]]
  })
  return value
}

function openAdd() {
  resetForm()
  formPopup.value?.open?.('bottom')
}

async function openEdit(row = {}) {
  if (!row.id || !formalConfig(row)) return
  resetForm()
  editingId.value = row.id
  uni.showLoading({ title: '加载中...', mask: true })
  try {
    const response = await api.config(row.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message)
      return
    }
    const detail = normalizeConfig(dataOf(response))
    Object.assign(form, defaultForm(), detail)
    form.id = row.id
    normalizeScheduleFields()
    formPopup.value?.open?.('bottom')
  } finally {
    uni.hideLoading()
  }
}

function closeForm() {
  if (!submitting.value) formPopup.value?.close?.()
}

async function ensurePartners() {
  if (partnerOptions.value.length || partnersLoading.value) return
  partnersLoading.value = true
  try {
    const response = await api.partners()
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message)
      return
    }
    const source = response.rows || response.data?.rows || response.data || []
    partnerOptions.value = (Array.isArray(source) ? source : []).map(normalizePartner)
  } finally {
    partnersLoading.value = false
  }
}

async function openPartnerSelector() {
  partnerKeyword.value = ''
  await ensurePartners()
  partnerPopup.value?.open?.('bottom')
}
function closePartnerSelector() { partnerPopup.value?.close?.() }
function selectPartner(item = {}) {
  form.partnerId = item.id
  form.partnerCode = item.partnerCode
  form.partnerName = item.partnerName
  formError.value = ''
  closePartnerSelector()
}
function clearPartner() {
  form.partnerId = undefined
  form.partnerCode = ''
  form.partnerName = ''
  closePartnerSelector()
}

function eventValue(event) { return event?.detail?.value ?? event }
function handleBizTypeChange(event) {
  const next = trimText(eventValue(event) || form.bizType)
  if (next) form.bizType = next
  const isOutsource = isOutsourceBizType(form.bizType)
  form.sourceOrderType = isOutsource ? 'outsource_order' : 'purchase_order'
  form.priceSourceType = isOutsource ? 'outsource_process_price' : 'order_price'
  if (!isOutsource && form.reconcileScopeType === 'mold_batch') {
    form.reconcileScopeType = 'partner_month'
  }
  if (!editingId.value) {
    form.configName = ({
      material: '原材对账',
      hardware: '五金对账',
      part_outsource: '零件委外对账',
      process_outsource: '工序委外对账',
    })[form.bizType] || '对账配置'
  }
  normalizeScheduleFields()
}

function handleAutoGenerateChange(event) {
  form.autoGenerateEnabled = event?.detail?.value ? 1 : 0
  if (enabledFlag(form.autoGenerateEnabled) && form.reconcileScopeType === 'partner_month') {
    form.executeDay = Number(form.executeDay) || 1
    form.executeTime = hasText(form.executeTime) ? trimText(form.executeTime) : '09:00:00'
    form.timezone = hasText(form.timezone) ? trimText(form.timezone) : 'Asia/Shanghai'
  } else if (!enabledFlag(form.autoGenerateEnabled)) {
    form.executeDay = null
    form.executeTime = null
    form.timezone = null
  }
  formError.value = ''
}

function handleScopeChange(event) {
  const next = trimText(eventValue(event) || form.reconcileScopeType)
  form.reconcileScopeType = next === 'mold_batch' && isOutsourceBizType(form.bizType) ? 'mold_batch' : 'partner_month'
  normalizeScheduleFields()
}

function normalizeScheduleFields() {
  const legalTriggers = form.reconcileScopeType === 'mold_batch'
    ? ['assembly_in_progress', 'assembly_completed']
    : ['monthly_manual']
  if (!legalTriggers.includes(form.triggerMode)) form.triggerMode = legalTriggers[0]
  if (form.reconcileScopeType === 'mold_batch') {
    form.executeDay = null
    form.executeTime = null
    form.timezone = null
  } else if (enabledFlag(form.autoGenerateEnabled)) {
    form.executeDay = Number(form.executeDay) || 1
    form.executeTime = hasText(form.executeTime) ? trimText(form.executeTime) : '09:00:00'
    form.timezone = hasText(form.timezone) ? trimText(form.timezone) : 'Asia/Shanghai'
  }
}

function handleExecuteDayChange(event) { form.executeDay = Number(event?.detail?.value ?? 0) + 1 }
function handleExecuteTimeChange(event) { form.executeTime = `${event?.detail?.value || '09:00'}:00` }
function handleRoundingChange(event) { form.roundingEnabled = event?.detail?.value ? 1 : 0 }

function validateForm() {
  const name = trimText(form.configName)
  if (!name) return '请输入配置名称'
  if (!FORMAL_BIZ_TYPES.includes(trimText(form.bizType))) return '请选择有效的业务类型'
  if (!['partner_month', 'mold_batch'].includes(trimText(form.reconcileScopeType))) return '请选择对账范围'
  const legalTriggers = form.reconcileScopeType === 'mold_batch'
    ? ['assembly_in_progress', 'assembly_completed']
    : ['monthly_manual']
  if (!legalTriggers.includes(trimText(form.triggerMode))) return '请选择与对账范围匹配的触发方式'
  if (enabledFlag(form.autoGenerateEnabled) && !Number(form.partnerId)) return '启用自动生成时必须选择具体供应商或加工方'
  if (dateScheduleEnabled.value) {
    const day = Number(form.executeDay)
    if (!Number.isInteger(day) || day < 1 || day > 31) return '执行日期必须为 1 至 31 日'
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(trimText(form.executeTime))) return '请选择有效的执行时间'
    if (!hasText(form.timezone) || trimText(form.timezone).length > 64) return '请输入有效的 IANA 时区名称'
  }
  return ''
}

function buildPayload() {
  const payload = { ...form }
  payload.id = editingId.value || form.id
  payload.configName = trimText(form.configName)
  payload.partnerId = form.partnerId ? Number(form.partnerId) : null
  payload.partnerCode = trimText(form.partnerCode) || null
  payload.partnerName = trimText(form.partnerName) || null
  payload.autoGenerateEnabled = enabledFlag(form.autoGenerateEnabled) ? 1 : 0
  payload.roundingEnabled = enabledFlag(form.roundingEnabled) ? 1 : 0
  payload.executeDay = dateScheduleEnabled.value ? Number(form.executeDay) : null
  payload.executeTime = dateScheduleEnabled.value ? trimText(form.executeTime) : null
  payload.timezone = dateScheduleEnabled.value ? trimText(form.timezone) : null
  payload.quantityTolerance = Number(form.quantityTolerance) > 0 ? Number(form.quantityTolerance) : 0.000001
  delete payload.lastRunAt
  delete payload.lastSuccessScopeKey
  delete payload.lastError
  if (!payload.id) delete payload.id
  return payload
}

async function submitForm() {
  formError.value = validateForm()
  if (formError.value) {
    toast.showToast(formError.value)
    return
  }
  submitting.value = true
  try {
    const response = editingId.value ? await api.updateConfig(buildPayload()) : await api.addConfig(buildPayload())
    if (response.code !== API_CODE_SUCCESS) {
      formError.value = response.message || '保存供应商对账配置失败'
      toast.showErrorToast(formError.value)
      return
    }
    toast.showSuccessToast(editingId.value ? '供应商对账配置已修改' : '供应商对账配置已新增')
    formPopup.value?.close?.()
    reload()
  } finally {
    submitting.value = false
  }
}

function confirmToggle(row = {}) {
  if (!row.id || togglingId.value || !formalConfig(row)) return
  const nextStatus = row.effectiveStatus === 'active' ? 'inactive' : 'active'
  const action = nextStatus === 'active' ? '启用' : '停用'
  uni.showModal({
    title: `${action}对账配置`,
    content: `确认${action}“${displayText(row.partnerName, row.configName)}”的对账配置吗？`,
    confirmText: action,
    success: async (result) => {
      if (!result.confirm) return
      togglingId.value = row.id
      try {
        const response = await api.toggleConfig(row.id, nextStatus)
        if (response.code !== API_CODE_SUCCESS) {
          toast.showErrorToast(response.message)
          return
        }
        toast.showSuccessToast(`对账配置已${action}`)
        reload()
      } finally {
        togglingId.value = null
      }
    },
  })
}

onLoad(async (options = {}) => {
  type.value = configs[options.type] ? options.type : 'approval'
  uni.setNavigationBarTitle({ title: title.value })
  initialized.value = await authGuard([current.value.permission])
  if (!initialized.value) return
  if (isConfigMode.value) await loadConfigMetadata()
  reload()
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; }
.page-paging { height:100%; min-height:0; }
.top-panel { padding:20rpx 24rpx 8rpx; }
.summary-card,.card { background:#fff; border:2rpx solid #dbe5f1; border-radius:18rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:22rpx 24rpx; display:flex; align-items:center; gap:18rpx; }
.summary-main,.card-main,.popup-title-wrap { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:34rpx; line-height:1.3; font-weight:900; }
.page-subtitle { display:block; margin-top:7rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.summary-badge { width:86rpx; height:86rpx; border-radius:18rpx; flex-shrink:0; display:flex; flex-direction:column; align-items:center; justify-content:center; background:#eff6ff; color:#2563eb; }
.summary-badge text:first-child { font-size:30rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:5rpx; font-size:20rpx; font-weight:800; }
.query-toolbar { margin-top:14rpx; }
.search-bar,.selector-search { padding:0 !important; }
.search-bar :deep(.uni-searchbar),.selector-search :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box),.selector-search :deep(.uni-searchbar__box) { height:74rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.list { padding:0 24rpx; }
.card { margin-bottom:16rpx; padding:22rpx; }
.card-head,.card-foot,.card-actions,.popup-head,.form-actions,.switch-row,.selector-row { display:flex; }
.card-head { align-items:flex-start; gap:14rpx; }
.card-title,.card-subtitle { display:block; }
.card-title { color:#0f172a; font-size:28rpx; line-height:1.35; font-weight:900; word-break:break-all; }
.card-subtitle { margin-top:7rpx; color:#64748b; font-size:22rpx; line-height:1.4; word-break:break-all; }
.status { flex-shrink:0; min-width:76rpx; height:44rpx; padding:0 12rpx; border-radius:10rpx; background:#fff7ed; color:#c2410c; line-height:44rpx; text-align:center; font-size:21rpx; font-weight:800; box-sizing:border-box; }
.status.success { background:#f0fdf4; color:#16a34a; }
.generic-grid,.config-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; margin-top:16rpx; }
.generic-grid view,.config-item { min-width:0; padding:13rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #eef2f7; box-sizing:border-box; }
.generic-grid text,.config-item text { display:block; color:#64748b; font-size:20rpx; }
.generic-grid text+text,.config-item text+text { margin-top:6rpx; color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:800; word-break:break-all; }
.config-item.wide { grid-column:1 / -1; }
.remark { display:block; margin-top:14rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.error-box,.form-error { margin-top:14rpx; padding:14rpx 16rpx; border-radius:12rpx; background:#fef2f2; border:2rpx solid #fecaca; color:#b91c1c; font-size:22rpx; line-height:1.45; }
.card-foot { align-items:center; justify-content:space-between; gap:12rpx; margin-top:18rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { flex-shrink:0; align-items:center; gap:10rpx; }
button::after { border:0; }
.action-btn,.add-fab,.popup-close,.selector-button,.form-button,.selector-row { margin:0; border:0; box-sizing:border-box; }
.action-btn { min-width:88rpx; height:58rpx; padding:0 14rpx; border-radius:12rpx; font-size:22rpx; font-weight:900; line-height:58rpx; }
.action-btn.soft { background:#eff6ff; color:#2563eb; }
.action-btn.warning { background:#fff7ed; color:#c2410c; }
.action-btn.success-action { background:#ecfdf5; color:#15803d; }
.action-btn[disabled] { opacity:.55; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { display:block; margin-top:16rpx; color:#334155; font-size:28rpx; font-weight:900; }
.empty-desc { display:block; margin-top:8rpx; color:#94a3b8; font-size:22rpx; }
.page-bottom-space { height:118rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 34rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.popup-panel { max-height:90vh; padding:26rpx 24rpx calc(28rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; box-sizing:border-box; }
.form-panel,.selector-panel { min-height:74vh; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:20rpx; }
.popup-title { display:block; color:#0f172a; font-size:31rpx; line-height:1.3; font-weight:900; }
.popup-subtitle { display:block; margin-top:7rpx; color:#64748b; font-size:22rpx; line-height:1.4; }
.popup-close { width:56rpx; height:56rpx; padding:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.form-scroll { height:calc(74vh - 170rpx); }
.selector-scroll { height:55vh; }
.field-block { margin-top:18rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.selector-button,.picker-button { width:100%; min-height:76rpx; padding:0 18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#0f172a; box-sizing:border-box; }
.selector-button { display:flex; align-items:center; justify-content:space-between; gap:14rpx; text-align:left; }
.selector-button view { flex:1; min-width:0; }
.selector-button text:first-child { display:block; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-button text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; }
.picker-button { display:flex; align-items:center; font-size:24rpx; font-weight:800; }
.field-tip { display:block; margin-top:8rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.switch-row { margin-top:20rpx; padding:18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #e2e8f0; align-items:center; justify-content:space-between; gap:20rpx; }
.switch-row view { flex:1; min-width:0; }
.switch-title,.switch-desc { display:block; }
.switch-title { color:#0f172a; font-size:25rpx; font-weight:900; }
.switch-desc { margin-top:7rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.rounding-row { background:#f0fdf4; border-color:#bbf7d0; }
.runtime-box { margin-top:20rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e2e8f0; }
.runtime-box text { display:block; margin-top:7rpx; color:#475569; font-size:21rpx; line-height:1.4; word-break:break-all; }
.runtime-box text:first-child { margin-top:0; }
.runtime-box .runtime-error { color:#b91c1c; }
.form-actions { gap:14rpx; margin-top:20rpx; }
.form-button { flex:1; height:72rpx; padding:0; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.form-button.ghost { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.form-button.primary { background:#2563eb; color:#fff; }
.form-button[disabled] { opacity:.58; }
.selector-search { margin-bottom:12rpx; }
.selector-row { width:100%; min-height:86rpx; padding:12rpx 4rpx; background:#fff; border-bottom:2rpx solid #eef2f7; align-items:center; justify-content:space-between; gap:14rpx; text-align:left; }
.selector-row view { flex:1; min-width:0; }
.selector-row text:first-child { display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-row text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-empty { min-height:180rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:23rpx; font-weight:800; }
</style>
