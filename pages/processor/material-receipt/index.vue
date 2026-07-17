<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="groups"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      @query="queryData"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <text class="page-title">原料收货</text>
            <text class="page-subtitle">待收货 {{ pendingLineCount }} 项 / 共 {{ totalLineCount }} 项</text>
          </view>
        </view>
      </template>

      <view v-if="loaded && groups.length === 0" class="empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无待收货原料</text>
        <text class="empty-desc">下拉刷新后重试</text>
      </view>

      <view v-else class="content-list">
        <view v-for="group in groups" :key="group.orderId" class="order-card">
          <view class="order-head">
            <view class="order-main">
              <text class="order-title">{{ displayText(group.orderNo) }}</text>
              <text class="order-subtitle">{{ group.receivedCount }}/{{ group.totalCount }} 已处理</text>
            </view>
            <view class="stage-pill">
              <text>{{ orderStageText(group.stage) }}</text>
            </view>
          </view>

          <view class="line-list">
            <view
              v-for="line in group.lines"
              :key="lineKey(line)"
              :class="lineSelected(line) ? 'line-card active' : 'line-card'"
              @click="toggleLine(line)"
            >
              <view class="line-head">
                <view class="line-main">
                  <text class="line-title">{{ displayText(line.part_no || line.partNo) }}</text>
                  <text class="line-subtitle">发货单 {{ displayText(line.shipmentNo) }}</text>
                </view>
                <view v-if="isPending(line)" :class="lineSelected(line) ? 'check-dot checked' : 'check-dot'">
                  <uni-icons v-if="lineSelected(line)" type="checkmarkempty" size="16" color="#ffffff" />
                </view>
                <uni-tag v-else :text="receiptStatusText(line.receipt_status || line.receiptStatus)" :type="receiptTagType(line)" size="small" :circle="true" />
              </view>

              <view class="qty-grid">
                <view class="qty-cell">
                  <text class="qty-label">发货量</text>
                  <text class="qty-value">{{ formatNumberText(line.qty, 0) }}</text>
                </view>
                <view class="qty-cell">
                  <text class="qty-label">已收量</text>
                  <text class="qty-value">{{ formatNumberText(line.received_qty || line.receivedQty, 0) }}</text>
                </view>
              </view>

              <button v-if="isPending(line)" class="primary-btn full-btn" @click.stop="openSingle(line)">确认收货</button>
            </view>
          </view>
        </view>
      </view>
    </z-paging>

    <view v-if="pendingLineCount" class="bottom-bar">
      <view class="bottom-copy">
        <text class="bottom-title">已选 {{ selectedLines.length }} 项</text>
        <text class="bottom-subtitle">{{ selectedLines.length ? '可批量确认收货' : '点选待收货明细' }}</text>
      </view>
      <button class="primary-btn bottom-btn" :disabled="!selectedLines.length" @click="openBatch">批量收货</button>
    </view>

    <uni-popup ref="confirmPopup" type="bottom" background-color="#ffffff">
      <view class="sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">{{ confirmMode === 'batch' ? '批量确认收货' : '确认收货' }}</text>
            <text class="sheet-subtitle">{{ confirmSubtitle }}</text>
          </view>
          <button class="sheet-close" @click="closeConfirm">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view v-if="confirmMode === 'single'" class="field-block">
          <text class="field-label required">实收数量</text>
          <input v-model="singleForm.receivedQtyText" class="input" type="number" placeholder="请输入实收数量" placeholder-class="placeholder" />
        </view>

        <view class="field-block">
          <text class="field-label">收货状态</text>
          <view class="option-row">
            <button
              v-for="item in receiptOptions"
              :key="item.value"
              :class="activeReceiptStatus === item.value ? 'option-btn active' : 'option-btn'"
              @click="setReceiptStatus(item.value)"
            >
              {{ item.label }}
            </button>
          </view>
        </view>

        <view v-if="activeReceiptStatus === 'problem'" class="field-block">
          <text class="field-label">问题描述</text>
          <textarea v-model="problemNote" class="textarea" placeholder="填写异常说明" placeholder-class="placeholder" />
        </view>

        <view v-if="confirmMode === 'batch'" class="batch-list">
          <view v-for="line in batchLines" :key="lineKey(line)" class="batch-line">
            <text class="batch-name">{{ displayText(line.part_no || line.partNo) }}</text>
            <text class="batch-qty">实收 {{ formatNumberText(line.qty, 0) }}</text>
          </view>
        </view>

        <button class="primary-btn full-btn" :disabled="submitting" @click="submitConfirm">提交</button>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { authGuard } from '../../../router/guard'
