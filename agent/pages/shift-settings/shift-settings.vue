<template>
  <view class="page" v-if="canAccess">
    <view class="automation-row">
      <text>结算截止延长（分钟）</text>
      <input v-model="automationDelay" type="number" maxlength="4" />
      <view class="small-btn dark" :class="{ disabled: savingAutomation }" @tap="saveAutomationDelay">保存</view>
    </view>

    <view class="shift-list">
      <view class="shift-row" v-for="shift in shifts" :key="shift.id">
        <view class="shift-summary">
          <view class="shift-name">{{ shift.name }}</view>
          <view class="shift-meta">每日 {{ shift.starts_at }} - {{ shift.ends_at }}</view>
          <view class="shift-status" :class="{ active: shift.is_open }">{{ shift.is_open ? '使用中' : '未使用' }}</view>
        </view>
        <view class="shift-actions">
          <view class="small-btn" @tap="openEditor(shift)">编辑</view>
          <view class="small-btn" :class="{ dark: !shift.is_open }" @tap="toggleCurrentShift(shift)">{{ shift.is_open ? '停止使用' : '使用中' }}</view>
          <view class="small-btn danger" @tap="confirmDelete(shift)">删除</view>
        </view>
      </view>
      <view v-if="!shifts.length" class="empty">暂无班次</view>
    </view>

    <button class="primary" @tap="openEditor()">新增班次</button>

    <view v-if="showEditor" class="modal-mask" @tap="closeEditor">
      <view class="editor-dialog" @tap.stop>
        <view class="editor-title">{{ editingShift ? '编辑班次' : '新增班次' }}</view>
        <view class="field"><text>班次名称</text><input v-model="form.name" maxlength="30" placeholder="请输入班次名称" /></view>
        <view class="field"><text>开始时间</text><input v-model="form.starts_at" maxlength="8" placeholder="例如 08:00" /></view>
        <view class="field"><text>结束时间</text><input v-model="form.ends_at" maxlength="8" placeholder="例如 23:00" /></view>
        <view class="editor-actions">
          <view class="dialog-btn" @tap="closeEditor">取消</view>
          <view class="dialog-btn primary-btn" :class="{ disabled: savingShift }" @tap="saveShift">保存</view>
        </view>
      </view>
    </view>
  </view>
  <view v-else class="empty-page">暂无权限</view>
</template>

<script setup>
import { reactive, ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendShifts, createBackendShift, updateBackendShift, deleteBackendShift, getBackendShiftAutomation, updateBackendShiftAutomation } from '../../api/agentback'

initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && ['admin', 'administrator', 'manager', 'system_admin', 'planner'].includes(user.role)))
const shifts = ref([])
const automationDelay = ref('120')
const savingAutomation = ref(false)
const showEditor = ref(false)
const editingShift = ref(null)
const savingShift = ref(false)
const form = reactive({ name: '', starts_at: '', ends_at: '' })

onShow(async () => {
  if (!canAccess.value) return uni.navigateBack()
  await loadData()
})

async function loadData() {
  try {
    const [shiftRows, automation] = await Promise.all([getBackendShifts(), getBackendShiftAutomation()])
    shifts.value = shiftRows || []
    automationDelay.value = String(automation.auto_settlement_delay_minutes ?? 120)
  } catch (error) {
    uni.showToast({ title: error.message || '班次设置加载失败', icon: 'none' })
  }
}

