<template>
  <view class="quote-status">
    <view class="quote-status-head">
      <view class="quote-status-title">
        <uni-icons type="list" size="17" color="#334155" />
        <text>供应商询价状态</text>
      </view>
      <view class="quote-status-head-actions">
        <text>{{ quotedCount }}/{{ candidates.length }} 已完成</text>
        <button
          v-if="compareVisible"
          class="quote-compare-trigger"
          :disabled="!compareEnabled"
          @click.stop="openCompare(preferredCandidate)"
        >
          <uni-icons type="list" size="14" color="#166534" />
          <text>{{ primaryActionLabel }}</text>
        </button>
      </view>
    </view>

    <view v-if="loading && !candidates.length" class="quote-detail-state loading-state">
      正在读取供应商报价详情...
    </view>
    <view v-if="error" class="quote-detail-state error-state">
      <text>{{ error }}</text>
      <button class="quote-detail-retry" @click.stop="retry">重试</button>
    </view>
    <view v-if="candidates.length" class="supplier-list">
      <view v-for="candidate in candidates" :key="candidate.key" class="supplier-card">
        <button class="supplier-row" @click="toggle(candidate)">
          <uni-icons
            class="supplier-chevron"
            :type="expanded(candidate) ? 'bottom' : 'right'"
            size="15"
            color="#64748b"
          />
          <view class="supplier-content">
            <view class="supplier-identity">
              <text>{{ candidate.supplierName }}</text>
              <text>{{ supplierMeta(candidate) }}</text>
            </view>
            <view class="supplier-quote-summary">
              <text :class="['supplier-status', `state-${candidate.statusTone}`]">{{ purchaseStatusDisplayLabel(candidate.statusLabel) }}</text>
              <view class="supplier-price">
                <text>总报价</text>
                <text>{{ candidate.priceLabel }}</text>
              </view>
            </view>
            <view class="supplier-timing">
              <text>{{ candidate.replyLabel }}</text>
              <text>报价截止：{{ candidate.deadlineLabel || '-' }}</text>
              <text>交期：{{ candidate.deliveryDate ? formatDate(candidate.deliveryDate) : '待确认' }}</text>
            </view>
          </view>
        </button>

        <view v-if="expanded(candidate)" class="supplier-detail">
          <view class="supplier-detail-summary">
            <view>
              <text>提交时间</text>
              <text>{{ candidate.quotedAt ? formatDateTime(candidate.quotedAt) : '-' }}</text>
            </view>
            <view>
              <text>报价明细</text>
              <text>{{ arrayLength(candidate.displayLines) || detailCount }} 条</text>
            </view>
            <view>
              <text>总报价</text>
              <text>{{ candidate.priceLabel }}</text>
            </view>
            <view>
              <text>报价口径</text>
              <text>{{ candidate.taxLabel || '-' }}</text>
            </view>
            <view>
              <text>交期</text>
              <text>{{ candidate.deliveryDate ? formatDate(candidate.deliveryDate) : '-' }}</text>
            </view>
            <view class="wide">
              <text>备注</text>
              <text>{{ candidate.remark || '-' }}</text>
            </view>
          </view>
          <view class="quote-line-head">
            <text>名称 / 规格</text>
            <text>数量 / 报价</text>
          </view>
          <view v-if="arrayLength(candidate.displayLines)">
            <view
              v-for="(line, lineIndex) in candidate.displayLines"
              :key="`${candidate.key}:${line.requestDetailId || lineIndex}`"
              class="quote-line"
            >
              <view>
                <text>{{ line.materialName }}</text>
                <text>{{ line.specification }}</text>
              </view>
              <view>
                <text>数量 {{ line.quantity }}</text>
                <text>单价 {{ line.unitPrice }}</text>
              </view>
            </view>
          </view>
          <view v-else class="pending-detail">
            该供应商尚未返回逐项报价，当前仅显示询价派发状态。
          </view>
          <view v-if="compareVisible" class="supplier-detail-actions">
            <button :disabled="!compareEnabled" @click.stop="openCompare(candidate)">{{ detailActionLabel }}</button>
          </view>
        </view>
      </view>
    </view>
    <view v-else-if="!loading && !error" class="empty-status">
      当前拆单组暂未返回候选供应商或询价派发记录，请刷新订单中心后重试。
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { purchaseStatusDisplayLabel } from '../../pages/purchase/utils/purchaseTodoDisplay'

