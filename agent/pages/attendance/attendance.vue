<template>
  <view class="attendance-page">
    <view class="page-head">
      <view class="page-title">签到</view>
      <view class="head-actions">
        <view v-if="canConfigureCheckin" class="settings-icon" @tap="goSettings">⚙</view>
        <view class="page-date">{{ todayLabel }}</view>
      </view>
    </view>

    <view class="person-card">
      <view class="person-avatar">{{ me ? me.account.slice(0, 1) : '?' }}</view>
      <view class="person-info">
        <view class="person-name">{{ me ? me.account : '未登录' }}</view>
        <view class="person-meta">{{ me ? roleLabel(me.role) : '' }}</view>
        <view v-if="me && me.line" class="person-line">{{ me.line === '全部产线' ? '全部产线' : me.line + '产线' }}</view>
      </view>
    </view>

    <view class="timeline">
      <view class="timeline-title">今日考勤</view>
      <view class="timeline-item" :class="{ disabled: !!checkInTime }" @tap="checkIn">
        <view class="timeline-dot dot-blue"></view>
        <view class="timeline-content">
          <view class="timeline-label">上班签到</view>
          <view class="timeline-time">{{ checkInTime || '尚未签到' }}</view>
        </view>
        <view class="timeline-status" :class="{ done: !!checkInTime }">{{ checkInTime ? '已签到' : '签到' }}</view>
      </view>
      <view class="timeline-item" :class="{ disabled: !checkInTime || !!checkOutTime }" @tap="checkOut">
        <view class="timeline-dot dot-dark"></view>
        <view class="timeline-content">
          <view class="timeline-label">下班签退</view>
          <view class="timeline-time">{{ checkOutTime || '尚未签退' }}</view>
        </view>
        <view class="timeline-status" :class="{ done: !!checkOutTime }">{{ checkOutTime ? '已签退' : (checkInTime ? '签退' : '待签退') }}</view>
      </view>
    </view>

    <view class="location-tip">签到和签退均使用当前位置，需在管理员设置的范围内</view>
    <LineCheckinPicker
      :visible="lineCheckinVisible"
      :selected="lineCheckinSelected"
      :loading="loading"
      :completed="lineCheckinCompleted"
      @select="confirmLineCheckin"
      @cancel="closeLineCheckin"
    />
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onHide, onShow, onUnload } from '@dcloudio/uni-app'
import { getCurrentBackendAttendance, checkInToBackend, checkOutFromBackend } from '../../api/agentback'
import { getCurrentUser, initUserStore, roleLabel, syncCurrentWorkLine } from '../../store/userStore'
import LineCheckinPicker from '../../components/LineCheckinPicker.vue'

initUserStore()
const me = ref(getCurrentUser())
const today = ref(null)
const dayKey = ref(getDateKey(new Date()))
const loading = ref(false)
const lineCheckinVisible = ref(false)
const lineCheckinSelected = ref('')
const lineCheckinCompleted = ref(false)
let dayTimer = null
const canConfigureCheckin = computed(() => !!(
  me.value && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(me.value.role)
))
const todayLabel = computed(() => {
  const date = new Date(dayKey.value + 'T00:00:00')
  const pad = (n) => String(n).padStart(2, '0')
  return date.getFullYear() + '.' + pad(date.getMonth() + 1) + '.' + pad(date.getDate())
})
const checkInTime = computed(() => formatTime(today.value && today.value.check_in_at))
const checkOutTime = computed(() => formatTime(today.value && today.value.check_out_at))

function goSettings() {
  uni.navigateTo({ url: '/agent/pages/checkin-settings/checkin-settings' })
}

function getDateKey(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
}

function checkDayRollover() {
  const nextDayKey = getDateKey(new Date())
  if (nextDayKey === dayKey.value) return
  dayKey.value = nextDayKey
  today.value = null
  load()
}

function startDayWatcher() {
  if (dayTimer) return
  dayTimer = setInterval(checkDayRollover, 30000)
}

function stopDayWatcher() {
  if (!dayTimer) return
  clearInterval(dayTimer)
  dayTimer = null
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return pad(date.getHours()) + ':' + pad(date.getMinutes())
}

function requestLocation(action = '签到') {
  return new Promise((resolve, reject) => {
    const readLocation = () => uni.getLocation({
      type: 'gcj02',
      success: (location) => resolve({
        latitude: location.latitude,
        longitude: location.longitude,
        address: location.address || ''
      }),
      fail: (error) => {
        const message = `${action}需要当前位置以校验考勤范围，请开启微信定位权限后重试`
        if (typeof uni.openSetting !== 'function') {
          reject(new Error(message))
          return
        }
        uni.showModal({
          title: '需要位置权限',
          content: message,
          confirmText: '去设置',
          success: (result) => {
            if (!result.confirm) {
              reject(new Error(message))
              return
            }
            uni.openSetting({
              success: (setting) => {
                if (setting.authSetting && setting.authSetting['scope.userLocation']) {
                  readLocation()
                } else {
                  reject(new Error(message))
                }
              },
              fail: () => reject(new Error(message))
            })
          },
          fail: () => reject(new Error(message))
        })
        if (error && error.errMsg) console.warn('[attendance] location unavailable', error.errMsg)
      }
    })
    readLocation()
  })
}

