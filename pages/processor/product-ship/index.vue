<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="orders"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      @query="queryOrders"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-head">
              <view class="summary-main">
                <text class="page-title">成品发货</text>
                <text class="page-subtitle">{{ selectedSummaryText }}</text>
              </view>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && orders.length === 0" class="empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无可发货工单</text>
        <text class="empty-desc">下拉刷新后重试</text>
      </view>

      <view v-else class="content-list">
        <view class="section-card">
          <view class="section-head">
            <view>
              <text class="section-title">选择工单</text>
              <text class="section-subtitle">多选后按工单分别生成发货单</text>
            </view>
          </view>

          <view class="order-list">
            <view
              v-for="order in orders"
              :key="order.id"
              :class="isSelected(order.id) ? 'order-card active' : 'order-card'"
              @click="toggleOrder(order)"
            >
              <view class="order-head">
                <view class="order-main">
                  <text class="order-title">{{ displayText(order.order_no) }}</text>
                  <text class="order-subtitle">{{ displayText(order.project_name) }} / {{ displayText(order.project_no) }}</text>
                </view>
                <view :class="isSelected(order.id) ? 'check-dot checked' : 'check-dot'">
                  <uni-icons v-if="isSelected(order.id)" type="checkmarkempty" size="16" color="#ffffff" />
                </view>
              </view>
              <view class="order-meta">
                <view :class="orderStageClass(order.stage)">
                  <text>{{ orderStageText(order.stage) }}</text>
                </view>
                <view class="meta-pill">
                  <text>交期 {{ formatDateText(order.delivery_date) }}</text>
                </view>
                <view class="meta-pill">
                  <text>{{ orderPartCount(order) }} 项</text>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-if="selectedOrderIds.length" class="section-card">
          <view class="section-head">
            <view>
              <text class="section-title">发货明细</text>
              <text class="section-subtitle">所选工单按剩余数量整单发货，不支持修改数量</text>
            </view>
          </view>

          <view v-if="detailLoading" class="empty-box">
            <text class="empty-text">正在加载明细...</text>
          </view>
          <view v-else-if="allParts.length === 0" class="empty-box">
            <text class="empty-text">所选工单暂无零件明细</text>
          </view>
          <view v-else-if="shippablePartCount === 0" class="empty-box">
            <text class="empty-text">所选工单已达到发货总数，不能继续发货</text>
          </view>
          <view v-else class="part-list">
            <view v-for="part in shippableParts" :key="partKey(part)" class="part-card">
              <view class="part-head">
                <view class="part-main">
                  <text class="part-title">{{ displayText(part.part_no || part.partNo) }}</text>
                  <text class="part-subtitle">{{ displayText(part.order_no) }} / 模具 {{ displayText(part.mold_code || part.moldCode) }}</text>
                </view>
                <text class="remain-text">本次 {{ formatNumberText(remainQty(part), 0) }}</text>
              </view>
              <view class="part-progress">
                <text>总数 {{ formatNumberText(part.order_qty || part.orderQty, 0) }}</text>
                <text>已发 {{ formatNumberText(part.product_shipped_qty || part.productShippedQty, 0) }}</text>
              </view>
            </view>
          </view>
        </view>

        <view v-if="selectedOrderIds.length" class="section-card">
          <view class="section-head">
            <view>
              <text class="section-title">发货记录</text>
              <text class="section-subtitle">{{ shipments.length }} 条记录</text>
            </view>
          </view>
          <view v-if="detailLoading" class="empty-box">
            <text class="empty-text">正在加载记录...</text>
          </view>
          <view v-else-if="shipments.length === 0" class="empty-box">
            <text class="empty-text">暂无发货记录</text>
          </view>
          <view v-else class="shipment-list">
            <view v-for="item in shipments" :key="item.id" class="shipment-card">
              <view class="shipment-head">
                <view class="shipment-main">
                  <text class="shipment-title">{{ displayText(item.shipment_no || item.shipmentNo) }}</text>
                  <text class="shipment-subtitle">{{ displayText(item.order_no || shipmentOrderNo(item)) }} / {{ formatDateText(item.shipped_at || item.shippedAt, true) }}</text>
                </view>
                <uni-tag :text="shipmentStatusLabel(item.status)" :type="shipmentStatusType(item.status)" size="small" :circle="true" />
              </view>
              <view class="shipment-meta">
                <text>物流 {{ displayText(item.logistics_company || item.logisticsCompany) }}</text>
                <text>运单 {{ displayText(item.tracking_no || item.trackingNo) }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </z-paging>

    <view v-if="orders.length" class="bottom-bar">
      <view class="bottom-copy">
        <text class="bottom-title">已选 {{ selectedOrderIds.length }} 张</text>
        <text class="bottom-subtitle">{{ bottomHintText }}</text>
      </view>
      <button class="primary-btn bottom-btn" :disabled="!selectedOrderIds.length || detailLoading || !shippablePartCount" @click="openShip">
        新建发货
      </button>
    </view>

    <uni-popup ref="shipPopup" type="bottom" background-color="#ffffff">
      <view class="sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">新建成品发货</text>
            <text class="sheet-subtitle">{{ selectedOrderIds.length }} 张工单 / {{ selectedShipLineCount }} 项明细 / 共 {{ formatNumberText(selectedShipQty, 0) }} 件</text>
          </view>
          <button class="sheet-close" @click="closeShip">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="form-grid">
          <view class="field-block">
            <text class="field-label">物流公司</text>
            <input v-model="shipForm.logisticsCompany" class="input" placeholder="请输入物流公司" placeholder-class="placeholder" />
          </view>
          <view class="field-block">
            <text class="field-label">运单号</text>
            <input v-model="shipForm.trackingNo" class="input" placeholder="请输入运单号" placeholder-class="placeholder" />
          </view>
          <view class="field-block wide">
            <text class="field-label">发货地</text>
            <input v-model="shipForm.shipFrom" class="input" placeholder="请输入发货地" placeholder-class="placeholder" />
          </view>
          <view class="field-block wide">
            <text class="field-label">收货地</text>
            <input v-model="shipForm.shipTo" class="input" placeholder="请输入收货地" placeholder-class="placeholder" />
          </view>
        </view>

        <view class="sheet-actions">
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitShip">提交发货</button>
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
import { authGuard } from '../router/guard'
import { processorApi } from '../api/processor/processor'
import { useToast } from '../hooks/useToast'
import { displayText, formatDateText, formatNumberText, orderStageText } from '../shared'

const toast = useToast()
const paging = ref(null)
const shipPopup = ref(null)
const orders = ref([])
const selectedOrderIds = ref([])
const allParts = ref([])
const shipments = ref([])
const loading = ref(false)
const detailLoading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const submitting = ref(false)
const routeKeyword = ref('')
const orderPartsCache = new Map()
const shipmentQrDraft = ref({})
const shipperAddress = ref('')
const shipForm = reactive({
  logisticsCompany: '',
  trackingNo: '',
  shipFrom: '',
  shipTo: '青岛瑞利杰金属有限公司',
})

const shippableParts = computed(() => allParts.value.filter((part) => remainQty(part) > 0))
const shippablePartCount = computed(() => shippableParts.value.length)
const selectedShipLineCount = computed(() => shippableParts.value.length)
const selectedShipQty = computed(() =>
  shippableParts.value.reduce((total, part) => total + remainQty(part), 0)
)
const selectedSummaryText = computed(() => {
  if (!selectedOrderIds.value.length) return `可发货 ${orders.value.length} 张工单`
  return `已选 ${selectedOrderIds.value.length} 张工单，可发 ${shippablePartCount.value} 个零件`
})
const bottomHintText = computed(() => {
  if (!selectedOrderIds.value.length) return '先选择需要发货的工单'
  if (detailLoading.value) return '正在加载零件明细'
  return `${selectedShipLineCount.value} 项明细，共 ${formatNumberText(selectedShipQty.value, 0)} 件待提交`
})

function availableOrder(order = {}) {
  return order.status === 'open'
    && ['producing', 'shipping'].includes(order.stage)
    && order.can_product_ship !== false
}

function recordOf(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function rowsOf(value) {
  return Array.isArray(value) ? value : []
}

function textOf(value) {
  return value == null ? '' : String(value).trim()
}

function normalizeContextOrder(value) {
  const order = recordOf(value)
  const id = Number(order.id ?? order.orderId ?? order.order_id)
  if (!Number.isFinite(id) || id <= 0) return null
  return {
    id,
    order_no: textOf(order.orderNo ?? order.order_no),
    project_no: textOf(order.projectNo ?? order.project_no),
    project_name: textOf(order.projectName ?? order.project_name),
    stage: textOf(order.stage),
    status: textOf(order.status),
    delivery_date: order.planDeliveryDate ?? order.plan_delivery_date ?? null,
    supplier_address: textOf(order.supplierAddress ?? order.supplier_address),
    pending_part_count: Number(order.pendingPartCount ?? order.pending_part_count ?? 0) || 0,
    can_product_ship: Boolean(order.canProductShip ?? order.can_product_ship),
  }
}

function normalizeContextPart(value) {
  const part = recordOf(value)
  const id = Number(part.orderPartId ?? part.order_part_id ?? part.id)
  const orderId = Number(part.orderId ?? part.order_id)
  const remainingQty = Number(part.remainingQty ?? part.remaining_qty ?? 0) || 0
  if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(orderId) || orderId <= 0 || remainingQty <= 0) return null
  return {
    id,
    order_id: orderId,
    order_no: textOf(part.orderNo ?? part.order_no),
    part_no: textOf(part.partNo ?? part.part_no),
    part_name: textOf(part.partName ?? part.part_name),
    mold_code: textOf(part.moldNo ?? part.mold_no ?? part.moldCode ?? part.mold_code),
    order_qty: Number(part.orderQty ?? part.order_qty ?? 0) || 0,
    product_shipped_qty: Number(part.shippedQty ?? part.shipped_qty ?? part.productShippedQty ?? part.product_shipped_qty ?? 0) || 0,
    remaining_qty: remainingQty,
  }
}

function fetchOrderParts(orderId) {
  return orderPartsCache.get(String(orderId)) || []
}

function completePaging(success = true) {
  if (!paging.value) return
  if (success && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(orders.value, true)
    return
  }
  if (success && typeof paging.value.complete === 'function') paging.value.complete(orders.value)
  if (!success && typeof paging.value.completeByError === 'function') paging.value.completeByError('加载失败')
}

function refreshList() {
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload()
    return
  }
  queryOrders()
}

