<template>
  <view class="tab-content">
    <view v-for="(supplier, index) in suppliers" :key="supplier.id || supplier.supplierId || index" class="supplier">
      <view><text>{{ supplier.supplierName || supplier.partnerName || '供应商' }}</text><text>{{ supplier.statusLabel || supplier.status || '待报价' }}</text></view>
      <text>{{ money(supplier.totalPrice ?? supplier.quoteAmount ?? supplier.reply?.totalPrice) }}</text>
    </view>
    <view v-if="!suppliers.length" class="empty">暂无供应商或报价记录</view>
  </view>
</template>
<script setup>
import { computed } from 'vue'
const props = defineProps({ data: { type: Object, default: () => ({}) } })
const suppliers = computed(() => {
  const rows = [...(props.data.candidateSuppliers || []), ...(props.data.assignments || []), ...(props.data.dispatches || [])]
  const seen = new Set()
  return rows.filter((item) => {
    const key = String(item.supplierId || item.id || item.supplierName || '')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
})
function money(value) { const number = Number(value); return Number.isFinite(number) ? `¥${number.toFixed(2)}` : '待报价' }
</script>
<style scoped>
.tab-content{padding:20rpx;display:grid;gap:12rpx}.supplier{padding:18rpx;border:1rpx solid #e1e6ed;border-radius:8rpx;background:#fff;display:flex;justify-content:space-between;gap:16rpx}.supplier>view{min-width:0;display:grid;gap:5rpx}.supplier>view text:first-child{font-size:23rpx;font-weight:750;color:#172033}.supplier>view text:last-child{font-size:19rpx;color:#667085}.supplier>text{flex:none;color:#b42318;font-size:23rpx;font-weight:800}.empty{padding:40rpx;text-align:center;color:#667085}
</style>
