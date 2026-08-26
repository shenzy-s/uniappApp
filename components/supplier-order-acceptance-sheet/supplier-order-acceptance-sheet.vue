<template>
  <uni-popup ref="popup" type="bottom" background-color="#ffffff">
    <view class="acceptance-sheet">
      <view class="sheet-head">
        <view>
          <text class="sheet-title">{{ readonly ? '订单明细' : '确认接单' }}</text>
          <text class="sheet-subtitle">{{ orderNumber }}</text>
        </view>
        <button class="close-button" :disabled="submitting" @click="close">
          <uni-icons type="closeempty" size="23" color="#64748b" />
        </button>
      </view>

      <scroll-view class="sheet-body" scroll-y :show-scrollbar="false">
        <template v-if="readonly">
          <view class="readonly-summary">
            <view class="readonly-summary-head">
              <view>
                <text>订单总览</text>
                <text>采购订单号：{{ orderNumber }}</text>
              </view>
              <view class="readonly-status">
                <uni-icons type="checkmarkempty" size="18" color="#2f6f5f" />
                <view>
                  <text>订单状态</text>
                  <text>{{ orderStatusText }}</text>
                </view>
              </view>
            </view>
            <view class="readonly-tags">
              <text>公司仓库收货</text>
              <text>系统审批</text>
              <text>优先级 {{ displayValue(orderPriority) }}</text>
              <text>接单时间 {{ displayValue(acceptedTimeText) }}</text>
            </view>
          </view>

          <view class="readonly-meta-grid">
            <view>
              <text>采购方</text>
              <text>{{ displayValue(buyerName) }}</text>
            </view>
            <view>
              <text>来源申请</text>
              <text>{{ displayValue(requestNumber) }}</text>
            </view>
            <view>
              <text>订单交期</text>
              <text>{{ requiredDateText }}</text>
            </view>
            <view>
              <text>明细数</text>
              <text>{{ normalizedDetails.length }} 条</text>
            </view>
          </view>

          <view class="readonly-detail-panel">
            <view class="readonly-detail-head">
              <view>
                <text>料单明细</text>
                <text>共 {{ normalizedDetails.length }} 条，数量 {{ totalQuantityText }}</text>
              </view>
              <view class="readonly-amounts">
                <text>报价口径</text>
                <text>含税</text>
                <text>税率 {{ taxRateText }}</text>
                <text>CNY / 人民币</text>
                <text>合计 {{ totalAmountText }}</text>
              </view>
            </view>
            <view v-if="!normalizedDetails.length" class="detail-empty">暂无订单明细</view>
            <scroll-view v-else scroll-x class="readonly-table-scroll">
              <view class="readonly-table" :style="readonlyTableStyle">
                <view class="readonly-table-row readonly-table-head" :style="readonlyTableRowStyle">
                  <text>序号</text>
                  <text>物料号</text>
                  <text>物料名称</text>
                  <text>规格/型号</text>
                  <text>材质</text>
                  <text>已入库数量</text>
                  <text>单位</text>
                  <text v-if="showQuoteAndOrderPrices">报价</text>
                  <text>{{ showQuoteAndOrderPrices ? '接单价' : '单价' }}</text>
                  <text>数量</text>
                  <text>小计</text>
                  <text>图纸</text>
                </view>
                <view v-for="(item, index) in normalizedDetails" :key="item.key" class="readonly-table-row" :style="readonlyTableRowStyle">
                  <text>{{ index + 1 }}</text>
                  <text>{{ displayValue(item.materialNo) }}</text>
                  <text>{{ displayValue(item.materialName) }}</text>
                  <text>{{ displayValue(item.specification) }}</text>
                  <text>{{ displayValue(item.material) }}</text>
                  <text>{{ item.receivedQuantity }}</text>
                  <text>{{ displayValue(item.unit) }}</text>
                  <text v-if="showQuoteAndOrderPrices">{{ displayValue(item.supplierQuotedUnitPrice) }}</text>
                  <text>{{ displayValue(item.unitPrice) }}</text>
                  <text>{{ item.quantity }}</text>
                  <text>{{ displayValue(item.subtotal) }}</text>
                  <text>{{ item.drawingStatusLabel }}</text>
                </view>
              </view>
            </scroll-view>
          </view>
        </template>

        <template v-else>
        <view class="form-row readonly-row">
          <text class="field-label">采购订单</text>
          <text class="field-value">{{ orderNumber }}</text>
        </view>
        <view class="form-row readonly-row">
          <text class="field-label">要求交期</text>
          <text class="field-value">{{ requiredDateText }}</text>
        </view>
        <view v-if="!readonly" class="form-row">
          <text class="field-label required">承诺交期</text>
          <uni-datetime-picker
            v-model="promisedDeliveryDate"
            type="date"
            :clear-icon="false"
            :border="false"
          />
        </view>
        <view class="detail-head">
          <text class="detail-title">物料明细</text>
          <text class="detail-count">{{ normalizedDetails.length }} 条</text>
        </view>
        <view v-if="!normalizedDetails.length" class="detail-empty">暂无物料明细</view>
        <view v-else class="detail-list">
          <view v-for="item in normalizedDetails" :key="item.key" class="detail-row">
            <view class="detail-fields">
              <view>
                <text>物料号</text>
                <text>{{ item.materialNo || '-' }}</text>
              </view>
              <view>
                <text>物料名</text>
                <text>{{ item.materialName }}</text>
              </view>
              <view>
                <text>规格</text>
                <text>{{ item.specification }}</text>
              </view>
              <view>
                <text>模号</text>
                <text>{{ item.moldNo }}</text>
              </view>
              <view>
                <text>材质</text>
                <text>{{ item.material }}</text>
              </view>
              <view>
                <text>单位</text>
                <text>{{ item.unit }}</text>
              </view>
              <view>
                <text>已入库数量</text>
                <text>{{ item.receivedQuantity }}</text>
              </view>
              <view v-if="showQuoteAndOrderPrices">
                <text>报价</text>
                <text>{{ item.supplierQuotedUnitPrice }}</text>
              </view>
              <view>
                <text>{{ showQuoteAndOrderPrices ? '接单价' : '单价' }}</text>
                <text>{{ item.unitPrice }}</text>
              </view>
              <view>
                <text>数量</text>
                <text>{{ item.quantity }}</text>
              </view>
              <view>
                <text>小计</text>
                <text>{{ item.subtotal }}</text>
              </view>
              <view>
                <text>图纸</text>
                <text>{{ item.drawingStatusLabel }}</text>
              </view>
            </view>
          </view>
        </view>
        <view class="form-row">
          <text class="field-label">接单备注</text>
          <input v-model="remark" class="field-input" placeholder="可选" />
        </view>
        <view class="form-row">
          <text class="field-label">收货地址</text>
          <input v-model="receiveAddress" class="field-input" placeholder="请确认收货地址" />
        </view>
        </template>
        <view class="body-bottom-space" />
      </scroll-view>

      <view v-if="readonly" class="sheet-actions readonly-actions">
        <button class="download-button" :disabled="submitting || downloading" @click="requestDownload">
          <uni-icons type="download" size="18" color="#334155" />
          <text>{{ downloading ? '下载中...' : '下载明细' }}</text>
        </button>
        <button class="accept-button" :disabled="submitting" @click="requestShipment">
          <uni-icons type="paperplane" size="18" color="#ffffff" />
          <text>登记发货</text>
        </button>
      </view>
      <view v-else class="sheet-actions">
        <button class="download-button" :disabled="submitting || downloading" @click="requestDownload">
          <uni-icons type="download" size="18" color="#334155" />
          <text>{{ downloading ? '下载中...' : '下载明细' }}</text>
        </button>
        <button class="reject-button" :disabled="submitting" @click="requestReject">
          <uni-icons type="closeempty" size="18" color="#dc2626" />
          <text>拒绝</text>
        </button>
        <button class="accept-button" :disabled="submitting" @click="submitAccept">
          <uni-icons type="checkmarkempty" size="18" color="#ffffff" />
          <text>{{ submitting ? '提交中...' : '确认接单' }}</text>
        </button>
      </view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  order: {
    type: Object,
    default: () => ({})
  },
  details: {
    type: Array,
    default: () => []
  },
  submitting: {
    type: Boolean,
    default: false
  },
  readonly: {
    type: Boolean,
    default: false
  },
  downloading: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['accept', 'reject', 'ship', 'download'])

