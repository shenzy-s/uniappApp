<template>
  <view class="settings-page" v-if="canAccess" :style="safeAreaStyle">
    <view class="page-head">
      <view class="page-title">签到设置</view>
      <view class="page-sub">用户可设置签到地点与有效范围</view>
    </view>

    <view class="card">
      <view class="section-title">签到地点</view>
      <view v-if="latitude && longitude" class="location-box">
        <view v-if="locationName" class="location-name">{{ locationName }}</view>
        <view class="location-coordinate">{{ latitude }}, {{ longitude }}</view>
        <view class="location-status">已选择签到地点</view>
      </view>
      <view v-else class="location-box empty-location">还没有设置签到地点</view>
      <view class="location-action" @tap="chooseLocation">从地图选择地点</view>
    </view>

    <view class="card">
      <view class="range-row">
        <text class="range-label">签到范围</text>
        <input class="range-input" v-model="radius" type="number" />
        <text class="range-unit">米</text>
      </view>
      <view class="range-hint">有效范围为 10-10000 米</view>
    </view>

    <view class="save-btn" @tap="save">保存设置</view>
  </view>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendAttendanceRule, updateBackendAttendanceRule } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()

const user = getCurrentUser()
const canAccess = computed(() => !!(
  user && ['admin', 'administrator', 'system_admin', 'manager'].includes(user.role)
))
const latitude = ref('')
const longitude = ref('')
const radius = ref('100')
const locationName = ref('')
const saving = ref(false)

onMounted(async () => {
  if (!canAccess.value) uni.navigateBack()
  else await loadRule()
})

async function loadRule() {
  try {
    const rule = await getBackendAttendanceRule()
    latitude.value = rule.latitude == null ? '' : Number(rule.latitude).toFixed(6)
    longitude.value = rule.longitude == null ? '' : Number(rule.longitude).toFixed(6)
    radius.value = String(rule.radius_meters || 100)
    locationName.value = rule.name === '签到地点' ? '' : (rule.name || '')
  } catch (error) {
    uni.showToast({ title: error.message || '签到设置加载失败', icon: 'none' })
  }
}

function chooseLocation() {
  uni.chooseLocation({
    success: (res) => {
      latitude.value = Number(res.latitude).toFixed(6)
      longitude.value = Number(res.longitude).toFixed(6)
      locationName.value = res.name || res.address || '签到地点'
      uni.showToast({ title: '签到地点已选择', icon: 'success' })
    },
    fail: () => uni.showModal({
      title: '地图选择失败',
      content: '请检查定位权限后重试。',
      showCancel: false
    })
  })
}

async function save() {
  const radiusMeters = Number(radius.value)
  if (!latitude.value || !longitude.value) {
    uni.showToast({ title: '请先从地图选择签到地点', icon: 'none' })
    return
  }
  if (!Number.isInteger(radiusMeters) || radiusMeters < 10 || radiusMeters > 10000) {
    uni.showToast({ title: '签到范围应为 10-10000 米', icon: 'none' })
    return
  }
  saving.value = true
  try {
    const rule = await updateBackendAttendanceRule({
      name: locationName.value || '签到地点',
      latitude: Number(latitude.value),
      longitude: Number(longitude.value),
      radius_meters: radiusMeters,
      is_active: true
    })
    radius.value = String(rule.radius_meters)
    uni.showToast({ title: '签到设置已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '签到设置保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}
</script>

<style>
.settings-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 32rpx 24rpx 56rpx;
  padding-top: calc(32rpx + env(safe-area-inset-top));
  padding-top: calc(32rpx + var(--agent-safe-area-top, 0px));
  padding-bottom: calc(56rpx + env(safe-area-inset-bottom));
  padding-bottom: calc(56rpx + var(--agent-safe-area-bottom, 0px));
  background: #f7f8fa;
}

.page-head {
  padding: 8rpx 4rpx 24rpx;
}

.page-title {
  color: #1f2329;
  font-size: 36rpx;
  font-weight: 700;
}

.page-sub {
  margin-top: 10rpx;
  color: #9aa0a6;
  font-size: 23rpx;
}

.card {
  box-sizing: border-box;
  margin-top: 16rpx;
  padding: 24rpx;
  border-radius: 14rpx;
  background: #ffffff;
}

.section-title {
  color: #333333;
  font-size: 28rpx;
  font-weight: 600;
}

.location-box {
  box-sizing: border-box;
  min-height: 88rpx;
  margin-top: 16rpx;
  padding: 16rpx;
  border-radius: 10rpx;
  background: #f7f8fa;
}

.location-coordinate {
  color: #333333;
  font-size: 27rpx;
}

.location-status {
  margin-top: 6rpx;
  color: #9aa0a6;
  font-size: 22rpx;
}

.empty-location {
  color: #9aa0a6;
  font-size: 24rpx;
}

.location-action,
.save-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 72rpx;
  border-radius: 10rpx;
  font-size: 26rpx;
}

.location-action {
  margin-top: 16rpx;
  background: #f0f2f4;
  color: #4f5965;
}

.range-row {
  display: flex;
  align-items: center;
  height: 72rpx;
}

.range-label {
  flex: 1;
  color: #333333;
  font-size: 28rpx;
}

.range-input {
  width: 160rpx;
  color: #333333;
  font-size: 28rpx;
  text-align: right;
}

.range-unit {
  margin-left: 10rpx;
  color: #9aa0a6;
  font-size: 24rpx;
}

.range-hint {
  color: #9aa0a6;
  font-size: 22rpx;
}

.save-btn {
  margin-top: 28rpx;
  background: #1f2329;
  color: #ffffff;
  font-weight: 600;
}
</style>
