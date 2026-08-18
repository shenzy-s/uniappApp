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
              <text class="page-title">物料批次</text>
              <text class="page-subtitle">同步仓储管理物料批次，查看批次库存、归属状态和入库来源</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>批</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索物料名称"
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
              <text class="section-title">批次列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <view class="list-tools">
              <button v-if="canRemove && rows.length" class="select-all-btn" @click="toggleSelectAll">
                <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
                <text>{{ allSelected ? '取消全选' : '全选' }}</text>
              </button>
              <button class="more-btn" @click="openActionSheet">
                <uni-icons type="more-filled" size="20" color="#2563eb" />
              </button>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无物料批次</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="batch-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="batch-card" @click="openDetail(item)">
          <view class="batch-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="batch-main">
              <text class="batch-title">{{ displayText(item.batchNo, '未生成批次号') }}</text>
              <text class="batch-subtitle">{{ displayText(item.materialNo) }} · {{ displayText(item.materialName, '未命名物料') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.remainingQuantity) }}</text>
              <text class="metric-label">剩余数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.quantity) }}</text>
              <text class="metric-label">批次数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.unit) }}</text>
              <text class="metric-label">单位</text>
            </view>
          </view>

          <view class="progress-block">
            <view class="progress-head">
              <text>已归属/已分配 {{ numberText(item.assignedQuantity) }}</text>
              <text>未分配 {{ numberText(item.unassignedQuantity) }}</text>
            </view>
            <view class="progress-track">
              <view class="progress-fill" :style="{ width: assignmentPercent(item) + '%' }"></view>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">归属方式</text>
              <text class="info-value">{{ displayText(item.ownershipModeLabel) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">分配状态</text>
              <text class="info-value">{{ displayText(item.assignmentStatusLabel) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">模具/零件</text>
              <text class="info-value">{{ batchTargetText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">仓库/库位</text>
              <text class="info-value">{{ locationText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">供应商</text>
              <text class="info-value">{{ displayText(item.partnerName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">入库单号</text>
              <text class="info-value">{{ displayText(item.inboundNo) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.specification, '暂无规格') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canTransferScrap" class="warning-btn mini-btn" :disabled="!canTransfer(item)" @click.stop="openTransfer(item)">转闲置</button>
              <button v-if="canRemove" class="danger-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <view v-if="selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canTransferScrap" class="batch-btn warning" :disabled="selectedIds.length !== 1 || !canTransfer(selectedRows[0])" @click="openTransfer(selectedRows[0])">转闲置</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选批次</text>
            <text class="popup-subtitle">按批次号、物料名称和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">批次号</text>
          <uni-easyinput v-model="queryForm.batchNo" placeholder="请输入批次号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">物料名称</text>
          <uni-easyinput v-model="queryForm.materialName" placeholder="请输入物料名称或材质" :input-border="false" :styles="inputStyles" />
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
            <text class="popup-title">{{ displayText(detail.batchNo, '物料批次详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.materialNo) }} · {{ displayText(detail.materialName) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-icon">
              <uni-icons type="checkmarkempty" size="20" color="#16a34a" />
            </view>
            <view class="overview-main">
              <text class="overview-title">{{ statusText(detail.status) }}</text>
              <text class="overview-desc">{{ batchTargetText(detail) }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item"><text>批次号</text><text>{{ displayText(detail.batchNo) }}</text></view>
              <view class="detail-item"><text>物料编号</text><text>{{ displayText(detail.materialNo) }}</text></view>
              <view class="detail-item"><text>材质</text><text>{{ displayText(detail.materialName) }}</text></view>
              <view class="detail-item"><text>规格型号</text><text>{{ displayText(detail.specification) }}</text></view>
              <view class="detail-item"><text>单位</text><text>{{ displayText(detail.unit) }}</text></view>
              <view class="detail-item"><text>单价</text><text>{{ moneyText(detail.unitPrice) }}</text></view>
              <view class="detail-item"><text>批次数量</text><text>{{ numberText(detail.quantity) }}</text></view>
              <view class="detail-item"><text>剩余数量</text><text>{{ numberText(detail.remainingQuantity) }}</text></view>
              <view class="detail-item"><text>已归属/已分配</text><text>{{ numberText(detail.assignedQuantity) }}</text></view>
              <view class="detail-item"><text>未分配</text><text>{{ numberText(detail.unassignedQuantity) }}</text></view>
              <view class="detail-item"><text>归属方式</text><text>{{ displayText(detail.ownershipModeLabel) }}</text></view>
              <view class="detail-item"><text>分配状态</text><text>{{ displayText(detail.assignmentStatusLabel) }}</text></view>
              <view class="detail-item"><text>供应商</text><text>{{ displayText(detail.partnerName) }}</text></view>
              <view class="detail-item"><text>供应商批次号</text><text>{{ displayText(detail.supplierBatchNo) }}</text></view>
              <view class="detail-item"><text>入库单号</text><text>{{ displayText(detail.inboundNo) }}</text></view>
              <view class="detail-item"><text>仓库/库位</text><text>{{ locationText(detail) }}</text></view>
              <view class="detail-item"><text>生产日期</text><text>{{ dateText(detail.productionDate) }}</text></view>
              <view class="detail-item"><text>有效期</text><text>{{ dateText(detail.expiryDate) }}</text></view>
            </view>
            <view class="remark-detail">
              <text>库存识别键</text>
              <text>{{ displayText(detail.inventoryIdentityKey, '暂无') }}</text>
            </view>
            <view class="remark-detail">
              <text>备注</text>
              <text>{{ displayText(detail.remark, '暂无备注') }}</text>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canTransferScrap" class="warning-btn action-btn" :disabled="!canTransfer(detail)" @click="openTransfer(detail)">转闲置</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="transferPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">转入闲置库存</text>
            <text class="popup-subtitle">{{ displayText(transferForm.batchNo) }} · 可转 {{ numberText(transferForm.maxQuantity) }}</text>
          </view>
          <button class="popup-close" @click="closeTransfer">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label required">转闲置数量</text>
          <uni-number-box v-model="transferForm.transferQuantity" :min="0" :max="transferForm.maxQuantity" :step="1" />
        </view>
        <view class="field-block">
          <text class="label">闲置类型</text>
          <view class="readonly-field">
            <text>{{ scrapCategoryText(transferForm.materialCategory) }}</text>
          </view>
        </view>
        <view class="field-block">
          <text class="label">仓库</text>
          <uni-easyinput v-model="transferForm.warehouse" placeholder="默认沿用来源批次仓库" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">库位</text>
          <uni-easyinput v-model="transferForm.location" placeholder="默认沿用来源批次库位" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">备注</text>
          <uni-easyinput v-model="transferForm.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" />
        </view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeTransfer">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitTransfer">确认转入</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="actionPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel action-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">批次操作</text>
            <text class="popup-subtitle">选择常用批量操作</text>
          </view>
          <button class="popup-close" @click="closeActionSheet">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="action-grid">
          <button v-if="canTransferScrap" class="action-card warning" :disabled="!canTransferSelected" @click="openSelectedTransfer">
            <uni-icons type="refresh" size="20" color="#f97316" />
            <text>{{ transferActionTitle }}</text>
          </button>
          <button v-if="canRemove" class="action-card danger" :disabled="!selectedIds.length" @click="confirmBatchDelete">
            <uni-icons type="trash" size="20" color="#dc2626" />
            <text>删除所选</text>
          </button>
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
import { materialBatchApi } from '../api/warehouse/batch'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['material:batch:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const transferPopup = ref(null)
const actionPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const pagingRows = ref([])
const rows = ref([])
const selectedIds = ref([])
const total = ref(0)
const keyword = ref('')
const detail = ref({})

const queryForm = reactive({
  batchNo: '',
  materialName: '',
  status: '',
})
const transferForm = reactive(createEmptyTransferForm())
const confirmState = reactive({
  title: '',
  desc: '',
  action: null,
})

const statusOptions = [
  { text: '全部', value: '' },
  { text: '可用', value: 'available' },
  { text: '锁定', value: 'locked' },
  { text: '耗尽', value: 'depleted' },
]
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const canRemove = computed(() => hasAnyPermission(['material:batch:remove']))
const canTransferScrap = computed(() => hasAnyPermission(['material:scrap:transfer']))
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(keyword.value)) count += 1
  if (hasText(queryForm.batchNo)) count += 1
  if (hasText(queryForm.materialName)) count += 1
  if (hasText(queryForm.status)) count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个批次`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const selectableRows = computed(() => rows.value.filter((item) => item?.id))
const selectedRows = computed(() => rows.value.filter((item) => selectedIds.value.includes(item.id)))
const canTransferSelected = computed(() => selectedIds.value.length === 1 && canTransfer(selectedRows.value[0]))
const transferActionTitle = computed(() => {
  if (!selectedIds.value.length) return '选择批次后转闲置'
  if (selectedIds.value.length > 1) return '仅支持单个批次转闲置'
  return canTransferSelected.value ? '转入闲置库存' : '当前批次不可转闲置'
})
const allSelected = computed(() => {
  const list = selectableRows.value
  return list.length > 0 && list.every((item) => selectedIds.value.includes(item.id))
})

function createEmptyTransferForm() {
  return {
    sourceBatchId: undefined,
    batchNo: '',
    materialNo: '',
    materialName: '',
    materialCategory: '',
    maxQuantity: 0,
    transferQuantity: 1,
    warehouse: '',
    location: '',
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

function toNumber(value) {
  const numberValue = Number(value ?? 0)
  return Number.isFinite(numberValue) ? numberValue : 0
}

function numberText(value) {
  const numberValue = toNumber(value)
  return Number.isInteger(numberValue) ? String(numberValue) : numberValue.toFixed(3).replace(/\.?0+$/, '')
}

function moneyText(value) {
  const numberValue = toNumber(value)
  return numberValue ? numberValue.toFixed(2).replace(/\.?0+$/, '') : '0'
}

function dateText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.slice(0, 10)
}

function normalizeBatch(row = {}) {
  return {
    ...row,
    id: row.id,
    batchNo: row.batchNo ?? row.batch_no,
    materialId: row.materialId ?? row.material_id,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    materialCategory: row.materialCategory ?? row.material_category,
    ownershipModeSnapshot: row.ownershipModeSnapshot ?? row.ownership_mode_snapshot,
    ownershipModeLabel: row.ownershipModeLabel ?? row.ownership_mode_label,
    assignmentStatus: row.assignmentStatus ?? row.assignment_status,
    assignmentStatusLabel: row.assignmentStatusLabel ?? row.assignment_status_label,
    specification: row.specification,
    unit: row.unit,
    quantity: row.quantity,
    remainingQuantity: row.remainingQuantity ?? row.remaining_quantity,
    assignedQuantity: row.assignedQuantity ?? row.assigned_quantity,
    unassignedQuantity: row.unassignedQuantity ?? row.unassigned_quantity,
    unitPrice: row.unitPrice ?? row.unit_price,
    partnerName: row.partnerName ?? row.partner_name,
    supplierBatchNo: row.supplierBatchNo ?? row.supplier_batch_no,
    inboundNo: row.inboundNo ?? row.inbound_no,
    warehouse: row.warehouse,
    location: row.location,
    productionDate: row.productionDate ?? row.production_date,
    expiryDate: row.expiryDate ?? row.expiry_date,
    status: row.status ?? 'available',
    moldNo: row.moldNo ?? row.mold_no,
    partName: row.partName ?? row.part_name,
    sharedGroupCode: row.sharedGroupCode ?? row.shared_group_code,
    boardPartName: row.boardPartName ?? row.board_part_name,
    boardPartCode: row.boardPartCode ?? row.board_part_code,
    inventoryIdentityKey: row.inventoryIdentityKey ?? row.inventory_identity_key,
    remark: row.remark,
  }
}

function statusText(value) {
  if (value === 'locked') return '锁定'
  if (value === 'depleted') return '耗尽'
  return '可用'
}

function statusClass(value) {
  if (value === 'locked') return 'status-pill status-warning'
  if (value === 'depleted') return 'status-pill status-danger'
  return 'status-pill status-success'
}

function overviewClass(value) {
  if (value === 'depleted') return 'overview-card status-danger'
  if (value === 'locked') return 'overview-card status-warning'
  return 'overview-card status-success'
}

function rowKey(item, index) {
  return item.id || item.batchNo || String(index)
}

function batchTargetText(item = {}) {
  return [item.moldNo, item.partName || item.boardPartName || item.boardPartCode].filter(Boolean).join(' / ') || '-'
}

function locationText(item = {}) {
  return [item.warehouse, item.location].filter(Boolean).join(' / ') || '-'
}

function getTransferableQuantity(item = {}) {
  const remaining = toNumber(item.remainingQuantity ?? item.quantity)
  if (item.unassignedQuantity === undefined || item.unassignedQuantity === null || item.unassignedQuantity === '') {
    return remaining
  }
  return Math.min(remaining, toNumber(item.unassignedQuantity))
}

function canTransfer(item = {}) {
  return item?.status === 'available' && getTransferableQuantity(item) > 0
}

function scrapCategoryText(materialCategory) {
  return materialCategory === 'steel_plate' ? '钢料闲置' : '五金闲置'
}

function assignmentPercent(item = {}) {
  const quantity = toNumber(item.quantity)
  if (quantity <= 0) return 0
  return Math.max(0, Math.min(100, Math.round((toNumber(item.assignedQuantity) / quantity) * 100)))
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
  }
  const text = trimText(keyword.value)
  if (text) query.materialName = text
  if (hasText(queryForm.batchNo)) query.batchNo = queryForm.batchNo
  if (hasText(queryForm.materialName)) query.materialName = queryForm.materialName
  if (hasText(queryForm.status)) query.status = queryForm.status
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await materialBatchApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载物料批次失败')
      toast.showErrorToast(response.message || '加载物料批次失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeBatch)
    total.value = Number(response.total ?? pageRows.length) || 0
    const list = pageNo === 1 ? pageRows : [...rows.value, ...pageRows]
    loaded.value = true
    completePaging(list, total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载物料批次失败')
    toast.showErrorToast(error?.message || '加载物料批次失败')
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
  queryForm.batchNo = ''
  queryForm.materialName = ''
  queryForm.status = ''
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
  openConfirm(
    '删除物料批次',
    `确认删除“${displayText(item.batchNo)}”吗？删除后不可恢复。`,
    async () => {
      const response = await materialBatchApi.remove(String(item.id))
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除物料批次失败')
        return
      }
      toast.showSuccessToast('物料批次已删除')
      selectedIds.value = selectedIds.value.filter((id) => id !== item.id)
      refreshList()
    }
  )
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) {
    toast.showToast('请先选择物料批次')
    return
  }
  closeActionSheet()
  const ids = selectedIds.value.slice()
  openConfirm(
    '批量删除物料批次',
    `确认删除已选 ${ids.length} 个物料批次吗？删除后不可恢复。`,
    async () => {
      const response = await materialBatchApi.remove(ids.join(','))
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '批量删除失败')
        return
      }
      toast.showSuccessToast('已批量删除')
      clearSelection()
      refreshList()
    }
  )
}

async function openDetail(row = {}) {
  const normalized = normalizeBatch(row)
  detail.value = normalized
  detailPopup.value?.open?.('bottom')
  if (!normalized.id) return
  const response = await materialBatchApi.detail(normalized.id)
  if (response.code === API_CODE_SUCCESS && response.data) {
    detail.value = normalizeBatch(response.data)
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) detail.value = {}
}

function openTransfer(row = {}) {
  const target = normalizeBatch(row)
  if (!target.id) {
    toast.showToast('请选择要转闲置的物料批次')
    return
  }
  if (!canTransfer(target)) {
    toast.showToast('当前批次没有未分配数量，不能转闲置')
    return
  }
  const maxQuantity = getTransferableQuantity(target)
  Object.assign(transferForm, {
    sourceBatchId: target.id,
    batchNo: target.batchNo,
    materialNo: target.materialNo,
    materialName: target.materialName,
    materialCategory: target.materialCategory,
    maxQuantity,
    transferQuantity: Math.min(maxQuantity, 1),
    warehouse: target.warehouse || '',
    location: target.location || '',
    remark: '',
  })
  transferPopup.value?.open?.('bottom')
}

function openSelectedTransfer() {
  closeActionSheet()
  openTransfer(selectedRows.value[0])
}

function closeTransfer() {
  transferPopup.value?.close?.()
}

async function submitTransfer() {
  if (submitting.value) return
  const quantity = toNumber(transferForm.transferQuantity)
  if (quantity <= 0 || quantity > toNumber(transferForm.maxQuantity)) {
    toast.showToast('请检查转闲置数量')
    return
  }
  submitting.value = true
  try {
    const response = await materialBatchApi.transferScrap({
      sourceBatchId: transferForm.sourceBatchId,
      transferQuantity: quantity,
      warehouse: transferForm.warehouse,
      location: transferForm.location,
      remark: transferForm.remark,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '转闲置失败')
      return
    }
    toast.showSuccessToast('转闲置成功')
    closeTransfer()
    closeDetail()
    clearSelection()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function openActionSheet() {
  actionPopup.value?.open?.('bottom')
}

function closeActionSheet() {
  actionPopup.value?.close?.()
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
.summary-card,.batch-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.batch-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.list-tools,.batch-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.batch-bar,.confirm-actions,.progress-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.warning-btn,.danger-btn,.more-btn,.select-all-btn,.select-dot,.action-card,.batch-btn,.confirm-cancel-btn,.confirm-danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.list-tools { flex-shrink:0; align-items:center; gap:10rpx; }
.more-btn { width:68rpx; height:68rpx; border-radius:18rpx; background:#eff6ff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.batch-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.batch-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.batch-card { padding:22rpx; }
.batch-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.batch-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; min-height:0; margin-top:2rpx; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.progress-block { margin-top:18rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.progress-head { justify-content:space-between; gap:12rpx; color:#64748b; font-size:22rpx; font-weight:800; }
.progress-track { height:12rpx; margin-top:12rpx; border-radius:999rpx; background:#e2e8f0; overflow:hidden; }
.progress-fill { height:100%; border-radius:999rpx; background:#2563eb; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.warning-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.warning-btn { background:#fff7ed; color:#f97316; border:2rpx solid #fed7aa; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.mini-btn[disabled],.batch-btn[disabled],.action-btn[disabled] { opacity:.45; }
.action-card[disabled] { opacity:.72; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; align-items:center; gap:12rpx; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); box-sizing:border-box; }
.batch-bar text { flex:1; min-width:0; font-size:25rpx; font-weight:900; }
.batch-btn { width:116rpx; height:58rpx; border-radius:14rpx; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.warning { background:#f97316; color:#fff; }
.batch-btn.danger { background:#ef4444; color:#fff; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel,.form-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.readonly-field { min-height:72rpx; padding:0 20rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; box-sizing:border-box; }
.readonly-field text { color:#0f172a; font-size:25rpx; font-weight:800; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll { max-height:68vh; }
.overview-card { align-items:center; gap:16rpx; margin-top:20rpx; padding:18rpx; border-radius:18rpx; border:2rpx solid transparent; }
.overview-icon { width:56rpx; height:56rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; background:#fff; }
.overview-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child,.remark-detail text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child,.remark-detail text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-detail { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.action-grid { display:grid; grid-template-columns:1fr; gap:14rpx; margin-top:20rpx; }
.action-card { min-height:86rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:12rpx; padding:0 22rpx; color:#0f172a; font-size:26rpx; font-weight:900; text-align:center; }
.action-card.danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.action-card.warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.action-card.warning[disabled] { background:#fffaf3; border-color:#fed7aa; color:#f97316; }
.action-card > text { font-size:26rpx; font-weight:900; color:inherit; }
.confirm-dialog { width:620rpx; max-width:86vw; padding:28rpx; border-radius:22rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.confirm-desc { display:block; margin-top:14rpx; font-size:25rpx; line-height:1.55; color:#475569; }
.confirm-actions { gap:14rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.confirm-cancel-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.page-bottom-space { height:140rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.list-tools,.filter-actions,.form-actions,.card-actions,.overview-card,.batch-bar,.confirm-actions,.progress-head { gap:0; }
.query-toolbar > * + *,.list-tools > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.overview-card > * + *,.batch-bar > * + *,.confirm-actions > * + *,.progress-head > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
