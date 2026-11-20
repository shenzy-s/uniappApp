<template>
  <view class="page" v-if="me">
    <view class="section">
      <view class="section-title">基本信息</view>
      <view class="readonly-row">
        <text class="label">账号</text>
        <ExpandableText class="value" :value="me.account" />
      </view>
      <input class="input" v-model="form.name" placeholder="姓名" />
      <input class="input" v-model="form.phone" type="number" maxlength="11" placeholder="手机号" />
    </view>

    <view class="section attendance-section">
      <view class="section-heading">
        <view class="section-title">签到列表</view>
        <view v-if="canConfigureCheckin" class="settings-icon" @tap="goCheckinSettings" aria-label="签到设置">⚙</view>
      </view>
      <view class="attendance-date">{{ attendanceDate }}</view>
      <view class="attendance-row"><text class="label">签到时间</text><ExpandableText class="value" :value="attendanceTime(attendance && attendance.check_in_at) || '尚未签到'" /></view>
      <view class="attendance-row"><text class="label">签退时间</text><ExpandableText class="value" :value="attendanceTime(attendance && attendance.check_out_at) || '尚未签退'" /></view>
      <view class="attendance-actions">
        <button class="attendance-button" :disabled="attendanceLoading || !!(attendance && attendance.check_in_at)" @tap="checkIn">签到</button>
        <button class="attendance-button dark" :disabled="attendanceLoading || !(attendance && attendance.check_in_at) || !!(attendance && attendance.check_out_at)" @tap="checkOut">签退</button>
      </view>
    </view>

    <view v-if="me.role === 'employee'" class="section">
      <view class="section-title">产线信息</view>
      <view class="readonly-row">
        <text class="label">所属产线</text>
        <ExpandableText class="value" :value="selectedLineName" />
      </view>
      <view class="readonly-row">
        <text class="label">默认工位</text>
        <ExpandableText class="value" :value="selectedWorkstationName" />
      </view>
    </view>

    <view class="section">
      <view class="section-title">修改密码</view>
      <input class="input" v-model="form.password" password placeholder="留空则不修改密码" />
    </view>

    <button class="primary" :disabled="saving" @tap="save">
      {{ saving ? '正在保存' : '保存修改' }}
    </button>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import ExpandableText from '../../components/ExpandableText.vue'
import { checkInToBackend, checkOutFromBackend, getCurrentBackendAttendance, updateMyBackendProfile } from '../../api/agentback'
import { getCurrentUser, lineLabel, setBackendUser } from '../../store/userStore'

const me = ref(getCurrentUser())
const saving = ref(false)
const attendance = ref(null)
const attendanceLoading = ref(false)
const canConfigureCheckin = computed(() => !!(
  me.value && ['admin', 'administrator', 'system_admin', 'manager', 'planner'].includes(me.value.role)
))
const form = reactive({
  name: '',
  phone: '',
  password: ''
})

const selectedLineName = computed(() => {
  const line = me.value && me.value.line
  const code = String(line || '').trim().toUpperCase().replace(/^LINE-/, '')
  return code ? lineLabel(code) : '未分配产线'
})
const selectedWorkstationName = computed(() => (
  me.value && (me.value.workstationName || me.value.workstationCode)
) || '未分配工位')
const attendanceDate = computed(() => {
  const date = new Date()
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`
})

function syncForm() {
  me.value = getCurrentUser()
  form.name = me.value ? (me.value.name || me.value.account || '') : ''
  form.phone = me.value ? (me.value.phone || '') : ''
  form.password = ''
}

function attendanceTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function goCheckinSettings() {
  uni.navigateTo({ url: '/agent/pages/checkin-settings/checkin-settings' })
}

function requestLocation() {
  return new Promise((resolve, reject) => {
    uni.getLocation({
      type: 'gcj02',
      success: (location) => resolve({ latitude: location.latitude, longitude: location.longitude, address: location.address || '' }),
      fail: () => reject(new Error('请开启定位权限后再签到'))
    })
  })
}

async function loadAttendance() {
  try {
    const result = await getCurrentBackendAttendance()
    attendance.value = result && (result.today_attendance || result.attendance) || null
  } catch (error) {
    uni.showToast({ title: error.message || '签到记录加载失败', icon: 'none' })
  }
}

async function checkIn() {
  if (attendanceLoading.value || attendance.value && attendance.value.check_in_at) return
  attendanceLoading.value = true
  try {
    await checkInToBackend(await requestLocation())
    await loadAttendance()
    uni.showToast({ title: '签到成功', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '签到失败', icon: 'none' })
  } finally {
    attendanceLoading.value = false
  }
}

async function checkOut() {
  if (attendanceLoading.value || !attendance.value || !attendance.value.check_in_at || attendance.value.check_out_at) return
  attendanceLoading.value = true
  try {
    await checkOutFromBackend(await requestLocation())
    await loadAttendance()
    uni.showToast({ title: '签退成功', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '签退失败', icon: 'none' })
  } finally {
    attendanceLoading.value = false
  }
}

onShow(async () => {
  syncForm()
  await loadAttendance()
})

async function save() {
  const name = form.name.trim()
  const phone = form.phone.trim()
  const password = form.password
  if (!name) return uni.showToast({ title: '请输入姓名', icon: 'none' })
  if (!/^1\d{10}$/.test(phone)) return uni.showToast({ title: '请输入正确的11位手机号', icon: 'none' })
  if (password && password.length < 6) return uni.showToast({ title: '密码至少6位', icon: 'none' })

  saving.value = true
  try {
    const person = await updateMyBackendProfile({
      name,
      phone,
      ...(password ? { password } : {})
    })
    me.value = setBackendUser(person)
    form.password = ''
    uni.showToast({ title: '资料已更新', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 400)
  } catch (error) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 24rpx 20rpx 48rpx; background: #f5f6f8; }
.section { margin-bottom: 18rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-heading { display: flex; align-items: center; justify-content: space-between; }
.section-heading .section-title { margin-bottom: 18rpx; }
.settings-icon { width: 56rpx; height: 56rpx; margin: -12rpx -10rpx 6rpx 12rpx; color: #4e5969; font-size: 38rpx; line-height: 56rpx; text-align: center; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.attendance-date { margin: -6rpx 0 12rpx; color: #8c959f; font-size: 22rpx; }
.attendance-row { display: flex; align-items: center; justify-content: space-between; min-height: 62rpx; border-bottom: 1rpx solid #f0f1f3; }
.attendance-row:last-of-type { border-bottom: 0; }
.attendance-actions { display: flex; gap: 14rpx; margin-top: 18rpx; }
.attendance-button { flex: 1; height: 68rpx; line-height: 68rpx; margin: 0; border: 0; border-radius: 10rpx; background: #eef2ff; color: #3563d9; font-size: 25rpx; }
.attendance-button.dark { background: #1f2329; color: #fff; }
.attendance-button::after { border: 0; }
.attendance-button[disabled] { opacity: .45; }
.readonly-row { display: flex; align-items: center; justify-content: space-between; height: 76rpx; margin-bottom: 12rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; }
.label, .input { color: #1f2329; font-size: 26rpx; }
.value { flex: 1; max-width: 65%; overflow: hidden; color: #8c959f; font-size: 26rpx; text-align: right; text-overflow: ellipsis; white-space: nowrap; }
.input { width: 100%; height: 76rpx; margin-bottom: 12rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; }
.input:last-child { margin-bottom: 0; }
.primary { width: 100%; height: 76rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 27rpx; }
.primary::after { border: 0; }
.primary[disabled] { opacity: .45; }
</style>