import { processorApi } from '../../../api/processor/processor'
import { useToast } from '../../../hooks/useToast'
import { displayText, formatNumberText, orderStageText, parseNumberInput, receiptStatusText } from '../shared'

const toast = useToast()
const paging = ref(null)
const confirmPopup = ref(null)
const groups = ref([])
const selectedKeys = ref([])
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const submitting = ref(false)
const confirmMode = ref('single')
const batchLines = ref([])
const problemNote = ref('')
const singleForm = reactive({
  shipmentId: '',
  lineId: '',
  partNo: '',
  qty: 0,
  receivedQtyText: '',
  receiptStatus: 'received',
})

const receiptOptions = [
  { label: '全部收到', value: 'received' },
  { label: '部分收货', value: 'partial' },
  { label: '有异常', value: 'problem' },
]

const allLines = computed(() => groups.value.flatMap((group) => group.lines || []))
const pendingLineCount = computed(() => allLines.value.filter(isPending).length)
const totalLineCount = computed(() => allLines.value.length)
const selectedLines = computed(() => allLines.value.filter((line) => selectedKeys.value.includes(lineKey(line)) && isPending(line)))
const activeReceiptStatus = computed(() => (confirmMode.value === 'batch' ? batchStatus.value : singleForm.receiptStatus))
const confirmSubtitle = computed(() => {
  if (confirmMode.value === 'batch') return `${batchLines.value.length} 项待确认`
  return displayText(singleForm.partNo)
})
const batchStatus = ref('received')
const routeTarget = ref({ shipmentId: '', orderId: '', orderNo: '', autoOpen: false, attempted: false })
const routeKeyword = ref('')

function lineKey(line) {
  return `${line.shipmentId}-${line.id}`
}

function isPending(line) {
  return (line.receipt_status || line.receiptStatus) === 'pending'
}

function lineSelected(line) {
  return selectedKeys.value.includes(lineKey(line))
}

function receiptTagType(line) {
  const status = line.receipt_status || line.receiptStatus
  if (status === 'received') return 'success'
  if (status === 'partial') return 'warning'
  if (status === 'problem') return 'error'
  return 'default'
}

function toggleLine(line) {
  if (!isPending(line)) return
  const key = lineKey(line)
  selectedKeys.value = selectedKeys.value.includes(key)
    ? selectedKeys.value.filter((item) => item !== key)
    : [...selectedKeys.value, key]
}

function completePaging(success = true) {
  if (!paging.value) return
  if (success && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(groups.value, true)
    return
  }
  if (success && typeof paging.value.complete === 'function') paging.value.complete(groups.value)
  if (!success && typeof paging.value.completeByError === 'function') paging.value.completeByError('加载失败')
}

function refreshList() {
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload()
    return
  }
  queryData()
}

async function queryData() {
  if (!initialized.value) {
    completePaging(true)
    return
  }
  loading.value = true
  selectedKeys.value = []
  try {
    const orderRes = await processorApi.listOrders()
    if (orderRes.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(orderRes.message || '加载工单失败')
      completePaging(false)
      return
    }
    const activeOrders = (orderRes.data || []).filter((order) =>
      order.status === 'open' && ['accepted', 'material_receiving', 'producing'].includes(order.stage)
    )
    const result = []
    for (const order of activeOrders) {
      const shipRes = await processorApi.listMaterialShipments(order.id)
      const shipments = shipRes.data || []
      const lines = shipments.flatMap((shipment) =>
        (shipment.lines || []).map((line) => ({
          ...line,
          shipmentId: shipment.id,
          shipmentNo: shipment.shipment_no || shipment.shipmentNo,
        }))
      )
      if (!lines.length) continue
      result.push({
        orderId: order.id,
        orderNo: order.order_no,
        stage: order.stage,
        lines,
        totalCount: lines.length,
        receivedCount: lines.filter((line) => !isPending(line)).length,
      })
    }
    const word = routeKeyword.value.toLowerCase()
    groups.value = word ? result.filter((group) => [group.orderId, group.orderNo, ...group.lines.flatMap((line) => [line.shipmentId, line.shipmentNo, line.part_no, line.partNo])].join(' ').toLowerCase().includes(word)) : result
    loaded.value = true
    completePaging(true)
    applyRouteTarget(groups.value)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载原料收货失败')
    completePaging(false)
  } finally {
    loading.value = false
  }
}

