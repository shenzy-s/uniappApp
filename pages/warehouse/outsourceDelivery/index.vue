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
              <text class="page-title">委外发货</text>
              <text class="page-subtitle">同步电脑端仓储管理委外发货，确认物料库或半成品库发往加工商</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索工单/模具/零件"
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
              <text class="section-title">待发货明细</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无委外发货明细</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="task-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="task-card">
          <view class="task-head">
            <view class="task-main">
              <text class="task-title">{{ displayText(item.orderNo, '未关联工单') }}</text>
              <text class="task-subtitle">{{ displayText(item.moldCode) }} · {{ displayText(item.partNo) }} · {{ displayText(item.partName) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.qty) }}</text>
              <text class="metric-label">待发数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ sourceText(item.sourceType) }}</text>
              <text class="metric-label">来源</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.shipmentId) }}</text>
              <text class="metric-label">发货单ID</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">加工商</text>
              <text class="info-value">{{ processorName(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">收货地址</text>
              <text class="info-value">{{ processorAddress(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">发货时间</text>
              <text class="info-value">{{ dateTimeText(item.shippedAt) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">备注</text>
              <text class="info-value">{{ displayText(item.remark) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">待发货ID {{ displayText(item.id) }}</text>
            <view class="card-actions">
              <button v-if="canShip && item.status === 'pending'" class="primary-soft-btn mini-btn wide" @click="openConfirm(item)">确认发货</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canShip" class="add-fab" @click="openAddDelivery">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选委外发货</text>
            <text class="popup-subtitle">按工单、模具、零件、来源和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">工单号</text>
          <uni-easyinput v-model="queryForm.orderNo" placeholder="请输入委外工单号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">模具号</text>
          <uni-easyinput v-model="queryForm.moldCode" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">零件号</text>
          <uni-easyinput v-model="queryForm.partNo" placeholder="请输入零件号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">来源</text>
          <uni-data-checkbox v-model="queryForm.sourceType" mode="button" :localdata="sourceOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="shipPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ shipTitle }}</text>
            <text class="popup-subtitle">{{ selectedSummary || '请选择同一工单、同一来源的待发货明细' }}</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeShip">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view v-if="shipMode === 'add'" class="picker-query">
            <uni-easyinput v-model="pendingQuery.orderNo" placeholder="工单号" :input-border="false" :styles="inputStyles" />
            <uni-easyinput v-model="pendingQuery.partNo" placeholder="零件号" :input-border="false" :styles="inputStyles" />
            <button class="primary-soft-btn query-btn" @click="loadPendingTasks">搜索</button>
          </view>

          <view v-if="pendingLoading" class="mini-empty">正在加载待发货明细...</view>
          <view v-else-if="!pendingRows.length" class="mini-empty">暂无可发货明细</view>
          <view v-for="(item, index) in pendingRows" :key="pendingKey(item, index)" :class="isSelected(item) ? 'select-card active' : 'select-card'" @click="toggleSelection(item)">
            <view class="line-head">
              <text class="line-title">{{ displayText(item.orderNo) }}</text>
              <view :class="isSelected(item) ? 'select-dot active' : 'select-dot'">
                <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
              </view>
            </view>
            <view class="line-meta">
              <text>{{ displayText(item.moldCode) }} / {{ displayText(item.partNo) }} / {{ displayText(item.partName) }}</text>
              <text>{{ sourceText(item.sourceType) }} · 数量 {{ numberText(item.qty) }} · {{ processorName(item) }}</text>
            </view>
          </view>

          <view class="field-block">
            <text class="label">物流公司</text>
            <uni-easyinput v-model="shipForm.logisticsCompany" placeholder="请输入物流公司" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">运单号</text>
            <uni-easyinput v-model="shipForm.trackingNo" placeholder="请输入运单号" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">备注</text>
            <uni-easyinput v-model="shipForm.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeShip">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting || !selectedTasks.length" @click="submitShip">{{ submitting ? '提交中...' : '确认发货' }}</button>
        </view>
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
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { outsourceDeliveryApi } from '../api/warehouse/outsourceDelivery'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['warehouse:outsourceDelivery:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const shipPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const pendingLoading = ref(false)
const submitting = ref(false)
const pagingRows = ref([])
const rows = ref([])
const pendingRows = ref([])
const selectedTasks = ref([])
const total = ref(0)
const keyword = ref('')
const shipMode = ref('add')
const routeOrderId = ref('')

const queryForm = reactive({
  orderNo: '',
  moldCode: '',
  partNo: '',
  sourceType: '',
  status: 'pending',
})
const pendingQuery = reactive({
  orderNo: '',
  partNo: '',
})
const shipForm = reactive({
  logisticsCompany: '',
  trackingNo: '',
  remark: '',
})
const confirmState = reactive({
  title: '',
  desc: '',
  action: null,
})

const sourceOptions = [
  { text: '全部', value: '' },
  { text: '物料库', value: 'material_stock' },
  { text: '半成品库', value: 'semi_finished_stock' },
]
const statusOptions = [
  { text: '全部', value: '' },
  { text: '待发货', value: 'pending' },
  { text: '已发货', value: 'shipped' },
  { text: '已取消', value: 'cancelled' },
]
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const canShip = computed(() => hasAnyPermission(['warehouse:outsourceDelivery:ship']))
const shipTitle = computed(() => shipMode.value === 'quick' ? '确认委外发货' : '新增委外发货')
const selectedSummary = computed(() => {
  if (!selectedTasks.value.length) return ''
  const first = selectedTasks.value[0]
  const qty = selectedTasks.value.reduce((sum, row) => sum + toNumber(row.qty), 0)
  return `生成 1 张${sourceText(first.sourceType)}委外发货单，工单 ${displayText(first.orderNo)}，明细 ${selectedTasks.value.length} 条，数量 ${numberText(qty)}`
})
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(keyword.value)) count += 1
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) count += 1
  })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条委外发货明细`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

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

function normalizeTask(row = {}) {
  return {
    ...row,
    id: row.id,
    orderId: row.orderId ?? row.order_id,
    orderNo: row.orderNo ?? row.order_no,
    orderPartId: row.orderPartId ?? row.order_part_id,
    partNo: row.partNo ?? row.part_no,
    partName: row.partName ?? row.part_name,
    moldCode: row.moldCode ?? row.mold_code,
    sourceType: row.sourceType ?? row.source_type,
    responsibleName: row.responsibleName ?? row.responsible_name,
    materialSupplierName: row.materialSupplierName ?? row.material_supplier_name,
    purchaseOrderNo: row.purchaseOrderNo ?? row.purchase_order_no,
    qty: row.qty,
    status: row.status,
    shipmentId: row.shipmentId ?? row.shipment_id,
    payload: row.payload || {},
    shippedAt: row.shippedAt ?? row.shipped_at,
    createdAt: row.createdAt ?? row.created_at,
    remark: row.remark,
  }
}

function rowKey(item, index) {
  return item.id || `${item.orderNo}-${item.partNo}-${index}`
}

function pendingKey(item, index) {
  return item.id || String(index)
}

function sourceText(value) {
  if (value === 'material_stock') return '物料库'
  if (value === 'semi_finished_stock') return '半成品库'
  if (value === 'purchase_direct') return '供应商直发'
  return displayText(value)
}

function statusText(value) {
  if (value === 'pending') return '待发货'
  if (value === 'shipped') return '已发货'
  if (value === 'cancelled') return '已取消'
  return displayText(value)
}

function statusClass(value) {
  if (value === 'pending') return 'status-pill status-warning'
  if (value === 'shipped') return 'status-pill status-success'
  return 'status-pill status-info'
}

function processorName(row = {}) {
  return row.payload?.processorName || row.responsibleName || '-'
}

function processorAddress(row = {}) {
  return row.payload?.processorAddress || '-'
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
  }
  const text = trimText(keyword.value)
  if (text) {
    if (/^(WO|WW|OUT|GD|ORDER)/i.test(text)) query.orderNo = text
    else if (/^[A-Z]{1,4}[-_]?\d+/i.test(text)) query.partNo = text
    else query.moldCode = text
  }
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) query[key] = queryForm[key]
  })
  if (hasText(routeOrderId.value)) query.orderId = routeOrderId.value
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await outsourceDeliveryApi.listTasks(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载委外发货失败')
      toast.showErrorToast(response.message || '加载委外发货失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeTask)
    total.value = Number(response.total ?? pageRows.length) || 0
    const list = pageNo === 1 ? pageRows : [...rows.value, ...pageRows]
    loaded.value = true
    completePaging(list, total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载委外发货失败')
    toast.showErrorToast(error?.message || '加载委外发货失败')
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
  queryForm.orderNo = ''
  queryForm.moldCode = ''
  queryForm.partNo = ''
  queryForm.sourceType = ''
  queryForm.status = 'pending'
  closeFilter()
  refreshList()
}

function resetShipForm(remark = '') {
  shipForm.logisticsCompany = ''
  shipForm.trackingNo = ''
  shipForm.remark = remark || ''
}

function openAddDelivery() {
  shipMode.value = 'add'
  resetShipForm()
  selectedTasks.value = []
  pendingRows.value = []
  pendingQuery.orderNo = queryForm.orderNo
  pendingQuery.partNo = queryForm.partNo
  shipPopup.value?.open?.('bottom')
  loadPendingTasks()
}

function openConfirm(row = {}) {
  const task = normalizeTask(row)
  shipMode.value = 'quick'
  resetShipForm(task.remark || '')
  pendingRows.value = [task]
  selectedTasks.value = [task]
  shipPopup.value?.open?.('bottom')
}

function closeShip() {
  if (submitting.value) return
  shipPopup.value?.close?.()
}

async function loadPendingTasks() {
  pendingLoading.value = true
  try {
    const response = await outsourceDeliveryApi.listTasks({
      pageNum: 1,
      pageSize: 200,
      status: 'pending',
      orderId: routeOrderId.value || undefined,
      orderNo: pendingQuery.orderNo || queryForm.orderNo,
      moldCode: queryForm.moldCode,
      partNo: pendingQuery.partNo || queryForm.partNo,
      sourceType: queryForm.sourceType,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载待发货明细失败')
      return
    }
    pendingRows.value = (response.rows || []).map(normalizeTask)
    if (!pendingRows.value.length) toast.showToast('当前没有可发货的委外待发货明细')
  } finally {
    pendingLoading.value = false
  }
}

function isSameGroup(target, first) {
  return Number(target.orderId) === Number(first.orderId) && target.sourceType === first.sourceType
}

function isSelected(item = {}) {
  return selectedTasks.value.some((row) => Number(row.id) === Number(item.id))
}

function toggleSelection(row = {}) {
  const task = normalizeTask(row)
  if (task.status !== 'pending') return
  if (isSelected(task)) {
    selectedTasks.value = selectedTasks.value.filter((item) => Number(item.id) !== Number(task.id))
    return
  }
  if (selectedTasks.value.length && !isSameGroup(task, selectedTasks.value[0])) {
    toast.showToast('同一张发货单只能选择同一工单、同一来源的明细')
    return
  }
  selectedTasks.value = [...selectedTasks.value, task]
}

function isSameShipmentGroup(rows = []) {
  if (!rows.length) return false
  const first = rows[0]
  return rows.every((row) => isSameGroup(row, first))
}

function sourceAvailableQty(part = {}, sourceType = '') {
  const remaining = toNumber(part.remaining_qty ?? part.remainingQty)
  if (sourceType === 'purchase_direct') {
    return Math.min(remaining, toNumber(part.purchase_qty ?? part.purchaseQty))
  }
  if (sourceType === 'semi_finished_stock') {
    return Math.min(remaining, toNumber(part.semi_finished_qty ?? part.semiFinishedQty))
  }
  return Math.min(remaining, toNumber(part.inventory_qty ?? part.inventoryQty))
}

function supplySourceLabel(value) {
  return sourceText(value)
}

async function validateSelectedSupplyAvailability(tasks = []) {
  const first = tasks[0]
  if (!first?.orderId) return ''
  const response = await outsourceDeliveryApi.getSupplyInfo(first.orderId)
  if (response.code !== API_CODE_SUCCESS) {
    return response.message || '加载供料数据失败'
  }
  const parts = Array.isArray(response.data?.parts) ? response.data.parts : []
  for (const task of tasks) {
    const part = parts.find((item) => Number(item.id) === Number(task.orderPartId))
    if (!part) continue
    const allowedSources = Array.isArray(part.allowed_sources)
      ? part.allowed_sources
      : (Array.isArray(part.allowedSources) ? part.allowedSources : [])
    if (allowedSources.length && !allowedSources.includes(task.sourceType)) {
      return `零件 ${displayText(task.partNo)} 不允许从${supplySourceLabel(task.sourceType)}供料`
    }
    const availableQty = sourceAvailableQty(part, task.sourceType)
    const shipQty = toNumber(task.qty)
    if (availableQty < shipQty) {
      return `零件 ${displayText(task.partNo)} ${supplySourceLabel(task.sourceType)}库存不足：可发 ${numberText(availableQty)}，本次发货 ${numberText(shipQty)}`
    }
  }
  return ''
}

function submitShip() {
  if (!selectedTasks.value.length) {
    toast.showToast('请选择待发货明细')
    return
  }
  if (!isSameShipmentGroup(selectedTasks.value)) {
    toast.showToast('同一张发货单只能选择同一工单、同一来源的明细')
    return
  }
  const summary = selectedTasks.value.map((task) => `${task.partNo || '-'} x ${numberText(task.qty)}`).join('，')
  openConfirmDialog(
    '确认委外发货',
    `确认以下明细已发货并生成正式发货单？${summary}`,
    async () => {
      const availabilityError = await validateSelectedSupplyAvailability(selectedTasks.value)
      if (availabilityError) {
        toast.showErrorToast(availabilityError)
        return
      }
      const response = await outsourceDeliveryApi.confirmShipped({
        task_ids: selectedTasks.value.map((task) => task.id),
        logistics_company: trimText(shipForm.logisticsCompany) || undefined,
        tracking_no: trimText(shipForm.trackingNo) || undefined,
        remark: trimText(shipForm.remark) || undefined,
      })
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '确认委外发货失败')
        return
      }
      toast.showSuccessToast(response.message && response.message !== 'success' ? response.message : '已生成委外原料发货单')
      closeShip()
      refreshList()
    }
  )
}

function openConfirmDialog(title, desc, action) {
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

async function initPage(options = {}) {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  routeOrderId.value = trimText(options.order_id || options.orderId)
  if (hasText(options.orderNo || options.order_no)) {
    queryForm.orderNo = trimText(options.orderNo || options.order_no)
    pendingQuery.orderNo = queryForm.orderNo
  }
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
.summary-card,.task-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.task-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.task-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.line-head,.picker-query,.confirm-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.confirm-cancel-btn,.confirm-danger-btn,.add-fab { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.task-subtitle,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.task-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.task-card { padding:22rpx; }
.task-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.task-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-info { background:#f8fafc; border-color:#dbe5f1; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.mini-btn.wide { width:146rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 34rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.form-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.form-scroll { max-height:68vh; }
.picker-query { align-items:center; gap:10rpx; margin-top:18rpx; }
.picker-query > :deep(.uni-easyinput) { flex:1; min-width:0; }
.query-btn { width:108rpx; height:70rpx; font-size:23rpx; }
.select-card { margin-top:14rpx; padding:18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #e2e8f0; }
.select-card.active { background:#eff6ff; border-color:#93c5fd; }
.line-head { align-items:center; justify-content:space-between; gap:12rpx; }
.line-title { flex:1; min-width:0; font-size:26rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.line-meta { margin-top:10rpx; display:flex; flex-direction:column; gap:6rpx; color:#475569; font-size:23rpx; line-height:1.4; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.mini-empty { min-height:120rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; text-align:center; }
.confirm-dialog { width:620rpx; max-width:86vw; padding:28rpx; border-radius:22rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.confirm-desc { display:block; margin-top:14rpx; font-size:25rpx; line-height:1.55; color:#475569; }
.confirm-actions { gap:14rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.confirm-cancel-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.confirm-danger-btn { background:#2563eb; color:#fff; }
.page-bottom-space { height:140rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.filter-actions,.form-actions,.card-actions,.card-foot,.picker-query,.line-head,.confirm-actions { gap:0; }
.query-toolbar > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.card-foot > * + *,.picker-query > * + *,.line-head > * + *,.confirm-actions > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
