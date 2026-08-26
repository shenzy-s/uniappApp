<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="deliveryRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">物料商发货</text>
              <text class="page-subtitle">同步采购管理物料商发货，查看到货、入库、退回和异常进度</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || deliveryRows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.deliveryNo"
              class="search-bar"
              radius="18"
              placeholder="搜索发货单号"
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
              <text class="section-title">发货列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !deliveryRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无发货单</text>
        <text class="empty-desc">请调整发货单号、供应商或状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="delivery-list">
        <view v-for="(item, index) in deliveryRows" :key="rowKey(item, index)" class="delivery-card">
          <view class="delivery-head" @click="openDetail(item)">
            <view class="delivery-main">
              <text class="delivery-title">{{ displayText(item.deliveryNo) }}</text>
              <text class="delivery-subtitle">{{ displayText(item.partnerName, '未关联供应商') }} · {{ receiveModeText(item.receiveMode) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid" @click="openDetail(item)">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.deliveryQty) }}</text>
              <text class="metric-label">发货数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.arrivalConfirmedQty) }}</text>
              <text class="metric-label">已到货</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.pendingInboundQty) }}</text>
              <text class="metric-label">待入库</text>
            </view>
          </view>

          <view class="info-grid" @click="openDetail(item)">
            <view class="info-item">
              <text class="info-label">采购单</text>
              <text class="info-value">{{ displayText(item.purchaseOrderNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">模具号</text>
              <text class="info-value">{{ displayText(item.moldNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">发货时间</text>
              <text class="info-value">{{ dateText(item.deliveryTime, true) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">预计到货</text>
              <text class="info-value">{{ dateText(item.expectedArrivalTime) }}</text>
            </view>
          </view>

          <view v-if="hasText(item.pendingModifySummary)" class="warning-box">
            <text>{{ trimText(item.pendingModifySummary) }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.logisticsNo, '暂无物流单号') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click="openDetail(item)">详情</button>
              <button v-if="canCancel(item)" class="warning-btn mini-btn" :disabled="actionLoading" @click="openConfirm('cancel', item)">取消</button>
              <button v-if="canDelete(item)" class="danger-btn mini-btn" :disabled="actionLoading" @click="openConfirm('delete', item)">删除</button>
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
            <text class="popup-title">筛选发货单</text>
            <text class="popup-subtitle">按发货状态和收货方式查询</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">发货状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">收货方式</text>
          <uni-data-checkbox v-model="queryForm.receiveMode" mode="button" :localdata="receiveModeOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">供应商</text>
          <uni-easyinput
            v-model="queryForm.partnerName"
            placeholder="输入供应商名称"
            :input-border="false"
            :styles="inputStyles"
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
          <view v-if="detailLoading" class="detail-loading">加载发货详情中...</view>
          <template v-else>
            <view class="detail-section">
              <view class="detail-grid">
                <view class="detail-item">
                  <text>发货单</text>
                  <text>{{ displayText(detail.deliveryNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>供应商</text>
                  <text>{{ displayText(detail.partnerName) }}</text>
                </view>
                <view class="detail-item">
                  <text>物流单号</text>
                  <text>{{ displayText(detail.logisticsNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>状态</text>
                  <text>{{ statusText(detail.status) }}</text>
                </view>
                <view class="detail-item">
                  <text>收货点</text>
                  <text>{{ displayText(detail.receiveSiteName || detail.receiverPartnerName) }}</text>
                </view>
                <view class="detail-item">
                  <text>收货地址</text>
                  <text>{{ displayText(detail.receiverAddress) }}</text>
                </view>
              </view>
              <view v-if="hasText(detail.remark)" class="remark-box">
                <text>{{ trimText(detail.remark) }}</text>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">发货明细</text>
                <text class="section-count">{{ detail.details.length }} 条</text>
              </view>
              <view v-if="!detail.details.length" class="mini-empty">暂无发货明细</view>
              <view v-for="item in detail.details" :key="detailKey(item)" class="material-card">
                <view class="material-head">
                  <view class="material-main">
                    <text class="material-title">{{ displayText(item.materialName) }}</text>
                    <text class="material-subtitle">{{ displayText(item.purchaseOrderNo) }} · {{ displayText(item.materialNo || item.partNo) }}</text>
                  </view>
                </view>
                <view class="material-meta">
                  <text>规格 {{ displayText(item.specification) }}</text>
                  <text>发货 {{ numberText(item.deliveryQty) }}</text>
                  <text>到货 {{ numberText(item.arrivalConfirmedQty) }}</text>
                  <text>异常 {{ numberText(item.arrivalExceptionQty) }}</text>
                  <text>入库 {{ numberText(item.receivedQty) }}</text>
                  <text>退回 {{ numberText(item.returnQty) }}</text>
                </view>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">异常记录</text>
                <text class="section-count">{{ detail.exceptions.length }} 条</text>
              </view>
              <view v-if="!detail.exceptions.length" class="mini-empty">当前没有异常记录</view>
              <view v-for="item in detail.exceptions" :key="exceptionKey(item)" class="material-card warning-card">
                <text class="material-title">{{ displayText(item.materialName) }}</text>
                <text class="material-subtitle">{{ exceptionTypeText(item.exceptionType) }} · {{ processStatusText(item.processStatus) }}</text>
                <view class="material-meta">
                  <text>数量 {{ numberText(item.exceptionQty) }}</text>
                  <text>{{ dateText(item.createdAt, true) }}</text>
                </view>
                <text class="exception-remark">{{ displayText(item.remark, '无异常说明') }}</text>
              </view>
            </view>
          </template>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="confirmPopup" type="center" background-color="transparent" :is-mask-click="!actionLoading">
      <view class="confirm-dialog">
        <view :class="pendingAction.type === 'delete' ? 'confirm-icon danger' : 'confirm-icon warning'">
          <uni-icons :type="pendingAction.type === 'delete' ? 'trash' : 'info'" size="24" :color="pendingAction.type === 'delete' ? '#dc2626' : '#ea580c'" />
        </view>
        <view class="confirm-body">
          <text class="confirm-title">{{ pendingAction.type === 'delete' ? '删除发货单' : '取消发货单' }}</text>
          <text class="confirm-desc">{{ pendingAction.type === 'delete' ? '删除后发货单将从列表移除，操作不可恢复。' : '取消后发货单状态会变为已取消，后续不能继续到货入库。' }}</text>
          <view class="confirm-target">
            <text class="confirm-target-label">发货单号</text>
            <text class="confirm-target-value">{{ displayText(pendingAction.item?.deliveryNo) }}</text>
          </view>
        </view>
        <view class="confirm-actions">
          <button class="confirm-cancel-btn" :disabled="actionLoading" @click="closeConfirm">再想想</button>
          <button :class="pendingAction.type === 'delete' ? 'confirm-danger-btn' : 'confirm-warning-btn'" :disabled="actionLoading" @click="submitConfirm">
            {{ actionLoading ? '处理中...' : '确认' }}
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
import { purchaseSupplierDeliveryApi } from '../api/purchase/supplierDelivery'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['purchase:supplierDelivery:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const confirmPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const actionLoading = ref(false)
const deliveryRows = ref([])
const total = ref(0)

const queryForm = reactive({
  deliveryNo: '',
  partnerName: '',
  status: '',
  receiveMode: '',
})

const detail = reactive({
  id: null,
  deliveryNo: '',
  details: [],
  exceptions: [],
})

const pendingAction = reactive({
  type: '',
  item: null,
})

const statusOptions = [
  { text: '全部', value: '' },
  { text: '已发货', value: 'shipping' },
  { text: '部分收货', value: 'partial_received' },
  { text: '收货完成', value: 'received' },
  { text: '已取消', value: 'cancelled' },
]

const receiveModeOptions = [
  { text: '全部', value: '' },
  { text: '本厂收货', value: 'company_warehouse' },
  { text: '委外直发', value: 'direct_to_outsource' },
]

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a'
}

const activeStatusLabel = computed(() => statusOptions.find((item) => item.value === queryForm.status)?.text || '全部')
const activeFilterCount = computed(() => {
  let count = 0
  if (hasText(queryForm.deliveryNo)) count += 1
  if (hasText(queryForm.partnerName)) count += 1
  if (hasText(queryForm.status)) count += 1
  if (hasText(queryForm.receiveMode)) count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || deliveryRows.value.length} 条，状态：${activeStatusLabel.value}`)
const detailTitle = computed(() => displayText(detail.deliveryNo, '发货详情'))
const detailSubtitle = computed(() => `${displayText(detail.partnerName, '供应商')} · ${statusText(detail.status)}`)
const canEditDelivery = computed(() => hasAnyPermission(['purchase:supplierDelivery:edit']))
const canRemoveDelivery = computed(() => hasAnyPermission(['purchase:supplierDelivery:remove']))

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

function dateText(value, withTime = false) {
  const text = trimText(value).replace('T', ' ')
  if (!text) return '-'
  return withTime ? text.slice(0, 16) : text.slice(0, 10)
}

function statusText(value) {
  if (value === 'received') return '收货完成'
  if (value === 'partial_received') return '部分收货'
  if (value === 'cancelled') return '已取消'
  return '已发货'
}

function statusClass(value) {
  if (value === 'received') return 'status-pill status-success'
  if (value === 'partial_received') return 'status-pill status-warning'
  if (value === 'cancelled') return 'status-pill status-muted'
  return 'status-pill status-primary'
}

function receiveModeText(value) {
  if (value === 'company_warehouse') return '本厂收货'
  if (value === 'direct_to_outsource') return '委外直发'
  return '收货方式未设置'
}

function exceptionTypeText(value) {
  if (value === 'quantity_mismatch') return '数量不符'
  if (value === 'package_damage') return '包装破损'
  if (value === 'material_issue') return '材质问题'
  if (value === 'quality_ng') return '质检不合格'
  if (value === 'other') return '其他'
  return displayText(value)
}

function processStatusText(value) {
  if (value === 'processed') return '已处理'
  if (value === 'ignored') return '已忽略'
  return '待处理'
}

function normalizeDelivery(row = {}) {
  return {
    ...row,
    id: row.id,
    deliveryNo: row.deliveryNo ?? row.delivery_no,
    purchaseOrderNo: row.purchaseOrderNo ?? row.purchase_order_no,
    partnerName: row.partnerName ?? row.partner_name,
    moldNo: row.moldNo ?? row.mold_no,
    materialNo: row.materialNo ?? row.material_no,
    deliveryQty: row.deliveryQty ?? row.delivery_qty ?? 0,
    arrivalConfirmedQty: row.arrivalConfirmedQty ?? row.arrival_confirmed_qty ?? 0,
    arrivalExceptionQty: row.arrivalExceptionQty ?? row.arrival_exception_qty ?? 0,
    receivedQty: row.receivedQty ?? row.received_qty ?? 0,
    returnQty: row.returnQty ?? row.return_qty ?? 0,
    pendingInboundQty: row.pendingInboundQty ?? row.pending_inbound_qty ?? 0,
    logisticsNo: row.logisticsNo ?? row.logistics_no,
    deliveryTime: row.deliveryTime ?? row.delivery_time,
    expectedArrivalTime: row.expectedArrivalTime ?? row.expected_arrival_time,
    receiveMode: row.receiveMode ?? row.receive_mode,
    receiveSiteName: row.receiveSiteName ?? row.receive_site_name,
    receiverPartnerName: row.receiverPartnerName ?? row.receiver_partner_name,
    receiverAddress: row.receiverAddress ?? row.receiver_address,
    status: row.status ?? 'shipping',
    pendingModifySummary: row.pendingModifySummary ?? row.pending_modify_summary,
    remark: row.remark,
  }
}

function normalizeDetail(row = {}) {
  return {
    ...row,
    id: row.id,
    purchaseOrderNo: row.purchaseOrderNo ?? row.purchase_order_no,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    partNo: row.partNo ?? row.part_no,
    specification: row.specification,
    deliveryQty: row.deliveryQty ?? row.delivery_qty ?? 0,
    arrivalConfirmedQty: row.arrivalConfirmedQty ?? row.arrival_confirmed_qty ?? 0,
    arrivalExceptionQty: row.arrivalExceptionQty ?? row.arrival_exception_qty ?? 0,
    receivedQty: row.receivedQty ?? row.received_qty ?? 0,
    returnQty: row.returnQty ?? row.return_qty ?? 0,
  }
}

function normalizeException(row = {}) {
  return {
    ...row,
    id: row.id,
    materialName: row.materialName ?? row.material_name,
    exceptionQty: row.exceptionQty ?? row.exception_qty ?? 0,
    exceptionType: row.exceptionType ?? row.exception_type,
    processStatus: row.processStatus ?? row.process_status,
    createdAt: row.createdAt ?? row.created_at,
    remark: row.remark,
  }
}

function resetDetail(payload = {}) {
  const row = normalizeDelivery(payload)
  Object.keys(detail).forEach((key) => delete detail[key])
  Object.assign(detail, row, {
    details: (payload.detailList || payload.detail_list || payload.details || []).map(normalizeDetail),
    exceptions: (payload.exceptionList || payload.exception_list || payload.exceptions || []).map(normalizeException),
  })
}

function canCancel(item = {}) {
  return canEditDelivery.value && item.status !== 'cancelled' && numberValue(item.receivedQty) <= 0 && numberValue(item.returnQty) <= 0
}

function canDelete(item = {}) {
  return canRemoveDelivery.value && numberValue(item.receivedQty) <= 0 && numberValue(item.returnQty) <= 0
}

function rowKey(item, index) {
  return item.id || item.deliveryNo || String(index)
}

function detailKey(item) {
  return item.id || `${item.materialNo || item.partNo || 'detail'}-${item.specification || ''}`
}

function exceptionKey(item) {
  return item.id || `${item.materialName || 'exception'}-${item.createdAt || ''}`
}

function buildQuery(pageNo, pageSize) {
  return {
    pageNum: pageNo,
    pageSize,
    deliveryNo: trimText(queryForm.deliveryNo),
    partnerName: trimText(queryForm.partnerName),
    status: trimText(queryForm.status),
    receiveMode: trimText(queryForm.receiveMode),
  }
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await purchaseSupplierDeliveryApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载物料商发货失败')
      toast.showErrorToast(response.message || '加载物料商发货失败')
      return
    }
    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeDelivery)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载物料商发货失败')
    toast.showErrorToast(error?.message || '加载物料商发货失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  deliveryRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  deliveryRows.value = []
  total.value = 0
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
  queryForm.deliveryNo = ''
  queryForm.partnerName = ''
  queryForm.status = ''
  queryForm.receiveMode = ''
  closeFilter()
  refreshList()
}

async function openDetail(row = {}) {
  if (!row.id) {
    toast.showToast('当前发货单缺少主键，暂时无法查看')
    return
  }
  resetDetail(row)
  detailLoading.value = true
  detailPopup.value?.open?.('bottom')
  try {
    const response = await purchaseSupplierDeliveryApi.detail(row.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载发货详情失败')
      closeDetail()
      return
    }
    resetDetail(response.data || row)
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event) {
  if (!event?.show) resetDetail({})
}

function openConfirm(type, item) {
  if (actionLoading.value) return
  pendingAction.type = type
  pendingAction.item = item
  confirmPopup.value?.open?.('center')
}

function closeConfirm() {
  if (actionLoading.value) return
  pendingAction.type = ''
  pendingAction.item = null
  confirmPopup.value?.close?.()
}

async function submitConfirm() {
  if (!pendingAction.item?.id || actionLoading.value) return
  actionLoading.value = true
  try {
    const response = pendingAction.type === 'delete'
      ? await purchaseSupplierDeliveryApi.remove(pendingAction.item.id)
      : await purchaseSupplierDeliveryApi.cancel(pendingAction.item.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '操作失败')
      return
    }
    toast.showSuccessToast(pendingAction.type === 'delete' ? '删除成功' : '取消成功')
    closeConfirm()
    refreshList()
  } finally {
    actionLoading.value = false
  }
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
.summary-card,.delivery-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.delivery-main,.popup-title-wrap,.material-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.delivery-head,.card-foot,.card-actions,.filter-actions,.popup-head,.form-actions,.section-row,.material-head,.confirm-icon,.confirm-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.warning-btn,.danger-btn,.confirm-cancel-btn,.confirm-warning-btn,.confirm-danger-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.delivery-subtitle,.empty-desc,.popup-subtitle,.material-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.delivery-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.delivery-card { padding:22rpx; }
.delivery-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.delivery-title,.popup-title,.empty-title,.material-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.status-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-muted { background:#f1f5f9; border-color:#e2e8f0; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:27rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.warning-box,.remark-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fffbeb; color:#92400e; font-size:23rpx; line-height:1.45; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:10rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.warning-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.warning-btn { background:#fff7ed; color:#ea580c; border:2rpx solid #fed7aa; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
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
.section-row,.material-head { align-items:center; justify-content:space-between; gap:16rpx; }
.section-label { font-size:27rpx; font-weight:900; color:#0f172a; }
.section-count { color:#94a3b8; font-size:22rpx; }
.material-card { margin-top:14rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.warning-card { background:#fff7ed; border-color:#fed7aa; }
.material-meta { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:12rpx; }
.material-meta text { padding:7rpx 12rpx; border-radius:999rpx; background:#fff; color:#64748b; font-size:21rpx; }
.exception-remark { display:block; margin-top:12rpx; color:#92400e; font-size:23rpx; line-height:1.45; }
.confirm-dialog { width:620rpx; padding:30rpx; border-radius:24rpx; background:#fff; box-sizing:border-box; }
.confirm-icon { width:68rpx; height:68rpx; border-radius:50%; align-items:center; justify-content:center; }
.confirm-icon.warning { background:#fff7ed; }
.confirm-icon.danger { background:#fef2f2; }
.confirm-body { margin-top:18rpx; }
.confirm-title { display:block; font-size:32rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.confirm-desc { display:block; margin-top:12rpx; font-size:24rpx; line-height:1.5; color:#64748b; }
.confirm-target { margin-top:18rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; }
.confirm-target-label { display:block; font-size:22rpx; color:#64748b; }
.confirm-target-value { display:block; margin-top:6rpx; font-size:27rpx; font-weight:900; color:#0f172a; }
.confirm-actions { gap:14rpx; margin-top:24rpx; }
.confirm-cancel-btn,.confirm-warning-btn,.confirm-danger-btn { flex:1; height:72rpx; border-radius:16rpx; font-size:25rpx; font-weight:900; }
.confirm-cancel-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.confirm-warning-btn { background:#ea580c; color:#fff; }
.confirm-danger-btn { background:#dc2626; color:#fff; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.filter-actions,.form-actions,.card-actions,.confirm-actions,.material-meta { gap:0; }
.query-toolbar > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + *,.confirm-actions > * + *,.material-meta > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