function applyRouteTarget(list = []) {
  const target = routeTarget.value
  if (!target.autoOpen || target.attempted) return
  target.attempted = true
  const group = list.find((item) =>
    (target.orderId && String(item.orderId) === String(target.orderId)) ||
    (target.orderNo && String(item.orderNo) === String(target.orderNo)) ||
    (target.shipmentId && item.lines?.some((line) => String(line.shipmentId) === String(target.shipmentId)))
  )
  const line = group?.lines?.find((item) => !target.shipmentId || String(item.shipmentId) === String(target.shipmentId))
  if (!group || !line) { toast.showToast('未找到指定收料记录，请检查是否已完成收货'); return }
  if (!isPending(line)) { toast.showToast('该收料记录已处理'); return }
  openSingle(line)
}

function openSingle(line) {
  confirmMode.value = 'single'
  singleForm.shipmentId = line.shipmentId
  singleForm.lineId = line.id
  singleForm.partNo = line.part_no || line.partNo
  singleForm.qty = Number(line.qty || 0)
  singleForm.receivedQtyText = String(line.qty || 0)
  singleForm.receiptStatus = 'received'
  problemNote.value = ''
  confirmPopup.value?.open()
}

function openBatch() {
  if (!selectedLines.value.length) return
  confirmMode.value = 'batch'
  batchLines.value = selectedLines.value.map((line) => ({ ...line }))
  batchStatus.value = 'received'
  problemNote.value = ''
  confirmPopup.value?.open()
}

function closeConfirm() {
  confirmPopup.value?.close()
}

function setReceiptStatus(status) {
  if (confirmMode.value === 'batch') batchStatus.value = status
  else singleForm.receiptStatus = status
}

