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
              <text class="page-title">半成品库存</text>
              <text class="page-subtitle">同步电脑端仓储管理半成品库存，查看模具、零件、已完成工序和入库来源</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <warehouse-inventory-switch active-type="semi_finished" />

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索模具/零件/发货单"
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
              <text class="section-title">库存列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <view class="list-tools">
              <button v-if="canRemove && selectableRows.length" class="select-all-btn" @click="toggleSelectAll">
                <uni-icons v-if="allSelected" type="checkmarkempty" size="15" color="#2563eb" />
                <text>{{ allSelected ? '取消全选' : '全选' }}</text>
              </button>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无半成品库存</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="inventory-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="inventory-card" @click="openDetail(item)">
          <view class="inventory-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="inventory-main">
              <text class="inventory-title">{{ displayText(item.moldNo, '未关联模具') }}</text>
              <text class="inventory-subtitle">{{ displayText(item.partNo) }} · {{ displayText(item.partName, '未命名零件') }}</text>
            </view>
            <view :class="statusClass(item.qualityStatus || item.status)">
              <text>{{ statusText(item.qualityStatus || item.status, item.qualityStatusLabel || item.statusLabel) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.quantity) }}</text>
              <text class="metric-label">库存数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.unit, '件') }}</text>
              <text class="metric-label">单位</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ sourceTypeText(item.sourceType, item.sourceTypeLabel) }}</text>
              <text class="metric-label">库存来源</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">库存编号</text>
              <text class="info-value">{{ displayText(item.inventoryNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">仓库</text>
              <text class="info-value">{{ warehouseText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">来源单号</text>
              <text class="info-value">{{ displayText(item.sourceNo || item.sourceOrderNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">发货单号</text>
              <text class="info-value">{{ deliveryText(item) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.stageRemark || item.remark, updateTimeText(item)) }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove" class="danger-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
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
      <button class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选半成品库存</text>
            <text class="popup-subtitle">按模具、零件、仓库、来源和质检状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">模具编号</text>
          <uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具编号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">零件编号</text>
          <uni-easyinput v-model="queryForm.partNo" placeholder="请输入零件编号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">零件名称</text>
          <uni-easyinput v-model="queryForm.partName" placeholder="请输入零件名称" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">仓库名称</text>
          <uni-easyinput v-model="queryForm.warehouseName" placeholder="请输入仓库名称" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">发货单号</text>
          <uni-easyinput v-model="queryForm.deliveryNo" placeholder="请输入发货单号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">库存来源</text>
          <uni-data-checkbox v-model="queryForm.sourceType" mode="button" :localdata="sourceOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">质检状态</text>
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
            <text class="popup-title">{{ displayText(detail.inventoryNo, '半成品库存详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.moldNo) }} · {{ displayText(detail.partNo) }} · {{ displayText(detail.partName) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.qualityStatus || detail.status)">
            <view class="overview-icon">
              <uni-icons type="checkmarkempty" size="20" color="#16a34a" />
            </view>
            <view class="overview-main">
              <text class="overview-title">{{ statusText(detail.qualityStatus || detail.status, detail.qualityStatusLabel || detail.statusLabel) }}</text>
              <text class="overview-desc">{{ warehouseText(detail) }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item"><text>库存编号</text><text>{{ displayText(detail.inventoryNo) }}</text></view>
              <view class="detail-item"><text>库存类别</text><text>半成品库存</text></view>
              <view class="detail-item"><text>项目编号</text><text>{{ displayText(detail.projectNo) }}</text></view>
              <view class="detail-item"><text>模具编号</text><text>{{ displayText(detail.moldNo) }}</text></view>
              <view class="detail-item"><text>模具名称</text><text>{{ displayText(detail.moldName) }}</text></view>
              <view class="detail-item"><text>零件编号</text><text>{{ displayText(detail.partNo) }}</text></view>
              <view class="detail-item"><text>零件名称</text><text>{{ displayText(detail.partName) }}</text></view>
              <view class="detail-item"><text>数量</text><text>{{ numberText(detail.quantity) }} {{ displayText(detail.unit, '件') }}</text></view>
              <view class="detail-item"><text>仓库</text><text>{{ warehouseText(detail) }}</text></view>
              <view class="detail-item"><text>库位</text><text>{{ locationText(detail) }}</text></view>
              <view class="detail-item"><text>库存来源</text><text>{{ sourceTypeText(detail.sourceType, detail.sourceTypeLabel) }}</text></view>
              <view class="detail-item"><text>质检状态</text><text>{{ statusText(detail.qualityStatus || detail.status, detail.qualityStatusLabel || detail.statusLabel) }}</text></view>
              <view class="detail-item"><text>发货单号</text><text>{{ deliveryText(detail) }}</text></view>
              <view class="detail-item"><text>来源单号</text><text>{{ displayText(detail.sourceNo || detail.sourceOrderNo) }}</text></view>
              <view class="detail-item"><text>创建时间</text><text>{{ dateTimeText(detail.createdAt) }}</text></view>
              <view class="detail-item"><text>更新时间</text><text>{{ dateTimeText(detail.updatedAt) }}</text></view>
            </view>
            <view class="remark-detail">
              <text>完成状态</text>
              <text>{{ displayText(detail.completedOperationText, '未填写已完成工序') }}</text>
            </view>
            <view class="remark-detail">
              <text>阶段说明</text>
              <text>{{ displayText(detail.stageRemark, '暂无') }}</text>
            </view>
            <view class="remark-detail">
              <text>备注</text>
              <text>{{ displayText(detail.remark, '暂无备注') }}</text>
            </view>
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
            <text class="popup-subtitle">库存类别固定为半成品，仓库、模具、零件、数量和已完成工序为必填</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-block">
            <text class="label">库存类别</text>
            <view class="readonly-field"><text>半成品库存</text></view>
          </view>
          <view class="field-block">
            <text class="label required">仓库</text>
            <uni-data-select v-model="form.warehouseId" :localdata="warehouseOptions" placeholder="请选择半成品仓库" @change="handleWarehouseChange" />
          </view>
          <view class="field-block">
            <text class="label required">模具</text>
            <uni-data-select v-model="form.moldId" :localdata="moldOptions" placeholder="请选择模具" @change="handleMoldChange" />
          </view>
          <view class="field-block">
            <text class="label required">零件</text>
            <uni-data-select v-model="form.partId" :localdata="partOptions" placeholder="请选择零件" @change="handlePartChange" />
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label required">数量</text>
              <uni-easyinput v-model="form.quantity" type="number" placeholder="请输入数量" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label required">单位</text>
              <uni-easyinput v-model="form.unit" placeholder="件" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-block">
            <text class="label">质检状态</text>
            <uni-data-checkbox v-model="form.status" mode="button" :localdata="formStatusOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label">库存来源</text>
            <uni-data-checkbox v-model="form.sourceType" mode="button" :localdata="formSourceOptions" selected-color="#2f7df6" />
          </view>
          <view v-if="form.sourceType !== 'production'" class="field-block">
            <text class="label">发货单号</text>
            <uni-easyinput v-model="form.deliveryNo" placeholder="请输入供应商发货单号" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">{{ form.sourceType === 'production' ? '工单号' : '来源单号' }}</text>
            <uni-easyinput v-model="form.sourceNo" :placeholder="form.sourceType === 'production' ? '请输入工单号' : '请输入来源单号'" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label required">已完成工序</text>
            <uni-easyinput v-model="form.completedOperationText" placeholder="如 S-Z-QC" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">阶段说明</text>
            <uni-easyinput v-model="form.stageRemark" placeholder="请输入阶段说明" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">备注</text>
            <uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" />
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitForm">{{ submitting ? '保存中...' : '保存' }}</button>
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
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { partInventoryApi } from '../api/warehouse/partInventory'
import { warehouseApi } from '../api/warehouse/warehouse'
import { warehouseMaterialApi } from '../api/warehouse/material'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['warehouse:partInventory:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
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
const editingId = ref(null)
const warehouseRows = ref([])
const moldRows = ref([])
const partRows = ref([])

const queryForm = reactive({
  moldNo: '',
  partNo: '',
  partName: '',
  warehouseName: '',
  deliveryNo: '',
  sourceType: '',
  status: '',
})

const sourceOptions = [
  { text: '全部', value: '' },
  { text: '委外', value: 'outsource' },
  { text: '自制', value: 'production' },
  { text: '手工', value: 'manual' },
]
const statusOptions = [
  { text: '全部', value: '' },
  { text: '待检', value: 'pending_quality' },
  { text: '合格', value: 'qualified' },
  { text: '不合格', value: 'unqualified' },
]
const formSourceOptions = [
  { text: '委外入库', value: 'outsource' },
  { text: '自制入库', value: 'production' },
  { text: '手工调整', value: 'manual' },
]
const formStatusOptions = [
  { text: '待质检', value: 'pending_quality' },
  { text: '合格', value: 'qualified' },
  { text: '不合格', value: 'unqualified' },
]
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}
const form = reactive(createEmptyForm())
const confirmState = reactive({
  title: '',
  desc: '',
  action: null,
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
const listTipText = computed(() => `共 ${total.value || rows.value.length} 项半成品库存`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const canAdd = computed(() => hasAnyPermission(['warehouse:partInventory:add']))
const canEdit = computed(() => hasAnyPermission(['warehouse:partInventory:edit']))
const canRemove = computed(() => hasAnyPermission(['warehouse:partInventory:remove']))
const formTitle = computed(() => editingId.value ? '编辑半成品库存' : '新增半成品库存')
const selectableRows = computed(() => rows.value.filter((item) => item?.id))
const allSelected = computed(() => {
  const list = selectableRows.value
  return list.length > 0 && list.every((item) => selectedIds.value.includes(item.id))
})
const warehouseOptions = computed(() => {
  return warehouseRows.value
    .filter((item) => isSemiFinishedWarehouse(item))
    .map((item) => ({
      value: item.id,
      text: [item.warehouseNo ?? item.warehouse_no, item.warehouseName ?? item.warehouse_name].filter(Boolean).join(' / ') || String(item.id),
    }))
})
const moldOptions = computed(() => {
  return moldRows.value.map((item) => ({
    value: item.id,
    text: [item.moldNo ?? item.mold_no ?? item.moldCode ?? item.mold_code, item.moldName ?? item.mold_name].filter(Boolean).join(' / ') || String(item.id),
  }))
})
const partOptions = computed(() => {
  return partRows.value.map((item) => ({
    value: item.id,
    text: [item.partNo ?? item.part_no ?? item.boardPartCode ?? item.board_part_code, item.partName ?? item.part_name ?? item.boardPartName ?? item.board_part_name].filter(Boolean).join(' / ') || String(item.id),
  }))
})

function createEmptyForm() {
  return {
    id: undefined,
    inventoryType: 'semi_finished',
    warehouseId: '',
    warehouseNo: '',
    warehouseName: '',
    moldId: '',
    moldNo: '',
    moldName: '',
    partId: '',
    partNo: '',
    partName: '',
    quantity: '1',
    unit: '件',
    completedOperationText: '',
    stageRemark: '',
    deliveryNo: '',
    sourceType: 'manual',
    sourceNo: '',
    status: 'pending_quality',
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

function dateTimeText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 16)
}

function normalizeInventory(row = {}) {
  return {
    ...row,
    id: row.id,
    inventoryNo: row.inventoryNo ?? row.inventory_no,
    inventoryType: row.inventoryType ?? row.inventory_type,
    warehouseId: row.warehouseId ?? row.warehouse_id,
    warehouseNo: row.warehouseNo ?? row.warehouse_no,
    warehouseName: row.warehouseName ?? row.warehouse_name,
    projectNo: row.projectNo ?? row.project_no,
    moldId: row.moldId ?? row.mold_id,
    moldNo: row.moldNo ?? row.mold_no,
    moldName: row.moldName ?? row.mold_name,
    partId: row.partId ?? row.part_id,
    partNo: row.partNo ?? row.part_no,
    partName: row.partName ?? row.part_name,
    quantity: row.quantity,
    unit: row.unit,
    completedOperationText: row.completedOperationText ?? row.completed_operation_text,
    stageRemark: row.stageRemark ?? row.stage_remark,
    deliveryNo: row.deliveryNo ?? row.delivery_no,
    sourceType: row.sourceType ?? row.source_type,
    sourceTypeLabel: row.sourceTypeLabel ?? row.source_type_label,
    sourceNo: row.sourceNo ?? row.source_no,
    sourceOrderNo: row.sourceOrderNo ?? row.source_order_no,
    status: row.status,
    statusLabel: row.statusLabel ?? row.status_label,
    qualityStatus: row.qualityStatus ?? row.quality_status,
    qualityStatusLabel: row.qualityStatusLabel ?? row.quality_status_label,
    inventoryStatus: row.inventoryStatus ?? row.inventory_status,
    inventoryStatusLabel: row.inventoryStatusLabel ?? row.inventory_status_label,
    locationNo: row.locationNo ?? row.location_no,
    locationName: row.locationName ?? row.location_name,
    remark: row.remark,
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  }
}

function rowKey(item, index) {
  return item.id || item.inventoryNo || `${item.moldNo}-${item.partNo}-${index}`
}

function getWarehouseDefaultInventoryType(row = {}) {
  return row.defaultInventoryType ?? row.default_inventory_type
}

function getWarehouseBusinessScope(row = {}) {
  return row.businessScope ?? row.business_scope
}

function getWarehouseKind(row = {}) {
  return row.warehouseKind ?? row.warehouse_kind
}

function isSemiFinishedWarehouse(row = {}) {
  const status = row.status
  if (status !== undefined && status !== null && Number(status) !== 1) return false
  if (getWarehouseKind(row) === 'virtual') return false
  const scope = getWarehouseBusinessScope(row)
  const legacyType = Number(row.warehouseType ?? row.warehouse_type)
  const partScope = scope ? ['part', 'general'].includes(scope) : [4, 5].includes(legacyType)
  if (!partScope) return false
  const defaultType = getWarehouseDefaultInventoryType(row)
  return defaultType === 'semi_finished' || (!defaultType && scope === 'general')
}

function sourceTypeText(value, label) {
  if (hasText(label)) return label
  if (value === 'outsource') return '委外入库'
  if (value === 'production') return '自制入库'
  if (value === 'manual') return '手工调整'
  if (value === 'work_report') return '报工入库'
  return displayText(value)
}

function statusText(value, label) {
  if (hasText(label)) return label
  if (value === 'qualified') return '合格'
  if (value === 'unqualified') return '不合格'
  if (value === 'pending_quality') return '待质检'
  return displayText(value, '待质检')
}

function statusClass(value) {
  if (value === 'qualified') return 'status-pill status-success'
  if (value === 'unqualified') return 'status-pill status-danger'
  return 'status-pill status-warning'
}

function overviewClass(value) {
  if (value === 'qualified') return 'overview-card status-success'
  if (value === 'unqualified') return 'overview-card status-danger'
  return 'overview-card status-warning'
}

function warehouseText(item = {}) {
  return [item.warehouseNo, item.warehouseName].filter(Boolean).join(' / ') || '-'
}

function locationText(item = {}) {
  return [item.locationNo, item.locationName].filter(Boolean).join(' / ') || '-'
}

function deliveryText(item = {}) {
  return item.sourceType === 'production' ? '-' : displayText(item.deliveryNo)
}

function updateTimeText(item = {}) {
  const text = dateTimeText(item.updatedAt || item.createdAt)
  return text === '-' ? '暂无更新时间' : `更新 ${text}`
}

function applyKeyword(query, text) {
  if (!text) return
  if (/^(FH|DO|DELIVERY|SHIP|RK|INB)/i.test(text)) {
    query.deliveryNo = text
    return
  }
  if (/^(PO|WO|SC|CG|WW|OUT|MO)/i.test(text)) {
    query.sourceNo = text
    return
  }
  if (/[\u4e00-\u9fa5]/.test(text)) {
    query.partName = text
    return
  }
  if (/^[A-Z]{1,4}[-_]?\d{1,4}[A-Z]?$/i.test(text)) {
    query.partNo = text
    return
  }
  query.partName = text
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
    inventoryType: 'semi_finished',
  }
  applyKeyword(query, trimText(keyword.value))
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
    const response = await partInventoryApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载半成品库存失败')
      toast.showErrorToast(response.message || '加载半成品库存失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeInventory)
    total.value = Number(response.total ?? pageRows.length) || 0
    const list = pageNo === 1 ? pageRows : [...rows.value, ...pageRows]
    loaded.value = true
    completePaging(list, total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载半成品库存失败')
    toast.showErrorToast(error?.message || '加载半成品库存失败')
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
    '删除半成品库存',
    `确认删除“${displayText(item.inventoryNo || item.partNo)}”吗？删除后不可恢复。`,
    async () => {
      const response = await partInventoryApi.remove(String(item.id))
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除半成品库存失败')
        return
      }
      toast.showSuccessToast('半成品库存已删除')
      selectedIds.value = selectedIds.value.filter((id) => id !== item.id)
      refreshList()
    }
  )
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) {
    toast.showToast('请先选择半成品库存')
    return
  }
  const ids = selectedIds.value.slice()
  openConfirm(
    '批量删除半成品库存',
    `确认删除已选 ${ids.length} 项半成品库存吗？删除后不可恢复。`,
    async () => {
      const response = await partInventoryApi.remove(ids.join(','))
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
  const normalized = normalizeInventory(row)
  detail.value = normalized
  detailPopup.value?.open?.('bottom')
  if (!normalized.id) return
  const response = await partInventoryApi.detail(normalized.id)
  if (response.code === API_CODE_SUCCESS && response.data) {
    detail.value = normalizeInventory(response.data)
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

function pickWarehouse(id) {
  return warehouseRows.value.find((item) => Number(item.id) === Number(id)) || {}
}

function pickMold(id) {
  return moldRows.value.find((item) => Number(item.id) === Number(id)) || {}
}

function pickPart(id) {
  return partRows.value.find((item) => Number(item.id) === Number(id)) || {}
}

function assignForm(row = {}) {
  const item = normalizeInventory(row)
  Object.assign(form, {
    ...createEmptyForm(),
    ...item,
    id: item.id,
    inventoryType: 'semi_finished',
    warehouseId: item.warehouseId || '',
    moldId: item.moldId || '',
    partId: item.partId || '',
    quantity: item.quantity ?? '1',
    unit: item.unit || '件',
    completedOperationText: item.completedOperationText || '',
    sourceType: item.sourceType || 'manual',
    status: item.status || item.qualityStatus || 'pending_quality',
  })
}

async function openForm(row) {
  await loadBaseOptions()
  if (row) {
    editingId.value = row.id
    assignForm(row)
    await loadPartOptions(form.moldId)
  } else {
    editingId.value = null
    resetForm()
    partRows.value = []
    if (warehouseOptions.value.length === 1) {
      form.warehouseId = warehouseOptions.value[0].value
      handleWarehouseChange(form.warehouseId)
    }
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

function handleWarehouseChange(value) {
  const warehouse = pickWarehouse(value)
  form.warehouseNo = warehouse.warehouseNo ?? warehouse.warehouse_no ?? ''
  form.warehouseName = warehouse.warehouseName ?? warehouse.warehouse_name ?? ''
}

async function handleMoldChange(value) {
  const mold = pickMold(value)
  form.moldNo = mold.moldNo ?? mold.mold_no ?? mold.moldCode ?? mold.mold_code ?? ''
  form.moldName = mold.moldName ?? mold.mold_name ?? ''
  form.partId = ''
  form.partNo = ''
  form.partName = ''
  await loadPartOptions(value)
}

function handlePartChange(value) {
  const part = pickPart(value)
  form.partNo = part.partNo ?? part.part_no ?? part.boardPartCode ?? part.board_part_code ?? ''
  form.partName = part.partName ?? part.part_name ?? part.boardPartName ?? part.board_part_name ?? ''
}

function buildPayload() {
  return {
    ...form,
    id: editingId.value || form.id || undefined,
    inventoryType: 'semi_finished',
    completedOperationText: trimText(form.completedOperationText),
    quantity: toNumber(form.quantity),
    warehouseId: Number(form.warehouseId),
    moldId: Number(form.moldId),
    partId: Number(form.partId),
    deliveryNo: form.sourceType === 'production' ? '' : trimText(form.deliveryNo),
  }
}

async function submitForm() {
  if (!form.warehouseId || !form.moldId || !form.partId || toNumber(form.quantity) <= 0 || !hasText(form.unit) || !hasText(form.completedOperationText)) {
    toast.showToast('请先填写仓库、模具、零件、数量、单位和已完成工序')
    return
  }
  if (form.sourceType === 'outsource' && (!hasText(form.deliveryNo) || !hasText(form.sourceNo))) {
    toast.showToast('委外入库需填写发货单号和来源单号')
    return
  }
  if (form.sourceType === 'production' && !hasText(form.sourceNo)) {
    toast.showToast('自制入库需填写工单号')
    return
  }
  submitting.value = true
  try {
    const response = editingId.value
      ? await partInventoryApi.update(buildPayload())
      : await partInventoryApi.add(buildPayload())
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存半成品库存失败')
      return
    }
    toast.showSuccessToast(editingId.value ? '半成品库存已修改' : '半成品库存已新增')
    formPopup.value?.close?.()
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function loadBaseOptions() {
  if (!warehouseRows.value.length) {
    const response = await warehouseApi.list({ pageNum: 1, pageSize: 1000, status: 1 })
    if (response.code === API_CODE_SUCCESS) warehouseRows.value = response.rows || []
  }
  if (!moldRows.value.length) {
    const response = await warehouseMaterialApi.listMolds({ pageNum: 1, pageSize: 1000 })
    if (response.code === API_CODE_SUCCESS) moldRows.value = response.rows || []
  }
}

async function loadPartOptions(moldId) {
  if (!moldId) {
    partRows.value = []
    return
  }
  const response = await warehouseMaterialApi.listParts({ pageNum: 1, pageSize: 1000, moldId })
  if (response.code === API_CODE_SUCCESS) {
    partRows.value = response.rows || []
  }
}

async function initPage() {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  initialized.value = true
  await nextTick()
  loadBaseOptions()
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
.summary-main,.inventory-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.list-tools,.inventory-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.batch-bar,.confirm-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn,.select-all-btn,.select-dot,.batch-btn,.confirm-cancel-btn,.confirm-danger-btn,.add-fab { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.list-tools { flex-shrink:0; align-items:center; gap:10rpx; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.inventory-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.inventory-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.inventory-card { padding:22rpx; }
.inventory-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.inventory-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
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
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.add-fab { position:fixed; right:32rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; min-width:144rpx; height:78rpx; padding:0 24rpx; border-radius:999rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 34rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; align-items:center; gap:14rpx; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); box-sizing:border-box; }
.batch-bar text { flex:1; min-width:0; font-size:25rpx; font-weight:900; }
.batch-btn { width:128rpx; height:58rpx; border-radius:14rpx; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.danger { background:#ef4444; color:#fff; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel,.form-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.readonly-field { min-height:72rpx; padding:0 20rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; box-sizing:border-box; }
.readonly-field text { color:#0f172a; font-size:25rpx; font-weight:800; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll,.form-scroll { max-height:68vh; }
.overview-card { align-items:center; gap:16rpx; margin-top:20rpx; padding:18rpx; border-radius:18rpx; border:2rpx solid transparent; }
.overview-icon { width:56rpx; height:56rpx; border-radius:50%; display:flex; align-items:center; justify-content:center; background:#fff; }
.overview-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child,.remark-detail text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child,.remark-detail text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-detail { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.confirm-dialog { width:620rpx; max-width:86vw; padding:28rpx; border-radius:22rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.confirm-desc { display:block; margin-top:14rpx; font-size:25rpx; line-height:1.55; color:#475569; }
.confirm-actions { gap:14rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.confirm-cancel-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.page-bottom-space { height:140rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.list-tools,.filter-actions,.form-actions,.card-actions,.card-foot,.overview-card,.batch-bar,.confirm-actions { gap:0; }
.query-toolbar > * + *,.list-tools > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.card-foot > * + *,.overview-card > * + *,.batch-bar > * + *,.confirm-actions > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
