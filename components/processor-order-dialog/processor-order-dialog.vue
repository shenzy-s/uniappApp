<template>
  <view class="order-dialog-layer">
    <view class="order-dialog-mask" @click="close"></view>
    <view class="order-sheet" @click.stop>
      <view class="sheet-head">
        <view class="sheet-main">
          <text class="sheet-title">{{ rejecting ? '拒绝接单' : '确认接单' }}</text>
          <text class="sheet-subtitle">{{ displayText(currentOrder.order_no, todoTitle || '待接工单') }}</text>
        </view>
        <button class="sheet-close" :disabled="submitting" @click="close">
          <uni-icons type="closeempty" size="24" color="#64748b" />
        </button>
      </view>

      <view v-if="loading" class="sheet-state">
        <text>正在加载工单详情...</text>
      </view>
      <view v-else-if="loadError" class="sheet-state error">
        <text>{{ loadError }}</text>
        <button class="retry-btn" @click="reload">重新加载</button>
      </view>

      <template v-else>
        <view class="sheet-scroll">
          <view class="order-head">
            <view>
              <text class="order-label">工单编号</text>
              <text class="order-number">{{ displayText(currentOrder.order_no) }}</text>
              <text class="order-project">{{ displayText(currentOrder.project_name) }} / {{ displayText(currentOrder.project_no) }}</text>
            </view>
            <text class="status-tag">待接单</text>
          </view>

          <view class="highlight-grid">
            <view>
              <text>{{ isOperationOutsource ? '采购报价' : '金额' }}</text>
              <text class="price">{{ moneyText(orderDisplayAmount) }}</text>
            </view>
            <view>
              <text>交期</text>
              <text>{{ formatDateText(currentOrder.delivery_date) }}</text>
            </view>
          </view>

          <view class="detail-grid">
            <view>
              <text>模具号</text>
              <text>{{ displayText(firstPart.moldCode) }}</text>
            </view>
            <view>
              <text>委外类型</text>
              <text>{{ outsourceTypeText(currentOrder.outsource_type) }}</text>
            </view>
            <view>
              <text>制单日期</text>
              <text>{{ formatDateText(currentOrder.created_at, true) }}</text>
            </view>
            <view>
              <text>明细数量</text>
              <text>{{ orderLines.length }} 项</text>
            </view>
          </view>

          <view class="line-section">
            <view class="line-section-head">
              <text>加工明细</text>
              <text>{{ orderLines.length }} 项</text>
            </view>
            <view v-if="!orderLines.length" class="line-empty">暂无加工明细</view>
            <view v-for="(line, index) in orderLines" :key="lineKey(line, index)" class="line-card">
              <view class="line-head">
                <view>
                  <text class="line-title">{{ displayText(line.part_no || line.partNo || line.part_code || line.partCode) }}</text>
                  <text class="line-subtitle">{{ displayText(line.part_name || line.partName) }} / {{ displayText(line.material) }}</text>
                </view>
                <text class="line-qty">x{{ quantityText(line.qty ?? line.quantity) }}</text>
              </view>
              <view class="line-meta">
                <text>规格：{{ displayText(line.spec || line.specification) }}</text>
                <text>工艺：{{ processText(line.processes) }}</text>
                <text v-if="isOperationOutsource" class="line-price">采购报价：{{ moneyText(lineAccountingAmount(line)) }}</text>
              </view>
            </view>
          </view>

          <view v-if="rejecting" class="reject-block">
            <text class="field-label">拒绝原因</text>
            <uni-data-checkbox v-model="rejectReasonCode" mode="button" :localdata="rejectReasonOptions" selected-color="#dc2626" />
          </view>
        </view>

        <view v-if="rejecting" class="sheet-actions">
          <button class="ghost-btn" :disabled="submitting" @click="cancelReject">返回</button>
          <button class="danger-btn" :disabled="submitting" @click="submitReject">
            {{ submitting ? '处理中...' : '确认拒绝' }}
          </button>
        </view>
        <view v-else class="sheet-actions">
          <button class="danger-outline-btn" :disabled="submitting" @click="startReject">拒绝</button>
          <button class="success-btn" :disabled="submitting" @click="requestAccept">
            {{ submitting ? '处理中...' : '确认接单' }}
          </button>
        </view>
      </template>
    </view>

    <view v-if="confirmingAccept" class="confirm-layer">
      <view class="confirm-mask" @click="cancelAccept"></view>
      <view class="confirm-card">
        <text class="confirm-title">确认接单</text>
        <text class="confirm-message">确认接单「{{ displayText(currentOrder.order_no) }}」？</text>
        <view class="confirm-actions">
          <button :disabled="submitting" @click="cancelAccept">取消</button>
          <button class="confirm-primary" :disabled="submitting" @click="submitAccept">
            {{ submitting ? '处理中...' : '确定' }}
          </button>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { API_CODE_SUCCESS } from '../../constants/app'
