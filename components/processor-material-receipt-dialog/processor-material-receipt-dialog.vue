<template>
  <view class="receipt-dialog-layer">
    <view class="receipt-dialog-mask" @click="close"></view>
    <view class="receipt-sheet" @click.stop>
      <view class="sheet-head">
        <view class="sheet-main">
          <text class="sheet-title">确认来料收货</text>
          <text class="sheet-subtitle">{{ displayText(currentShipment.shipmentNo, todoTitle || '来料确认') }}</text>
        </view>
        <button class="sheet-close" :disabled="submitting" @click="close">
          <uni-icons type="closeempty" size="24" color="#64748b" />
        </button>
      </view>

      <view v-if="loading" class="sheet-state">
        <text>正在加载来料明细...</text>
      </view>
      <view v-else-if="loadError" class="sheet-state error">
        <text>{{ loadError }}</text>
        <button class="retry-btn" @click="reload">重新加载</button>
      </view>

      <template v-else>
        <scroll-view class="sheet-scroll" scroll-y :show-scrollbar="false">
          <view class="shipment-summary">
            <view>
              <text>工单</text>
              <text>{{ displayText(currentShipment.orderNo) }}</text>
            </view>
            <view>
              <text>发货单</text>
              <text>{{ displayText(currentShipment.shipmentNo) }}</text>
            </view>
            <view v-if="shipmentLogistics">
              <text>物流信息</text>
              <text>{{ shipmentLogistics }}</text>
            </view>
          </view>

          <view class="line-section">
            <view class="line-section-head">
              <view>
                <text>来料明细</text>
                <text>{{ selectedLines.length }} 项已收 / {{ uncheckedLines.length }} 项异常</text>
              </view>
              <text>{{ pendingLines.length }} 项待确认</text>
            </view>

            <view v-if="!receiptLines.length" class="line-empty">当前发货单没有返回明细。</view>
            <view
              v-for="line in receiptLines"
              :key="lineKey(line)"
              :class="line.pending && lineSelected(line) ? 'receipt-line active' : 'receipt-line'"
              @click="toggleReceiptLine(line)"
            >
              <view class="line-head">
                <view>
                  <text class="line-title">{{ displayText(line.partNo) }}</text>
                  <text class="line-subtitle">{{ displayText(line.partName) }}</text>
                </view>
                <view v-if="line.pending" :class="lineSelected(line) ? 'check-dot checked' : 'check-dot'">
                  <uni-icons v-if="lineSelected(line)" type="checkmarkempty" size="16" color="#fff" />
                </view>
                <text v-else class="status-tag">{{ receiptStatusText(line.receiptStatus) }}</text>
              </view>

              <view class="qty-grid">
                <view><text>发货量</text><text>{{ formatNumberText(line.qty, 3) }}</text></view>
                <view><text>已收量</text><text>{{ formatNumberText(line.receivedQty, 3) }}</text></view>
              </view>
            </view>
          </view>

          <view v-if="uncheckedLines.length" class="field-block">
            <text class="field-label required">未收原因（{{ uncheckedLines.length }} 项）</text>
            <uni-data-checkbox v-model="exceptionReasonCodes" multiple mode="button" :localdata="exceptionReasonOptions" selected-color="#dc2626" />
          </view>

          <view class="field-block">
            <text class="field-label">备注</text>
            <textarea
              v-model="receiptNote"
              class="textarea"
              placeholder="选填，如有来料问题请说明"
              placeholder-class="placeholder"
            />
          </view>
        </scroll-view>

        <view class="sheet-actions">
          <view>
            <text>{{ selectedLines.length }} 项已收 / {{ uncheckedLines.length }} 项异常</text>
            <text>{{ selectedQuantityText }}</text>
          </view>
          <button class="confirm-btn" :disabled="submitting || !pendingLines.length" @click="submitReceipt">
            {{ submitting ? '提交中...' : '确认收货' }}
          </button>
        </view>
      </template>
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
  formatNumberText,
  receiptStatusText,
  trimText,
} from '../../pages/processor/shared'

const props = defineProps({
  todo: {
    type: Object,
    default: () => ({}),
  },
})

const emit = defineEmits(['received', 'close'])
const toast = useToast()
const loading = ref(false)
const loadError = ref('')
const submitting = ref(false)
const currentTodo = ref({})
const currentShipment = ref({})
const receiptLines = ref([])
const confirmedLineKeys = ref([])
const exceptionReasonOptions = ref([])
const exceptionReasonCodes = ref([])
const receiptNote = ref('')
let loadSequence = 0

