<template>
  <view class="users-page">
    <!-- 当前用户信息 -->
    <view class="me-card">
      <image v-if="me && me.avatar" class="me-avatar me-avatar-image" :src="me.avatar" mode="aspectFill"></image>
      <view v-else class="me-avatar">{{ me ? me.account.slice(0, 1) : '?' }}</view>
      <view class="me-info">
        <view class="me-name">{{ me ? me.account : '未登录' }}</view>
        <view class="me-meta">{{ me ? roleLabel(me.role) : '' }} · {{ me && me.departmentName ? me.departmentName : '未分配部门' }}</view>
      </view>
      <view class="me-status" :class="'st-' + (me ? me.status : '')">{{ me ? statusLabel(me.status) : '' }}</view>
    </view>

    <!-- 人员列表 -->
    <view class="card">
      <view class="card-title-row">
        <view class="card-title">人员管理（共{{ roleFilteredUsers.length }}人）</view>
        <view
          v-if="canConfigureInactivity"
          class="settings-entry"
          role="button"
          aria-label="系统设置"
          @tap="goInactivitySettings"
        >⚙</view>
        <picker
          v-if="canConfigureInactivity"
          class="role-filter-picker"
          :range="roleFilterLabels"
          :value="roleFilterIndex"
          @change="onRoleFilterChange"
        >
          <view class="role-filter">{{ roleFilterLabels[roleFilterIndex] }} <text>⌄</text></view>
        </picker>
        <view v-if="canConfigureInactivity" class="show-all-toggle">
          <text>查看全部人员</text>
          <switch :checked="showAllUsers" color="#1f2329" @change="onShowAllChange" />
        </view>
      </view>

      <view v-if="loading" class="empty">正在加载人员数据...</view>
      <view v-else-if="loadError" class="empty error-text">{{ loadError }}</view>
      <view v-else-if="!roleFilteredUsers.length" class="empty">暂无人员数据</view>

      <view class="user-row" v-for="u in pagedUsers" :key="u.id">
        <image v-if="u.avatar" class="user-avatar user-avatar-image" :src="u.avatar" mode="aspectFill"></image>
        <view v-else class="user-avatar">{{ u.account.slice(0, 1) }}</view>
        <view class="user-info">
          <view class="user-name">
            {{ u.account }}
            <text v-if="u.id === backendMeId" class="self-tag">我</text>
          </view>
          <view class="user-meta">{{ roleLabel(u.role) }} · {{ u.departmentName || '未分配部门' }}{{ u.leader ? ' · 上级' + u.leader : '' }}</view>
          <view v-if="u.role === 'employee'" class="user-meta">
            {{ u.teamName || '未分配班组' }} · {{ u.line ? lineLabel(u.line) : '未分配产线' }} · {{ u.workstationName || '未绑定工位' }}
          </view>
          <view class="user-meta" v-if="u.phone">手机 {{ u.phone }}</view>
        </view>
        <view class="status-badge" :class="'st-' + u.status">{{ statusLabel(u.status) }}</view>

        <view class="user-actions">
          <view v-if="canManageBackend(u)" class="act-btn plain" @tap="editUser(u)">编辑资料</view>
          <view v-if="u.status === 'pending' && canApprove(u)" class="act-btn ok" @tap="approve(u)">审核通过</view>
          <view v-if="u.status === 'disabled' && canRestore(u)" class="act-btn ok" @tap="setStatus(u, 'normal')">恢复正常</view>
          <view v-if="u.status === 'cancelled' && canManageBackend(u)" class="act-btn ok" @tap="setStatus(u, 'normal')">恢复正常</view>
           <view v-if="u.status === 'normal' && canManageBackend(u) && u.role !== 'admin'" class="act-btn warn" @tap="setStatus(u, 'disabled')">停用</view>
          <view v-if="u.status !== 'cancelled' && canManageBackend(u)" class="act-btn delete" @tap="cancelUser(u)">注销</view>
          <view v-if="canPromoteBackend(u) && u.role === 'manager'" class="act-btn plain" @tap="setRole(u, 'employee')">设为员工</view>
          <view v-if="canPromoteBackend(u) && u.role === 'employee'" class="act-btn plain" @tap="setRole(u, 'manager')">设为管理员</view>
        </view>

      </view>
      <scroll-view v-if="roleFilteredUsers.length" class="pagination-scroll" scroll-x>
        <view class="pagination">
          <picker :range="personPageSizeLabels" :value="personPageSizeIndex" @change="onPersonPageSizeChange">
            <view class="page-size-picker">{{ personPageSize }}条/页 <text>⌄</text></view>
          </picker>
          <button class="page-nav" :disabled="personPage <= 1" @tap="goPersonPage(personPage - 1)">‹</button>
          <text class="page-summary">第 {{ personPage }} 页 / 共 {{ personTotalPages }} 页</text>
          <input class="page-input" type="number" v-model="personPageInput" confirm-type="done" @confirm="jumpPersonPage" />
          <button class="page-jump" @tap="jumpPersonPage">跳转</button>
          <button class="page-nav" :disabled="personPage >= personTotalPages" @tap="goPersonPage(personPage + 1)">›</button>
        </view>
      </scroll-view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import {
  getCurrentUser,
  initUserStore,
  roleLabel,
  statusLabel,
  lineLabel,
  syncRegisteredUserFromBackend
} from '../../store/userStore'
import {
  ensureBackendPerson,
  getManagementOverview,
  updateBackendPerson,
  deleteBackendPerson
} from '../../api/agentback'

