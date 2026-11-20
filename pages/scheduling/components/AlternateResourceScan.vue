<template>
  <view class="scan-card">
    <view class="scan-title">换台巡检 · {{ statusText }}</view>
    <view v-if="state">当前 {{ Number(state.active_suggestion_count || 0) }} 条换台建议</view>
    <view v-if="state && state.last_run_at">上次：{{ moment(state.last_run_at) }}</view>
    <view v-if="state && state.next_run_at">下次：{{ moment(state.next_run_at) }}</view>
    <view v-if="errorMessage || (state && state.last_error)" class="scan-error">{{ errorMessage || state.last_error }}</view>
    <view class="scan-actions">
      <button class="app-refresh-button" size="mini" :disabled="loading || running" @tap="loadStatus"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新状态</text></button>
      <button size="mini" :disabled="running || (state && state.running)" @tap="runScan">{{ running ? '巡检中…' : '立即巡检' }}</button>
    </view>
  </view>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { operationPlanningApi } from '../api/scheduling/operationPlanning'
import { formatPlanningTime as moment, scanRemainingSeconds } from '../utils/operationPlanning'
const props = defineProps({ active: Boolean })
const emit = defineEmits(['changed'])
const state = ref(null)
const loading = ref(false)
const running = ref(false)
const errorMessage = ref('')
const now = ref(Date.now())
let receivedAt = Date.now()
let lastAttempt = 0
let ticker = null
const remaining = computed(() => state.value ? scanRemainingSeconds(state.value, now.value, receivedAt) : null)
const statusText = computed(() => {
  if (!state.value) return loading.value ? '加载中' : '状态暂不可用'
  if (state.value.running || running.value) return '巡检中'
  if (state.value.enabled === false) return '自动巡检未启用'
  if (remaining.value === null) return '等待下次巡检'
  return `${String(Math.floor(remaining.value / 60)).padStart(2, '0')}:${String(remaining.value % 60).padStart(2, '0')}`
})

async function loadStatus() {
  if (loading.value) return
  loading.value = true
  lastAttempt = Date.now()
  try {
    state.value = await operationPlanningApi.scanStatus()
    receivedAt = Date.now()
    now.value = receivedAt
    errorMessage.value = ''
  } catch (error) { errorMessage.value = error.message || '巡检状态加载失败' }
  finally { loading.value = false }
}

async function runScan() {
  if (running.value || state.value?.running) return
  running.value = true
  errorMessage.value = ''
  try {
    const result = await operationPlanningApi.runScan()
    uni.showToast({ title: `巡检完成，${Number(result.suggestion_count || 0)} 条建议`, icon: 'none' })
    emit('changed')
    await loadStatus()
  } catch (error) { errorMessage.value = error.message || '巡检失败，请重试' }
  finally { running.value = false }
}

function stopTicker() { if (ticker !== null) clearInterval(ticker); ticker = null }
watch(() => props.active, active => {
  stopTicker()
  if (!active) return
  loadStatus()
  ticker = setInterval(() => {
    now.value = Date.now()
    if (!running.value && now.value - lastAttempt >= 15000
      && (state.value?.running || (state.value?.enabled !== false && remaining.value === 0))) loadStatus()
  }, 1000)
}, { immediate: true })
onBeforeUnmount(stopTicker)
defineExpose({ refresh: loadStatus })
</script>

<style scoped>
.scan-card { margin: 20rpx 0; padding: 22rpx; border: 1px solid #dbeafe; border-radius: 16rpx; background: #f8fafc; color: #475569; font-size: 23rpx; line-height: 1.7; }
.scan-title { font-size: 27rpx; color: #1d4ed8; font-weight: 700; }
.scan-actions { display: flex; gap: 16rpx; margin-top: 16rpx; }
.scan-actions button { margin: 0; font-size: 23rpx; }
.scan-error { color: #b45309; }
</style>
