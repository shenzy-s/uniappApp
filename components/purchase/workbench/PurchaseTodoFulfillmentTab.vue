<template>
  <view class="tab-content">
    <view class="dates">
      <view><text>要求交期</text><text>{{ data.requiredDeliveryDate || '—' }}</text></view>
      <view><text>承诺交期</text><text>{{ data.promisedDeliveryDate || data.deliveryDate || '—' }}</text></view>
    </view>
    <view v-for="(item, index) in timeline" :key="item.id || index" class="timeline">
      <view class="dot"></view>
      <view><text>{{ item.statusLabel || item.status || item.type || '履约更新' }}</text><text>{{ item.updatedAt || item.createdAt || item.deliveryDate || '' }}</text></view>
    </view>
    <view v-if="!timeline.length" class="empty">暂无履约进度记录</view>
  </view>
</template>
<script setup>
import { computed } from 'vue'
const props = defineProps({ data: { type: Object, default: () => ({}) } })
const timeline = computed(() => [...(props.data.deliveries || []), ...(props.data.shipments || [])])
</script>
<style scoped>
.tab-content{padding:20rpx}.dates{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx;margin-bottom:20rpx}.dates>view{padding:17rpx;border:1rpx solid #e1e6ed;border-radius:8rpx;background:#fff;display:grid;gap:6rpx}.dates text:first-child{font-size:19rpx;color:#667085}.dates text:last-child{font-size:22rpx;font-weight:750}.timeline{min-height:70rpx;display:flex;gap:14rpx}.dot{width:14rpx;height:14rpx;margin-top:8rpx;border-radius:50%;background:#2563eb}.timeline>view:last-child{display:grid;gap:4rpx}.timeline text:first-child{font-size:22rpx;color:#172033}.timeline text:last-child{font-size:19rpx;color:#667085}.empty{padding:40rpx;text-align:center;color:#667085}
</style>
