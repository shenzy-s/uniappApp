<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="configRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="50"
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
              <text class="page-title">供应商分组配置</text>
              <text class="page-subtitle">同步电脑端主数据配置，维护物料品类、分组、供应商参与状态和优先级</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || configRows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索分组/供应商"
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
              <text class="section-title">配置列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="list" size="32" color="#94a3b8" />
        <text class="empty-title">暂无供应商分组配置</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="config-list">
        <view v-for="(item, index) in configRows" :key="rowKey(item, index)" class="config-card" @click="openDetail(item)">
          <view class="config-head">
            <view :class="categoryBadgeClass(item.materialCategory)">
              <text>{{ materialCategoryShortText(item.materialCategory) }}</text>
            </view>
            <view class="config-main">
              <text class="config-title">{{ displayText(item.categoryName, '未命名分组') }}</text>
              <text class="config-subtitle">{{ displayText(item.supplierName, '未选择供应商') }}</text>
            </view>
            <view :class="enabledClass(item.enabled)">
              <text>{{ enabledText(item.enabled) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.priorityNo, '1') }}</text>
              <text class="metric-label">优先级</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ materialCategoryText(item.materialCategory) }}</text>
              <text class="metric-label">物料品类</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.supplierId) }}</text>
              <text class="metric-label">供应商ID</text>
            </view>
          </view>

          <view v-if="hasText(item.remark)" class="remark-box">
            <text>{{ trimText(item.remark) }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ materialCategoryText(item.materialCategory) }} · {{ enabledText(item.enabled) }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd" class="add-fab" @click="openForm()">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选供应商分组</text>
            <text class="popup-subtitle">按品类、分组名和启用状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">物料品类</text>
          <uni-data-checkbox v-model="queryForm.materialCategory" mode="button" :localdata="materialCategoryFilterOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block"><text class="label">分组名</text><uni-easyinput v-model="queryForm.categoryName" placeholder="请输入分组名" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block">
          <text class="label">启用状态</text>
          <uni-data-checkbox v-model="queryForm.enabled" mode="button" :localdata="enabledFilterOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.categoryName, '分组配置详情') }}</text>
            <text class="popup-subtitle">{{ materialCategoryText(detail.materialCategory) }} · {{ enabledText(detail.enabled) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.enabled)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.supplierName) }}</text>
              <text class="overview-desc">{{ displayText(detail.categoryName) }} · 优先级 {{ displayText(detail.priorityNo, '1') }}</text>
            </view>
          </view>
          <view class="detail-grid">
            <view class="detail-item"><text>物料品类</text><text>{{ materialCategoryText(detail.materialCategory) }}</text></view>
            <view class="detail-item"><text>分组名</text><text>{{ displayText(detail.categoryName) }}</text></view>
            <view class="detail-item"><text>供应商</text><text>{{ displayText(detail.supplierName) }}</text></view>
            <view class="detail-item"><text>供应商ID</text><text>{{ displayText(detail.supplierId) }}</text></view>
            <view class="detail-item"><text>优先级</text><text>{{ displayText(detail.priorityNo, '1') }}</text></view>
            <view class="detail-item"><text>启用状态</text><text>{{ enabledText(detail.enabled) }}</text></view>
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
            <text class="popup-subtitle">物料品类、分组名和供应商为必填</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">物料品类</text>
            <uni-data-checkbox v-model="form.materialCategory" mode="button" :localdata="materialCategoryOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label required">分组名</text><uni-easyinput v-model="form.categoryName" placeholder="请输入分组名" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">优先级</text><uni-easyinput v-model="form.priorityNo" type="number" placeholder="1" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block">
            <text class="label required">供应商</text>
            <button class="picker-btn" @click="openSupplierSelector">{{ displayText(form.supplierName, '请选择供应商') }}</button>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">供应商ID</text><uni-easyinput v-model="form.supplierId" type="number" placeholder="选择供应商后带出" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block">
              <text class="label">启用状态</text>
              <uni-data-checkbox v-model="form.enabled" mode="button" :localdata="enabledOptions" selected-color="#2f7df6" />
            </view>
          </view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="supplierPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel selector-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择供应商</text>
            <text class="popup-subtitle">来源于主数据供应商管理</text>
          </view>
          <button class="popup-close" @click="closeSupplierSelector">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <uni-search-bar v-model="supplierKeyword" class="selector-search" radius="18" placeholder="搜索供应商" cancel-button="none" bg-color="#ffffff" />
        <scroll-view scroll-y class="selector-scroll">
          <button v-for="item in filteredSuppliers" :key="item.id" class="selector-row" @click="selectSupplier(item)">
            <view>
              <text>{{ displayText(item.partnerName) }}</text>
              <text>{{ displayText(item.partnerCode, '未维护编码') }}</text>
            </view>
            <uni-icons type="right" size="16" color="#94a3b8" />
          </button>
          <view v-if="!filteredSuppliers.length" class="selector-empty">
            <text>暂无可选供应商</text>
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
import { supplierSplitCategoryConfigApi } from '../api/master/supplierSplitCategoryConfig'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'

