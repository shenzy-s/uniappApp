<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="processRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多工艺了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">工艺管理</text>
              <text class="page-subtitle">同步电脑端设备管理工艺数据，查看工艺编号、名称、路线、版本、总工时、类型和时间</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索工艺编号/名称"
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

          <view class="quick-row">
            <button
              v-for="item in standardOptions"
              :key="item.value"
              :class="queryForm.isStandard === item.value ? 'quick-chip active' : 'quick-chip'"
              @click="selectStandard(item.value)"
            >
              {{ item.text }}
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">工艺列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button v-if="canAdd" class="add-btn" @click="openForm()">
              <uni-icons type="plusempty" size="17" color="#ffffff" />
              <text>新增</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="list" size="32" color="#94a3b8" />
        <text class="empty-title">暂无工艺</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else>
        <view class="process-table-wrap">
          <scroll-view scroll-x class="process-table-scroll" :show-scrollbar="true">
            <view class="process-table">
              <view class="process-table-row process-table-head">
                <text class="process-cell process-no">工艺编号</text>
                <text class="process-cell process-name">工艺名称</text>
                <text class="process-cell process-route">工艺路线</text>
                <text class="process-cell version">版本</text>
                <text class="process-cell hours">总工时(小时)</text>
                <text class="process-cell type">工艺类型</text>
                <text class="process-cell time">创建时间</text>
                <text class="process-cell time">更新时间</text>
                <text class="process-cell action">操作</text>
              </view>
              <view v-for="(item, index) in processRows" :key="`table-${rowKey(item, index)}`" class="process-table-row" @click="openDetail(item)">
                <text class="process-cell process-no">{{ displayText(item.processNo) }}</text>
                <text class="process-cell process-name">{{ displayText(item.processName) }}</text>
                <text class="process-cell process-route">{{ routeText(item.operations) || '-' }}</text>
                <text class="process-cell version">{{ displayText(item.version) }}</text>
                <text class="process-cell hours">{{ numberText(item.totalHours) }}</text>
                <view class="process-cell type"><view :class="item.isStandard === 1 ? 'mini-tag success' : 'mini-tag muted'"><text>{{ standardText(item.isStandard) }}</text></view></view>
                <text class="process-cell time">{{ dateText(item.createdAt) }}</text>
                <text class="process-cell time">{{ dateText(item.updatedAt) }}</text>
                <view class="process-cell action table-actions">
                  <text v-if="canEdit" @click.stop="openForm(item)">修改</text>
                  <text v-if="canRemove" class="danger-link" @click.stop="handleDelete(item)">删除</text>
                </view>
              </view>
            </view>
          </scroll-view>
        </view>

        <view class="process-list">
          <view v-for="(item, index) in processRows" :key="rowKey(item, index)" class="process-card" @click="openDetail(item)">
          <view class="process-head">
            <view :class="item.isStandard === 1 ? 'process-badge standard' : 'process-badge'">
              <text>{{ item.isStandard === 1 ? '标' : '工' }}</text>
            </view>
            <view class="process-main">
              <text class="process-title">{{ displayText(item.processName || item.processNo, '未命名工艺') }}</text>
              <text class="process-subtitle">{{ displayText(item.processNo) }} · 版本 {{ displayText(item.version) }}</text>
            </view>
            <view :class="item.isStandard === 1 ? 'tag-pill tag-success' : 'tag-pill tag-muted'">
              <text>{{ standardText(item.isStandard) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ hourText(item.totalHours) }}</text>
              <text class="metric-label">总工时</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ operationCountText(item.operations) }}</text>
              <text class="metric-label">工序数</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateText(item.updatedAt || item.createdAt) }}</text>
              <text class="metric-label">更新时间</text>
            </view>
          </view>

          <view class="route-box">
            <text>{{ routeText(item.operations) || displayText(item.description, '未维护工艺路线') }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.description, '未维护工艺说明') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove" class="danger-soft-btn mini-btn" @click.stop="handleDelete(item)">删除</button>
            </view>
          </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选工序</text>
            <text class="popup-subtitle">按工艺编号、名称和类型筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">工艺编号</text><uni-easyinput v-model="queryForm.processNo" placeholder="请输入工艺编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">工艺名称</text><uni-easyinput v-model="queryForm.processName" placeholder="请输入工艺名称" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block">
          <text class="label">工艺类型</text>
          <uni-data-checkbox v-model="queryForm.isStandard" mode="button" :localdata="standardOptions" selected-color="#2f7df6" />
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
          <view>
            <text class="popup-title">{{ displayText(detail.processName, '工艺详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.processNo) }} · {{ standardText(detail.isStandard) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>工艺编号</text><text>{{ displayText(detail.processNo) }}</text></view>
            <view class="detail-item"><text>工艺名称</text><text>{{ displayText(detail.processName) }}</text></view>
            <view class="detail-item"><text>版本</text><text>{{ displayText(detail.version) }}</text></view>
            <view class="detail-item"><text>总工时</text><text>{{ hourText(detail.totalHours) }}</text></view>
            <view class="detail-item"><text>工艺类型</text><text>{{ standardText(detail.isStandard) }}</text></view>
            <view class="detail-item"><text>创建时间</text><text>{{ dateText(detail.createdAt) }}</text></view>
            <view class="detail-item"><text>更新时间</text><text>{{ dateText(detail.updatedAt) }}</text></view>
            <view class="detail-item wide"><text>工艺路线</text><text>{{ routeText(detailOperations) || '-' }}</text></view>
            <view class="detail-item wide"><text>工艺说明</text><text>{{ displayText(detail.description) }}</text></view>
          </view>

          <view class="detail-section">
            <view class="detail-section-head">
              <text>工艺路线</text>
              <text>{{ detailOperations.length }} 道</text>
            </view>
            <view v-for="(item, index) in detailOperations" :key="operationRowKey(item, index)" class="route-line">
              <view class="route-index"><text>{{ index + 1 }}</text></view>
              <view class="route-main">
                <text class="route-title">{{ displayText(item.operationName || item.operationNo, '工序') }}</text>
                <text class="route-subtitle">{{ displayText(item.operationNo) }} · {{ item.isOutsourceable === 1 ? '可委外' : '自制' }}</text>
                <view class="route-metrics">
                  <text>工时 {{ hourText(item.hours) }}</text>
                  <text>预留 {{ hourText(item.reserveHours) }}</text>
                  <text>{{ faceModeText(item) }}</text>
                  <text>{{ item.isOutsourceable === 1 ? '可委外' : '自制' }}</text>
                </view>
                <view class="face-summary">
                  <text>面明细：{{ faceSummaryText(item) }}</text>
                </view>
                <view v-if="item.faces.length" class="face-list">
                  <view v-for="(face, faceIndex) in item.faces" :key="faceRowKey(face, faceIndex)" class="face-card">
                    <view class="face-card-head">
                      <text>{{ displayText(face.faceName || face.faceCode, `面${faceIndex + 1}`) }}</text>
                      <text>{{ programSheetText(face.requiresProgramSheet) }}</text>
                    </view>
                    <view class="face-card-grid">
                      <text>面别 {{ displayText(face.faceCode) }}</text>
                      <text>顺序 {{ displayText(face.sequence) }}</text>
                      <text>工时 {{ hourText(face.planHours) }}</text>
                      <text>预留 {{ hourText(face.reserveHours) }}</text>
                      <text>基础 {{ hourText(face.basePlanHours) }}</text>
                      <text>系数 {{ displayText(face.hourFactor) }}</text>
                      <text>程序 {{ displayText(face.programRequirementCode) }}</text>
                      <text>备注 {{ displayText(face.remark) }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑工艺' : '新增工艺' }}</text>
            <text class="popup-subtitle">基础信息保存后，可在电脑端维护复杂路线和面明细</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-grid">
            <view class="field-block"><text class="label required">工艺编号</text><uni-easyinput v-model="form.processNo" placeholder="请输入工艺编号" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label required">工艺名称</text><uni-easyinput v-model="form.processName" placeholder="请输入工艺名称" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-grid">
            <view class="field-block"><text class="label">版本</text><uni-easyinput v-model="form.version" placeholder="请输入版本" :input-border="false" :styles="inputStyles" /></view>
            <view class="field-block"><text class="label">总工时</text><uni-easyinput v-model="form.totalHours" type="digit" placeholder="请输入总工时" :input-border="false" :styles="inputStyles" /></view>
          </view>
          <view class="field-block">
            <text class="label">工艺类型</text>
            <uni-data-checkbox v-model="form.isStandard" mode="button" :localdata="standardFormOptions" selected-color="#2f7df6" />
          </view>
          <view class="field-block"><text class="label">工艺说明</text><uni-easyinput v-model="form.description" type="textarea" placeholder="请输入工艺说明" :input-border="false" :styles="inputStyles" /></view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="saving" @click="closeForm">取消</button>
          <button class="primary-btn action-btn" :disabled="saving" @click="submitForm">{{ saving ? '保存中...' : '保存' }}</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { processApi } from '../api/system/process'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const processRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const detail = ref({})
const detailOperations = ref([])
const queryForm = reactive({ processNo: '', processName: '', isStandard: '' })
const form = reactive(createForm())
const toast = useToast()
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const standardOptions = [{ text: '全部', value: '' }, { text: '标准工艺', value: 1 }, { text: '非标准', value: 0 }]
const standardFormOptions = [{ text: '非标准', value: 0 }, { text: '标准工艺', value: 1 }]
const canAdd = computed(() => hasAnyPermission(['system:process:add']))
const canEdit = computed(() => hasAnyPermission(['system:process:edit']))
const canRemove = computed(() => hasAnyPermission(['system:process:remove']))
const activeFilterCount = computed(() => (hasText(keyword.value) ? 1 : 0) + (hasText(queryForm.processNo) ? 1 : 0) + (hasText(queryForm.processName) ? 1 : 0) + (queryForm.isStandard !== '' ? 1 : 0))
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条工艺`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

function createForm() {
  return { id: '', processNo: '', processName: '', version: '', totalHours: '', isStandard: 0, description: '' }
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function toNumber(value, fallback = 0) {
  if (value === '' || value == null) return fallback
  const next = Number(value)
  return Number.isFinite(next) ? next : fallback
}
function dateText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function hourText(value) {
  const num = toNumber(value, 0)
  return Number.isInteger(num) ? `${num}h` : `${num.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}h`
}
function numberText(value) {
  if (value === '' || value == null) return '-'
  const num = Number(value)
  if (!Number.isFinite(num)) return displayText(value)
  return Number.isInteger(num) ? String(num) : num.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
}
function normalizeProcess(row = {}) {
  return {
    id: row.id,
    processNo: row.processNo ?? row.process_no ?? '',
    processName: row.processName ?? row.process_name ?? '',
    description: row.description || '',
    isStandard: toNumber(row.isStandard ?? row.is_standard, 0),
    version: row.version || '',
    totalHours: row.totalHours ?? row.total_hours ?? '',
    operations: normalizeList(row.operations || row.operationList || row.operation_list || row.processOperations || row.process_operations).map(normalizeOperation),
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  }
}
function normalizeList(value) {
  return Array.isArray(value) ? value : []
}
function normalizeFace(row = {}, index = 0) {
  const faceCode = trimText(row.faceCode ?? row.face_code).toUpperCase()
  return {
    id: row.id,
    processOperationId: row.processOperationId ?? row.process_operation_id,
    faceCode,
    faceName: row.faceName ?? row.face_name ?? (faceCode ? `${faceCode}面` : ''),
    sequence: toNumber(row.sequence, index + 1),
    planHours: row.planHours ?? row.plan_hours,
    basePlanHours: row.basePlanHours ?? row.base_plan_hours,
    hourFactor: row.hourFactor ?? row.hour_factor,
    reserveHours: row.reserveHours ?? row.reserve_hours,
    requiresProgramSheet: toNumber(row.requiresProgramSheet ?? row.requires_program_sheet, 0),
    programRequirementCode: row.programRequirementCode ?? row.program_requirement_code,
    remark: row.remark,
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
  }
}
function normalizeOperation(row = {}) {
  return {
    id: row.id,
    processId: row.processId ?? row.process_id,
    operationId: row.operationId ?? row.operation_id,
    operationNo: row.operationNo ?? row.operation_no ?? '',
    operationName: row.operationName ?? row.operation_name ?? '',
    sequence: toNumber(row.sequence, 0),
    hours: row.hours,
    reserveHours: row.reserveHours ?? row.reserve_hours,
    isOutsourceable: toNumber(row.isOutsourceable ?? row.is_outsourceable, 0),
    supportsFaceDetail: toNumber(row.supportsFaceDetail ?? row.supports_face_detail, 0),
    requiresFaceDetail: toNumber(row.requiresFaceDetail ?? row.requires_face_detail, 0),
    faces: normalizeList(row.faces || row.faceList || row.face_list).map(normalizeFace),
    matchedProgramNamesByFace: row.matchedProgramNamesByFace ?? row.matched_program_names_by_face ?? {},
    missingProgramNamesByFace: row.missingProgramNamesByFace ?? row.missing_program_names_by_face ?? {},
  }
}
function buildPayload() {
  return {
    id: form.id || undefined,
    processNo: trimText(form.processNo) || undefined,
    processName: trimText(form.processName) || undefined,
    version: trimText(form.version) || undefined,
    totalHours: hasText(form.totalHours) ? toNumber(form.totalHours, 0) : undefined,
    isStandard: toNumber(form.isStandard, 0),
    description: trimText(form.description) || undefined,
  }
}
function rowKey(item, index) { return item.id || item.processNo || String(index) }
function operationRowKey(item, index) { return item.id || item.operationId || item.operationNo || String(index) }
function faceRowKey(item, index) { return item.id || item.faceCode || String(index) }
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    query.processNo = text
    query.processName = text
  }
  if (hasText(queryForm.processNo)) query.processNo = queryForm.processNo
  if (hasText(queryForm.processName)) query.processName = queryForm.processName
  if (queryForm.isStandard !== '') query.isStandard = queryForm.isStandard
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await processApi.list(buildQuery(pageNo, pageSize))
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeProcess)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载工艺失败')
    toast.showErrorToast(error?.message || '加载工艺失败')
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
  processRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function selectStandard(value) { queryForm.isStandard = value; refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { processNo: '', processName: '', isStandard: '' })
  closeFilter()
  refreshList()
}
async function loadDetail(id) {
  const response = await processApi.get(id)
  return normalizeProcess(response.data || response || {})
}
async function loadOperations(id) {
  const response = await processApi.operations(id)
  const data = response.data ?? response.rows ?? response
  return Array.isArray(data) ? data.map(normalizeOperation).sort((a, b) => a.sequence - b.sequence) : []
}
async function openDetail(row) {
  try {
    detail.value = await loadDetail(row.id)
    detailOperations.value = await loadOperations(row.id)
    detailPopup.value?.open?.('bottom')
  } catch (error) {
    toast.showErrorToast(error?.message || '加载工艺详情失败')
  }
}
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) { detail.value = {}; detailOperations.value = [] } }
async function openForm(row) {
  Object.assign(form, createForm())
  if (row?.id) {
    try {
      Object.assign(form, await loadDetail(row.id))
    } catch (error) {
      Object.assign(form, normalizeProcess(row))
    }
  }
  formPopup.value?.open?.('bottom')
}
function closeForm() { if (!saving.value) formPopup.value?.close?.() }
function editFromDetail() {
  const current = detail.value
  closeDetail()
  openForm(current)
}
function validateForm() {
  if (!hasText(form.processNo)) { toast.showToast('请输入工艺编号'); return false }
  if (!hasText(form.processName)) { toast.showToast('请输入工艺名称'); return false }
  return true
}
async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    const payload = buildPayload()
    if (payload.id) await processApi.update(payload)
    else await processApi.create(payload)
    toast.showSuccessToast(payload.id ? '工艺修改成功' : '工艺新增成功')
    formPopup.value?.close?.()
    refreshList()
  } catch (error) {
    toast.showErrorToast(error?.message || '保存失败')
  } finally {
    saving.value = false
  }
}
function handleDelete(item) {
  uni.showModal({
    title: '删除工艺',
    content: `确认删除 ${displayText(item.processName || item.processNo, '该工艺')}？`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await processApi.delete(item.id)
        toast.showSuccessToast('删除成功')
        refreshList()
      } catch (error) {
        toast.showErrorToast(error?.message || '删除失败')
      }
    },
  })
}
function standardText(value) { return toNumber(value, 0) === 1 ? '标准工艺' : '非标准工艺' }
function operationCountText(operations) { return Array.isArray(operations) ? `${operations.length}道` : '0道' }
function routeText(operations = []) {
  return Array.isArray(operations) && operations.length ? operations.map((op) => `${op.operationName || op.operationNo || '-'}${op.isOutsourceable === 1 ? '(委)' : ''}`).join(' -> ') : ''
}
function faceSummaryText(item = {}) {
  const faces = normalizeList(item.faces)
  if (faces.length) return faces.map((face) => face.faceName || face.faceCode || '-').join(' / ')
  if (toNumber(item.requiresFaceDetail, 0) === 1) return '待配置'
  if (toNumber(item.supportsFaceDetail, 0) === 1) return '可拆面'
  return '不拆面'
}
function programSheetText(value) {
  return toNumber(value, 0) === 1 ? '需要程序单' : '无需程序单'
}
function faceModeText(item = {}) {
  if (toNumber(item.requiresFaceDetail, 0) === 1) return '必须按面'
  if (toNumber(item.supportsFaceDetail, 0) === 1) return '支持按面'
  return '不拆面'
}

onLoad(async () => {
  initialized.value = await authGuard(['system:process:list'])
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.process-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.process-main,.route-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#f5f0ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#7c3aed; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.quick-row,.list-head,.process-head,.metric-grid,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head,.route-line,.route-metrics { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.quick-chip,.add-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.quick-row { gap:12rpx; margin-top:18rpx; overflow-x:auto; white-space:nowrap; }
.quick-chip { flex-shrink:0; height:58rpx; padding:0 22rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#475569; font-size:23rpx; font-weight:900; }
.quick-chip.active { background:#f5f0ff; border-color:#c4b5fd; color:#7c3aed; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.add-btn { width:128rpx; height:64rpx; border-radius:16rpx; background:#7c3aed; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#fff; font-size:24rpx; font-weight:900; }
.process-table-wrap { padding:0 24rpx 16rpx; }
.process-table-scroll { width:100%; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.process-table { min-width:1840rpx; background:#fff; }
.process-table-row { min-height:72rpx; display:flex; align-items:center; border-bottom:2rpx solid #e8edf5; box-sizing:border-box; }
.process-table-row:last-child { border-bottom:0; }
.process-table-head { min-height:74rpx; background:#f8fafc; }
.process-cell { flex-shrink:0; padding:0 14rpx; color:#334155; font-size:23rpx; line-height:1.35; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.process-table-head .process-cell { color:#0f172a; font-weight:900; }
.process-cell.process-no { width:230rpx; }
.process-cell.process-name { width:300rpx; }
.process-cell.process-route { width:460rpx; }
.process-cell.version { width:100rpx; text-align:center; }
.process-cell.hours { width:150rpx; text-align:right; }
.process-cell.type { width:170rpx; display:flex; align-items:center; justify-content:center; }
.process-cell.time { width:180rpx; text-align:center; }
.process-cell.action { width:170rpx; }
.table-actions { display:flex; align-items:center; justify-content:center; gap:18rpx; }
.table-actions text { color:#2563eb; font-size:23rpx; font-weight:900; }
.table-actions .danger-link { color:#ef4444; }
.mini-tag { max-width:146rpx; height:44rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.mini-tag text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mini-tag.success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.mini-tag.muted { background:#f8fafc; border-color:#e2e8f0; color:#64748b; }
.process-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.process-card { padding:22rpx; }
.process-head { align-items:center; gap:12rpx; }
.process-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; background:#f8fafc; color:#64748b; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.process-badge.standard { background:#f5f0ff; color:#7c3aed; }
.process-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.process-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tag-pill { flex-shrink:0; max-width:150rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.tag-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tag-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.tag-muted { background:#f8fafc; border-color:#e2e8f0; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#f5f0ff; border-color:#ddd6fe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#7c3aed; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.route-box { margin-top:18rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; color:#475569; font-size:23rpx; line-height:1.45; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.danger-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#7c3aed; color:#fff; }
.primary-soft-btn { background:#f5f0ff; color:#7c3aed; border:2rpx solid #ddd6fe; }
.danger-soft-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#dc2626; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel,.form-panel { min-height:72vh; }
.detail-scroll,.form-scroll { max-height:60vh; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item.wide { grid-column:1 / -1; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.detail-section { margin-top:20rpx; }
.detail-section-head { display:flex; justify-content:space-between; color:#334155; font-size:24rpx; font-weight:900; }
.route-line { gap:14rpx; margin-top:12rpx; padding:16rpx; border-radius:16rpx; background:#fff; border:2rpx solid #e2e8f0; }
.route-index { width:42rpx; height:42rpx; border-radius:999rpx; background:#f5f0ff; color:#7c3aed; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; flex-shrink:0; }
.route-title { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.route-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.route-metrics { gap:10rpx; flex-wrap:wrap; margin-top:10rpx; color:#475569; font-size:21rpx; }
.face-summary { margin-top:10rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.face-list { margin-top:10rpx; display:flex; flex-direction:column; gap:10rpx; }
.face-card { padding:12rpx; border-radius:12rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.face-card-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.face-card-head text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.face-card-head text:last-child { color:#2563eb; font-size:20rpx; font-weight:900; }
.face-card-grid { margin-top:8rpx; display:grid; grid-template-columns:1fr 1fr; gap:8rpx 12rpx; }
.face-card-grid text { min-width:0; color:#475569; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
