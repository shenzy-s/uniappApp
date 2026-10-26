<template>
  <view class="settings-page" v-if="canAccess">
    <view class="page-head wage-head">
      <view>
        <view class="page-title">工资系数管理</view>
        <view class="page-sub">与 Web 端共用人员系数和班次结算数据</view>
      </view>
      <picker :range="shiftLabels" @change="onShiftChange">
        <view class="shift-picker">{{ shiftLabel }} <text class="picker-arrow">›</text></view>
      </picker>
    </view>

    <view class="rule">工资由后端按当前班次产量、产品计件单价和有效系数统一结算。</view>
    <view v-if="!wageUsers.length" class="empty">暂无可管理的员工</view>

    <view class="employee-card" v-for="u in wageUsers" :key="u.id">
      <view class="employee-head">
        <image v-if="u.avatar" class="employee-avatar" :src="u.avatar" mode="aspectFill"></image>
        <view v-else class="employee-avatar avatar-text">{{ u.name.slice(0, 1) }}</view>
        <view class="employee-info">
          <view class="employee-name">{{ u.name }}</view>
          <view class="employee-meta">{{ lineName(u.line_id) }} · {{ coefficientStatus(u) }}</view>
        </view>
      </view>

      <view class="field-row">
        <view class="field-box">
          <text class="field-label">默认系数</text>
          <input
            class="field-input"
            :value="formatDecimal(u.default_coefficient == null ? 1 : u.default_coefficient)"
            disabled
          />
        </view>
        <view class="field-box">
          <text class="field-label">出勤系数</text>
          <input class="field-input" v-model="getDraft(u).today" type="digit" placeholder="默认 1.0" />
        </view>
      </view>

      <view class="salary-row">
        <text class="salary-label">工资</text>
        <text class="salary-value">{{ wageAmount(u) }}</text>
        <text class="salary-note">{{ shiftLabel }}结算</text>
        <view class="save-btn" @tap="save(u)">保存</view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, reactive, onMounted } from 'vue'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import {
  getBackendBootstrap,
  getBackendPeople,
  getBackendPeopleCoefficients,
  getBackendWorkerWageReport,
  updateBackendPersonCoefficients
} from '../../api/agentback'

initUserStore()

const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'manager', 'system_admin', 'planner'].includes(user.role)))
const allUsers = ref([])
const lines = ref([])
const shifts = ref([])
const shiftIndex = ref(0)
const settlements = ref({})
const drafts = reactive({})

const shiftLabel = computed(() => (shifts.value[shiftIndex.value] || {}).name || '当前班次')
const shiftLabels = computed(() => shifts.value.map((item) => item.name))
const currentShift = computed(() => shifts.value[shiftIndex.value] || null)
const wageUsers = computed(() => allUsers.value.filter((item) => item.role === 'employee'))

onMounted(async () => {
  if (!canAccess.value) return uni.navigateBack()
  await loadBackendData()
})

async function loadBackendData() {
  try {
    const [people, bootstrap, coefficientReport] = await Promise.all([
      getBackendPeople(),
      getBackendBootstrap(),
      getBackendPeopleCoefficients()
    ])
    const attendedIds = new Set(
      (coefficientReport.records || []).map((item) => Number(item.person_id))
    )
    allUsers.value = (people || []).filter((item) => attendedIds.has(Number(item.id)))
    lines.value = bootstrap.lines || []
    shifts.value = bootstrap.shifts || []
    await refreshSettlement()
  } catch (e) {
    uni.showToast({ title: e.message || '无法加载后端工资数据', icon: 'none' })
  }
}

function getDraft(employee) {
  if (!drafts[employee.id]) drafts[employee.id] = { today: '' }
  const draft = drafts[employee.id]
  if (!draft.initialized) {
    draft.today = employee.today_coefficient == null
      ? ''
      : Number(employee.today_coefficient).toFixed(1)
    draft.initialized = true
  }
  return draft
}

function numberOrNull(value) {
  const text = String(value == null ? '' : value).trim()
  if (text === '') return null
  const result = Number(text)
  return Number.isFinite(result) && result >= 0 ? Math.round(result * 10) / 10 : undefined
}

function draftCoefficient(employee) {
  const draft = getDraft(employee)
  const today = numberOrNull(draft.today)
  if (today !== null && today !== undefined) return today
  const fallback = Number(employee.default_coefficient)
  return Number.isFinite(fallback) && fallback >= 0 ? fallback : 1
}

function coefficientStatus(employee) {
  const coefficient = draftCoefficient(employee)
  return coefficient == null || coefficient <= 0 ? '不参与计算' : '有效系数 ' + formatDecimal(coefficient)
}

function formatDecimal(value) {
  const number = Number(value || 0)
  return Number.isFinite(number) ? number.toFixed(1) : '0.0'
}

function lineName(lineId) {
  const line = lines.value.find((item) => item.id === lineId)
  return line ? line.name : '未分配'
}

function wageAmount(employee) {
  const result = settlements.value[employee.id]
  if (result) return Number(result.calculated_amount).toFixed(2) + ' 元'
  return coefficientStatus(employee) === '不参与计算' ? '不参与计算' : '待后端结算'
}

