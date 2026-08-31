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
          <view class="supplier-identity">
            <text>{{ candidate.supplierName }}</text>
            <text>{{ supplierMeta(candidate) }}</text>
          </view>
          <view class="supplier-state">
            <text :class="`state-${candidate.statusTone}`">{{ candidate.statusLabel }}</text>
            <text>{{ candidate.replyLabel }}</text>
          </view>
          <view class="supplier-price">
            <text>{{ candidate.priceLabel }}</text>
            <text>{{ candidate.deadlineLabel }}</text>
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
.quote-status { overflow:hidden; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; }
.quote-status-head { min-height:66rpx; padding:0 16rpx; border-bottom:1rpx solid #dbe4ef; background:#f1f5f9; display:flex; align-items:center; justify-content:space-between; gap:10rpx; color:#64748b; font-size:20rpx; }
.quote-status-title { display:flex; align-items:center; gap:8rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.quote-status-head-actions { min-width:0; display:flex; align-items:center; justify-content:flex-end; gap:10rpx; }
.quote-status-head-actions > text { flex:0 0 auto; white-space:nowrap; }
.quote-compare-trigger { flex:0 0 auto; min-width:82rpx; height:46rpx; min-height:46rpx; margin:0; padding:0 12rpx; border:1rpx solid #86b89c; border-radius:9rpx; background:#effaf4; color:#166534; display:flex; align-items:center; justify-content:center; gap:4rpx; font-size:20rpx; font-weight:900; line-height:46rpx; }
.quote-compare-trigger::after { border:0; }
.supplier-list { display:grid; }
.supplier-card + .supplier-card { border-top:1rpx solid #dbe4ef; }
.supplier-row { width:100%; min-height:102rpx; margin:0; padding:12rpx 14rpx; border:0; border-radius:0; background:#fff; display:grid; grid-template-columns:auto minmax(0,1.45fr) minmax(0,.9fr) minmax(92rpx,.65fr); align-items:center; gap:9rpx; text-align:left; }
.supplier-row::after { border:0; }
.supplier-chevron { flex:none; }
.supplier-identity,.supplier-state,.supplier-price { min-width:0; }
.supplier-identity text,.supplier-state text,.supplier-price text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-identity text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.supplier-identity text:last-child,.supplier-state text:last-child,.supplier-price text:last-child { margin-top:4rpx; color:#64748b; font-size:18rpx; }
.supplier-state text:first-child { color:#334155; font-size:21rpx; font-weight:900; }
.supplier-state text:first-child.state-quoted { color:#047857; }
.supplier-state text:first-child.state-inquired { color:#0f766e; }
.supplier-state text:first-child.state-pending { color:#b45309; }
.supplier-price { text-align:right; }
.supplier-price text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.supplier-detail { border-top:1rpx solid #e2e8f0; background:#f8fafc; }
.supplier-detail-summary { padding:14rpx; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; }
.supplier-detail-summary > view { min-width:0; padding:10rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:8rpx; background:#fff; display:grid; gap:4rpx; }
.supplier-detail-summary > view.wide { grid-column:1 / -1; }
.supplier-detail-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-detail-summary text:first-child { color:#64748b; font-size:18rpx; }
.supplier-detail-summary text:last-child { color:#0f172a; font-size:21rpx; font-weight:800; }
.quote-line-head { padding:9rpx 14rpx; border-top:1rpx solid #e2e8f0; background:#f1f5f9; display:flex; align-items:center; justify-content:space-between; color:#64748b; font-size:18rpx; }
.quote-line { padding:12rpx 14rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.quote-line > view { min-width:0; }
.quote-line > view:first-child { flex:1; }
.quote-line > view:last-child { flex:none; text-align:right; }
.quote-line text { display:block; color:#64748b; font-size:19rpx; }
.quote-line > view:first-child text:first-child { color:#0f172a; font-size:21rpx; font-weight:800; }
.quote-line > view:last-child text:last-child { color:#1d4ed8; font-weight:900; }
.supplier-detail-actions { padding:14rpx; border-top:1rpx solid #e2e8f0; display:flex; justify-content:flex-end; }
.supplier-detail-actions button { min-height:62rpx; margin:0; padding:0 20rpx; border:0; border-radius:10rpx; background:#166534; color:#fff; font-size:21rpx; font-weight:900; line-height:62rpx; }
.supplier-detail-actions button::after { border:0; }
.quote-detail-state { padding:20rpx 16rpx; display:flex; align-items:center; justify-content:center; gap:12rpx; color:#64748b; font-size:20rpx; line-height:1.5; text-align:center; }
.quote-detail-state.error-state { justify-content:space-between; color:#b91c1c; background:#fff7f7; }
.quote-detail-state.error-state text { min-width:0; overflow-wrap:anywhere; }
.quote-detail-retry { flex:none; min-width:76rpx; height:48rpx; margin:0; padding:0 12rpx; border:1rpx solid #93c5fd; border-radius:8rpx; background:#eff6ff; color:#1d4ed8; font-size:19rpx; line-height:48rpx; }
.quote-detail-retry::after { border:0; }
.pending-detail,.empty-status { padding:22rpx 16rpx; color:#64748b; font-size:20rpx; line-height:1.55; text-align:center; }
</style>