async function submitConfirm() {
  const shipmentMap = {}
  if (confirmMode.value === 'single') {
    const qty = parseNumberInput(singleForm.receivedQtyText)
    if (qty == null || qty < 0 || qty > Number(singleForm.qty || 0)) {
      toast.showToast('实收数量不能超过发货数量')
      return
    }
    shipmentMap[singleForm.shipmentId] = [{
      line_id: singleForm.lineId,
      received_qty: qty,
      receipt_status: singleForm.receiptStatus,
      problem_note: problemNote.value || undefined,
    }]
  } else {
    batchLines.value.forEach((line) => {
      if (!shipmentMap[line.shipmentId]) shipmentMap[line.shipmentId] = []
      shipmentMap[line.shipmentId].push({
        line_id: line.id,
        received_qty: Number(line.qty || 0),
        receipt_status: batchStatus.value,
        problem_note: problemNote.value || undefined,
      })
    })
  }

  submitting.value = true
  try {
    const results = await Promise.all(
      Object.keys(shipmentMap).map((shipmentId) =>
        processorApi.confirmMaterialReceipt(shipmentId, { lines: shipmentMap[shipmentId] })
      )
    )
    const failed = results.find((res) => res.code !== API_CODE_SUCCESS)
    if (failed) {
      toast.showErrorToast(failed.message || '收货失败')
      return
    }
    toast.showSuccessToast(confirmMode.value === 'batch' ? '批量收货成功' : '已确认收货')
    closeConfirm()
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function initPage(options = {}) {
  const passed = await authGuard(['entrust:fulfillment:material:receipt'], ['processor'])
  if (!passed) return
  initialized.value = true
  routeTarget.value = { shipmentId: displayText(options.shipmentId || options.shipment_id, ''), orderId: displayText(options.orderId || options.order_id, ''), orderNo: displayText(options.orderNo || options.order_no, ''), autoOpen: String(options.autoOpen || options.auto_open) === '1', attempted: false }
  routeKeyword.value = displayText(options.keyword, '')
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
.summary-card, .order-card, .empty-card { background:#fff; border:2rpx solid #e6ebf2; border-radius:16rpx; box-shadow:0 10rpx 26rpx rgba(15,23,42,.06); }
.summary-card { padding:24rpx; }
.page-title { display:block; font-size:38rpx; line-height:1.25; font-weight:800; color:#162033; }
.page-subtitle, .order-subtitle, .line-subtitle, .empty-desc, .sheet-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.content-list { padding:10rpx 24rpx 150rpx; }
.order-card { padding:22rpx; margin-top:16rpx; }
.order-head, .line-head, .sheet-head, .option-row { display:flex; align-items:center; }
.order-head, .sheet-head { justify-content:space-between; gap:16rpx; }
.order-main, .line-main, .sheet-main { flex:1; min-width:0; }
.order-title, .line-title, .sheet-title { display:block; font-size:28rpx; line-height:1.35; font-weight:800; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.stage-pill { flex-shrink:0; min-height:44rpx; padding:0 14rpx; border-radius:12rpx; background:#fff7ed; border:2rpx solid #fed7aa; display:flex; align-items:center; justify-content:center; }
.stage-pill text { font-size:22rpx; font-weight:800; color:#c2410c; }
.line-list { margin-top:18rpx; }
.line-card { position:relative; overflow:hidden; padding:18rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.line-card + .line-card { margin-top:14rpx; }
.line-card.active { background:#f8fbff; border-color:#2f7df6; }
.line-card.active::before { content:''; position:absolute; left:0; top:0; bottom:0; width:8rpx; background:#2f7df6; }
.check-dot { flex-shrink:0; width:38rpx; height:38rpx; border-radius:999rpx; border:2rpx solid #cbd5e1; display:flex; align-items:center; justify-content:center; background:#fff; }
.check-dot.checked { border-color:#2f7df6; background:#2f7df6; }
.qty-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:14rpx; }
.qty-cell { min-width:0; padding:14rpx; border-radius:12rpx; background:#fff; border:2rpx solid #e6ebf2; }
.qty-label { display:block; font-size:21rpx; color:#94a3b8; }
.qty-value { display:block; margin-top:6rpx; font-size:26rpx; font-weight:800; color:#334155; }
.primary-btn { height:64rpx; min-height:0; margin:0; border:none; border-radius:12rpx; background:#2f7df6; color:#fff; font-size:24rpx; font-weight:800; display:flex; align-items:center; justify-content:center; }
.full-btn { width:100%; margin-top:16rpx; }
.empty-card { min-height:300rpx; margin:16rpx 24rpx 0; padding:22rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:14rpx; font-size:28rpx; font-weight:800; color:#334155; }
.bottom-bar { position:fixed; left:0; right:0; bottom:0; z-index:20; padding:16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); background:rgba(255,255,255,.96); border-top:2rpx solid #e6ebf2; display:flex; align-items:center; gap:16rpx; box-shadow:0 -10rpx 24rpx rgba(15,23,42,.06); }
.bottom-copy { flex:1; min-width:0; }
.bottom-title { display:block; font-size:26rpx; font-weight:800; color:#162033; }
.bottom-subtitle { display:block; margin-top:6rpx; font-size:22rpx; color:#64748b; }
.bottom-btn { flex-shrink:0; min-width:180rpx; padding:0 22rpx; }
.sheet { padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); max-height:84vh; border-radius:28rpx 28rpx 0 0; background:#fff; }
.sheet-close { flex-shrink:0; width:60rpx; height:60rpx; min-height:0; padding:0; margin:0; border:none; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:20rpx; }
.field-label { display:block; margin-bottom:10rpx; font-size:24rpx; color:#334155; font-weight:800; }
.required::before { content:'* '; color:#dc2626; }
.input, .textarea { width:100%; box-sizing:border-box; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#162033; font-size:26rpx; }
.input { height:72rpx; padding:0 18rpx; }
.textarea { min-height:130rpx; padding:18rpx; }
.option-row { flex-wrap:wrap; gap:10rpx; justify-content:flex-start; }
.option-btn { min-height:62rpx; padding:0 18rpx; margin:0; border:none; border-radius:12rpx; background:#f8fafc; color:#334155; border:2rpx solid #dbe3ee; font-size:24rpx; font-weight:700; }
.option-btn.active { background:#eef4ff; color:#2f7df6; border-color:#2f7df6; }
.batch-list { max-height:240rpx; margin-top:18rpx; overflow:hidden; }
.batch-line { padding:14rpx; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.batch-line + .batch-line { margin-top:10rpx; }
.batch-name { font-size:24rpx; font-weight:700; color:#334155; }
.batch-qty { font-size:23rpx; color:#64748b; }
.placeholder { color:#94a3b8; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.order-head, .line-head, .sheet-head, .option-row, .bottom-bar { gap:0; }
.order-head > * + *, .line-head > * + *, .sheet-head > * + *, .option-row > * + *, .bottom-bar > * + * { margin-left:12rpx; }
.qty-grid { gap:0; }
.qty-grid > *:not(:nth-child(2n + 1)) { margin-left:12rpx; }
/* #endif */
</style>
