<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="priorityRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">收货供应商</text>
              <text class="page-subtitle">维护收货点下供应商优先级，辅助拆单分组和采购决策</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || priorityRows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索收货点/供应商"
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
              <text class="section-title">优先级配置</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !displayRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无收货供应商</text>
        <text class="empty-desc">请调整筛选条件或新增优先级配置</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="priority-list">
        <view v-for="(item, index) in displayRows" :key="rowKey(item, index)" class="priority-card" @click="openDetail(item)">
          <view class="priority-head">
            <view class="priority-main">
              <text class="priority-title">{{ displayText(item.supplierName) }}</text>
              <text class="priority-subtitle">{{ displayText(item.receiveSiteName) }}</text>
            </view>
            <view :class="priorityTypeClass(item.priorityType)">
              <text>{{ priorityTypeText(item.priorityType) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.priorityLevel) }}</text>
              <text class="metric-label">优先级</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ priorityTypeText(item.priorityType) }}</text>
              <text class="metric-label">类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.id) }}</text>
              <text class="metric-label">配置ID</text>
            </view>
          </view>

          <view v-if="hasText(item.remark)" class="remark-box">
            <text>{{ trimText(item.remark) }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ priorityTip(item.priorityType) }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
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
            <text class="popup-title">筛选收货供应商</text>
            <text class="popup-subtitle">按收货点、供应商和优先级类型筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">收货点</text>
          <button class="picker-box" @click="openSelector('filterSite')">
            <text class="picker-text">{{ selectedFilterSiteName }}</text>
            <view class="picker-arrow">
              <uni-icons type="right" size="16" color="#94a3b8" />
            </view>
          </button>
        </view>

        <view class="field-block">
          <text class="label">供应商</text>
          <button class="picker-box" @click="openSelector('filterSupplier')">
            <text class="picker-text">{{ selectedFilterSupplierName }}</text>
            <view class="picker-arrow">
              <uni-icons type="right" size="16" color="#94a3b8" />
            </view>
          </button>
        </view>

        <view class="field-block">
          <text class="label">类型</text>
          <uni-data-checkbox v-model="queryForm.priorityType" mode="button" :localdata="priorityOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.supplierName, '收货供应商详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.receiveSiteName) }} · {{ priorityTypeText(detail.priorityType) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.priorityType)">
            <view class="overview-icon">
              <text>{{ numberText(detail.priorityLevel) }}</text>
            </view>
            <view class="overview-main">
              <text class="overview-title">{{ priorityTypeText(detail.priorityType) }}</text>
              <text class="overview-desc">{{ priorityTip(detail.priorityType) }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item">
                <text>收货点</text>
                <text>{{ displayText(detail.receiveSiteName) }}</text>
              </view>
              <view class="detail-item">
                <text>供应商</text>
                <text>{{ displayText(detail.supplierName) }}</text>
              </view>
              <view class="detail-item">
                <text>优先级</text>
                <text>{{ numberText(detail.priorityLevel) }}</text>
              </view>
              <view class="detail-item">
                <text>类型</text>
                <text>{{ priorityTypeText(detail.priorityType) }}</text>
              </view>
            </view>
            <view class="remark-detail">
              <text>备注</text>
              <text>{{ displayText(detail.remark, '暂无备注') }}</text>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ formTitle }}</text>
            <text class="popup-subtitle">收货点、供应商和优先级类型为必填项</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label required">收货点</text>
            <button class="picker-box" @click="openSelector('formSite')">
              <text class="picker-text">{{ displayText(form.receiveSiteName, '请选择收货点') }}</text>
              <view class="picker-arrow">
                <uni-icons type="right" size="16" color="#94a3b8" />
              </view>
            </button>
          </view>

          <view class="field-block">
            <text class="label required">供应商</text>
            <button class="picker-box" @click="openSelector('formSupplier')">
              <text class="picker-text">{{ displayText(form.supplierName, '请选择供应商') }}</text>
              <view class="picker-arrow">
                <uni-icons type="right" size="16" color="#94a3b8" />
              </view>
            </button>
          </view>

          <view class="field-block">
            <text class="label required">优先级</text>
            <uni-number-box v-model="form.priorityLevel" :min="1" :max="99" :step="1" :width="108" />
          </view>

          <view class="field-block">
            <text class="label required">类型</text>
            <uni-data-checkbox v-model="form.priorityType" mode="button" :localdata="priorityFormOptions" selected-color="#2f7df6" />
          </view>

          <view class="field-block">
            <text class="label">备注</text>
            <uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">
            {{ submitting ? '保存中...' : '保存' }}
          </button>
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

        <uni-search-bar
          v-model="selectorKeyword"
          class="selector-search"
          radius="18"
          placeholder="搜索"
          cancel-button="none"
          bg-color="#ffffff"
        />

        <scroll-view scroll-y class="selector-scroll">
          <button
            v-for="item in selectorRows"
            :key="selectorKey(item)"
            :class="isSelectorActive(item) ? 'selector-item active' : 'selector-item'"
            @click="selectOption(item)"
          >
            <view>
              <text class="selector-title">{{ optionTitle(item) }}</text>
              <text class="selector-desc">{{ optionDesc(item) }}</text>
            </view>
            <uni-icons v-if="isSelectorActive(item)" type="checkmarkempty" size="22" color="#2563eb" />
          </button>
          <view v-if="!selectorRows.length" class="mini-empty">暂无可选数据</view>
        </scroll-view>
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
import { purchaseReceiveSitePriorityApi } from '../api/purchase/receiveSitePriority'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['purchase:receiveSitePriority:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const selectorPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const keyword = ref('')
const selectorMode = ref('')
const selectorKeyword = ref('')
const priorityRows = ref([])
const receiveSiteOptions = ref([])
const supplierOptions = ref([])
const total = ref(0)
const detail = ref({})
const editingId = ref(null)

const queryForm = reactive({
  receiveSiteId: '',
  supplierId: '',
  priorityType: '',
})

const form = reactive(createEmptyForm())

const priorityOptions = [
  { text: '全部', value: '' },
  { text: '主选', value: 'preferred' },
  { text: '备选', value: 'backup' },
  { text: '普通', value: 'normal' },
  { text: '禁用', value: 'disabled' },
]
const priorityFormOptions = priorityOptions.filter((item) => item.value)
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const canAdd = computed(() => hasAnyPermission(['purchase:receiveSitePriority:add']))
const canEdit = computed(() => hasAnyPermission(['purchase:receiveSitePriority:edit']))
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(keyword.value)) count += 1
  if (queryForm.receiveSiteId) count += 1
  if (queryForm.supplierId) count += 1
  if (hasText(queryForm.priorityType)) count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const activeTypeLabel = computed(() => priorityOptions.find((item) => item.value === queryForm.priorityType)?.text || '全部')
