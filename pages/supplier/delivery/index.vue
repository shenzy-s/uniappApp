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
      @query="queryDeliveries"
    >
      <template #top>
        <view class="top-panel">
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

          <view class="operation-card">
            <view class="operation-main">
              <text class="operation-title">接单与发货</text>
              <text class="operation-desc">先在供应商订单中确认接单，已接单订单可直接登记发货。</text>
            </view>
            <view class="operation-actions">
              <button class="operation-btn primary" @click="goOrderList">
                <uni-icons type="list" size="16" color="#ffffff" />
                <text>处理订单</text>
              </button>
              <button class="operation-btn" @click="goCreate">
                <uni-icons type="paperplane" size="16" color="#2f7df6" />
                <text>新增发货</text>
              </button>
            </view>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">物料商发货</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmptyDelivery" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无发货单</text>
        <text class="empty-desc">请调整发货单号或状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="delivery-list">
        <view
          v-for="(item, index) in displayDeliveryRows"
          :key="deliveryKey(item, index)"
          class="delivery-card"
          @click="goDetail(item)"
        >
          <view class="delivery-head">
            <view class="delivery-main">
              <text class="delivery-title">{{ displayText(item.deliveryNo) }}</text>
              <text class="delivery-subtitle">{{ displayText(item.moldNo) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <view class="status-dot"></view>
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item">
              <text class="metric-value">{{ formatNumberText(item.deliveryQty, 3) }}</text>
              <text class="metric-label">发货数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ formatNumberText(item.receivedQty, 3) }}</text>
              <text class="metric-label">已入库</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ formatNumberText(item.returnQty, 3) }}</text>
              <text class="metric-label">已退回</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">物料号</text>
              <text class="info-value">{{ displayText(item.materialNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">物流单号</text>
              <text class="info-value">{{ displayText(item.logisticsNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">发货时间</text>
              <text class="info-value">{{ formatDateText(item.deliveryTime, true) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">预计到货</text>
              <text class="info-value">{{ formatDateText(item.expectedArrivalTime) }}</text>
            </view>
          </view>

          <view class="delivery-footer">
            <button class="link-btn detail-link" @click.stop="goDetail(item)">
              <uni-icons type="eye" size="16" color="#2f7df6" />
              <text>详情</text>
            </button>
            <view class="footer-actions">
              <button
                v-if="canCancel(item)"
                class="link-btn danger-link"
                :disabled="actionLoading"
                @click.stop="openActionConfirm('cancel', item)"
              >
                <uni-icons type="closeempty" size="16" color="#ef4444" />
                <text>取消</text>
              </button>
              <button
                v-if="canDelete(item)"
                class="link-btn danger-link"
                :disabled="actionLoading"
                @click.stop="openActionConfirm('delete', item)"
              >
                <uni-icons type="trash" size="16" color="#ef4444" />
                <text>删除</text>
              </button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <button class="add-fab" @click="goCreate">
      <uni-icons type="plusempty" size="22" color="#ffffff" />
      <text>新增</text>
    </button>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选发货单</text>
            <text class="popup-subtitle">同步电脑端物料商发货状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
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

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup
      ref="actionConfirmPopup"
      type="center"
      background-color="transparent"
      :is-mask-click="!actionLoading"
      @change="onActionConfirmChange"
    >
      <view class="confirm-dialog">
        <view :class="confirmIconClass">
          <uni-icons :type="confirmIconType" size="24" :color="confirmIconColor" />
        </view>
        <view class="confirm-body">
          <text class="confirm-title">{{ confirmTitle }}</text>
          <text class="confirm-desc">{{ confirmDesc }}</text>
          <view class="confirm-target">
            <text class="confirm-target-label">发货单号</text>
            <text class="confirm-target-value">{{ pendingDeliveryNo }}</text>
          </view>
          <text class="confirm-tip">{{ confirmTip }}</text>
        </view>
        <view class="confirm-actions">
          <button class="confirm-cancel-btn" :disabled="actionLoading" @click="closeActionConfirm">再想想</button>
          <button :class="confirmButtonClass" :disabled="actionLoading" @click="submitActionConfirm">
            {{ actionLoading ? '处理中...' : confirmText }}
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
import { authGuard } from '../router/guard'
import { supplierApi } from '../api/supplier/supplier'
import { displayText, formatDateText, formatNumberText, trimText } from '../shared'

const PAGE_SIZE = 20
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const actionConfirmPopup = ref(null)
const filterVisible = ref(false)
const loaded = ref(false)
const loading = ref(false)
const actionLoading = ref(false)
const deliveryRows = ref([])
const cachedDeliveryRows = ref([])
const total = ref(0)

const queryForm = reactive({
  deliveryNo: '',
  status: '',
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

const activeFilterCount = computed(() => {
  let count = 0
  if (trimText(queryForm.deliveryNo)) count += 1
  if (trimText(queryForm.status)) count += 1
  return count
})

const filterButtonText = computed(() => activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选')
const activeStatusLabel = computed(() => {
  return statusOptions.find((item) => item.value === queryForm.status)?.text || '全部'
})
const listTipText = computed(() => `共 ${total.value || deliveryRows.value.length} 条，状态：${activeStatusLabel.value}`)
const displayDeliveryRows = computed(() => {
  if (loading.value && cachedDeliveryRows.value.length > 0) return cachedDeliveryRows.value
  return deliveryRows.value
})
const showEmptyDelivery = computed(() => loaded.value && !loading.value && displayDeliveryRows.value.length === 0)
const isDeleteConfirm = computed(() => pendingAction.type === 'delete')
const confirmTitle = computed(() => isDeleteConfirm.value ? '删除发货单' : '取消发货单')
const confirmDesc = computed(() => {
  if (isDeleteConfirm.value) return '删除后该发货单将从列表移除，操作不可恢复。'
  return '取消后发货单状态会变为已取消，仓库端将不再按该单继续收货。'
})
const confirmTip = computed(() => {
  if (isDeleteConfirm.value) return '仅未入库且未退回的发货单允许删除，请确认后继续。'
  return '仅未入库且未退回的发货单允许取消，请确认后继续。'
})
const confirmText = computed(() => isDeleteConfirm.value ? '确认删除' : '确认取消')
const confirmIconType = computed(() => isDeleteConfirm.value ? 'trash' : 'info')
const confirmIconColor = computed(() => isDeleteConfirm.value ? '#dc2626' : '#ea580c')
const confirmIconClass = computed(() => isDeleteConfirm.value ? 'confirm-icon danger' : 'confirm-icon warning')
const confirmButtonClass = computed(() => isDeleteConfirm.value ? 'confirm-danger-btn' : 'confirm-warning-btn')
const pendingDeliveryNo = computed(() => displayText(pendingAction.item?.deliveryNo))

function normalizeNumber(value) {
  const next = Number(value ?? 0)
  return Number.isNaN(next) ? 0 : next
}

function normalizeDelivery(row = {}) {
  return {
    id: row.id,
    deliveryNo: row.deliveryNo ?? row.delivery_no,
    moldNo: row.moldNo ?? row.mold_no,
    materialNo: row.materialNo ?? row.material_no ?? row.partNo ?? row.part_no,
    deliveryQty: row.deliveryQty ?? row.delivery_qty ?? 0,
    receivedQty: row.receivedQty ?? row.received_qty ?? 0,
    returnQty: row.returnQty ?? row.return_qty ?? 0,
    logisticsNo: row.logisticsNo ?? row.logistics_no,
    deliveryTime: row.deliveryTime ?? row.delivery_time,
    expectedArrivalTime: row.expectedArrivalTime ?? row.expected_arrival_time,
    status: row.status ?? 'shipping',
  }
}

function statusText(value) {
  if (value === 'received') return '收货完成'
  if (value === 'partial_received') return '部分收货'
  if (value === 'cancelled') return '已取消'
  return '已发货'
}

function statusClass(value) {
  if (value === 'received') return 'status-pill success'
  if (value === 'partial_received') return 'status-pill warning'
  if (value === 'cancelled') return 'status-pill muted'
  return 'status-pill primary'
}

function hasNoReceiveOrReturn(item) {
  return normalizeNumber(item?.receivedQty) <= 0 && normalizeNumber(item?.returnQty) <= 0
}

function canCancel(item) {
  return hasNoReceiveOrReturn(item) && item?.status !== 'cancelled'
}

function canDelete(item) {
  return hasNoReceiveOrReturn(item)
}

function deliveryKey(item, index) {
  return item?.id || item?.deliveryNo || String(index)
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
  queryForm.status = event?.detail?.value ?? queryForm.status
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
  }
  if (trimText(queryForm.deliveryNo)) {
    query.deliveryNo = trimText(queryForm.deliveryNo)
  }
  if (trimText(queryForm.status)) {
    query.status = trimText(queryForm.status)
  }
  return query
}

async function queryDeliveries(pageNo = 1, pageSize = PAGE_SIZE) {
  loading.value = true
  try {
    const response = await supplierApi.listDeliveries(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      completePagingError(response.message || '加载发货单失败')
      toast.showErrorToast(response.message || '加载发货单失败')
      return
    }

    const list = (Array.isArray(response.rows) ? response.rows : []).map((item) => normalizeDelivery(item))
    total.value = normalizeNumber(response.total ?? list.length)
    loaded.value = true
    completePaging(list, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载发货单失败')
    toast.showErrorToast(error?.message || '加载发货单失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  deliveryRows.value = list
  cachedDeliveryRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryDeliveries()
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
  queryForm.deliveryNo = ''
  queryForm.status = ''
  closeFilter()
  refreshList()
}

function goDetail(item) {
  if (!item?.id) {
    toast.showToast('当前发货单缺少主键，暂时无法查看')
    return
  }
  uni.navigateTo({ url: `/pages/supplier/delivery/detail?id=${encodeURIComponent(item.id)}` })
}

function goCreate() {
  uni.navigateTo({ url: '/pages/supplier/delivery/detail?mode=create' })
}

function goOrderList() {
  uni.navigateTo({ url: '/pages/supplier/order/index' })
}

function openActionConfirm(type, item) {
  if (actionLoading.value) return
  pendingAction.type = type
  pendingAction.item = item || null
  actionConfirmPopup.value?.open?.('center')
}

function closeActionConfirm() {
  if (actionLoading.value) return
  pendingAction.type = ''
  pendingAction.item = null
  actionConfirmPopup.value?.close?.()
}

function onActionConfirmChange(event) {
  if (event?.show || actionLoading.value) return
  pendingAction.type = ''
  pendingAction.item = null
}

async function submitActionConfirm() {
  if (!pendingAction.item || actionLoading.value) return
  const success = pendingAction.type === 'delete'
    ? await deleteDelivery(pendingAction.item)
    : await cancelDelivery(pendingAction.item)
  if (success) {
    closeActionConfirm()
  }
}

async function cancelDelivery(item) {
  if (!item?.id || actionLoading.value) return false
  actionLoading.value = true
  try {
    const response = await supplierApi.cancelDelivery(item.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '取消发货失败')
      return false
    }
    toast.showSuccessToast('取消成功')
    refreshList()
    return true
  } finally {
    actionLoading.value = false
  }
}

async function deleteDelivery(item) {
  if (!item?.id || actionLoading.value) return false
  actionLoading.value = true
  try {
    const response = await supplierApi.deleteDelivery(item.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '删除发货单失败')
      return false
    }
    toast.showSuccessToast('删除成功')
    refreshList()
    return true
  } finally {
    actionLoading.value = false
  }
}

onLoad(async () => {
  const passed = await authGuard(['supplier:delivery:list'], ['supplier'])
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
  box-sizing: border-box;
}
.query-toolbar,
.delivery-head,
.delivery-footer,
.footer-actions,
.filter-actions,
.popup-head,
.link-btn {
  display: flex;
}
.query-toolbar {
  align-items: center;
  gap: 14rpx;
}
.operation-card {
  margin-top: 18rpx;
  padding: 20rpx;
  border-radius: 20rpx;
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.operation-main {
  min-width: 0;
}
.operation-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #0f172a;
}
.operation-desc {
  display: block;
  margin-top: 6rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.operation-actions {
  margin-top: 16rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}
.operation-btn {
  margin: 0;
  padding: 0;
  min-height: 72rpx;
  border-radius: 18rpx;
  border: 2rpx solid #bfdbfe;
  background: #eff6ff;
  color: #2f7df6;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 25rpx;
  font-weight: 800;
}
.operation-btn.primary {
  background: #2f7df6;
  border-color: #2f7df6;
  color: #ffffff;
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
.add-fab,
.popup-close,
.link-btn,
.ghost-btn,
.primary-btn,
.confirm-cancel-btn,
.confirm-warning-btn,
.confirm-danger-btn {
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
  box-sizing: border-box;
}
.add-fab {
  position: fixed;
  right: 28rpx;
  bottom: calc(34rpx + env(safe-area-inset-bottom));
  z-index: 20;
  width: 132rpx;
  height: 76rpx;
  border-radius: 999rpx;
  background: #2f7df6;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  color: #ffffff;
  font-size: 25rpx;
  font-weight: 800;
  box-shadow: 0 12rpx 28rpx rgba(47, 125, 246, 0.28);
}
.section-title {
  display: block;
  font-size: 32rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #0f172a;
}
.section-tip,
.delivery-subtitle,
.empty-desc,
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.delivery-list {
  padding: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.delivery-card,
.state-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.delivery-card {
  padding: 22rpx;
}
.delivery-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 16rpx;
}
.delivery-main {
  flex: 1;
  min-width: 0;
}
.delivery-title,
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
  padding: 0 16rpx;
  border-radius: 999rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 22rpx;
  line-height: 1;
  font-weight: 800;
  border: 2rpx solid transparent;
}
.status-dot {
  width: 10rpx;
  height: 10rpx;
  border-radius: 50%;
  background: currentColor;
}
.status-pill.primary {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #2563eb;
}
.status-pill.warning {
  background: #fff7ed;
  border-color: #fed7aa;
  color: #ea580c;
}
.status-pill.success {
  background: #ecfdf5;
  border-color: #bbf7d0;
  color: #16a34a;
}
.status-pill.muted {
  background: #f1f5f9;
  border-color: #e2e8f0;
  color: #64748b;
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
.delivery-footer {
  align-items: center;
  justify-content: space-between;
  gap: 14rpx;
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 2rpx solid #edf2f7;
}
.footer-actions {
  align-items: center;
  gap: 16rpx;
}
.link-btn {
  min-height: 52rpx;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  background: transparent;
  font-size: 24rpx;
  font-weight: 800;
}
.detail-link {
  color: #2f7df6;
}
.danger-link {
  color: #ef4444;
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
  height: 126rpx;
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
.confirm-dialog {
  width: 640rpx;
  max-width: calc(100vw - 64rpx);
  padding: 32rpx 28rpx 28rpx;
  border-radius: 24rpx;
  background: #ffffff;
  box-sizing: border-box;
  box-shadow: 0 24rpx 72rpx rgba(15, 23, 42, 0.18);
}
.confirm-icon {
  width: 76rpx;
  height: 76rpx;
  margin: 0 auto;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.confirm-icon.warning {
  background: #fff7ed;
}
.confirm-icon.danger {
  background: #fef2f2;
}
.confirm-body {
  margin-top: 20rpx;
  text-align: left;
}
.confirm-title {
  display: block;
  font-size: 34rpx;
  line-height: 1.3;
  font-weight: 800;
  text-align: center;
  color: #0f172a;
}
.confirm-desc,
.confirm-tip {
  display: block;
  margin-top: 12rpx;
  font-size: 25rpx;
  line-height: 1.55;
  color: #475569;
}
.confirm-target {
  margin-top: 18rpx;
  padding: 16rpx 18rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #e2e8f0;
}
.confirm-target-label {
  display: block;
  font-size: 22rpx;
  color: #64748b;
}
.confirm-target-value {
  display: block;
  margin-top: 6rpx;
  font-size: 27rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.confirm-tip {
  color: #b45309;
}
.confirm-actions {
  margin-top: 28rpx;
  display: flex;
  gap: 16rpx;
}
.ghost-btn,
.primary-btn,
.confirm-cancel-btn,
.confirm-warning-btn,
.confirm-danger-btn {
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
.confirm-cancel-btn,
.confirm-warning-btn,
.confirm-danger-btn {
  flex: 1;
}
.confirm-cancel-btn {
  background: #f8fafc;
  color: #475569;
  border: 2rpx solid #dbe5f1;
}
.confirm-warning-btn {
  background: #f97316;
  color: #ffffff;
}
.confirm-danger-btn {
  background: #dc2626;
  color: #ffffff;
}
.action-btn {
  flex: 1;
}
button[disabled] {
  opacity: 0.62;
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

.add-fab {
  gap: 0;
}

.add-fab > * + * {
  margin-left: 6rpx;
}

.delivery-list {
  gap: 0;
}

.delivery-list > * + * {
  margin-top: 16rpx;
}

.delivery-head {
  gap: 0;
}

.delivery-head > * + * {
  margin-left: 16rpx;
}

.status-pill {
  gap: 0;
}

.status-pill > * + * {
  margin-left: 8rpx;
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

.delivery-footer {
  gap: 0;
}

.delivery-footer > * + * {
  margin-left: 14rpx;
}

.footer-actions {
  gap: 0;
}

.footer-actions > * + * {
  margin-left: 16rpx;
}

.link-btn {
  gap: 0;
}

.link-btn > * + * {
  margin-left: 6rpx;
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

.confirm-actions {
  gap: 0;
}

.confirm-actions > * + * {
  margin-left: 16rpx;
}
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
