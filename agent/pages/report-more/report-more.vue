<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view class="title">更多</view>
    </view>

    <view class="section">
      <view class="section-title">对话框页签</view>
      <view v-for="(tab, index) in tabs" :key="tab.id" class="tab-row">
        <view class="tab-main">
          <view class="tab-label">{{ tab.label }}</view>
        </view>
        <view class="tab-actions">
          <view class="move" :class="{ disabled: index === 0 }" @tap="move(index, -1)">上</view>
          <view class="move" :class="{ disabled: index === tabs.length - 1 }" @tap="move(index, 1)">下</view>
          <switch :checked="tab.enabled" color="#1f2329" @change="toggle(index, $event)" />
        </view>
      </view>
    </view>

    <button class="primary" :disabled="saving" @tap="save">{{ saving ? '正在保存' : '保存页签设置' }}</button>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendUiConfig, updateBackendChatTabs } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(
  user && ['admin', 'administrator', 'manager', 'system_admin'].includes(user.role)
))
const tabs = ref([])
const saving = ref(false)

onShow(load)

async function load() {
  if (!canAccess.value) return uni.navigateBack()
  try {
    const config = await getBackendUiConfig()
    tabs.value = Array.isArray(config.chat_tabs)
      ? config.chat_tabs.filter((item) => item && item.id !== 'settlement').map((item) => ({ ...item }))
      : []
  } catch (error) {
    uni.showToast({ title: error.message || '页签读取失败', icon: 'none' })
  }
}

function toggle(index, event) {
  if (tabs.value[index]) tabs.value[index].enabled = !!event.detail.value
}

function move(index, offset) {
  const target = index + offset
  if (target < 0 || target >= tabs.value.length) return
  const next = tabs.value.slice()
  const current = next[index]
  next[index] = next[target]
  next[target] = current
  tabs.value = next
}

async function save() {
  if (saving.value || !tabs.value.length) return
  saving.value = true
  try {
    const result = await updateBackendChatTabs(tabs.value)
    tabs.value = result.chat_tabs || tabs.value
    uni.showToast({ title: '页签设置已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}

</script>

<style>
.page { min-height: 100vh; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); box-sizing: border-box; background: #f5f6f8; }
.head { margin: 4rpx 4rpx 20rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.section { margin-bottom: 18rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-title { margin-bottom: 14rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.tab-row { display: flex; align-items: center; justify-content: space-between; min-height: 84rpx; border-bottom: 1rpx solid #f0f1f3; }
.tab-row:last-child { border-bottom: 0; }
.tab-main { min-width: 0; flex: 1; padding: 12rpx 16rpx 12rpx 0; }
.tab-actions { display: flex; align-items: center; gap: 4rpx; flex-shrink: 0; }
.move { width: 42rpx; height: 42rpx; line-height: 42rpx; border-radius: 8rpx; background: #f1f3f5; color: #4d5966; text-align: center; font-size: 20rpx; }
.move.disabled { opacity: .35; }
.tab-label { color: #1f2329; font-size: 27rpx; font-weight: 600; }
.tab-prompt { overflow: hidden; margin-top: 6rpx; color: #8c959f; font-size: 21rpx; text-overflow: ellipsis; white-space: nowrap; }
.primary { width: 100%; height: 76rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 27rpx; }
.primary::after { border: 0; }
.primary[disabled] { opacity: .45; }
</style>