initUserStore()
const me = ref(getCurrentUser())
const allUsers = ref([])
const loading = ref(false)
const loadError = ref('')
const backendMeId = ref(null)
const lines = ref([])
const departments = ref([])
const showAllUsers = ref(false)
const roleFilterOptions = [
  { label: '全部', value: '' },
  { label: '系统管理员', value: 'admin' },
  { label: '管理员', value: 'manager' },
  { label: '员工', value: 'employee' }
]
const roleFilterLabels = roleFilterOptions.map((item) => item.label)
const roleFilterIndex = ref(0)
const personPageSizeOptions = [10, 20, 30]
const personPageSizeLabels = personPageSizeOptions.map((value) => `${value}条/页`)
const personPageSize = ref(10)
const personPage = ref(1)
const personPageInput = ref('1')
const personPageSizeIndex = computed(() => Math.max(0, personPageSizeOptions.indexOf(personPageSize.value)))
const canConfigureInactivity = computed(() => !!(me.value && ['admin', 'manager', 'planner'].includes(me.value.role)))

function backendRole(role) {
  if (role === 'admin') return 'system_admin'
  if (role === 'planner') return 'planner'
  return role === 'manager' ? 'manager' : 'employee'
}

function localRole(role) {
  if (role === 'system_admin') return 'admin'
  if (role === 'planner') return 'planner'
  return role === 'manager' ? 'manager' : 'employee'
}

function localStatus(status) {
  if (status === 'pending_review') return 'pending'
  if (status === 'active') return 'normal'
  return status || 'pending'
}

function localLine(lineId, lines) {
  const line = lines.find((item) => Number(item.id) === Number(lineId))
  const code = String(line && (line.code || line.line_code || line.name) || '')
    .toUpperCase().replace(/^LINE-/, '')
  if (code === 'L1' || code === 'A') return 'A'
  if (code === 'L2' || code === 'B') return 'B'
  if (code === 'L3' || code === 'C') return 'C'
  return ''
}

function mapBackendPerson(person, lines, workstations, departments = []) {
  const workstation = workstations.find((item) => Number(item.id) === Number(person.default_workstation_id))
  const department = departments.find((item) => Number(item.id) === Number(person.department_id))
  return {
    id: person.id,
    account: person.name,
    role: localRole(person.role),
    status: localStatus(person.status),
    line: localLine(person.line_id, lines),
    phone: person.phone || '',
    avatar: '',
    leader: '',
    backendRole: person.role,
    backendStatus: person.status,
    lineId: person.line_id,
    shiftId: person.default_shift_id,
    workstationId: person.default_workstation_id,
    teamName: person.team_name || '',
    workstationName: person.workstation_name || (workstation ? workstation.name : ''),
    departmentName: department ? department.name : '',
    createdAt: person.created_at || person.registered_at || '',
  }
}

