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
      loading-more-no-more-text="没有更多合同"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">合同管理</text>
              <text class="page-subtitle">同步电脑端数据管理合同管理，维护合同编号、供应商、金额、交付日期和执行状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>份</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索合同编号/名称/供应商"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view
                v-for="item in quickStatusOptions"
                :key="item.value"
                :class="queryForm.status === item.value ? 'status-tab active' : 'status-tab'"
                @click="selectStatus(item.value)"
              >
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view :class="(canImport || canExport || (canRemove && selectableRows.length)) ? 'list-head has-actions' : 'list-head'">
            <view>
              <text class="section-title">合同列表</text>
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
        <text class="empty-title">暂无合同</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="contract-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="contract-card" @click="openDetail(item)">
          <view class="contract-head">
            <button v-if="canRemove" :class="isSelected(item) ? 'select-dot active' : 'select-dot'" @click.stop="toggleSelection(item)">
              <uni-icons v-if="isSelected(item)" type="checkmarkempty" size="15" color="#ffffff" />
            </button>
            <view class="contract-icon">
              <text>合</text>
            </view>
            <view class="contract-main">
              <text class="contract-title">{{ displayText(item.contractNo, '未维护编号') }}</text>
              <text class="contract-subtitle">{{ displayText(item.contractName, '未命名合同') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ moneyText(item.contractAmount) }}</text>
              <text class="metric-label">合同金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ typeText(item.contractType) }}</text>
              <text class="metric-label">合同类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateText(item.signDate) }}</text>
              <text class="metric-label">签署日期</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">供应商</text>
              <text class="info-value">{{ displayText(item.supplierName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">交付日期</text>
              <text class="info-value">{{ deliveryDateText(item) }}</text>
            </view>
            <view :class="attachmentCount(item.fileUrl || item.file_url) ? 'info-item attachment-info-item' : 'info-item'">
              <text class="info-label">附件</text>
              <button
                v-if="attachmentCount(item.fileUrl || item.file_url)"
                class="attachment-count-btn"
                @click.stop="openAttachmentList(item.fileUrl || item.file_url)"
              >
                查看 {{ attachmentCount(item.fileUrl || item.file_url) }} 个
              </button>
              <text v-else class="info-value">0 个</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.remark, '点击查看合同详情') }}</text>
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
      <button v-if="canExport" class="batch-btn primary" @click="exportContracts('selected')">导出</button>
      <button v-if="canRemove" class="batch-btn danger" @click="confirmBatchDelete">批量删除</button>
    </view>

    <uni-popup ref="importPopup" type="bottom" background-color="#ffffff" :is-mask-click="!importing && !exporting">
      <view class="popup-panel import-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">合同导入/导出</text>
            <text class="popup-subtitle">同步电脑端合同管理的Excel导入、PDF导入和合同导出</text>
          </view>
          <button class="popup-close" :disabled="importing || exporting" @click="closeImportPopup">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="import-grid">
          <button v-if="canImport" class="import-card" :disabled="importing" @click="chooseExcelImport">
            <view class="import-icon green"><uni-icons type="upload" size="22" color="#16a34a" /></view>
            <text class="import-title">Excel导入</text>
            <text class="import-desc">选择xlsx/xls文件导入合同</text>
          </button>
          <button v-if="canImport" class="import-card" :disabled="importing" @click="choosePdfImport">
            <view class="import-icon red"><uni-icons type="paperclip" size="22" color="#dc2626" /></view>
            <text class="import-title">PDF导入</text>
            <text class="import-desc">选择PDF合同并解析入库</text>
          </button>
          <button v-if="canExport" class="import-card" :disabled="exporting" @click="exportContracts('all')">
            <view class="import-icon blue"><uni-icons type="download" size="22" color="#2563eb" /></view>
            <text class="import-title">导出全部</text>
            <text class="import-desc">按当前筛选导出全部合同</text>
          </button>
          <button v-if="canExport" class="import-card" :disabled="exporting" @click="exportContracts('page')">
            <view class="import-icon violet"><uni-icons type="download" size="22" color="#7c3aed" /></view>
            <text class="import-title">导出当前页</text>
            <text class="import-desc">仅导出当前加载的合同</text>
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选合同</text>
            <text class="popup-subtitle">按合同编号、名称、供应商和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label">合同编号</text><uni-easyinput v-model="queryForm.contractNo" placeholder="请输入合同编号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">合同名称</text><uni-easyinput v-model="queryForm.contractName" placeholder="请输入合同名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">供应商</text><uni-easyinput v-model="queryForm.supplierName" placeholder="请输入供应商名称" :input-border="false" :styles="inputStyles" /></view>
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
            <text class="popup-title">{{ displayText(detail.contractNo, '合同详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.contractName) }} · {{ statusText(detail.status) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>合同编号</text><text>{{ displayText(detail.contractNo) }}</text></view>
            <view class="detail-item"><text>合同名称</text><text>{{ displayText(detail.contractName) }}</text></view>
            <view class="detail-item"><text>供应商ID</text><text>{{ displayText(detail.supplierId) }}</text></view>
            <view class="detail-item"><text>供应商</text><text>{{ displayText(detail.supplierName) }}</text></view>
            <view class="detail-item"><text>合同类型</text><text>{{ typeText(detail.contractType) }}</text></view>
            <view class="detail-item"><text>合同金额</text><text>{{ moneyText(detail.contractAmount) }}</text></view>
            <view class="detail-item"><text>签署日期</text><text>{{ dateText(detail.signDate) }}</text></view>
            <view class="detail-item"><text>交付日期</text><text>{{ deliveryDateText(detail) }}</text></view>
            <view class="detail-item"><text>附件数量</text><text>{{ attachmentCount(detail.fileUrl || detail.file_url) }} 个</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item wide attachment-detail-item">
              <text>附件列表</text>
              <view v-if="detailAttachments.length" class="attachment-list compact">
                <view v-for="(attachment, index) in detailAttachments" :key="`${attachment.url}-${index}`" class="attachment-row">
                  <view class="attachment-file">
                    <uni-icons type="paperclip" size="18" color="#64748b" />
                    <text class="attachment-name">{{ attachment.name }}</text>
                  </view>
                  <view class="attachment-actions">
                    <button class="attachment-action preview" @click.stop="previewAttachment(attachment)">预览</button>
                    <button class="attachment-action download" @click.stop="downloadAttachment(attachment)">下载</button>
                  </view>
                </view>
              </view>
              <text v-else class="attachment-empty">暂无附件</text>
            </view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.remark, '暂无备注') }}</text></view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canEdit" class="primary-soft-btn action-btn" @click="editFromDetail">编辑</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="attachmentPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel attachment-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">附件列表</text>
            <text class="popup-subtitle">共 {{ currentAttachments.length }} 个附件</text>
          </view>
          <button class="popup-close" @click="closeAttachmentList">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="attachment-scroll">
          <view class="attachment-list">
            <view v-for="(attachment, index) in currentAttachments" :key="`${attachment.url}-${index}`" class="attachment-row">
              <view class="attachment-file">
                <uni-icons type="paperclip" size="20" color="#64748b" />
                <view class="attachment-file-main">
                  <text class="attachment-name">{{ attachment.name }}</text>
                  <text class="attachment-index">附件 {{ index + 1 }}</text>
                </view>
              </view>
              <view class="attachment-actions">
                <button class="attachment-action preview" @click="previewAttachment(attachment)">预览</button>
                <button class="attachment-action download" @click="downloadAttachment(attachment)">下载</button>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="formPopup" type="bottom" background-color="#ffffff" :is-mask-click="!saving">
      <view class="popup-panel form-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ form.id ? '编辑合同' : '新增合同' }}</text>
            <text class="popup-subtitle">维护合同基础信息和交付状态</text>
          </view>
          <button class="popup-close" :disabled="saving" @click="closeForm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="form-scroll">
          <view class="field-block"><text class="label required">合同编号</text><uni-easyinput v-model="form.contractNo" placeholder="请输入合同编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">合同名称</text><uni-easyinput v-model="form.contractName" placeholder="请输入合同名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">供应商ID</text><uni-easyinput v-model="form.supplierId" type="number" placeholder="请输入供应商ID" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">供应商名称</text><uni-easyinput v-model="form.supplierName" placeholder="请输入供应商名称" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">合同类型</text><uni-data-checkbox v-model="form.contractType" mode="button" :localdata="typeOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">合同金额</text><uni-easyinput v-model="form.contractAmount" type="digit" placeholder="请输入合同金额" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label required">签署日期</text><uni-datetime-picker v-model="form.signDate" type="date" /></view>
          <view class="field-block"><text class="label">最早交付</text><uni-datetime-picker v-model="form.earliestDeliveryDate" type="date" /></view>
          <view class="field-block"><text class="label">最晚交付</text><uni-datetime-picker v-model="form.latestDeliveryDate" type="date" /></view>
          <view class="field-block"><text class="label required">状态</text><uni-data-checkbox v-model="form.status" mode="button" :localdata="formStatusOptions" selected-color="#2f7df6" /></view>
          <view class="field-block"><text class="label">附件地址</text><uni-easyinput v-model="form.fileUrl" type="textarea" placeholder="请输入或粘贴附件资源地址" :input-border="false" :styles="inputStyles" /></view>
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
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { contractApi } from '../api/system/contract'
import { authGuard, hasAnyPermission } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { BASE_URL, STORAGE_KEY_TOKEN } from '../constants/app'

