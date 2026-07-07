<template>
  <view class="empty-container">
    <image v-if="image" :src="image" class="empty-image" mode="aspectFit" />
    <view v-else class="empty-icon">
      <text class="empty-icon-text">...</text>
    </view>
    <text class="empty-text">{{ text }}</text>
    <button v-if="showButton" class="empty-button" @click="handleClick">{{ buttonText }}</button>
  </view>
</template>

<script>
export default {
  name: 'Empty',
  props: {
    text: {
      type: String,
      default: '暂无数据'
    },
    image: {
      type: String,
      default: ''
    },
    showButton: {
      type: Boolean,
      default: false
    },
    buttonText: {
      type: String,
      default: '重新加载'
    }
  },
  methods: {
    handleClick() {
      this.$emit('click')
    }
  }
}
</script>

<style scoped>
.empty-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 120rpx 40rpx;
}

.empty-image,
.empty-icon {
  width: 120rpx;
  height: 120rpx;
  margin-bottom: 24rpx;
}

.empty-icon {
  border-radius: 36rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-icon-text {
  font-size: 48rpx;
  color: var(--app-text-muted);
  line-height: 1;
}

.empty-text {
  font-size: 26rpx;
  color: var(--app-text-muted);
  line-height: 1.7;
  text-align: center;
}

.empty-button {
  margin-top: 28rpx;
  min-width: 220rpx;
  height: 76rpx;
  padding: 0 32rpx;
  border-radius: 18rpx;
  background: var(--app-primary-soft);
  color: var(--app-primary);
  font-size: 26rpx;
  font-weight: 600;
}
</style>