async function refresh() {
  me.value = getCurrentUser()
  if (!me.value) {
    allUsers.value = []
    return
  }
  loading.value = true
  loadError.value = ''
  try {
    const personId = await ensureBackendPerson()
    const overview = await getManagementOverview()
    lines.value = overview.lines || []
    departments.value = overview.departments || []
    const workstations = overview.workstations || []
    allUsers.value = (overview.people || [])
      .map((person) => mapBackendPerson(person, lines.value, workstations, departments.value))
      .sort((left, right) => {
        const leftTime = new Date(left.createdAt || 0).getTime() || 0
        const rightTime = new Date(right.createdAt || 0).getTime() || 0
        return rightTime - leftTime || Number(right.id) - Number(left.id)
      })
    ;(overview.people || []).forEach((person) => syncRegisteredUserFromBackend(person))
    backendMeId.value = personId
    const current = allUsers.value.find((item) => item.id === personId)
    if (current) {
      me.value = { ...me.value, status: current.status, line: current.line, departmentName: current.departmentName }
    }
  } catch (error) {
    allUsers.value = []
    loadError.value = error.message || '人员数据加载失败，请检查后端服务'
  } finally {
    loading.value = false
  }
}

async function goInactivitySettings() {
  if (!canConfigureInactivity.value) return
  uni.navigateTo({ url: '/agent/pages/inactivity-settings/inactivity-settings' })
}

function onShowAllChange(event) {
  showAllUsers.value = !!event.detail.value
  goPersonPage(1)
}

// 管理员和系统管理员均可跨产线、跨班次管理全部人员；员工仅可查看本人。
const visibleUsers = computed(() => {
  if (!me.value) return []
  if (me.value.role === 'admin' || me.value.role === 'manager' || me.value.role === 'planner') {
    return showAllUsers.value ? allUsers.value : allUsers.value.filter((u) => u.status !== 'cancelled')
  }
  return allUsers.value.filter((u) => u.id === backendMeId.value)
})
const roleFilteredUsers = computed(() => {
  const role = roleFilterOptions[roleFilterIndex.value]?.value || ''
  return role ? visibleUsers.value.filter((user) => user.role === role) : visibleUsers.value
})
const personTotalPages = computed(() => Math.max(1, Math.ceil(roleFilteredUsers.value.length / personPageSize.value)))
const pagedUsers = computed(() => {
  const start = (personPage.value - 1) * personPageSize.value
  return roleFilteredUsers.value.slice(start, start + personPageSize.value)
})

watch(personTotalPages, (totalPages) => {
  if (personPage.value > totalPages) goPersonPage(totalPages)
})

function onRoleFilterChange(event) {
  const index = Number(event && event.detail ? event.detail.value : 0)
  roleFilterIndex.value = roleFilterOptions[index] ? index : 0
  goPersonPage(1)
}

function onPersonPageSizeChange(event) {
  const index = Number(event && event.detail ? event.detail.value : 0)
  personPageSize.value = personPageSizeOptions[index] || 10
  goPersonPage(1)
}

function goPersonPage(page) {
  personPage.value = Math.min(Math.max(1, Number(page) || 1), personTotalPages.value)
  personPageInput.value = String(personPage.value)
}

function jumpPersonPage() {
  goPersonPage(personPageInput.value)
}

function canApprove(u) {
  if (!me.value) return false
  if (u.status !== 'pending' || u.id === backendMeId.value) return false
  if (me.value.role === 'admin') return true
  if (me.value.role === 'manager' || me.value.role === 'planner') return u.backendRole === 'employee'
  return false
}

function canRestore(u) {
  if (!me.value) return false
  if (me.value.role === 'admin') return u.id !== backendMeId.value
  if (me.value.role === 'manager' || me.value.role === 'planner') return u.id !== backendMeId.value && u.role !== 'admin'
  return false
}