const PAGE_SIZE = 50
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const supplierPopup = ref(null)
const configRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const submitting = ref(false)
const editingId = ref(null)
const detail = ref({})
const supplierOptions = ref([])
const supplierKeyword = ref('')
const toast = useToast()

const queryForm = reactive({ materialCategory: '', categoryName: '', enabled: '' })
const form = reactive(defaultForm())

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const materialCategoryOptions = [{ text: '钢料', value: 'steel_plate' }, { text: '五金', value: 'hardware_standard' }]
const materialCategoryFilterOptions = [{ text: '全部', value: '' }, ...materialCategoryOptions]
const enabledOptions = [{ text: '启用', value: 1 }, { text: '停用', value: 0 }]
const enabledFilterOptions = [{ text: '全部', value: '' }, ...enabledOptions]

const canAdd = computed(() => hasAnyPermission(['master:supplierSplitCategoryConfig:add']))
const canEdit = computed(() => hasAnyPermission(['master:supplierSplitCategoryConfig:edit']))
const formTitle = computed(() => editingId.value ? '编辑供应商分组配置' : '新增供应商分组配置')
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条配置`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const filteredSuppliers = computed(() => {
  const text = trimText(supplierKeyword.value).toLowerCase()
  return supplierOptions.value.filter((item) => !text || `${item.partnerName} ${item.partnerCode}`.toLowerCase().includes(text))
})

function defaultForm() {
  return {
    id: undefined,
    supplierId: undefined,
    supplierName: '',
    materialCategory: 'steel_plate',
    categoryName: '',
    enabled: 1,
    priorityNo: 1,
    remark: '',
  }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function normalizeRow(item = {}) {
  const enabled = item.enabled ?? item.enabled_flag ?? 0
  return {
    id: Number(item.id || 0),
    supplierId: item.supplierId ?? item.supplier_id,
    supplierName: item.supplierName ?? item.supplier_name ?? '',
    materialCategory: item.materialCategory ?? item.material_category ?? '',
    categoryName: item.categoryName ?? item.category_name ?? '',
    enabled: Number(enabled),
    priorityNo: item.priorityNo ?? item.priority_no ?? '',
    remark: item.remark ?? '',
  }
}
function normalizeSupplier(item = {}) {
  return {
    id: item.id,
    partnerCode: item.partnerCode ?? item.partner_code,
    partnerName: item.partnerName ?? item.partner_name,
  }
}
function rowKey(item, index) { return item.id || `${item.materialCategory}-${item.categoryName}-${item.supplierId}-${index}` }
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) query.categoryName = text
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) query[key] = queryForm[key] })
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await supplierSplitCategoryConfigApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载供应商分组配置失败')
      toast.showErrorToast(response.message || '加载供应商分组配置失败')
      return
    }
    const source = response.rows || response.data?.rows || response.data || []
    const pageRows = (Array.isArray(source) ? source : []).map(normalizeRow)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载供应商分组配置失败')
    toast.showErrorToast(error?.message || '加载供应商分组配置失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) {
  rows.value = []
  total.value = 0
  configRows.value = []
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
  Object.assign(queryForm, { materialCategory: '', categoryName: '', enabled: '' })
  closeFilter()
  refreshList()
}
function resetForm() { Object.assign(form, defaultForm()) }
function openForm(row = null) {
  resetForm()
  editingId.value = row?.id || null
  if (row?.id) Object.assign(form, defaultForm(), normalizeRow(row))
  loadSuppliers()
  formPopup.value?.open?.('bottom')
}
function closeForm() { if (!submitting.value) formPopup.value?.close?.() }
function openDetail(row = {}) {
  detail.value = normalizeRow(row)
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
  if (!hasText(form.materialCategory) || !hasText(form.categoryName) || !form.supplierId) {
    toast.showToast('请填写物料品类、分组名和供应商')
    return false
  }
  return true
}
function buildPayload() {
  return {
    ...form,
    id: editingId.value || form.id,
    supplierId: Number(form.supplierId),
    enabled: Number(form.enabled),
    priorityNo: Number(form.priorityNo) || 1,
  }
}
async function submitForm() {
  if (!validateForm()) return
  submitting.value = true
  try {
    const response = editingId.value ? await supplierSplitCategoryConfigApi.update(buildPayload()) : await supplierSplitCategoryConfigApi.add(buildPayload())
    if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '保存供应商分组配置失败'); return }
    toast.showSuccessToast(editingId.value ? '供应商分组配置已修改' : '供应商分组配置已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}
async function loadSuppliers() {
  if (supplierOptions.value.length) return supplierOptions.value
  const response = await supplierSplitCategoryConfigApi.listSuppliers()
  if (response.code === API_CODE_SUCCESS) supplierOptions.value = (response.rows || response.data || []).map(normalizeSupplier)
  return supplierOptions.value
}
async function openSupplierSelector() {
  supplierKeyword.value = ''
  await loadSuppliers()
  supplierPopup.value?.open?.('bottom')
}
function closeSupplierSelector() { supplierPopup.value?.close?.() }
function selectSupplier(item = {}) {
  form.supplierId = item.id
  form.supplierName = item.partnerName
  closeSupplierSelector()
}
function materialCategoryText(value) { return value === 'steel_plate' ? '钢料' : value === 'hardware_standard' ? '五金' : displayText(value) }
function materialCategoryShortText(value) { return value === 'steel_plate' ? '钢' : value === 'hardware_standard' ? '五' : '-' }
function categoryBadgeClass(value) { return value === 'steel_plate' ? 'type-badge type-steel' : value === 'hardware_standard' ? 'type-badge type-hardware' : 'type-badge type-default' }
function enabledText(value) { return Number(value) === 1 ? '启用' : '停用' }
function enabledClass(value) { return Number(value) === 1 ? 'status-pill status-success' : 'status-pill status-warning' }
function overviewClass(value) { return Number(value) === 1 ? 'overview-card status-success' : 'overview-card status-warning' }

onLoad(async () => {
  initialized.value = await authGuard(['master:supplierSplitCategoryConfig:list'])
  if (initialized.value) {
    loadSuppliers()
    refreshList()
  }
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.config-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.config-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#f0fdf4; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#16a34a; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.config-head,.metric-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head,.overview-card,.selector-row { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.add-fab,.picker-btn,.selector-row { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.config-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.config-card { padding:22rpx; }
.config-head { align-items:center; gap:12rpx; }
.type-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.type-steel { background:#eff6ff; color:#2563eb; }
.type-hardware { background:#ecfdf5; color:#16a34a; }
.type-default { background:#f8fafc; color:#64748b; }
.config-title,.popup-title,.empty-title,.overview-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.config-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; max-width:120rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.remark-box { margin-top:16rpx; padding:14rpx 16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; color:#475569; font-size:23rpx; line-height:1.45; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#16a34a; color:#fff; }
.primary-soft-btn { background:#ecfdf5; color:#16a34a; border:2rpx solid #bbf7d0; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#16a34a; color:#fff; box-shadow:0 16rpx 34rpx rgba(22,163,74,.26); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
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
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.detail-item.wide { grid-column:1 / -1; }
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
