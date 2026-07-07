<template>
  <view v-if="visible" class="sheet-overlay" @click.self="$emit('close')">
    <view class="sheet-box">
      <view class="sheet-head">
        <text class="sheet-title">{{ title }}</text>
        <text class="sheet-close" @click="$emit('close')">×</text>
      </view>

      <scroll-view class="sheet-body" scroll-y>
        <view
          v-for="item in options"
          :key="item.value || item.label"
          :class="item.value === activeValue ? 'sheet-item sheet-item-active' : 'sheet-item'"
          @click="$emit('select', item)"
        >
          <text :class="item.value === activeValue ? 'sheet-item-text sheet-item-text-active' : 'sheet-item-text'">
            {{ item.label }}
          </text>
        </view>
      </scroll-view>
    </view>
  </view>
</template>

<script setup>
defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
  title: {
    type: String,
    default: 'Select',
  },
  options: {
    type: Array,
    default: () => [],
  },
  activeValue: {
    type: String,
    default: '',
  },
})

defineEmits(['close', 'select'])
</script>

<style scoped>
.sheet-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  background: rgba(15, 23, 42, 0.4);
}

.sheet-box {
  width: 100%;
  max-height: 76vh;
  background: var(--app-surface);
  border-radius: 32rpx 32rpx 0 0;
  overflow: hidden;
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 28rpx 24rpx 20rpx;
  border-bottom: 2rpx solid var(--app-border);
}

.sheet-title {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--app-text);
}

.sheet-close {
  padding: 8rpx;
  font-size: 40rpx;
  line-height: 1;
  color: var(--app-text-muted);
}

.sheet-body {
  max-height: 58vh;
}

.sheet-item {
  padding: 24rpx;
  border-bottom: 2rpx solid var(--app-border);
}

.sheet-item-active {
  background: var(--app-primary-soft);
}

.sheet-item-text {
  display: block;
  font-size: 28rpx;
  color: var(--app-text);
}

.sheet-item-text-active {
  color: var(--app-primary);
  font-weight: 600;
}


/* #ifdef APP-PLUS */
.sheet-head {
  gap: 0;
}

.sheet-head > * + * {
  margin-left: 16rpx;
}
/* #endif */
</style>
