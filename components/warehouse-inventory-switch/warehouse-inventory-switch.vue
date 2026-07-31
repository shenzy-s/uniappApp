<template>
  <view v-if="options.length > 1" class="inventory-switch">
    <scroll-view scroll-x class="inventory-switch-scroll" :show-scrollbar="false">
      <view class="inventory-switch-list">
        <button
          v-for="option in options"
          :key="option.key"
          :class="option.key === normalizedActiveType ? 'inventory-switch-item active' : 'inventory-switch-item'"
          @click="switchInventory(option)"
        >
          {{ option.label }}
        </button>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import {
  getAvailableWarehouseInventoryOptions,
  normalizeWarehouseInventoryType,
  rememberWarehouseInventoryType,
} from '../../store/warehouseInventory'

const props = defineProps({
  activeType: {
    type: String,
    required: true,
  },
})

const normalizedActiveType = computed(() => normalizeWarehouseInventoryType(props.activeType))
const options = computed(() => getAvailableWarehouseInventoryOptions())

function switchInventory(option) {
  if (!option?.path || option.key === normalizedActiveType.value) return
  rememberWarehouseInventoryType(option.key)
  uni.redirectTo({ url: option.path })
}
</script>

<style scoped>
.inventory-switch {
  margin-top: 18rpx;
  padding: 6rpx;
  overflow: hidden;
  border: 2rpx solid #dbe5f1;
  border-radius: 18rpx;
  background: #eef2f7;
}

.inventory-switch-scroll {
  width: 100%;
  white-space: nowrap;
}

.inventory-switch-list {
  display: inline-flex;
  min-width: 100%;
  gap: 6rpx;
}

.inventory-switch-item {
  flex: 1 0 auto;
  min-width: 150rpx;
  height: 62rpx;
  margin: 0;
  padding: 0 22rpx;
  border: 0;
  border-radius: 14rpx;
  background: transparent;
  color: #64748b;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 62rpx;
}

.inventory-switch-item::after {
  border: 0;
}

.inventory-switch-item.active {
  background: #ffffff;
  color: #2563eb;
  box-shadow: 0 4rpx 14rpx rgba(15, 23, 42, 0.08);
}

/* #ifdef APP-PLUS */
.inventory-switch-list {
  gap: 0;
}

.inventory-switch-item + .inventory-switch-item {
  margin-left: 6rpx;
}
/* #endif */
</style>