async function refreshSettlement() {
  if (!currentShift.value) {
    settlements.value = {}
    return
  }
  const report = await getBackendWorkerWageReport()
  const selected = {}
  ;(report.rows || [])
    .filter((item) => (
      item.settled === true
      && Number(item.shift_id) === Number(currentShift.value.id)
    ))
    .forEach((item) => {
      const personId = Number(item.person_id)
      if (!selected[personId]) selected[personId] = { calculated_amount: 0 }
      selected[personId].calculated_amount += Number(item.calculated_amount || 0)
    })
  settlements.value = selected
}

async function onShiftChange(e) {
  shiftIndex.value = Number(e.detail.value)
  try {
    await refreshSettlement()
  } catch (err) {
    uni.showToast({ title: err.message || '班次结算读取失败', icon: 'none' })
  }
}

async function save(employee) {
  const draft = getDraft(employee)
  const today = numberOrNull(draft.today)
  if (today === undefined) {
    return uni.showToast({ title: '工资系数应为不小于 0 的数字', icon: 'none' })
  }
  try {
    const currentToday = employee.today_coefficient == null
      ? null
      : Number(employee.today_coefficient)
    const changes = {}
    if (today !== currentToday) changes.todayCoefficient = today
    if (!Object.keys(changes).length) {
      return uni.showToast({ title: '系数未修改', icon: 'none' })
    }
    await updateBackendPersonCoefficients(employee.id, changes)
    if (Object.prototype.hasOwnProperty.call(changes, 'todayCoefficient')) {
      employee.today_coefficient = today
    }
    uni.showToast({ title: '工资系数已保存', icon: 'success' })
  } catch (e) {
    uni.showToast({ title: e.message || '工资系数保存失败', icon: 'none' })
  }
}
</script>

<style>
.settings-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 28rpx 20rpx 56rpx;
  background: #f7f8fa;
}

.page-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 8rpx 4rpx 24rpx;
}

.page-title {
  color: #1f2329;
  font-size: 36rpx;
  font-weight: 700;
}

.page-sub {
  max-width: 480rpx;
  margin-top: 10rpx;
  color: #9aa0a6;
  font-size: 22rpx;
  line-height: 1.45;
}

.shift-picker {
  min-width: 116rpx;
  height: 58rpx;
  padding: 0 14rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10rpx;
  background: #f1f3f5;
  color: #333333;
  font-size: 23rpx;
}

.picker-arrow {
  margin-left: 8rpx;
  color: #9aa0a6;
  font-size: 28rpx;
}

.rule {
  padding: 16rpx;
  border-radius: 10rpx;
  background: #ffffff;
  color: #7b838d;
  font-size: 22rpx;
  line-height: 1.5;
}

.empty {
  padding: 56rpx 0;
  color: #9aa0a6;
  font-size: 25rpx;
  text-align: center;
}

.employee-card {
  margin-top: 16rpx;
  padding: 20rpx 16rpx 16rpx;
  border-radius: 12rpx;
  background: #ffffff;
}

.employee-head {
  display: flex;
  align-items: center;
}

.employee-avatar {
  width: 56rpx;
  height: 56rpx;
  flex-shrink: 0;
  border-radius: 50%;
  background: #eef2ff;
}

.avatar-text {
  display: flex;
  align-items: center;
  justify-content: center;
  color: #4d6bfe;
  font-size: 24rpx;
  font-weight: 600;
}

.employee-info {
  min-width: 0;
  margin-left: 14rpx;
}

.employee-name {
  color: #333333;
  font-size: 27rpx;
  font-weight: 600;
}

.employee-meta {
  margin-top: 5rpx;
  color: #9aa0a6;
  font-size: 21rpx;
}

.field-row {
  display: flex;
  gap: 10rpx;
  margin-top: 16rpx;
}

.field-box {
  display: flex;
  align-items: center;
  min-width: 0;
  height: 64rpx;
  flex: 1;
  padding: 0 12rpx;
  box-sizing: border-box;
  border-radius: 10rpx;
  background: #f7f8fa;
}

.field-label {
  color: #9aa0a6;
  font-size: 21rpx;
  white-space: nowrap;
}

.field-input {
  width: 0;
  min-width: 0;
  flex: 1;
  margin-left: 8rpx;
  color: #333333;
  font-size: 24rpx;
  text-align: right;
}

.salary-row {
  display: flex;
  align-items: center;
  min-height: 64rpx;
  margin-top: 10rpx;
  padding: 0 12rpx;
  box-sizing: border-box;
  background: #f7f8fa;
  border-radius: 10rpx;
}

.salary-label {
  color: #9aa0a6;
  font-size: 22rpx;
}

.salary-value {
  margin-left: 18rpx;
  color: #1f2329;
  font-size: 25rpx;
  font-weight: 600;
}

.salary-note {
  flex: 1;
  margin-left: 10rpx;
  color: #b0b5bd;
  font-size: 20rpx;
}

.save-btn {
  width: 86rpx;
  height: 58rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: 10rpx;
  background: #1f2329;
  color: #ffffff;
  font-size: 22rpx;
}
</style>
