<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view class="title">接口地址设置</view>
      <view class="sub">Web 与小程序应配置为同一套后端服务</view>
    </view>

    <view class="section">
      <view class="section-title">后端 API 地址</view>
      <input class="input" v-model="apiBase" placeholder="https://example.com/api/v1" />
      <view class="hint">可输入域名根地址，系统会自动补全 /api/v1。</view>
    </view>

    <button class="primary" :disabled="saving" @tap="save">{{ saving ? '正在验证' : '保存并验证连接' }}</button>
    <button class="secondary" @tap="reset">恢复默认地址</button>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  getBackendApiBaseUrl,
  resetBackendApiBaseUrl,
  saveBackendApiBaseUrl
} from '../../api/config'
import { getBackendUiConfig } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && user.role === 'admin'))
const apiBase = ref(getBackendApiBaseUrl())
const saving = ref(false)

onLoad(() => {
  if (!canAccess.value) uni.navigateBack()
})

async function save() {
  if (saving.value) return
  saving.value = true
  try {
    const saved = saveBackendApiBaseUrl(apiBase.value)
    apiBase.value = saved
    await getBackendUiConfig()
    uni.showToast({ title: '连接已验证', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '接口连接失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}

function reset() {
  uni.showModal({
    title: '恢复默认地址',
    content: '确定恢复系统默认的后端地址吗？',
    success: (result) => {
      if (!result.confirm) return
      apiBase.value = resetBackendApiBaseUrl()
      uni.showToast({ title: '已恢复默认地址', icon: 'success' })
    }
  })
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); background: #f5f6f8; }
.head { margin: 4rpx 4rpx 20rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.section { margin-bottom: 24rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.input { width: 100%; height: 76rpx; padding: 0 18rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; }
.hint { margin-top: 14rpx; color: #8c959f; font-size: 22rpx; line-height: 1.5; }
.primary, .secondary { width: 100%; height: 76rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; font-size: 27rpx; }
.primary { background: #1f2329; color: #fff; }
.secondary { margin-top: 14rpx; background: #eef2ff; color: #4d6bfe; }
.primary::after, .secondary::after { border: 0; }
.primary[disabled] { opacity: .45; }
</style>