async function queryOrders() {
  if (!initialized.value) {
    completePaging(true)
    return
  }
  loading.value = true
  try {
    const res = await processorApi.getProductShipmentContext()
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载可发货工单失败')
      completePaging(false)
      return
    }
    const context = recordOf(res.data)
    const contextParts = rowsOf(context.rows).map(normalizeContextPart).filter(Boolean)
    const ordersById = new Map(rowsOf(context.orders).map(normalizeContextOrder).filter(Boolean).map((order) => [order.id, order]))
    const partsByOrder = new Map()
    contextParts.forEach((part) => {
      if (!partsByOrder.has(part.order_id)) partsByOrder.set(part.order_id, [])
      partsByOrder.get(part.order_id).push(part)
    })
    const word = routeKeyword.value.toLowerCase()
    orderPartsCache.clear()
    const candidates = Array.from(partsByOrder.entries()).map(([orderId, parts]) => {
      const order = ordersById.get(orderId) || {}
      const fallback = parts[0] || {}
      const normalized = {
        ...order,
        id: orderId,
        order_no: order.order_no || fallback.order_no,
        project_no: order.project_no || '',
        project_name: order.project_name || '',
        stage: order.stage || 'shipping',
        status: order.status || 'open',
        can_product_ship: true,
        pending_part_count: order.pending_part_count || parts.length,
      }
      orderPartsCache.set(String(orderId), parts)
      return normalized
    }).filter((order) =>
      availableOrder(order)
      && (!word || [order.id, order.order_no, order.project_no, order.project_name].join(' ').toLowerCase().includes(word))
    )
    orders.value = candidates
    selectedOrderIds.value = selectedOrderIds.value.filter((id) => orders.value.some((order) => String(order.id) === String(id)))
    const shipper = recordOf(context.shipper)
    shipperAddress.value = textOf(shipper.address)
    shipmentQrDraft.value = recordOf(context.qrDraft ?? context.qr_draft)
    loaded.value = true
    completePaging(true)
    if (selectedOrderIds.value.length) await loadSelectedDetails()
  } catch (error) {
    toast.showErrorToast(error?.message || '加载可发货工单失败')
    completePaging(false)
  } finally {
    loading.value = false
  }
}

