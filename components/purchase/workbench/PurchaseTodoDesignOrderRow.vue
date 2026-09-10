<template>
  <view class="design-row">
    <button class="design-head" @click="$emit('toggle', designOrder)">
      <uni-icons :type="expanded ? 'bottom' : 'right'" size="15" color="#667085" />
      <view class="design-copy">
        <text>{{ designOrder.designOrderName }}</text>
        <text>采购订单 {{ designOrder.purchaseOrderCount }} · 物料明细 {{ designOrder.materialDetailCount }}</text>
      </view>
      <text v-if="designOrder.riskCount" class="risk">风险 {{ designOrder.riskCount }}</text>
    </button>
    <view v-if="expanded" class="orders">
      <view v-if="resource?.loading && !resource?.loaded" class="node-state">正在加载采购订单...</view>
      <view v-else-if="resource?.error" class="node-state error">
        <text>{{ resource.error }}</text>
        <button @click="$emit('retry', designOrder)">重试</button>
      </view>
      <template v-else>
        <purchase-todo-order-summary-card
          v-for="order in resource?.data || []"
          :key="order.purchaseOrderKey"
          :order="order"
          @open="$emit('open-order', $event)"
        />
        <view v-if="resource?.loaded && !(resource?.data || []).length" class="node-state">暂无采购订单摘要</view>
      </template>
    </view>
  </view>
</template>

<script setup>
import PurchaseTodoOrderSummaryCard from './PurchaseTodoOrderSummaryCard.vue'
defineProps({
  designOrder: { type: Object, required: true },
  expanded: { type: Boolean, default: false },
  resource: { type: Object, default: null }
})
defineEmits(['toggle', 'retry', 'open-order'])
</script>

<style scoped>
.design-row{border-top:1rpx solid #e7ebf0}.design-head{width:100%;margin:0;padding:18rpx 16rpx;border:0;background:#f8fafc;display:flex;align-items:center;gap:12rpx;text-align:left}.design-copy{min-width:0;flex:1;display:grid;gap:5rpx}.design-copy text:first-child{font-size:24rpx;font-weight:750;color:#24324a}.design-copy text:last-child{font-size:19rpx;color:#667085}.risk{flex:none;color:#b42318;font-size:19rpx}.orders{padding:14rpx 14rpx 16rpx 42rpx;display:grid;gap:12rpx;background:#f2f5f8}.node-state{padding:18rpx;border:1rpx dashed #cbd5e1;border-radius:8rpx;background:#fff;color:#667085;font-size:21rpx;display:flex;align-items:center;justify-content:space-between;gap:12rpx}.node-state.error{color:#b42318}.node-state button{width:auto;margin:0;padding:0 18rpx;height:52rpx;border:1rpx solid #cbd5e1;background:#fff;color:#344054;font-size:20rpx}
</style>