function canManageBackend(u) {
  if (!me.value || !u || u.id === backendMeId.value) return false
  if (me.value.role === 'admin') return true
  return (me.value.role === 'manager' || me.value.role === 'planner') && u.role !== 'admin'
}

function canPromoteBackend(u) {
  return !!(me.value && me.value.role === 'admin' && canManageBackend(u))
}

function editUser(u) {
  if (!canManageBackend(u)) return
  uni.navigateTo({ url: '/agent/pages/person-entry/person-entry?person_id=' + u.id })
}

async function approve(u) {
  await savePerson(u, { status: 'active' }, '已审核通过')
}

function setStatus(u, status) {
  if (status === 'cancelled') {
    cancelUser(u)
  } else {
    savePerson(u, { status: status === 'normal' ? 'active' : status }, '已操作')
  }
}

function cancelUser(u) {
  if (!u || u.status === 'cancelled' || !canManageBackend(u)) return
  uni.showModal({
    title: '确认注销',
    content: '确认将「' + u.account + '」注销？注销后将无法登录，人员记录会保留用于审计。',
    confirmText: '注销',
    cancelText: '取消',
    success: async (r) => {
      if (!r.confirm) return
      try {
        await deleteBackendPerson(u.id)
        await refresh()
        uni.showToast({ title: '已注销', icon: 'success' })
      } catch (error) {
        uni.showToast({ title: error.message || '注销失败', icon: 'none' })
      }
    }
  })
}

async function setRole(u, role) {
  await savePerson(u, { role: backendRole(role) }, '角色已更新')
}

async function savePerson(u, payload, successTitle) {
  if (!canManageBackend(u)) {
    uni.showToast({ title: '没有权限操作该账号', icon: 'none' })
    return
  }
  try {
    const updated = await updateBackendPerson(u.id, payload)
    // Reflect a role/status change immediately; refresh then reconciles the
    // complete list with the database.
    Object.assign(u, mapBackendPerson(updated, lines.value, [], departments.value))
    await refresh()
    uni.showToast({ title: successTitle, icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '操作失败', icon: 'none' })
  }
}

onShow(refresh)
</script>

<style>
.users-page {
  min-height: 100vh;
  background: #f7f8fa;
  padding: 24rpx 20rpx 48rpx;
  box-sizing: border-box;
}

.me-card {
  display: flex;
  align-items: center;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 24rpx;
}

.me-avatar {
  width: 100rpx;
  height: 100rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #4d6bfe, #7a9bff);
  color: #fff;
  font-size: 40rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 24rpx;
}

.me-avatar-image {
  display: block;
  object-fit: cover;
}

.me-info {
  flex: 1;
}

.me-name {
  font-size: 34rpx;
  font-weight: 700;
  color: #1a1a1a;
}

.me-meta {
  font-size: 24rpx;
  color: #8c8c8c;
  margin-top: 8rpx;
}

.me-status {
  font-size: 24rpx;
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  font-weight: 600;
}

