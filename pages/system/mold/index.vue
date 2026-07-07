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
      loading-more-no-more-text="没有更多模具"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">模具管理</text>
              <text class="page-subtitle">同步电脑端数据管理模具档案，维护项目、模具编号、类型、材质、数量和加工状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>套</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索项目/模具编号/名称" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view v-for="item in quickStatusOptions" :key="item.value" :class="queryForm.status === item.value ? 'status-tab active' : 'status-tab'" @click="selectStatus(item.value)">
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">模具列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <view class="head-actions">
              <button v-if="canImport" class="head-btn" @click="openImportPopup">ZIP导入</button>
              <button v-if="canRemove && selectableRows.length" class="head-btn" @click="toggleSelectAll">{{ allSelected ? '取消' : '全选' }}</button>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无模具</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="mold-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="mold-card" @click="openDetail(item)">
          <view class="mold-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="mold-icon"><text>模</text></view>
            <view class="mold-main">
              <text class="mold-title">{{ displayText(item.moldNo, '未维护编号') }}</text>
              <text class="mold-subtitle">{{ displayText(item.moldName, '未命名模具') }}</text>
            </view>
            <view :class="statusClass(item.status, item.importStatus)"><text>{{ displayStatusText(item) }}</text></view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ moldTypeText(item.moldType) }}</text>
              <text class="metric-label">模具类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.cavityNum) }}</text>
              <text class="metric-label">穴数</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.quantity) }}</text>
              <text class="metric-label">数量</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">项目编号</text>
              <text class="info-value">{{ displayText(item.projectNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">材质</text>
              <text class="info-value">{{ displayText(item.material) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">计划完成</text>
              <text class="info-value">{{ dateText(item.plannedEndTime) || '-' }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.dimension || item.description, '点击查看模具详情') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canEdit" class="primary-soft-btn mini-btn" @click.stop="openForm(item)">编辑</button>
              <button v-if="canRemove" class="danger-soft-btn mini-btn" @click.stop="confirmDelete(item)">删除</button>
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
      <text class="batch-text">已选 {{ selectedIds.length }} 项</text>
      <button class="batch-btn ghost" @click="clearSelection">取消</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="importPopup" type="bottom" background-color="#ffffff" :is-mask-click="!importing">
      <view class="popup-panel import-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">模具ZIP导入</text>
            <text class="popup-subtitle">同步电脑端模具ZIP批次导入，可选择关联项目</text>
          </view>
          <button class="popup-close" :disabled="importing" @click="closeImportPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">关联项目</text>
          <uni-data-select v-model="importProjectId" :localdata="projectOptions" placeholder="请选择项目" />
        </view>
        <view class="import-grid">
          <button v-if="canImport" class="import-card" :disabled="importing" @click="chooseZipImport">
            <view class="import-icon orange"><uni-icons type="upload" size="22" color="#ea580c" /></view>
            <text class="import-title">选择ZIP文件</text>
            <text class="import-desc">上传模具ZIP并提交导入任务</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选模具</text>
            <text class="popup-subtitle">按项目编号、模具编号、模具名称和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block"><text class="label">项目编号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">模具编号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">模具名称</text><uni-easyinput v-model="queryForm.moldName" placeholder="请输入模具名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" /></view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.moldNo, '模具详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.moldName) }} · {{ displayStatusText(detail) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>项目编号</text><text>{{ displayText(detail.projectNo) }}</text></view>
            <view class="detail-item"><text>模具编号</text><text>{{ displayText(detail.moldNo) }}</text></view>
            <view class="detail-item"><text>模具名称</text><text>{{ displayText(detail.moldName) }}</text></view>
            <view class="detail-item"><text>模具类型</text><text>{{ moldTypeText(detail.moldType) }}</text></view>
            <view class="detail-item"><text>穴数</text><text>{{ displayText(detail.cavityNum) }}</text></view>
            <view class="detail-item"><text>材质</text><text>{{ displayText(detail.material) }}</text></view>
            <view class="detail-item"><text>重量</text><text>{{ displayText(detail.weight) }}</text></view>
            <view class="detail-item"><text>数量</text><text>{{ displayText(detail.quantity) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ displayStatusText(detail) }}</text></view>
            <view class="detail-item"><text>优先级</text><text>{{ displayText(detail.priority) }}</text></view>
            <view class="detail-item"><text>计划开始</text><text>{{ dateText(detail.plannedStartTime) || '-' }}</text></view>
            <view class="detail-item"><text>计划完成</text><text>{{ dateText(detail.plannedEndTime) || '-' }}</text></view>
            <view class="detail-item"><text>实际开始</text><text>{{ dateText(detail.actualStartTime) || '-' }}</text></view>
            <view class="detail-item"><text>实际完成</text><text>{{ dateText(detail.actualEndTime) || '-' }}</text></view>
            <view class="detail-item wide"><text>外形尺寸</text><text>{{ displayText(detail.dimension) }}</text></view>
            <view class="detail-item wide"><text>描述</text><text>{{ displayText(detail.description, '暂无描述') }}</text></view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑模具' : '新增模具' }}</text>
            <text class="popup-subtitle">维护模具基础信息、项目归属和计划日期</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label required">关联项目</text><uni-data-select v-model="form.projectId" :localdata="projectOptions" placeholder="请选择项目" @change="handleProjectChange" /></view>
          <view class="field-block"><text class="label required">模具编号</text><uni-easyinput v-model="form.moldNo" placeholder="请输入模具编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">模具名称</text><uni-easyinput v-model="form.moldName" placeholder="请输入模具名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">模具类型</text><uni-data-checkbox v-model="form.moldType" mode="button" :localdata="moldTypeOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">穴数</text><uni-easyinput v-model="form.cavityNum" type="number" placeholder="请输入穴数" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">材质</text><uni-easyinput v-model="form.material" placeholder="请输入材质" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">重量(KG)</text><uni-easyinput v-model="form.weight" type="digit" placeholder="请输入重量" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">外形尺寸</text><uni-easyinput v-model="form.dimension" placeholder="例如 500x400x300" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">数量</text><uni-easyinput v-model="form.quantity" type="number" placeholder="请输入数量" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">状态</text><uni-data-checkbox v-model="form.status" mode="button" :localdata="moldStatusOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">优先级</text><uni-easyinput v-model="form.priority" type="number" placeholder="请输入优先级" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">是否外协</text><uni-data-checkbox v-model="form.isOutsourced" mode="button" :localdata="yesNoOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">计划开始</text><uni-datetime-picker v-model="form.plannedStartTime" type="date" /></view>
          <view class="field-block"><text class="label">计划完成</text><uni-datetime-picker v-model="form.plannedEndTime" type="date" /></view>
          <view class="field-block"><text class="label">实际开始</text><uni-datetime-picker v-model="form.actualStartTime" type="date" /></view>
          <view class="field-block"><text class="label">实际完成</text><uni-datetime-picker v-model="form.actualEndTime" type="date" /></view>
          <view class="field-block"><text class="label">描述</text><uni-easyinput v-model="form.description" type="textarea" placeholder="请输入描述" :input-border="false" :styles="inputStyles" /></view>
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
import { moldApi } from '../../../api/system/mold'
import { projectApi } from '../../../api/system/project'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const ACCESS_PERMISSIONS = ['system:mold:list', 'system:mold:query']
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const importPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const projectRows = ref([])
const selectedIds = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const importing = ref(false)
const detail = ref({})
const importProjectId = ref('')
const queryForm = reactive({ projectNo: '', moldNo: '', moldName: '', status: '' })
const form = reactive(createForm())
const toast = useToast()

const canAdd = computed(() => hasAnyPermission(['system:mold:add']))
const canEdit = computed(() => hasAnyPermission(['system:mold:edit']))
const canRemove = computed(() => hasAnyPermission(['system:mold:remove']))
const canImport = computed(() => hasAnyPermission(['system:mold:add', 'system:mold:import']))
const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 套模具`)
const selectableRows = computed(() => rows.value.filter((item) => item.id != null && item.id !== ''))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))
const projectOptions = computed(() => projectRows.value.map((item) => ({ value: item.id, text: projectOptionLabel(item) })))

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', borderRadius: '18rpx', color: '#0f172a' }
const moldStatusOptions = [
  { text: '设计中', value: 'designing' },
  { text: '加工中', value: 'machining' },
  { text: '组装中', value: 'assembling' },
  { text: '已完成', value: 'completed' }
]
const statusOptions = [{ text: '全部', value: '' }, ...moldStatusOptions]
const quickStatusOptions = statusOptions
const moldTypeOptions = [
  { text: '新模开发', value: '新模开发' },
  { text: '备模制作', value: '备模制作' },
  { text: '模具改模', value: '模具改模' },
  { text: '其他', value: '其他' }
]
const yesNoOptions = [{ text: '否', value: 0 }, { text: '是', value: 1 }]

function createForm() {
  return { id: undefined, projectId: '', projectNo: '', moldNo: '', moldName: '', moldType: '', cavityNum: '', material: '', weight: '', dimension: '', drawingNo: '', drawingVersion: '', quantity: '', status: 'designing', plannedStartTime: '', plannedEndTime: '', actualStartTime: '', actualEndTime: '', priority: '', assemblyStatus: '', isComplete: '', isOutsourced: 0, outsourceStatus: '', outsourceSupplierId: '', outsourceSupplierName: '', outsourceId: '', description: '' }
}

function normalizeRows(res) {
  const source = res?.rows ?? res?.data?.rows ?? res?.data?.list ?? res?.data ?? []
  if (Array.isArray(source)) return source
  if (Array.isArray(source?.records)) return source.records
  if (Array.isArray(source?.list)) return source.list
  return []
}

function resolveTotal(res, list) {
  return Number(res?.total ?? res?.data?.total ?? res?.data?.count ?? list.length) || 0
}

function buildParams(pageNo, pageSize) {
  const word = keyword.value.trim()
  return { pageNum: pageNo, pageSize, projectNo: queryForm.projectNo || word, moldNo: queryForm.moldNo || (!queryForm.projectNo ? word : ''), moldName: queryForm.moldName, status: queryForm.status }
}

async function queryRows(pageNo, pageSize) {
  try {
    if (pageNo === 1) clearSelection()
    const res = await moldApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map(normalizeMold)
    total.value = resolveTotal(res, list)
    rows.value = pageNo === 1 ? list : rows.value.concat(list)
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    paging.value?.completeByNoMore(list, noMore)
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载模具列表失败')
  }
}

function normalizeMold(row = {}) {
  return {
    ...row,
    id: toNumber(row.id),
    projectId: toNumber(row.projectId ?? row.project_id),
    projectNo: row.projectNo ?? row.project_no,
    moldNo: row.moldNo ?? row.mold_no,
    moldName: row.moldName ?? row.mold_name,
    moldType: row.moldType ?? row.mold_type,
    cavityNum: toNumber(row.cavityNum ?? row.cavity_num),
    material: row.material,
    weight: toNumber(row.weight),
    dimension: row.dimension,
    drawingNo: row.drawingNo ?? row.drawing_no,
    drawingVersion: row.drawingVersion ?? row.drawing_version,
    quantity: toNumber(row.quantity),
    status: normalizeStatus(row.status),
    importStatus: row.importStatus ?? row.import_status,
    plannedStartTime: dateText(row.plannedStartTime ?? row.planned_start_time),
    plannedEndTime: dateText(row.plannedEndTime ?? row.planned_end_time),
    actualStartTime: dateText(row.actualStartTime ?? row.actual_start_time ?? row.productionEndTime ?? row.production_end_time),
    actualEndTime: dateText(row.actualEndTime ?? row.actual_end_time),
    priority: toNumber(row.priority),
    assemblyStatus: toNumber(row.assemblyStatus ?? row.assembly_status),
    isComplete: toNumber(row.isComplete ?? row.is_complete),
    isOutsourced: toNumber(row.isOutsourced ?? row.is_outsourced, 0),
    outsourceStatus: row.outsourceStatus ?? row.outsource_status,
    outsourceSupplierId: row.outsourceSupplierId ?? row.outsource_supplier_id,
    outsourceSupplierName: row.outsourceSupplierName ?? row.outsource_supplier_name,
    outsourceId: row.outsourceId ?? row.outsource_id,
    description: row.description
  }
}

function reload() { paging.value?.reload() }
function handleSearch() { reload() }
function selectStatus(value) { queryForm.status = value; reload() }
function openFilter() { filterPopup.value?.open() }
function closeFilter() { filterPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event.show) }
function confirmFilter() { keyword.value = queryForm.projectNo || queryForm.moldNo || queryForm.moldName; closeFilter(); reload() }
function resetFilter() { Object.assign(queryForm, { projectNo: '', moldNo: '', moldName: '', status: '' }); keyword.value = ''; closeFilter(); reload() }

async function openImportPopup() {
  await loadProjects()
  importPopup.value?.open()
}
function closeImportPopup(force = false) { if (!force && importing.value) return; importPopup.value?.close() }

async function openDetail(row) {
  detail.value = normalizeMold(row)
  detailPopup.value?.open()
  try {
    const res = await moldApi.detail(row.id)
    detail.value = normalizeMold(res?.data || res || row)
  } catch (error) {
    toast.showErrorToast(error.message || '加载模具详情失败')
  }
}
function closeDetail() { detailPopup.value?.close() }
function resetFormData() { Object.assign(form, createForm()) }
async function openForm(row) {
  resetFormData()
  await loadProjects()
  if (row?.id) {
    try {
      const res = await moldApi.detail(row.id)
      Object.assign(form, normalizeMold(res?.data || res || row))
    } catch (error) {
      Object.assign(form, normalizeMold(row))
    }
  }
  formPopup.value?.open()
}
function closeForm() { if (!saving.value) formPopup.value?.close() }
function editFromDetail() { closeDetail(); openForm(detail.value) }

function handleProjectChange(value) {
  const project = projectRows.value.find((item) => String(item.id) === String(value))
  form.projectNo = project?.projectNo ?? project?.project_no ?? form.projectNo
}

function validateForm() {
  if (!form.projectId) return '请选择关联项目'
  if (!form.moldNo) return '请输入模具编号'
  if (!form.moldName) return '请输入模具名称'
  if (!form.status) return '请选择状态'
  return ''
}

async function submitForm() {
  const message = validateForm()
  if (message) return toast.showToast(message)
  saving.value = true
  try {
    const payload = buildPayload()
    if (form.id) {
      await moldApi.update(payload)
      toast.showSuccessToast('模具已更新')
    } else {
      await moldApi.create(payload)
      toast.showSuccessToast('模具已新增')
    }
    closeForm()
    reload()
  } catch (error) {
    toast.showErrorToast(error.message || '保存模具失败')
  } finally {
    saving.value = false
  }
}

function buildPayload() {
  return {
    ...form,
    projectId: toNumber(form.projectId),
    cavityNum: toNumber(form.cavityNum),
    weight: toNumber(form.weight),
    quantity: toNumber(form.quantity),
    priority: toNumber(form.priority),
    assemblyStatus: toNumber(form.assemblyStatus),
    isComplete: toNumber(form.isComplete),
    isOutsourced: toNumber(form.isOutsourced, 0)
  }
}

function confirmDelete(row) {
  uni.showModal({
    title: '删除模具',
    content: `确认删除模具 ${row.moldNo || row.moldName || ''} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await moldApi.remove(row.id)
        toast.showSuccessToast('删除成功')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '删除模具失败')
      }
    }
  })
}

