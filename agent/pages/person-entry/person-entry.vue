<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view class="title">{{ isEditing ? '编辑人员资料' : '录入人员' }}</view>
      <view class="sub">设置人员角色、部门、班组、产线、工位和工资系数</view>
    </view>

    <view class="section">
      <view class="section-title">基础信息</view>
      <input class="input" v-model="form.name" :disabled="isEditing" placeholder="姓名" />
      <picker :range="roleLabels" :disabled="!canManageRoles" @change="onRoleChange">
        <view class="picker">角色：{{ roleLabels[roleIndex] || '请选择' }}<text>›</text></view>
      </picker>
    </view>

    <view class="section">
      <view class="section-title">岗位分配</view>
      <picker :range="departmentLabels" @change="onDepartmentChange">
        <view class="picker">部门：{{ departmentLabels[departmentIndex] || '未分配部门' }}<text>›</text></view>
      </picker>
      <picker v-if="isEmployeeRole" :range="lineLabels" @change="onLineChange">
        <view class="picker">产线：{{ lineLabels[lineIndex] || '请选择产线' }}<text>›</text></view>
      </picker>
      <picker :range="shiftLabels" @change="onShiftChange">
        <view class="picker">默认班次：{{ shiftLabels[shiftIndex] || '不指定' }}<text>›</text></view>
      </picker>
      <input v-if="isEmployeeRole" class="input" v-model="form.teamName" placeholder="班组（自由填写）" />
      <input v-if="isEmployeeRole" class="input" v-model="form.workstationName" placeholder="工位（自由填写）" />
      <picker v-if="false" :range="[]" @change="onWorkstationChange">
        <view class="picker">默认工位：{{ workstationLabels[workstationIndex] || '不指定' }}<text>›</text></view>
      </picker>
    </view>

    <view class="section">
      <view class="section-title">工资系数设置</view>
      <input class="input" v-model="form.defaultCoefficient" type="digit" placeholder="默认工资系数" />
      <input class="input" v-model="form.todayCoefficient" type="digit" placeholder="今日工资系数（留空使用默认）" />
      <view class="switch-row">
        <view>
          <view class="switch-title">参与计薪</view>
          <view class="switch-sub">关闭后人员不参与工资计算</view>
        </view>
        <switch :checked="form.payEligible" color="#1f2329" @change="onPayEligibleChange" />
      </view>
    </view>

    <button class="primary" :disabled="saving" @tap="save">{{ saving ? '正在保存' : (isEditing ? '保存修改' : '新增人员') }}</button>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { createBackendTestPerson, getManagementOverview, updateBackendPerson } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && (user.role === 'admin' || user.role === 'manager')))
const personId = ref(null)
const lines = ref([])
const departments = ref([])
const shifts = ref([])
const roleValues = ['employee', 'manager', 'system_admin']
const roleLabels = ['员工', '管理员', '系统管理员']
const roleIndex = ref(0)
const departmentIndex = ref(0)
const lineIndex = ref(-1)
const shiftIndex = ref(0)
const workstationIndex = ref(0)
const saving = ref(false)
const form = ref({ name: '', teamName: '', workstationName: '', defaultCoefficient: '1', todayCoefficient: '', payEligible: true })

const isEditing = computed(() => personId.value != null)
const canManageRoles = computed(() => !!(user && user.role === 'admin'))
const isEmployeeRole = computed(() => roleValues[roleIndex.value] === 'employee')
const availableLines = computed(() => lines.value.filter((item) => ['A', 'B', 'C'].includes(String(item.code || '').trim().toUpperCase())))
const availableDepartments = computed(() => departments.value.filter((item) => item.name === '组装车间'))
const lineLabels = computed(() => availableLines.value.map((item) => item.code + ' ' + item.name))
const departmentLabels = computed(() => ['未分配部门'].concat(availableDepartments.value.map((item) => item.name)))
const shiftLabels = computed(() => ['不指定'].concat(shifts.value.map((item) => item.name)))
const selectedLine = computed(() => availableLines.value[lineIndex.value] || null)
const workstationLabels = computed(() => [])

onLoad(async (options) => {
  if (!canAccess.value) return uni.navigateBack()
  personId.value = options && options.person_id ? Number(options.person_id) : null
  await loadData()
})

async function loadData() {
  try {
    const overview = await getManagementOverview()
    departments.value = overview.departments || []
    lines.value = overview.lines || []
    shifts.value = overview.shifts || []
    if (isEditing.value) fillPerson((overview.people || []).find((item) => Number(item.id) === personId.value))
  } catch (error) {
    uni.showToast({ title: error.message || '人员资料加载失败', icon: 'none' })
  }
}