import { processorApi } from '../../api/processor/processor'
import { useToast } from '../../hooks/useToast'
import {
  displayText,
  firstPartFromScope,
  formatDateText,
  formatMoney,
  trimText,
} from '../../pages/processor/shared'

const props = defineProps({
  todo: {
    type: Object,
    default: () => ({}),
  },
})

const emit = defineEmits(['accepted', 'rejected', 'close'])
const toast = useToast()
const loading = ref(false)
const loadError = ref('')
const submitting = ref(false)
const currentOrder = ref({})
const currentTodo = ref({})
const rejecting = ref(false)
const rejectReasonCode = ref('')
const rejectReasonOptions = ref([])
const confirmingAccept = ref(false)
let loadSequence = 0

const todoTitle = computed(() => trimText(currentTodo.value?.title))
const orderLines = computed(() => {
  if (Array.isArray(currentOrder.value.parts)) return currentOrder.value.parts
  return Array.isArray(currentOrder.value.scope_json) ? currentOrder.value.scope_json : []
})
const firstPart = computed(() => firstPartFromScope(orderLines.value))
const priceView = computed(() => record(currentOrder.value.price_view || currentOrder.value.priceView))
const isOperationOutsource = computed(() => (
  trimText(currentOrder.value.outsource_type || currentOrder.value.outsourceType).toLowerCase() === 'operation' ||
  trimText(priceView.value.mode).toLowerCase() === 'operation_accounting'
))
const orderDisplayAmount = computed(() => isOperationOutsource.value
  ? firstNumber(
      priceView.value.accountingAmount,
      priceView.value.accounting_amount,
      currentOrder.value.accountingAmount,
      currentOrder.value.accounting_amount
    )
  : firstNumber(
      priceView.value.dealAmount,
      priceView.value.deal_amount,
      priceView.value.processorQuoteAmount,
      priceView.value.processor_quote_amount,
      currentOrder.value.total_amount,
      currentOrder.value.totalAmount,
      currentOrder.value.unit_price,
      currentOrder.value.unitPrice
    ))

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstNumber(...values) {
  for (const value of values) {
    if (value === null || value === undefined || value === '') continue
    const number = Number(value)
    if (Number.isFinite(number)) return number
  }
  return null
}

function moneyText(value) {
  const number = firstNumber(value)
  return number === null ? '—' : formatMoney(number)
}

function lineAccountingAmount(line = {}) {
  return firstNumber(
    line.accountingAmount,
    line.accounting_amount,
    line.referenceTotalAmount,
    line.reference_total_amount
  )
}

function todoPayload(todo = {}) {
  return record(record(todo).payload)
}

function targetOrderId(todo = {}) {
  const payload = todoPayload(todo)
  return payload.orderId || payload.order_id || todo.orderId || todo.order_id || todo.refId || todo.ref_id || ''
}

function targetOrderNo(todo = {}) {
  const payload = todoPayload(todo)
  return payload.orderNo || payload.order_no || todo.orderNo || todo.order_no || ''
}

function isPendingAccept(order = {}) {
  return order.status === 'open' && order.stage === 'pending_accept'
}