const props = defineProps({
  candidates: { type: Array, default: () => [] },
  detailCount: { type: Number, default: 0 },
  approvalRequired: { type: Boolean, default: false },
  compareVisible: { type: Boolean, default: false },
  compareEnabled: { type: Boolean, default: true },
  compareLabel: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' }
})
const emit = defineEmits(['compare', 'retry'])
const expandedRows = ref({})
const quotedCount = computed(() => props.candidates.filter((candidate) => candidate.hasQuote).length)
const primaryActionLabel = computed(() => props.compareLabel || (props.approvalRequired ? '提交审批' : '比价'))
const detailActionLabel = computed(() => props.approvalRequired ? '提交价格审批' : '截单比价并下单')
const preferredCandidate = computed(() => props.candidates
  .filter((candidate) => candidate.hasQuote)
  .slice()
  .sort((left, right) => {
    if (left.price === null && right.price === null) return 0
    if (left.price === null) return 1
    if (right.price === null) return -1
    return left.price - right.price
  })[0] || props.candidates[0] || null)

function expanded(candidate = {}) {
  return expandedRows.value[candidate.key] === true
}

function toggle(candidate = {}) {
  expandedRows.value = {
    ...expandedRows.value,
    [candidate.key]: !expanded(candidate)
  }
}

function openCompare(candidate = {}) {
  if (!props.compareEnabled) return
  emit('compare', candidate)
}

function retry() {
  emit('retry')
}

function arrayLength(value) {
  return Array.isArray(value) ? value.length : 0
}

function supplierMeta(candidate = {}) {
  const code = candidate.supplierCode || candidate.supplierId || '-'
  return `${code} / 优先级 ${candidate.priorityIndex || '-'}`
}

function formatDate(value) {
  const text = String(value || '').trim()
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 16).replace(/-/g, '/')
}

function formatDateTime(value) {
  const text = String(value || '').trim()
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 16).replace(/-/g, '/')
}
</script>

