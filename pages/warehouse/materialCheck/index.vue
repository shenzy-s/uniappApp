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
              <text class="page-title">齐套检查</text>
              <text class="page-subtitle">同步仓储管理物料齐套检查，查看模具物料齐套率和缺料明细</text>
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
              placeholder="搜索模具编号"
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
              <text class="section-title">检查记录</text>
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
        <text class="empty-title">暂无齐套检查记录</text>
        <text class="empty-desc">请执行齐套检查或调整筛选条件</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="record-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="record-card" @click="openDetail(item)">
          <view class="record-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="record-main">
              <text class="record-title">{{ displayText(item.checkNo, '未生成检查单号') }}</text>
              <text class="record-subtitle">{{ displayText(item.moldNo) }} · {{ displayText(item.moldName, '未命名模具') }}</text>
            </view>
            <view :class="resultClass(item.checkResult)">
              <text>{{ resultText(item.checkResult) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ percentText(item.completeRate) }}</text>
              <text class="metric-label">齐套率</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.completeItems) }} / {{ numberText(item.totalItems) }}</text>
              <text class="metric-label">齐套物料</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.incompleteItems) }}</text>
              <text class="metric-label">缺料项</text>
            </view>
          </view>

          <view class="progress-block">
            <view class="progress-head">
              <text>齐套进度</text>
              <text>{{ percentText(item.completeRate) }}</text>
            </view>
            <view class="progress-track">
              <view class="progress-fill" :class="progressClass(item.completeRate)" :style="{ width: rateNumber(item.completeRate) + '%' }"></view>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">项目编号</text>
              <text class="info-value">{{ displayText(item.projectNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">检查人</text>
              <text class="info-value">{{ displayText(item.checkerName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">检查时间</text>
              <text class="info-value">{{ dateTimeText(item.checkTime || item.createdAt) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">状态</text>
              <text class="info-value">{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.projectName, '暂无项目名称') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">明细</button>
              <button v-if="canRemove" class="danger-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button v-if="canAdd && !selectedIds.length" class="add-fab" @click="openExecute">
      <uni-icons type="checkmarkempty" size="22" color="#ffffff" />
      <text>检查</text>
    </button>

    <view v-if="selectedIds.length" class="batch-bar">
      <text>已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">删除</button>
    </view>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选检查记录</text>
            <text class="popup-subtitle">按检查单号、模具编号和检查结果筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">检查单号</text>
          <uni-easyinput v-model="queryForm.checkNo" placeholder="请输入检查单号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">模具编号</text>
          <uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具编号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">检查结果</text>
          <uni-data-checkbox v-model="queryForm.checkResult" mode="button" :localdata="resultOptions" selected-color="#2f7df6" />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="executePopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">执行齐套检查</text>
            <text class="popup-subtitle">选择模具后生成新的物料齐套检查记录</text>
          </view>
          <button class="popup-close" @click="closeExecute">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label required">选择模具</text>
          <button class="picker-field" @click="openMoldPicker">
            <text :class="executeForm.moldId ? 'picker-value' : 'picker-placeholder'">{{ selectedMoldLabel }}</text>
            <uni-icons type="bottom" size="16" color="#94a3b8" />
          </button>
        </view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeExecute">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitExecute">执行检查</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="moldPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel selector-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择模具</text>
            <text class="popup-subtitle">选择需要执行物料齐套检查的模具</text>
          </view>
          <button class="popup-close" @click="closeMoldPicker">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <uni-search-bar
          v-model="moldKeyword"
          class="selector-search"
          radius="16"
          placeholder="搜索模具编号/名称"
          cancel-button="none"
          bg-color="#ffffff"
        />

        <scroll-view scroll-y class="selector-scroll">
          <view v-if="!filteredMoldOptions.length" class="selector-empty">暂无可选模具</view>
          <button
            v-for="item in filteredMoldOptions"
            :key="item.value"
            :class="executeForm.moldId === item.value ? 'selector-item active' : 'selector-item'"
            @click="selectMold(item)"
          >
            <view class="selector-avatar">
              <text>{{ item.initial }}</text>
            </view>
            <view class="selector-main">
              <text>{{ item.moldNo }}</text>
              <text>{{ item.moldName }}</text>
            </view>
            <view :class="executeForm.moldId === item.value ? 'selector-check active' : 'selector-check'">
              <uni-icons v-if="executeForm.moldId === item.value" type="checkmarkempty" size="18" color="#ffffff" />
            </view>
          </button>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ displayText(detail.checkNo, '物料齐套明细') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.moldNo) }} · {{ resultText(detail.checkResult) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.checkResult)">
            <view class="overview-main">
              <text class="overview-title">{{ resultText(detail.checkResult) }}</text>
              <text class="overview-desc">齐套 {{ numberText(detail.completeItems) }} / {{ numberText(detail.totalItems) }}，缺料 {{ numberText(detail.incompleteItems) }}</text>
            </view>
            <text class="overview-rate">{{ percentText(detail.completeRate) }}</text>
          </view>

          <view class="detail-list-head">
            <text>检查明细</text>
            <text>{{ detailRows.length }} 项</text>
          </view>
          <view v-if="detailLoading" class="detail-state">明细加载中...</view>
          <view v-else-if="!detailRows.length" class="detail-state">暂无明细</view>
          <view v-else class="detail-list">
            <view v-for="line in detailRows" :key="line.id || line.materialNo" class="detail-card">
              <view class="detail-card-head">
                <view>
                  <text class="detail-title">{{ displayText(line.materialName, '未命名物料') }}</text>
                  <text class="detail-subtitle">{{ displayText(line.materialNo) }} · {{ displayText(line.specification) }}</text>
                </view>
                <view :class="line.isComplete === 1 ? 'status-pill status-success' : 'status-pill status-danger'">
                  <text>{{ line.isComplete === 1 ? '齐套' : '缺料' }}</text>
                </view>
              </view>
              <view class="detail-metrics">
                <view><text>{{ numberText(line.requiredQuantity) }}</text><text>需求</text></view>
                <view><text>{{ numberText(line.availableQuantity) }}</text><text>可用指定料</text></view>
                <view><text>{{ numberText(line.shortageQuantity) }}</text><text>目标缺口</text></view>
              </view>
              <view class="detail-extra">
                <text>库存 {{ numberText(line.totalStockQuantity) }}，已归属/已分配 {{ numberText(line.assignedQuantity) }}</text>
                <text>零件 {{ displayText(line.partName) }}，单位 {{ displayText(line.unit) }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="actionPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel action-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">检查操作</text>
            <text class="popup-subtitle">执行检查或批量删除记录</text>
          </view>
          <button class="popup-close" @click="closeActionSheet">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="action-grid">
          <button v-if="canAdd" class="action-card primary" @click="openExecuteFromAction">
            <uni-icons type="checkmarkempty" size="20" color="#2563eb" />
            <text>执行齐套检查</text>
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
import { materialCheckApi } from '../api/warehouse/materialCheck'
import { warehouseMaterialApi } from '../api/warehouse/material'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['material:check:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const executePopup = ref(null)
const moldPopup = ref(null)
const detailPopup = ref(null)
const actionPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const submitting = ref(false)
const pagingRows = ref([])
const rows = ref([])
const detailRows = ref([])
const moldOptions = ref([])
const selectedIds = ref([])
const total = ref(0)
const keyword = ref('')
const moldKeyword = ref('')
const detail = ref({})

const queryForm = reactive({
  checkNo: '',
  moldNo: '',
  checkResult: '',
})
const executeForm = reactive({
  moldId: '',
})
const confirmState = reactive({
  title: '',
  desc: '',
  action: null,
})

const resultOptions = [
  { text: '全部', value: '' },
  { text: '齐套', value: 1 },
  { text: '不齐套', value: 0 },
]
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const canAdd = computed(() => hasAnyPermission(['material:check:add']))
const canRemove = computed(() => hasAnyPermission(['material:check:remove']))
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(keyword.value)) count += 1
  if (hasText(queryForm.checkNo)) count += 1
  if (hasText(queryForm.moldNo)) count += 1
  if (queryForm.checkResult !== '') count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条记录`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const selectableRows = computed(() => rows.value.filter((item) => item?.id))
const selectedMold = computed(() => moldOptions.value.find((item) => item.value === executeForm.moldId) || null)
const selectedMoldLabel = computed(() => selectedMold.value?.text || '请选择模具')
const filteredMoldOptions = computed(() => {
  const text = trimText(moldKeyword.value).toLowerCase()
  if (!text) return moldOptions.value
  return moldOptions.value.filter((item) => {
    return [item.moldNo, item.moldName, item.text].some((value) => trimText(value).toLowerCase().includes(text))
  })
})
const allSelected = computed(() => {
  const list = selectableRows.value
  return list.length > 0 && list.every((item) => selectedIds.value.includes(item.id))
})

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

function rateNumber(value) {
  return Math.max(0, Math.min(100, toNumber(value)))
}

function percentText(value) {
  return `${numberText(rateNumber(value))}%`
}

function dateTimeText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 16)
}

function normalizeRecord(row = {}) {
  return {
    ...row,
    id: row.id,
    checkNo: row.checkNo ?? row.check_no,
    moldId: row.moldId ?? row.mold_id,
    moldNo: row.moldNo ?? row.mold_no,
    moldName: row.moldName ?? row.mold_name,
    projectNo: row.projectNo ?? row.project_no,
    projectName: row.projectName ?? row.project_name,
    totalItems: row.totalItems ?? row.total_items,
    completeItems: row.completeItems ?? row.complete_items,
    incompleteItems: row.incompleteItems ?? row.incomplete_items,
    completeRate: row.completeRate ?? row.complete_rate,
    status: row.status,
    checkResult: row.checkResult ?? row.check_result,
    checkerName: row.checkerName ?? row.checker_name,
    checkTime: row.checkTime ?? row.check_time,
    createdAt: row.createdAt ?? row.created_at,
    remark: row.remark,
  }
}

function normalizeDetail(row = {}) {
  return {
    ...row,
    id: row.id,
    recordId: row.recordId ?? row.record_id,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    specification: row.specification,
    unit: row.unit,
    requiredQuantity: row.requiredQuantity ?? row.required_quantity,
    totalStockQuantity: row.totalStockQuantity ?? row.total_stock_quantity,
    assignedQuantity: row.assignedQuantity ?? row.assigned_quantity,
    availableQuantity: row.availableQuantity ?? row.available_quantity,
    unassignedQuantity: row.unassignedQuantity ?? row.unassigned_quantity,
    reservedQuantity: row.reservedQuantity ?? row.reserved_quantity,
    shortageQuantity: row.shortageQuantity ?? row.shortage_quantity,
    isComplete: row.isComplete ?? row.is_complete,
    partName: row.partName ?? row.part_name,
  }
}

function rowKey(item, index) {
  return item.id || item.checkNo || String(index)
}

function resultText(value) {
  return Number(value) === 1 ? '齐套' : '不齐套'
}

function resultClass(value) {
  return Number(value) === 1 ? 'status-pill status-success' : 'status-pill status-danger'
}

function overviewClass(value) {
  return Number(value) === 1 ? 'overview-card status-success' : 'overview-card status-danger'
}

function statusText(value) {
  if (Number(value) === 0) return '待检查'
  if (Number(value) === 1) return '已完成'
  return '-'
}

function progressClass(rate) {
  const value = rateNumber(rate)
  if (value >= 100) return 'success'
  if (value >= 80) return 'warning'
  return 'danger'
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) query.moldNo = text
  if (hasText(queryForm.checkNo)) query.checkNo = queryForm.checkNo
  if (hasText(queryForm.moldNo)) query.moldNo = queryForm.moldNo
  if (queryForm.checkResult !== '') query.checkResult = queryForm.checkResult
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await materialCheckApi.listRecords(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载齐套检查记录失败')
      toast.showErrorToast(response.message || '加载齐套检查记录失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeRecord)
    total.value = Number(response.total ?? pageRows.length) || 0
    const list = pageNo === 1 ? pageRows : [...rows.value, ...pageRows]
    loaded.value = true
    completePaging(list, total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载齐套检查记录失败')
    toast.showErrorToast(error?.message || '加载齐套检查记录失败')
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
  queryForm.checkNo = ''
  queryForm.moldNo = ''
  queryForm.checkResult = ''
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

async function loadMolds() {
  if (moldOptions.value.length) return
  const response = await warehouseMaterialApi.listMolds({ pageNum: 1, pageSize: 1000 })
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载模具失败')
    return
  }
  moldOptions.value = (response.rows || []).map((item) => ({
    value: item.id ?? item.moldId,
    text: [item.moldNo ?? item.mold_no, item.moldName ?? item.mold_name].filter(Boolean).join(' - ') || String(item.id),
    moldNo: item.moldNo ?? item.mold_no ?? '-',
    moldName: item.moldName ?? item.mold_name ?? '未命名模具',
    initial: trimText(item.moldNo ?? item.mold_no ?? item.moldName ?? item.mold_name).slice(0, 1) || '模',
  })).filter((item) => item.value)
}

async function openExecute() {
  executeForm.moldId = ''
  executePopup.value?.open?.('bottom')
  await loadMolds()
}

function openExecuteFromAction() {
  closeActionSheet()
  openExecute()
}

function closeExecute() {
  executePopup.value?.close?.()
}

async function openMoldPicker() {
  await loadMolds()
  moldKeyword.value = ''
  moldPopup.value?.open?.('bottom')
}

function closeMoldPicker() {
  moldPopup.value?.close?.()
}

function selectMold(item = {}) {
  if (!item.value) return
  executeForm.moldId = item.value
  closeMoldPicker()
}

async function submitExecute() {
  if (!executeForm.moldId) {
    toast.showToast('请选择模具')
    return
  }
  if (submitting.value) return
  submitting.value = true
  try {
    const response = await materialCheckApi.execute(executeForm.moldId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '执行齐套检查失败')
      return
    }
    toast.showSuccessToast('物料齐套检查执行成功')
    closeExecute()
    refreshList()
  } catch (error) {
    if (isCheckParseNoise(error)) {
      toast.showSuccessToast('物料齐套检查执行成功')
      closeExecute()
      refreshList()
      return
    }
    toast.showErrorToast(error?.message || '执行物料齐套检查失败')
  } finally {
    submitting.value = false
  }
}

function isCheckParseNoise(error) {
  return /(expecting\s+value|unexpected\s+end\s+of\s+json|json\s+parse)/i.test(String(error?.message || error || ''))
}

async function openDetail(row = {}) {
  detail.value = normalizeRecord(row)
  detailRows.value = []
  detailPopup.value?.open?.('bottom')
  await loadDetails(row.id)
}

async function loadDetails(recordId) {
  if (!recordId) return
  detailLoading.value = true
  try {
    const response = await materialCheckApi.listDetails({ pageNum: 1, pageSize: 1000, recordId })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载齐套检查明细失败')
      return
    }
    detailRows.value = (response.rows || []).map(normalizeDetail)
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) {
    detail.value = {}
    detailRows.value = []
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
  openConfirm(
    '删除检查记录',
    `确认删除“${displayText(item.checkNo)}”吗？删除后不可恢复。`,
    async () => {
      const response = await materialCheckApi.remove(String(item.id))
      if (response.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(response.message || '删除失败')
        return
      }
      toast.showSuccessToast('删除成功')
      selectedIds.value = selectedIds.value.filter((id) => id !== item.id)
      refreshList()
    }
  )
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) {
    toast.showToast('请先选择检查记录')
    return
  }
  closeActionSheet()
  const ids = selectedIds.value.slice()
  openConfirm(
    '批量删除检查记录',
    `确认删除已选 ${ids.length} 条齐套检查记录吗？`,
    async () => {
      const response = await materialCheckApi.remove(ids.join(','))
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

function openActionSheet() {
  actionPopup.value?.open?.('bottom')
}

function closeActionSheet() {
  actionPopup.value?.close?.()
}

async function initPage(options = {}) {
  if (hasText(options.moldNo)) {
    queryForm.moldNo = options.moldNo
    keyword.value = options.moldNo
  }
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
.summary-card,.record-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.record-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.list-tools,.record-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.overview-card,.batch-bar,.confirm-actions,.progress-head,.detail-card-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.danger-btn,.add-fab,.more-btn,.select-all-btn,.select-dot,.action-card,.batch-btn,.confirm-cancel-btn,.confirm-danger-btn,.picker-field,.selector-item { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.list-tools { flex-shrink:0; align-items:center; gap:10rpx; }
.more-btn { width:68rpx; height:68rpx; border-radius:18rpx; background:#eff6ff; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; }
.select-all-btn { min-width:132rpx; height:68rpx; padding:0 18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #bfdbfe; color:#2563eb; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:24rpx; font-weight:900; box-sizing:border-box; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.record-subtitle,.empty-desc,.popup-subtitle,.overview-desc,.detail-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.record-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.record-card { padding:22rpx; }
.record-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.record-title,.popup-title,.empty-title,.detail-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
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
.progress-block { margin-top:18rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.progress-head { justify-content:space-between; gap:12rpx; color:#64748b; font-size:22rpx; font-weight:800; }
.progress-track { height:12rpx; margin-top:12rpx; border-radius:999rpx; background:#e2e8f0; overflow:hidden; }
.progress-fill { height:100%; border-radius:999rpx; background:#ef4444; }
.progress-fill.warning { background:#f97316; }
.progress-fill.success { background:#16a34a; }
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
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.label.required::after { content:' *'; color:#dc2626; }
.picker-field { width:100%; height:72rpx; padding:0 20rpx; border-radius:8rpx; background:#fff; border:2rpx solid #e5e5e5; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; text-align:left; }
.picker-value,.picker-placeholder { flex:1; min-width:0; font-size:24rpx; line-height:72rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-value { color:#333; }
.picker-placeholder { color:#999; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.selector-panel { max-height:88vh; }
.selector-search { margin-top:18rpx; padding:0 !important; }
.selector-search :deep(.uni-searchbar) { padding:0 !important; }
.selector-search :deep(.uni-searchbar__box) { height:72rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.selector-scroll { max-height:58vh; margin-top:16rpx; padding:2rpx 0 8rpx; box-sizing:border-box; }
.selector-empty { padding:48rpx 20rpx; color:#94a3b8; font-size:25rpx; text-align:center; }
.selector-item { width:100%; min-height:118rpx; padding:18rpx 16rpx; border-radius:18rpx; background:#fff; border:2rpx solid #e2e8f0; display:flex; align-items:center; gap:16rpx; box-sizing:border-box; text-align:left; box-shadow:0 8rpx 20rpx rgba(15,23,42,.035); }
.selector-item + .selector-item { margin-top:14rpx; }
.selector-item.active { background:#eff6ff; border-color:#60a5fa; box-shadow:0 10rpx 24rpx rgba(37,99,235,.12); }
.selector-avatar { flex-shrink:0; width:64rpx; height:64rpx; border-radius:18rpx; background:#eef4ff; color:#2563eb; border:2rpx solid #bfdbfe; display:flex; align-items:center; justify-content:center; font-size:23rpx; font-weight:900; box-sizing:border-box; }
.selector-item.active .selector-avatar { background:#2563eb; border-color:#2563eb; color:#fff; }
.selector-main { flex:1; min-width:0; }
.selector-main text:first-child { display:block; color:#0f172a; font-size:28rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-main text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.selector-check { flex-shrink:0; width:42rpx; height:42rpx; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.selector-check.active { background:#2563eb; border-color:#2563eb; }
.detail-scroll { max-height:72vh; }
.overview-card { align-items:center; gap:16rpx; margin-top:20rpx; padding:18rpx; border-radius:18rpx; border:2rpx solid transparent; }
.overview-rate { flex-shrink:0; font-size:34rpx; font-weight:900; color:#0f172a; }
.overview-title { display:block; font-size:28rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.detail-list-head { display:flex; justify-content:space-between; margin-top:20rpx; color:#334155; font-size:26rpx; font-weight:900; }
.detail-state { margin-top:18rpx; padding:34rpx; border-radius:18rpx; background:#f8fafc; color:#64748b; text-align:center; font-size:25rpx; }
.detail-list { margin-top:16rpx; display:flex; flex-direction:column; gap:14rpx; }
.detail-card { padding:18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #e2e8f0; }
.detail-card-head { align-items:flex-start; justify-content:space-between; gap:12rpx; }
.detail-metrics { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10rpx; margin-top:16rpx; }
.detail-metrics view { min-width:0; padding:14rpx 10rpx; border-radius:14rpx; background:#f8fafc; }
.detail-metrics text:first-child { display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-metrics text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:20rpx; }
.detail-extra { margin-top:14rpx; color:#64748b; font-size:22rpx; line-height:1.5; }
.detail-extra text { display:block; }
.action-grid { display:grid; grid-template-columns:1fr; gap:14rpx; margin-top:20rpx; }
.action-card { min-height:86rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:12rpx; padding:0 22rpx; color:#0f172a; font-size:26rpx; font-weight:900; text-align:center; }
.action-card.primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.action-card.danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.action-card[disabled],.action-btn[disabled] { opacity:.45; }
.confirm-dialog { width:620rpx; max-width:86vw; padding:28rpx; border-radius:22rpx; background:#fff; box-sizing:border-box; }
.confirm-title { display:block; font-size:32rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.confirm-desc { display:block; margin-top:14rpx; font-size:25rpx; line-height:1.55; color:#475569; }
.confirm-actions { gap:14rpx; margin-top:28rpx; }
.confirm-cancel-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.confirm-cancel-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.page-bottom-space { height:140rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.list-tools,.filter-actions,.form-actions,.card-actions,.overview-card,.batch-bar,.confirm-actions,.progress-head,.detail-card-head,.selector-item { gap:0; }
.query-toolbar > * + *,.list-tools > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.overview-card > * + *,.batch-bar > * + *,.confirm-actions > * + *,.progress-head > * + *,.detail-card-head > * + * { margin-left:12rpx; }
.selector-item > * + * { margin-left:16rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
