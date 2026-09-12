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
          v-if="compareVisible && quotedCount > 0"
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
        <view class="supplier-row">
          <view class="supplier-content">
            <view class="supplier-identity">
              <text>{{ candidate.supplierName }}</text>
              <text v-if="candidate.supplierCode">{{ candidate.supplierCode }}</text>
            </view>
            <view class="supplier-quote-summary">
              <view class="supplier-status">
                <text>{{ candidate.statusLabel }}</text>
                <text>{{ candidate.replyLabel }}</text>
              </view>
              <view class="supplier-price">
                <text>总报价</text>
                <text>{{ candidate.hasQuote ? candidate.priceLabel : '-' }}</text>
              </view>
            </view>
            <view class="supplier-timing">
              <text v-if="candidate.deadlineLabel && !candidate.hasQuote">报价截止 {{ candidate.deadlineLabel }}</text>
              <text v-if="candidate.quotedAt">报价 {{ formatDateTime(candidate.quotedAt) }}</text>
              <text v-if="candidate.deliveryDate">交期：{{ formatDate(candidate.deliveryDate) }}</text>
            </view>
          </view>
          <button
            v-if="candidate.hasQuote"
            class="supplier-detail-trigger"
            @click.stop="openDetail(candidate)"
          >
            <uni-icons type="eye" size="15" color="#334155" />
            <text>查看明细</text>
          </button>
          <button
            v-else
            class="supplier-remind-trigger"
            :disabled="!candidate.supplierId || remindingKey === candidate.key"
            @click.stop="remind(candidate)"
          >
            <uni-icons type="notification" size="15" color="#334155" />
            <text>{{ remindingKey === candidate.key ? '提醒中...' : '提醒报价' }}</text>
          </button>
        </view>
      </view>
    </view>
    <view v-else-if="!loading && !error" class="empty-status">
      当前暂无供应商报价信息。
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  candidates: { type: Array, default: () => [] },
  detailCount: { type: Number, default: 0 },
  approvalRequired: { type: Boolean, default: false },
  compareVisible: { type: Boolean, default: false },
  compareEnabled: { type: Boolean, default: true },
  compareLabel: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  remindingKey: { type: String, default: '' }
})
const emit = defineEmits(['compare', 'detail', 'remind', 'retry'])
const quotedCount = computed(() => props.candidates.filter((candidate) => candidate.hasQuote).length)
const primaryActionLabel = computed(() => props.compareLabel || (props.approvalRequired ? '截单比价并下单' : '比价'))
const preferredCandidate = computed(() => props.candidates
  .filter((candidate) => candidate.hasQuote)
  .slice()
  .sort((left, right) => {
    if (left.price === null && right.price === null) return 0
    if (left.price === null) return 1
    if (right.price === null) return -1
    return left.price - right.price
  })[0] || null)

function openCompare(candidate = {}) {
  if (!props.compareEnabled || !quotedCount.value) return
  emit('compare', candidate)
}

function openDetail(candidate = {}) {
  if (!candidate.hasQuote) return
  emit('detail', candidate)
}

function remind(candidate = {}) {
  if (candidate.hasQuote || !candidate.supplierId || props.remindingKey === candidate.key) return
  emit('remind', candidate)
}

function retry() {
  emit('retry')
}

function formatDate(value) {
  const text = String(value || '').trim()
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 16).replace(/-/g, '/')
}

function formatDateTime(value) {
  return formatDate(value)
}
</script>

<style scoped>
.quote-status{overflow:hidden;border:0;border-radius:12rpx;background:#fff}
.quote-status-head{min-height:66rpx;padding:16rpx;border-bottom:1rpx solid #dbe4ef;background:#f1f5f9;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10rpx;color:#64748b;font-size:24rpx}
.quote-status-title{display:flex;align-items:center;gap:8rpx;color:#0f172a;font-size:24rpx;font-weight:700}
.quote-status-head-actions{min-width:0;display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:10rpx}
.quote-status-head-actions>text{flex:0 0 auto;white-space:nowrap}
.quote-compare-trigger{flex:0 0 auto;min-width:120rpx;min-height:68rpx;margin:0;padding:0 14rpx;border:1rpx solid #86b89c;border-radius:9rpx;background:#effaf4;color:#166534;display:flex;align-items:center;justify-content:center;gap:4rpx;font-size:23rpx;font-weight:700;line-height:1.5}
.quote-compare-trigger:disabled{opacity:.5}
.quote-compare-trigger::after{border:0}
.supplier-list{display:flex;flex-direction:column}
.supplier-card+.supplier-card{border-top:1rpx solid #e2e8f0}
.supplier-row{width:100%;margin:0;padding:13rpx 12rpx;border:0;border-radius:0;background:#fff;display:flex;align-items:flex-start;gap:8rpx;text-align:left;line-height:1.35;box-sizing:border-box}
.supplier-content{flex:1;min-width:0}
.supplier-identity{display:flex;flex-direction:column;gap:2rpx;min-width:0}
.supplier-identity text{display:block;white-space:normal;overflow-wrap:anywhere;word-break:break-all}
.supplier-identity text:first-child{color:#0f172a;font-size:25rpx;font-weight:700}
.supplier-identity text:last-child{color:#64748b;font-size:20rpx}
.supplier-quote-summary{display:flex;align-items:flex-start;justify-content:space-between;gap:12rpx;margin-top:6rpx}
.supplier-status{min-width:0;display:flex;flex-direction:column;gap:2rpx}
.supplier-status text:first-child{color:#0f172a;font-size:23rpx;font-weight:700}
.supplier-status text:last-child{color:#64748b;font-size:20rpx;overflow-wrap:anywhere}
.supplier-price{flex:0 0 160rpx;text-align:right}
.supplier-price text{display:block;overflow-wrap:anywhere;word-break:break-all;white-space:normal}
.supplier-price text:first-child{color:#64748b;font-size:20rpx;line-height:1.25}
.supplier-price text:last-child{color:#0f172a;font-size:25rpx;line-height:1.25;font-weight:700}
.supplier-timing{margin-top:6rpx;display:flex;flex-direction:column;gap:2rpx;color:#64748b;font-size:20rpx;line-height:1.35}
.supplier-timing text{white-space:normal;overflow-wrap:anywhere}
.supplier-detail-trigger,.supplier-remind-trigger{flex:none;min-width:120rpx;min-height:58rpx;margin:0;padding:0 10rpx;border:1rpx solid #cbd5e1;border-radius:9rpx;background:#fff;color:#334155;display:flex;align-items:center;justify-content:center;gap:4rpx;font-size:21rpx;line-height:1.2}
.supplier-detail-trigger::after,.supplier-remind-trigger::after{border:0}
.supplier-remind-trigger:disabled{opacity:.5}
.quote-detail-state{padding:20rpx 16rpx;display:flex;align-items:center;justify-content:center;gap:12rpx;color:#64748b;font-size:24rpx;line-height:1.5;text-align:center}
.quote-detail-state.error-state{justify-content:space-between;color:#b91c1c;background:#fff7f7}
.quote-detail-state.error-state text{min-width:0;overflow-wrap:anywhere}
.quote-detail-retry{flex:none;min-width:76rpx;min-height:68rpx;margin:0;padding:0 12rpx;border:1rpx solid #93c5fd;border-radius:8rpx;background:#eff6ff;color:#1d4ed8;font-size:23rpx;line-height:68rpx}
.quote-detail-retry::after{border:0}
.empty-status{padding:22rpx 16rpx;color:#64748b;font-size:24rpx;line-height:1.55;text-align:center}
</style>