async function loadOrder(todo, sequence) {
  loading.value = true
  loadError.value = ''
  try {
    const orderId = targetOrderId(todo)
    const orderNo = targetOrderNo(todo)
    if (!orderId && !orderNo) {
      loadError.value = '待办缺少工单编号，请刷新待办后重试'
      return
    }
    const response = await processorApi.getOrderAcceptContext({ orderId, orderNo })
    if (sequence !== loadSequence) return
    if (response.code !== API_CODE_SUCCESS) {
      loadError.value = response.message || '加载工单失败'
      return
    }
    const order = record(response.data)
    if (!Object.keys(order).length) {
      loadError.value = '未找到这张工单，请刷新待办后重试'
      return
    }
    if (!isPendingAccept(order)) {
      loadError.value = order.status === 'rejected' ? '该工单已经拒绝' : '该工单已经处理'
      return
    }
    currentOrder.value = order
  } catch (error) {
    if (sequence === loadSequence) loadError.value = error?.message || '加载工单失败'
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}

async function initialize(todo = {}) {
  currentTodo.value = todo
  currentOrder.value = {}
  rejecting.value = false
  rejectReasonCode.value = ''
  rejectReasonOptions.value = []
  confirmingAccept.value = false
  const sequence = ++loadSequence
  await loadOrder(todo, sequence)
}

onMounted(() => initialize(props.todo))

function reload() {
  const sequence = ++loadSequence
  loadOrder(currentTodo.value, sequence)
}

function close() {
  if (submitting.value) return
  loadSequence += 1
  emit('close')
}

function outsourceTypeText(type) {
  return type === 'operation' ? '工序委外' : '零件委外'
}

function quantityText(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? String(Number(number.toFixed(3))) : '1'
}

function processText(value) {
  if (Array.isArray(value) && value.length) return value.join('、')
  return displayText(value)
}

function lineKey(line, index) {
  return `${line.part_no || line.partNo || line.part_code || line.partCode || 'line'}-${index}`
}

async function startReject() {
  rejectReasonOptions.value = []
  const response = await processorApi.listOrderRejectReasons()
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载拒单原因失败')
    return
  }
  rejectReasonOptions.value = (Array.isArray(response.data) ? response.data : [])
    .map((item) => ({ value: trimText(item?.code), text: trimText(item?.label) }))
    .filter((item) => item.value && item.text)
  if (!rejectReasonOptions.value.length) {
    toast.showErrorToast('暂无可用拒单原因，请联系管理员配置')
    return
  }
  rejecting.value = true
  rejectReasonCode.value = ''
}

function cancelReject() {
  rejecting.value = false
  rejectReasonCode.value = ''
}

function requestAccept() {
  if (!currentOrder.value?.id || submitting.value) return
  confirmingAccept.value = true
}

function cancelAccept() {
  if (submitting.value) return
  confirmingAccept.value = false
}

async function submitAccept() {
  if (!currentOrder.value?.id || submitting.value) return
  submitting.value = true
  try {
    const response = await processorApi.acceptOrder(currentOrder.value.id)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '接单失败')
      return
    }
    toast.showSuccessToast('已确认接单')
    confirmingAccept.value = false
    emit('accepted', { orderId: currentOrder.value.id, todoId: currentTodo.value.id })
    emit('close')
  } finally {
    submitting.value = false
  }
}

async function submitReject() {
  if (!currentOrder.value?.id) return
  if (!rejectReasonCode.value) {
    toast.showErrorToast('请选择拒单原因')
    return
  }
  submitting.value = true
  try {
    const response = await processorApi.rejectOrder(currentOrder.value.id, rejectReasonCode.value)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '拒绝失败')
      return
    }
    toast.showSuccessToast('已拒绝接单')
    emit('rejected', { orderId: currentOrder.value.id, todoId: currentTodo.value.id })
    emit('close')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.order-dialog-layer { position:fixed; z-index:1000; top:0; right:0; bottom:0; left:0; display:flex; align-items:flex-end; justify-content:center; }
