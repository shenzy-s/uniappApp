<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view class="title">基础数据</view>
      <view class="sub">集中管理工位、产品和人员信息</view>
    </view>

    <view class="menu-list">
      <view class="menu-item" @tap="open('/agent/pages/line-settings/line-settings')">
        <view class="menu-copy"><text class="menu-title">工位管理</text><text class="menu-desc">管理产线和工位信息</text></view>
        <text class="arrow">›</text>
      </view>
      <view class="menu-item" @tap="open('/agent/pages/product-management/product-management')">
        <view class="menu-copy"><text class="menu-title">产品管理</text><text class="menu-desc">维护产品编号、名称和条形码</text></view>
        <text class="arrow">›</text>
      </view>
      <view class="menu-item" @tap="open('/agent/pages/users/users')">
        <view class="menu-copy"><text class="menu-title">人员管理</text><text class="menu-desc">管理账号、产线和人员资料</text></view>
        <text class="arrow">›</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'manager', 'system_admin'].includes(user.role)))
function open(url) { uni.navigateTo({ url }) }
</script>

<style>
.page { min-height: 100vh; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); box-sizing: border-box; background: #f5f6f8; }
.head { margin: 4rpx 4rpx 20rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.menu-list { overflow: hidden; border-radius: 12rpx; background: #fff; }
.menu-item { display: flex; align-items: center; min-height: 112rpx; padding: 22rpx 24rpx; box-sizing: border-box; border-bottom: 1rpx solid #f0f1f3; }
.menu-item:last-child { border-bottom: 0; }
.menu-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; }
.menu-title { color: #1f2329; font-size: 29rpx; font-weight: 600; }
.menu-desc { margin-top: 8rpx; color: #8c959f; font-size: 22rpx; line-height: 1.45; }
.arrow { margin-left: 16rpx; color: #b0b5bd; font-size: 36rpx; }
</style>