const todoTitle = computed(() => trimText(currentTodo.value?.title))
const pendingLines = computed(() => receiptLines.value.filter((line) => line.pending))
const selectedLines = computed(() => pendingLines.value.filter(lineSelected))
const uncheckedLines = computed(() => pendingLines.value.filter((line) => !lineSelected(line)))
const shipmentLogistics = computed(() => [
  trimText(currentShipment.value.logisticsCompany),
  trimText(currentShipment.value.trackingNo),
].filter(Boolean).join(' · '))
const selectedQuantityText = computed(() => {
  const total = selectedLines.value.reduce((sum, line) => sum + Number(line.qty || 0), 0)
  return `确认数量 ${formatNumberText(total, 3)}`
})

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function rows(value) {
  const source = record(value)
  if (Array.isArray(value)) return value
  if (Array.isArray(source.data)) return source.data
  if (Array.isArray(source.rows)) return source.rows
  if (Array.isArray(record(source.data).rows)) return record(source.data).rows
  return []
}

function todoPayload(todo = {}) {
  return record(record(todo).payload)
}

function targetOrderId(todo = {}) {
  const payload = todoPayload(todo)
  return payload.orderId || payload.order_id || todo.orderId || todo.order_id || ''
}

function targetOrderNo(todo = {}) {
  const payload = todoPayload(todo)
  return payload.orderNo || payload.order_no || todo.orderNo || todo.order_no || ''
}

function targetShipmentId(todo = {}) {
  const payload = todoPayload(todo)
  return payload.shipmentId || payload.shipment_id || todo.shipmentId || todo.shipment_id || todo.refId || todo.ref_id || ''
}

function targetShipmentNo(todo = {}) {
  const payload = todoPayload(todo)
  return payload.shipmentNo || payload.shipment_no || todo.shipmentNo || todo.shipment_no || ''
}

function shipmentMatches(shipment = {}, todo = {}) {
  const shipmentId = targetShipmentId(todo)
  const shipmentNo = targetShipmentNo(todo)
  return (
    (shipmentId && String(shipment.id) === String(shipmentId))
    || (shipmentNo && String(shipment.shipment_no || shipment.shipmentNo) === String(shipmentNo))
  )
}

function lineKey(line = {}) {
  return `${line.shipmentId}-${line.id}`
}

function normalizeLine(line = {}, shipmentId = '') {
  const status = trimText(line.receipt_status || line.receiptStatus) || 'pending'
  const qty = Number(line.qty || 0)
  return {
    ...line,
    shipmentId,
    partNo: line.part_no || line.partNo || line.material_no || line.materialNo,
    partName: line.part_name || line.partName || line.material_name || line.materialName,
    receiptStatus: status,
    receivedQty: Number(line.received_qty ?? line.receivedQty ?? 0),
    qty: Number.isFinite(qty) ? qty : 0,
    pending: status === 'pending',
  }
}

function normalizeShipment(shipment = {}, order = {}) {
  const shipmentId = shipment.id || targetShipmentId(currentTodo.value)
  return {
    ...shipment,
    id: shipmentId,
    orderId: order.id || shipment.order_id || shipment.orderId || targetOrderId(currentTodo.value),
    orderNo: order.order_no || order.orderNo || shipment.order_no || shipment.orderNo || targetOrderNo(currentTodo.value),
    shipmentNo: shipment.shipment_no || shipment.shipmentNo || targetShipmentNo(currentTodo.value),
    logisticsCompany: shipment.logistics_company || shipment.logisticsCompany,
    trackingNo: shipment.tracking_no || shipment.trackingNo,
    lines: Array.isArray(shipment.lines)
      ? shipment.lines.map((line) => normalizeLine(line, shipmentId))
      : [],
  }
}

async function findTargetShipment(todo, sequence) {
  const directOrderId = targetOrderId(todo)
  let orders = []
  if (directOrderId) {
    orders = [{ id: directOrderId, order_no: targetOrderNo(todo) }]
  } else {
    const orderResponse = await processorApi.listOrders()
    if (sequence !== loadSequence) return null
    if (orderResponse.code !== API_CODE_SUCCESS) throw new Error(orderResponse.message || '加载工单失败')
    orders = rows(orderResponse)
  }

  for (const order of orders) {
    const shipmentResponse = await processorApi.listMaterialShipments(order.id)
    if (sequence !== loadSequence) return null
    if (shipmentResponse.code !== API_CODE_SUCCESS) continue
    const shipment = rows(shipmentResponse).find((item) => shipmentMatches(item, todo))
    if (shipment) return normalizeShipment(shipment, order)
  }
  return null
}