const listTipText = computed(() => `共 ${total.value || displayRows.value.length} 条，类型：${activeTypeLabel.value}`)
const selectedFilterSiteName = computed(() => optionNameById(receiveSiteOptions.value, queryForm.receiveSiteId, '全部收货点', 'siteName'))
const selectedFilterSupplierName = computed(() => optionNameById(supplierOptions.value, queryForm.supplierId, '全部供应商', 'partnerName'))
const formTitle = computed(() => editingId.value ? '编辑收货供应商' : '新增收货供应商')
const selectorTitle = computed(() => selectorMode.value.includes('Site') ? '选择收货点' : '选择供应商')
const selectorSubtitle = computed(() => selectorMode.value.startsWith('filter') ? '用于筛选列表' : '用于保存优先级配置')
const selectorSource = computed(() => selectorMode.value.includes('Site') ? receiveSiteOptions.value : supplierOptions.value)
const selectorRows = computed(() => {
  const text = trimText(selectorKeyword.value).toLowerCase()
  if (!text) return selectorSource.value
  return selectorSource.value.filter((item) => {
    return [item.siteName, item.siteCode, item.partnerName, item.partnerCode].some((value) => trimText(value).toLowerCase().includes(text))
  })
})
const displayRows = computed(() => {
  const text = trimText(keyword.value).toLowerCase()
  if (!text) return priorityRows.value
  return priorityRows.value.filter((item) => {
    return [item.receiveSiteName, item.supplierName, item.remark].some((value) => trimText(value).toLowerCase().includes(text))
  })
})

function createEmptyForm() {
  return {
    id: undefined,
    receiveSiteId: undefined,
    receiveSiteName: '',
    supplierId: undefined,
    supplierName: '',
    priorityLevel: 1,
    priorityType: 'preferred',
    remark: '',
  }
}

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

function numberText(value) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return '0'
  return parsed.toFixed(0)
}

function normalizePriority(row = {}) {
  return {
    ...row,
    id: row.id,
    supplierId: row.supplierId ?? row.supplier_id,
    supplierName: row.supplierName ?? row.supplier_name ?? '',
    receiveSiteId: row.receiveSiteId ?? row.receive_site_id,
    receiveSiteName: row.receiveSiteName ?? row.receive_site_name ?? '',
    priorityLevel: row.priorityLevel ?? row.priority_level ?? 1,
    priorityType: row.priorityType ?? row.priority_type ?? 'normal',
    remark: row.remark ?? '',
  }
}

