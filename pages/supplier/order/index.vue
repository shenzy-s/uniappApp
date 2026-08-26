<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="orderRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryOrders"
    >
      <template #top>
        <view class="top-panel">
          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.orderNo"
              class="search-bar"
              radius="18"
              placeholder="搜索订单号"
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
              <text class="section-title">物料商订单</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && orderRows.length === 0" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无采购订单</text>
        <text class="empty-desc">请调整订单号或接单状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="order-list">
        <view
          v-for="(item, index) in orderRows"
          :key="orderKey(item, index)"
          class="order-card"
          @click="goDetail(item)"
        >
          <view class="order-head">
            <view class="order-main">
              <text class="order-title">{{ displayText(item.orderNo) }}</text>
              <text class="order-subtitle">{{ displayText(item.moldNo) }}</text>
            </view>
            <view :class="statusClass(item.supplierConfirmStatus)">
              <view class="status-icon">
                <uni-icons
                  :type="statusIcon(item.supplierConfirmStatus)"
                  size="14"
                  :color="statusColor(item.supplierConfirmStatus)"
                />
              </view>
              <text class="status-text">{{ statusText(item.supplierConfirmStatus) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ formatDateText(item.expectedDate) }}</text>
              <text class="metric-label">预计到货</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ formatMoney(item.totalAmount, false) }}</text>
              <text class="metric-label">金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.partNo) }}</text>
              <text class="metric-label">零件号</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">项目</text>
              <text class="info-value">{{ displayText(item.projectNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">供应商</text>
              <text class="info-value">{{ displayText(item.partnerName) }}</text>
            </view>
          </view>

          <view v-if="showSupplySummary(item)" class="supply-summary-grid">
            <view class="supply-summary-item">
              <text class="supply-summary-value">{{ formatNumberText(item.orderQuantity, 3) }}</text>
              <text class="supply-summary-label">订单</text>
            </view>
            <view class="supply-summary-item shipped">
              <text class="supply-summary-value">{{ formatNumberText(item.supplierDeliveryQuantity, 3) }}</text>
              <text class="supply-summary-label">已发</text>
            </view>
            <view class="supply-summary-item pending">
              <text class="supply-summary-value">{{ formatNumberText(item.supplyRemainingQuantity, 3) }}</text>
              <text class="supply-summary-label">待发</text>
            </view>
          </view>

          <text v-if="hasText(item.supplierConfirmRemark)" class="order-remark">
            {{ trimText(item.supplierConfirmRemark) }}
          </text>

          <view class="order-footer">
            <text class="entry-text">{{ entryText(item) }}</text>
            <button v-if="showDeliveryButton(item)" class="delivery-entry-btn" :disabled="!canCreateDelivery(item)" @click.stop="goCreateDelivery(item)">
              <uni-icons type="paperplane" size="15" color="#ffffff" />
              <text>{{ deliveryButtonText(item) }}</text>
            </button>
            <uni-icons type="right" size="18" color="#2f7df6" />
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选采购订单</text>
            <text class="popup-subtitle">同步电脑端物料商订单筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">接单状态</text>
          <uni-data-checkbox
            v-model="queryForm.supplierConfirmStatus"
            mode="button"
            :localdata="statusOptions"
            selected-color="#2f7df6"
            @change="onStatusChange"
          />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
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
import { authGuard } from '../router/guard'
import { normalizeSupplierPurchaseOrderId, supplierApi } from '../api/supplier/supplier'
import { displayText, formatDateText, formatNumberText, hasText, trimText } from '../shared'

const PAGE_SIZE = 20
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const filterVisible = ref(false)
const loaded = ref(false)
const loading = ref(false)
const orderRows = ref([])
const total = ref(0)

const queryForm = reactive({
  orderNo: '',
  supplierConfirmStatus: '',
})

const statusOptions = [
  { text: '全部', value: '' },
  { text: '待接单', value: 0 },
  { text: '已接单', value: 1 },
  { text: '已拒绝', value: 2 },
]

const activeFilterCount = computed(() => {
  let count = 0
  if (trimText(queryForm.orderNo)) count += 1
  if (queryForm.supplierConfirmStatus !== '') count += 1
  return count
})

const filterButtonText = computed(() => activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选')
const activeStatusLabel = computed(() => {
  return statusOptions.find((item) => String(item.value) === String(queryForm.supplierConfirmStatus))?.text || '全部'
})
const listTipText = computed(() => `共 ${total.value || orderRows.value.length} 条，接单状态：${activeStatusLabel.value}`)

function normalizeNumber(value) {
  const next = Number(value ?? 0)
  return Number.isNaN(next) ? 0 : next
}

function formatMoney(value, withCurrency = true) {
  const text = formatNumberText(value, 2)
  return withCurrency ? `CNY ${text}` : text
}

function normalizeOrder(row = {}) {
  const payload = row.payload && typeof row.payload === 'object' ? row.payload : {}
  const order = row.order && typeof row.order === 'object' ? row.order : {}
  const status = String(row.status ?? payload.status ?? '').trim().toLowerCase()
  const sourceId = row.id ?? row.orderSupplierId ?? row.order_supplier_id
  const isQuoteTask = String(sourceId ?? '').startsWith('dispatch:') || status.includes('quote')
  const erpOrderId = [
    row.purchaseOrderId,
    row.purchase_order_id,
    row.erpOrderId,
    row.erp_order_id,
    payload.purchaseOrderId,
    payload.purchase_order_id,
    payload.orderId,
    payload.order_id,
    order.id,
    order.purchaseOrderId,
    order.purchase_order_id,
    sourceId,
  ].map((value) => normalizeSupplierPurchaseOrderId(value)).find(Boolean) || ''
  const normalizedStatus = isQuoteTask
    ? 'quote_pending'
    : (row.supplierConfirmStatus ?? row.supplier_confirm_status ?? 0)

  return {
    id: isQuoteTask ? sourceId : (erpOrderId || sourceId),
    sourceId,
    erpOrderId,
    orderNo: row.orderNo ?? row.order_no ?? payload.orderNo ?? payload.groupNo ?? order.orderNo,
    projectNo: row.projectNo ?? row.project_no ?? payload.projectNo ?? payload.requestNo ?? order.requestNo,
    moldNo: row.moldNo ?? row.mold_no ?? payload.moldNo ?? order.moldNo,
    partNo: row.partNo ?? row.part_no ?? row.materialNo ?? row.material_no ?? payload.categoryName ?? payload.materialNo,
    partnerName: row.partnerName ?? row.partner_name ?? row.supplierName ?? payload.supplierName,
    expectedDate: row.expectedDate ?? row.expected_date ?? payload.deliveryDate ?? row.deadlineAt ?? row.publishedAt,
    totalAmount: row.totalAmount ?? row.total_amount ?? payload.totalAmount ?? 0,
    supplierConfirmStatus: normalizedStatus,
    supplierConfirmRemark: row.supplierConfirmRemark ?? row.supplier_confirm_remark ?? (isQuoteTask ? '待报价任务，请进入供应商 AI 待办处理' : ''),
    orderQuantity: row.orderQuantity ?? row.order_quantity ?? payload.totalQuantity ?? payload.quantity ?? 0,
    supplierDeliveryQuantity: row.supplierDeliveryQuantity ?? row.supplier_delivery_quantity ?? payload.deliveredQuantity ?? 0,
    supplyRemainingQuantity: row.supplyRemainingQuantity ?? row.supply_remaining_quantity ?? payload.remainingQuantity ?? 0,
    taskType: isQuoteTask ? 'supplier_quote' : 'supplier_order',
  }
}

function statusText(value) {
  if (String(value) === 'quote_pending') return '待报价'
  const status = Number(value)
  if (status === 1) return '已接单'
  if (status === 2) return '已拒绝'
  return '待接单'
}

function statusClass(value) {
  if (String(value) === 'quote_pending') return 'status-pill status-primary'
  const status = Number(value)
  if (status === 1) return 'status-pill status-success'
  if (status === 2) return 'status-pill status-danger'
  return 'status-pill status-warning'
}

function statusIcon(value) {
  if (String(value) === 'quote_pending') return 'compose'
  const status = Number(value)
  if (status === 1) return 'checkmarkempty'
  if (status === 2) return 'closeempty'
  return 'flag'
}

function statusColor(value) {
  if (String(value) === 'quote_pending') return '#2563eb'
  const status = Number(value)
  if (status === 1) return '#16a34a'
  if (status === 2) return '#dc2626'
  return '#d97706'
}

function entryText(item) {
  if (item?.taskType === 'supplier_quote') return '报价 / 待办处理'
  return Number(item?.supplierConfirmStatus) === 0 ? '详情 / 接单处理' : '详情 / 进度'
}

function canCreateDelivery(item = {}) {
  return Number(item?.supplierConfirmStatus) === 1 && normalizeNumber(item?.supplyRemainingQuantity) > 0
}

function showDeliveryButton(item = {}) {
  return Number(item?.supplierConfirmStatus) === 1
}

function deliveryButtonText(item = {}) {
  return canCreateDelivery(item) ? '发货' : '已发完'
}

function showSupplySummary(item = {}) {
  return Number(item?.supplierConfirmStatus) === 1
}

function orderKey(item, index) {
  return item?.id || item?.orderNo || String(index)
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

function onStatusChange(event) {
  queryForm.supplierConfirmStatus = event?.detail?.value ?? queryForm.supplierConfirmStatus
}

function buildQuery(pageNo, pageSize) {
  return {
    limit: pageSize,
    offset: Math.max(0, (Number(pageNo || 1) - 1) * Number(pageSize || PAGE_SIZE)),
    q: trimText(queryForm.orderNo) || undefined,
  }
}

async function queryOrders(pageNo = 1, pageSize = PAGE_SIZE) {
  loading.value = true
  try {
    const response = await supplierApi.listSupplierBusinessTasks(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      completePagingError(response.message || '加载采购订单失败')
      toast.showErrorToast(response.message || '加载采购订单失败')
      return
    }

    const rawRows = Array.isArray(response.data) ? response.data : (Array.isArray(response.rows) ? response.rows : [])
    const list = rawRows.map((item) => normalizeOrder(item))
    total.value = normalizeNumber(response.total ?? list.length)
    loaded.value = true
    completePaging(list, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载采购订单失败')
    toast.showErrorToast(error?.message || '加载采购订单失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  orderRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  orderRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryOrders()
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
  queryForm.orderNo = ''
  queryForm.supplierConfirmStatus = ''
  closeFilter()
  refreshList()
}

function goDetail(item) {
  if (item?.taskType === 'supplier_quote') {
    uni.navigateTo({ url: '/pages/supplier/residentAiConversation/index' })
    return
  }
  const orderId = normalizeSupplierPurchaseOrderId(item?.erpOrderId || item?.id)
  if (!orderId) {
    toast.showToast('当前订单缺少主键，暂时无法查看')
    return
  }
  uni.navigateTo({ url: `/pages/supplier/order/detail?id=${encodeURIComponent(orderId)}` })
}

function goCreateDelivery(item) {
  if (!item?.id && !item?.orderNo) {
    toast.showToast('当前订单缺少标识，暂时无法发货')
    return
  }
  const params = ['mode=create']
  if (item?.id) params.push(`orderId=${encodeURIComponent(item.id)}`)
  if (item?.orderNo) params.push(`orderNo=${encodeURIComponent(item.orderNo)}`)
  uni.navigateTo({ url: `/pages/supplier/delivery/detail?${params.join('&')}` })
}

onLoad(async () => {
  const passed = await authGuard(['supplier:purchaseOrder:list'], ['supplier'])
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
.order-head,
.order-footer,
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
.section-title {
  display: block;
  font-size: 32rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #0f172a;
}
.section-tip,
.order-subtitle,
.empty-desc,
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.order-list {
  padding: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.order-card,
.state-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.order-card {
  padding: 22rpx;
}
.order-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}
.order-main {
  flex: 1;
  min-width: 0;
}
.order-title,
.popup-title,
.empty-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.status-pill {
  flex-shrink: 0;
  min-width: 132rpx;
  min-height: 48rpx;
  padding: 0 14rpx 0 12rpx;
  border-radius: 999rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: 2rpx solid transparent;
}
.status-icon {
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.status-text {
  font-size: 22rpx;
  line-height: 1;
  font-weight: 800;
  white-space: nowrap;
}
.status-warning {
  background: #fffbeb;
  border-color: #fde68a;
  color: #d97706;
}
.status-primary {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #2563eb;
}
.status-success {
  background: #ecfdf5;
  border-color: #bbf7d0;
  color: #16a34a;
}
.status-danger {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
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
.supply-summary-grid {
  margin-top: 12rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
}
.info-item {
  min-height: 82rpx;
  padding: 12rpx 14rpx;
}
.supply-summary-item {
  min-height: 74rpx;
  padding: 10rpx 8rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
  text-align: center;
  box-sizing: border-box;
}
.supply-summary-item.shipped {
  background: #eff6ff;
  border-color: #bfdbfe;
}
.supply-summary-item.pending {
  background: #fff7ed;
  border-color: #fed7aa;
}
.supply-summary-value {
  display: block;
  font-size: 25rpx;
  line-height: 1.15;
  font-weight: 900;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.supply-summary-item.shipped .supply-summary-value {
  color: #2563eb;
}
.supply-summary-item.pending .supply-summary-value {
  color: #ea580c;
}
.supply-summary-label {
  display: block;
  margin-top: 7rpx;
  font-size: 20rpx;
  color: #64748b;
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
.order-remark {
  display: block;
  margin-top: 14rpx;
  padding: 14rpx 16rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  font-size: 23rpx;
  line-height: 1.5;
  color: #64748b;
}
.order-footer {
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 2rpx solid #edf2f7;
}
.entry-text {
  flex: 1;
  min-width: 0;
  font-size: 24rpx;
  color: #2f7df6;
  font-weight: 800;
}
.delivery-entry-btn {
  flex-shrink: 0;
  width: 128rpx;
  height: 58rpx;
  min-height: 58rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 16rpx;
  background: #2563eb;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  font-size: 23rpx;
  line-height: 58rpx;
  font-weight: 800;
}
.delivery-entry-btn::after {
  border: 0;
}
.delivery-entry-btn[disabled] {
  background: #94a3b8;
  color: #ffffff;
}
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

.order-list {
  gap: 0;
}

.order-list > * + * {
  margin-top: 16rpx;
}

.order-head {
  gap: 0;
}

.order-head > * + * {
  margin-left: 16rpx;
}

.status-pill {
  gap: 0;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.order-footer {
  gap: 0;
}

.order-footer > * + * {
  margin-left: 14rpx;
}

.delivery-entry-btn {
  gap: 0;
}

.delivery-entry-btn > * + * {
  margin-left: 6rpx;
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

.supply-summary-grid {
  gap: 0;
}

.supply-summary-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 10rpx;
}

.supply-summary-grid > *:nth-child(n + 4) {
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

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
