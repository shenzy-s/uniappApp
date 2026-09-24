<template>
  <view class="page" v-if="me" :style="safeAreaStyle">
    <view class="section">
      <view class="section-title">基本信息</view>
      <view class="readonly-row">
        <text class="label">账号</text>
        <text class="value">{{ me.account }}</text>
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
      <view class="attendance-row"><text class="label">签到时间</text><text class="value">{{ attendanceTime(attendance && attendance.check_in_at) || '尚未签到' }}</text></view>
      <view class="attendance-row"><text class="label">签退时间</text><text class="value">{{ attendanceTime(attendance && attendance.check_out_at) || '尚未签退' }}</text></view>
      <view class="attendance-actions">
        <button class="attendance-button" :disabled="attendanceLoading || !!(attendance && attendance.check_in_at)" @tap="checkIn">签到</button>
        <button class="attendance-button dark" :disabled="attendanceLoading || !(attendance && attendance.check_in_at) || !!(attendance && attendance.check_out_at)" @tap="checkOut">签退</button>
      </view>
    </view>

    <view v-if="me.role === 'employee'" class="section">
      <view class="section-title">产线信息</view>
      <picker mode="selector" :range="normalizedLines" range-key="displayName" :value="lineIndex" @change="selectLine">
        <view class="picker-row">
          <text class="label">所属产线</text>
          <text class="value">{{ selectedLineName }}</text>
        </view>
      </picker>
      <picker mode="selector" :range="workstationOptions" range-key="displayName" :value="workstationIndex" @change="selectWorkstation">
        <view class="picker-row">
          <text class="label">默认工位</text>
          <text class="value">{{ selectedWorkstationName }}</text>
        </view>
      </picker>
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
import { checkInToBackend, checkOutFromBackend, getBackendLines, getBackendWorkstations, getCurrentBackendAttendance, updateMyBackendProfile } from '../../api/agentback'
import { getCurrentUser, setBackendUser } from '../../store/userStore'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
const me = ref(getCurrentUser())
const saving = ref(false)
const attendance = ref(null)
const attendanceLoading = ref(false)
const lines = ref([])
const workstations = ref([])
const canConfigureCheckin = computed(() => !!(
  me.value && ['admin', 'administrator', 'system_admin', 'manager'].includes(me.value.role)
))
const form = reactive({
  name: '',
  phone: '',
  password: '',
  lineId: null,
  workstationId: null
})

function lineDisplayName(line) {
  if (!line) return '请选择产线'
  const code = String(line.code || '').replace(/^LINE-/i, '')
  return line.name || (code ? code + '产线' : '未命名产线')
}

const normalizedLines = computed(() => lines.value.map((line) => ({
  ...line,
  displayName: lineDisplayName(line)
})))
const lineIndex = computed(() => {
  const index = normalizedLines.value.findIndex((line) => Number(line.id) === Number(form.lineId))
  return index >= 0 ? index : 0
})
const selectedLineName = computed(() => {
  const line = normalizedLines.value.find((item) => Number(item.id) === Number(form.lineId))
  return line ? line.displayName : '请选择产线'
})
const workstationOptions = computed(() => [
  { id: null, displayName: '未绑定' },
  ...workstations.value
    .filter((item) => Number(item.line_id) === Number(form.lineId))
    .map((item) => ({ ...item, displayName: item.name || item.code || '未命名工位' }))
])
const workstationIndex = computed(() => {
  const index = workstationOptions.value.findIndex((item) => Number(item.id) === Number(form.workstationId))
  return index >= 0 ? index : 0
})
const selectedWorkstationName = computed(() => workstationOptions.value[workstationIndex.value].displayName)
const attendanceDate = computed(() => {
  const date = new Date()
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`
})

function syncForm() {
  me.value = getCurrentUser()
  form.name = me.value ? (me.value.name || me.value.account || '') : ''
  form.phone = me.value ? (me.value.phone || '') : ''
  form.password = ''
  form.lineId = me.value ? (me.value.lineId || null) : null
  form.workstationId = me.value ? (me.value.workstationId || null) : null
}

async function loadProductionOptions() {
  if (!me.value || me.value.role !== 'employee') return
  try {
    const [lineRows, workstationRows] = await Promise.all([
      getBackendLines(),
      getBackendWorkstations()
    ])
    lines.value = Array.isArray(lineRows) ? lineRows : []
    workstations.value = Array.isArray(workstationRows) ? workstationRows : []
  } catch (error) {
    uni.showToast({ title: error.message || '产线信息加载失败', icon: 'none' })
  }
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

function selectLine(event) {
  const line = normalizedLines.value[Number(event.detail.value)]
  if (!line) return
  form.lineId = line.id
  const workstation = workstations.value.find((item) => Number(item.id) === Number(form.workstationId))
  if (!workstation || Number(workstation.line_id) !== Number(line.id)) form.workstationId = null
}

function selectWorkstation(event) {
  const workstation = workstationOptions.value[Number(event.detail.value)]
  form.workstationId = workstation && workstation.id != null ? workstation.id : null
}

onShow(async () => {
  syncForm()
  await Promise.all([loadProductionOptions(), loadAttendance()])
})

async function save() {
  const name = form.name.trim()
  const phone = form.phone.trim()
  const password = form.password
  if (!name) return uni.showToast({ title: '请输入姓名', icon: 'none' })
  if (!/^1\d{10}$/.test(phone)) return uni.showToast({ title: '请输入正确的11位手机号', icon: 'none' })
  if (password && password.length < 6) return uni.showToast({ title: '密码至少6位', icon: 'none' })
  if (me.value.role === 'employee' && form.lineId == null) {
    return uni.showToast({ title: '请选择所属产线', icon: 'none' })
  }

  saving.value = true
  try {
    const person = await updateMyBackendProfile({
      name,
      phone,
      ...(me.value.role === 'employee' ? {
        line_id: form.lineId,
        default_workstation_id: form.workstationId
      } : {}),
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
.page { min-height: 100vh; box-sizing: border-box; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); background: #f5f6f8; }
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
.readonly-row, .picker-row { display: flex; align-items: center; justify-content: space-between; height: 76rpx; margin-bottom: 12rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; }
.picker-row::after { content: '›'; margin-left: 14rpx; color: #8c959f; font-size: 34rpx; }
.label, .input { color: #1f2329; font-size: 26rpx; }
.value { flex: 1; max-width: 65%; overflow: hidden; color: #8c959f; font-size: 26rpx; text-align: right; text-overflow: ellipsis; white-space: nowrap; }
.input { width: 100%; height: 76rpx; margin-bottom: 12rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; }
.input:last-child { margin-bottom: 0; }
.primary { width: 100%; height: 76rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 27rpx; }
.primary::after { border: 0; }
.primary[disabled] { opacity: .45; }
</style>