async function saveAutomationDelay() {
  const minutes = Number(automationDelay.value)
  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) return uni.showToast({ title: '请输入 0-1440 分钟', icon: 'none' })
  if (savingAutomation.value) return
  savingAutomation.value = true
  try {
    const result = await updateBackendShiftAutomation({ auto_settlement_delay_minutes: minutes })
    automationDelay.value = String(result.auto_settlement_delay_minutes)
    uni.showToast({ title: '已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    savingAutomation.value = false
  }
}

function openEditor(shift = null) {
  editingShift.value = shift
  form.name = shift ? shift.name : ''
  form.starts_at = shift ? String(shift.starts_at || '').slice(0, 5) : ''
  form.ends_at = shift ? String(shift.ends_at || '').slice(0, 5) : ''
  showEditor.value = true
}

function closeEditor() {
  if (savingShift.value) return
  showEditor.value = false
  editingShift.value = null
}

async function saveShift() {
  const name = form.name.trim()
  const startsAt = normalizeTime(form.starts_at)
  const endsAt = normalizeTime(form.ends_at)
  if (!name) return uni.showToast({ title: '请输入班次名称', icon: 'none' })
  if (!startsAt || !endsAt) return uni.showToast({ title: '时间格式应为 HH:MM', icon: 'none' })
  if (startsAt === endsAt) return uni.showToast({ title: '开始时间不能等于结束时间', icon: 'none' })
  if (savingShift.value) return
  savingShift.value = true
  try {
    if (editingShift.value) {
      const payload = { name }
      if (startsAt !== normalizeTime(editingShift.value.starts_at)) payload.starts_at = startsAt
      if (endsAt !== normalizeTime(editingShift.value.ends_at)) payload.ends_at = endsAt
      await updateBackendShift(editingShift.value.id, payload)
    } else {
      await createBackendShift({ name, starts_at: startsAt, ends_at: endsAt, status: 'active', is_open: false })
    }
    showEditor.value = false
    editingShift.value = null
    await loadData()
    uni.showToast({ title: '已保存', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '班次保存失败', icon: 'none' })
  } finally {
    savingShift.value = false
  }
}

async function toggleCurrentShift(shift) {
  try {
    await updateBackendShift(shift.id, { status: 'active', is_open: !shift.is_open })
    await loadData()
  } catch (error) {
    uni.showToast({ title: error.message || '使用状态更新失败', icon: 'none' })
  }
}

function confirmDelete(shift) {
  uni.showModal({
    title: '删除班次',
    content: `确定删除“${shift.name}”吗？`,
    confirmColor: '#d14343',
    success: async (result) => {
      if (!result.confirm) return
      try {
        await deleteBackendShift(shift.id)
        await loadData()
        uni.showToast({ title: '已删除', icon: 'success' })
      } catch (error) {
        uni.showToast({ title: error.message || '删除失败', icon: 'none' })
      }
    }
  })
}

function normalizeTime(value) {
  const match = String(value || '').trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (!match) return ''
  const hour = Number(match[1])
  const minute = Number(match[2])
  if (hour > 23 || minute > 59) return ''
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}
</script>

<style>
.page { min-height: 100vh; padding: 20rpx; box-sizing: border-box; background: #f5f6f8; }
.automation-row { display: flex; align-items: center; gap: 12rpx; padding: 22rpx; border-radius: 14rpx; background: #fff; color: #4e5969; font-size: 23rpx; }
.automation-row text { flex: 1; }
.automation-row input { width: 110rpx; height: 58rpx; box-sizing: border-box; padding: 0 12rpx; border-radius: 8rpx; background: #f4f6f8; color: #1f2329; text-align: center; }
.shift-list { margin-top: 18rpx; border-radius: 14rpx; background: #fff; padding: 0 22rpx; }
.shift-row { padding: 24rpx 0; border-bottom: 1rpx solid #edf0f2; }
.shift-row:last-child { border-bottom: 0; }
.shift-summary { display: flex; align-items: center; gap: 14rpx; flex-wrap: wrap; }
.shift-name { color: #1f2329; font-size: 29rpx; font-weight: 600; }
.shift-meta { color: #8c959f; font-size: 22rpx; }
.shift-status { margin-left: auto; color: #8c959f; font-size: 22rpx; }
.shift-status.active { color: #1f9d63; }
.shift-actions { display: flex; gap: 12rpx; margin-top: 18rpx; }
.small-btn { flex: 1; height: 56rpx; line-height: 56rpx; padding: 0 12rpx; text-align: center; border-radius: 8rpx; background: #edf1ff; color: #4d6bfe; font-size: 22rpx; }
.small-btn.dark { background: #1f2329; color: #fff; }
.small-btn.danger { background: #fff0f0; color: #d14343; }
.disabled { opacity: .5; pointer-events: none; }
.primary { width: 100%; height: 76rpx; line-height: 76rpx; margin-top: 20rpx; border: 0; border-radius: 11rpx; background: #1f2329; color: #fff; font-size: 27rpx; }
.primary::after { border: 0; }
.empty, .empty-page { padding: 36rpx 0; color: #9aa0a6; text-align: center; font-size: 24rpx; }
.modal-mask { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: 36rpx; box-sizing: border-box; background: rgba(0, 0, 0, .45); }
.editor-dialog { width: 100%; padding: 30rpx; box-sizing: border-box; border-radius: 16rpx; background: #fff; }
.editor-title { margin-bottom: 26rpx; color: #1f2329; font-size: 30rpx; font-weight: 700; }
.field { margin-top: 20rpx; }
.field text { display: block; margin-bottom: 10rpx; color: #4e5969; font-size: 23rpx; }
.field input { width: 100%; height: 70rpx; box-sizing: border-box; padding: 0 18rpx; border: 1rpx solid #dfe3e8; border-radius: 9rpx; background: #fff; color: #1f2329; font-size: 25rpx; }
.editor-actions { display: flex; justify-content: flex-end; gap: 16rpx; margin-top: 30rpx; }
.dialog-btn { min-width: 128rpx; height: 64rpx; line-height: 64rpx; text-align: center; border-radius: 9rpx; background: #f1f3f5; color: #4e5969; font-size: 24rpx; }
.primary-btn { background: #1f2329; color: #fff; }
</style>
