<template>
  <button class="order-card" @click="$emit('open', order)">
    <view class="order-top">
      <view class="order-title">
        <text>{{ order.purchaseOrderNo }}</text>
        <text>{{ order.supplierName || '供应商待确认' }}</text>
      </view>
      <text :class="['status', `tone-${order.status?.tone || 'muted'}`]">{{ order.status?.label || '待确认' }}</text>
    </view>
    <view class="order-meta">
      <text>物料组 {{ order.materialGroupCount || 0 }}</text>
      <text>物料明细 {{ order.materialDetailCount || 0 }}</text>
      <text>{{ order.deliveryDate ? `交期 ${order.deliveryDate}` : '交期待确认' }}</text>
    </view>
    <view class="order-action">
      <text>{{ order.status?.nextAction?.label || '查看履约信息' }}</text>
      <uni-icons type="right" size="15" color="#64748b" />
    </view>
  </button>
</template>

<script setup>
defineProps({ order: { type: Object, required: true } })
defineEmits(['open'])
</script>

<style scoped>
.order-card{width:100%;margin:0;padding:20rpx;border:1rpx solid #d9e1eb;border-radius:10rpx;background:#fff;text-align:left}.order-top{display:flex;align-items:flex-start;justify-content:space-between;gap:16rpx}.order-title{min-width:0;display:grid;gap:5rpx}.order-title text:first-child{font-size:25rpx;font-weight:800;color:#172033}.order-title text:last-child{font-size:20rpx;color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.status{flex:none;padding:6rpx 10rpx;border-radius:8rpx;background:#eef2f6;color:#475569;font-size:19rpx}.tone-danger{background:#fff0ee;color:#b42318}.tone-active{background:#fff7df;color:#8a5a00}.tone-pending{background:#f5f0ff;color:#6941c6}.tone-accepting{background:#eaf7f2;color:#067647}.tone-done{background:#edf4ff;color:#175cd3}.order-meta{margin-top:16rpx;display:flex;gap:14rpx;flex-wrap:wrap;color:#475569;font-size:20rpx}.order-action{margin-top:16rpx;padding-top:14rpx;border-top:1rpx solid #edf0f4;display:flex;align-items:center;justify-content:space-between;color:#344054;font-size:21rpx}
</style>
