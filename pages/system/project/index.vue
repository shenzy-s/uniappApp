<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      height="100vh"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多项目"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">项目管理</text>
              <text class="page-subtitle">同步电脑端数据管理项目管理，维护项目编号、合同、类型、委外和项目进度状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索项目编号/名称/合同" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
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
              <text class="section-title">项目列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <view class="head-actions">
              <button v-if="canImport || canExport" class="head-btn" @click="openImportPopup">导入/导出</button>
              <button v-if="canRemove && selectableRows.length" class="head-btn" @click="toggleSelectAll">{{ allSelected ? '取消' : '全选' }}</button>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无项目</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="project-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="project-card" @click="openDetail(item)">
          <view class="project-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="project-icon"><text>项</text></view>
            <view class="project-main">
              <text class="project-title">{{ displayText(item.projectNo, '未维护编号') }}</text>
              <text class="project-subtitle">{{ displayText(item.projectName, '未命名项目') }}</text>
            </view>
            <view :class="statusClass(item.status)"><text>{{ statusText(item.status) }}</text></view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ typeText(item.projectType) }}</text>
              <text class="metric-label">项目类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ outsourcingText(item.isOutsourcing) }}</text>
              <text class="metric-label">是否委外</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ outsourceTypeText(item.outsourceType) }}</text>
              <text class="metric-label">委外类型</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">合同编号</text>
              <text class="info-value">{{ displayText(item.contractNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">计划开始</text>
              <text class="info-value">{{ dateText(item.startDate) || '-' }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">计划完成</text>
              <text class="info-value">{{ dateText(item.endDate) || '-' }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.remark, '点击查看项目详情') }}</text>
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
      <button v-if="canExport" class="batch-btn primary" @click="exportProjects('selected')">导出</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="importPopup" type="bottom" background-color="#ffffff" :is-mask-click="!importing && !exporting">
      <view class="popup-panel import-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">项目导入/导出</text>
            <text class="popup-subtitle">同步电脑端项目Excel导入和按页、选中、全部导出</text>
          </view>
          <button class="popup-close" :disabled="importing || exporting" @click="closeImportPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="import-grid">
          <button v-if="canImport" class="import-card" :disabled="importing" @click="chooseExcelImport">
            <view class="import-icon green"><uni-icons type="upload" size="22" color="#16a34a" /></view>
            <text class="import-title">Excel导入</text>
            <text class="import-desc">选择xlsx/xls文件导入项目</text>
          </button>
          <button v-if="canExport" class="import-card" :disabled="exporting" @click="exportProjects('all')">
            <view class="import-icon blue"><uni-icons type="download" size="22" color="#2563eb" /></view>
            <text class="import-title">导出全部</text>
            <text class="import-desc">按当前筛选导出全部项目</text>
          </button>
          <button v-if="canExport" class="import-card" :disabled="exporting" @click="exportProjects('page')">
            <view class="import-icon violet"><uni-icons type="download" size="22" color="#7c3aed" /></view>
            <text class="import-title">导出当前页</text>
            <text class="import-desc">仅导出当前加载的项目</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选项目</text>
            <text class="popup-subtitle">按项目编号、项目名称、合同编号、类型和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="field-block"><text class="label">项目编号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">项目名称</text><uni-easyinput v-model="queryForm.projectName" placeholder="请输入项目名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">合同编号</text><uni-easyinput v-model="queryForm.contractNo" placeholder="请输入合同编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">项目类型</text><uni-data-checkbox v-model="queryForm.projectType" mode="button" :localdata="projectTypeFilterOptions" selected-color="#2f7df6" /></view>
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
            <text class="popup-title">{{ displayText(detail.projectNo, '项目详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.projectName) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>项目编号</text><text>{{ displayText(detail.projectNo) }}</text></view>
            <view class="detail-item"><text>项目名称</text><text>{{ displayText(detail.projectName) }}</text></view>
            <view class="detail-item"><text>合同编号</text><text>{{ displayText(detail.contractNo) }}</text></view>
            <view class="detail-item"><text>项目类型</text><text>{{ typeText(detail.projectType) }}</text></view>
            <view class="detail-item"><text>是否委外</text><text>{{ outsourcingText(detail.isOutsourcing) }}</text></view>
            <view class="detail-item"><text>委外类型</text><text>{{ outsourceTypeText(detail.outsourceType) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item"><text>计划开始</text><text>{{ dateText(detail.startDate) || '-' }}</text></view>
            <view class="detail-item"><text>计划完成</text><text>{{ dateText(detail.endDate) || '-' }}</text></view>
            <view class="detail-item"><text>实际开始</text><text>{{ dateText(detail.actualStartDate) || '-' }}</text></view>
            <view class="detail-item"><text>实际完成</text><text>{{ dateText(detail.actualEndDate) || '-' }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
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
            <text class="popup-title">{{ form.id ? '编辑项目' : '新增项目' }}</text>
            <text class="popup-subtitle">维护项目基础信息、委外类型和计划日期</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label required">项目编号</text><uni-easyinput v-model="form.projectNo" placeholder="请输入项目编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">项目名称</text><uni-easyinput v-model="form.projectName" placeholder="请输入项目名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">合同编号</text><uni-easyinput v-model="form.contractNo" placeholder="请输入合同编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">项目类型</text><uni-data-checkbox v-model="form.projectType" mode="button" :localdata="projectTypeOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label required">是否委外</text><uni-data-checkbox v-model="form.isOutsourcing" mode="button" :localdata="outsourcingOptions" selected-color="#2f7df6" /></view>
          <view v-if="Number(form.isOutsourcing) === 1" class="field-block"><text class="label required">委外类型</text><uni-data-checkbox v-model="form.outsourceType" mode="button" :localdata="outsourceTypeOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label required">状态</text><uni-data-checkbox v-model="form.status" mode="button" :localdata="projectStatusOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">计划开始</text><uni-datetime-picker v-model="form.startDate" type="date" /></view>
          <view class="field-block"><text class="label">计划完成</text><uni-datetime-picker v-model="form.endDate" type="date" /></view>
          <view class="field-block"><text class="label">实际开始</text><uni-datetime-picker v-model="form.actualStartDate" type="date" /></view>
          <view class="field-block"><text class="label">实际完成</text><uni-datetime-picker v-model="form.actualEndDate" type="date" /></view>
          <view class="field-block"><text class="label">备注</text><uni-easyinput v-model="form.remark" type="textarea" placeholder="请输入备注" :input-border="false" :styles="inputStyles" /></view>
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
import { computed, reactive, ref, watch } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { projectApi } from '../api/system/project'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['system:project:list', 'system:project:query']
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const formPopup = ref(null)
const importPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const selectedIds = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const saving = ref(false)
const importing = ref(false)
const exporting = ref(false)
const detail = ref({})
const queryForm = reactive({ projectNo: '', projectName: '', contractNo: '', projectType: '', status: '' })
const form = reactive(createForm())
const toast = useToast()

const canAdd = computed(() => hasAnyPermission(['system:project:add']))
const canEdit = computed(() => hasAnyPermission(['system:project:edit']))
const canRemove = computed(() => hasAnyPermission(['system:project:remove']))
const canImport = computed(() => hasAnyPermission(['system:project:add', 'system:project:import']))
const canExport = computed(() => hasAnyPermission(['system:project:list', 'system:project:export']))
const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个项目`)
const selectableRows = computed(() => rows.value.filter((item) => item.id != null && item.id !== ''))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))

const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', borderRadius: '18rpx', color: '#0f172a' }
const projectTypeOptions = [
  { text: '新模开发', value: 1 },
  { text: '备模制作', value: 2 },
  { text: '模具改模', value: 3 },
  { text: '其他', value: 4 }
]
const projectTypeFilterOptions = [{ text: '全部', value: '' }, ...projectTypeOptions]
const projectStatusOptions = [
  { text: '未开始', value: 1 },
  { text: '进行中', value: 2 },
  { text: '已暂停', value: 3 },
  { text: '已取消', value: 4 },
  { text: '已完成', value: 5 }
]
const statusOptions = [{ text: '全部', value: '' }, ...projectStatusOptions]
const quickStatusOptions = statusOptions
const outsourcingOptions = [{ text: '否', value: 0 }, { text: '是', value: 1 }]
const outsourceTypeOptions = [{ text: '普通委外', value: 'normal' }, { text: '外部整套承接', value: 'package' }]

watch(() => form.isOutsourcing, (value) => {
  if (Number(value) !== 1) form.outsourceType = ''
})

function createForm() {
  return { id: undefined, projectNo: '', projectName: '', projectType: 1, contractNo: '', isOutsourcing: 0, outsourceType: '', status: 1, startDate: '', endDate: '', actualStartDate: '', actualEndDate: '', remark: '' }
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
  return { pageNum: pageNo, pageSize, projectNo: queryForm.projectNo || word, projectName: queryForm.projectName, contractNo: queryForm.contractNo, projectType: queryForm.projectType, status: queryForm.status }
}

async function queryRows(pageNo, pageSize) {
  try {
    if (pageNo === 1) clearSelection()
    const res = await projectApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map(normalizeProject)
    total.value = resolveTotal(res, list)
    rows.value = pageNo === 1 ? list : rows.value.concat(list)
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    paging.value?.completeByNoMore(list, noMore)
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载项目列表失败')
  }
}

function normalizeProject(row = {}) {
  return {
    ...row,
    id: row.id ?? row.projectId ?? row.project_id,
    projectNo: row.projectNo ?? row.project_no,
    projectName: row.projectName ?? row.project_name,
    projectType: toNumber(row.projectType ?? row.project_type, 1),
    contractNo: row.contractNo ?? row.contract_no,
    isOutsourcing: toNumber(row.isOutsourcing ?? row.is_outsourcing, 0),
    outsourceType: row.outsourceType ?? row.outsource_type ?? '',
    status: toNumber(row.status, 1),
    startDate: dateText(row.startDate ?? row.start_date),
    endDate: dateText(row.endDate ?? row.end_date),
    actualStartDate: dateText(row.actualStartDate ?? row.actual_start_date ?? row.productionEndDate ?? row.production_end_date),
    actualEndDate: dateText(row.actualEndDate ?? row.actual_end_date),
    remark: row.remark
  }
}

function reload() { paging.value?.reload() }
function handleSearch() { reload() }
function selectStatus(value) { queryForm.status = value; reload() }
function openFilter() { filterPopup.value?.open() }
function closeFilter() { filterPopup.value?.close() }
function openImportPopup() { importPopup.value?.open() }
function closeImportPopup(force = false) { if (!force && (importing.value || exporting.value)) return; importPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event.show) }
function confirmFilter() { keyword.value = queryForm.projectNo || queryForm.projectName || queryForm.contractNo; closeFilter(); reload() }
function resetFilter() { Object.assign(queryForm, { projectNo: '', projectName: '', contractNo: '', projectType: '', status: '' }); keyword.value = ''; closeFilter(); reload() }

function openDetail(row) {
  if (!row?.id) return toast.showToast('缺少项目编号')
  uni.navigateTo({ url: `/pages/system/project/detail?id=${encodeURIComponent(row.id)}` })
}

function closeDetail() { detailPopup.value?.close() }
function resetFormData() { Object.assign(form, createForm()) }
async function openForm(row) {
  resetFormData()
  if (row?.id) {
    try {
      const res = await projectApi.detail(row.id)
      Object.assign(form, normalizeProject(res?.data || res || row))
    } catch (error) {
      Object.assign(form, normalizeProject(row))
    }
  }
  formPopup.value?.open()
}
function closeForm() { if (!saving.value) formPopup.value?.close() }
function editFromDetail() { closeDetail(); openForm(detail.value) }

function validateForm() {
  if (!form.projectNo) return '请输入项目编号'
  if (!form.projectName) return '请输入项目名称'
  if (!form.contractNo) return '请输入合同编号'
  if (!form.projectType) return '请选择项目类型'
  if (!form.status) return '请选择状态'
  if (Number(form.isOutsourcing) === 1 && !form.outsourceType) return '请选择委外类型'
  return ''
}

async function submitForm() {
  const message = validateForm()
  if (message) return toast.showToast(message)
  saving.value = true
  try {
    const payload = { ...form, projectType: Number(form.projectType), isOutsourcing: Number(form.isOutsourcing), status: Number(form.status) }
    if (Number(payload.isOutsourcing) !== 1) payload.outsourceType = undefined
    if (form.id) {
      await projectApi.update(payload)
      toast.showSuccessToast('项目已更新')
    } else {
      await projectApi.create(payload)
      toast.showSuccessToast('项目已新增')
    }
    closeForm()
    reload()
  } catch (error) {
    toast.showErrorToast(error.message || '保存项目失败')
  } finally {
    saving.value = false
  }
}

function confirmDelete(row) {
  uni.showModal({
    title: '删除项目',
    content: `确认删除项目 ${row.projectNo || row.projectName || ''} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await projectApi.remove(row.id)
        toast.showSuccessToast('删除成功')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '删除项目失败')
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
  if (!selectedIds.value.length) return toast.showToast('请选择要删除的项目')
  uni.showModal({
    title: '批量删除项目',
    content: `确认删除已选 ${selectedIds.value.length} 个项目吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await projectApi.remove(selectedIds.value.join(','))
        toast.showSuccessToast('批量删除成功')
        clearSelection()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '批量删除项目失败')
      }
    }
  })
}

function buildExportParams(scope) {
  const params = { ...buildParams(1, scope === 'page' ? Math.max(rows.value.length, 20) : undefined), exportScope: scope === 'selected' ? 'selected' : scope }
  if (scope === 'selected') params.ids = selectedIds.value.join(',')
  if (scope === 'all') { delete params.pageNum; delete params.pageSize }
  return params
}

async function exportProjects(scope = 'all') {
  if (scope === 'selected' && !selectedIds.value.length) return toast.showToast('请选择要导出的项目')
  exporting.value = true
  uni.showLoading({ title: '正在导出', mask: true })
  try {
    const res = await projectApi.downloadExport(buildExportParams(scope))
    uni.hideLoading()
    openExportedFile(res)
    toast.showSuccessToast('项目导出成功')
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || '项目导出失败')
  } finally {
    exporting.value = false
  }
}

function openExportedFile(file) {
  const filePath = typeof file === 'string' ? file : file?.tempFilePath
  const fileName = typeof file === 'string' ? `项目导出_${Date.now()}.xlsx` : (file?.fileName || `项目导出_${Date.now()}.xlsx`)
  if (!filePath) return
  if (typeof document !== 'undefined' && String(filePath).startsWith('blob:')) {
    const link = document.createElement('a')
    link.href = filePath
    link.download = fileName
    link.style.display = 'none'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => {
      if (typeof URL !== 'undefined') URL.revokeObjectURL(filePath)
    }, 30000)
    return
  }
  uni.openDocument({ filePath, showMenu: true, fail: () => uni.saveFile({ tempFilePath: filePath, success: () => toast.showSuccessToast('文件已保存'), fail: () => {} }) })
}

function chooseFileCompat(extensions = []) {
  return new Promise((resolve, reject) => {
    if (typeof document !== 'undefined') {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = extensions.map((item) => String(item).startsWith('.') ? item : `.${item}`).join(',')
      input.style.display = 'none'
      input.onchange = () => {
        const file = input.files?.[0]
        document.body.removeChild(input)
        if (!file) {
          reject(new Error('未选择文件'))
          return
        }
        resolve({ path: file, tempFilePath: file, name: file.name })
      }
      input.oncancel = () => {
        document.body.removeChild(input)
        reject(new Error('未选择文件'))
      }
      document.body.appendChild(input)
      input.click()
      return
    }
    const options = { count: 1, extension: extensions, success: (res) => resolve(res.tempFiles?.[0] || { path: res.tempFilePaths?.[0], name: '' }), fail: (error) => reject(new Error(error?.errMsg || '未选择文件')) }
    if (typeof uni.chooseFile === 'function') { uni.chooseFile(options); return }
    if (typeof uni.chooseMessageFile === 'function') { uni.chooseMessageFile({ ...options, type: 'file' }); return }
    reject(new Error('当前端暂不支持文件选择'))
  })
}

function filePathOf(file) { return file?.path || file?.tempFilePath || file?.url || '' }
async function chooseExcelImport() {
  if (importing.value) return
  importing.value = true
  uni.showLoading({ title: '正在导入', mask: true })
  try {
    const file = await chooseFileCompat(['.xlsx', '.xls'])
    await projectApi.importExcel(filePathOf(file))
    uni.hideLoading()
    closeImportPopup(true)
    toast.showSuccessToast('Excel导入成功')
    reload()
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || 'Excel导入失败')
  } finally {
    importing.value = false
  }
}

function typeText(value) { return projectTypeOptions.find((item) => Number(item.value) === Number(value))?.text || '-' }
function statusText(value) { return projectStatusOptions.find((item) => Number(item.value) === Number(value))?.text || '-' }
function outsourceTypeText(value) { return outsourceTypeOptions.find((item) => item.value === value)?.text || '-' }
function outsourcingText(value) { return Number(value) === 1 ? '是' : '否' }
function statusClass(value) {
  const status = Number(value)
  if (status === 5) return 'status-pill success'
  if (status === 2) return 'status-pill primary'
  if (status === 3) return 'status-pill warning'
  if (status === 4) return 'status-pill danger'
  return 'status-pill muted'
}
function toNumber(value, fallback) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback }
function dateText(value) { return value ? String(value).replace('T', ' ').slice(0, 10) : '' }
function displayText(value, fallback = '-') { const text = value == null ? '' : String(value).trim(); return text || fallback }
function rowKey(item, index) { return item.id || item.projectNo || index }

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
.project-list { padding:18rpx 24rpx 0; }
.project-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.project-head { display:flex; align-items:center; }
.select-dot { width:42rpx; height:42rpx; margin:0 14rpx 0 0; padding:0; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.select-dot.active { border-color:#2563eb; background:#2563eb; }
.project-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.project-icon text { color:#2563eb; font-size:25rpx; font-weight:900; }
.project-main { flex:1; min-width:0; }
.project-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.project-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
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
.page-bottom-space { height:calc(140rpx + env(safe-area-inset-bottom)); }
.add-fab { position:fixed; right:28rpx; bottom:calc(48rpx + env(safe-area-inset-bottom)); z-index:20; min-width:132rpx; height:76rpx; margin:0; padding:0 24rpx; border:0; border-radius:38rpx; background:#2563eb; color:#fff; box-shadow:0 16rpx 32rpx rgba(37,99,235,.28); display:flex; align-items:center; justify-content:center; }
.add-fab text { margin-left:8rpx; color:#fff; font-size:26rpx; font-weight:900; }
.batch-bar { position:fixed; left:24rpx; right:24rpx; bottom:calc(26rpx + env(safe-area-inset-bottom)); z-index:25; min-height:86rpx; padding:14rpx 16rpx; border-radius:20rpx; background:#0f172a; color:#fff; box-shadow:0 18rpx 36rpx rgba(15,23,42,.22); display:flex; align-items:center; box-sizing:border-box; }
.batch-text { flex:1; min-width:0; color:#fff; font-size:25rpx; font-weight:900; }
.batch-btn { min-width:104rpx; height:58rpx; margin:0 0 0 12rpx; padding:0 16rpx; border:0; border-radius:14rpx; color:#fff; font-size:23rpx; font-weight:900; line-height:58rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.batch-btn.ghost { background:rgba(255,255,255,.14); color:#fff; }
.batch-btn.primary { background:#2563eb; color:#fff; }
.batch-btn.danger { background:#ef4444; color:#fff; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.import-panel { padding-bottom:36rpx; }
.import-grid { margin-top:24rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.import-card { min-height:166rpx; margin:0 12rpx 12rpx 0; padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; background:#f8fafc; text-align:left; box-sizing:border-box; overflow:hidden; }
.import-card:nth-child(2n) { margin-right:0; }
.import-icon { width:56rpx; height:56rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; }
.import-icon.green { background:#f0fdf4; }
.import-icon.blue { background:#eff6ff; }
.import-icon.violet { background:#f5f3ff; }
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
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
