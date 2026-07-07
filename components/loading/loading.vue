<template>
  <view class="loading-container">
    <view class="loading-spinner" :style="{ width: size + 'rpx', height: size + 'rpx' }">
      <view class="spinner"></view>
    </view>
    <text v-if="text" class="loading-text">{{ text }}</text>
  </view>
</template>

<script>
export default {
  name: 'Loading',
  props: {
    text: {
      type: String,
      default: '加载中...'
    },
    size: {
      type: Number,
      default: 56
    }
  }
}
</script>

<style scoped>
.loading-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 72rpx 40rpx;
}

.loading-spinner {
  position: relative;
}

.spinner {
  width: 100%;
  height: 100%;
  border: 6rpx solid var(--app-border);
  border-top-color: var(--app-primary);
  border-radius: 50%;
  animation: spin 0.9s linear infinite;
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}

.loading-text {
  margin-top: 20rpx;
  font-size: 26rpx;
  color: var(--app-text-muted);
}
</style>