async function loadReceipt(todo, sequence) {
  loading.value = true
  loadError.value = ''
  try {
    const shipment = await findTargetShipment(todo, sequence)
    if (sequence !== loadSequence) return
    if (!shipment) {
      loadError.value = '未找到这张来料发货单，请刷新待办后重试'
      return
    }
    currentShipment.value = shipment
    receiptLines.value = shipment.lines
    confirmedLineKeys.value = shipment.lines.filter((line) => line.pending).map(lineKey)
    if (!shipment.lines.some((line) => line.pending)) {
      loadError.value = '该发货单已经完成收货'
    }
  } catch (error) {
    if (sequence === loadSequence) loadError.value = error?.message || '加载来料明细失败'
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}

async function initialize(todo = {}) {
  currentTodo.value = todo
  currentShipment.value = {}
  receiptLines.value = []
  confirmedLineKeys.value = []
  exceptionReasonOptions.value = []
  exceptionReasonCodes.value = []
  receiptNote.value = ''
  const sequence = ++loadSequence
  await Promise.all([loadReceipt(todo, sequence), loadExceptionReasonOptions(sequence)])
}

onMounted(() => initialize(props.todo))

function reload() {
  const sequence = ++loadSequence
  loadReceipt(currentTodo.value, sequence)
  loadExceptionReasonOptions(sequence)
}

function close() {
  if (submitting.value) return
  loadSequence += 1
  emit('close')
}

async function loadExceptionReasonOptions(sequence) {
  exceptionReasonOptions.value = []
  const response = await processorApi.listMaterialReceiptExceptionReasons()
  if (sequence !== loadSequence) return
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载收料异常原因失败')
    return
  }
  exceptionReasonOptions.value = (Array.isArray(response.data) ? response.data : [])
    .map((item) => ({ value: trimText(item?.code), text: trimText(item?.label) }))
    .filter((item) => item.value && item.text)
}

function lineSelected(line) {
  return confirmedLineKeys.value.includes(lineKey(line))
}

function toggleReceiptLine(line) {
  if (!line.pending) return
  const key = lineKey(line)
  confirmedLineKeys.value = confirmedLineKeys.value.includes(key)
    ? confirmedLineKeys.value.filter((item) => item !== key)
    : [...confirmedLineKeys.value, key]
}