function isSelected(item) { return selectedIds.value.includes(String(item.id)) }
function toggleSelection(item) {
  const id = item?.id
  if (id == null || id === '') return
  const value = String(id)
  selectedIds.value = isSelected(item) ? selectedIds.value.filter((itemId) => itemId !== value) : selectedIds.value.concat(value)
}
function toggleSelectAll() { selectedIds.value = allSelected.value ? [] : selectableRows.value.map((item) => String(item.id)) }
function clearSelection() { selectedIds.value = [] }
function confirmBatchDelete() {
  if (!selectedIds.value.length) return toast.showToast('请选择要删除的模具')
  uni.showModal({
    title: '批量删除模具',
    content: `确认删除已选 ${selectedIds.value.length} 套模具吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await moldApi.remove(selectedIds.value.join(','))
        toast.showSuccessToast('批量删除成功')
        clearSelection()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '批量删除模具失败')
      }
    }
  })
}

function chooseFileCompat(extensions = []) {
  return new Promise((resolve, reject) => {
    const options = { count: 1, extension: extensions, success: (res) => resolve(res.tempFiles?.[0] || { path: res.tempFilePaths?.[0], name: '' }), fail: (error) => reject(new Error(error?.errMsg || '未选择文件')) }
    if (typeof uni.chooseFile === 'function') { uni.chooseFile(options); return }
    if (typeof uni.chooseMessageFile === 'function') { uni.chooseMessageFile({ ...options, type: 'file' }); return }
    reject(new Error('当前端暂不支持文件选择'))
  })
}
function filePathOf(file) { return file?.path || file?.tempFilePath || file?.url || '' }
async function chooseZipImport() {
  if (importing.value) return
  importing.value = true
  uni.showLoading({ title: '正在导入', mask: true })
  try {
    const file = await chooseFileCompat(['.zip'])
    await moldApi.importZip(filePathOf(file), importProjectId.value)
    uni.hideLoading()
    closeImportPopup(true)
    toast.showSuccessToast('ZIP导入任务已提交')
    reload()
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || 'ZIP导入失败')
  } finally {
    importing.value = false
  }
}

async function loadProjects() {
  if (projectRows.value.length) return
  try {
    const res = await projectApi.list({ pageNum: 1, pageSize: 1000 })
    projectRows.value = normalizeRows(res).map((item) => ({ ...item, id: item.id ?? item.projectId ?? item.project_id }))
  } catch (error) {
    toast.showErrorToast(error.message || '加载项目失败')
  }
}

function projectOptionLabel(item = {}) {
  const projectNo = item.projectNo ?? item.project_no
  const projectName = item.projectName ?? item.project_name
  return [projectNo, projectName].filter(Boolean).join(' / ') || `ID:${item.id}`
}
function moldTypeText(value) { return moldTypeOptions.find((item) => item.value === value)?.text || value || '-' }
function statusText(value) { return moldStatusOptions.find((item) => item.value === normalizeStatus(value))?.text || value || '-' }
function displayStatusText(item = {}) {
  if (item.importStatus && item.importStatus !== 'completed') return importStatusText(item.importStatus)
  return statusText(item.status)
}
function importStatusText(value) {
  return ({ pending: '等待导入', running: '导入中', completed: '导入完成', partial_failed: '部分失败', failed: '导入失败' })[String(value || '')] || value || '-'
}
function statusClass(status, importStatus) {
  if (importStatus && importStatus !== 'completed') return importStatus === 'failed' || importStatus === 'partial_failed' ? 'status-pill danger' : 'status-pill warning'
  const value = normalizeStatus(status)
  if (value === 'completed') return 'status-pill success'
  if (value === 'machining') return 'status-pill warning'
  if (value === 'assembling') return 'status-pill muted'
  return 'status-pill primary'
}
function normalizeStatus(value) {
  if (value == null || value === '' || value === 0 || value === '0' || value === '设计中') return 'designing'
  if (value === 1 || value === '1' || value === '加工中') return 'machining'
  if (value === 2 || value === '2' || value === '组装中') return 'assembling'
  if (value === 3 || value === '3' || value === '已完成') return 'completed'
  return String(value)
}
function toNumber(value, fallback = '') { if (value === undefined || value === null || value === '') return fallback; const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback }
function dateText(value) { return value ? String(value).replace('T', ' ').slice(0, 10) : '' }
function displayText(value, fallback = '-') { const text = value == null ? '' : String(value).trim(); return text || fallback }
function rowKey(item, index) { return item.id || item.moldNo || index }

onLoad(async () => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) reload()
})
onShow(() => {
  if (!initialized.value || !loaded.value) return
  reload()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 0; box-sizing:border-box; }
.summary-card { min-height:170rpx; padding:28rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 12rpx 28rpx rgba(15,23,42,.05); display:flex; align-items:center; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:40rpx; font-weight:900; line-height:1.2; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:25rpx; line-height:1.55; }
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#2563eb; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#2563eb; font-size:24rpx; font-weight:800; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab text { font-size:25rpx; font-weight:900; line-height:1; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.head-actions { margin-left:16rpx; display:flex; align-items:center; flex-shrink:0; }
.head-btn { height:58rpx; margin:0 0 0 10rpx; padding:0 18rpx; border-radius:18rpx; border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; font-size:24rpx; font-weight:900; line-height:58rpx; }
.mold-list { padding:18rpx 24rpx 0; }
.mold-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.mold-head { display:flex; align-items:center; }
.select-dot { width:42rpx; height:42rpx; margin:0 14rpx 0 0; padding:0; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.select-dot.active { border-color:#2563eb; background:#2563eb; }
.mold-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.mold-icon text { color:#2563eb; font-size:25rpx; font-weight:900; }
.mold-main { flex:1; min-width:0; }
.mold-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mold-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:86rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
.status-pill.primary { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.status-pill.success { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.status-pill.warning { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.status-pill.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.status-pill text { font-size:22rpx; font-weight:900; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.info-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.info-item { min-height:86rpx; margin-right:10rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.info-item:last-child { margin-right:0; }
.info-label { display:block; color:#64748b; font-size:21rpx; }
.info-value { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.primary-soft-btn { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.state-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:140rpx; }
.add-fab { position:fixed; right:28rpx; bottom:48rpx; z-index:20; min-width:132rpx; height:76rpx; margin:0; padding:0 24rpx; border:0; border-radius:38rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 32rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; }
.add-fab text { margin-left:8rpx; color:#fff; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); display:flex; align-items:center; box-sizing:border-box; }
.batch-text { flex:1; min-width:0; color:#fff; font-size:25rpx; font-weight:900; }
.batch-btn { min-width:104rpx; height:58rpx; margin:0 0 0 12rpx; padding:0 16rpx; border:0; border-radius:14rpx; color:#fff; font-size:23rpx; font-weight:900; line-height:58rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.danger { background:#ef4444; color:#fff; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.import-panel { padding-bottom:36rpx; }
.import-grid { margin-top:24rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.import-card { min-height:166rpx; margin:0 12rpx 12rpx 0; padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; background:#f8fafc; text-align:left; box-sizing:border-box; overflow:hidden; }
.import-icon { width:56rpx; height:56rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; }
.import-icon.orange { background:#fff7ed; }
.import-title { display:block; margin-top:14rpx; color:#0f172a; font-size:27rpx; font-weight:900; line-height:1.2; }
.import-desc { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.label.required::after { content:' *'; color:#ef4444; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; }
.action-btn:first-child { margin-left:0; }
.detail-panel,.form-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll,.form-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-grid { display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
</style>
