<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="priceRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryPrices"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">五金价格</text>
              <text class="page-subtitle">同步主数据五金价格，支持物料、供应商和有效状态筛选</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || priceRows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索编码/名称/供应商"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ filterButtonText }}</text>
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">价格明细</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canAdd" class="add-btn" @click="openAddForm">
              <uni-icons type="plusempty" size="18" color="#ffffff" />
              <text>新增</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="loaded && !priceRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无五金价格</text>
        <text class="empty-desc">请调整物料、供应商或有效状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="price-list">
        <view v-for="(item, index) in priceRows" :key="priceKey(item, index)" class="price-card">
          <view class="price-head">
            <view class="price-main">
              <text class="price-title">{{ displayText(item.materialName) }}</text>
              <text class="price-subtitle">{{ displayText(item.materialNo) }} · {{ specBrandLabel(item) }}</text>
            </view>
            <view :class="statusClass(item.effectiveStatus)">
              <text>{{ effectiveStatusText(item.effectiveStatus) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ money(item.unitPrice) }}</text>
              <text class="metric-label">单价</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.unit, 'PCS') }}</text>
              <text class="metric-label">单位</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ taxRateText(item.taxRate) }}</text>
              <text class="metric-label">{{ taxIncludedText(item.taxIncluded) }}</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">供应商</text>
              <text class="info-value">{{ displayText(item.supplierName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">币种 / 审批</text>
              <text class="info-value">{{ displayText(item.currency, 'CNY') }} · {{ approvalStatusText(item.approvalStatus) }}</text>
            </view>
          </view>

          <view v-if="hasException(item)" class="exception-box">
            <text>{{ exceptionText(item) }}</text>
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

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选五金价格</text>
            <text class="popup-subtitle">同步电脑端主数据筛选条件</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">搜索范围</text>
          <uni-data-checkbox
            v-model="queryForm.searchField"
            mode="button"
            :localdata="searchFieldOptions"
            selected-color="#2f7df6"
          />
        </view>

        <view class="field-block">
          <text class="label">有效状态</text>
          <uni-data-checkbox
            v-model="queryForm.effectiveStatus"
            mode="button"
            :localdata="effectiveStatusOptions"
            selected-color="#2f7df6"
          />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" @change="onFormPopupChange">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">字段与电脑端主数据五金价格保持一致</text>
          </view>
          <button class="popup-close" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-row">
            <view class="field-block">
              <text class="label required">物料编码</text>
              <input v-model="form.materialNo" class="input" placeholder="请输入编码" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="label required">物料名称</text>
              <input v-model="form.materialName" class="input" placeholder="请输入名称" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-row">
            <view class="field-block">
              <text class="label">规格</text>
              <input v-model="form.specification" class="input" placeholder="请输入规格" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="label">品牌</text>
              <input v-model="form.brand" class="input" placeholder="请输入品牌" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-row">
            <view class="field-block">
              <text class="label required">价格</text>
              <input v-model="form.unitPriceText" class="input" type="digit" placeholder="0.0000" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="label">单位</text>
              <input v-model="form.unit" class="input" placeholder="PCS" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-row">
            <view class="field-block">
              <text class="label">币种</text>
              <input v-model="form.currency" class="input" placeholder="CNY" placeholder-class="placeholder" />
            </view>
            <view class="field-block">
              <text class="label">税率</text>
              <input v-model="form.taxRateText" class="input" type="digit" placeholder="13" placeholder-class="placeholder" />
            </view>
          </view>

          <view class="field-block">
            <text class="label required">供应商</text>
            <view class="picker-box" @click="openSupplierPicker">
              <text>{{ selectedSupplierText }}</text>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </view>
          </view>

          <view class="field-block">
            <text class="label">含税</text>
            <uni-data-checkbox
              v-model="form.taxIncluded"
              mode="button"
              :localdata="taxIncludedOptions"
              selected-color="#2f7df6"
            />
          </view>

          <view class="field-block">
            <text class="label">有效状态</text>
            <uni-data-checkbox
              v-model="form.effectiveStatus"
              mode="button"
              :localdata="formEffectiveStatusOptions"
              selected-color="#2f7df6"
            />
          </view>

          <view class="field-block">
            <text class="label">审批状态</text>
            <uni-data-checkbox
              v-model="form.approvalStatus"
              mode="button"
              :localdata="approvalStatusOptions"
              selected-color="#2f7df6"
            />
          </view>

          <view class="field-block">
            <text class="label">备注</text>
            <textarea v-model="form.remark" class="textarea" placeholder="请输入备注" placeholder-class="placeholder" />
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">
            {{ saving ? '保存中...' : '保存' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="supplierPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel option-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择供应商</text>
            <text class="popup-subtitle">来自主数据五金供应商</text>
          </view>
          <button class="popup-close" @click="closeSupplierPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="option-scroll">
          <view
            v-for="item in supplierOptions"
            :key="item.id"
            :class="selectedSupplierClass(item.id)"
            @click="selectSupplier(item)"
          >
            <view class="option-main">
              <text class="option-name">{{ displayText(item.partnerName) }}</text>
              <text class="option-desc">{{ displayText(item.partnerCode, '无编码') }}</text>
            </view>
            <uni-icons v-if="isSelectedSupplier(item.id)" type="checkmarkempty" size="22" color="#2f7df6" />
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
import { API_CODE_SUCCESS } from '../../../constants/app'
import { useToast } from '../../../hooks/useToast'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { hardwarePriceApi } from '../../../api/purchase/hardwarePrice'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = [
  'master:hardwarePrice:list',
  'ai:procurementConversation:purchaseUser',
  'ai:procurementConversation:purchaseManager',
]

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const formPopup = ref(null)
const supplierPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const saving = ref(false)
const priceRows = ref([])
const total = ref(0)
const supplierOptions = ref([])

const queryForm = reactive({
  keyword: '',
  searchField: 'materialName',
  effectiveStatus: '',
})

const form = reactive(newForm())

const searchFieldOptions = [
  { text: '名称', value: 'materialName' },
  { text: '编码', value: 'materialNo' },
  { text: '供应商', value: 'supplierName' },
]

const effectiveStatusOptions = [
  { text: '全部', value: '' },
  { text: '启用', value: 'active' },
  { text: '停用', value: 'inactive' },
]

const formEffectiveStatusOptions = [
  { text: '启用', value: 'active' },
  { text: '停用', value: 'inactive' },
]

const taxIncludedOptions = [
  { text: '含税', value: 1 },
  { text: '未税', value: 0 },
]

const approvalStatusOptions = [
  { text: '已通过', value: 'approved' },
  { text: '待审批', value: 'pending' },
  { text: '已驳回', value: 'rejected' },
]

const canAdd = computed(() => hasAnyPermission(['master:hardwarePrice:add']))
const canEdit = computed(() => hasAnyPermission(['master:hardwarePrice:edit']))
const canRemove = computed(() => hasAnyPermission(['master:hardwarePrice:remove']))
const formTitle = computed(() => form.id ? '修改五金价格' : '新增五金价格')
const activeStatusLabel = computed(() => effectiveStatusOptions.find((item) => item.value === queryForm.effectiveStatus)?.text || '全部')
const activeSearchLabel = computed(() => searchFieldOptions.find((item) => item.value === queryForm.searchField)?.text || '名称')
const activeFilterCount = computed(() => hasText(queryForm.effectiveStatus) ? 1 : 0)
const filterButtonText = computed(() => activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `搜索：${activeSearchLabel.value}，状态：${activeStatusLabel.value}`)
const selectedSupplierText = computed(() => form.supplierName || '请选择供应商')

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}

function numberValue(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function money(value) {
  const parsed = numberValue(value)
  return parsed === null ? '-' : parsed.toFixed(4)
}

function percentValue(value) {
  const parsed = numberValue(value)
  return parsed === null ? 0 : parsed
}

function taxRateText(value) {
  return `${percentValue(value).toFixed(2)}%`
}

function taxIncludedText(value) {
  return Number(value) === 0 ? '未税' : '含税'
}

function effectiveStatusText(value) {
  return value === 'inactive' ? '停用' : '启用'
}

function approvalStatusText(value) {
  if (value === 'pending') return '待审批'
  if (value === 'rejected') return '已驳回'
  return '已通过'
}

function statusClass(value) {
  return value === 'inactive' ? 'status-pill status-muted' : 'status-pill status-success'
}

function specBrandLabel(item = {}) {
  return `${displayText(item.specification)} / ${displayText(item.brand)}`
}

function hasException(item = {}) {
  return trimText(item.exceptionLevel) === 'high' && Number(item.exceptionCount || 0) > 0
}

function exceptionText(item = {}) {
  return `高风险异常 ${Number(item.exceptionCount || 0)} 条`
}

function normalizeSupplier(item = {}) {
  return {
    id: item.id ?? item.ID,
    partnerCode: item.partnerCode ?? item.partner_code,
    partnerName: item.partnerName ?? item.partner_name,
  }
}

function normalizeRow(row = {}) {
  const remark = row.remark ?? row.remarks ?? row.remarkText ?? row.remark_text ?? row.note ?? row.notes ?? row.comment ?? row.comments ?? ''
  return {
    ...row,
    id: row.id,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    specification: row.specification,
    brand: row.brand,
    unitPrice: row.unitPrice ?? row.unit_price,
    unit: row.unit,
    currency: row.currency,
    taxRate: row.taxRate ?? row.tax_rate,
    taxIncluded: row.taxIncluded ?? row.tax_included,
    supplierId: row.supplierId ?? row.supplier_id,
    supplierCode: row.supplierCode ?? row.supplier_code,
    supplierName: row.supplierName ?? row.supplier_name,
    effectiveStatus: row.effectiveStatus ?? row.effective_status ?? 'active',
    approvalStatus: row.approvalStatus ?? row.approval_status ?? 'approved',
    exceptionLevel: row.exceptionLevel ?? row.exception_level ?? 'normal',
    exceptionCount: row.exceptionCount ?? row.exception_count ?? 0,
    remark,
  }
}

function newForm() {
  return {
    id: null,
    materialNo: '',
    materialName: '',
    specification: '',
    brand: '',
    unitPriceText: '',
    unit: 'PCS',
    currency: 'CNY',
    taxRateText: '13',
    taxIncluded: 1,
    supplierId: null,
    supplierCode: '',
    supplierName: '',
    effectiveStatus: 'active',
    approvalStatus: 'approved',
    remark: '',
  }
}

function resetForm(payload = {}) {
  Object.assign(form, newForm(), payload)
}

function priceKey(item, index) {
  return item?.id || `${item?.materialNo || 'hardware'}-${index}`
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
    effectiveStatus: trimText(queryForm.effectiveStatus),
  }
  const keyword = trimText(queryForm.keyword)
  if (keyword) {
    query[queryForm.searchField || 'materialName'] = keyword
  }
  return query
}

async function loadSupplierOptions() {
  if (supplierOptions.value.length) return
  try {
    const response = await hardwarePriceApi.listSuppliers()
    if (response.code !== API_CODE_SUCCESS) {
      rememberSuppliersFromRows(priceRows.value)
      return
    }
    const rows = response.rows || response.data?.rows || response.data || []
    supplierOptions.value = (Array.isArray(rows) ? rows : []).map(normalizeSupplier).filter((item) => item.id)
  } catch (error) {
    rememberSuppliersFromRows(priceRows.value)
  }
}

function rememberSuppliersFromRows(rows = []) {
  rows.forEach((row) => {
    if (!row.supplierId || !row.supplierName) return
    if (supplierOptions.value.some((item) => String(item.id) === String(row.supplierId))) return
    supplierOptions.value.push({
      id: row.supplierId,
      partnerCode: row.supplierCode,
      partnerName: row.supplierName,
    })
  })
}

async function queryPrices(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await hardwarePriceApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载五金价格失败')
      toast.showErrorToast(response.message || '加载五金价格失败')
      return
    }

    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeRow)
    rememberSuppliersFromRows(rows)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载五金价格失败')
    toast.showErrorToast(error?.message || '加载五金价格失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  priceRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  priceRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryPrices()
}

function handleSearch() {
  closeFilter()
  refreshList()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterVisible.value = false
  filterPopup.value?.close?.()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function resetFilter() {
  queryForm.keyword = ''
  queryForm.searchField = 'materialName'
  queryForm.effectiveStatus = ''
  closeFilter()
  refreshList()
}

async function openAddForm() {
  await loadSupplierOptions()
  resetForm()
  formPopup.value?.open?.('bottom')
}

async function openEditForm(item = {}) {
  if (!item.id) return
  await loadSupplierOptions()
  const response = await hardwarePriceApi.detail(item.id)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载五金价格详情失败')
    return
  }
  const payload = normalizeRow({ ...item, ...(response.data || {}) })
  if (!hasText(payload.remark) && hasText(item.remark)) {
    payload.remark = item.remark
  }
  rememberSuppliersFromRows([payload])
  resetForm({
    id: payload.id,
    materialNo: payload.materialNo || '',
    materialName: payload.materialName || '',
    specification: payload.specification || '',
    brand: payload.brand || '',
    unitPriceText: payload.unitPrice == null ? '' : String(payload.unitPrice),
    unit: payload.unit || 'PCS',
    currency: payload.currency || 'CNY',
    taxRateText: payload.taxRate == null ? '13' : String(payload.taxRate),
    taxIncluded: Number(payload.taxIncluded ?? 1),
    supplierId: payload.supplierId || null,
    supplierCode: payload.supplierCode || '',
    supplierName: payload.supplierName || '',
    effectiveStatus: payload.effectiveStatus || 'active',
    approvalStatus: payload.approvalStatus || 'approved',
    remark: payload.remark || '',
  })
  formPopup.value?.open?.('bottom')
}

function onFormPopupChange() {}

function closeForm() {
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

function selectedSupplierClass(id) {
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
  if (!hasText(form.materialNo)) {
    toast.showToast('请输入物料编码')
    return false
  }
  if (!hasText(form.materialName)) {
    toast.showToast('请输入物料名称')
    return false
  }
  const unitPrice = numberValue(form.unitPriceText)
  if (unitPrice === null || unitPrice < 0) {
    toast.showToast('请输入有效价格')
    return false
  }
  if (!form.supplierId) {
    toast.showToast('请选择供应商')
    return false
  }
  return true
}

function buildPayload() {
  const remark = trimText(form.remark)
  return {
    id: form.id || undefined,
    materialNo: trimText(form.materialNo),
    materialName: trimText(form.materialName),
    specification: trimText(form.specification),
    brand: trimText(form.brand),
    unitPrice: numberValue(form.unitPriceText),
    unit: trimText(form.unit) || 'PCS',
    currency: trimText(form.currency) || 'CNY',
    taxRate: numberValue(form.taxRateText) ?? 13,
    taxIncluded: Number(form.taxIncluded) === 0 ? 0 : 1,
    supplierId: form.supplierId,
    supplierCode: form.supplierCode || undefined,
    supplierName: form.supplierName || undefined,
    effectiveStatus: form.effectiveStatus || 'active',
    approvalStatus: form.approvalStatus || 'approved',
    remark,
    remarks: remark,
    remarkText: remark,
  }
}

async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    const payload = buildPayload()
    const response = payload.id ? await hardwarePriceApi.update(payload) : await hardwarePriceApi.add(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存五金价格失败')
      return
    }
    toast.showSuccessToast(payload.id ? '修改成功' : '新增成功')
    closeForm()
    refreshList()
  } finally {
    saving.value = false
  }
}

function confirmRemove(item = {}) {
  if (!item.id) return
  uni.showModal({
    title: '删除五金价格',
    content: `确认删除 ${displayText(item.materialName)} 的价格记录？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      const response = await hardwarePriceApi.remove(item.id)
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除五金价格失败')
        return
      }
      toast.showSuccessToast('删除成功')
      refreshList()
    },
  })
}

async function initPage() {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  initialized.value = true
  await nextTick()
  refreshList()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.price-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.price-head,.card-actions,.filter-actions,.popup-head,.form-actions,.field-row,.picker-box,.option-card { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.add-btn,.popup-close,.ghost-btn,.primary-btn,.danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:25rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:18rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.price-subtitle,.empty-desc,.popup-subtitle,.option-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.add-btn { flex:0 0 auto; height:68rpx; padding:0 20rpx; border-radius:18rpx; background:#2563eb; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#fff; font-size:25rpx; font-weight:900; }
.price-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.price-card { padding:22rpx; }
.price-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.price-main { flex:1; min-width:0; }
.price-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; min-width:92rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-muted { background:#f1f5f9; border-color:#e2e8f0; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1.2fr .9fr .9fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:28rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item { min-width:0; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.exception-box,.remark-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; font-size:23rpx; line-height:1.45; }
.exception-box { background:#fef2f2; color:#b91c1c; }
.remark-box { background:#fffbeb; color:#92400e; }
.card-actions { justify-content:flex-end; gap:12rpx; margin-top:18rpx; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.action-btn { flex:1; }
.card-actions .action-btn { flex:0 0 150rpx; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.form-panel { max-height:90vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.field-row { gap:14rpx; }
.field-row .field-block { flex:1; min-width:0; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.picker-box,.input,.textarea { width:100%; min-height:76rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; box-sizing:border-box; color:#0f172a; font-size:25rpx; }
.picker-box { align-items:center; justify-content:space-between; gap:12rpx; padding:0 20rpx; }
.picker-box text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.input { height:76rpx; padding:0 20rpx; }
.textarea { height:150rpx; padding:18rpx 20rpx; line-height:1.45; }
.placeholder { color:#94a3b8; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.form-scroll { max-height:62vh; }
.option-scroll { max-height:60vh; margin-top:8rpx; }
.option-card { min-height:86rpx; align-items:center; justify-content:space-between; gap:18rpx; padding:18rpx 4rpx; border-bottom:2rpx solid #eef2f7; box-sizing:border-box; }
.option-card.active { color:#2563eb; }
.option-main { flex:1; min-width:0; }
.option-name { display:block; font-size:26rpx; line-height:1.35; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.option-card.active .option-name { color:#2563eb; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.card-actions,.filter-actions,.form-actions,.field-row { gap:0; }
.query-toolbar > * + *,.card-actions > * + *,.filter-actions > * + *,.form-actions > * + *,.field-row > * + * { margin-left:14rpx; }
/* #endif */
</style>
