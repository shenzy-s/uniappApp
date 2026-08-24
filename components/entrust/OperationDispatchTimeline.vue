<template>
  <view class="dispatch-sheet">
    <view class="sheet-head"><view><text>逐家下单发送轨迹</text><text>{{ trace.orderNo || orderNo || '委外工单' }}</text></view><button @click="$emit('close')"><uni-icons type="closeempty" size="22" color="#64748b" /></button></view>
    <scroll-view scroll-y class="sheet-scroll">
      <view v-if="loading" class="state-card">正在加载发送轨迹...</view>
      <view v-else-if="error" class="state-card error"><text>{{ error }}</text><button @click="load">重新加载</button></view>
      <template v-else>
        <view class="summary"><view><text>发送进度</text><text>{{ trace.progressLabel || '—' }}</text></view><view><text>本家响应截止</text><text>{{ dateTime(trace.deadline) }}</text></view></view>
        <view v-if="!trace.attempts.length" class="state-card">暂无发送记录</view>
        <view v-for="attempt in trace.attempts" :key="`${attempt.queueIndex}-${attempt.supplierId}`" class="attempt-card">
          <view class="index">{{ attempt.queueIndex + 1 }}</view>
          <view class="content"><view><text>{{ attempt.supplierName || `加工商#${attempt.supplierId}` }}</text><text :class="['status', attempt.result]">{{ resultLabel(attempt.result) }}</text></view><text>发送：{{ dateTime(attempt.sentAt) }}</text><text>响应：{{ dateTime(attempt.respondedAt) }}</text><text v-if="attempt.declineReason" class="reason">拒单原因：{{ attempt.declineReason }}</text></view>
        </view>
      </template>
    </scroll-view>
  </view>
</template>

<script setup>
import { ref, watch } from 'vue'
import { API_CODE_SUCCESS } from '@/constants/app'
import { entrustInquiryApi } from '@/api/entrust/inquiry'
import { dispatchResultLabel, normalizeDispatchTrace } from '@/utils/entrustDispatch'
const props = defineProps({ orderId: { type: [Number, String], required: true }, orderNo: { type: String, default: '' } })
defineEmits(['close'])
const loading = ref(false)
const error = ref('')
const trace = ref({ attempts: [] })
function resultLabel(value) { return dispatchResultLabel(value) }
function dateTime(value) { if (!value) return '—'; return String(value).replace('T', ' ').slice(0, 19) }
async function load() {
  loading.value = true; error.value = ''
  try {
    const response = await entrustInquiryApi.dispatchAttempts(props.orderId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '加载失败')
    trace.value = normalizeDispatchTrace(response)
  } catch (loadError) { error.value = loadError?.message || '加载失败' }
  finally { loading.value = false }
}
watch(() => props.orderId, load, { immediate: true })
</script>

<style scoped>
.dispatch-sheet{height:82vh;background:#f5f7fb;border-radius:24rpx 24rpx 0 0;display:flex;flex-direction:column;overflow:hidden}.sheet-head{padding:22rpx;background:#fff;border-bottom:1rpx solid #e2e8f0;display:flex;justify-content:space-between;align-items:center}.sheet-head>view{display:grid;gap:5rpx}.sheet-head>view text:first-child{font-size:29rpx;font-weight:900}.sheet-head>view text:last-child{font-size:21rpx;color:#64748b}.sheet-head button{width:54rpx;height:54rpx;margin:0;padding:0;border:0;border-radius:50%;background:#eef2f7}.sheet-scroll{flex:1;min-height:0;height:0}.state-card{margin:20rpx;padding:22rpx;border:1rpx dashed #cbd5e1;border-radius:14rpx;background:#fff;color:#475569;display:grid;gap:12rpx}.state-card.error{color:#b91c1c;background:#fff1f2}.state-card button{width:auto;height:58rpx;margin:0;background:#fff;border:1rpx solid #cbd5e1}.summary{margin:20rpx;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx}.summary>view{padding:16rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:grid;gap:5rpx}.summary text:first-child{font-size:20rpx;color:#64748b}.summary text:last-child{font-size:23rpx;font-weight:900}.attempt-card{margin:0 20rpx 14rpx;padding:18rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff;display:flex;gap:16rpx}.index{width:48rpx;height:48rpx;border-radius:50%;background:#e2e8f0;color:#334155;font-size:22rpx;font-weight:900;display:flex;align-items:center;justify-content:center;flex-shrink:0}.content{flex:1;min-width:0;display:grid;gap:7rpx}.content>view{display:flex;justify-content:space-between;gap:12rpx}.content>view>text:first-child{font-size:24rpx;font-weight:900}.content>text{font-size:20rpx;color:#64748b}.status{padding:4rpx 10rpx;border-radius:999rpx;font-size:19rpx;font-weight:900;background:#fef3c7;color:#92400e}.status.accepted{background:#dcfce7;color:#166534}.status.declined,.status.timeout{background:#fee2e2;color:#991b1b}.reason{color:#b91c1c!important}
</style>