const ACCESS_PERMISSIONS = ['system:contract:list', 'system:contract:query']
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const attachmentPopup = ref(null)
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
const currentAttachments = ref([])
const queryForm = reactive({ contractNo: '', contractName: '', supplierName: '', status: '' })
const form = reactive(createForm())
const toast = useToast()

const canAdd = computed(() => hasAnyPermission(['system:contract:add']))
const canEdit = computed(() => hasAnyPermission(['system:contract:edit']))
const canRemove = computed(() => hasAnyPermission(['system:contract:remove']))
const canImport = computed(() => hasAnyPermission(['system:contract:import', 'system:contract:add']))
const canExport = computed(() => hasAnyPermission(['system:contract:export', 'system:contract:list']))
const showEmpty = computed(() => loaded.value && rows.value.length === 0)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 份合同`)
const selectableRows = computed(() => rows.value.filter((item) => item.id != null && item.id !== ''))
const allSelected = computed(() => selectableRows.value.length > 0 && selectableRows.value.every((item) => selectedIds.value.includes(String(item.id))))
const detailAttachments = computed(() => parseAttachmentList(detail.value.fileUrl || detail.value.file_url))

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '18rpx',
  color: '#0f172a'
}

const typeOptions = [
  { text: '采购合同', value: 1 },
  { text: '销售合同', value: 2 },
  { text: '加工承揽合同', value: 3 },
  { text: '其他合同', value: 4 }
]
const statusOptions = [
  { text: '全部', value: '' },
  { text: '草稿', value: 1 },
  { text: '审批中', value: 2 },
  { text: '执行中', value: 3 },
  { text: '已完成', value: 4 },
  { text: '已作废', value: 5 }
]
const formStatusOptions = statusOptions.filter((item) => item.value !== '')
const quickStatusOptions = statusOptions

function createForm() {
  return {
    id: undefined,
    contractNo: '',
    contractName: '',
    supplierId: '',
    supplierName: '',
    contractType: 1,
    contractAmount: '',
    signDate: '',
    earliestDeliveryDate: '',
    latestDeliveryDate: '',
    status: 1,
    fileUrl: '',
    remark: ''
  }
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
  return {
    pageNum: pageNo,
    pageSize,
    contractNo: queryForm.contractNo || word,
    contractName: queryForm.contractName,
    supplierName: queryForm.supplierName,
    status: queryForm.status
  }
}

async function queryRows(pageNo, pageSize) {
  try {
    if (pageNo === 1) clearSelection()
    const res = await contractApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res).map(normalizeContract)
    total.value = resolveTotal(res, list)
    rows.value = pageNo === 1 ? list : rows.value.concat(list)
    loaded.value = true
    const noMore = total.value ? pageNo * pageSize >= total.value : list.length < pageSize
    paging.value?.completeByNoMore(list, noMore)
  } catch (error) {
    loaded.value = true
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载合同列表失败')
  }
}

function normalizeContract(row = {}) {
  return {
    ...row,
    id: row.id ?? row.contractId ?? row.contract_id,
    contractNo: row.contractNo ?? row.contract_no,
    contractName: row.contractName ?? row.contract_name,
    supplierId: row.supplierId ?? row.supplier_id,
    supplierName: row.supplierName ?? row.supplier_name,
    contractType: Number(row.contractType ?? row.contract_type ?? 1),
    contractAmount: row.contractAmount ?? row.contract_amount,
    signDate: dateText(row.signDate ?? row.sign_date),
    earliestDeliveryDate: dateText(row.earliestDeliveryDate ?? row.earliest_delivery_date),
    latestDeliveryDate: dateText(row.latestDeliveryDate ?? row.latest_delivery_date),
    status: Number(row.status ?? 1),
    fileUrl: row.fileUrl ?? row.file_url,
    remark: row.remark
  }
}

function reload() { paging.value?.reload() }
function handleSearch() { reload() }
function selectStatus(value) { queryForm.status = value; reload() }
function openFilter() { filterPopup.value?.open() }
function closeFilter() { filterPopup.value?.close() }
function openImportPopup() { importPopup.value?.open() }
function closeImportPopup(force = false) {
  if (!force && (importing.value || exporting.value)) return
  importPopup.value?.close()
}
function onFilterPopupChange(event) { filterVisible.value = Boolean(event.show) }
function confirmFilter() { keyword.value = queryForm.contractNo || queryForm.contractName || queryForm.supplierName; closeFilter(); reload() }
function resetFilter() {
  Object.assign(queryForm, { contractNo: '', contractName: '', supplierName: '', status: '' })
  keyword.value = ''
  closeFilter()
  reload()
}

async function openDetail(row) {
  detail.value = normalizeContract(row)
  detailPopup.value?.open()
  try {
    const res = await contractApi.detail(row.id)
    detail.value = normalizeContract(res?.data || res || row)
  } catch (error) {
    toast.showErrorToast(error.message || '加载合同详情失败')
  }
}

function closeDetail() { detailPopup.value?.close() }
function resetFormData() { Object.assign(form, createForm()) }
async function openForm(row) {
  resetFormData()
  if (row?.id) {
    try {
      const res = await contractApi.detail(row.id)
      Object.assign(form, normalizeContract(res?.data || res || row))
    } catch (error) {
      Object.assign(form, normalizeContract(row))
    }
  }
  formPopup.value?.open()
}
function closeForm() { if (!saving.value) formPopup.value?.close() }
function editFromDetail() { closeDetail(); openForm(detail.value) }

function validateForm() {
  if (!form.contractNo) return '请输入合同编号'
  if (!form.contractName) return '请输入合同名称'
  if (!form.supplierId) return '请输入供应商ID'
  if (!form.supplierName) return '请输入供应商名称'
  if (!form.contractType) return '请选择合同类型'
  if (!form.signDate) return '请选择签署日期'
  if (!form.status) return '请选择状态'
  return ''
}

async function submitForm() {
  const message = validateForm()
  if (message) return toast.showToast(message)
  saving.value = true
  try {
    const payload = {
      ...form,
      supplierId: Number(form.supplierId),
      contractType: Number(form.contractType),
      contractAmount: form.contractAmount === '' ? undefined : Number(form.contractAmount),
      status: Number(form.status)
    }
    if (form.id) {
      await contractApi.update(payload)
      toast.showSuccessToast('合同已更新')
    } else {
      await contractApi.create(payload)
      toast.showSuccessToast('合同已新增')
    }
    closeForm()
    reload()
  } catch (error) {
    toast.showErrorToast(error.message || '保存合同失败')
  } finally {
    saving.value = false
  }
}

function confirmDelete(row) {
  uni.showModal({
    title: '删除合同',
    content: `确认删除合同 ${row.contractNo || row.contractName || ''} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await contractApi.remove(row.id)
        toast.showSuccessToast('删除成功')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '删除合同失败')
      }
    }
  })
}