function isSelected(orderId) {
  return selectedOrderIds.value.some((id) => String(id) === String(orderId))
}

async function toggleOrder(order) {
  if (isSelected(order.id)) {
    selectedOrderIds.value = selectedOrderIds.value.filter((id) => String(id) !== String(order.id))
  } else {
    selectedOrderIds.value = [...selectedOrderIds.value, order.id]
  }
  await loadSelectedDetails()
}

function orderPartCount(order = {}) {
  return Number(order.pending_part_count ?? order.pendingPartCount ?? 0) || fetchOrderParts(order.id).length
}

function orderStageClass(stage) {
  return `stage-pill ${stage || 'default'}`
}

function selectedOrders() {
  return selectedOrderIds.value
    .map((id) => orders.value.find((order) => String(order.id) === String(id)))
    .filter(Boolean)
}

async function loadSelectedDetails() {
  if (!selectedOrderIds.value.length) {
    allParts.value = []
    shipments.value = []
    return
  }
  detailLoading.value = true
  try {
    const selected = selectedOrders()
    allParts.value = selected.flatMap((order) =>
      fetchOrderParts(order.id).map((part) => ({
        ...part,
        order_id: order.id,
        order_no: order.order_no,
      }))
    )
    const shipmentResults = await Promise.all(selected.map(async (order) => {
      const res = await processorApi.listProductShipments(order.id)
      return { order, shipments: res.code === API_CODE_SUCCESS && Array.isArray(res.data) ? res.data : [] }
    }))
    shipments.value = shipmentResults.flatMap(({ order, shipments: list }) =>
      list.map((item) => ({ ...item, order_id: order.id, order_no: order.order_no }))
    )
  } finally {
    detailLoading.value = false
  }
}

