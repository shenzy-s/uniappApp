<template>
  <view class="ai-mode-tabs">
    <button
      v-for="item in items"
      :key="item.key"
      :class="item.key === activeMode ? 'ai-mode-tab active' : 'ai-mode-tab'"
      @click="$emit('change', item.key)"
    >
      <uni-icons v-if="item.icon" :type="item.icon" size="16" :color="item.key === activeMode ? '#1d4ed8' : '#334155'" />
      <text>{{ item.label }}</text>
    </button>
  </view>
</template>

<script setup>
defineProps({
  activeMode: { type: String, required: true },
  items: { type: Array, default: () => [] }
})

defineEmits(['change'])
</script>

<style scoped>
.ai-mode-tabs{display:flex;gap:12rpx;padding:14rpx 22rpx;background:#fff;border-top:1rpx solid #e2e8f0}.ai-mode-tab{flex:1;height:64rpx;margin:0;padding:0;border:0;border-radius:12rpx;background:#f1f5f9;display:flex;align-items:center;justify-content:center;gap:8rpx;font-size:24rpx;font-weight:800}.ai-mode-tab.active{background:#dbeafe;color:#1d4ed8}
</style>
