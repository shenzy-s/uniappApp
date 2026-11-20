<template>
  <view class="page" v-if="canAccess">
    <view class="section">
      <view class="section-title">基础信息</view>
      <input class="input" v-model="form.name" placeholder="姓名" @blur="saveName" @confirm="saveName" />
      <picker :range="roleLabels" :disabled="!canManageRoles" @change="onRoleChange">
        <view class="picker">角色：{{ roleLabels[roleIndex] || '请选择' }}<text>›</text></view>
      </picker>
    </view>

    <view class="section">
      <view class="section-title">岗位分配</view>
      <view class="input fixed-field">部门：{{ departmentDisplay }}</view>
      <picker v-if="isEmployeeRole" :range="lineLabels" @change="onLineChange">
        <view class="picker">产线：{{ lineLabels[lineIndex] || '请选择产线' }}<text>›</text></view>
      </picker>
      <picker v-if="isEmployeeRole" :range="shiftLabels" :disabled="!shiftLabels.length" @change="onShiftChange">
        <view class="picker">班组：{{ shiftLabels[shiftIndex] || (shiftLabels.length ? '请选择班组' : '请先设置班次') }}<text>›</text></view>
      </picker>
      <picker v-if="isEmployeeRole" :range="workstationLabels" @change="onWorkstationChange">
        <view class="picker">工位：{{ workstationLabels[workstationIndex] || '请选择工位' }}<text>›</text></view>
      </picker>
      <input class="input" type="digit" v-model="form.workHourPrice" placeholder="工时单价" />
    </view>

    <button class="primary" :disabled="saving" @tap="save">{{ saving ? '正在保存' : (isEditing ? '保存资料' : '新增人员') }}</button>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { createBackendTestPerson, getManagementOverview, getBackendShifts, updateBackendPerson } from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'manager', 'system_admin'].includes(user.role)))
const personId = ref(null)
const lines = ref([])
const workstations = ref([])
const departments = ref([])
const shifts = ref([])
const roleValues = ['employee', 'manager', 'system_admin']
const roleLabels = ['员工', '管理员', '系统管理员']
const roleIndex = ref(0)
const lineIndex = ref(-1)
const shiftIndex = ref(-1)
const saving = ref(false)
const savingName = ref(false)
const savedName = ref('')
const form = ref({ name: '', teamName: '', shiftId: null, workstationName: '', workHourPrice: '' })

const isEditing = computed(() => personId.value != null)
const canManageRoles = computed(() => !!(user && user.role === 'admin'))
const isEmployeeRole = computed(() => roleValues[roleIndex.value] === 'employee')

function formatWorkHourPrice(value) {
  if (value == null || value === '') return ''
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(1) : ''
}
function normalizedLineCode(item) {
  const code = String(item && item.code || '').trim().toUpperCase().replace(/^LINE-/, '')
  return ({ L1: 'A', L2: 'B', L3: 'C' })[code] || code
}
const availableLines = computed(() => lines.value.filter((item) => ['A', 'B', 'C'].includes(normalizedLineCode(item))))
const availableDepartments = computed(() => departments.value.filter((item) => item.name === '组装车间'))
const departmentDisplay = computed(() => availableDepartments.value[0]?.name || '组装车间')
const lineLabels = computed(() => availableLines.value.map((item) => `${normalizedLineCode(item)}产线`))
const shiftLabels = computed(() => shifts.value.map((item) => item.name).filter(Boolean))
const selectedLine = computed(() => availableLines.value[lineIndex.value] || null)
function compareWorkstationCode(left, right) {
  return String(left.code || '').localeCompare(String(right.code || ''), undefined, { numeric: true, sensitivity: 'base' })
    || Number(left.id || 0) - Number(right.id || 0)
}
function workstationLabel(item) {
  return `${item.code || '未填写编码'} · ${item.name || '未填写名称'} · ${item.process_name || '未填写工序'}`
}
const availableWorkstations = computed(() => workstations.value
  .filter((item) => selectedLine.value && Number(item.line_id) === Number(selectedLine.value.id))
  .sort(compareWorkstationCode))
const workstationLabels = computed(() => availableWorkstations.value.map(workstationLabel))
const workstationIndex = ref(-1)

onLoad(async (options) => {
  if (!canAccess.value) return uni.navigateBack()
  personId.value = options && options.person_id ? Number(options.person_id) : null
  await loadData()
})

