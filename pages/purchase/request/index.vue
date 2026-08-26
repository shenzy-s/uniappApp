<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="requestRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryRequests"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">采购申请</text>
              <text class="page-subtitle">同步采购管理采购申请，查看申请主单、物料明细和采购进度</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || requestRows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索单号/模具号"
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
            <view class="list-head-main">
              <text class="section-title">申请主单</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canUseBatchActions" :class="selectionMode ? 'batch-toggle active' : 'batch-toggle'" @click="toggleSelectionMode">
              <uni-icons :type="selectionMode ? 'closeempty' : 'checkbox'" size="16" :color="selectionMode ? '#dc2626' : '#2563eb'" />
              <text>{{ selectionMode ? '退出' : '批量' }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="loaded && !requestRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无采购申请</text>
        <text class="empty-desc">请调整主单编号、模具号或状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="request-list">
        <view v-for="(item, index) in requestRows" :key="requestKey(item, index)" class="request-card">
          <view v-if="selectionMode" class="selection-row" @click.stop="toggleSelect(item)">
            <view :class="isSelected(item) ? 'select-box checked' : 'select-box'">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="16" color="#ffffff" />
            </view>
            <text>{{ isSelected(item) ? '已选择' : '选择' }}</text>
          </view>
          <view class="request-head" @click="openDetail(item)">
            <view class="request-main">
              <text class="request-title">{{ displayText(item.requestNo) }}</text>
              <text class="request-subtitle">{{ displayText(item.title, '采购申请') }}</text>
            </view>
            <view :class="statusClass(item)">
              <text>{{ requestStatusText(item) }}</text>
            </view>
          </view>

          <view class="metric-grid" @click="openDetail(item)">
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.detailCount, '0') }}</text>
              <text class="metric-label">物料数</text>
            </view>
            <view class="metric-item primary">
              <text class="metric-value">{{ money(item.totalAmount) }}</text>
              <text class="metric-label">预估金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ formatDate(item.expectedDate) }}</text>
              <text class="metric-label">期望到货</text>
            </view>
          </view>

          <view class="info-grid" @click="openDetail(item)">
            <view class="info-item">
              <text class="info-label">关联模具</text>
              <text class="info-value">{{ displayText(item.moldNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">物料种类</text>
              <text class="info-value">{{ displayText(item.materialCategorySummary) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">决策状态</text>
              <text class="info-value">{{ displayText(item.decisionStatusLabel) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">最终供应商</text>
              <text class="info-value">{{ displayText(item.finalSupplierSummary) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.applicantName) }} · {{ formatTime(item.createdAt) }}</text>
            <view class="foot-actions">
              <button class="ghost-btn mini-btn" @click="openDetail(item)">查看</button>
              <button v-if="canCancel" class="danger-btn mini-btn" :disabled="!isCancelableRequest(item)" @click="confirmCancel(item)">取消</button>
              <button v-if="canRemove" class="danger-btn mini-btn" :disabled="!isDeletableRequest(item)" @click="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space" :class="{ 'with-batch': selectionMode }"></view>
    </z-paging>

    <view v-if="selectionMode" class="batch-bar">
      <view class="batch-summary" @click="selectAllVisible">
        <text>{{ selectedRows.length }} 已选</text>
        <text>{{ allVisibleSelected ? '取消全选' : '全选当前页' }}</text>
      </view>
      <view class="batch-actions">
        <button class="ghost-btn batch-btn" :disabled="!selectedCancelableRows.length || submitting" @click="confirmBatchCancel">取消 {{ selectedCancelableRows.length }}</button>
        <button class="danger-btn batch-btn" :disabled="!selectedDeletableRows.length || submitting" @click="confirmBatchDelete">删除 {{ selectedDeletableRows.length }}</button>
      </view>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选采购申请</text>
            <text class="popup-subtitle">同步电脑端主单编号、模具号和状态筛选</text>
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
          <text class="label">申请状态</text>
          <uni-data-checkbox
            v-model="queryForm.status"
            mode="button"
            :localdata="statusOptions"
            selected-color="#2f7df6"
          />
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
            <text class="popup-title">{{ detailTitle }}</text>
            <text class="popup-subtitle">{{ detailSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view v-if="detailLoading" class="detail-loading">加载采购申请详情中...</view>
          <template v-else>
            <view class="detail-section">
              <view class="detail-grid">
                <view class="detail-item">
                  <text>主单编号</text>
                  <text>{{ displayText(detail.request.requestNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>状态</text>
                  <text>{{ requestStatusText(detail.request) }}</text>
                </view>
                <view class="detail-item">
                  <text>申请人</text>
                  <text>{{ displayText(detail.request.applicantName) }}</text>
                </view>
                <view class="detail-item">
                  <text>申请部门</text>
                  <text>{{ displayText(detail.request.department) }}</text>
                </view>
                <view class="detail-item">
                  <text>关联模具</text>
                  <text>{{ displayText(detail.request.moldNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>期望到货</text>
                  <text>{{ formatDate(detail.request.expectedDate) }}</text>
                </view>
                <view class="detail-item">
                  <text>预估金额</text>
                  <text>{{ money(detail.request.totalAmount) }}</text>
                </view>
                <view class="detail-item">
                  <text>决策状态</text>
                  <text>{{ displayText(detail.request.decisionStatusLabel) }}</text>
                </view>
              </view>

              <view class="progress-strip">
                <view class="progress-node active">
                  <text>申请</text>
                </view>
                <view :class="progressNodeClass('approval_confirm')">
                  <text>审批</text>
                </view>
                <view :class="progressNodeClass('supplier_decision')">
                  <text>决策</text>
                </view>
                <view :class="progressNodeClass('place_order')">
                  <text>下单</text>
                </view>
                <view :class="progressNodeClass('finish_inbound')">
                  <text>入库</text>
                </view>
              </view>

              <view v-if="hasText(detail.request.remark)" class="remark-box">
                <text>{{ trimText(detail.request.remark) }}</text>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">物料明细</text>
                <text class="section-count">{{ detail.details.length }} 条</text>
              </view>
              <view v-if="!detail.details.length" class="mini-empty">暂无采购申请明细</view>
              <view v-for="item in detail.details" :key="detailItemKey(item)" class="material-card">
                <view class="material-head">
                  <view class="material-main">
                    <text class="material-title">{{ displayText(item.materialName) }}</text>
                    <text class="material-subtitle">{{ displayText(item.materialNo) }} · {{ displayText(item.specification) }}</text>
                  </view>
                  <view :class="detailStatusClass(item)">
                    <text>{{ detailStatusText(item) }}</text>
                  </view>
                </view>
                <view class="material-meta">
                  <text>数量 {{ numberText(item.quantity) }}{{ displayText(item.unit, '') }}</text>
                  <text>材质 {{ displayText(item.materialMark) }}</text>
                  <text>种类 {{ materialCategoryLabel(item.materialCategory) }}</text>
                  <text>供应商 {{ displayText(item.supplierName) }}</text>
                </view>
              </view>
            </view>
          </template>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canCancel" class="danger-btn action-btn" :disabled="submitting || !isCancelableRequest(detail.request)" @click="confirmCancel(detail.request)">
            {{ submitting ? '处理中...' : '取消申请' }}
          </button>
          <button v-if="canRemove" class="danger-btn action-btn" :disabled="submitting || !isDeletableRequest(detail.request)" @click="confirmDelete(detail.request)">
            {{ submitting ? '处理中...' : '删除申请' }}
          </button>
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
import { purchaseRequestApi } from '../api/purchase/request'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = [
  'purchase:request:list',
  'purchase:request:query',
  'purchase:request:detail:list',
  'ai:procurementConversation:purchaseUser',
  'ai:procurementConversation:purchaseManager',
]
const CANCEL_PERMISSIONS = [
  'purchase:request:cancel',
  'ai:procurementConversation:purchaseManager',
]
const REMOVE_PERMISSIONS = [
  'purchase:request:remove',
  'ai:procurementConversation:purchaseManager',
]

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const submitting = ref(false)
const requestRows = ref([])
const total = ref(0)
const activeRow = ref(null)
const routeRequestId = ref('')
const selectionMode = ref(false)
const selectedRows = ref([])

const queryForm = reactive({
  keyword: '',
  searchField: 'requestNo',
  status: '',
})

const detail = reactive({
  request: {},
  details: [],
})

const searchFieldOptions = [
  { text: '主单编号', value: 'requestNo' },
  { text: '模具号', value: 'moldNo' },
]

const statusOptions = [
  { text: '全部', value: '' },
  { text: '待审批', value: 0 },
  { text: '已审批', value: 1 },
  { text: '采购中', value: 2 },
  { text: '已完成', value: 3 },
  { text: '已取消', value: 4 },
]

const stageOrder = ['approval_confirm', 'supplier_decision', 'place_order', 'follow_up', 'shipping_logistics', 'receiving_inspection', 'finish_inbound']

const canCancel = computed(() => hasAnyPermission(CANCEL_PERMISSIONS))
const canRemove = computed(() => hasAnyPermission(REMOVE_PERMISSIONS))
const canUseBatchActions = computed(() => canCancel.value || canRemove.value)
const allVisibleSelected = computed(() => requestRows.value.length > 0 && requestRows.value.every((item) => isSelected(item)))
const selectedCancelableRows = computed(() => selectedRows.value.filter(isCancelableRequest))
const selectedDeletableRows = computed(() => selectedRows.value.filter(isDeletableRequest))
const activeSearchLabel = computed(() => searchFieldOptions.find((item) => item.value === queryForm.searchField)?.text || '主单编号')
const activeStatusLabel = computed(() => statusOptions.find((item) => String(item.value) === String(queryForm.status))?.text || '全部')
const filterButtonText = computed(() => queryForm.status !== '' ? activeStatusLabel.value : activeSearchLabel.value)
const listTipText = computed(() => `筛选：${activeSearchLabel.value} / ${activeStatusLabel.value}，共 ${total.value || requestRows.value.length} 单`)
const detailTitle = computed(() => displayText(detail.request.requestNo || activeRow.value?.requestNo, '采购申请详情'))
const detailSubtitle = computed(() => `${displayText(detail.request.title || activeRow.value?.title, '采购申请')} · ${requestStatusText(detail.request || activeRow.value || {})}`)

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
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  return numberValue(value).toFixed(3).replace(/\.?0+$/, '') || '0'
}

function money(value) {
  return numberValue(value).toFixed(2).replace(/\.?0+$/, '') || '0'
}

function formatDate(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 10) : '-'
}

function formatTime(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 16) : '-'
}

function normalizeRow(row = {}) {
  return {
    id: row.id,
    requestNo: row.requestNo ?? row.request_no,
    requestType: row.requestType ?? row.request_type,
    title: row.title,
    totalAmount: row.totalAmount ?? row.total_amount,
    status: row.status,
    applicantName: row.applicantName ?? row.applicant_name,
    department: row.department,
    expectedDate: row.expectedDate ?? row.expected_date,
    approvalStatus: row.approvalStatus ?? row.approval_status,
    approvalComment: row.approvalComment ?? row.approval_comment,
    lastApprovalTime: row.lastApprovalTime ?? row.last_approval_time,
    stageSnapshot: row.stageSnapshot ?? row.stage_snapshot,
    abnormalFlag: row.abnormalFlag ?? row.abnormal_flag,
    abnormalReason: row.abnormalReason ?? row.abnormal_reason,
    remark: row.remark,
    moldNo: row.moldNo ?? row.mold_no,
    materialCategorySummary: row.materialCategorySummary ?? row.material_category_summary,
    procurementStrategySummary: row.procurementStrategySummary ?? row.procurement_strategy_summary,
    decisionStatus: row.decisionStatus ?? row.decision_status,
    decisionStatusLabel: row.decisionStatusLabel ?? row.decision_status_label,
    finalSupplierSummary: row.finalSupplierSummary ?? row.final_supplier_summary,
    detailCount: row.detailCount ?? row.detail_count ?? 0,
    confirmedDetailCount: row.confirmedDetailCount ?? row.confirmed_detail_count ?? 0,
    currentStageCode: row.currentStageCode ?? row.current_stage_code,
    currentStageLabel: row.currentStageLabel ?? row.current_stage_label,
    currentStatusLabel: row.currentStatusLabel ?? row.current_status_label,
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  }
}

function normalizeDetailItem(item = {}) {
  return {
    id: item.id,
    requestId: item.requestId ?? item.request_id,
    requestNo: item.requestNo ?? item.request_no,
    materialNo: item.materialNo ?? item.material_no,
    materialName: item.materialName ?? item.material_name,
    materialMark: item.materialMark ?? item.material_mark,
    specification: item.specification,
    unit: item.unit,
    quantity: item.quantity,
    unitPrice: item.unitPrice ?? item.unit_price,
    totalPrice: item.totalPrice ?? item.total_price,
    materialCategory: item.materialCategory ?? item.material_category,
    procurementStrategy: item.procurementStrategy ?? item.procurement_strategy,
    supplierId: item.supplierId ?? item.supplier_id,
    supplierName: item.supplierName ?? item.supplier_name,
    supplierConfirmedFlag: item.supplierConfirmedFlag ?? item.supplier_confirmed_flag,
    moldNo: item.moldNo ?? item.mold_no,
    partName: item.partName ?? item.part_name,
    orderedQuantity: item.orderedQuantity ?? item.ordered_quantity,
    inboundQuantity: item.inboundQuantity ?? item.inbound_quantity,
    status: item.status,
  }
}

function resetDetail(request = {}, details = []) {
  detail.request = normalizeRow(request)
  detail.details = (Array.isArray(details) ? details : []).map(normalizeDetailItem)
}

function requestKey(item, index) {
  return item.id || item.requestNo || String(index)
}

function rowId(row = {}) {
  return row.id || row.requestId || row.request_id || ''
}

function detailItemKey(item) {
  return item.id || `${item.materialNo || 'item'}-${item.specification || ''}`
}

function requestStatusText(row = {}) {
  const current = trimText(row.currentStatusLabel || row.current_status_label || row.currentStageLabel || row.current_stage_label)
  if (current) return current
  const map = {
    0: '待审批',
    1: '已审批',
    2: '采购中',
    3: '已完成',
    4: '已取消',
  }
  return map[Number(row.status)] || '-'
}

function statusClass(row = {}) {
  const status = Number(row.status)
  const stage = trimText(row.currentStageCode)
  if (status === 4) return 'status-pill status-danger'
  if (stage === 'finish_inbound' || status === 3) return 'status-pill status-success'
  if (status === 0) return 'status-pill status-warning'
  return 'status-pill status-primary'
}

function materialCategoryLabel(value) {
  const map = {
    hardware_standard: '五金',
    steel_plate: '钢料',
    auxiliary: '辅料',
    project_custom: '项目非标',
    outsource_supply: '委外供料',
    mold: '模具',
    trial_material: '试模料',
    fixed_asset: '固定资产',
    office_supply: '办公用品',
    service: '服务',
    misc: '杂项',
    packaging_material: '包装物料',
  }
  return map[trimText(value)] || displayText(value)
}

function detailStatusText(item = {}) {
  if (numberValue(item.inboundQuantity) > 0) return '已入库'
  if (numberValue(item.orderedQuantity) > 0) return '已下单'
  if (Number(item.supplierConfirmedFlag || 0) === 1) return '已确认'
  return '待确认'
}

function detailStatusClass(item = {}) {
  const text = detailStatusText(item)
  if (text === '已入库') return 'item-status status-success'
  if (text === '已下单') return 'item-status status-primary'
  if (text === '已确认') return 'item-status status-warning'
  return 'item-status'
}

function progressNodeClass(stageCode) {
  const current = trimText(detail.request.currentStageCode)
  const currentIndex = stageOrder.indexOf(current)
  const stageIndex = stageOrder.indexOf(stageCode)
  if (currentIndex >= 0 && stageIndex >= 0 && stageIndex <= currentIndex) {
    return 'progress-node active'
  }
  return 'progress-node'
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
    requestTypeList: '1,2,3',
  }
  const keyword = trimText(queryForm.keyword)
  if (keyword) query[queryForm.searchField || 'requestNo'] = keyword
  if (queryForm.status !== '') query.status = queryForm.status
  return query
}

async function queryRequests(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await purchaseRequestApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载采购申请列表失败')
      toast.showErrorToast(response.message || '加载采购申请列表失败')
      return
    }
    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeRow)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载采购申请列表失败')
    toast.showErrorToast(error?.message || '加载采购申请列表失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  requestRows.value = list
  selectedRows.value = selectedRows.value.filter((selected) => list.some((item) => String(rowId(item)) === String(rowId(selected))))
  if (!selectedRows.value.length && selectionMode.value && !list.length) selectionMode.value = false
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  requestRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryRequests()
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
  queryForm.searchField = 'requestNo'
  queryForm.status = ''
  closeFilter()
  refreshList()
}

function toggleSelectionMode() {
  selectionMode.value = !selectionMode.value
  if (!selectionMode.value) selectedRows.value = []
}

function isSelected(row = {}) {
  const id = rowId(row)
  return id !== '' && selectedRows.value.some((item) => String(rowId(item)) === String(id))
}

function toggleSelect(row = {}) {
  const id = rowId(row)
  if (!id) return
  if (isSelected(row)) {
    selectedRows.value = selectedRows.value.filter((item) => String(rowId(item)) !== String(id))
    return
  }
  selectedRows.value = [...selectedRows.value, row]
}

function selectAllVisible() {
  if (allVisibleSelected.value) {
    selectedRows.value = []
    return
  }
  selectedRows.value = requestRows.value.filter((item) => rowId(item))
}

async function openDetail(row = {}) {
  const requestId = row.id || row.requestId
  if (!requestId) {
    toast.showErrorToast('缺少采购申请标识')
    return
  }
  activeRow.value = row
  resetDetail(row, [])
  detailLoading.value = true
  detailPopup.value?.open?.('bottom')
  try {
    const [detailResponse, detailListResponse] = await Promise.all([
      purchaseRequestApi.detail(requestId),
      purchaseRequestApi.detailList({ requestId, pageNum: 1, pageSize: 1000 }),
    ])
    if (detailResponse.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(detailResponse.message || '加载采购申请详情失败')
      closeDetail()
      return
    }
    if (detailListResponse.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(detailListResponse.message || '加载采购申请明细失败')
    }
    resetDetail(detailResponse.data || row, detailListResponse.rows || [])
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) {
    activeRow.value = null
  }
}

function isCancelableRequest(row = {}) {
  return [0, 1].includes(Number(row?.status ?? -1))
}

function canCancelRequest(row = {}) {
  return canCancel.value && isCancelableRequest(row)
}

function isDeletableRequest(row = {}) {
  return [0, 4].includes(Number(row?.status ?? -1))
}

function canDeleteRequest(row = {}) {
  return canRemove.value && isDeletableRequest(row)
}

async function confirmCancel(row = {}) {
  const requestId = row.id || row.requestId
  if (!requestId || submitting.value) return
  if (!canCancelRequest(row)) {
    toast.showToast('只有待审批或已审批状态的采购申请才能取消')
    return
  }
  uni.showModal({
    title: '取消采购申请',
    content: `确认取消 ${displayText(row.requestNo, '该采购申请')} 吗？`,
    confirmText: '取消申请',
    confirmColor: '#dc2626',
    success: async (result) => {
      if (!result.confirm) return
      await cancelRequest(requestId)
    },
  })
}

async function cancelRequest(requestId) {
  submitting.value = true
  try {
    const response = await purchaseRequestApi.cancel(requestId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '取消采购申请失败')
      return
    }
    toast.showSuccessToast('取消成功')
    closeDetail()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function confirmDelete(row = {}) {
  const requestId = rowId(row)
  if (!requestId || submitting.value) return
  if (!canDeleteRequest(row)) {
    toast.showToast('只有待审批或已取消状态的采购申请允许删除')
    return
  }
  uni.showModal({
    title: '删除采购申请',
    content: `确认删除 ${displayText(row.requestNo, '该采购申请')} 吗？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (result) => {
      if (!result.confirm) return
      await deleteRequests([row])
    },
  })
}

function confirmBatchCancel() {
  const rows = selectedCancelableRows.value
  if (!selectedRows.value.length || submitting.value) return
  if (!rows.length) {
    toast.showToast('选中的采购申请没有可取消项')
    return
  }
  uni.showModal({
    title: '批量取消',
    content: `选中 ${selectedRows.value.length} 条，其中 ${rows.length} 条可取消，确认继续吗？`,
    confirmText: '批量取消',
    confirmColor: '#dc2626',
    success: async (result) => {
      if (!result.confirm) return
      await batchCancelRequests(rows)
    },
  })
}

function confirmBatchDelete() {
  const rows = selectedDeletableRows.value
  if (!selectedRows.value.length || submitting.value) return
  if (!rows.length) {
    toast.showToast('选中的采购申请没有可删除项')
    return
  }
  uni.showModal({
    title: '批量删除',
    content: `选中 ${selectedRows.value.length} 条，其中 ${rows.length} 条可删除，确认继续吗？`,
    confirmText: '批量删除',
    confirmColor: '#dc2626',
    success: async (result) => {
      if (!result.confirm) return
      await deleteRequests(rows)
    },
  })
}

async function batchCancelRequests(rows = []) {
  submitting.value = true
  try {
    for (const row of rows) {
      const response = await purchaseRequestApi.cancel(rowId(row))
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || `取消 ${displayText(row.requestNo)} 失败`)
        return
      }
    }
    toast.showSuccessToast('批量取消成功')
    selectedRows.value = []
    selectionMode.value = false
    closeDetail()
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function deleteRequests(rows = []) {
  const ids = rows.map((item) => rowId(item)).filter(Boolean)
  if (!ids.length || submitting.value) return
  submitting.value = true
  try {
    const response = await purchaseRequestApi.remove(ids.join(','))
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '删除采购申请失败')
      return
    }
    toast.showSuccessToast(ids.length > 1 ? '批量删除成功' : '删除成功')
    selectedRows.value = selectedRows.value.filter((item) => !ids.some((id) => String(id) === String(rowId(item))))
    if (!selectedRows.value.length) selectionMode.value = false
    closeDetail()
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function initPage(options = {}) {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  if (options.requestNo) {
    queryForm.keyword = String(options.requestNo)
    queryForm.searchField = 'requestNo'
  }
  if (options.requestId) {
    routeRequestId.value = String(options.requestId)
  }
  initialized.value = true
  await nextTick()
  refreshList()
  if (routeRequestId.value) {
    await openDetail({ id: routeRequestId.value, requestNo: queryForm.keyword })
  }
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
.summary-card,.request-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.request-main,.popup-title-wrap,.material-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.request-head,.card-foot,.foot-actions,.filter-actions,.popup-head,.form-actions,.section-row,.material-head,.progress-strip,.batch-toggle,.selection-row,.select-box,.batch-bar,.batch-actions,.batch-summary { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:168rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:18rpx; }
.list-head-main { flex:1; min-width:0; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.request-subtitle,.empty-desc,.popup-subtitle,.material-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.batch-toggle { flex:0 0 auto; margin-left:auto; min-width:116rpx; height:58rpx; padding:0 16rpx; border-radius:16rpx; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; align-items:center; justify-content:center; gap:8rpx; font-size:23rpx; font-weight:900; }
.batch-toggle.active { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.request-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.request-card { padding:22rpx; }
.selection-row { align-items:center; gap:10rpx; margin-bottom:16rpx; color:#64748b; font-size:23rpx; font-weight:800; }
.select-box { width:38rpx; height:38rpx; border-radius:10rpx; border:2rpx solid #cbd5e1; background:#fff; align-items:center; justify-content:center; box-sizing:border-box; }
.select-box.checked { background:#2563eb; border-color:#2563eb; }
.request-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.request-title,.popup-title,.empty-title,.material-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.metric-grid { display:grid; grid-template-columns:.8fr 1fr 1.1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:28rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.foot-actions { flex-shrink:0; gap:10rpx; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.ghost-btn[disabled],.primary-btn[disabled],.danger-btn[disabled] { opacity:.45; background:#f8fafc; color:#94a3b8; border-color:#e2e8f0; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll { max-height:70vh; }
.detail-loading,.mini-empty { min-height:160rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.progress-strip { margin-top:18rpx; gap:10rpx; }
.progress-node { flex:1; min-width:0; min-height:48rpx; border-radius:999rpx; background:#f1f5f9; color:#94a3b8; display:flex; align-items:center; justify-content:center; }
.progress-node.active { background:#eff6ff; color:#2563eb; }
.progress-node text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fffbeb; color:#92400e; font-size:23rpx; line-height:1.45; }
.section-row,.material-head { align-items:center; justify-content:space-between; gap:16rpx; }
.section-label { font-size:27rpx; font-weight:900; color:#0f172a; }
.section-count { color:#94a3b8; font-size:22rpx; }
.material-card { margin-top:14rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.item-status { flex-shrink:0; padding:7rpx 12rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; }
.item-status text { font-size:21rpx; font-weight:900; }
.material-meta { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:12rpx; }
.material-meta text { padding:7rpx 12rpx; border-radius:999rpx; background:#fff; color:#64748b; font-size:21rpx; }
.page-bottom-space { height:34rpx; }
.page-bottom-space.with-batch { height:150rpx; }
.batch-bar { position:fixed; left:0; right:0; bottom:0; z-index:20; padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); background:#fff; border-top:2rpx solid #e2e8f0; box-shadow:0 -10rpx 28rpx rgba(15,23,42,.08); align-items:center; justify-content:space-between; gap:16rpx; box-sizing:border-box; }
.batch-summary { flex:1; min-width:0; flex-direction:column; justify-content:center; }
.batch-summary text:first-child { color:#0f172a; font-size:27rpx; font-weight:900; }
.batch-summary text:last-child { margin-top:4rpx; color:#64748b; font-size:22rpx; }
.batch-actions { flex-shrink:0; gap:12rpx; }
.batch-btn { width:150rpx; height:68rpx; font-size:23rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.foot-actions,.filter-actions,.form-actions,.material-meta,.progress-strip,.batch-actions,.batch-bar,.selection-row,.batch-toggle { gap:0; }
.query-toolbar > * + *,.foot-actions > * + *,.filter-actions > * + *,.form-actions > * + *,.material-meta > * + *,.progress-strip > * + *,.batch-actions > * + *,.batch-bar > * + *,.selection-row > * + *,.batch-toggle > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
