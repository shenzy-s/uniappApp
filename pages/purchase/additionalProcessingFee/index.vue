<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="feeRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryFees"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-band">
            <view class="summary-main">
              <text class="page-title">额外加工费</text>
              <text class="page-subtitle">按图纸加工说明关键字维护额外加工项目和单价</text>
            </view>
            <view class="summary-count">
              <text>{{ total || feeRows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索加工说明或计价说明"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button v-if="canAdd" class="add-btn" @click="openAddForm">
              <uni-icons type="plusempty" size="18" color="#ffffff" />
              <text>新增</text>
            </button>
          </view>

          <view class="list-head">
            <text class="section-title">加工费规则</text>
            <text class="section-tip">共 {{ total }} 项</text>
          </view>
        </view>
      </template>

      <view v-if="loaded && !feeRows.length" class="empty-state">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无额外加工费</text>
        <text class="empty-desc">请调整搜索关键字后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="fee-list">
        <view v-for="(item, index) in feeRows" :key="feeKey(item, index)" class="fee-card">
          <view class="fee-head">
            <view class="fee-main">
              <text class="keyword-text">{{ displayText(item.processKeyword) }}</text>
              <text class="pricing-note">{{ displayText(item.pricingNote, '暂无计价说明') }}</text>
            </view>
            <view :class="statusClass(item)">
              <text>{{ combinedStatusText(item) }}</text>
            </view>
          </view>

          <view class="metric-row">
            <view class="price-metric">
              <text class="metric-label">单价（元）</text>
              <text class="price-value">{{ money(item.unitPrice) }}</text>
            </view>
            <view class="mode-metric">
              <text class="metric-label">计费模式</text>
              <text class="metric-value">{{ chargeModeText(item.chargeMode) }}</text>
            </view>
          </view>

          <view class="detail-grid">
            <view class="detail-item">
              <text class="detail-label">规格区间</text>
              <text class="detail-value">{{ intervalText(item) }}</text>
            </view>
            <view class="detail-item">
              <text class="detail-label">强制供应商</text>
              <text class="detail-value">{{ supplierText(item) }}</text>
            </view>
            <view class="detail-item">
              <text class="detail-label">审批状态</text>
              <text class="detail-value">{{ approvalStatusText(item.approvalStatus) }}</text>
            </view>
            <view class="detail-item">
              <text class="detail-label">有效期</text>
              <text class="detail-value">{{ validityText(item) }}</text>
            </view>
          </view>

          <view v-if="hasText(item.sourceReference)" class="supplement-line">
            <text>协议来源</text>
            <text>{{ trimText(item.sourceReference) }}</text>
          </view>
          <view v-if="hasText(item.remark)" class="remark-box">
            <text>{{ trimText(item.remark) }}</text>
          </view>

          <view v-if="canEdit || canRemove" class="card-actions">
            <button v-if="canEdit" class="ghost-btn action-btn" @click="openEditForm(item)">编辑</button>
            <button v-if="canRemove" class="danger-btn action-btn" @click="confirmRemove(item)">删除</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space" />
    </z-paging>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view class="popup-heading">
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">字段与电脑端额外加工费保持一致</text>
          </view>
          <button class="icon-btn" :disabled="saving" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="field-label required">加工说明关键字</text>
            <input
              v-model="form.processKeyword"
              class="input"
              maxlength="100"
              placeholder="例如：沉头、槽、侧面孔、攻牙"
              placeholder-class="placeholder"
            />
            <text class="field-hint">系统按该关键字匹配图纸中的加工说明</text>
          </view>

          <view class="field-row">
            <view class="field-block">
              <text class="field-label required">单价（元）</text>
              <input v-model="form.unitPriceText" class="input" type="digit" placeholder="0.00" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="field-label">排序</text>
              <input v-model="form.sortOrderText" class="input" type="number" placeholder="0" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-block">
            <text class="field-label">计价说明</text>
            <input v-model="form.pricingNote" class="input" maxlength="200" placeholder="选填" placeholder-class="placeholder" />
          </view>

          <view class="field-block">
            <text class="field-label">计费模式</text>
            <uni-data-checkbox
              v-model="form.chargeMode"
              mode="button"
              :localdata="chargeModeOptions"
              selected-color="#2563eb"
            />
          </view>

          <template v-if="isHeightMode">
            <view class="field-block">
              <text class="field-label">规格字段</text>
              <view class="readonly-box">喷漆计价高度</view>
            </view>
            <view class="field-row">
              <view class="field-block">
                <text class="field-label required">高度下限</text>
                <input v-model="form.dimensionMinText" class="input" type="digit" placeholder="不包含" placeholder-class="placeholder" />
              </view>
              <view class="field-block">
                <text class="field-label required">高度上限</text>
                <input v-model="form.dimensionMaxText" class="input" type="digit" placeholder="包含" placeholder-class="placeholder" />
              </view>
            </view>
            <text class="interval-hint">计价区间：下限 ＜ 高度 ≤ 上限</text>

            <view class="field-block">
              <text class="field-label required">强制供应商</text>
              <view class="picker-box" @click="openSupplierPicker">
                <text :class="form.supplierId ? '' : 'placeholder'">{{ selectedSupplierText }}</text>
                <uni-icons type="right" size="16" color="#94a3b8" />
              </view>
            </view>
          </template>

          <view class="field-block">
            <text class="field-label">生效状态</text>
            <uni-data-checkbox
              v-model="form.effectiveStatus"
              mode="button"
              :localdata="effectiveStatusOptions"
              selected-color="#2563eb"
            />
          </view>

          <view class="field-block">
            <text class="field-label">审批状态</text>
            <uni-data-checkbox
              v-model="form.approvalStatus"
              mode="button"
              :localdata="approvalStatusOptions"
              selected-color="#2563eb"
            />
          </view>

          <view class="field-block">
            <text class="field-label">生效日期</text>
            <uni-datetime-picker v-model="form.effectiveDate" type="datetime" :hide-second="false" :clear-icon="true" />
          </view>

          <view class="field-block">
            <text class="field-label">失效日期</text>
            <uni-datetime-picker v-model="form.expireDate" type="datetime" :hide-second="false" :clear-icon="true" />
          </view>

          <view class="field-block">
            <text class="field-label">协议来源</text>
            <input v-model="form.sourceReference" class="input" maxlength="200" placeholder="选填" placeholder-class="placeholder" />
          </view>

          <view class="field-block">
            <text class="field-label">备注</text>
            <textarea v-model="form.remark" class="textarea" maxlength="500" placeholder="选填" placeholder-class="placeholder" />
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="saving" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="supplierPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel option-panel">
        <view class="popup-head">
          <view class="popup-heading">
            <text class="popup-title">选择强制供应商</text>
            <text class="popup-subtitle">ERP 中已启用的供应商</text>
          </view>
          <button class="icon-btn" @click="closeSupplierPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="option-scroll">
          <view v-if="supplierLoading" class="option-state">正在加载供应商...</view>
          <view v-else-if="!supplierOptions.length" class="option-state">暂无可选供应商</view>
          <view
            v-for="item in supplierOptions"
            :key="item.id"
            :class="supplierOptionClass(item.id)"
            @click="selectSupplier(item)"
          >
            <view class="option-main">
              <text class="option-name">{{ displayText(item.partnerName) }}</text>
              <text class="option-desc">{{ displayText(item.partnerCode, '无编码') }}</text>
            </view>
            <uni-icons v-if="isSelectedSupplier(item.id)" type="checkmarkempty" size="22" color="#2563eb" />
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="clearSupplier">清空</button>
          <button class="primary-btn action-btn" @click="closeSupplierPicker">确定</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { additionalProcessingFeeApi } from '../api/purchase/additionalProcessingFee'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['purchase:additionalProcessingFee:list']

const toast = useToast()
const paging = ref(null)
const formPopup = ref(null)
const supplierPopup = ref(null)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const saving = ref(false)
const supplierLoading = ref(false)
const feeRows = ref([])
const total = ref(0)
const supplierOptions = ref([])

const queryForm = reactive({ keyword: '' })
const form = reactive(newForm())

const chargeModeOptions = [
  { text: '按加工数量', value: 'per_count' },
  { text: '按高度区间每件', value: 'height_interval_per_piece' },
]
const effectiveStatusOptions = [
  { text: '有效', value: 'active' },
  { text: '停用', value: 'inactive' },
]
const approvalStatusOptions = [
  { text: '已审批', value: 'approved' },
  { text: '草稿', value: 'draft' },
  { text: '已驳回', value: 'rejected' },
]

const canAdd = computed(() => hasAnyPermission(['purchase:additionalProcessingFee:add']))
const canEdit = computed(() => hasAnyPermission(['purchase:additionalProcessingFee:edit']))
const canRemove = computed(() => hasAnyPermission(['purchase:additionalProcessingFee:remove']))
const formTitle = computed(() => form.id ? '修改额外加工费' : '新增额外加工费')
const isHeightMode = computed(() => form.chargeMode === 'height_interval_per_piece')
const selectedSupplierText = computed(() => {
  if (!form.supplierId) return '请选择供应商'
  const option = supplierOptions.value.find((item) => String(item.id) === String(form.supplierId))
  const name = option?.partnerName || form.supplierName
  const code = option?.partnerCode || form.supplierCode
  return name ? `${name}${code ? `（${code}）` : ''}` : `供应商 #${form.supplierId}`
})

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  return trimText(value) || fallback
}

function numberValue(value) {
  if (value === '' || value === null || value === undefined) return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function money(value) {
  const parsed = numberValue(value)
  return parsed === null ? '0.00' : parsed.toFixed(2)
}

function dateInputValue(value) {
  const text = trimText(value)
  if (!text) return ''
  return text.replace('T', ' ').replace(/Z$/, '').slice(0, 19)
}

function datePayloadValue(value) {
  const text = trimText(value)
  return text ? text.replace(' ', 'T') : null
}

function dateDisplayText(value, fallback) {
  const text = dateInputValue(value)
  return text ? text.slice(0, 16) : fallback
}

function newForm() {
  return {
    id: null,
    processKeyword: '',
    unitPriceText: '0.00',
    pricingNote: '',
    ruleScope: 'attached_order',
    chargeMode: 'per_count',
    dimensionField: 'paint_height',
    dimensionMinText: '',
    dimensionMaxText: '',
    supplierId: null,
    supplierCode: '',
    supplierName: '',
    effectiveStatus: 'active',
    approvalStatus: 'approved',
    effectiveDate: '',
    expireDate: '',
    sourceReference: '',
    sortOrderText: '0',
    remark: '',
  }
}

function normalizeRow(row = {}) {
  return {
    ...row,
    id: row.id,
    processKeyword: row.processKeyword ?? row.process_keyword,
    unitPrice: row.unitPrice ?? row.unit_price,
    pricingNote: row.pricingNote ?? row.pricing_note,
    ruleScope: row.ruleScope ?? row.rule_scope ?? 'attached_order',
    chargeMode: row.chargeMode ?? row.charge_mode ?? 'per_count',
    dimensionField: row.dimensionField ?? row.dimension_field,
    dimensionMin: row.dimensionMin ?? row.dimension_min,
    dimensionMax: row.dimensionMax ?? row.dimension_max,
    dimensionMinInclusive: row.dimensionMinInclusive ?? row.dimension_min_inclusive ?? 0,
    dimensionMaxInclusive: row.dimensionMaxInclusive ?? row.dimension_max_inclusive ?? 1,
    supplierId: row.supplierId ?? row.supplier_id,
    supplierCode: row.supplierCode ?? row.supplier_code,
    supplierName: row.supplierName ?? row.supplier_name,
    effectiveStatus: row.effectiveStatus ?? row.effective_status ?? 'active',
    approvalStatus: row.approvalStatus ?? row.approval_status ?? 'approved',
    effectiveDate: row.effectiveDate ?? row.effective_date,
    expireDate: row.expireDate ?? row.expire_date,
    sourceReference: row.sourceReference ?? row.source_reference,
    sortOrder: row.sortOrder ?? row.sort_order ?? 0,
    remark: row.remark,
  }
}

function normalizeSupplier(row = {}) {
  return {
    id: row.id ?? row.ID,
    partnerCode: row.partnerCode ?? row.partner_code,
    partnerName: row.partnerName ?? row.partner_name,
  }
}

function feeKey(item, index) {
  return item?.id || `${item?.processKeyword || 'fee'}-${index}`
}

function chargeModeText(value) {
  return value === 'height_interval_per_piece' ? '高度区间/件' : '按数量'
}

function approvalStatusText(value) {
  if (value === 'draft') return '草稿'
  if (value === 'rejected') return '已驳回'
  return '已审批'
}

function combinedStatusText(item = {}) {
  return item.effectiveStatus === 'active' && item.approvalStatus === 'approved' ? '有效已审批' : '未生效'
}

function statusClass(item = {}) {
  return item.effectiveStatus === 'active' && item.approvalStatus === 'approved'
    ? 'status-pill status-success'
    : 'status-pill status-muted'
}

function intervalText(item = {}) {
  if (item.chargeMode !== 'height_interval_per_piece') return '-'
  const left = Number(item.dimensionMinInclusive) ? '[' : '('
  const right = Number(item.dimensionMaxInclusive) ? ']' : ')'
  return `${left}${displayText(item.dimensionMin)}，${displayText(item.dimensionMax)}${right}`
}

function supplierText(item = {}) {
  if (!item.supplierId) return '-'
  const option = supplierOptions.value.find((supplier) => String(supplier.id) === String(item.supplierId))
  const name = option?.partnerName || item.supplierName
  const code = option?.partnerCode || item.supplierCode
  if (name) return `${name}${code ? `（${code}）` : ''}`
  return code || `#${item.supplierId}`
}

function validityText(item = {}) {
  const start = dateDisplayText(item.effectiveDate, '立即生效')
  const end = dateDisplayText(item.expireDate, '长期有效')
  return `${start} 至 ${end}`
}

function resetForm(payload = {}) {
  Object.assign(form, newForm(), payload)
}

async function queryFees(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await additionalProcessingFeeApi.list({
      keyword: trimText(queryForm.keyword) || undefined,
      pageNum: pageNo,
      pageSize,
    })
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载额外加工费失败')
      toast.showErrorToast(response.message || '加载额外加工费失败')
      return
    }
    const sourceRows = response.rows || response.data?.rows || []
    const rows = (Array.isArray(sourceRows) ? sourceRows : []).map(normalizeRow)
    total.value = Number(response.total ?? response.data?.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载额外加工费失败')
    toast.showErrorToast(error?.message || '加载额外加工费失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  feeRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  feeRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryFees()
}

function handleSearch() {
  refreshList()
}

async function loadSupplierOptions(force = false) {
  if (supplierLoading.value || (!force && supplierOptions.value.length)) return
  supplierLoading.value = true
  try {
    const response = await additionalProcessingFeeApi.listSupplierOptions()
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载供应商失败')
      return
    }
    const rows = response.data?.rows || response.data || response.rows || []
    supplierOptions.value = (Array.isArray(rows) ? rows : []).map(normalizeSupplier).filter((item) => item.id)
  } finally {
    supplierLoading.value = false
  }
}

function openAddForm() {
  resetForm()
  formPopup.value?.open?.('bottom')
}

function openEditForm(item = {}) {
  const row = normalizeRow(item)
  resetForm({
    id: row.id,
    processKeyword: row.processKeyword || '',
    unitPriceText: String(row.unitPrice ?? '0.00'),
    pricingNote: row.pricingNote || '',
    ruleScope: row.ruleScope || 'attached_order',
    chargeMode: row.chargeMode || 'per_count',
    dimensionField: row.dimensionField || 'paint_height',
    dimensionMinText: row.dimensionMin == null ? '' : String(row.dimensionMin),
    dimensionMaxText: row.dimensionMax == null ? '' : String(row.dimensionMax),
    supplierId: row.supplierId || null,
    supplierCode: row.supplierCode || '',
    supplierName: row.supplierName || '',
    effectiveStatus: row.effectiveStatus || 'active',
    approvalStatus: row.approvalStatus || 'approved',
    effectiveDate: dateInputValue(row.effectiveDate),
    expireDate: dateInputValue(row.expireDate),
    sourceReference: row.sourceReference || '',
    sortOrderText: String(row.sortOrder ?? 0),
    remark: row.remark || '',
  })
  if (isHeightMode.value) loadSupplierOptions()
  formPopup.value?.open?.('bottom')
}

function closeForm() {
  if (saving.value) return
  formPopup.value?.close?.()
}

function openSupplierPicker() {
  loadSupplierOptions()
  supplierPopup.value?.open?.('bottom')
}

function closeSupplierPicker() {
  supplierPopup.value?.close?.()
}

function isSelectedSupplier(id) {
  return String(form.supplierId || '') === String(id || '')
}

function supplierOptionClass(id) {
  return isSelectedSupplier(id) ? 'option-card active' : 'option-card'
}

function selectSupplier(item = {}) {
  form.supplierId = item.id || null
  form.supplierCode = item.partnerCode || ''
  form.supplierName = item.partnerName || ''
}

function clearSupplier() {
  form.supplierId = null
  form.supplierCode = ''
  form.supplierName = ''
}

function validateForm() {
  if (!hasText(form.processKeyword)) {
    toast.showToast('请输入加工说明关键字')
    return false
  }
  const unitPrice = numberValue(form.unitPriceText)
  if (unitPrice === null || unitPrice < 0 || unitPrice > 9999999999.99) {
    toast.showToast('请输入有效单价')
    return false
  }
  const sortOrder = numberValue(form.sortOrderText)
  if (sortOrder === null || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) {
    toast.showToast('排序必须是 0 至 9999 的整数')
    return false
  }
  if (isHeightMode.value) {
    const minimum = numberValue(form.dimensionMinText)
    const maximum = numberValue(form.dimensionMaxText)
    if (minimum === null || maximum === null || minimum < 0 || maximum <= minimum) {
      toast.showToast('请维护有效且递增的高度区间')
      return false
    }
    if (!form.supplierId) {
      toast.showToast('请选择强制供应商')
      return false
    }
  }
  const effectiveTime = form.effectiveDate ? new Date(datePayloadValue(form.effectiveDate)).getTime() : null
  const expireTime = form.expireDate ? new Date(datePayloadValue(form.expireDate)).getTime() : null
  if (effectiveTime !== null && expireTime !== null && expireTime < effectiveTime) {
    toast.showToast('失效日期不能早于生效日期')
    return false
  }
  return true
}

function buildPayload() {
  const heightMode = isHeightMode.value
  return {
    processKeyword: trimText(form.processKeyword),
    unitPrice: numberValue(form.unitPriceText),
    pricingNote: trimText(form.pricingNote) || null,
    ruleScope: form.ruleScope || 'attached_order',
    chargeMode: form.chargeMode || 'per_count',
    dimensionField: heightMode ? 'paint_height' : null,
    dimensionMin: heightMode ? numberValue(form.dimensionMinText) : null,
    dimensionMax: heightMode ? numberValue(form.dimensionMaxText) : null,
    dimensionMinInclusive: 0,
    dimensionMaxInclusive: 1,
    supplierId: heightMode ? form.supplierId : null,
    effectiveStatus: form.effectiveStatus || 'active',
    approvalStatus: form.approvalStatus || 'approved',
    effectiveDate: datePayloadValue(form.effectiveDate),
    expireDate: datePayloadValue(form.expireDate),
    sourceReference: trimText(form.sourceReference) || null,
    sortOrder: numberValue(form.sortOrderText) ?? 0,
    remark: trimText(form.remark) || null,
  }
}

async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    const payload = buildPayload()
    const response = form.id
      ? await additionalProcessingFeeApi.update(form.id, payload)
      : await additionalProcessingFeeApi.add(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存额外加工费失败')
      return
    }
    toast.showSuccessToast(form.id ? '修改成功' : '新增成功')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    saving.value = false
  }
}

