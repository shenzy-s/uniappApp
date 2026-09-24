<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view class="title">常用报表</view>
      <view class="sub">查看基础数据变更记录</view>
    </view>

    <view class="report-list">
      <view class="report-item" @tap="open('/agent/pages/audit-logs/audit-logs')">
        <view class="report-copy"><text class="report-title">基础数据变更记录</text><text class="report-desc">查询新增、修改、删除和系统自动处理记录</text></view>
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
const canAccess = computed(() => !!(
  user && ['admin', 'administrator', 'system_admin'].includes(user.role)
))
function open(url) { uni.navigateTo({ url }) }
</script>

<style>
.page { min-height: 100vh; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); box-sizing: border-box; background: #f5f6f8; }
.head { margin: 4rpx 4rpx 20rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.report-list { overflow: hidden; border-radius: 12rpx; background: #fff; }
.report-item { display: flex; align-items: center; min-height: 116rpx; padding: 22rpx 24rpx; box-sizing: border-box; border-bottom: 1rpx solid #f0f1f3; }
.report-item:last-child { border-bottom: 0; }
.report-copy { min-width: 0; flex: 1; display: flex; flex-direction: column; }
.report-title { color: #1f2329; font-size: 29rpx; font-weight: 600; }
.report-desc { margin-top: 8rpx; color: #8c959f; font-size: 22rpx; line-height: 1.45; }
.arrow { margin-left: 16rpx; color: #b0b5bd; font-size: 36rpx; }
</style>
