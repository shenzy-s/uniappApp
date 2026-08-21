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
              <text class="page-title">仓库管理</text>
              <text class="page-subtitle">同步电脑端仓储管理，维护仓库编号、性质、用途和状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>个</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索仓库编号/名称"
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
              <text class="section-title">仓库列表</text>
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
        <text class="empty-title">暂无仓库</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="warehouse-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="warehouse-card" @click="openDetail(item)">
          <view class="warehouse-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="warehouse-main">
              <text class="warehouse-title">{{ displayText(item.warehouseName, '未命名仓库') }}</text>
              <text class="warehouse-subtitle">{{ displayText(item.warehouseNo) }} · {{ item.warehouseKindLabel || warehouseKindText(item.warehouseKind) }} · {{ item.businessScopeLabel || businessScopeText(item.businessScope) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ item.defaultInventoryTypeLabel || defaultInventoryText(item.defaultInventoryType) }}</text>
              <text class="metric-label">默认库存</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ item.locationEnabled === 1 ? '是' : '否' }}</text>
              <text class="metric-label">启用库位</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.managerName) }}</text>
              <text class="metric-label">负责人</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">位置</text>
              <text class="info-value">{{ displayText(item.location) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">联系电话</text>
              <text class="info-value">{{ displayText(item.phone) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">备注</text>
              <text class="info-value">{{ displayText(item.remark, '暂无备注') }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ item.isSystem === 1 ? '系统仓库' : '普通仓库' }}</text>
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
            <text class="popup-title">筛选仓库</text>
            <text class="popup-subtitle">按库性质、业务用途、默认库存和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">库性质</text>
          <uni-data-checkbox v-model="queryForm.warehouseKind" mode="button" :localdata="kindOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">业务用途</text>
          <uni-data-checkbox v-model="queryForm.businessScope" mode="button" :localdata="scopeOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">默认库存</text>
          <uni-data-checkbox v-model="queryForm.defaultInventoryType" mode="button" :localdata="inventoryOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.warehouseName, '仓库详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.warehouseNo) }} · {{ detail.warehouseKindLabel || warehouseKindText(detail.warehouseKind) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.status)">
            <view class="overview-icon">
              <uni-icons :type="detail.status === 1 ? 'checkmarkempty' : 'closeempty'" size="20" :color="detail.status === 1 ? '#16a34a' : '#dc2626'" />
            </view>
            <view class="overview-main">
              <text class="overview-title">{{ statusText(detail.status) }}</text>
              <text class="overview-desc">{{ detail.locationEnabled === 1 ? '启用库位管理，可维护具体库位' : '未启用库位管理' }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item"><text>仓库编号</text><text>{{ displayText(detail.warehouseNo) }}</text></view>
              <view class="detail-item"><text>仓库名称</text><text>{{ displayText(detail.warehouseName) }}</text></view>
              <view class="detail-item"><text>库性质</text><text>{{ detail.warehouseKindLabel || warehouseKindText(detail.warehouseKind) }}</text></view>
              <view class="detail-item"><text>业务用途</text><text>{{ detail.businessScopeLabel || businessScopeText(detail.businessScope) }}</text></view>
              <view class="detail-item"><text>默认库存</text><text>{{ detail.defaultInventoryTypeLabel || defaultInventoryText(detail.defaultInventoryType) }}</text></view>
              <view class="detail-item"><text>负责人</text><text>{{ displayText(detail.managerName) }}</text></view>
              <view class="detail-item"><text>联系电话</text><text>{{ displayText(detail.phone) }}</text></view>
              <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            </view>
            <view class="remark-detail">
              <text>位置</text>
              <text>{{ displayText(detail.location, '未填写位置') }}</text>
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
            <text class="popup-subtitle">仓库编号、名称、库性质和业务用途为必填项</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="form-scroll">
          <view class="field-grid">
            <view class="field-block">
              <text class="label required">仓库编号</text>
              <uni-easyinput v-model="form.warehouseNo" placeholder="请输入仓库编号" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label required">仓库名称</text>
              <uni-easyinput v-model="form.warehouseName" placeholder="请输入仓库名称" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-block">
            <text class="label required">库性质</text>
            <uni-data-checkbox v-model="form.warehouseKind" mode="button" :localdata="kindFormOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label required">业务用途</text>
            <uni-data-checkbox v-model="form.businessScope" mode="button" :localdata="scopeFormOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label">默认库存</text>
            <uni-data-checkbox v-model="form.defaultInventoryType" mode="button" :localdata="inventoryOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block">
            <text class="label">启用库位</text>
            <uni-data-checkbox v-model="form.locationEnabled" mode="button" :localdata="yesNoOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">位置</text>
              <uni-easyinput v-model="form.location" placeholder="请输入仓库位置" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">负责人</text>
              <uni-easyinput v-model="form.managerName" placeholder="请输入负责人" :input-border="false" :styles="inputStyles" />
            </view>
          </view>
          <view class="field-grid">
            <view class="field-block">
              <text class="label">联系电话</text>
              <uni-easyinput v-model="form.phone" placeholder="请输入联系电话" :input-border="false" :styles="inputStyles" />
            </view>
            <view class="field-block">
              <text class="label">状态</text>
              <uni-data-checkbox v-model="form.status" mode="button" :localdata="statusFormOptions" selected-color="#2f7df6" />
            </view>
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

    <uni-popup ref="actionPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">仓库操作</text>
            <text class="popup-subtitle">同步电脑端仓库管理常用操作</text>
          </view>
          <button class="popup-close" @click="closeActionSheet">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="action-grid">
          <button v-if="canAdd" class="action-card" @click="openFormFromAction">
            <uni-icons type="plusempty" size="22" color="#2563eb" />
            <text>新增仓库</text>
          </button>
          <button v-if="canRemove" class="action-card danger" :disabled="!selectedIds.length" @click="confirmBatchDelete">
            <uni-icons type="trash" size="22" color="#dc2626" />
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
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { warehouseApi } from '../api/warehouse/warehouse'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['system:warehouse:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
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
const editingId = ref(null)

const queryForm = reactive({
  warehouseKind: '',
  businessScope: '',
  defaultInventoryType: '',
  status: '',
})
const form = reactive(createEmptyForm())
const confirmState = reactive({
  title: '',
  desc: '',
  action: null,
})

const kindOptions = [
  { text: '全部', value: '' },
  { text: '实体库', value: 'physical' },
  { text: '虚拟库', value: 'virtual' },
]
const kindFormOptions = kindOptions.filter((item) => item.value)
const scopeOptions = [
  { text: '全部', value: '' },
  { text: '物料', value: 'material' },
  { text: '零件', value: 'part' },
  { text: '通用', value: 'general' },
]
const scopeFormOptions = scopeOptions.filter((item) => item.value)
const inventoryOptions = [
  { text: '全部', value: '' },
  { text: '半成品', value: 'semi_finished' },
  { text: '成品', value: 'finished' },
]
const statusOptions = [
  { text: '全部', value: '' },
  { text: '启用', value: 1 },
  { text: '禁用', value: 0 },
]
const statusFormOptions = statusOptions.filter((item) => item.value !== '')
const yesNoOptions = [
  { text: '是', value: 1 },
  { text: '否', value: 0 },
]
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const canAdd = computed(() => hasAnyPermission(['system:warehouse:add']))
const canEdit = computed(() => hasAnyPermission(['system:warehouse:edit']))
const canRemove = computed(() => hasAnyPermission(['system:warehouse:remove']))
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(keyword.value)) count += 1
  if (hasText(queryForm.warehouseKind)) count += 1
  if (hasText(queryForm.businessScope)) count += 1
  if (hasText(queryForm.defaultInventoryType)) count += 1
  if (queryForm.status !== '') count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个仓库`)
const formTitle = computed(() => editingId.value ? '编辑仓库' : '新增仓库')
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const selectableRows = computed(() => rows.value.filter((item) => item?.id))
const allSelected = computed(() => {
  const list = selectableRows.value
  return list.length > 0 && list.every((item) => selectedIds.value.includes(item.id))
})

function createEmptyForm() {
  return {
    id: undefined,
    warehouseNo: '',
    warehouseName: '',
    warehouseType: 1,
    warehouseKind: 'physical',
    businessScope: 'general',
    defaultInventoryType: '',
    locationEnabled: 1,
    isSystem: 0,
    location: '',
    managerId: undefined,
    managerName: '',
    phone: '',
    status: 1,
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

function firstValue(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '')
}

function mergeFilledRow(base = {}, patch = {}) {
  const merged = { ...base }
  Object.entries(patch || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      merged[key] = value
    }
  })
  return merged
}

function numberFlag(value, fallback = 0) {
  if (value === true) return 1
  if (value === false) return 0
  if (value === undefined || value === null || value === '') return fallback
  const text = trimText(value).toLowerCase()
  if (['true', 'yes', 'y', 'enabled', 'enable', 'active', '1'].includes(text)) return 1
  if (['false', 'no', 'n', 'disabled', 'disable', 'inactive', '0'].includes(text)) return 0
  const numeric = Number(value)
  return Number.isFinite(numeric) ? numeric : fallback
}

function normalizeWarehouse(row = {}) {
  const warehouseKind = firstValue(row.warehouseKind, row.warehouse_kind, row.kind, 'physical')
  const businessScope = firstValue(row.businessScope, row.business_scope, row.scope, 'general')
  const defaultInventoryType = firstValue(row.defaultInventoryType, row.default_inventory_type, row.inventoryType, row.inventory_type)
  return {
    ...row,
    id: firstValue(row.id, row.warehouseId, row.warehouse_id),
    warehouseNo: firstValue(row.warehouseNo, row.warehouse_no, row.warehouseCode, row.warehouse_code, row.code),
    warehouseName: firstValue(row.warehouseName, row.warehouse_name, row.name),
    warehouseType: firstValue(row.warehouseType, row.warehouse_type, 1),
    warehouseKind,
    warehouseKindLabel: firstValue(row.warehouseKindLabel, row.warehouse_kind_label, warehouseKindText(warehouseKind)),
    businessScope,
    businessScopeLabel: firstValue(row.businessScopeLabel, row.business_scope_label, businessScopeText(businessScope)),
    defaultInventoryType,
    defaultInventoryTypeLabel: firstValue(row.defaultInventoryTypeLabel, row.default_inventory_type_label, defaultInventoryText(defaultInventoryType)),
    locationEnabled: numberFlag(firstValue(row.locationEnabled, row.location_enabled, row.enableLocation, row.enable_location), 1),
    isSystem: numberFlag(firstValue(row.isSystem, row.is_system, row.systemFlag, row.system_flag), 0),
    location: firstValue(row.location, row.warehouseLocation, row.warehouse_location, row.address),
    managerId: firstValue(row.managerId, row.manager_id, row.ownerId, row.owner_id, row.responsibleId, row.responsible_id),
    managerName: firstValue(row.managerName, row.manager_name, row.ownerName, row.owner_name, row.responsibleName, row.responsible_name, row.manager),
    phone: firstValue(row.phone, row.contactPhone, row.contact_phone, row.managerPhone, row.manager_phone),
    status: numberFlag(firstValue(row.status, row.enabled, row.enableStatus, row.enable_status), 1),
    remark: firstValue(row.remark, row.remarks, row.note, row.description),
  }
}

function warehouseKindText(value) {
  if (value === 'physical') return '实体库'
  if (value === 'virtual') return '虚拟库'
  return displayText(value)
}

function businessScopeText(value) {
  if (value === 'material') return '物料'
  if (value === 'part') return '零件'
  if (value === 'general') return '通用'
  return displayText(value)
}

function defaultInventoryText(value) {
  if (value === 'semi_finished') return '半成品'
  if (value === 'finished') return '成品'
  return '-'
}

function statusText(value) {
  return Number(value) === 1 ? '启用' : '禁用'
}

function statusClass(value) {
  return Number(value) === 1 ? 'status-pill status-success' : 'status-pill status-danger'
}

function overviewClass(value) {
  return Number(value) === 1 ? 'overview-card status-success' : 'overview-card status-danger'
}

function rowKey(item, index) {
  return item.id || item.warehouseNo || String(index)
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    query.warehouseNo = text
    query.warehouseName = text
  }
  if (hasText(queryForm.warehouseKind)) query.warehouseKind = queryForm.warehouseKind
  if (hasText(queryForm.businessScope)) query.businessScope = queryForm.businessScope
  if (hasText(queryForm.defaultInventoryType)) query.defaultInventoryType = queryForm.defaultInventoryType
  if (queryForm.status !== '') query.status = queryForm.status
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await warehouseApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载仓库失败')
      toast.showErrorToast(response.message || '加载仓库失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeWarehouse)
    total.value = Number(response.total ?? pageRows.length) || 0
    const list = pageNo === 1 ? pageRows : [...rows.value, ...pageRows]
    loaded.value = true
    completePaging(list, total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载仓库失败')
    toast.showErrorToast(error?.message || '加载仓库失败')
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
  queryForm.warehouseKind = ''
  queryForm.businessScope = ''
  queryForm.defaultInventoryType = ''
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
    '删除仓库',
    `确认删除“${displayText(item.warehouseName || item.warehouseNo)}”吗？删除后不可恢复。`,
    async () => {
      const response = await warehouseApi.remove(String(item.id))
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除仓库失败')
        return
      }
      toast.showSuccessToast('仓库已删除')
      selectedIds.value = selectedIds.value.filter((id) => id !== item.id)
      refreshList()
    }
  )
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) {
    toast.showToast('请先选择仓库')
    return
  }
  const ids = selectedIds.value.slice()
  openConfirm(
    '批量删除仓库',
    `确认删除已选 ${ids.length} 个仓库吗？删除后不可恢复。`,
    async () => {
      const response = await warehouseApi.remove(ids.join(','))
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
  const normalized = normalizeWarehouse(row)
  detail.value = normalized
  detailPopup.value?.open?.('bottom')
  if (!normalized.id) return
  const response = await warehouseApi.detail(normalized.id)
  if (response.code === API_CODE_SUCCESS && response.data) {
    detail.value = normalizeWarehouse(mergeFilledRow(normalized, response.data))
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

function assignForm(row = {}) {
  const normalized = normalizeWarehouse(row)
  Object.assign(form, {
    ...createEmptyForm(),
    ...normalized,
    defaultInventoryType: normalized.defaultInventoryType || '',
    location: normalized.location || '',
    managerName: normalized.managerName || '',
    phone: normalized.phone || '',
    remark: normalized.remark || '',
  })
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
  if (!hasText(form.warehouseNo) || !hasText(form.warehouseName) || !hasText(form.warehouseKind) || !hasText(form.businessScope)) {
    toast.showToast('请先填写仓库编号、名称、库性质和业务用途')
    return
  }
  submitting.value = true
  try {
    const payload = {
      ...form,
      locationEnabled: form.warehouseKind === 'virtual' ? 0 : Number(form.locationEnabled),
      status: Number(form.status),
      isSystem: Number(form.isSystem || 0),
    }
    const response = editingId.value ? await warehouseApi.update(payload) : await warehouseApi.add(payload)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '保存仓库失败')
      return
    }
    toast.showSuccessToast(editingId.value ? '仓库已修改' : '仓库已新增')
    formPopup.value?.close?.()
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

function openFormFromAction() {
  closeActionSheet()
  openForm()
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
.summary-card,.warehouse-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.warehouse-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.list-tools,.warehouse-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.batch-bar,.confirm-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-btn,.add-fab,.more-btn,.select-all-btn,.select-dot,.action-card,.batch-btn,.confirm-cancel-btn,.confirm-danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.list-tools { flex-shrink:0; align-items:center; gap:10rpx; }
.more-btn { width:68rpx; height:68rpx; border-radius:18rpx; background:#eff6ff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.warehouse-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.warehouse-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.warehouse-card { padding:22rpx; }
.warehouse-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.warehouse-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.select-dot { flex-shrink:0; width:42rpx; height:42rpx; min-height:0; margin-top:2rpx; border-radius:50%; background:#fff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-dot.active { background:#2563eb; border-color:#2563eb; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide { grid-column:1 / -1; }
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
.add-fab { position:fixed; right:28rpx; bottom:calc(38rpx + env(safe-area-inset-bottom)); z-index:20; height:78rpx; min-width:160rpx; padding:0 26rpx; border-radius:999rpx; background:#2563eb; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; box-shadow:0 12rpx 28rpx rgba(37,99,235,.3); font-size:25rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; align-items:center; gap:14rpx; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); box-sizing:border-box; }
.batch-bar text { flex:1; min-width:0; font-size:25rpx; font-weight:900; }
.batch-btn { width:140rpx; height:58rpx; border-radius:14rpx; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.danger { background:#ef4444; color:#fff; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel,.form-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll { max-height:68vh; }
.form-scroll { max-height:64vh; }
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
.action-card { min-height:86rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; gap:16rpx; padding:0 22rpx; color:#0f172a; font-size:26rpx; font-weight:900; text-align:left; }
.action-card.danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.confirm-dialog { width:620rpx; max-width:86vw; padding:28rpx; border-radius:22rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.confirm-desc { display:block; margin-top:14rpx; font-size:25rpx; line-height:1.55; color:#475569; }
.confirm-actions { gap:14rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.confirm-cancel-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.page-bottom-space { height:120rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.list-tools,.filter-actions,.form-actions,.card-actions,.overview-card,.batch-bar,.confirm-actions { gap:0; }
.query-toolbar > * + *,.list-tools > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.overview-card > * + *,.batch-bar > * + *,.confirm-actions > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