function confirmRemove(item = {}) {
  if (!item.id) return
  uni.showModal({
    title: '删除额外加工费',
    content: `确定删除“${displayText(item.processKeyword)}”这条额外加工费吗？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (result) => {
      if (!result.confirm) return
      const response = await additionalProcessingFeeApi.remove(item.id)
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除额外加工费失败')
        return
      }
      toast.showSuccessToast('删除成功')
      refreshList()
    },
  })
}

async function initPage() {
  const authorized = await authGuard(ACCESS_PERMISSIONS)
  if (!authorized) return
  initialized.value = true
  await nextTick()
  refreshList()
  loadSupplierOptions()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; }
.page-paging { height:100%; min-height:0; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-band { display:flex; align-items:center; justify-content:space-between; gap:18rpx; padding:24rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; }
.summary-main,.fee-main,.popup-heading,.option-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:38rpx; font-weight:900; line-height:1.3; }
.page-subtitle,.pricing-note,.empty-desc,.popup-subtitle,.option-desc { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.summary-count { flex:0 0 92rpx; height:92rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; border-radius:18rpx; background:#fff7ed; color:#c2410c; }
.summary-count text:first-child { font-size:31rpx; font-weight:900; line-height:1; }
.summary-count text:last-child { margin-top:5rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.fee-head,.metric-row,.detail-grid,.supplement-line,.card-actions,.popup-head,.field-row,.picker-box,.form-actions,.option-card { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.add-btn,.ghost-btn,.primary-btn,.danger-btn,.icon-btn { margin:0; padding:0; border:0; }
.add-btn { flex:0 0 148rpx; height:76rpx; display:flex; align-items:center; justify-content:center; gap:8rpx; border-radius:16rpx; background:#2563eb; color:#fff; font-size:25rpx; font-weight:900; }
.list-head { align-items:center; justify-content:space-between; margin-top:20rpx; padding:0 2rpx; }
.section-title { color:#0f172a; font-size:31rpx; font-weight:900; }
.section-tip { color:#64748b; font-size:23rpx; }
.fee-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.fee-card { padding:22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; box-shadow:0 8rpx 24rpx rgba(15,23,42,.04); }
.fee-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.keyword-text,.popup-title,.empty-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.35; word-break:break-all; }
.status-pill { flex-shrink:0; min-width:108rpx; min-height:46rpx; padding:0 13rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; border-radius:999rpx; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; white-space:nowrap; }
.status-success { border-color:#bbf7d0; background:#ecfdf5; color:#15803d; }
.status-muted { border-color:#e2e8f0; background:#f1f5f9; color:#64748b; }
.metric-row { gap:12rpx; margin-top:18rpx; }
.price-metric,.mode-metric { min-width:0; padding:16rpx; border:2rpx solid #edf2f7; border-radius:14rpx; background:#f8fafc; box-sizing:border-box; }
.price-metric { flex:0 0 42%; border-color:#fed7aa; background:#fff7ed; }
.mode-metric { flex:1; }
.metric-label,.detail-label { display:block; color:#64748b; font-size:21rpx; }
.price-value,.metric-value { display:block; margin-top:7rpx; color:#0f172a; font-size:27rpx; font-weight:900; line-height:1.25; }
.price-value { color:#c2410c; font-variant-numeric:tabular-nums; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx 18rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.detail-item { min-width:0; }
.detail-value { display:block; margin-top:6rpx; color:#334155; font-size:23rpx; line-height:1.4; word-break:break-all; }
.supplement-line { align-items:flex-start; gap:14rpx; margin-top:14rpx; padding:13rpx 15rpx; border-radius:12rpx; background:#f8fafc; color:#475569; font-size:22rpx; line-height:1.45; }
.supplement-line text:first-child { flex-shrink:0; color:#64748b; }
.supplement-line text:last-child { min-width:0; word-break:break-all; }
.remark-box { margin-top:12rpx; padding:14rpx; border-radius:12rpx; background:#fffbeb; color:#92400e; font-size:23rpx; line-height:1.45; word-break:break-all; }
.card-actions,.form-actions { gap:14rpx; }
.card-actions { justify-content:flex-end; margin-top:18rpx; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; display:flex; align-items:center; justify-content:center; border-radius:14rpx; font-size:25rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.danger-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.action-btn { flex:1; }
.card-actions .action-btn { flex:0 0 150rpx; }
button[disabled] { opacity:.58; }
.empty-state { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:22rpx 22rpx 0 0; background:#fff; box-sizing:border-box; }
.form-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.icon-btn { flex:0 0 58rpx; width:58rpx; height:58rpx; min-height:0; display:flex; align-items:center; justify-content:center; border-radius:50%; background:#f8fafc; }
.form-scroll { max-height:66vh; }
.field-block { margin-top:22rpx; }
.field-row { gap:14rpx; }
.field-row .field-block { flex:1; min-width:0; }
.field-label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.field-label.required::after { content:' *'; color:#dc2626; }
.input,.textarea,.readonly-box,.picker-box { width:100%; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; box-sizing:border-box; color:#0f172a; font-size:25rpx; }
.input { height:76rpx; padding:0 18rpx; }
.textarea { height:150rpx; padding:17rpx 18rpx; line-height:1.45; }
.readonly-box { min-height:76rpx; padding:20rpx 18rpx; color:#475569; }
.picker-box { min-height:76rpx; align-items:center; justify-content:space-between; gap:12rpx; padding:0 18rpx; }
.picker-box text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.placeholder { color:#94a3b8; }
.field-hint,.interval-hint { display:block; margin-top:9rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.interval-hint { margin-top:10rpx; padding-left:2rpx; }
.field-block :deep(.uni-date) { width:100%; }
.field-block :deep(.uni-date-x) { min-height:76rpx; border-color:#dbe5f1; border-radius:16rpx; background:#f8fafc; box-sizing:border-box; }
.form-actions { margin-top:24rpx; }
.option-scroll { max-height:58vh; margin-top:8rpx; }
.option-card { min-height:86rpx; align-items:center; justify-content:space-between; gap:18rpx; padding:18rpx 4rpx; border-bottom:2rpx solid #eef2f7; box-sizing:border-box; }
.option-card.active { color:#2563eb; }
.option-name { display:block; overflow:hidden; color:#0f172a; font-size:26rpx; font-weight:900; line-height:1.35; text-overflow:ellipsis; white-space:nowrap; }
.option-card.active .option-name { color:#2563eb; }
.option-state { padding:60rpx 20rpx; color:#64748b; font-size:24rpx; text-align:center; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.summary-band,.query-toolbar,.fee-head,.metric-row,.card-actions,.popup-head,.field-row,.picker-box,.form-actions,.option-card { gap:0; }
.summary-band > * + *,.query-toolbar > * + *,.fee-head > * + *,.metric-row > * + *,.card-actions > * + *,.popup-head > * + *,.field-row > * + *,.picker-box > * + *,.form-actions > * + *,.option-card > * + * { margin-left:14rpx; }
/* #endif */
</style>
