<template>
  <view v-if="visible" class="normal-order-sheet-layer">
    <view class="normal-order-sheet-mask" @click="close"></view>
    <view class="normal-order-sheet">
      <view class="normal-order-sheet-head">
        <view class="normal-order-sheet-heading">
          <text class="normal-order-sheet-kicker">{{ actionTitle }}</text>
          <text class="normal-order-sheet-title">{{ orderTitle }}</text>
          <view class="normal-order-sheet-meta">
            <text>{{ typeLabel }}</text>
            <text>交期 {{ deliveryDate }}</text>
            <text :class="['normal-order-sheet-status', 'tone-' + statusTone]">{{ statusLabel }}</text>
          </view>
        </view>
        <button class="normal-order-sheet-close" aria-label="关闭" @click="close">
          <uni-icons type="closeempty" size="23" color="#64748b" />
        </button>
      </view>

      <view v-if="description" class="normal-order-sheet-description">{{ description }}</view>
      <scroll-view scroll-y class="normal-order-sheet-body">
        <slot />
      </scroll-view>
    </view>
  </view>
</template>

<script setup>
const props = defineProps({
  visible: { type: Boolean, default: false },
  actionTitle: { type: String, default: '采购单详情' },
  description: { type: String, default: '' },
  orderTitle: { type: String, default: '采购订单' },
  typeLabel: { type: String, default: '采购' },
  deliveryDate: { type: String, default: '待确认' },
  statusLabel: { type: String, default: '暂无状态' },
  statusTone: { type: String, default: 'muted' }
})

const emit = defineEmits(['close'])

function close() {
  emit('close')
}
</script>

<style scoped>
.normal-order-sheet-layer{position:fixed;inset:0;z-index:10020;display:flex;align-items:flex-end}.normal-order-sheet-mask{position:absolute;inset:0;background:rgba(15,23,42,.48)}.normal-order-sheet{position:relative;z-index:1;width:100%;height:90vh;max-height:90vh;border-radius:24rpx 24rpx 0 0;background:#f8fafc;overflow:hidden;display:flex;flex-direction:column;animation:normal-order-sheet-up .22s ease-out}.normal-order-sheet-head{padding:22rpx 24rpx 16rpx;border-bottom:1rpx solid #e2e8f0;background:#fff;display:flex;align-items:flex-start;gap:18rpx}.normal-order-sheet-heading{min-width:0;flex:1;display:grid;gap:6rpx}.normal-order-sheet-kicker{color:#2563eb;font-size:20rpx;font-weight:800}.normal-order-sheet-title{color:#0f172a;font-size:30rpx;font-weight:900;overflow-wrap:anywhere;word-break:break-all}.normal-order-sheet-meta{display:flex;align-items:center;flex-wrap:wrap;gap:8rpx 16rpx;color:#64748b;font-size:20rpx}.normal-order-sheet-status{padding:3rpx 10rpx;border:1rpx solid #cbd5e1;border-radius:999rpx;color:#475569;background:#f8fafc;font-weight:700}.normal-order-sheet-status.tone-pending{border-color:#bfdbfe;color:#1d4ed8;background:#eff6ff}.normal-order-sheet-status.tone-active{border-color:#fed7aa;color:#c2410c;background:#fff7ed}.normal-order-sheet-status.tone-accepting{border-color:#a7f3d0;color:#047857;background:#ecfdf5}.normal-order-sheet-status.tone-done{border-color:#bbf7d0;color:#15803d;background:#f0fdf4}.normal-order-sheet-status.tone-danger{border-color:#fecaca;color:#b91c1c;background:#fef2f2}.normal-order-sheet-close{flex:0 0 auto;width:52rpx;height:52rpx;margin:0;padding:0;border:0;background:transparent;display:flex;align-items:center;justify-content:center}.normal-order-sheet-description{padding:14rpx 24rpx;border-bottom:1rpx solid #e2e8f0;background:#fff;color:#475569;font-size:21rpx;line-height:1.5}.normal-order-sheet-body{flex:1;min-height:0;height:0;padding:18rpx 20rpx calc(28rpx + env(safe-area-inset-bottom));box-sizing:border-box}@keyframes normal-order-sheet-up{from{transform:translateY(100%)}to{transform:translateY(0)}}
</style>
