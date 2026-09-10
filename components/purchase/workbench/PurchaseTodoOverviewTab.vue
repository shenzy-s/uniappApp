<template>
  <view class="overview">
    <view v-for="item in fields" :key="item.label" class="field">
      <text>{{ item.label }}</text><text>{{ item.value || '—' }}</text>
    </view>
    <view v-if="order.status?.nextAction" class="next-action">
      <text>下一步</text>
      <text>{{ order.status.nextAction.label }}</text>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
const props = defineProps({ order: { type: Object, default: () => ({}) } })
const fields = computed(() => [
  { label: '采购订单', value: props.order.purchaseOrderNo },
  { label: '供应商', value: props.order.supplierName },
  { label: '业务状态', value: props.order.status?.label },
  { label: '交付日期', value: props.order.deliveryDate },
  { label: '物料组', value: props.order.materialGroupCount },
  { label: '物料明细', value: props.order.materialDetailCount }
])
</script>

<style scoped>
.overview{padding:20rpx;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx}.field,.next-action{padding:17rpx;border:1rpx solid #e1e6ed;border-radius:8rpx;background:#fff;display:grid;gap:7rpx}.field text:first-child,.next-action text:first-child{font-size:19rpx;color:#667085}.field text:last-child,.next-action text:last-child{font-size:23rpx;font-weight:750;color:#172033;word-break:break-all}.next-action{grid-column:1/-1;border-left:5rpx solid #d97706;background:#fffbeb}
</style>