.order-dialog-mask { position:absolute; z-index:0; top:0; right:0; bottom:0; left:0; background:rgba(15,23,42,.45); }
.order-sheet { position:relative; z-index:1; width:100%; height:86vh; max-height:1320rpx; padding-bottom:env(safe-area-inset-bottom); border-radius:28rpx 28rpx 0 0; background:#f4f7fb; display:flex; flex-direction:column; overflow:hidden; box-sizing:border-box; }
.sheet-head { flex:0 0 auto; padding:24rpx; border-bottom:2rpx solid #e6ebf2; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.sheet-main { flex:1; min-width:0; }
.sheet-title { display:block; color:#162033; font-size:30rpx; font-weight:900; }
.sheet-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sheet-close { flex:none; width:58rpx; height:58rpx; min-height:0; margin:0; padding:0; border:0; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.sheet-state { flex:1; min-height:360rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:20rpx; color:#64748b; font-size:25rpx; }
.sheet-state.error { color:#dc2626; }
.retry-btn { height:64rpx; min-height:0; margin:0; padding:0 24rpx; border:0; border-radius:12rpx; background:#2f7df6; color:#fff; font-size:24rpx; }
.sheet-scroll { flex:1; min-height:0; padding:22rpx 24rpx; overflow-y:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; box-sizing:border-box; }
.order-head { padding:20rpx; border:2rpx solid #e6ebf2; border-radius:16rpx; background:#fff; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.order-head>view { flex:1; min-width:0; }
.order-label { display:block; color:#94a3b8; font-size:21rpx; }
.order-number { display:block; margin-top:5rpx; color:#162033; font-size:29rpx; font-weight:900; overflow-wrap:anywhere; }
.order-project { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.4; }
.status-tag { flex:none; padding:7rpx 14rpx; border-radius:999rpx; background:#fff7ed; color:#d97706; font-size:21rpx; font-weight:800; }
.highlight-grid, .detail-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:14rpx; }
.highlight-grid>view, .detail-grid>view { min-width:0; padding:16rpx; border:2rpx solid #e6ebf2; border-radius:14rpx; background:#fff; }
.highlight-grid text, .detail-grid text { display:block; color:#94a3b8; font-size:21rpx; }
.highlight-grid text+text, .detail-grid text+text { margin-top:7rpx; color:#334155; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.highlight-grid text.price { color:#dc2626; }
.line-section { margin-top:18rpx; padding:18rpx; border:2rpx solid #e6ebf2; border-radius:16rpx; background:#fff; }
.line-section-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.line-section-head text:first-child { color:#162033; font-size:26rpx; font-weight:900; }
.line-section-head text:last-child { color:#94a3b8; font-size:21rpx; }
.line-card { margin-top:14rpx; padding:16rpx; border-radius:12rpx; background:#f8fafc; }
.line-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.line-head>view { flex:1; min-width:0; }
.line-title { display:block; color:#162033; font-size:25rpx; font-weight:900; }
.line-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:21rpx; }
.line-qty { flex:none; color:#2f7df6; font-size:22rpx; font-weight:800; }
.line-meta { margin-top:10rpx; display:grid; gap:5rpx; }
.line-meta text { color:#64748b; font-size:21rpx; line-height:1.4; }
.line-meta .line-price { margin-top:3rpx; color:#dc2626; font-size:23rpx; font-weight:900; }
.line-empty { padding:36rpx 0 20rpx; color:#94a3b8; font-size:23rpx; text-align:center; }
.reject-block { margin-top:18rpx; padding:18rpx; border:2rpx solid #fecaca; border-radius:14rpx; background:#fff; }
.field-label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:800; }
.textarea { width:100%; min-height:150rpx; padding:16rpx; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#162033; font-size:25rpx; box-sizing:border-box; }
.placeholder { color:#94a3b8; }
.sheet-actions { flex:0 0 auto; padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:2rpx solid #e6ebf2; background:#fff; display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.5fr); gap:14rpx; }
.sheet-actions button { height:74rpx; min-height:0; margin:0; border-radius:13rpx; font-size:25rpx; font-weight:900; }
.success-btn { border:0; background:#18a058; color:#fff; }
.danger-btn { border:0; background:#dc2626; color:#fff; }
.danger-outline-btn { border:2rpx solid #fecaca; background:#fff; color:#dc2626; }
.ghost-btn { border:2rpx solid #dbe3ee; background:#fff; color:#334155; }
.confirm-layer { position:absolute; z-index:5; top:0; right:0; bottom:0; left:0; display:flex; align-items:center; justify-content:center; padding:40rpx; box-sizing:border-box; }
.confirm-mask { position:absolute; top:0; right:0; bottom:0; left:0; background:rgba(15,23,42,.52); }
.confirm-card { position:relative; z-index:1; width:100%; max-width:600rpx; border-radius:18rpx; background:#fff; box-shadow:0 24rpx 60rpx rgba(15,23,42,.24); overflow:hidden; }
.confirm-title { display:block; padding:30rpx 30rpx 0; color:#0f172a; font-size:30rpx; font-weight:900; text-align:center; }
.confirm-message { display:block; padding:28rpx 30rpx 32rpx; color:#64748b; font-size:25rpx; line-height:1.5; text-align:center; }
.confirm-actions { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); border-top:2rpx solid #e6ebf2; }
.confirm-actions button { height:84rpx; min-height:0; margin:0; padding:0; border:0; border-radius:0; background:#fff; color:#334155; font-size:27rpx; }
.confirm-actions button+button { border-left:2rpx solid #e6ebf2; }
.confirm-actions .confirm-primary { color:#1677ff; font-weight:800; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.order-sheet .sheet-head { gap:0; }
.order-sheet .sheet-head > * + * { margin-left:16rpx; }
.order-sheet .highlight-grid,
.order-sheet .detail-grid {
  display:grid !important;
  flex-wrap:nowrap !important;
  grid-template-columns:repeat(2,minmax(0,1fr)) !important;
  gap:12rpx !important;
}
.order-sheet .highlight-grid > view,
.order-sheet .detail-grid > view {
  width:auto !important;
  margin:0 !important;
  margin-bottom:0 !important;
}
.order-sheet .sheet-actions { gap:0; }
.order-sheet .sheet-actions > * + * { margin-left:12rpx; }
/* #endif */
</style>
