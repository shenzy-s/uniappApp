<template>
  <view class="list-item" @click="handleClick">
    <view class="list-item-header">
      <text class="list-item-title">{{ title }}</text>
      <text v-if="status" class="list-item-status" :class="statusClass">{{ status }}</text>
    </view>
    <view v-if="description" class="list-item-body">
      <text class="list-item-description">{{ description }}</text>
    </view>
    <view v-if="meta" class="list-item-footer">
      <text class="list-item-meta">{{ meta }}</text>
    </view>
  </view>
</template>

<script>
export default {
  name: 'ListItem',
  props: {
    title: {
      type: String,
      required: true
    },
    description: {
      type: String,
      default: ''
    },
    status: {
      type: String,
      default: ''
    },
    statusType: {
      type: String,
      default: 'default'
    },
    meta: {
      type: String,
      default: ''
    }
  },
  computed: {
    statusClass() {
      return `status-${this.statusType}`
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
.list-item {
  background: var(--app-surface);
  border: 2rpx solid var(--app-border);
  border-radius: 20rpx;
  padding: 24rpx;
}

.list-item-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16rpx;
}

.list-item-title {
  flex: 1;
  font-size: 30rpx;
  font-weight: 600;
  color: var(--app-text);
}

.list-item-status {
  min-width: 108rpx;
  height: 48rpx;
  padding: 0 16rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
}

.status-default {
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
}

.status-primary {
  background: var(--app-primary-soft);
  color: var(--app-primary);
}

.status-success {
  background: var(--app-success-soft);
  color: var(--app-success);
}

.status-warning {
  background: var(--app-warning-soft);
  color: var(--app-warning);
}

.status-error {
  background: var(--app-danger-soft);
  color: var(--app-danger);
}

.list-item-body {
  margin-top: 12rpx;
}

.list-item-description {
  font-size: 26rpx;
  line-height: 1.7;
  color: var(--app-text-secondary);
}

.list-item-footer {
  margin-top: 14rpx;
  display: flex;
  justify-content: flex-end;
}

.list-item-meta {
  font-size: 22rpx;
  color: var(--app-text-muted);
}


/* #ifdef APP-PLUS */
.list-item-header {
  gap: 0;
}

.list-item-header > * + * {
  margin-left: 16rpx;
}
/* #endif */
</style>
