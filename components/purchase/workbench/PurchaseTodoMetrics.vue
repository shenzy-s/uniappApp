<template>
  <scroll-view scroll-x class="metrics-scroll" :show-scrollbar="false">
    <view class="metrics">
      <view v-for="item in items" :key="item.key" class="metric">
        <text>{{ item.label }}</text>
        <text>{{ item.value }}</text>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({ summary: { type: Object, default: () => ({}) } })
const items = computed(() => [
  { key: 'moldProjectCount', label: '模具项目', value: Number(props.summary.moldProjectCount || 0) },
  { key: 'purchaseRequestCount', label: '采购申请', value: Number(props.summary.purchaseRequestCount || 0) },
  { key: 'purchaseOrderCount', label: '采购订单', value: Number(props.summary.purchaseOrderCount || 0) },
  { key: 'materialGroupCount', label: '物料组', value: Number(props.summary.materialGroupCount || 0) },
  { key: 'materialDetailCount', label: '物料明细', value: Number(props.summary.materialDetailCount || 0) },
  { key: 'actionableCount', label: '可操作', value: Number(props.summary.actionableCount || 0) },
  { key: 'riskCount', label: '风险', value: Number(props.summary.riskCount || 0) }
])
</script>

<style scoped>
.metrics-scroll{width:100%;white-space:nowrap}.metrics{display:inline-flex;gap:12rpx;padding:0 2rpx 8rpx}.metric{width:142rpx;height:94rpx;padding:14rpx 16rpx;box-sizing:border-box;border:1rpx solid #dbe3ed;border-radius:10rpx;background:#fff;display:flex;flex-direction:column;justify-content:space-between}.metric text:first-child{font-size:20rpx;color:#64748b}.metric text:last-child{font-size:30rpx;line-height:1;font-weight:800;color:#172033}.metric:last-child text:last-child{color:#b42318}
</style>