.st-normal { background: #e7f8ee; color: #16a34a; }
.st-disabled { background: #fff4e5; color: #ea8a1f; }
.st-cancelled { background: #f0f1f3; color: #8c8c8c; }
.st-pending { background: #eef2ff; color: #4d6bfe; }

.card {
  background: #ffffff;
  border-radius: 14rpx;
  margin-top: 24rpx;
  padding: 28rpx;
}

.card-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10rpx;
  margin-bottom: 20rpx;
}

.card-title {
  font-size: 30rpx;
  font-weight: 700;
  color: #1a1a1a;
}

.settings-entry {
  width: 52rpx;
  height: 52rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #1f2329;
  font-size: 34rpx;
}

.role-filter-picker {
  flex-shrink: 0;
}

.role-filter {
  min-width: 142rpx;
  height: 52rpx;
  padding: 0 14rpx;
  box-sizing: border-box;
  border: 1rpx solid #d9e2ec;
  border-radius: 8rpx;
  background: #ffffff;
  color: #4b5563;
  font-size: 22rpx;
  line-height: 50rpx;
  text-align: center;
}

.show-all-toggle {
  display: flex;
  align-items: center;
  gap: 8rpx;
  margin-left: auto;
  color: #5a5f66;
  font-size: 23rpx;
}

.show-all-toggle switch {
  transform: scale(0.8);
  transform-origin: right center;
}

.setting-row {
  display: flex;
  align-items: center;
}

.setting-label {
  flex: 1;
  font-size: 28rpx;
  color: #333333;
}

.setting-input-row {
  display: flex;
  align-items: center;
  background: #f5f6f7;
  border-radius: 12rpx;
  padding: 0 20rpx;
  height: 72rpx;
}

.setting-input {
  width: 100rpx;
  font-size: 30rpx;
  text-align: center;
}

.setting-unit {
  font-size: 24rpx;
  color: #8c8c8c;
  margin-left: 6rpx;
}

.setting-save {
  margin-left: 20rpx;
  padding: 14rpx 28rpx;
  background: #4d6bfe;
  color: #fff;
  border-radius: 999rpx;
  font-size: 26rpx;
}

.setting-hint {
  font-size: 22rpx;
  color: #c3c9d4;
  margin-top: 16rpx;
}

.empty {
  text-align: center;
  color: #9aa0a6;
  font-size: 26rpx;
  padding: 40rpx 0;
}

.user-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  padding: 20rpx 0;
  border-bottom: 1rpx solid #f2f3f5;
}

.user-avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: #eef2ff;
  color: #4d6bfe;
  font-size: 30rpx;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
  flex-shrink: 0;
}

.user-info {
  flex: 1;
  min-width: 0;
}

.user-name {
  font-size: 30rpx;
  color: #1a1a1a;
  font-weight: 600;
}

.self-tag {
  font-size: 20rpx;
  color: #4d6bfe;
  background: #eef2ff;
  padding: 2rpx 12rpx;
  border-radius: 6rpx;
  margin-left: 8rpx;
}

.user-meta {
  font-size: 22rpx;
  color: #9aa0a6;
  margin-top: 4rpx;
}

.status-badge {
  font-size: 22rpx;
  padding: 4rpx 16rpx;
  border-radius: 999rpx;
  margin-left: 12rpx;
  flex-shrink: 0;
}

.user-actions {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 16rpx;
}

.role-actions {
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  gap: 12rpx;
  margin-top: 4rpx;
}

.act-btn {
  padding: 10rpx 24rpx;
  border-radius: 999rpx;
  font-size: 24rpx;
  font-weight: 600;
}

.act-btn.ok { background: #e7f8ee; color: #16a34a; }
.act-btn.warn { background: #fff4e5; color: #ea8a1f; }
.act-btn.plain { background: #f0f1f3; color: #5a5f66; }
.act-btn.delete { background: #fff0f0; color: #d64545; }

.pagination-scroll { width: 100%; height: 88rpx; margin-top: 12rpx; border-top: 1rpx solid #edf0f3; white-space: nowrap; }
.pagination { display: inline-flex; min-width: 100%; height: 88rpx; padding: 14rpx 0 0; box-sizing: border-box; align-items: flex-start; justify-content: flex-end; gap: 8rpx; white-space: nowrap; }
.page-size-picker, .page-nav, .page-input, .page-jump { height: 58rpx; box-sizing: border-box; border: 1rpx solid #d9e2ec; border-radius: 8rpx; background: #fff; color: #4b5563; font-size: 21rpx; text-align: center; }
.page-size-picker { min-width: 120rpx; padding: 0 12rpx; line-height: 56rpx; }
.page-nav { width: 58rpx; min-width: 58rpx; margin: 0; padding: 0; line-height: 54rpx; color: #4d6bfe; font-size: 30rpx; }
.page-nav::after, .page-jump::after { border: 0; }
.page-nav[disabled] { color: #b7c0cc; background: #f7f8fa; }
.page-summary { height: 58rpx; line-height: 58rpx; padding: 0 4rpx; color: #667085; font-size: 21rpx; }
.page-input { width: 66rpx; min-width: 66rpx; padding: 0 8rpx; line-height: 58rpx; }
.page-jump { min-width: 76rpx; margin: 0; padding: 0 12rpx; line-height: 54rpx; color: #4d6bfe; }
</style>
