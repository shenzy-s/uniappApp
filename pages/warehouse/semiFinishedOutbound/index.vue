<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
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
              <text class="page-title">半成品出库单</text>
              <text class="page-subtitle">同步电脑端仓储管理半成品出库单，处理委外发货和排产回调</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索出库单号/供应商"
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
              <text class="section-title">出库单列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无半成品出库单</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="outbound-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="outbound-card" @click="openDetail(item)">
          <view class="outbound-head">
            <view class="outbound-main">
              <text class="outbound-title">{{ displayText(item.outboundNo, '未生成出库单号') }}</text>
              <text class="outbound-subtitle">{{ outboundTypeText(item.outboundType) }} · {{ displayText(item.supplierName, '未填写供应商') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ itemCountText(item) }}</text>
              <text class="metric-label">明细数</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ callbackText(item.callbackStatus) }}</text>
              <text class="metric-label">回调状态</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateTimeText(item.outboundTime || item.confirmedAt) }}</text>
              <text class="metric-label">出库时间</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">创建时间</text>
              <text class="info-value">{{ dateTimeText(item.createdAt) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">备注</text>
              <text class="info-value">{{ displayText(item.remark) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.callbackError, '点击查看出库明细') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canConfirm && item.status !== 'confirmed'" class="primary-soft-btn mini-btn" @click.stop="confirmOutbound(item)">确认</button>
              <button v-if="canRetry && item.status === 'confirmed' && item.callbackStatus === 'failed'" class="warning-btn mini-btn" @click.stop="retryCallback(item)">重试</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd" class="add-fab" @click="openCreate">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选出库单</text>
            <text class="popup-subtitle">按状态、回调状态、出库单号和供应商筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">出库单号</text>
          <uni-easyinput v-model="queryForm.outboundNo" placeholder="请输入出库单号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">供应商</text>
          <uni-easyinput v-model="queryForm.supplierName" placeholder="请输入供应商" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">回调状态</text>
          <uni-data-checkbox v-model="queryForm.callbackStatus" mode="button" :localdata="callbackOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.outboundNo, '半成品出库单详情') }}</text>
            <text class="popup-subtitle">{{ statusText(detail.status) }} · {{ callbackText(detail.callbackStatus) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="statusClass(detail.status, 'overview-card')">
            <view class="overview-icon">
              <uni-icons :type="detail.status === 'confirmed' ? 'checkmarkempty' : 'compose'" size="20" :color="detail.status === 'confirmed' ? '#16a34a' : '#64748b'" />
            </view>
            <view class="overview-main">
              <text class="overview-title">{{ statusText(detail.status) }}</text>
              <text class="overview-desc">{{ displayText(detail.supplierName, '未填写供应商') }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item"><text>出库单号</text><text>{{ displayText(detail.outboundNo) }}</text></view>
              <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
              <view class="detail-item"><text>类型</text><text>{{ outboundTypeText(detail.outboundType) }}</text></view>
              <view class="detail-item"><text>供应商</text><text>{{ displayText(detail.supplierName) }}</text></view>
              <view class="detail-item"><text>回调状态</text><text>{{ callbackText(detail.callbackStatus) }}</text></view>
              <view class="detail-item"><text>出库时间</text><text>{{ dateTimeText(detail.outboundTime || detail.confirmedAt) }}</text></view>
              <view class="detail-item"><text>创建时间</text><text>{{ dateTimeText(detail.createdAt) }}</text></view>
            </view>
            <view class="remark-detail">
              <text>回调错误</text>
              <text>{{ displayText(detail.callbackError, '暂无') }}</text>
            </view>
            <view class="remark-detail">
              <text>备注</text>
              <text>{{ displayText(detail.remark, '暂无备注') }}</text>
            </view>
          </view>

          <view class="detail-section">
            <text class="section-title small">出库明细</text>
            <view v-if="!detailItems.length" class="mini-empty">暂无明细</view>
            <view v-for="(item, index) in detailItems" :key="detailItemKey(item, index)" class="line-card">
              <view class="line-head">
                <text class="line-title">{{ displayText(item.inventoryNo) }}</text>
                <text class="line-qty">{{ numberText(item.quantity) }}</text>
              </view>
              <view class="line-field-grid">
                <view class="line-field"><text>库存编号</text><text>{{ displayText(item.inventoryNo) }}</text></view>
                <view class="line-field"><text>模具编号</text><text>{{ displayText(item.moldNo) }}</text></view>
                <view class="line-field"><text>零件编号</text><text>{{ displayText(item.partNo) }}</text></view>
                <view class="line-field"><text>零件名称</text><text>{{ displayText(item.partName) }}</text></view>
                <view class="line-field"><text>数量</text><text>{{ numberText(item.quantity) }}</text></view>
                <view class="line-field"><text>callbackRef</text><text>{{ displayText(item.callbackRef) }}</text></view>
              </view>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canConfirm && detail.status !== 'confirmed'" class="primary-soft-btn action-btn" @click="confirmOutbound(detail)">确认出库</button>
          <button v-if="canRetry && detail.status === 'confirmed' && detail.callbackStatus === 'failed'" class="warning-btn action-btn" @click="retryCallback(detail)">重试回调</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="createPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">新增半成品出库单</text>
            <text class="popup-subtitle">从可用半成品库存选择明细，保存后可确认真实发货</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeCreate">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label">供应商</text>
            <uni-easyinput v-model="form.supplierName" placeholder="请输入委外供应商" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">备注</text>
            <uni-easyinput v-model="form.remark" placeholder="请输入备注" :input-border="false" :styles="inputStyles" />
          </view>

          <view class="selector-head">
            <view>
              <text class="section-title small">出库明细</text>
              <text class="section-tip">已选 {{ form.items.length }} 条</text>
            </view>
            <button class="primary-soft-btn picker-btn" @click="openInventoryPicker">选择库存</button>
          </view>

          <view v-if="!form.items.length" class="mini-empty">请先选择可出库半成品</view>
          <view v-for="(item, index) in form.items" :key="item.inventoryId" class="selected-card">
            <view class="line-head">
              <text class="line-title">{{ displayText(item.inventoryNo) }}</text>
              <button class="remove-btn" @click="removeItem(index)">移除</button>
            </view>
            <view class="line-meta">
              <text>{{ displayText(item.moldNo) }} / {{ displayText(item.partNo) }}</text>
              <text>{{ displayText(item.partName) }}</text>
            </view>
            <view class="field-block compact">
              <text class="label required">出库数量</text>
              <uni-easyinput v-model="item.quantity" type="number" placeholder="请输入数量" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeCreate">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitCreate">{{ submitting ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="inventoryPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择可出库半成品</text>
            <text class="popup-subtitle">仅显示可用半成品库存</text>
          </view>
          <button class="popup-close" @click="closeInventoryPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="inventory-query">
          <uni-easyinput v-model="inventoryQuery.moldNo" placeholder="模具编号" :input-border="false" :styles="inputStyles" />
          <uni-easyinput v-model="inventoryQuery.partNo" placeholder="零件编号" :input-border="false" :styles="inputStyles" />
          <button class="primary-soft-btn query-btn" @click="loadInventoryList">搜索</button>
        </view>
        <scroll-view scroll-y class="picker-scroll">
          <view v-if="inventoryLoading" class="mini-empty">正在加载库存...</view>
          <view v-else-if="!inventoryRows.length" class="mini-empty">暂无可出库半成品</view>
          <view v-for="(item, index) in inventoryRows" :key="inventoryKey(item, index)" class="inventory-option" @click="addItem(item)">
            <view class="line-head">
              <text class="line-title">{{ displayText(item.inventoryNo) }}</text>
              <text class="line-qty">{{ numberText(item.quantity) }}</text>
            </view>
            <view class="line-meta">
              <text>{{ displayText(item.moldNo) }} / {{ displayText(item.partNo) }}</text>
              <text>{{ displayText(item.partName) }}</text>
            </view>
            <text class="line-callback">{{ inventoryStatusText(item.inventoryStatus) }} · {{ displayText(item.completedOperationText, '未填写工序') }}</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="confirmPopup" type="center" background-color="transparent">
      <view class="confirm-dialog">
        <text class="confirm-title">{{ confirmState.title }}</text>
        <text class="confirm-desc">{{ confirmState.desc }}</text>
        <view class="confirm-actions">
          <button class="confirm-cancel-btn" @click="closeConfirm">取消</button>
          <button class="confirm-danger-btn" @click="submitConfirm">确认</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { useToast } from '../../../hooks/useToast'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { partInventoryApi } from '../../../api/warehouse/partInventory'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['warehouse:partInventoryOutbound:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const createPopup = ref(null)
const inventoryPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const inventoryLoading = ref(false)
const pagingRows = ref([])
const rows = ref([])
const inventoryRows = ref([])
const total = ref(0)
const keyword = ref('')
const detail = ref({})

const queryForm = reactive({
  outboundNo: '',
  supplierName: '',
  status: '',
  callbackStatus: '',
})
const inventoryQuery = reactive({
  pageNum: 1,
  pageSize: 50,
  inventoryType: 'semi_finished',
  inventoryStatus: 'available',
  moldNo: '',
  partNo: '',
})
const form = reactive(createEmptyForm())
const confirmState = reactive({
  title: '',
  desc: '',
  action: null,
})

const statusOptions = [
  { text: '全部', value: '' },
  { text: '草稿', value: 'draft' },
  { text: '已确认', value: 'confirmed' },
]
const callbackOptions = [
  { text: '全部', value: '' },
  { text: '成功', value: 'success' },
  { text: '失败', value: 'failed' },
  { text: '重试中', value: 'retrying' },
]
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const canAdd = computed(() => hasAnyPermission(['warehouse:partInventoryOutbound:add']))
const canConfirm = computed(() => hasAnyPermission(['warehouse:partInventoryOutbound:confirm']))
const canRetry = computed(() => hasAnyPermission(['warehouse:partInventoryOutbound:callbackRetry']))
const detailItems = computed(() => Array.isArray(detail.value?.items) ? detail.value.items.map(normalizeOutboundItem) : [])
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(keyword.value)) count += 1
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) count += 1
  })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 张出库单`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

function createEmptyForm() {
  return {
    outboundType: 'outsource',
    supplierName: '',
    remark: '',
    items: [],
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

function toNumber(value) {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  const numberValue = toNumber(value)
  return Number.isInteger(numberValue) ? String(numberValue) : numberValue.toFixed(3).replace(/\.?0+$/, '')
}

function dateTimeText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 16)
}

function normalizeOutbound(row = {}) {
  const items = row.items ?? row.detailList ?? row.detail_list ?? row.details ?? row.lines ?? []
  return {
    ...row,
    id: row.id,
    outboundNo: row.outboundNo ?? row.outbound_no,
    outboundType: row.outboundType ?? row.outbound_type,
    status: row.status ?? 'draft',
    supplierName: row.supplierName ?? row.supplier_name,
    outboundTime: row.outboundTime ?? row.outbound_time,
    callbackStatus: row.callbackStatus ?? row.callback_status,
    callbackError: row.callbackError ?? row.callback_error,
    createdAt: row.createdAt ?? row.created_at,
    confirmedAt: row.confirmedAt ?? row.confirmed_at,
    remark: row.remark,
    items: Array.isArray(items) ? items.map(normalizeOutboundItem) : [],
  }
}

function normalizeOutboundItem(row = {}) {
  return {
    ...row,
    id: row.id,
    outboundId: row.outboundId ?? row.outbound_id,
    inventoryId: row.inventoryId ?? row.inventory_id,
    inventoryNo: row.inventoryNo ?? row.inventory_no,
    moldNo: row.moldNo ?? row.mold_no,
    partNo: row.partNo ?? row.part_no,
    partName: row.partName ?? row.part_name,
    quantity: row.quantity,
    callbackRef: row.callbackRef ?? row.callback_ref,
    sourceOrderNo: row.sourceOrderNo ?? row.source_order_no,
  }
}

function normalizeInventory(row = {}) {
  return {
    ...row,
    id: row.id,
    inventoryNo: row.inventoryNo ?? row.inventory_no,
    moldNo: row.moldNo ?? row.mold_no,
    partNo: row.partNo ?? row.part_no,
    partName: row.partName ?? row.part_name,
    quantity: row.quantity,
    callbackRef: row.callbackRef ?? row.callback_ref,
    inventoryStatus: row.inventoryStatus ?? row.inventory_status,
    completedOperationText: row.completedOperationText ?? row.completed_operation_text,
  }
}

function rowKey(item, index) {
  return item.id || item.outboundNo || String(index)
}

function detailItemKey(item, index) {
  return item.id || item.inventoryId || `${item.inventoryNo}-${index}`
}

function inventoryKey(item, index) {
  return item.id || item.inventoryNo || String(index)
}

function outboundTypeText(value) {
  return value === 'outsource' ? '委外' : displayText(value)
}

function statusText(value) {
  return { draft: '草稿', confirmed: '已确认' }[value] || displayText(value)
}

function statusClass(value, base = 'status-pill') {
  if (value === 'confirmed') return `${base} status-success`
  return `${base} status-info`
}

function callbackText(value) {
  return { success: '成功', failed: '失败', retrying: '重试中' }[value] || '未回调'
}

function inventoryStatusText(value) {
  return {
    available: '可用',
    locked: '锁定',
    waiting_full_return: '待回齐',
    quality_hold: '质量锁定',
    depleted: '已扣完',
  }[value] || displayText(value)
}

function itemCountText(item = {}) {
  const count = Array.isArray(item.items) ? item.items.length : Number(item.itemCount ?? item.item_count ?? 0)
  return count ? String(count) : '-'
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
  }
  const text = trimText(keyword.value)
  if (text) {
    if (/^(OUT|CK|SO|SF)/i.test(text)) query.outboundNo = text
    else query.supplierName = text
  }
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) query[key] = queryForm[key]
  })
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await partInventoryApi.listSemiFinishedOutbound(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载半成品出库单失败')
      toast.showErrorToast(response.message || '加载半成品出库单失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeOutbound)
    total.value = Number(response.total ?? pageRows.length) || 0
    const list = pageNo === 1 ? pageRows : [...rows.value, ...pageRows]
    loaded.value = true
    completePaging(list, total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载半成品出库单失败')
    toast.showErrorToast(error?.message || '加载半成品出库单失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(pageList, noMore)
    return
  }
  paging.value?.completeByTotal?.(pageList, totalCount)
}

function completePagingError(message) {
  rows.value = []
  total.value = 0
  pagingRows.value = []
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryRows()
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
  keyword.value = ''
  Object.keys(queryForm).forEach((key) => {
    queryForm[key] = ''
  })
  closeFilter()
  refreshList()
}

async function openDetail(row = {}) {
  const normalized = normalizeOutbound(row)
  detail.value = normalized
  detailPopup.value?.open?.('bottom')
  if (!normalized.id) return
  const response = await partInventoryApi.getSemiFinishedOutbound(normalized.id)
  if (response.code === API_CODE_SUCCESS && response.data) {
    detail.value = normalizeOutbound(response.data)
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) detail.value = {}
}

function resetForm() {
  Object.assign(form, createEmptyForm())
}

function openCreate() {
  resetForm()
  createPopup.value?.open?.('bottom')
  loadInventoryList()
}

function closeCreate() {
  if (submitting.value) return
  createPopup.value?.close?.()
}

function openInventoryPicker() {
  inventoryPopup.value?.open?.('bottom')
  loadInventoryList()
}

function closeInventoryPicker() {
  inventoryPopup.value?.close?.()
}

async function loadInventoryList() {
  inventoryLoading.value = true
  try {
    const response = await partInventoryApi.list({
      pageNum: 1,
      pageSize: 50,
      inventoryType: 'semi_finished',
      inventoryStatus: 'available',
      moldNo: inventoryQuery.moldNo,
      partNo: inventoryQuery.partNo,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载可出库半成品失败')
      return
    }
    inventoryRows.value = (response.rows || []).map(normalizeInventory)
  } finally {
    inventoryLoading.value = false
  }
}

function addItem(row = {}) {
  const item = normalizeInventory(row)
  if (!item.id) return
  if (form.items.some((selected) => Number(selected.inventoryId) === Number(item.id))) {
    toast.showToast('该库存已在明细中')
    return
  }
  form.items.push({
    inventoryId: item.id,
    inventoryNo: item.inventoryNo,
    quantity: numberText(item.quantity),
    callbackRef: item.callbackRef,
    moldNo: item.moldNo,
    partNo: item.partNo,
    partName: item.partName,
  })
}

function removeItem(index) {
  form.items.splice(index, 1)
}

function buildCreatePayload() {
  return {
    outboundType: 'outsource',
    supplierName: trimText(form.supplierName),
    remark: trimText(form.remark),
    items: form.items.map((item) => ({
      inventoryId: item.inventoryId,
      inventoryNo: item.inventoryNo,
      quantity: toNumber(item.quantity),
      callbackRef: item.callbackRef,
      moldNo: item.moldNo,
      partNo: item.partNo,
      partName: item.partName,
    })),
  }
}

async function submitCreate() {
  if (!form.items.length) {
    toast.showToast('请至少选择一条出库明细')
    return
  }
  if (form.items.some((item) => toNumber(item.quantity) <= 0)) {
    toast.showToast('请检查出库数量')
    return
  }
  submitting.value = true
  try {
    const response = await partInventoryApi.createSemiFinishedOutbound(buildCreatePayload())
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '新增半成品出库单失败')
      return
    }
    toast.showSuccessToast('半成品出库单已新增')
    closeCreate()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function openConfirm(title, desc, action) {
  confirmState.title = title
  confirmState.desc = desc
  confirmState.action = action
  confirmPopup.value?.open?.('center')
}

function closeConfirm() {
  confirmPopup.value?.close?.()
  confirmState.action = null
}

async function submitConfirm() {
  const action = confirmState.action
  if (!action || submitting.value) return
  submitting.value = true
  try {
    await action()
    closeConfirm()
  } finally {
    submitting.value = false
  }
}

function confirmOutbound(row = {}) {
  if (!row.id) return
  openConfirm(
    '确认出库',
    `确认出库单 ${displayText(row.outboundNo)} 已真实发货？`,
    async () => {
      const response = await partInventoryApi.confirmSemiFinishedOutbound(row.id)
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '确认出库失败')
        return
      }
      toast.showSuccessToast('确认成功')
      closeDetail()
      refreshList()
    }
  )
}

function retryCallback(row = {}) {
  if (!row.id) return
  openConfirm(
    '重试回调',
    `重新发送出库单 ${displayText(row.outboundNo)} 的排产回调？`,
    async () => {
      const response = await partInventoryApi.retrySemiFinishedOutboundCallback(row.id)
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '重试回调失败')
        return
      }
      toast.showSuccessToast('已重试')
      closeDetail()
      refreshList()
    }
  )
}

async function initPage() {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  initialized.value = true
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
.summary-card,.outbound-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.outbound-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.outbound-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.confirm-actions,.selector-head,.line-head,.inventory-query { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.remove-btn,.query-btn,.confirm-cancel-btn,.confirm-danger-btn,.add-fab { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-title.small { font-size:28rpx; }
.section-tip,.outbound-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.outbound-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.outbound-card { padding:22rpx; }
.outbound-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.outbound-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-info { background:#f8fafc; border-color:#dbe5f1; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.warning-btn { background:#fff7ed; color:#f97316; border:2rpx solid #fed7aa; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.picker-btn { width:176rpx; height:62rpx; font-size:23rpx; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 34rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel,.form-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.field-block.compact { margin-top:14rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll,.form-scroll { max-height:68vh; }
.picker-scroll { max-height:62vh; margin-top:16rpx; }
.overview-card { align-items:center; gap:16rpx; margin-top:20rpx; padding:18rpx; border-radius:18rpx; border:2rpx solid transparent; }
.overview-icon { width:56rpx; height:56rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; background:#fff; }
.overview-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child,.remark-detail text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child,.remark-detail text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-detail { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.line-card,.selected-card,.inventory-option { margin-top:14rpx; padding:18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #e2e8f0; }
.line-head { align-items:center; justify-content:space-between; gap:12rpx; }
.line-title { flex:1; min-width:0; font-size:26rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.line-qty { flex-shrink:0; font-size:26rpx; font-weight:900; color:#2563eb; }
.line-meta { margin-top:10rpx; display:flex; flex-direction:column; gap:6rpx; color:#475569; font-size:23rpx; line-height:1.4; }
.line-callback { display:block; margin-top:10rpx; color:#94a3b8; font-size:21rpx; word-break:break-all; }
.line-field-grid { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; margin-top:12rpx; }
.line-field { min-width:0; padding:12rpx; border-radius:14rpx; background:#fff; border:2rpx solid #edf2f7; }
.line-field text:first-child { display:block; color:#64748b; font-size:21rpx; }
.line-field text:last-child { display:block; margin-top:6rpx; color:#0f172a; font-size:23rpx; font-weight:800; line-height:1.35; word-break:break-all; }
.mini-empty { min-height:120rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; text-align:center; }
.selector-head { align-items:center; justify-content:space-between; gap:16rpx; margin-top:24rpx; padding-top:18rpx; border-top:2rpx solid #eef2f7; }
.remove-btn { width:96rpx; height:50rpx; border-radius:14rpx; background:#fef2f2; color:#dc2626; font-size:22rpx; font-weight:900; }
.inventory-query { align-items:center; gap:10rpx; margin-top:18rpx; }
.inventory-query > :deep(.uni-easyinput) { flex:1; min-width:0; }
.query-btn { width:108rpx; height:70rpx; font-size:23rpx; }
.confirm-dialog { width:620rpx; max-width:86vw; padding:28rpx; border-radius:22rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.confirm-desc { display:block; margin-top:14rpx; font-size:25rpx; line-height:1.55; color:#475569; }
.confirm-actions { gap:14rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.confirm-cancel-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.confirm-danger-btn { background:#2563eb; color:#fff; }
.page-bottom-space { height:140rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.filter-actions,.form-actions,.card-actions,.card-foot,.overview-card,.confirm-actions,.selector-head,.line-head,.inventory-query { gap:0; }
.query-toolbar > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.card-foot > * + *,.overview-card > * + *,.confirm-actions > * + *,.selector-head > * + *,.line-head > * + *,.inventory-query > * + * { margin-left:12rpx; }
/* #endif */
</style>