const DEFAULT_BUYER_COMPANY_NAME = '青岛瑞利杰金属有限公司'
const DEFAULT_RECEIVE_ADDRESS = '青岛城阳区政府'

const popup = ref(null)
const promisedDeliveryDate = ref('')
const remark = ref('')
const receiveAddress = ref('')

const orderNumber = computed(() => firstText(
  props.order.orderNo,
  props.order.order_no,
  props.order.purchaseOrderNo,
  props.order.purchase_order_no,
  props.order.id,
  '-'
))

const requiredDate = computed(() => firstText(
  props.order.requiredDeliveryDate,
  props.order.required_delivery_date,
  props.order.expectedDate,
  props.order.expected_date,
  props.order.deliveryDate,
  props.order.delivery_date
))

const requiredDateText = computed(() => formatDate(requiredDate.value) || '-')

const buyerName = computed(() => {
  const payload = recordValue(props.order.payload)
  const nestedOrder = recordValue(props.order.order)
  const nestedPayload = recordValue(nestedOrder.payload)
  return firstText(
    props.order.buyerCompanyName,
    props.order.buyer_company_name,
    props.order.purchaseCompanyName,
    props.order.purchase_company_name,
    payload.buyerCompanyName,
    payload.buyer_company_name,
    payload.purchaseCompanyName,
    payload.purchase_company_name,
    nestedOrder.buyerCompanyName,
    nestedOrder.buyer_company_name,
    nestedOrder.purchaseCompanyName,
    nestedOrder.purchase_company_name,
    nestedPayload.buyerCompanyName,
    nestedPayload.buyer_company_name,
    nestedPayload.purchaseCompanyName,
    nestedPayload.purchase_company_name,
    DEFAULT_BUYER_COMPANY_NAME
  )
})