async function loadData() {
  try {
    const [overview, shiftRows] = await Promise.all([getManagementOverview(), getBackendShifts()])
    departments.value = overview.departments || []
    lines.value = overview.lines || []
    workstations.value = overview.workstations || []
    shifts.value = (shiftRows || overview.shifts || []).filter((item) => item && item.name)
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
    teamName: '',
    shiftId: person.default_shift_id || null,
    workstationName: person.workstation_name || '',
    workHourPrice: formatWorkHourPrice(person.work_hour_price)
  }
  savedName.value = form.value.name
  roleIndex.value = Math.max(roleValues.indexOf(person.role), 0)
  shiftIndex.value = shifts.value.findIndex((item) => Number(item.id) === Number(person.default_shift_id))
  if (shiftIndex.value < 0 && person.team_name) {
    shiftIndex.value = shifts.value.findIndex((item) => String(item.name) === String(person.team_name))
  }
  form.value.teamName = shiftLabels.value[shiftIndex.value] || ''
  form.value.shiftId = shifts.value[shiftIndex.value]?.id || null
  lineIndex.value = availableLines.value.findIndex((item) => Number(item.id) === Number(person.line_id))
  workstationIndex.value = availableWorkstations.value.findIndex((item) => String(item.name) === String(person.workstation_name) || String(item.code) === String(person.workstation_name))
}

function onRoleChange(event) {
  if (canManageRoles.value) {
    roleIndex.value = Number(event.detail.value)
    if (!isEmployeeRole.value) {
      lineIndex.value = -1
      form.value.teamName = ''
      form.value.shiftId = null
      shiftIndex.value = -1
      form.value.workstationName = ''
      workstationIndex.value = -1
    }
  }
}
function onLineChange(event) {
  lineIndex.value = Number(event.detail.value)
  workstationIndex.value = -1
}
function onShiftChange(event) {
  shiftIndex.value = Number(event.detail.value)
  const shift = shifts.value[shiftIndex.value]
  form.value.teamName = shift?.name || ''
  form.value.shiftId = shift?.id || null
}
function onWorkstationChange(event) {
  workstationIndex.value = Number(event.detail.value)
  form.value.workstationName = availableWorkstations.value[workstationIndex.value]?.name || ''
}

async function saveName() {
  if (!isEditing.value || savingName.value) return
  const name = String(form.value.name || '').trim()
  if (!name) {
    form.value.name = savedName.value
    return uni.showToast({ title: '姓名不能为空', icon: 'none' })
  }
  if (name === savedName.value) return
  savingName.value = true
  try {
    await updateBackendPerson(personId.value, { name })
    savedName.value = name
    form.value.name = name
    uni.showToast({ title: '姓名已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '姓名保存失败', icon: 'none' })
  } finally {
    savingName.value = false
  }
}

function assignmentPayload() {
  const line = selectedLine.value
  if (isEmployeeRole.value && !line) return null
  const department = availableDepartments.value[0]
  const payload = {
    name: String(form.value.name || '').trim(),
    department_id: department ? department.id : null,
    line_id: line ? line.id : null,
    team_name: isEmployeeRole.value ? (form.value.teamName.trim() || null) : null,
    default_shift_id: isEmployeeRole.value ? (form.value.shiftId || null) : null,
    workstation_name: isEmployeeRole.value ? (form.value.workstationName.trim() || null) : null,
    default_workstation_id: isEmployeeRole.value ? (availableWorkstations.value[workstationIndex.value]?.id || null) : null,
    work_hour_price: form.value.workHourPrice === '' ? null : Number(form.value.workHourPrice)
  }
  if (canManageRoles.value || !isEditing.value) payload.role = roleValues[roleIndex.value]
  return payload
}

async function save() {
  if (!availableDepartments.value.length) {
    return uni.showToast({ title: '未找到组装车间部门配置', icon: 'none' })
  }
  if (isEmployeeRole.value && !form.value.shiftId) {
    return uni.showToast({ title: shifts.value.length ? '请选择班组' : '请先在班次结算设置中配置班次', icon: 'none' })
  }
  const payload = assignmentPayload()
  if (!payload || !payload.name) {
    return uni.showToast({ title: isEmployeeRole.value ? '请填写姓名并选择产线、班组' : '请填写姓名', icon: 'none' })
  }
  saving.value = true
  try {
    if (isEditing.value) {
      await updateBackendPerson(personId.value, payload)
    } else {
      const created = await createBackendTestPerson({ name: form.value.name.trim(), ...payload })
      personId.value = created.id
      savedName.value = payload.name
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
.page { min-height: 100vh; box-sizing: border-box; padding: 24rpx 20rpx 48rpx; background: #f5f6f8; }
.head { margin: 4rpx 4rpx 20rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.section { margin-bottom: 18rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.input, .picker { height: 76rpx; margin-bottom: 12rpx; padding: 0 20rpx; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 26rpx; }
.fixed-field { display: flex; align-items: center; }
.picker { display: flex; align-items: center; justify-content: space-between; }
.picker text { color: #aab1ba; font-size: 34rpx; }
.primary { width: 100%; height: 76rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; background: #1f2329; color: #fff; font-size: 27rpx; }
.primary::after { border: 0; }
.primary[disabled] { opacity: .45; }
</style>