function isSelected(item) {
  return selectedIds.value.includes(String(item.id))
}

function toggleSelection(item) {
  const id = item?.id
  if (id == null || id === '') return
  const value = String(id)
  selectedIds.value = isSelected(item) ? selectedIds.value.filter((itemId) => itemId !== value) : selectedIds.value.concat(value)
}

function toggleSelectAll() {
  if (allSelected.value) {
    clearSelection()
    return
  }
  selectedIds.value = selectableRows.value.map((item) => String(item.id))
}

function clearSelection() {
  selectedIds.value = []
}

function confirmBatchDelete() {
  if (!selectedIds.value.length) return toast.showToast('请选择要删除的合同')
  uni.showModal({
    title: '批量删除合同',
    content: `确认删除已选 ${selectedIds.value.length} 份合同吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await contractApi.remove(selectedIds.value.join(','))
        toast.showSuccessToast('批量删除成功')
        clearSelection()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '批量删除合同失败')
      }
    }
  })
}

function buildExportParams(scope) {
  const params = {
    ...buildParams(1, scope === 'page' ? Math.max(rows.value.length, 20) : undefined),
    exportScope: scope === 'selected' ? 'selected' : scope
  }
  if (scope === 'selected') params.ids = selectedIds.value.join(',')
  if (scope === 'all') {
    delete params.pageNum
    delete params.pageSize
  }
  return params
}

async function exportContracts(scope = 'all') {
  if (scope === 'selected' && !selectedIds.value.length) return toast.showToast('请选择要导出的合同')
  exporting.value = true
  uni.showLoading({ title: '正在导出', mask: true })
  try {
    const res = await contractApi.downloadExport(buildExportParams(scope))
    uni.hideLoading()
    openExportedFile(res)
    toast.showSuccessToast('合同导出成功')
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || '合同导出失败')
  } finally {
    exporting.value = false
  }
}

function openExportedFile(file) {
  const filePath = typeof file === 'string' ? file : file?.tempFilePath
  const fileName = typeof file === 'string' ? `合同导出_${Date.now()}.xlsx` : (file?.fileName || `合同导出_${Date.now()}.xlsx`)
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
  uni.openDocument({
    filePath,
    showMenu: true,
    fail: () => {
      uni.saveFile({
        tempFilePath: filePath,
        success: () => toast.showSuccessToast('文件已保存'),
        fail: () => {}
      })
    }
  })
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
    const allowed = extensions.map((item) => String(item).replace(/^\.+/, '').toLowerCase()).filter(Boolean)
    const options = {
      count: 1,
      extension: extensions,
      success: (res) => {
        const file = res.tempFiles?.[0] || { path: res.tempFilePaths?.[0], name: '' }
        // 部分微信客户端不严格执行 extension 过滤，选择后再按扩展名校验
        const ext = String(file.name || file.path || '').toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || ''
        if (allowed.length && !allowed.includes(ext)) {
          reject(new Error(`仅支持 ${allowed.map((item) => `.${item}`).join('、')} 文件`))
          return
        }
        resolve(file)
      },
      fail: (error) => reject(new Error(error?.errMsg || '未选择文件'))
    }
    if (typeof uni.chooseFile === 'function') {
      uni.chooseFile(options)
      return
    }
    if (typeof uni.chooseMessageFile === 'function') {
      // 微信 chooseMessageFile 的 extension 取值不带点
      uni.chooseMessageFile({ ...options, type: 'file', extension: allowed })
      return
    }
    reject(new Error('当前端暂不支持文件选择'))
  })
}

function filePathOf(file) {
  return file?.path || file?.tempFilePath || file?.url || ''
}

async function chooseExcelImport() {
  if (importing.value) return
  importing.value = true
  uni.showLoading({ title: '正在导入', mask: true })
  try {
    const file = await chooseFileCompat(['.xlsx', '.xls'])
    const uploadRes = await contractApi.uploadExcel(filePathOf(file))
    const filename = contractApi.resolveImportFilename(uploadRes)
    if (!filename) throw new Error('Excel上传成功，但未返回文件名')
    await contractApi.importExcel(filename, filename)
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

async function choosePdfImport() {
  if (importing.value) return
  importing.value = true
  uni.showLoading({ title: '正在导入', mask: true })
  try {
    const file = await chooseFileCompat(['.pdf'])
    const uploadRes = await contractApi.uploadPdf(filePathOf(file))
    const filename = contractApi.resolveImportFilename(uploadRes)
    if (!filename) throw new Error('PDF上传成功，但未返回文件名')
    await contractApi.processPdf(filename)
    uni.hideLoading()
    closeImportPopup(true)
    toast.showSuccessToast('PDF导入成功')
    reload()
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error.message || 'PDF导入失败')
  } finally {
    importing.value = false
  }
}

function typeText(value) {
  return typeOptions.find((item) => Number(item.value) === Number(value))?.text || '-'
}

function statusText(value) {
  return statusOptions.find((item) => Number(item.value) === Number(value))?.text || '-'
}

function statusClass(value) {
  const status = Number(value)
  if (status === 3 || status === 4) return 'status-pill success'
  if (status === 2) return 'status-pill warning'
  if (status === 5) return 'status-pill danger'
  return 'status-pill muted'
}

function moneyText(value) {
  const amount = Number(value)
  if (!Number.isFinite(amount)) return '-'
  return amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function dateText(value) {
  if (!value) return ''
  return String(value).replace('T', ' ').slice(0, 10)
}

function deliveryDateText(row = {}) {
  const earliest = dateText(row.earliestDeliveryDate ?? row.earliest_delivery_date)
  const latest = dateText(row.latestDeliveryDate ?? row.latest_delivery_date)
  if (earliest && latest) return `${earliest} 至 ${latest}`
  return latest || earliest || '-'
}

function extractAttachmentName(value) {
  const normalized = String(value || '').split('?')[0].replace(/\\/g, '/')
  const rawName = normalized.slice(normalized.lastIndexOf('/') + 1)
  try {
    return decodeURIComponent(rawName) || '附件'
  } catch (error) {
    return rawName || '附件'
  }
}

function normalizeAttachment(item) {
  if (!item) return null
  if (typeof item === 'object') {
    const url = String(item.url || item.fileUrl || item.file_url || item.path || '').trim()
    const name = String(item.name || item.fileName || item.file_name || extractAttachmentName(url)).trim()
    return url ? { name: name || extractAttachmentName(url), url } : null
  }
  const url = String(item).trim()
  return url ? { name: extractAttachmentName(url), url } : null
}

function parseAttachmentList(value) {
  if (!value) return []
  if (Array.isArray(value)) return value.map(normalizeAttachment).filter(Boolean)
  if (typeof value === 'object') {
    const source = value.list || value.files || value.attachments
    return (Array.isArray(source) ? source : [value]).map(normalizeAttachment).filter(Boolean)
  }
  const text = String(value).trim()
  if (!text) return []
  try {
    const parsed = JSON.parse(text)
    if (parsed !== text) return parseAttachmentList(parsed)
  } catch (error) {}
  return text.split(',').map(normalizeAttachment).filter(Boolean)
}

function attachmentCount(value) {
  return parseAttachmentList(value).length
}

function resolveAttachmentUrl(value) {
  const url = String(value || '').trim()
  if (!url || /^(blob:|data:)/i.test(url)) return url
  if (/^https?:\/\//i.test(url)) return url
  const base = String(BASE_URL || '').replace(/\/$/, '')
  const path = url.replace(/^\/(?:dev-api|prod-api)(?=\/)/, '')
  return `${base}${path.startsWith('/') ? path : `/${path}`}`
}

function isImageAttachment(attachment) {
  return /\.(png|jpe?g|gif|bmp|webp|svg)(?:[?#].*)?$/i.test(attachment?.name || attachment?.url || '')
}

function openAttachmentList(value) {
  const list = parseAttachmentList(value)
  if (!list.length) return toast.showToast('暂无可查看附件')
  currentAttachments.value = list
  attachmentPopup.value?.open()
}

function closeAttachmentList() {
  attachmentPopup.value?.close()
}

function requestAttachment(attachment) {
  const url = resolveAttachmentUrl(attachment?.url)
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url,
      header: token ? { Authorization: `Bearer ${token}` } : {},
      success: (res) => {
        if (Number(res.statusCode) >= 200 && Number(res.statusCode) < 300 && (res.tempFilePath || res.filePath)) {
          resolve(res.tempFilePath || res.filePath)
          return
        }
        reject(new Error(`附件访问失败 (${res.statusCode || 'unknown'})`))
      },
      fail: (error) => reject(new Error(error?.errMsg || '附件访问失败'))
    })
  })
}

async function fetchAttachmentBlob(attachment) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  const response = await fetch(resolveAttachmentUrl(attachment?.url), {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    credentials: 'include'
  })
  if (!response.ok) throw new Error(`附件访问失败 (${response.status})`)
  return URL.createObjectURL(await response.blob())
}

async function previewAttachment(attachment) {
  if (!attachment?.url) return toast.showToast('附件链接无效')
  let previewWindow = null
  // #ifdef H5
  if (!isImageAttachment(attachment)) previewWindow = window.open('', '_blank')
  // #endif
  uni.showLoading({ title: '加载附件', mask: true })
  try {
    // #ifdef H5
    const objectUrl = await fetchAttachmentBlob(attachment)
    uni.hideLoading()
    if (isImageAttachment(attachment)) {
      uni.previewImage({ current: objectUrl, urls: [objectUrl] })
      setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
      return
    }
    if (previewWindow) {
      previewWindow.location.href = objectUrl
    } else {
      const link = document.createElement('a')
      link.href = objectUrl
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
    }
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
    return
    // #endif

    // #ifndef H5
    const filePath = await requestAttachment(attachment)
    uni.hideLoading()
    if (isImageAttachment(attachment)) {
      uni.previewImage({ current: filePath, urls: [filePath] })
      return
    }
    if (typeof uni.openDocument !== 'function') return toast.showToast('当前设备暂不支持预览该附件')
    uni.openDocument({ filePath, showMenu: true, fail: () => toast.showToast('该附件格式暂不支持预览') })
    // #endif
  } catch (error) {
    previewWindow?.close()
    uni.hideLoading()
    toast.showErrorToast(error?.message || '附件预览失败')
  }
}

async function downloadAttachment(attachment) {
  if (!attachment?.url) return toast.showToast('附件链接无效')
  uni.showLoading({ title: '下载附件', mask: true })
  try {
    // #ifdef H5
    const objectUrl = await fetchAttachmentBlob(attachment)
    const link = document.createElement('a')
    link.href = objectUrl
    link.download = attachment.name || 'attachment'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
    uni.hideLoading()
    toast.showSuccessToast('附件开始下载')
    return
    // #endif

    // #ifndef H5
    const filePath = await requestAttachment(attachment)
    uni.hideLoading()
    if (typeof uni.saveFile === 'function') {
      uni.saveFile({
        tempFilePath: filePath,
        success: () => toast.showSuccessToast('附件已保存'),
        fail: () => typeof uni.openDocument === 'function' && uni.openDocument({ filePath, showMenu: true })
      })
      return
    }
    if (typeof uni.openDocument === 'function') uni.openDocument({ filePath, showMenu: true })
    // #endif
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '附件下载失败')
  }
}

function displayText(value, fallback = '-') {
  const text = value == null ? '' : String(value).trim()
  return text || fallback
}

function rowKey(item, index) {
  return item.id || item.contractNo || index
}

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
.list-head { position:relative; width:100%; margin-top:20rpx; display:flex; align-items:flex-end; justify-content:flex-start; box-sizing:border-box; }
.list-head > view:first-child { flex:1; min-width:0; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.head-actions { margin-left:auto; display:flex; align-items:center; flex-shrink:0; }
.head-btn { height:58rpx; margin:0 0 0 10rpx; padding:0 18rpx; border-radius:18rpx; border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; font-size:24rpx; font-weight:900; line-height:58rpx; }
.contract-list { padding:18rpx 24rpx 0; }
.contract-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.contract-head { display:flex; align-items:center; }
.select-dot { width:42rpx; height:42rpx; margin:0 14rpx 0 0; padding:0; border-radius:50%; border:2rpx solid #cbd5e1; background:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.select-dot.active { border-color:#2563eb; background:#2563eb; }
.contract-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.contract-icon text { color:#2563eb; font-size:25rpx; font-weight:900; }
.contract-main { flex:1; min-width:0; }
.contract-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.contract-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:86rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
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
.attachment-info-item { border-color:#bfdbfe; background:#eff6ff; }
.attachment-count-btn { min-width:0; height:auto; margin:6rpx 0 0; padding:0; border:0; background:transparent; color:#2563eb; font-size:23rpx; font-weight:900; line-height:1.4; text-align:left; }
.attachment-count-btn::after { display:none; }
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
/* #ifdef APP-PLUS */
.list-head.has-actions { min-height:58rpx; }
.list-head.has-actions > view:first-child { padding-right:300rpx; }
.list-head.has-actions .head-actions { position:absolute; right:0; bottom:0; margin-left:0; }
/* #endif */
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
.import-icon.red { background:#fef2f2; }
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
.attachment-detail-item { padding:18rpx; }
.attachment-detail-item > text:first-child { margin-bottom:12rpx; }
.attachment-empty { color:#94a3b8 !important; font-weight:500 !important; }
.attachment-panel { height:72vh; display:flex; flex-direction:column; }
.attachment-scroll { flex:1; min-height:0; margin-top:20rpx; }
.attachment-list { padding-bottom:24rpx; }
.attachment-list.compact { padding-bottom:0; }
.attachment-row { min-height:104rpx; margin-bottom:14rpx; padding:16rpx; border:2rpx solid #e2e8f0; border-radius:14rpx; background:#f8fafc; display:flex; align-items:center; box-sizing:border-box; }
.attachment-list.compact .attachment-row { margin-bottom:10rpx; background:#fff; }
.attachment-file { flex:1; min-width:0; display:flex; align-items:center; }
.attachment-file-main { flex:1; min-width:0; margin-left:10rpx; }
.attachment-name { display:block !important; min-width:0; margin:0 0 0 10rpx !important; color:#0f172a !important; font-size:24rpx !important; font-weight:800 !important; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.attachment-file-main .attachment-name { margin-left:0 !important; }
.attachment-index { display:block; margin-top:6rpx; color:#94a3b8; font-size:20rpx; }
.attachment-actions { margin-left:12rpx; display:flex; align-items:center; flex-shrink:0; }
.attachment-action { min-width:78rpx; height:52rpx; margin:0 0 0 8rpx; padding:0 12rpx; border-radius:14rpx; font-size:22rpx; font-weight:900; line-height:52rpx; }
.attachment-action.preview { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.attachment-action.download { border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; }
/* Keep z-paging inside the usable viewport on native and mini-program shells. */
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
