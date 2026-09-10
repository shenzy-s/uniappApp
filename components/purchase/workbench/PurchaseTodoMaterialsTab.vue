<template>
  <view class="tab-content">
    <view v-for="group in data.materialGroups || []" :key="group.materialGroupKey" class="group">
      <view class="group-title"><text>{{ group.materialCategoryLabel }}</text><text>{{ (group.details || []).length }} 项</text></view>
      <view v-for="detail in group.details || []" :key="detail.detailKey" class="row">
        <view><text>{{ detail.materialName || detail.partName || detail.materialCode || '物料明细' }}</text><text>{{ detail.materialCode || detail.partCode || detail.detailKey }}</text></view>
        <text>{{ detail.quantity ?? detail.qty ?? '—' }} {{ detail.unit || '' }}</text>
      </view>
    </view>
    <view v-if="!(data.materialGroups || []).length" class="empty">暂无物料明细</view>
  </view>
</template>
<script setup>defineProps({ data: { type: Object, default: () => ({ materialGroups: [] }) } })</script>
<style scoped>
.tab-content{padding:20rpx;display:grid;gap:14rpx}.group{border:1rpx solid #e1e6ed;border-radius:8rpx;background:#fff;overflow:hidden}.group-title{padding:16rpx;display:flex;justify-content:space-between;background:#f8fafc;font-size:22rpx;font-weight:750}.group-title text:last-child{color:#667085;font-weight:500}.row{padding:15rpx 16rpx;border-top:1rpx solid #edf0f4;display:flex;align-items:center;justify-content:space-between;gap:16rpx}.row>view{min-width:0;display:grid;gap:4rpx}.row>view text:first-child{font-size:22rpx;color:#172033}.row>view text:last-child,.row>text{font-size:19rpx;color:#667085}.empty{padding:40rpx;text-align:center;color:#667085}
</style>
