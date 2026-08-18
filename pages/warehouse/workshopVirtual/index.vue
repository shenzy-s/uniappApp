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
              <text class="page-title">车间临时库</text>
              <text class="page-subtitle">同步电脑端仓储管理车间临时库，查看工序完工后的临时库存和流转记录</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <warehouse-inventory-switch active-type="workshop" />

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索库存/工单/零件"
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
              <text class="section-title">临时库存</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="rows.length" class="select-all-btn" @click="toggleSelectAll">
              <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
              <text>{{ allSelected ? '取消全选' : '全选' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无车间临时库记录</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="inventory-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="inventory-card" @click="openDetail(item)">
          <view class="inventory-head">
            <button :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="inventory-main">
              <text class="inventory-title">{{ displayText(item.inventoryNo, '未生成库存号') }}</text>
              <text class="inventory-subtitle">{{ displayText(item.workOrderNo, '未关联工单') }} · {{ displayText(item.partNo) }} · {{ displayText(item.partName) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ item.statusLabel || statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.availableQuantity ?? item.quantity) }}</text>
              <text class="metric-label">当前数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.originalQuantity) }}</text>
              <text class="metric-label">原始数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateTimeText(item.inboundTime || item.createdAt) }}</text>
              <text class="metric-label">入库时间</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">模具编号</text>
              <text class="info-value">{{ displayText(item.moldNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">批次号</text>
              <text class="info-value">{{ displayText(item.batchNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">完成工序</text>
              <text class="info-value">{{ operationText(item, 'source') }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">目标工序</text>
              <text class="info-value">{{ operationText(item, 'target') }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">设备</text>
              <text class="info-value">{{ equipmentText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">最近出库</text>
              <text class="info-value">{{ dateTimeText(item.lastOutboundTime) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.remark, item.callbackRef || item.bizEventId || '-') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button class="danger-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <view v-if="selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选车间临时库</text>
            <text class="popup-subtitle">按库存号、工单、模具、零件、工序、设备和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">库存号</text><uni-easyinput v-model="queryForm.inventoryNo" placeholder="请输入库存号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">工单号</text><uni-easyinput v-model="queryForm.workOrderNo" placeholder="请输入工单号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">模具编号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">零件编号</text><uni-easyinput v-model="queryForm.partNo" placeholder="请输入零件编号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">工序</text><uni-easyinput v-model="queryForm.operationId" placeholder="来源/目标工序" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">设备</text><uni-easyinput v-model="queryForm.equipmentCode" placeholder="请输入设备编码" :input-border="false" :styles="inputStyles" /></view>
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

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ displayText(detail.inventoryNo, '临时库详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.workOrderNo) }} · {{ displayText(detail.partNo) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-main">
              <text class="overview-title">{{ numberText(detail.availableQuantity ?? detail.quantity) }}</text>
              <text class="overview-desc">{{ detail.statusLabel || statusText(detail.status) }} · {{ operationText(detail, 'source') }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item"><text>库存号</text><text>{{ displayText(detail.inventoryNo) }}</text></view>
              <view class="detail-item"><text>状态</text><text>{{ detail.statusLabel || statusText(detail.status) }}</text></view>
              <view class="detail-item"><text>工单号</text><text>{{ displayText(detail.workOrderNo) }}</text></view>
              <view class="detail-item"><text>批次号</text><text>{{ displayText(detail.batchNo) }}</text></view>
              <view class="detail-item"><text>模具编号</text><text>{{ displayText(detail.moldNo) }}</text></view>
              <view class="detail-item"><text>零件编号</text><text>{{ displayText(detail.partNo) }}</text></view>
              <view class="detail-item"><text>零件名称</text><text>{{ displayText(detail.partName) }}</text></view>
              <view class="detail-item"><text>原始数量</text><text>{{ numberText(detail.originalQuantity) }}</text></view>
              <view class="detail-item"><text>完成工序</text><text>{{ operationText(detail, 'source') }}</text></view>
              <view class="detail-item"><text>目标工序</text><text>{{ operationText(detail, 'target') }}</text></view>
              <view class="detail-item"><text>设备</text><text>{{ equipmentText(detail) }}</text></view>
              <view class="detail-item"><text>来源系统</text><text>{{ displayText(detail.sourceSystem) }}</text></view>
              <view class="detail-item wide"><text>业务事件</text><text>{{ displayText(detail.bizEventId) }}</text></view>
              <view class="detail-item wide"><text>回调标识</text><text>{{ displayText(detail.callbackRef) }}</text></view>
              <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
            </view>
          </view>

          <view class="flow-section">
            <text class="flow-title">库存流水</text>
            <view v-if="flowLoading" class="mini-empty">流水加载中...</view>
            <view v-else-if="!flowRows.length" class="mini-empty">暂无库存流水</view>
            <view v-for="(flow, index) in flowRows" v-else :key="flowKey(flow, index)" class="flow-card">
              <view class="flow-main">
                <text class="flow-no">{{ displayText(flow.flowNo, '未生成流水号') }}</text>
                <text class="flow-sub">{{ flow.businessTypeLabel || businessTypeText(flow.businessType) }} · {{ dateTimeText(flow.createdAt) }}</text>
              </view>
              <view class="flow-qty">
                <text>{{ numberText(flow.quantity) }}</text>
                <text>{{ numberText(flow.beforeQuantity) }} -> {{ numberText(flow.afterQuantity) }}</text>
              </view>
              <view class="flow-ops">
                <text>来源 {{ flowOperationText(flow, 'source') }}</text>
                <text>目标 {{ flowOperationText(flow, 'target') }}</text>
              </view>
            </view>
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
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { workshopVirtualApi } from '../api/warehouse/workshopVirtual'

const PAGE_SIZE = 20

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const flowLoading = ref(false)
const submitting = ref(false)
const pagingRows = ref([])
const rows = ref([])
const flowRows = ref([])
const selectedIds = ref([])
const total = ref(0)
const keyword = ref('')
const detail = ref({})
const confirmState = reactive({ title: '', desc: '', action: null })

const queryForm = reactive({
  inventoryNo: '',
  workOrderNo: '',
  moldNo: '',
  partNo: '',
  operationId: '',
  equipmentCode: '',
  status: '',
})

const statusOptions = [
  { text: '全部', value: '' },
  { text: '可用', value: 'available' },
  { text: '已耗尽', value: 'depleted' },
  { text: '锁定', value: 'locked' },
]
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a',
}

const selectableRows = computed(() => rows.value.filter((item) => item?.id))
const selectedRows = computed(() => rows.value.filter((item) => selectedIds.value.includes(item.id)))
const allSelected = computed(() => {
  const list = selectableRows.value
  return list.length > 0 && list.every((item) => selectedIds.value.includes(item.id))
})
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) count += 1
  })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 项临时库存`)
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
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  return text.length >= 16 ? text.slice(0, 16) : text
}

function normalizeInventory(row = {}) {
  return {
    ...row,
    id: row.id,
    inventoryNo: row.inventoryNo ?? row.inventory_no,
    workOrderNo: row.workOrderNo ?? row.work_order_no,
    quantity: row.quantity ?? 0,
    originalQuantity: row.originalQuantity ?? row.original_quantity ?? 0,
    availableQuantity: row.availableQuantity ?? row.available_quantity ?? row.quantity ?? 0,
    moldNo: row.moldNo ?? row.mold_no,
    partNo: row.partNo ?? row.part_no,
    partName: row.partName ?? row.part_name,
    operationId: row.operationId ?? row.operation_id,
    operationNo: row.operationNo ?? row.operation_no,
    operationName: row.operationName ?? row.operation_name,
    equipmentCode: row.equipmentCode ?? row.equipment_code,
    equipmentName: row.equipmentName ?? row.equipment_name,
    batchNo: row.batchNo ?? row.batch_no,
    callbackRef: row.callbackRef ?? row.callback_ref,
    sourceSystem: row.sourceSystem ?? row.source_system,
    bizEventId: row.bizEventId ?? row.biz_event_id,
    sourceOperationId: row.sourceOperationId ?? row.source_operation_id,
    sourceOperationName: row.sourceOperationName ?? row.source_operation_name,
    targetOperationId: row.targetOperationId ?? row.target_operation_id,
    targetOperationName: row.targetOperationName ?? row.target_operation_name,
    inboundTime: row.inboundTime ?? row.inbound_time,
    lastOutboundTime: row.lastOutboundTime ?? row.last_outbound_time,
    status: row.status || 'available',
    statusLabel: row.statusLabel ?? row.status_label,
    remark: row.remark,
    createdAt: row.createdAt ?? row.created_at,
  }
}

function normalizeFlow(row = {}) {
  return {
    ...row,
    id: row.id,
    flowNo: row.flowNo ?? row.flow_no,
    businessType: row.businessType ?? row.business_type,
    businessTypeLabel: row.businessTypeLabel ?? row.business_type_label,
    inventoryNo: row.inventoryNo ?? row.inventory_no,
    quantity: row.quantity ?? 0,
    beforeQuantity: row.beforeQuantity ?? row.before_quantity ?? 0,
    afterQuantity: row.afterQuantity ?? row.after_quantity ?? 0,
    sourceOperationId: row.sourceOperationId ?? row.source_operation_id,
    sourceOperationName: row.sourceOperationName ?? row.source_operation_name,
    targetOperationId: row.targetOperationId ?? row.target_operation_id,
    targetOperationName: row.targetOperationName ?? row.target_operation_name,
    createdAt: row.createdAt ?? row.created_at,
  }
}

function rowKey(item, index) {
  return item.id || item.inventoryNo || String(index)
}

function flowKey(item, index) {
  return item.id || item.flowNo || String(index)
}

function statusText(value) {
  if (value === 'available') return '可用'
  if (value === 'depleted') return '已耗尽'
  if (value === 'locked') return '锁定'
  return displayText(value)
}

function statusClass(value) {
  if (value === 'available') return 'status-pill status-success'
  if (value === 'depleted') return 'status-pill status-info'
  if (value === 'locked') return 'status-pill status-warning'
  return 'status-pill status-info'
}

function overviewClass(value) {
  if (value === 'available') return 'overview-card status-success'
  if (value === 'locked') return 'overview-card status-warning'
  return 'overview-card status-info'
}

function operationText(row = {}, type) {
  if (type === 'source') {
    return [row.sourceOperationId || row.operationId, row.sourceOperationName || row.operationName].filter((item) => hasText(item)).join(' ') || '-'
  }
  return [row.targetOperationId, row.targetOperationName].filter((item) => hasText(item)).join(' ') || '-'
}

function flowOperationText(row = {}, type) {
  if (type === 'source') return [row.sourceOperationId, row.sourceOperationName].filter((item) => hasText(item)).join(' ') || '-'
  return [row.targetOperationId, row.targetOperationName].filter((item) => hasText(item)).join(' ') || '-'
}

function equipmentText(row = {}) {
  return Array.from(new Set([row.equipmentCode, row.equipmentName].map(trimText).filter(Boolean))).join(' ') || '-'
}

function businessTypeText(value) {
  const labels = {
    virtual_inbound: '工序完工入临时库',
    virtual_outbound: '下道工序开工出临时库',
    virtual_to_semi_finished: '临时库转半成品库',
    semi_finished_to_production: '半成品转临时库',
  }
  return labels[value] || displayText(value)
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^(VI|VIR|INV|KC)/i.test(text)) query.inventoryNo = text
    else if (/^(WO|GD|MO)/i.test(text)) query.workOrderNo = text
    else query.partNo = text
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
    const response = await workshopVirtualApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载车间临时库失败')
      toast.showErrorToast(response.message || '加载车间临时库失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeInventory)
    total.value = Number(response.total ?? pageRows.length) || 0
    const list = pageNo === 1 ? pageRows : [...rows.value, ...pageRows]
    loaded.value = true
    completePaging(list, total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载车间临时库失败')
    toast.showErrorToast(error?.message || '加载车间临时库失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  selectedIds.value = selectedIds.value.filter((id) => list.some((item) => item.id === id))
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

function isSelected(item = {}) {
  return selectedIds.value.includes(item.id)
}

function toggleSelection(item = {}) {
  if (!item.id) return
  selectedIds.value = isSelected(item)
    ? selectedIds.value.filter((id) => id !== item.id)
    : [...selectedIds.value, item.id]
}

function toggleSelectAll() {
  const ids = selectableRows.value.map((item) => item.id)
  if (!ids.length) return
  if (allSelected.value) {
    selectedIds.value = selectedIds.value.filter((id) => !ids.includes(id))
    return
  }
  selectedIds.value = Array.from(new Set([...selectedIds.value, ...ids]))
}

function clearSelection() {
  selectedIds.value = []
}

async function openDetail(row = {}) {
  detail.value = normalizeInventory(row)
  detailPopup.value?.open?.('bottom')
  await loadFlowList()
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) {
    detail.value = {}
    flowRows.value = []
  }
}

async function loadFlowList() {
  const item = detail.value
  if (!item?.id && !item?.inventoryNo) {
    flowRows.value = []
    return
  }
  flowLoading.value = true
  try {
    const response = await workshopVirtualApi.listFlows({
      pageNum: 1,
      pageSize: 50,
      inventoryId: item.id,
      inventoryNo: item.inventoryNo,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载临时库流水失败')
      return
    }
    flowRows.value = (Array.isArray(response.rows) ? response.rows : []).map(normalizeFlow)
  } finally {
    flowLoading.value = false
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

function confirmDelete(item = {}) {
  if (!item.id) return
  openConfirm('删除临时库记录', `确认删除“${displayText(item.inventoryNo)}”吗？删除后不可恢复。`, async () => {
    const response = await workshopVirtualApi.remove(String(item.id))
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '删除临时库记录失败')
      return
    }
    toast.showSuccessToast('临时库记录已删除')
    selectedIds.value = selectedIds.value.filter((id) => id !== item.id)
    if (detail.value?.id === item.id) closeDetail()
    refreshList()
  })
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) {
    toast.showToast('请先选择临时库记录')
    return
  }
  const ids = selectedIds.value.slice()
  openConfirm('批量删除临时库记录', `确认删除已选 ${ids.length} 项临时库记录吗？删除后不可恢复。`, async () => {
    const response = await workshopVirtualApi.remove(ids.join(','))
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '批量删除失败')
      return
    }
    toast.showSuccessToast('已批量删除')
    clearSelection()
    if (detail.value?.id && ids.includes(detail.value.id)) closeDetail()
    refreshList()
  })
}

function initPage() {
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
.summary-card,.inventory-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.inventory-main,.popup-title-wrap,.overview-main,.flow-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.inventory-head,.card-foot,.card-actions,.filter-actions,.popup-head,.overview-card,.batch-bar,.confirm-actions,.flow-card { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.danger-btn,.select-all-btn,.select-dot,.batch-btn,.confirm-cancel-btn,.confirm-danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.inventory-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.inventory-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.inventory-card { padding:22rpx; }
.inventory-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.inventory-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; min-height:0; margin-top:2rpx; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.status-pill { flex-shrink:0; max-width:160rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-info { background:#f8fafc; border-color:#dbe5f1; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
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
.filter-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel { min-height:72vh; }
.detail-scroll { max-height:68vh; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { display:block; font-size:34rpx; line-height:1.25; font-weight:900; color:#0f172a; }
.detail-section,.flow-section { margin-top:22rpx; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item.wide { grid-column:1 / -1; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.flow-title { display:block; margin-bottom:14rpx; font-size:28rpx; font-weight:900; color:#0f172a; }
.mini-empty { padding:22rpx; border-radius:16rpx; background:#f8fafc; color:#94a3b8; font-size:24rpx; text-align:center; }
.flow-card { flex-wrap:wrap; align-items:flex-start; gap:12rpx; padding:18rpx; margin-bottom:12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.flow-no { display:block; font-size:26rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.flow-sub { display:block; margin-top:6rpx; font-size:22rpx; color:#64748b; }
.flow-qty { flex-shrink:0; text-align:right; }
.flow-qty text:first-child { display:block; font-size:26rpx; font-weight:900; color:#2563eb; }
.flow-qty text:last-child { display:block; margin-top:6rpx; font-size:21rpx; color:#94a3b8; }
.flow-ops { width:100%; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; color:#64748b; font-size:22rpx; }
.flow-ops text { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.confirm-dialog { width:620rpx; padding:34rpx 30rpx 26rpx; border-radius:24rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; font-weight:900; color:#0f172a; text-align:center; }
.confirm-desc { display:block; margin-top:18rpx; font-size:25rpx; line-height:1.5; color:#475569; text-align:center; }
.confirm-actions { gap:16rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; font-size:26rpx; font-weight:900; }
.confirm-cancel-btn { background:#f8fafc; color:#334155; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
