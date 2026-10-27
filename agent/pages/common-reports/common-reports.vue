<template>
  <view class="page" v-if="canAccess">
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { initUserStore, getCurrentUser } from '../../store/userStore'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(
  user && ['admin', 'administrator', 'system_admin'].includes(user.role)
))
</script>

<style>
.page { min-height: 100vh; padding: 24rpx 20rpx 48rpx; box-sizing: border-box; background: #f5f6f8; }
</style>