function fillPerson(person) {
  if (!person) {
    uni.showToast({ title: '未找到该人员', icon: 'none' })
    return uni.navigateBack()
  }
  form.value = {
    name: person.name || '',
    teamName: person.team_name || '',
    workstationName: person.workstation_name || '',
    defaultCoefficient: person.default_coefficient == null ? '1' : String(person.default_coefficient),
    todayCoefficient: person.today_coefficient == null ? '' : String(person.today_coefficient),
    payEligible: person.pay_eligible !== false
  }
  roleIndex.value = Math.max(roleValues.indexOf(person.role), 0)
  departmentIndex.value = Math.max(availableDepartments.value.findIndex((item) => Number(item.id) === Number(person.department_id)) + 1, 0)
  lineIndex.value = availableLines.value.findIndex((item) => Number(item.id) === Number(person.line_id))
  shiftIndex.value = Math.max(shifts.value.findIndex((item) => Number(item.id) === Number(person.default_shift_id)) + 1, 0)
}

function onRoleChange(event) {
  if (canManageRoles.value) {
    roleIndex.value = Number(event.detail.value)
    if (!isEmployeeRole.value) {
      lineIndex.value = -1
      form.value.teamName = ''
      form.value.workstationName = ''
    }
  }
}
function onDepartmentChange(event) { departmentIndex.value = Number(event.detail.value) }
function onShiftChange(event) { shiftIndex.value = Number(event.detail.value) }
function onPayEligibleChange(event) { form.value.payEligible = !!event.detail.value }
function onLineChange(event) {
  lineIndex.value = Number(event.detail.value)
}

function readNonNegativeNumber(value) {
  const text = String(value == null ? '' : value).trim()
  if (!text) return null
  const number = Number(text)
  return Number.isFinite(number) && number >= 0 ? number : undefined
}

function assignmentPayload() {
  const line = selectedLine.value
  const defaultCoefficient = readNonNegativeNumber(form.value.defaultCoefficient)
  const todayCoefficient = readNonNegativeNumber(form.value.todayCoefficient)
  if (defaultCoefficient === undefined || defaultCoefficient === null || todayCoefficient === undefined) return null
  if (isEmployeeRole.value && !line) return null
  const shift = shifts.value[shiftIndex.value - 1]
  const department = availableDepartments.value[departmentIndex.value - 1]
  const payload = {
    department_id: department ? department.id : null,
    line_id: line ? line.id : null,
    team_name: isEmployeeRole.value ? (form.value.teamName.trim() || null) : null,
    workstation_name: isEmployeeRole.value ? (form.value.workstationName.trim() || null) : null,
    default_shift_id: shift ? shift.id : null,
    default_workstation_id: null,
    default_coefficient: defaultCoefficient,
    today_coefficient: todayCoefficient,
    pay_eligible: form.value.payEligible
  }
  if (canManageRoles.value || !isEditing.value) payload.role = roleValues[roleIndex.value]
  return payload
}

async function save() {
  const payload = assignmentPayload()
  if (!payload || (!isEditing.value && !form.value.name.trim())) {
    return uni.showToast({ title: isEmployeeRole.value ? '请填写姓名、产线和有效工资系数' : '请填写姓名和有效工资系数', icon: 'none' })
  }
  saving.value = true
  try {
    if (isEditing.value) {
      await updateBackendPerson(personId.value, payload)
    } else {
      const created = await createBackendTestPerson({ name: form.value.name.trim(), ...payload })
      if (!form.value.payEligible) await updateBackendPerson(created.id, { pay_eligible: false })
    }
    uni.showToast({ title: isEditing.value ? '人员资料已更新' : '人员已新增', icon: 'success' })
    setTimeout(() => uni.navigateBack(), 500)
  } catch (error) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); background: #f5f6f8; }
.head { margin: 4rpx 4rpx 20rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.section { margin-bottom: 18rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.input, .picker { height: 76rpx; margin-bottom: 12rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 26rpx; }
.picker { display: flex; align-items: center; justify-content: space-between; }
.picker text { color: #aab1ba; font-size: 34rpx; }
.switch-row { display: flex; align-items: center; justify-content: space-between; min-height: 80rpx; padding: 0 4rpx; }
.switch-title { color: #1f2329; font-size: 26rpx; }
.switch-sub { margin-top: 6rpx; color: #8c959f; font-size: 21rpx; }
.primary { width: 100%; height: 76rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 27rpx; }
.primary::after { border: 0; }
.primary[disabled] { opacity: .45; }
</style>
