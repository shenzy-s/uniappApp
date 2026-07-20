<template>
  <uni-popup ref="popup" type="bottom" background-color="#ffffff">
    <view class="acceptance-sheet">
      <view class="sheet-head">
        <view>
          <text class="sheet-title">确认接单</text>
          <text class="sheet-subtitle">{{ orderNumber }}</text>
        </view>
        <button class="close-button" :disabled="submitting" @click="close">
          <uni-icons type="closeempty" size="23" color="#64748b" />
        </button>
      </view>

      <scroll-view class="sheet-body" scroll-y :show-scrollbar="false">
        <view class="form-row readonly-row">
          <text class="field-label">采购订单</text>
          <text class="field-value">{{ orderNumber }}</text>
        </view>
        <view class="form-row readonly-row">
          <text class="field-label">要求交期</text>
          <text class="field-value">{{ requiredDateText }}</text>
        </view>
        <view class="form-row">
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
                <text>数量</text>
                <text>{{ item.quantity }}</text>
              </view>
            </view>
          </view>
        </view>
        <view class="body-bottom-space" />
      </scroll-view>

      <view class="sheet-actions">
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
  }
})

const emit = defineEmits(['accept', 'reject'])

const popup = ref(null)
const promisedDeliveryDate = ref('')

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

const normalizedDetails = computed(() => props.details.map((item, index) => ({
  key: firstText(item.id, item.purchaseOrderDetailId, item.purchase_order_detail_id, `${index}`),
  materialName: firstText(item.materialName, item.material_name, item.partName, item.part_name, '未命名物料'),
  materialNo: firstText(item.materialNo, item.material_no, item.partNo, item.part_no),
  specification: firstText(item.specification, item.spec, item.model, '-'),
  quantity: formatQuantity(item.quantity ?? item.purchaseQuantity ?? item.purchase_quantity)
})))

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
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

function formatQuantity(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return firstText(value, '-')
  return String(Number(number.toFixed(3)))
}

function open() {
  promisedDeliveryDate.value = formatDate(firstText(
    props.order.promisedDeliveryDate,
    props.order.promised_delivery_date,
    props.order.supplierPromisedDeliveryDate,
    props.order.supplier_promised_delivery_date,
    requiredDate.value
  ))
  popup.value?.open?.('bottom')
}

function close() {
  popup.value?.close?.()
}

function requestReject() {
  popup.value?.close?.()
  emit('reject')
}

function submitAccept() {
  if (!promisedDeliveryDate.value) {
    uni.showToast({ title: '请选择承诺交期', icon: 'none' })
    return
  }
  emit('accept', {
    promisedDeliveryDate: promisedDeliveryDate.value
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
.sheet-actions { flex:0 0 auto; padding:18rpx 24rpx; border-top:1rpx solid #dbe4ef; background:#fff; display:grid; grid-template-columns:minmax(0, 1fr) minmax(0, 1.5fr); gap:14rpx; }
.sheet-actions button { height:78rpx; min-height:78rpx; margin:0; padding:0 18rpx; border-radius:12rpx; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:27rpx; font-weight:900; }
.reject-button { border:1rpx solid #fecaca; background:#fff; color:#dc2626; }
.accept-button { border:0; background:#16a34a; color:#fff; }
.sheet-actions button[disabled] { opacity:.55; }
</style>