function partKey(part) {
  return `${part.order_id}-${part.id || part.part_no || part.partNo}`
}

function remainQty(part) {
  const contextRemainingQty = Number(part.remaining_qty ?? part.remainingQty)
  if (Number.isFinite(contextRemainingQty)) return Math.max(0, contextRemainingQty)
  return Math.max(0, Number(part.order_qty || part.orderQty || 0) - Number(part.product_shipped_qty || part.productShippedQty || 0))
}

function openShip() {
  if (!selectedOrderIds.value.length) {
    toast.showToast('请先选择工单')
    return
  }
  if (!shippablePartCount.value) {
    toast.showToast('所选工单已达到发货总数')
    return
  }
  const firstOrder = selectedOrders()[0] || {}
  shipForm.logisticsCompany = ''
  shipForm.trackingNo = ''
  shipForm.shipFrom = shipperAddress.value || firstOrder.supplier_address || firstOrder.supplierAddress || ''
  shipForm.shipTo = '青岛瑞利杰金属有限公司'
  shipPopup.value?.open()
}

function closeShip() {
  shipPopup.value?.close()
}

async function submitShip() {
  const lines = shippableParts.value.map((part) => ({ part, qty: remainQty(part) }))
  if (!lines.length) {
    toast.showToast('当前没有剩余可发数量')
    return
  }
  const groups = lines.reduce((map, item) => {
    const orderId = item.part.order_id
    if (!map[orderId]) map[orderId] = []
    map[orderId].push({ order_part_id: item.part.id, qty: item.qty })
    return map
  }, {})

  submitting.value = true
  try {
    const response = await processorApi.createProductShipmentBatch({
      orders: Object.entries(groups).map(([orderId, groupLines]) => ({ order_id: Number(orderId), lines: groupLines })),
      logistics_company: shipForm.logisticsCompany || null,
      tracking_no: shipForm.trackingNo || null,
      ship_from: shipForm.shipFrom || null,
      ship_to: shipForm.shipTo || null,
      qr_token: textOf(shipmentQrDraft.value.token) || null,
      qr_version: Number(shipmentQrDraft.value.version) || null,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '发货失败')
      return
    }
    toast.showSuccessToast('发货已提交')
    closeShip()
    await loadSelectedDetails()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function shipmentOrderNo(item) {
  const order = orders.value.find((row) => String(row.id) === String(item.order_id || item.orderId))
  return order?.order_no || ''
}

function shipmentStatusLabel(status) {
  return {
    in_transit: '在途',
    partial_received: '部分收货',
    received: '已收货',
  }[status] || displayText(status)
}

function shipmentStatusType(status) {
  return {
    in_transit: 'warning',
    partial_received: 'default',
    received: 'success',
  }[status] || 'default'
}

async function initPage(options = {}) {
  const passed = await authGuard(['entrust:fulfillment:product:ship'], ['processor'])
  if (!passed) return
  initialized.value = true
  routeKeyword.value = String(options.keyword || '').trim()
  nextTick(refreshList)
}

onLoad(initPage)
onShow(() => {
  if (initialized.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card, .section-card, .empty-card { background:#fff; border:2rpx solid #e6ebf2; border-radius:16rpx; box-shadow:0 10rpx 26rpx rgba(15,23,42,.06); }
.summary-card, .section-card { padding:24rpx; }
.summary-head, .section-head, .order-head, .part-head, .shipment-head, .sheet-head, .sheet-actions { display:flex; align-items:center; }
.summary-head, .section-head, .sheet-head { justify-content:space-between; gap:16rpx; }
.summary-main, .order-main, .part-main, .shipment-main, .sheet-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.25; font-weight:800; color:#162033; }
.page-subtitle, .section-subtitle, .order-subtitle, .part-subtitle, .shipment-subtitle, .empty-desc, .sheet-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.content-list { padding:10rpx 24rpx 150rpx; }
.section-card + .section-card { margin-top:18rpx; }
.section-title { display:block; font-size:29rpx; line-height:1.25; font-weight:800; color:#162033; }
.order-list, .part-list, .shipment-list { margin-top:18rpx; }
.order-card, .part-card, .shipment-card, .empty-box { border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.order-card { position:relative; padding:18rpx; overflow:hidden; }
.order-card.active { background:#f8fbff; border-color:#2f7df6; }
.order-card.active::before { content:''; position:absolute; left:0; top:0; bottom:0; width:8rpx; background:#2f7df6; }
.order-card + .order-card, .part-card + .part-card, .shipment-card + .shipment-card { margin-top:14rpx; }
.order-title, .part-title, .shipment-title, .sheet-title { display:block; font-size:27rpx; line-height:1.35; font-weight:800; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.check-dot { flex-shrink:0; width:38rpx; height:38rpx; border-radius:999rpx; border:2rpx solid #cbd5e1; display:flex; align-items:center; justify-content:center; background:#fff; }
.check-dot.checked { border-color:#2f7df6; background:#2f7df6; }
.order-meta, .part-progress, .shipment-meta { display:flex; align-items:center; flex-wrap:wrap; gap:10rpx; margin-top:14rpx; }
.part-progress text, .shipment-meta text { font-size:22rpx; color:#64748b; }
.stage-pill, .meta-pill { min-height:40rpx; padding:0 12rpx; border-radius:10rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.stage-pill text, .meta-pill text { font-size:22rpx; line-height:1.2; font-weight:700; }
.stage-pill { background:#eef4ff; border:2rpx solid #bfdbfe; }
.stage-pill text { color:#1d4ed8; }
.stage-pill.material_receiving { background:#fff7ed; border-color:#fed7aa; }
.stage-pill.material_receiving text { color:#c2410c; }
.stage-pill.producing { background:#eaf7ef; border-color:#bbf7d0; }
.stage-pill.producing text { color:#15803d; }
.stage-pill.shipping { background:#eef2ff; border-color:#c7d2fe; }
.stage-pill.shipping text { color:#4f46e5; }
.meta-pill { background:#ffffff; border:2rpx solid #e6ebf2; }
.meta-pill text { color:#64748b; font-weight:600; }
.part-card, .shipment-card { padding:18rpx; }
.remain-text { flex-shrink:0; font-size:24rpx; font-weight:800; color:#2f7df6; }
.field-label { flex-shrink:0; font-size:24rpx; color:#334155; font-weight:700; }
.input { width:100%; box-sizing:border-box; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#fff; color:#162033; font-size:26rpx; }
.input { height:72rpx; padding:0 18rpx; }
.empty-card { min-height:300rpx; margin:16rpx 24rpx 0; padding:22rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:14rpx; font-size:28rpx; font-weight:800; color:#334155; }
.empty-box { min-height:130rpx; padding:22rpx; display:flex; align-items:center; justify-content:center; }
.empty-text { font-size:24rpx; color:#94a3b8; }
.primary-btn, .ghost-btn, .sheet-close { height:64rpx; min-height:0; margin:0; border:none; border-radius:12rpx; font-size:24rpx; font-weight:800; display:flex; align-items:center; justify-content:center; }
.primary-btn { background:#2f7df6; color:#fff; }
.ghost-btn { background:#fff; color:#334155; border:2rpx solid #dbe3ee; }
.bottom-bar { position:fixed; left:0; right:0; bottom:0; z-index:20; padding:16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); background:rgba(255,255,255,.96); border-top:2rpx solid #e6ebf2; display:flex; align-items:center; gap:16rpx; box-shadow:0 -10rpx 24rpx rgba(15,23,42,.06); }
.bottom-copy { flex:1; min-width:0; }
.bottom-title { display:block; font-size:26rpx; line-height:1.25; font-weight:800; color:#162033; }
.bottom-subtitle { display:block; margin-top:6rpx; font-size:22rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.bottom-btn { flex-shrink:0; min-width:180rpx; padding:0 22rpx; }
.sheet { padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); max-height:82vh; border-radius:28rpx 28rpx 0 0; background:#fff; }
.sheet-close { flex-shrink:0; width:60rpx; padding:0; background:#f8fafc; }
.form-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14rpx; margin-top:20rpx; }
.field-block { min-width:0; }
.field-block.wide { grid-column:1 / -1; }
.field-block .field-label { display:block; margin-bottom:10rpx; }
.sheet-actions { gap:12rpx; margin-top:22rpx; }
.action-btn { flex:1; min-width:0; }
.placeholder { color:#94a3b8; }
button[disabled] { opacity:.55; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.summary-head, .section-head, .order-head, .part-head, .shipment-head, .sheet-head, .sheet-actions, .bottom-bar { gap:0; }
.summary-head > * + *, .section-head > * + *, .order-head > * + *, .part-head > * + *, .shipment-head > * + *, .sheet-head > * + *, .sheet-actions > * + *, .bottom-bar > * + * { margin-left:12rpx; }
.order-meta, .part-progress, .shipment-meta { gap:0; }
.order-meta > * + *, .part-progress > * + *, .shipment-meta > * + * { margin-left:10rpx; }
.order-meta > *:nth-child(n + 4), .part-progress > *:nth-child(n + 4), .shipment-meta > *:nth-child(n + 4) { margin-top:10rpx; }
.form-grid { gap:0; }
.form-grid > *:not(:nth-child(2n + 1)) { margin-left:14rpx; }
.form-grid > *:nth-child(n + 3) { margin-top:14rpx; }
.form-grid > *.wide { margin-left:0 !important; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
