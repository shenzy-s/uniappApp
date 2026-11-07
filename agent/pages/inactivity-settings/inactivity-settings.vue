<template>
  <view v-if="canAccess" class="settings-page">
    <view class="card">
      <view class="section-title">连续未出勤自动停用</view>
      <view class="setting-row">
        <text class="setting-label">连续未出勤天数</text>
        <input class="setting-input" v-model="inactiveAfterDays" type="number" maxlength="4" />
        <text class="setting-unit">天</text>
      </view>
    </view>

    <view class="card">
      <view class="section-title">班次盈亏</view>
      <view class="setting-row">
        <text class="setting-label">每天工作时长</text>
        <input class="setting-input" v-model="dailyWorkHours" type="digit" maxlength="5" />
        <text class="setting-unit">小时</text>
      </view>
    </view>

    <button class="save-btn" :loading="saving" :disabled="saving" @tap="save">保存设置</button>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { getCurrentUser, initUserStore } from '../../store/userStore'
import {
  getBackendAttendanceInactivityPolicy,
  updateBackendAttendanceInactivityPolicy
} from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'manager', 'system_admin', 'planner'].includes(user.role)))
const inactiveAfterDays = ref('7')
const dailyWorkHours = ref('10.5')
const saving = ref(false)

onMounted(async () => {
  if (!canAccess.value) {
    uni.navigateBack()
    return
  }
  try {
    const policy = await getBackendAttendanceInactivityPolicy()
    inactiveAfterDays.value = String(policy.inactive_after_days || 7)
    dailyWorkHours.value = String(policy.daily_work_hours || 10.5)
  } catch (error) {
    uni.showToast({ title: error.message || '规则读取失败', icon: 'none' })
  }
})

async function save() {
  const days = Number(inactiveAfterDays.value)
  if (!Number.isInteger(days) || days < 1 || days > 3650) {
    uni.showToast({ title: '请输入 1-3650 的整数天数', icon: 'none' })
    return
  }
  const hours = Number(dailyWorkHours.value)
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) {
    uni.showToast({ title: '请输入大于 0 且不超过 24 的工作时长', icon: 'none' })
    return
  }
  saving.value = true
  try {
    const policy = await updateBackendAttendanceInactivityPolicy(days, hours)
    inactiveAfterDays.value = String(policy.inactive_after_days)
    dailyWorkHours.value = String(policy.daily_work_hours)
    uni.showToast({ title: '设置已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '设置保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}
</script>

<style>
.settings-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 28rpx 24rpx 56rpx;
  background: #f7f8fa;
}

.page-head { padding: 8rpx 4rpx 24rpx; }
.page-title { color: #1f2329; font-size: 36rpx; font-weight: 700; }

.card {
  padding: 26rpx 24rpx;
  border-radius: 14rpx;
  background: #ffffff;
}
.card + .card { margin-top: 20rpx; }
.section-title { color: #1f2329; font-size: 30rpx; font-weight: 650; }
.setting-row { display: flex; align-items: center; margin-top: 28rpx; }
.setting-label { flex: 1; color: #4b5563; font-size: 28rpx; }
.setting-input {
  width: 150rpx;
  height: 68rpx;
  box-sizing: border-box;
  padding: 0 16rpx;
  border-radius: 8rpx;
  background: #f5f6f7;
  color: #1f2329;
  font-size: 28rpx;
  text-align: center;
}
.setting-unit { width: 64rpx; margin-left: 12rpx; color: #8c959f; font-size: 26rpx; }

.save-btn {
  margin-top: 28rpx;
  border: 0;
  border-radius: 10rpx;
  background: #1f2329;
  color: #ffffff;
  font-size: 30rpx;
}
</style>