const requestNumber = computed(() => firstText(
  props.order.requestNo,
  props.order.request_no,
  props.order.sourceRequestNo,
  props.order.source_request_no,
  props.order.applyNo,
  props.order.apply_no,
  props.order.purchaseRequestNo,
  props.order.purchase_request_no
))

const orderStatusText = computed(() => {
  const label = firstText(props.order.statusLabel, props.order.status_label, props.order.supplierConfirmStatusLabel, props.order.supplier_confirm_status_label)
  if (label) return label
  const status = Number(props.order.supplierConfirmStatus ?? props.order.supplier_confirm_status)
  if (status === 1) return '已接单'
  if (status === 2) return '已拒绝'
  return firstText(props.order.status, props.order.orderStatus, props.order.order_status, '跟单中')
})

const orderPriority = computed(() => firstText(props.order.priority, props.order.priorityLevel, props.order.priority_level, '1'))

const acceptedTimeText = computed(() => formatDateTime(firstText(
  props.order.acceptedAt,
  props.order.accepted_at,
  props.order.supplierConfirmedAt,
  props.order.supplier_confirmed_at,
  props.order.updatedAt,
  props.order.updated_at
)))

const taxRateText = computed(() => {
  const value = props.order.taxRate ?? props.order.tax_rate
  if (value === undefined || value === null || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return firstText(value, '-')
  return `${(number > 1 ? number : number * 100).toFixed(0)}%`
})

const totalAmountText = computed(() => moneyText(
  props.order.totalAmountWithTax ??
  props.order.total_amount_with_tax ??
  props.order.amountWithTax ??
  props.order.amount_with_tax ??
  props.order.totalAmount ??
  props.order.total_amount
))

const totalQuantityText = computed(() => {
  const total = normalizedDetails.value.reduce((sum, item) => sum + (Number(item.quantityRaw) || 0), 0)
  return formatQuantity(total)
})

const showQuoteAndOrderPrices = computed(() => priceDisplayMode(props.order) === 'quote_and_order_price')
const readonlyTableStyle = computed(() => ({
  width: showQuoteAndOrderPrices.value ? '1760rpx' : '1630rpx'
}))
const readonlyTableRowStyle = computed(() => ({
  gridTemplateColumns: showQuoteAndOrderPrices.value
    ? '80rpx 170rpx 190rpx 260rpx 120rpx 130rpx 100rpx 130rpx 130rpx 110rpx 140rpx 160rpx'
    : '80rpx 170rpx 190rpx 260rpx 120rpx 130rpx 100rpx 130rpx 110rpx 140rpx 160rpx'
}))

const normalizedDetails = computed(() => props.details.map((item, index) => ({
  key: firstText(item.id, item.purchaseOrderDetailId, item.purchase_order_detail_id, `${index}`),
  materialName: firstText(item.materialName, item.material_name, item.partName, item.part_name, '未命名物料'),
  materialNo: firstText(item.materialNo, item.material_no, item.partNo, item.part_no),
  moldNo: firstText(item.moldNo, item.mold_no, '-'),
  specification: firstText(item.specification, item.spec, item.model, '-'),
  material: firstText(item.material, item.materialGrade, item.material_grade, item.grade, '-'),
  unit: firstText(item.unit, item.unitName, item.unit_name, '-'),
  unitPrice: moneyText(item.unitPrice ?? item.unit_price ?? item.price),
  supplierQuotedUnitPrice: moneyText(item.supplierQuotedUnitPrice ?? item.supplier_quoted_unit_price),
  quantityRaw: item.quantity ?? item.purchaseQuantity ?? item.purchase_quantity,
  quantity: formatQuantity(item.quantity ?? item.purchaseQuantity ?? item.purchase_quantity),
  receivedQuantity: formatQuantity(item.receivedQuantity ?? item.received_quantity ?? item.inboundQuantity ?? item.inbound_quantity),
  subtotal: moneyText(item.amountWithTax ?? item.amount_with_tax ?? item.totalAmount ?? item.total_amount ?? item.subtotal),
  drawingStatusLabel: firstText(
    item.drawingStatusLabel,
    item.drawing_status_label,
    item.drawingStatus === 'has_drawing' || item.drawing_status === 'has_drawing' ? '有图' : '',
    '无图'
  )
})))

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}

