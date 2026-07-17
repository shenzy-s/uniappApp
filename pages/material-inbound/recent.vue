<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryInboundList"
    >
      <template #top>
        <view class="top-panel">
          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.inboundNo"
              class="search-bar"
              radius="18"
              placeholder="搜索入库单号"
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
              <text class="section-title">入库确认</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
          <scroll-view class="action-strip" scroll-x>
            <view class="action-row">
              <button v-if="canAdd" class="toolbar-btn primary" @click="createInbound('normal')">
                <uni-icons type="plusempty" size="16" color="#ffffff" />
                <text>新增</text>
              </button>
              <button v-if="canAdd" class="toolbar-btn" @click="createInbound('supplier')">
                <uni-icons type="plusempty" size="16" color="#2f7df6" />
                <text>供应商入库</text>
              </button>
              <button v-if="canAdd" class="toolbar-btn warning" @click="createInbound('deliveryModify')">
                <uni-icons type="compose" size="16" color="#d97706" />
                <text>修改发货单</text>
              </button>
              <button v-if="canAdd" class="toolbar-btn" @click="createInbound('processor')">
                <uni-icons type="plusempty" size="16" color="#2f7df6" />
                <text>加工商入库</text>
              </button>
            </view>
          </scroll-view>
        </view>
      </template>

      <view v-if="loaded && rows.length === 0" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无入库记录</text>
        <text class="empty-desc">请调整入库单号、状态或检验结果后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="record-list">
        <view
          v-for="(item, index) in rows"
          :key="recordKey(item, index)"
          class="record-card"
        >
          <view class="record-head">
            <view class="record-main">
              <text class="record-title">{{ textOf(item.inboundNo) }}</text>
              <text class="record-subtitle">{{ textOf(item.partnerName, '未维护供应商') }}</text>
            </view>
            <uni-tag
              :text="statusText(item.status)"
              :type="statusTagType(item.status)"
              size="small"
              :circle="true"
            />
          </view>

          <view class="tag-row">
            <uni-tag
              :text="inboundTypeText(item.inboundType)"
              :type="Number(item.inboundType) === 1 ? 'primary' : 'default'"
              size="small"
              :circle="true"
            />
            <uni-tag
              :text="inspectResultText(item.inspectResult)"
              :type="inspectTagType(item.inspectResult)"
              size="small"
              :circle="true"
            />
            <uni-tag
              :text="textOf(item.assignmentStatusLabel, '未分配')"
              :type="assignmentTagType(item.assignmentStatus)"
              size="small"
              :circle="true"
            />
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ numText(item.totalQuantity, 3) }}</text>
              <text class="metric-label">数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ money(item.totalAmount, false) }}</text>
              <text class="metric-label">金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ textOf(item.warehouse) }}</text>
              <text class="metric-label">仓库</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">采购订单</text>
              <text class="info-value">{{ textOf(item.orderNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">模具号</text>
              <text class="info-value">{{ textOf(item.moldNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">入库日期</text>
              <text class="info-value">{{ dateText(item.inboundDate) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">发货单</text>
              <text class="info-value">{{ textOf(item.deliveryNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">检验人</text>
              <text class="info-value">{{ textOf(item.inspectorName) }}</text>
            </view>
          </view>

          <text v-if="has(item.detailSummary)" class="record-remark">{{ trim(item.detailSummary) }}</text>
          <text v-if="has(item.remark)" class="record-remark">{{ trim(item.remark) }}</text>
          <view class="record-actions">
            <button v-if="Number(item.status) === 0 && canEdit" class="edit-btn" @click="editInbound(item)">修改</button>
            <button class="detail-btn" @click="openDetail(item)">查看详情</button>
            <button v-if="Number(item.status) === 0 && canConfirm" class="confirm-btn" :disabled="confirmingId === item.id" @click="confirmInbound(item)">
              {{ confirmingId === item.id ? '确认中...' : '确认实物入库' }}
            </button>
            <button v-if="Number(item.status) === 0 && canDelete" class="delete-btn" :disabled="deletingId === item.id" @click="deleteInbound(item)">
              {{ deletingId === item.id ? '删除中...' : '删除' }}
            </button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选入库记录</text>
            <text class="popup-subtitle">同步电脑端入库确认列表筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">供应商</text>
          <uni-data-select
            v-model="queryForm.partnerId"
            :localdata="supplierOptions"
            placeholder="请选择供应商"
          />
        </view>

        <view class="field-block">
          <text class="label">模具号</text>
          <uni-easyinput
            v-model="queryForm.moldNo"
            placeholder="请输入模具号"
            :input-border="false"
            :styles="inputStyles"
          />
        </view>

        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox
            v-model="queryForm.status"
            mode="button"
            :localdata="statusOptions"
            selected-color="#2f7df6"
            @change="onStatusChange"
          />
        </view>

        <view class="field-block">
          <text class="label">检验结果</text>
          <uni-data-checkbox
            v-model="queryForm.inspectResult"
            mode="button"
            :localdata="inspectOptions"
            selected-color="#2f7df6"
            @change="onInspectChange"
          />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view><text class="popup-title">入库单详情</text><text class="popup-subtitle">{{ textOf(detail.inboundNo) }}</text></view>
          <button class="popup-close" @click="detailPopup?.close?.()"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="detail-summary">
          <view class="info-item"><text class="info-label">供应商</text><text class="info-value">{{ textOf(detail.partnerName) }}</text></view>
          <view class="info-item"><text class="info-label">采购订单</text><text class="info-value">{{ textOf(detail.orderNo) }}</text></view>
          <view class="info-item"><text class="info-label">模具号</text><text class="info-value">{{ textOf(detail.moldNo) }}</text></view>
          <view class="info-item"><text class="info-label">入库类型</text><text class="info-value">{{ inboundTypeText(detail.inboundType) }}</text></view>
          <view class="info-item"><text class="info-label">仓库</text><text class="info-value">{{ textOf(detail.warehouse) }}</text></view>
          <view class="info-item"><text class="info-label">入库日期</text><text class="info-value">{{ dateText(detail.inboundDate) }}</text></view>
          <view class="info-item"><text class="info-label">归属/分配</text><text class="info-value">{{ textOf(detail.assignmentStatusLabel) }}</text></view>
          <view class="info-item"><text class="info-label">检验结果</text><text class="info-value">{{ inspectResultText(detail.inspectResult) }}</text></view>
          <view class="info-item full-span"><text class="info-label">备注</text><text class="info-value">{{ textOf(detail.remark) }}</text></view>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view v-for="(line, index) in detail.detailList" :key="line.id || index" class="detail-line">
            <view class="detail-line-head">
              <text>{{ textOf(line.materialName || line.partName, '入库明细') }}</text>
              <text>{{ numText(line.inboundQuantity ?? line.quantity, 3) }} {{ textOf(line.unit, '') }}</text>
            </view>
            <view class="detail-line-grid">
              <view class="line-field"><text>序号</text><text>{{ index + 1 }}</text></view>
              <view class="line-field"><text>退货</text><text>{{ returnQtyText(line) }}</text></view>
              <view class="line-field"><text>退补</text><text>{{ replacementQtyText(line) }}</text></view>
              <view class="line-field"><text>来源</text><text>{{ sourceText(line) }}</text></view>
              <view class="line-field"><text>发货单号</text><text>{{ textOf(line.deliveryNo || line.delivery_no) }}</text></view>
              <view class="line-field"><text>采购单号</text><text>{{ textOf(line.orderNo || line.order_no) }}</text></view>
              <view class="line-field"><text>物料编号</text><text>{{ textOf(line.materialNo || line.material_no || line.partNo || line.part_no) }}</text></view>
              <view class="line-field"><text>材质</text><text>{{ textOf(line.materialMark || line.material_mark) }}</text></view>
              <view class="line-field"><text>模具号</text><text>{{ textOf(line.moldNo || line.mold_no) }}</text></view>
              <view class="line-field"><text>归属/分配</text><text>{{ textOf(line.assignmentStatusLabel || line.assignment_status_label) }}</text></view>
              <view class="line-field"><text>备注</text><text>{{ textOf(line.remark) }}</text></view>
            </view>
          </view>
          <view v-if="!detail.detailList?.length" class="empty-desc">暂无入库明细</view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../../constants/app'
import { materialIOApi } from '../../api/warehouse/materialIO'
import { useToast } from '../../hooks/useToast'
import { authGuard, hasAnyPermission } from '../../router/guard'

const PAGE_SIZE = 20
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const filterVisible = ref(false)
const loaded = ref(false)
const loading = ref(false)
const rows = ref([])
const allRows = ref([])
const supplierOptions = ref([])
const totalCount = ref(0)
const confirmingId = ref(null)
const deletingId = ref(null)
const detail = reactive({ detailList: [] })
const canAdd = computed(() => hasAnyPermission(['material:inbound:add']))
const canEdit = computed(() => hasAnyPermission(['material:inbound:edit']))
const canConfirm = computed(() => hasAnyPermission(['material:inbound:edit']))
const canDelete = computed(() => hasAnyPermission(['material:inbound:remove']))

const queryForm = reactive({
  inboundNo: '',
  partnerId: '',
  moldNo: '',
  status: '',
  inspectResult: ''
})

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const statusOptions = [
  { text: '全部', value: '' },
  { text: '待入库', value: 0 },
  { text: '已入库', value: 1 },
  { text: '已取消', value: 2 }
]

const inspectOptions = [
  { text: '全部', value: '' },
  { text: '待检', value: 0 },
  { text: '合格', value: 1 },
  { text: '不合格', value: 2 }
]

const inboundTypeOptions = [
  { text: '采购入库', value: 1 },
  { text: '退货入库', value: 2 },
  { text: '其他入库', value: 3 }
]

const activeFilterCount = computed(() => {
  let count = 0
  if (trim(queryForm.inboundNo)) count += 1
  if (queryForm.partnerId !== '') count += 1
  if (trim(queryForm.moldNo)) count += 1
  if (queryForm.status !== '') count += 1
  if (queryForm.inspectResult !== '') count += 1
  return count
})

const filterButtonText = computed(() => activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选')
const activeStatusLabel = computed(() => optionText(statusOptions, queryForm.status, '全部'))
const activeInspectLabel = computed(() => optionText(inspectOptions, queryForm.inspectResult, '全部'))
const listTipText = computed(() => {
  const total = totalCount.value || rows.value.length
  return `共 ${total} 条，状态：${activeStatusLabel.value}，检验：${activeInspectLabel.value}`
})

function trim(value) {
  return value == null ? '' : String(value).trim()
}

function has(value) {
  return trim(value).length > 0
}

function textOf(value, fallback = '-') {
  return has(value) ? trim(value) : fallback
}

function firstValue(...values) {
  return values.find((value) => value !== undefined && value !== null && value !== '')
}

function optionText(options, value, fallback = '-') {
  if (value === '') return fallback
  return options.find((item) => Number(item.value) === Number(value))?.text || fallback
}

function num(value) {
  const parsed = Number(value ?? 0)
  return Number.isNaN(parsed) ? 0 : parsed
}

function numText(value, precision = 2) {
  return num(value).toFixed(precision).replace(/\.?0+$/, '') || '0'
}

function money(value, withCurrency = true) {
  const text = numText(value, 2)
  return withCurrency ? `CNY ${text}` : text
}

function dateText(value) {
  const text = trim(value).replace('T', ' ')
  return text ? text.slice(0, 10) : '-'
}

function returnQtyText(line = {}) {
  const value = firstValue(line.returnQuantity, line.return_quantity, line.returnQty, line.return_qty)
  return value === undefined ? '-' : numText(value, 3)
}

function replacementQtyText(line = {}) {
  const value = firstValue(line.replacementQuantity, line.replacement_quantity, line.replacementQty, line.replacement_qty)
  return value === undefined ? '-' : numText(value, 3)
}

function sourceText(line = {}) {
  if (line.processorDeliveryId || line.processor_delivery_id) return '加工商发货'
  if (line.supplierDeliveryId || line.supplier_delivery_id) return '供应商发货'
  if (line.orderDetailId || line.order_detail_id) return '采购订单'
  return textOf(line.sourceType || line.source_type)
}

function normalizeRow(source = {}) {
  const detailList = Array.isArray(source.detailList ?? source.detail_list) ? (source.detailList ?? source.detail_list) : []
  const supplierDeliveryIds = [...new Set(detailList.map((item) => item.supplierDeliveryId ?? item.supplier_delivery_id).filter((item) => item != null))]
  const supplierDeliveryNos = [...new Set(detailList.map((item) => item.deliveryNo ?? item.delivery_no).filter((item) => has(item)))]
  return {
    id: source.id,
    inboundNo: source.inboundNo ?? source.inbound_no ?? source.recordNo,
    orderNo: source.orderNo ?? source.order_no ?? source.purchaseOrderNo ?? source.purchase_order_no,
    moldNo: source.moldNo ?? source.mold_no,
    deliveryId: supplierDeliveryIds.length === 1 ? supplierDeliveryIds[0] : source.deliveryId ?? source.delivery_id,
    deliveryNo: supplierDeliveryNos.length === 1 ? supplierDeliveryNos[0] : source.deliveryNo ?? source.delivery_no,
    partnerId: source.partnerId ?? source.partner_id,
    partnerName: source.partnerName ?? source.partner_name ?? source.supplierName ?? source.supplier_name ?? source.partnerId ?? source.partner_id,
    inboundType: source.inboundType ?? source.inbound_type ?? 1,
    totalQuantity: source.totalQuantity ?? source.total_quantity ?? 0,
    totalAmount: source.totalAmount ?? source.total_amount ?? 0,
    status: source.status,
    assignmentStatus: source.assignmentStatus ?? source.assignment_status,
    assignmentStatusLabel: source.assignmentStatusLabel ?? source.assignment_status_label,
    inboundDate: source.inboundDate ?? source.inbound_date ?? source.recordDate,
    warehouse: source.warehouse ?? source.warehouseName ?? source.warehouse_name ?? source.inboundWarehouse ?? source.inbound_warehouse,
    inspectorName: source.inspectorName ?? source.inspector_name,
    inspectResult: source.inspectResult ?? source.inspect_result,
    remark: source.remark,
    detailSummary: source.detailSummary ?? source.detail_summary
  }
}

function inboundTypeText(value) {
  return optionText(inboundTypeOptions, value, '其他入库')
}

function statusText(value) {
  return optionText(statusOptions, value, '未知状态')
}

function inspectResultText(value) {
  return optionText(inspectOptions, value, '未设置')
}

function statusTagType(value) {
  const status = Number(value)
  if (status === 1) return 'success'
  if (status === 2) return 'error'
  return 'warning'
}

function inspectTagType(value) {
  const result = Number(value)
  if (result === 1) return 'success'
  if (result === 2) return 'error'
  return 'default'
}

function assignmentTagType(value) {
  const status = Number(value)
  if (status === 2) return 'success'
  if (status === 1) return 'warning'
  return 'default'
}

function recordKey(item, index) {
  return item?.id || item?.inboundNo || String(index)
}

async function loadSupplierOptions() {
  if (supplierOptions.value.length) return
  const res = await materialIOApi.listProcureSuppliers('', 1000)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载供应商失败')
    return
  }
  supplierOptions.value = (Array.isArray(res.data) ? res.data : []).map((item) => {
    const value = item.id ?? item.partnerId ?? item.partner_id
    const text = item.partnerName ?? item.partner_name ?? item.supplierName ?? item.supplier_name ?? item.name
    return { value, text: textOf(text, String(value || '')) }
  }).filter((item) => item.value !== undefined && item.value !== null && item.text)
}

async function openFilter() {
  await loadSupplierOptions()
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

function onStatusChange(event) {
  queryForm.status = event?.detail?.value ?? queryForm.status
}

function onInspectChange(event) {
  queryForm.inspectResult = event?.detail?.value ?? queryForm.inspectResult
}

function filterInboundRows(list) {
  const keyword = trim(queryForm.inboundNo).toLowerCase()
  const moldNo = trim(queryForm.moldNo).toLowerCase()
  return list.filter((item) => {
    const matchKeyword = !keyword || trim(item.inboundNo).toLowerCase().includes(keyword)
    const matchMold = !moldNo || trim(item.moldNo).toLowerCase().includes(moldNo)
    const matchPartner = queryForm.partnerId === '' || String(item.partnerId || '') === String(queryForm.partnerId)
    const matchStatus = queryForm.status === '' || Number(item.status) === Number(queryForm.status)
    const matchInspect = queryForm.inspectResult === '' || Number(item.inspectResult) === Number(queryForm.inspectResult)
    return matchKeyword && matchMold && matchPartner && matchStatus && matchInspect
  })
}

async function queryInboundList(pageNo = 1, pageSize = PAGE_SIZE) {
  loading.value = true
  try {
    const res = await materialIOApi.listInboundConfirmations({
      pageNum: pageNo,
      pageSize,
      inboundNo: trim(queryForm.inboundNo) || undefined,
      partnerId: queryForm.partnerId === '' ? undefined : queryForm.partnerId,
      moldNo: trim(queryForm.moldNo) || undefined,
      status: queryForm.status === '' ? undefined : queryForm.status,
      inspectResult: queryForm.inspectResult === '' ? undefined : queryForm.inspectResult
    })
    if (res.code !== API_CODE_SUCCESS) {
      completePagingError(res.message || '加载入库记录失败')
      toast.showErrorToast(res.message || '加载入库记录失败')
      return
    }
    const pageRows = (Array.isArray(res.rows) ? res.rows : []).map((item) => normalizeRow(item))
    allRows.value = pageRows
    totalCount.value = Number(res.total ?? pageRows.length)
    loaded.value = true
    completePaging(pageRows, totalCount.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载入库记录失败')
    toast.showErrorToast(error?.message || '加载入库记录失败')
  } finally {
    loading.value = false
  }
}

async function openDetail(row) {
  const res = await materialIOApi.getInboundConfirmation(row.id)
  if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '加载入库详情失败')
  Object.assign(detail, normalizeRow(res.data), res.data, { detailList: res.data?.detailList ?? res.data?.detail_list ?? [] })
  detailPopup.value?.open?.('bottom')
}

function createInbound(mode = 'normal') {
  if (mode === 'deliveryModify') {
    toast.showToast('移动端修改发货单表单待接入，请先在电脑端处理')
    return
  }
  if (mode === 'processor') {
    toast.showToast('移动端加工商入库表单待接入，请先在电脑端处理')
    return
  }
  uni.navigateTo({ url: `/pages/material-inbound/index?entry=${encodeURIComponent(mode)}` })
}

function editInbound(row = {}) {
  if (!row.id) return
  uni.navigateTo({ url: `/pages/material-inbound/index?mode=edit&inboundId=${encodeURIComponent(row.id)}` })
}

function confirmInbound(row) {
  uni.showModal({
    title: '确认实物入库',
    content: `确认入库单 ${textOf(row.inboundNo)} 已完成实物入库？`,
    confirmText: '确认入库',
    success: async ({ confirm }) => {
      if (!confirm) return
      confirmingId.value = row.id
      const res = await materialIOApi.confirmInbound(row.id)
      confirmingId.value = null
      if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '确认实物入库失败')
      toast.showSuccessToast(res.message || '确认成功')
      refreshList()
    }
  })
}

function completePaging(list, total, pageSize) {
  rows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, total)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function deleteInbound(row) {
  if (!row.id) return
  uni.showModal({
    title: '删除入库确认',
    content: `确认删除入库单 ${textOf(row.inboundNo)} 吗？删除后不可恢复。`,
    confirmText: '删除',
    confirmColor: '#dc2626',
    success: async ({ confirm }) => {
      if (!confirm) return
      deletingId.value = row.id
      const res = await materialIOApi.deleteInbound(row.id)
      deletingId.value = null
      if (res.code !== API_CODE_SUCCESS) return toast.showErrorToast(res.message || '删除入库确认失败')
      toast.showSuccessToast(res.message || '删除成功')
      refreshList()
    }
  })
}

function completePagingError(message) {
  rows.value = []
  allRows.value = []
  totalCount.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryInboundList()
}

function handleSearch() {
  closeFilter()
  refreshList()
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function resetFilter() {
  queryForm.inboundNo = ''
  queryForm.partnerId = ''
  queryForm.moldNo = ''
  queryForm.status = ''
  queryForm.inspectResult = ''
  closeFilter()
  refreshList()
}

onLoad(async () => {
  const passed = await authGuard(['material:inbound:list', 'supplier:inbound:list'])
  if (!passed) return
  await nextTick()
  refreshList()
})

onShow(() => {
  if (loaded.value) refreshList()
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: #f4f7fb;
}
.page-paging {
  height: 100%;
}
.top-panel {
  padding: 20rpx 24rpx 10rpx;
}
.query-toolbar,
.record-head,
.tag-row,
.filter-actions,
.popup-head {
  display: flex;
}
.query-toolbar {
  align-items: center;
  gap: 14rpx;
}
.search-bar {
  flex: 1;
  min-width: 0;
  padding: 0 !important;
}
.search-bar :deep(.uni-searchbar) {
  padding: 0 !important;
}
.search-bar :deep(.uni-searchbar__box) {
  height: 76rpx;
  border: 2rpx solid #dbe5f1;
  box-sizing: border-box;
}
.filter-btn,
.popup-close,
.ghost-btn,
.primary-btn {
  margin: 0;
  padding: 0;
  border: 0;
}
.filter-btn {
  width: 148rpx;
  height: 76rpx;
  border-radius: 18rpx;
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
}
.filter-btn.active {
  background: #eff6ff;
  border-color: #93c5fd;
  color: #2f7df6;
}
.list-head {
  margin-top: 18rpx;
  padding: 0 2rpx;
}
.action-strip {
  width: 100%;
  margin-top: 16rpx;
  height: 76rpx;
  white-space: nowrap;
}
.action-row {
  display: inline-flex;
  gap: 12rpx;
  height: 76rpx;
  padding-right: 4rpx;
  align-items: center;
}
.toolbar-btn {
  min-width: 148rpx;
  height: 68rpx;
  margin: 0;
  padding: 0 20rpx;
  border-radius: 14rpx;
  border: 2rpx solid #bfdbfe;
  background: #eff6ff;
  color: #2f7df6;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 24rpx;
  line-height: 1;
  font-weight: 800;
  white-space: nowrap;
  vertical-align: top;
  overflow: hidden;
}
.toolbar-btn text {
  display: inline-block;
  line-height: 1;
  white-space: nowrap;
}
.toolbar-btn.primary {
  background: #2f7df6;
  border-color: #2f7df6;
  color: #ffffff;
}
.toolbar-btn.warning {
  background: #fff7ed;
  border-color: #fed7aa;
  color: #d97706;
}
.section-title {
  display: block;
  font-size: 32rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #0f172a;
}
.section-tip,
.record-subtitle,
.empty-desc,
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.record-list {
  padding: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.record-card,
.state-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.record-card {
  padding: 22rpx;
}
.record-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}
.record-main {
  flex: 1;
  min-width: 0;
}
.record-title,
.popup-title,
.empty-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.tag-row {
  flex-wrap: wrap;
  gap: 10rpx;
  margin-top: 16rpx;
}
.metric-grid {
  margin-top: 18rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
}
.metric-item,
.info-item {
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.metric-item {
  min-height: 92rpx;
  padding: 12rpx 6rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.metric-value {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 27rpx;
  line-height: 1.15;
  font-weight: 800;
  color: #0f172a;
}
.metric-label,
.info-label {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: #64748b;
}
.info-grid {
  margin-top: 12rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.info-item {
  min-height: 82rpx;
  padding: 12rpx 14rpx;
}
.info-label {
  margin-top: 0;
}
.info-value {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.4;
  color: #0f172a;
  word-break: break-all;
}
.record-remark {
  display: block;
  margin-top: 14rpx;
  padding: 14rpx 16rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  font-size: 23rpx;
  line-height: 1.5;
  color: #64748b;
}
.record-actions { display: flex; flex-wrap: wrap; gap: 14rpx; margin-top: 18rpx; }
.detail-btn, .confirm-btn, .edit-btn, .delete-btn { flex: 1 1 46%; min-width: 0; height: 72rpx; margin: 0; border-radius: 14rpx; font-size: 25rpx; font-weight: 700; line-height: 72rpx; }
.detail-btn { background: #f8fafc; color: #334155; border: 2rpx solid #dbe5f1; }
.edit-btn { background: #fff7ed; color: #d97706; border: 2rpx solid #fed7aa; }
.confirm-btn { background: #2f7df6; color: #fff; border: 2rpx solid #2f7df6; }
.delete-btn { background: #fef2f2; color: #dc2626; border: 2rpx solid #fecaca; }
.detail-panel { max-height: 82vh; }
.detail-summary { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; margin-top: 22rpx; }
.full-span { grid-column: 1 / -1; }
.detail-scroll { max-height: 48vh; margin-top: 18rpx; }
.detail-line { padding: 18rpx 4rpx; border-bottom: 2rpx solid #edf2f7; }
.detail-line-head { display: flex; justify-content: space-between; gap: 16rpx; font-size: 25rpx; font-weight: 700; color: #0f172a; }
.detail-line-sub { display: block; margin-top: 8rpx; font-size: 22rpx; color: #64748b; }
.detail-line-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; margin-top: 12rpx; }
.line-field { min-width: 0; padding: 12rpx; border-radius: 14rpx; background: #f8fafc; border: 2rpx solid #edf2f7; }
.line-field text:first-child { display: block; font-size: 21rpx; color: #64748b; }
.line-field text:last-child { display: block; margin-top: 6rpx; font-size: 23rpx; font-weight: 700; color: #0f172a; word-break: break-all; }
.state-card {
  margin: 16rpx 24rpx 0;
  min-height: 240rpx;
  padding: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 14rpx;
}
.reload-btn {
  width: 180rpx;
  height: 70rpx;
}
.page-bottom-space {
  height: 40rpx;
}
.popup-panel {
  padding: 28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  border-radius: 28rpx 28rpx 0 0;
}
.popup-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}
.popup-close {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}
.field-block {
  margin-top: 24rpx;
}
.label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
}
.filter-actions {
  gap: 16rpx;
  margin-top: 30rpx;
}
.ghost-btn,
.primary-btn {
  min-height: 78rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 27rpx;
  font-weight: 800;
}
.ghost-btn {
  background: #f8fafc;
  color: #475569;
  border: 2rpx solid #dbe5f1;
}
.primary-btn {
  background: #2f7df6;
  color: #ffffff;
}
.action-btn {
  flex: 1;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.query-toolbar {
  gap: 0;
}

.query-toolbar > * + * {
  margin-left: 14rpx;
}

.filter-btn {
  gap: 0;
}

.filter-btn > * + * {
  margin-left: 8rpx;
}

.record-list {
  gap: 0;
}

.record-list > * + * {
  margin-top: 16rpx;
}

.record-head {
  gap: 0;
}

.record-head > * + * {
  margin-left: 16rpx;
}

.tag-row {
  gap: 0;
}

.tag-row > * {
  margin-right: 10rpx;
}

.tag-row > * {
  margin-bottom: 10rpx;
}

.metric-grid {
  gap: 0;
}

.metric-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 10rpx;
}

.metric-grid > *:nth-child(n + 4) {
  margin-top: 10rpx;
}

.info-grid {
  gap: 0;
}

.info-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 10rpx;
}

.info-grid > *:nth-child(n + 3) {
  margin-top: 10rpx;
}

.state-card {
  gap: 0;
}

.state-card > * + * {
  margin-top: 14rpx;
}

.popup-head {
  gap: 0;
}

.popup-head > * + * {
  margin-left: 18rpx;
}

.filter-actions {
  gap: 0;
}

.filter-actions > * + * {
  margin-left: 16rpx;
}
/* #endif */
</style>