async function submitReceipt() {
  if (!currentShipment.value.id || submitting.value || !pendingLines.value.length) return
  if (uncheckedLines.value.length && !exceptionReasonOptions.value.length) {
    toast.showErrorToast('暂无可用收料异常原因，请联系管理员配置')
    return
  }
  if (uncheckedLines.value.length && !exceptionReasonCodes.value.length) {
    toast.showToast('请选择未收原因')
    return
  }

  submitting.value = true
  try {
    const response = await processorApi.confirmMaterialReceipt(currentShipment.value.id, {
      confirmed_line_ids: selectedLines.value.map((line) => line.id),
      exception_reason_codes: uncheckedLines.value.length ? [...exceptionReasonCodes.value] : undefined,
      note: trimText(receiptNote.value) || undefined,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '收货失败')
      return
    }
    toast.showSuccessToast(uncheckedLines.value.length ? '已确认收货，未收明细已上报异常' : '已确认收货')
    emit('received', {
      shipmentId: currentShipment.value.id,
      todoId: currentTodo.value.id,
    })
    emit('close')
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.receipt-dialog-layer { position:fixed; z-index:1000; top:0; right:0; bottom:0; left:0; display:flex; align-items:flex-end; justify-content:center; }
.receipt-dialog-mask { position:absolute; z-index:0; top:0; right:0; bottom:0; left:0; background:rgba(15,23,42,.45); }
.receipt-sheet { position:relative; z-index:1; width:100%; height:86vh; max-height:1320rpx; padding-bottom:env(safe-area-inset-bottom); border-radius:28rpx 28rpx 0 0; background:#f4f7fb; display:flex; flex-direction:column; overflow:hidden; box-sizing:border-box; }
.sheet-head { flex:0 0 auto; padding:24rpx; border-bottom:2rpx solid #e6ebf2; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.sheet-main { flex:1; min-width:0; }
.sheet-title { display:block; color:#162033; font-size:30rpx; font-weight:900; }
.sheet-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sheet-close { flex:none; width:58rpx; height:58rpx; min-height:0; margin:0; padding:0; border:0; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.sheet-state { flex:1; min-height:360rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:20rpx; padding:30rpx; color:#64748b; font-size:25rpx; text-align:center; box-sizing:border-box; }
.sheet-state.error { color:#dc2626; }
.retry-btn { height:64rpx; min-height:0; margin:0; padding:0 24rpx; border:0; border-radius:12rpx; background:#2f7df6; color:#fff; font-size:24rpx; }
.sheet-scroll { flex:1; min-height:0; padding:22rpx 24rpx; box-sizing:border-box; }
.shipment-summary { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.shipment-summary view { min-width:0; padding:16rpx; border:2rpx solid #e6ebf2; border-radius:14rpx; background:#fff; }
.shipment-summary view:last-child:nth-child(3) { grid-column:1/-1; }
.shipment-summary text { display:block; color:#94a3b8; font-size:21rpx; }
.shipment-summary text+text { margin-top:6rpx; color:#162033; font-size:24rpx; font-weight:800; overflow-wrap:anywhere; }
.line-section { margin-top:18rpx; padding:18rpx; border:2rpx solid #e6ebf2; border-radius:16rpx; background:#fff; }
.line-section-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.line-section-head>view { min-width:0; display:grid; gap:4rpx; }
.line-section-head>view text:first-child { color:#162033; font-size:26rpx; font-weight:900; }
.line-section-head>view text:last-child,.line-section-head>text { color:#94a3b8; font-size:20rpx; }
.receipt-line { margin-top:14rpx; padding:16rpx; border:2rpx solid #e6ebf2; border-radius:14rpx; background:#f8fafc; }
.receipt-line.active { border-color:#2f7df6; background:#f8fbff; }
.line-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.line-head>view:first-child { flex:1; min-width:0; }
.line-title { display:block; color:#162033; font-size:25rpx; font-weight:900; }
.line-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:21rpx; }
.check-dot { flex:none; width:38rpx; height:38rpx; border:2rpx solid #cbd5e1; border-radius:50%; background:#fff; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.check-dot.checked { border-color:#2f7df6; background:#2f7df6; }
.status-tag { flex:none; padding:5rpx 10rpx; border-radius:999rpx; background:#ecfdf5; color:#047857; font-size:19rpx; font-weight:800; }
.qty-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; margin-top:13rpx; }
.qty-grid view { padding:12rpx; border:2rpx solid #e6ebf2; border-radius:11rpx; background:#fff; }
.qty-grid text { display:block; color:#94a3b8; font-size:20rpx; }
.qty-grid text+text { margin-top:5rpx; color:#334155; font-size:24rpx; font-weight:800; }
.received-field { margin-top:13rpx; display:grid; grid-template-columns:auto minmax(0,1fr); align-items:center; gap:12rpx; }
.received-field>text { color:#334155; font-size:22rpx; font-weight:800; }
.received-field input { width:100%; height:64rpx; padding:0 15rpx; border:2rpx solid #dbe3ee; border-radius:11rpx; background:#fff; color:#162033; font-size:24rpx; box-sizing:border-box; }
.line-empty { padding:36rpx 0 20rpx; color:#94a3b8; font-size:23rpx; text-align:center; }
.field-block { margin-top:18rpx; padding:18rpx; border:2rpx solid #e6ebf2; border-radius:16rpx; background:#fff; }
.field-label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:800; }
.field-label.required::before { content:'* '; color:#dc2626; }
.option-row { display:flex; flex-wrap:wrap; gap:10rpx; }
.option-btn { min-height:62rpx; margin:0; padding:0 18rpx; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#334155; font-size:23rpx; font-weight:800; }
.option-btn.active { border-color:#2f7df6; background:#eef4ff; color:#2f7df6; }
.textarea { width:100%; min-height:130rpx; padding:16rpx; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#162033; font-size:24rpx; box-sizing:border-box; }
.sheet-actions { flex:0 0 auto; padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:2rpx solid #e6ebf2; background:#fff; display:flex; align-items:center; gap:16rpx; }
.sheet-actions>view { flex:1; min-width:0; display:grid; gap:4rpx; }
.sheet-actions>view text:first-child { color:#162033; font-size:24rpx; font-weight:900; }
.sheet-actions>view text:last-child { color:#64748b; font-size:21rpx; }
.confirm-btn { flex:none; min-width:230rpx; height:72rpx; min-height:0; margin:0; padding:0 22rpx; border:0; border-radius:13rpx; background:#2f7df6; color:#fff; font-size:25rpx; font-weight:900; }
.placeholder { color:#94a3b8; }
button::after { border:none; }
</style>