function recordValue(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function formatDate(value) {
  const text = firstText(value)
  if (!text) return ''
  const matched = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (matched) return `${matched[1]}-${matched[2]}-${matched[3]}`
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function formatDateTime(value) {
  const text = firstText(value)
  if (!text) return ''
  const dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/)
  if (dateOnly) return dateOnly[4] ? `${dateOnly[1]}/${dateOnly[2]}/${dateOnly[3]} ${dateOnly[4]}:${dateOnly[5]}` : `${dateOnly[1]}/${dateOnly[2]}/${dateOnly[3]}`
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${date.getFullYear()}/${month}/${day} ${hour}:${minute}`
}

function formatQuantity(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return firstText(value, '-')
  return String(Number(number.toFixed(3)))
}

function moneyText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return firstText(value, '-')
  return number.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

function displayValue(value) {
  return firstText(value, '-')
}

function priceDisplayMode(source = {}) {
  const value = source.pricingDisplayMode ?? source.pricing_display_mode
  return value === 'quote_and_order_price' ? value : 'order_price_only'
}

function orderReceiveAddress(order = {}) {
  const payload = recordValue(order.payload)
  const nestedOrder = recordValue(order.order)
  const nestedPayload = recordValue(nestedOrder.payload)
  return firstText(
    order.receiveAddress,
    order.receive_address,
    order.receiveAddressSnapshot,
    order.receive_address_snapshot,
    order.receiverAddress,
    order.receiver_address,
    payload.receiveAddress,
    payload.receive_address,
    payload.receiveAddressSnapshot,
    payload.receive_address_snapshot,
    payload.receiverAddress,
    payload.receiver_address,
    nestedOrder.receiveAddress,
    nestedOrder.receive_address,
    nestedOrder.receiveAddressSnapshot,
    nestedOrder.receive_address_snapshot,
    nestedOrder.receiverAddress,
    nestedOrder.receiver_address,
    nestedPayload.receiveAddress,
    nestedPayload.receive_address,
    nestedPayload.receiveAddressSnapshot,
    nestedPayload.receive_address_snapshot,
    nestedPayload.receiverAddress,
    nestedPayload.receiver_address,
    DEFAULT_RECEIVE_ADDRESS
  )
}

function open() {
  promisedDeliveryDate.value = formatDate(firstText(
    props.order.promisedDeliveryDate,
    props.order.promised_delivery_date,
    props.order.supplierPromisedDeliveryDate,
    props.order.supplier_promised_delivery_date,
    requiredDate.value
  ))
  remark.value = ''
  receiveAddress.value = orderReceiveAddress(props.order)
  popup.value?.open?.('bottom')
}

function close() {
  popup.value?.close?.()
}

function requestReject() {
  popup.value?.close?.()
  emit('reject')
}

function requestShipment() {
  emit('ship', props.order)
}

function requestDownload() {
  emit('download', props.order)
}

function submitAccept() {
  if (props.readonly) return
  if (!promisedDeliveryDate.value) {
    uni.showToast({ title: '请选择承诺交期', icon: 'none' })
    return
  }
  emit('accept', {
    promisedDeliveryDate: promisedDeliveryDate.value,
    remark: remark.value,
    receiveAddress: receiveAddress.value
  })
}

defineExpose({ open, close })
</script>

<style scoped>
.acceptance-sheet { height:84vh; max-height:1240rpx; min-height:760rpx; padding-bottom:env(safe-area-inset-bottom); background:#f8fafc; display:flex; flex-direction:column; box-sizing:border-box; }
.sheet-head { flex:0 0 auto; min-height:104rpx; padding:22rpx 24rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.sheet-title { display:block; color:#0f172a; font-size:31rpx; font-weight:900; line-height:1.25; }
.sheet-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:23rpx; }
.close-button { width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:0; border-radius:12rpx; background:#eef2f7; display:flex; align-items:center; justify-content:center; }
.sheet-body { flex:1; min-height:0; }
.form-row { margin:0 24rpx; padding:22rpx 0; border-bottom:1rpx solid #e2e8f0; }
.field-label { display:block; margin-bottom:12rpx; color:#334155; font-size:25rpx; font-weight:800; }
.field-label.required::before { content:'*'; margin-right:5rpx; color:#ef4444; }
.readonly-row { display:grid; grid-template-columns:160rpx minmax(0, 1fr); align-items:center; gap:12rpx; }
.readonly-row .field-label { margin:0; }
.field-value { min-width:0; padding:16rpx 18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f1f5f9; color:#334155; font-size:25rpx; overflow-wrap:anywhere; }
.field-input { height:72rpx; min-height:72rpx; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#0f172a; font-size:25rpx; box-sizing:border-box; }
.readonly-summary { margin:22rpx 24rpx 0; padding:22rpx; border:1rpx solid #b8c9c5; border-radius:14rpx; background:#f8fbfa; }
.readonly-summary-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.readonly-summary-head > view:first-child { flex:1; min-width:0; display:grid; gap:6rpx; }
.readonly-summary-head > view:first-child text:first-child { color:#2f6f5f; font-size:22rpx; font-weight:900; }
.readonly-summary-head > view:first-child text:last-child { color:#0f172a; font-size:34rpx; line-height:1.25; font-weight:900; word-break:break-word; }
.readonly-status { flex:0 0 auto; min-width:150rpx; padding:10rpx 14rpx; border:1rpx solid #9fc5bb; border-radius:999rpx; background:#eef7f4; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.readonly-status text { display:block; color:#64748b; font-size:18rpx; line-height:1.2; }
.readonly-status text:last-child { margin-top:2rpx; color:#2f6f5f; font-size:22rpx; font-weight:900; }
.readonly-tags { margin-top:16rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.readonly-tags text { padding:6rpx 12rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#475569; font-size:20rpx; font-weight:700; }
.readonly-meta-grid { margin:18rpx 24rpx 0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.readonly-meta-grid > view { min-width:0; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; }
.readonly-meta-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.readonly-meta-grid text:first-child { color:#64748b; font-size:21rpx; }
.readonly-meta-grid text:last-child { margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.readonly-detail-panel { margin:18rpx 24rpx 0; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; }
.readonly-detail-head { display:grid; gap:12rpx; }
.readonly-detail-head > view:first-child { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.readonly-detail-head > view:first-child text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; }
.readonly-detail-head > view:first-child text:last-child { color:#64748b; font-size:21rpx; }
.readonly-amounts { padding:10rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:flex; flex-wrap:wrap; align-items:center; gap:8rpx; }
.readonly-amounts text { color:#475569; font-size:20rpx; font-weight:800; }
.readonly-amounts text:last-child { margin-left:auto; color:#0f172a; font-size:23rpx; font-weight:900; }
.readonly-table-scroll { margin-top:14rpx; width:100%; border:1rpx solid #dbe4ef; border-radius:12rpx; box-sizing:border-box; }
.readonly-table { background:#fff; }
.readonly-table-row { min-height:62rpx; display:grid; border-bottom:1rpx solid #dbe4ef; }
.readonly-table-row:last-child { border-bottom:0; }
.readonly-table-row text { min-width:0; padding:14rpx 12rpx; border-right:1rpx solid #dbe4ef; color:#334155; font-size:21rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.readonly-table-row text:last-child { border-right:0; }
.readonly-table-head { background:#eef3f8; }
.readonly-table-head text { color:#475569; font-weight:900; }
.detail-head { margin-top:18rpx; padding:20rpx 24rpx 14rpx; display:flex; align-items:center; justify-content:space-between; }
.detail-title { color:#0f172a; font-size:28rpx; font-weight:900; }
.detail-count { color:#64748b; font-size:23rpx; }
.detail-list { margin:0 24rpx; border-top:1rpx solid #dbe4ef; background:#fff; }
.detail-row { padding:20rpx 18rpx; border:1rpx solid #dbe4ef; border-top:0; }
.detail-fields { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:14rpx 18rpx; }
.detail-fields view { min-width:0; }
.detail-fields text:first-child { display:block; color:#94a3b8; font-size:21rpx; }
.detail-fields text:last-child { display:block; margin-top:4rpx; color:#334155; font-size:24rpx; font-weight:700; overflow-wrap:anywhere; }
.detail-empty { margin:0 24rpx; padding:36rpx 20rpx; border:1rpx solid #dbe4ef; background:#fff; color:#94a3b8; font-size:24rpx; text-align:center; }
.body-bottom-space { height:24rpx; }
.sheet-actions { flex:0 0 auto; padding:18rpx 24rpx; border-top:1rpx solid #dbe4ef; background:#fff; display:grid; grid-template-columns:minmax(0, .9fr) minmax(0, 1fr) minmax(0, 1.25fr); gap:14rpx; }
.readonly-actions { grid-template-columns:minmax(0, 1fr) minmax(0, 1.2fr); }
.sheet-actions button { height:78rpx; min-height:78rpx; margin:0; padding:0 18rpx; border-radius:12rpx; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:27rpx; font-weight:900; }
.download-button { border:1rpx solid #cbd5e1; background:#fff; color:#334155; }
.reject-button { border:1rpx solid #fecaca; background:#fff; color:#dc2626; }
.accept-button { border:0; background:#16a34a; color:#fff; }
.sheet-actions button[disabled] { opacity:.55; }
</style>