function normalizeReceiveSite(row = {}) {
  return {
    id: Number(row.id || 0),
    siteName: row.siteName ?? row.site_name ?? '',
    siteCode: row.siteCode ?? row.site_code ?? '',
  }
}

function normalizeSupplier(row = {}) {
  return {
    id: Number(row.id || 0),
    partnerName: row.partnerName ?? row.partner_name ?? row.supplierName ?? row.supplier_name ?? '',
    partnerCode: row.partnerCode ?? row.partner_code ?? '',
  }
}

function priorityTypeText(value) {
  if (value === 'preferred') return '主选'
  if (value === 'backup') return '备选'
  if (value === 'disabled') return '禁用'
  if (value === 'normal') return '普通'
  return displayText(value)
}

function priorityTip(value) {
  if (value === 'preferred') return '优先推荐给该收货点'
  if (value === 'backup') return '主选不可用时作为备选'
  if (value === 'disabled') return '该收货点下不建议选择'
  return '正常参与候选排序'
}

function priorityTypeClass(value) {
  if (value === 'preferred') return 'type-pill type-success'
  if (value === 'backup') return 'type-pill type-warning'
  if (value === 'disabled') return 'type-pill type-danger'
  return 'type-pill type-muted'
}

function overviewClass(value) {
  if (value === 'preferred') return 'overview-card type-success'
  if (value === 'backup') return 'overview-card type-warning'
  if (value === 'disabled') return 'overview-card type-danger'
  return 'overview-card type-muted'
}

function rowKey(item, index) {
  return item.id || `${item.receiveSiteId}-${item.supplierId}` || String(index)
}

function optionNameById(options, id, fallback, field) {
  if (!id) return fallback
  const item = options.find((row) => Number(row.id) === Number(id))
  return item?.[field] || fallback
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  if (queryForm.receiveSiteId) query.receiveSiteId = queryForm.receiveSiteId
  if (queryForm.supplierId) query.supplierId = queryForm.supplierId
  if (hasText(queryForm.priorityType)) query.priorityType = queryForm.priorityType
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await purchaseReceiveSitePriorityApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载收货供应商失败')
      toast.showErrorToast(response.message || '加载收货供应商失败')
      return
    }
    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizePriority)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载收货供应商失败')
    toast.showErrorToast(error?.message || '加载收货供应商失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  priorityRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  priorityRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryRows()
}

function handleSearch() {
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
  keyword.value = ''
  queryForm.receiveSiteId = ''
  queryForm.supplierId = ''
  queryForm.priorityType = ''
  closeFilter()
  refreshList()
}

function openDetail(row = {}) {
  detail.value = normalizePriority(row)
  detailPopup.value?.open?.('bottom')
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) detail.value = {}
}

function assignForm(row = {}) {
  const normalized = normalizePriority(row)
  Object.assign(form, {
    id: normalized.id,
    receiveSiteId: normalized.receiveSiteId,
    receiveSiteName: normalized.receiveSiteName,
    supplierId: normalized.supplierId,
    supplierName: normalized.supplierName,
    priorityLevel: Number(normalized.priorityLevel) || 1,
    priorityType: normalized.priorityType || 'normal',
    remark: normalized.remark,
  })
}

function resetForm() {
  Object.assign(form, createEmptyForm())
}

function openForm(row) {
  if (row) {
    editingId.value = row.id
    assignForm(row)
  } else {
    editingId.value = null
    resetForm()
  }
  formPopup.value?.open?.('bottom')
}

function closeForm() {
  if (submitting.value) return
  formPopup.value?.close?.()
}

function editFromDetail() {
  const row = detail.value
  closeDetail()
  openForm(row)
}

