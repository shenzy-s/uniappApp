<template>
  <view class="page">
    <view v-if="!unavailable" class="loading-card">
      <uni-icons type="spinner-cycle" size="28" color="#2563eb" />
      <text>正在进入仓库库存…</text>
    </view>
    <view v-else class="state-card">
      <uni-icons type="locked-filled" size="34" color="#94a3b8" />
      <text class="state-title">暂无可查询的仓库库存</text>
      <text class="state-desc">当前账号没有成品、半成品、闲置库存或车间临时库的查询权限</text>
      <button class="back-btn" @click="backToHome">返回首页</button>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { authGuard } from '../router/guard'
import {
  rememberWarehouseInventoryType,
  resolveWarehouseInventoryOption,
} from '../store/warehouseInventory'

const unavailable = ref(false)

async function enterInventory(options = {}) {
  const allowed = await authGuard()
  if (!allowed) return

  const option = resolveWarehouseInventoryOption(options.inventoryType)
  if (!option) {
    unavailable.value = true
    return
  }

  rememberWarehouseInventoryType(option.key)
  uni.redirectTo({ url: option.path })
}

function backToHome() {
  uni.reLaunch({ url: '/pages/index/index' })
}

onLoad(enterInventory)
</script>

<style scoped>
.page {
  min-height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  padding: 32rpx 24rpx;
  box-sizing: border-box;
  background: #f4f7fb;
}

.loading-card,
.state-card {
  padding: 46rpx 30rpx;
  border: 2rpx solid #dbe5f1;
  border-radius: 22rpx;
  background: #ffffff;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}

.loading-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  color: #334155;
  font-size: 27rpx;
  font-weight: 800;
}

.state-card {
  margin-top: 100rpx;
  text-align: center;
}

.state-title,
.state-desc {
  display: block;
}

.state-title {
  margin-top: 18rpx;
  color: #0f172a;
  font-size: 32rpx;
  font-weight: 900;
}

.state-desc {
  margin-top: 12rpx;
  color: #64748b;
  font-size: 24rpx;
  line-height: 1.6;
}

.back-btn {
  width: 240rpx;
  height: 72rpx;
  margin: 28rpx auto 0;
  padding: 0;
  border: 0;
  border-radius: 16rpx;
  background: #2563eb;
  color: #ffffff;
  font-size: 25rpx;
  font-weight: 900;
  line-height: 72rpx;
}

.back-btn::after {
  border: 0;
}

/* #ifdef APP-PLUS */
.loading-card {
  gap: 0;
}

.loading-card > * + * {
  margin-left: 14rpx;
}
/* #endif */
</style>
