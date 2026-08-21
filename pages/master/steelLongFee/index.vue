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
      loading-more-no-more-text="没有更多数据了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">长条费规则</text>
              <text class="page-subtitle">同步电脑端主数据长条费规则，维护钢料材质、供应商、长度区间和长条费</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || feeRows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索材质/供应商"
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
              <text class="section-title">规则列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canRemove && feeRows.length" class="select-all-btn" @click="toggleSelectAll">
              <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
              <text>{{ allSelected ? '取消全选' : '全选' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="list" size="32" color="#94a3b8" />
        <text class="empty-title">暂无长条费规则</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="fee-list">
        <view v-for="(item, index) in feeRows" :key="rowKey(item, index)" class="fee-card" @click="openDetail(item)">
          <view class="fee-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="material-badge">
              <text>钢</text>
            </view>
            <view class="fee-main">
              <text class="fee-title">{{ displayText(item.materialMark, '未维护材质') }}</text>
              <text class="fee-subtitle">{{ displayText(item.supplierName, '未维护供应商') }}</text>
            </view>
            <view :class="statusClass(item.effectiveStatus)">
              <text>{{ effectiveStatusText(item.effectiveStatus) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ moneyText(item.feePrice) }}</text>
              <text class="metric-label">长条费</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ rangeText(item) }}</text>
              <text class="metric-label">长度区间</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ unitText(item.unit) }}</text>
              <text class="metric-label">单位</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">供应商编码</text>
              <text class="info-value">{{ displayText(item.supplierCode) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">审批状态</text>
              <text class="info-value">{{ approvalStatusText(item.approvalStatus) }}</text>
            </view>
          </view>

          <view v-if="hasText(item.remark)" class="remark-box">
            <text>{{ trimText(item.remark) }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.supplierName || item.materialMark, '暂无说明') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove" class="danger-btn mini-btn" @click.stop="confirmRemove(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd && !selectedIds.length" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <view v-if="selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchRemove">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选长条费规则</text>
            <text class="popup-subtitle">按材质、供应商和有效状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">材质</text><uni-easyinput v-model="queryForm.materialMark" placeholder="请输入材质" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">供应商</text><uni-easyinput v-model="queryForm.supplierName" placeholder="请输入供应商" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block">
          <text class="label">有效状态</text>
          <uni-data-checkbox v-model="queryForm.effectiveStatus" mode="button" :localdata="effectiveStatusFilterOptions" selected-color="#2f7df6" />
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ displayText(detail.materialMark, '长条费详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.supplierName) }} · {{ effectiveStatusText(detail.effectiveStatus) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.effectiveStatus)">
            <view class="overview-main">
              <text class="overview-title">{{ moneyText(detail.feePrice) }}</text>
              <text class="overview-desc">{{ displayText(detail.materialMark) }} · {{ rangeText(detail) }}</text>
            </view>
          </view>
          <view class="detail-grid">
            <view class="detail-item"><text>材质</text><text>{{ displayText(detail.materialMark) }}</text></view>
            <view class="detail-item"><text>供应商</text><text>{{ displayText(detail.supplierName) }}</text></view>
            <view class="detail-item"><text>供应商编码</text><text>{{ displayText(detail.supplierCode) }}</text></view>
            <view class="detail-item"><text>长度区间</text><text>{{ rangeText(detail) }}</text></view>
            <view class="detail-item"><text>长条费</text><text>{{ moneyText(detail.feePrice) }}</text></view>
            <view class="detail-item"><text>单位</text><text>{{ unitText(detail.unit) }}</text></view>
            <view class="detail-item"><text>有效状态</text><text>{{ effectiveStatusText(detail.effectiveStatus) }}</text></view>
            <view class="detail-item"><text>审批状态</text><text>{{ approvalStatusText(detail.approvalStatus) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">材质、供应商、长度区间和长条费为必填</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-grid">
            <view class="field-block">
              <text class="label required">材质</text>
              <button class="picker-btn" @click="openSelector('material')">{{ displayText(form.materialMark, '请选择材质') }}</button>
            </view>
            <view class="field-block">
              <text class="label required">供应商</text>
              <button class="picker-btn" @click="openSelector('supplier')">{{ displayText(form.supplierName, '请选择供应商') }}</button>
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">供应商编码</text><uni-easyinput v-model="form.supplierCode" disabled placeholder="选择供应商后带出" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label required">长条费</text><uni-easyinput v-model="form.feePrice" type="digit" placeholder="0.0000" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label required">开始区间</text><uni-easyinput v-model="form.lengthStart" type="digit" placeholder="0.000" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label required">结束区间</text><uni-easyinput v-model="form.lengthEnd" type="digit" placeholder="0.000" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">有效状态</text><uni-data-checkbox v-model="form.effectiveStatus" mode="button" :localdata="effectiveStatusOptions" selected-color="#2f7df6" /></view>
            <view class="field-block"><text class="label">审批状态</text><uni-data-checkbox v-model="form.approvalStatus" mode="button" :localdata="approvalStatusOptions" selected-color="#2f7df6" /></view>
          </view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="selectorPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel selector-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ selectorTitle }}</text>
            <text class="popup-subtitle">{{ selectorSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeSelector">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <uni-search-bar v-model="selectorKeyword" class="selector-search" radius="18" placeholder="搜索" cancel-button="none" bg-color="#ffffff" />
        <scroll-view scroll-y class="selector-scroll">
          <button v-for="item in selectorRows" :key="selectorKey(item)" class="selector-row" @click="selectOption(item)">
            <view>
              <text>{{ selectorName(item) }}</text>
              <text>{{ selectorMeta(item) }}</text>
            </view>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </button>
          <view v-if="!selectorRows.length" class="selector-empty">
            <text>暂无可选数据</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { steelLongFeeApi } from '../api/master/steelLongFee'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const selectorPopup = ref(null)
const feeRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const selectedIds = ref([])
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const submitting = ref(false)
const editingId = ref(null)
const detail = ref({})
const supplierOptions = ref([])
const materialMarkOptions = ref([])
const selectorMode = ref('supplier')
const selectorKeyword = ref('')
const toast = useToast()

const queryForm = reactive({ materialMark: '', supplierName: '', effectiveStatus: '' })
const form = reactive(defaultForm())

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const effectiveStatusOptions = [{ text: '启用', value: 'active' }, { text: '停用', value: 'inactive' }]
const effectiveStatusFilterOptions = [{ text: '全部', value: '' }, ...effectiveStatusOptions]
const approvalStatusOptions = [{ text: '已通过', value: 'approved' }, { text: '待审批', value: 'pending' }]

const canAdd = computed(() => hasAnyPermission(['master:steelLongFee:add']))
const canEdit = computed(() => hasAnyPermission(['master:steelLongFee:edit']))
const canRemove = computed(() => hasAnyPermission(['master:steelLongFee:remove']))
const formTitle = computed(() => editingId.value ? '编辑长条费规则' : '新增长条费规则')
const selectableRows = computed(() => rows.value.filter((item) => item?.id))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(item.id)))
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条规则`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const selectorTitle = computed(() => selectorMode.value === 'material' ? '选择材质' : '选择供应商')
const selectorSubtitle = computed(() => selectorMode.value === 'material' ? '来源于设计密度材质库' : '仅显示启用的钢料供应商')
const selectorRows = computed(() => {
  const text = trimText(selectorKeyword.value).toLowerCase()
  const list = selectorMode.value === 'material' ? materialMarkOptions.value : supplierOptions.value
  return list.filter((item) => {
    const value = selectorMode.value === 'material' ? item.name : `${item.partnerName} ${item.partnerCode}`
    return !text || trimText(value).toLowerCase().includes(text)
  })
})

function defaultForm() {
  return {
    id: undefined,
    supplierId: undefined,
    supplierCode: '',
    supplierName: '',
    materialMark: '',
    lengthStart: '',
    lengthEnd: '',
    feePrice: '',
    unit: 'piece',
    effectiveStatus: 'active',
    approvalStatus: 'approved',
    remark: '',
  }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function numberValue(value) { const num = Number(value); return Number.isFinite(num) ? num : 0 }
function moneyText(value) { return hasText(value) ? Number(value).toFixed(4) : '-' }
function rangeText(item = {}) { return `${displayText(item.lengthStart, '0')} - ${displayText(item.lengthEnd, '∞')}` }
function unitText(value) { return value === 'piece' ? '件' : displayText(value) }
function effectiveStatusText(value) { return value === 'active' ? '启用' : value === 'inactive' ? '停用' : displayText(value) }
function approvalStatusText(value) { return { approved: '已通过', pending: '待审批', rejected: '已驳回' }[value] || displayText(value) }
function statusClass(value) { return value === 'active' ? 'status-pill status-success' : 'status-pill status-warning' }
function overviewClass(value) { return value === 'active' ? 'overview-card status-success' : 'overview-card status-warning' }
function sameId(left, right) { return String(left) === String(right) }
function normalizeFee(row = {}) {
  return {
    ...row,
    id: row.id,
    supplierId: row.supplierId ?? row.supplier_id,
    supplierCode: row.supplierCode ?? row.supplier_code,
    supplierName: row.supplierName ?? row.supplier_name,
    materialMark: row.materialMark ?? row.material_mark,
    lengthStart: row.lengthStart ?? row.length_start,
    lengthEnd: row.lengthEnd ?? row.length_end,
    feePrice: row.feePrice ?? row.fee_price,
    unit: row.unit ?? 'piece',
    effectiveStatus: row.effectiveStatus ?? row.effective_status ?? 'active',
    approvalStatus: row.approvalStatus ?? row.approval_status ?? 'approved',
    remark: row.remark,
  }
}
function normalizeSupplier(item = {}) {
  return {
    id: item.id,
    partnerCode: item.partnerCode ?? item.partner_code,
    partnerName: item.partnerName ?? item.partner_name,
  }
}
function rowKey(item, index) { return item.id || `${item.materialMark}-${item.supplierId}-${index}` }
function hasSelectedId(id) { return selectedIds.value.some((item) => sameId(item, id)) }
function isSelected(item = {}) { return hasSelectedId(item.id) }
function toggleSelection(item = {}) {
  if (!item.id) return
  selectedIds.value = isSelected(item) ? selectedIds.value.filter((id) => !sameId(id, item.id)) : [...selectedIds.value, item.id]
}
function toggleSelectAll() {
  const ids = selectableRows.value.map((item) => item.id)
  selectedIds.value = allSelected.value
    ? selectedIds.value.filter((id) => !ids.some((target) => sameId(target, id)))
    : Array.from(new Set([...selectedIds.value, ...ids]))
}
function clearSelection() { selectedIds.value = [] }
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^[a-zA-Z0-9#_.-]+$/.test(text)) query.materialMark = text
    else query.supplierName = text
  }
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) query[key] = queryForm[key] })
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await steelLongFeeApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载长条费规则失败')
      toast.showErrorToast(response.message || '加载长条费规则失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeFee)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载长条费规则失败')
    toast.showErrorToast(error?.message || '加载长条费规则失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  selectedIds.value = selectedIds.value.filter((id) => list.some((item) => sameId(item.id, id)))
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) {
  rows.value = []
  total.value = 0
  feeRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { materialMark: '', supplierName: '', effectiveStatus: '' })
  closeFilter()
  refreshList()
}
function resetForm() { Object.assign(form, defaultForm()) }
async function openForm(row = null) {
  resetForm()
  editingId.value = row?.id || null
  if (row?.id) Object.assign(form, defaultForm(), normalizeFee(row))
  await Promise.all([loadSupplierOptions(), loadMaterialOptions()])
  formPopup.value?.open?.('bottom')
}
function closeForm() { if (!submitting.value) formPopup.value?.close?.() }
function openDetail(row = {}) {
  detail.value = normalizeFee(row)
  detailPopup.value?.open?.('bottom')
}
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
function editFromDetail() {
  const row = detail.value
  closeDetail()
  openForm(row)
}
function validateForm() {
  if (!hasText(form.materialMark)) { toast.showToast('请选择材质'); return false }
  if (!form.supplierId) { toast.showToast('请选择供应商'); return false }
  if (!hasText(form.lengthStart) || !hasText(form.lengthEnd)) { toast.showToast('请填写长度区间'); return false }
  if (!hasText(form.feePrice)) { toast.showToast('请填写长条费'); return false }
  if (numberValue(form.lengthEnd) < numberValue(form.lengthStart)) { toast.showToast('结束区间不能小于开始区间'); return false }
  return true
}
function buildPayload() {
  return {
    ...form,
    id: editingId.value || form.id,
    supplierId: form.supplierId,
    lengthStart: Number(form.lengthStart),
    lengthEnd: Number(form.lengthEnd),
    feePrice: Number(form.feePrice),
    unit: 'piece',
  }
}
async function submitForm() {
  if (!validateForm()) return
  submitting.value = true
  try {
    const response = editingId.value ? await steelLongFeeApi.update(buildPayload()) : await steelLongFeeApi.add(buildPayload())
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '保存长条费规则失败'); return }
    toast.showSuccessToast(editingId.value ? '长条费规则已修改' : '长条费规则已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}
function confirmRemove(row = {}) { removeByIds(row.id, `确认删除“${displayText(row.materialMark, '该规则')} / ${displayText(row.supplierName)}”？`) }
function confirmBatchRemove() { removeByIds(selectedIds.value.join(','), `确认删除选中的 ${selectedIds.value.length} 条长条费规则？`) }
function removeByIds(ids, content) {
  if (!ids) return
  uni.showModal({
    title: '删除长条费规则',
    content,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      const response = await steelLongFeeApi.remove(ids)
      if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '删除长条费规则失败'); return }
      toast.showSuccessToast('长条费规则已删除')
      clearSelection()
      refreshList()
    },
  })
}
async function loadSupplierOptions() {
  if (supplierOptions.value.length) return supplierOptions.value
  const response = await steelLongFeeApi.listSuppliers()
  if (response.code === API_CODE_SUCCESS) supplierOptions.value = (response.rows || response.data || []).map(normalizeSupplier)
  return supplierOptions.value
}
async function loadMaterialOptions() {
  if (materialMarkOptions.value.length) return materialMarkOptions.value
  const response = await steelLongFeeApi.listMaterialMarks()
  if (response.code === API_CODE_SUCCESS) {
    const list = response.rows || response.data?.rows || response.data || []
    materialMarkOptions.value = Array.from(new Set(list.map((item) => item.materialMark ?? item.material_mark).filter(Boolean))).map((name) => ({ name }))
  }
  return materialMarkOptions.value
}
async function openSelector(mode) {
  selectorMode.value = mode
  selectorKeyword.value = ''
  if (mode === 'material') await loadMaterialOptions()
  else await loadSupplierOptions()
  selectorPopup.value?.open?.('bottom')
}
function closeSelector() { selectorPopup.value?.close?.() }
function selectorKey(item = {}) { return selectorMode.value === 'material' ? item.name : item.id }
function selectorName(item = {}) { return selectorMode.value === 'material' ? displayText(item.name) : displayText(item.partnerName) }
function selectorMeta(item = {}) { return selectorMode.value === 'material' ? '材质' : displayText(item.partnerCode, '未维护编码') }
function selectOption(item = {}) {
  if (selectorMode.value === 'material') {
    form.materialMark = item.name
  } else {
    form.supplierId = item.id
    form.supplierCode = item.partnerCode
    form.supplierName = item.partnerName
  }
  closeSelector()
}

onLoad(async () => {
  initialized.value = await authGuard(['master:steelLongFee:list'])
  if (initialized.value) {
    loadSupplierOptions()
    loadMaterialOptions()
    refreshList()
  }
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.fee-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.fee-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#fef2f2; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#dc2626; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.fee-head,.metric-grid,.info-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head,.overview-card,.batch-bar,.selector-row { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn,.select-all-btn,.select-dot,.batch-btn,.add-fab,.picker-btn,.selector-row { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.fee-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.fee-card { padding:22rpx; }
.fee-head { align-items:center; gap:12rpx; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; min-height:0; border-radius:50%; background:#fff; border:2rpx solid #fecaca; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#dc2626; border-color:#dc2626; }
.material-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; background:#fef2f2; color:#dc2626; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.fee-title,.popup-title,.empty-title,.overview-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.fee-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; max-width:120rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#fef2f2; border-color:#fecaca; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#dc2626; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-box { margin-top:16rpx; padding:14rpx 16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; color:#475569; font-size:23rpx; line-height:1.45; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#dc2626; color:#fff; }
.primary-soft-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#dc2626; color:#fff; box-shadow:0 16rpx 34rpx rgba(220,38,38,.26); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; align-items:center; gap:14rpx; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); box-sizing:border-box; }
.batch-bar text { flex:1; min-width:0; font-size:25rpx; font-weight:900; }
.batch-btn { min-width:112rpx; height:58rpx; border-radius:16rpx; font-size:23rpx; font-weight:900; color:#fff; }
.batch-btn.ghost { background:rgba(255,255,255,.14); }
.batch-btn.danger { background:#dc2626; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.picker-btn { width:100%; min-height:76rpx; padding:0 18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#0f172a; font-size:24rpx; font-weight:900; text-align:left; box-sizing:border-box; display:flex; align-items:center; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel,.selector-panel { min-height:72vh; }
.detail-scroll,.form-scroll,.selector-scroll { max-height:66vh; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { font-size:31rpx; line-height:1.25; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.selector-search { padding:0 !important; margin-bottom:14rpx; }
.selector-row { width:100%; min-height:84rpx; padding:12rpx 4rpx; background:#fff; border-bottom:2rpx solid #eef2f7; align-items:center; justify-content:space-between; gap:14rpx; text-align:left; }
.selector-row view { flex:1; min-width:0; }
.selector-row text:first-child { display:block; color:#0f172a; font-size:26rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-row text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-empty { min-height:180rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; font-weight:800; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