async function submitForm() {
  if (!form.receiveSiteId || !form.supplierId) {
    toast.showToast('请先选择收货点和供应商')
    return
  }
  if (!hasText(form.priorityType)) {
    toast.showToast('请选择优先级类型')
    return
  }
  submitting.value = true
  try {
    const payload = {
      ...form,
      priorityLevel: Number(form.priorityLevel) || 1,
    }
    const response = editingId.value
      ? await purchaseReceiveSitePriorityApi.update(payload)
      : await purchaseReceiveSitePriorityApi.add(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存收货供应商失败')
      return
    }
    toast.showSuccessToast(editingId.value ? '收货供应商已修改' : '收货供应商已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function openSelector(mode) {
  selectorMode.value = mode
  selectorKeyword.value = ''
  selectorPopup.value?.open?.('bottom')
}

function closeSelector() {
  selectorPopup.value?.close?.()
}

function selectorKey(item) {
  return `${selectorMode.value}-${item.id}`
}

function optionTitle(item) {
  return selectorMode.value.includes('Site') ? displayText(item.siteName) : displayText(item.partnerName)
}

function optionDesc(item) {
  return selectorMode.value.includes('Site') ? displayText(item.siteCode, '收货点') : displayText(item.partnerCode, '供应商')
}

function currentSelectorId() {
  if (selectorMode.value === 'filterSite') return queryForm.receiveSiteId
  if (selectorMode.value === 'filterSupplier') return queryForm.supplierId
  if (selectorMode.value === 'formSite') return form.receiveSiteId
  if (selectorMode.value === 'formSupplier') return form.supplierId
  return ''
}

function isSelectorActive(item) {
  return Number(currentSelectorId()) === Number(item.id)
}

function selectOption(item) {
  if (selectorMode.value === 'filterSite') {
    queryForm.receiveSiteId = item.id
  } else if (selectorMode.value === 'filterSupplier') {
    queryForm.supplierId = item.id
  } else if (selectorMode.value === 'formSite') {
    form.receiveSiteId = item.id
    form.receiveSiteName = item.siteName
  } else if (selectorMode.value === 'formSupplier') {
    form.supplierId = item.id
    form.supplierName = item.partnerName
  }
  closeSelector()
}

async function loadOptions() {
  const [siteResponse, supplierResponse] = await Promise.all([
    purchaseReceiveSitePriorityApi.listReceiveSites(),
    purchaseReceiveSitePriorityApi.listSuppliers(),
  ])
  if (siteResponse.code === API_CODE_SUCCESS) {
    receiveSiteOptions.value = (Array.isArray(siteResponse.rows) ? siteResponse.rows : []).map(normalizeReceiveSite)
  }
  if (supplierResponse.code === API_CODE_SUCCESS) {
    supplierOptions.value = (Array.isArray(supplierResponse.rows) ? supplierResponse.rows : []).map(normalizeSupplier)
  }
}

async function initPage() {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  initialized.value = true
  await loadOptions()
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
.summary-card,.priority-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.priority-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.priority-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.picker-box,.selector-item { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.add-fab,.picker-box,.selector-item { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.priority-subtitle,.empty-desc,.popup-subtitle,.overview-desc,.selector-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.priority-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.priority-card { padding:22rpx; }
.priority-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.priority-title,.popup-title,.empty-title,.selector-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.type-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.type-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.type-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.type-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.type-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.type-muted { background:#f1f5f9; border-color:#e2e8f0; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.remark-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fffbeb; color:#92400e; font-size:23rpx; line-height:1.45; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.add-fab { position:fixed; right:28rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; height:78rpx; min-width:160rpx; padding:0 26rpx; border-radius:999rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; box-shadow:0 12rpx 28rpx rgba(37,99,235,.3); font-size:25rpx; font-weight:900; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel,.form-panel,.selector-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll { max-height:68vh; }
.form-scroll { max-height:64vh; }
.overview-card { align-items:center; gap:16rpx; margin-top:20rpx; padding:18rpx; border-radius:18rpx; border:2rpx solid transparent; }
.overview-icon { width:64rpx; height:64rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; background:#fff; }
.overview-icon text { font-size:30rpx; font-weight:900; color:#2563eb; }
.overview-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child,.remark-detail text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child,.remark-detail text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-detail { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.picker-box { width:100%; min-height:76rpx; padding:0 14rpx 0 18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; align-items:center; justify-content:space-between; box-sizing:border-box; color:#0f172a; font-size:25rpx; text-align:left; }
.picker-text { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-arrow { width:48rpx; height:48rpx; margin-left:auto; flex-shrink:0; display:flex; align-items:center; justify-content:flex-end; }
.selector-search { padding:18rpx 0 0 !important; }
.selector-search :deep(.uni-searchbar) { padding:0 !important; }
.selector-scroll { max-height:58vh; margin-top:18rpx; }
.selector-item { width:100%; min-height:96rpx; margin-top:12rpx; padding:18rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; align-items:center; justify-content:space-between; text-align:left; box-sizing:border-box; }
.selector-item.active { background:#eff6ff; border-color:#93c5fd; }
.mini-empty { min-height:180rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.page-bottom-space { height:120rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.filter-actions,.form-actions,.card-actions,.overview-card { gap:0; }
.query-toolbar > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.overview-card > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