async function load() {
  me.value = getCurrentUser()
  if (!me.value) return
  const requestedDayKey = dayKey.value
  try {
    const result = await getCurrentBackendAttendance()
    if (requestedDayKey === dayKey.value) {
      // An active attendance can belong to the previous calendar day when a
      // device or service was offline at shift end. Keep it visible so the
      // employee can still complete the pending check-out.
      today.value = result.attendance || result.today_attendance || null
    }
  } catch (error) {
    uni.showToast({ title: error.message || '签到记录加载失败', icon: 'none' })
  }
}

function openLineCheckin() {
  if (loading.value || checkInTime.value) return
  const optionalLineRole = me.value && ['admin', 'manager', 'planner', 'system_admin'].includes(me.value.role)
  if (optionalLineRole && !me.value.line) {
    void confirmLineCheckin('')
    return
  }
  if (me.value && me.value.line === '\u5168\u90e8\u4ea7\u7ebf') {
    void confirmLineCheckin('')
    return
  }
  lineCheckinSelected.value = ''
  lineCheckinCompleted.value = false
  lineCheckinVisible.value = true
}

function closeLineCheckin() {
  if (loading.value) return
  lineCheckinVisible.value = false
  lineCheckinSelected.value = ''
}

async function confirmLineCheckin(lineCode) {
  if (loading.value || checkInTime.value) return
  lineCheckinSelected.value = String(lineCode || '').toUpperCase()
  const optionalLineRole = me.value && ['admin', 'manager', 'planner', 'system_admin'].includes(me.value.role)
  const allLinesProfile = me.value && me.value.line === '\u5168\u90e8\u4ea7\u7ebf'
  if (!lineCheckinSelected.value && !allLinesProfile && !(optionalLineRole && !me.value?.line)) return
  loading.value = true
  try {
    await checkInToBackend(await requestLocation(), allLinesProfile ? '' : lineCheckinSelected.value)
    if (me.value && me.value.role === 'employee') {
      syncCurrentWorkLine(lineCheckinSelected.value)
      me.value = getCurrentUser()
    }
    lineCheckinCompleted.value = true
    uni.showToast({ title: lineCheckinSelected.value + '产线签到成功', icon: 'success' })
    await load()
  } catch (error) {
    uni.showToast({ title: error.message || '上班签到失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function checkIn() {
  openLineCheckin()
}

async function checkOut() {
  if (loading.value || checkOutTime.value) return
  loading.value = true
  try {
    const current = await getCurrentBackendAttendance()
    const activeAttendance = current.attendance || current.today_attendance
    if (!activeAttendance || activeAttendance.check_out_at) {
      throw new Error('当前没有可签退的签到记录')
    }
    today.value = activeAttendance
    await checkOutFromBackend(await requestLocation('签退'), activeAttendance.id)
    uni.showToast({ title: '下班签退成功', icon: 'success' })
    await load()
  } catch (error) {
    uni.showToast({ title: error.message || '下班签退失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

onShow(() => {
  startDayWatcher()
  load()
})
onHide(stopDayWatcher)
onUnload(stopDayWatcher)
</script>

<style>
.attendance-page { min-height: 100vh; padding: 30rpx 24rpx 60rpx; box-sizing: border-box; background: #f5f6f7; }
.page-head { display: flex; align-items: center; justify-content: space-between; padding: 8rpx 8rpx 24rpx; }.head-actions { display: flex; align-items: center; gap: 18rpx; }.settings-icon { width: 52rpx; height: 52rpx; display: flex; align-items: center; justify-content: center; color: #1f2329; font-size: 34rpx; }
.page-title { color: #1f2329; font-size: 38rpx; font-weight: 700; }
.page-date { color: #8c959f; font-size: 24rpx; }
.person-card, .timeline { background: #fff; border-radius: 16rpx; }
.person-card { display: flex; align-items: center; padding: 24rpx; }
.person-avatar { width: 76rpx; height: 76rpx; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: #eaf0ff; color: #4d6bfe; font-size: 32rpx; font-weight: 700; }
.person-info { margin-left: 18rpx; }
.person-name { color: #1f2329; font-size: 30rpx; font-weight: 600; }
.person-meta { margin-top: 6rpx; color: #9aa0a6; font-size: 22rpx; }
.person-line { margin-top: 4rpx; color: #3478f6; font-size: 22rpx; }
.timeline { margin-top: 18rpx; padding: 26rpx 24rpx 12rpx; }
.timeline-title { color: #1f2329; font-size: 28rpx; font-weight: 600; padding-bottom: 12rpx; }
.timeline-item { position: relative; display: flex; align-items: center; min-height: 104rpx; padding-left: 34rpx; border-top: 1rpx solid #f1f2f4; }
.timeline-dot { position: absolute; left: 4rpx; width: 16rpx; height: 16rpx; border-radius: 50%; }
.dot-blue { background: #4d6bfe; }.dot-dark { background: #1f2329; }
.timeline-content { flex: 1; }.timeline-label { color: #5d6570; font-size: 24rpx; }.timeline-time { margin-top: 5rpx; color: #1f2329; font-size: 28rpx; font-weight: 600; }
.timeline-status { color: #a0a7b0; font-size: 22rpx; }.timeline-status.done { color: #16a34a; }
.location-tip { padding: 24rpx 8rpx 14rpx; color: #8c959f; font-size: 22rpx; }
</style>