<style scoped>
.quote-status { overflow:hidden; border:0; border-radius:12rpx; background:#fff; }
.quote-status-head { min-height:66rpx; padding:16rpx; border-bottom:1rpx solid #dbe4ef; background:#f1f5f9; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10rpx; color:#64748b; font-size:24rpx; }
.quote-status-title { display:flex; align-items:center; gap:8rpx; color:#0f172a; font-size:24rpx; font-weight:700; }
.quote-status-head-actions { min-width:0; display:flex; align-items:center; justify-content:flex-end; flex-wrap:wrap; gap:10rpx; }
.quote-status-head-actions > text { flex:0 0 auto; white-space:nowrap; }
.quote-compare-trigger { flex:0 0 auto; min-width:82rpx; min-height:80rpx; margin:0; padding:0 12rpx; border:1rpx solid #86b89c; border-radius:9rpx; background:#effaf4; color:#166534; display:flex; align-items:center; justify-content:center; gap:4rpx; font-size:24rpx; font-weight:700; line-height:1.5; padding-top:12rpx; padding-bottom:12rpx; }
.quote-compare-trigger::after { border:0; }
.supplier-list { display:flex; flex-direction:column; }
.supplier-card + .supplier-card { border-top:1rpx solid #e2e8f0; }
.supplier-row { width:100%; margin:0; padding:20rpx 16rpx; border:0; border-radius:0; background:#fff; display:flex; align-items:flex-start; gap:12rpx; text-align:left; line-height:1.5; box-sizing:border-box; }
.supplier-row::after { border:0; }
.supplier-chevron { flex:none; margin-top:6rpx; }
.supplier-content { flex:1; min-width:0; }
.supplier-identity text { display:block; white-space:normal; overflow-wrap:anywhere; word-break:break-all; }
.supplier-identity text:first-child { color:#0f172a; font-size:28rpx; font-weight:700; }
.supplier-identity text:last-child { margin-top:6rpx; color:#64748b; font-size:24rpx; }
.supplier-quote-summary { display:flex; align-items:flex-start; flex-wrap:wrap; gap:12rpx; margin-top:16rpx; }
.supplier-status { max-width:100%; font-size:24rpx; color:#475569; white-space:normal; overflow-wrap:anywhere; }
.supplier-status.state-quoted { color:#047857; }
.supplier-status.state-inquired { color:#0f766e; }
.supplier-status.state-pending { color:#b45309; }
.supplier-price { flex:1 1 180rpx; min-width:0; text-align:right; }
.supplier-price text { display:block; overflow-wrap:anywhere; word-break:break-all; white-space:normal; }
.supplier-price text:first-child { color:#64748b; font-size:24rpx; }
.supplier-price text:last-child { color:#0f172a; font-size:28rpx; font-weight:700; }
.supplier-timing { margin-top:12rpx; display:flex; flex-direction:column; gap:6rpx; color:#64748b; font-size:24rpx; }
.supplier-timing text { white-space:normal; overflow-wrap:anywhere; }
.supplier-detail { border-top:1rpx solid #e2e8f0; background:#f8fafc; }
.supplier-detail-summary { padding:14rpx; display:flex; flex-wrap:wrap; gap:10rpx; }
.supplier-detail-summary > view { flex:1 1 200rpx; min-width:0; box-sizing:border-box; padding:10rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:8rpx; background:#fff; display:flex; flex-direction:column; gap:4rpx; }
.supplier-detail-summary > view.wide { flex-basis:100%; }
.supplier-detail-summary text { display:block; white-space:normal; overflow-wrap:anywhere; }
.supplier-detail-summary text:first-child { color:#64748b; font-size:24rpx; }
.supplier-detail-summary text:last-child { color:#0f172a; font-size:24rpx; font-weight:800; }
.quote-line-head { padding:9rpx 14rpx; border-top:1rpx solid #e2e8f0; background:#f1f5f9; display:flex; align-items:center; justify-content:space-between; color:#64748b; font-size:24rpx; }
.quote-line { padding:12rpx 14rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.quote-line > view { min-width:0; }
.quote-line > view:first-child { flex:1; }
.quote-line > view:last-child { flex:1; text-align:right; }
.quote-line text { display:block; overflow-wrap:anywhere; color:#64748b; font-size:24rpx; }
.quote-line > view:first-child text:first-child { color:#0f172a; font-size:24rpx; font-weight:800; }
.quote-line > view:last-child text:last-child { color:#1d4ed8; font-weight:700; }
.supplier-detail-actions { padding:14rpx; border-top:1rpx solid #e2e8f0; display:flex; justify-content:flex-end; }
.supplier-detail-actions button { min-height:80rpx; margin:0; padding:0 20rpx; border:0; border-radius:10rpx; background:#166534; color:#fff; font-size:24rpx; font-weight:700; line-height:1.5; padding-top:16rpx; padding-bottom:16rpx; }
.supplier-detail-actions button::after { border:0; }
.quote-detail-state { padding:20rpx 16rpx; display:flex; align-items:center; justify-content:center; gap:12rpx; color:#64748b; font-size:24rpx; line-height:1.5; text-align:center; }
.quote-detail-state.error-state { justify-content:space-between; color:#b91c1c; background:#fff7f7; }
.quote-detail-state.error-state text { min-width:0; overflow-wrap:anywhere; }
.quote-detail-retry { flex:none; min-width:76rpx; min-height:80rpx; margin:0; padding:0 12rpx; border:1rpx solid #93c5fd; border-radius:8rpx; background:#eff6ff; color:#1d4ed8; font-size:24rpx; line-height:80rpx; }
.quote-detail-retry::after { border:0; }
.pending-detail,.empty-status { padding:22rpx 16rpx; color:#64748b; font-size:24rpx; line-height:1.55; text-align:center; }
</style>
