<template>
  <view class="page" v-if="canAccess">
    <view class="section">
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

    <button class="primary" :disabled="saving" @tap="save">{{ saving ? '正在保存' : '保存页签' }}</button>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendUiConfig, updateBackendChatTabs } from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(
  user && ['admin', 'administrator', 'manager', 'system_admin', 'planner'].includes(user.role)
))
const tabs = ref([])
// 班次结算不在此页面展示，但后端配置中仍需保留，保存时不能丢失。
const hiddenTabs = ref([])
const saving = ref(false)

onShow(load)

async function load() {
  if (!canAccess.value) return uni.navigateBack()
  try {
    const config = await getBackendUiConfig()
    applyConfig(config)
  } catch (error) {
    uni.showToast({ title: error.message || '页签读取失败', icon: 'none' })
  }
}

function applyConfig(config) {
  const source = Array.isArray(config && config.chat_tabs) ? config.chat_tabs : []
  hiddenTabs.value = source
    .filter((item) => item && item.id === 'settlement')
    .map((item) => ({ ...item }))
  tabs.value = source
    .filter((item) => item && item.id !== 'settlement')
    .map((item) => ({ ...item }))
  // 旧版共享配置不含签到、签退和调整单时，本页也必须直接补齐；
  // 不用先点击保存，管理员进入“更多”即可看到并管理它们。
  const ensureLeadingTab = (tab) => {
    if (tabs.value.some((item) => item.id === tab.id)) return
    tabs.value.unshift(tab)
  }
  // 先插签退、再插签到，最终顺序为“签到、签退”。
  ensureLeadingTab({ id: 'attendance_check_out', label: '签退', prompt: '签退', enabled: true })
  ensureLeadingTab({ id: 'attendance_check_in', label: '签到', prompt: '签到', enabled: true })

  const adjustmentId = 'adjustment_order'
  const adjustmentIndex = tabs.value.findIndex((item) => item.id === adjustmentId)
  const adjustmentTab = adjustmentIndex >= 0
    ? tabs.value.splice(adjustmentIndex, 1)[0]
    : { id: adjustmentId, label: '调整单', prompt: '打开调整单。', enabled: true }
  const planIndex = tabs.value.findIndex((item) => item.id === 'plan')
  tabs.value.splice(planIndex >= 0 ? planIndex + 1 : tabs.value.length, 0, adjustmentTab)

  const profitLossId = 'shift_profit_loss'
  const profitLossIndex = tabs.value.findIndex((item) => item.id === profitLossId)
  const profitLossTab = profitLossIndex >= 0
    ? tabs.value.splice(profitLossIndex, 1)[0]
    : { id: profitLossId, label: '班次盈亏', prompt: '查看今天的班次盈亏。', enabled: true }
  const adjustmentPosition = tabs.value.findIndex((item) => item.id === adjustmentId)
  tabs.value.splice(adjustmentPosition >= 0 ? adjustmentPosition + 1 : tabs.value.length, 0, profitLossTab)

  const exceptionId = 'exception_reports'
  const exceptionIndex = tabs.value.findIndex((item) => item.id === exceptionId)
  const exceptionTab = exceptionIndex >= 0
    ? tabs.value.splice(exceptionIndex, 1)[0]
    : { id: exceptionId, label: '异常上报', prompt: '打开异常上报。', enabled: true }
  const profitLossPosition = tabs.value.findIndex((item) => item.id === profitLossId)
  tabs.value.splice(profitLossPosition >= 0 ? profitLossPosition + 1 : tabs.value.length, 0, exceptionTab)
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
  if (saving.value) return
  saving.value = true
  try {
    const payload = [...tabs.value, ...hiddenTabs.value]
    const result = await updateBackendChatTabs(payload)
    const savedConfig = result && Array.isArray(result.chat_tabs)
      ? result
      : { chat_tabs: payload }
    applyConfig(savedConfig)
    // 对话页若仍在页面栈中，立即应用新的页签配置；返回时还会从后端刷新。
    uni.$emit('chat-tabs-updated', savedConfig)
    uni.showToast({ title: '页签已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}

</script>

<style>
.page { min-height: 100vh; padding: 24rpx 20rpx 48rpx; box-sizing: border-box; background: #f5f6f8; }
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
