<template>
  <view class="mask" @tap="$emit('close')">
    <view class="panel" @tap.stop>
      <view class="panel-header">
        <text class="panel-title">瑞利杰组装线Agent</text>
        <view class="close" @tap="$emit('close')"><image src="/static/agent/icons/x.svg" mode="aspectFit"></image></view>
      </view>

      <view class="new-row">
        <view class="new-btn" @tap="$emit('new')">
          <image class="plus" src="/static/agent/icons/plus.svg" mode="aspectFit"></image>
          <text>开启新对话</text>
        </view>
        <view class="scan-btn" @tap="$emit('scan')">
          <image class="scan-btn-icon" src="/static/agent/icons/scan.svg" mode="aspectFit"></image>
          <text>扫一扫</text>
        </view>
        <view v-if="isManagement" class="settlement-clock" @tap="$emit('settlement')" aria-label="班次结算通知">
          <text>◷</text>
          <view v-if="settlementNoticeCount" class="settlement-badge">{{ settlementNoticeCount > 9 ? '9+' : settlementNoticeCount }}</view>
        </view>
      </view>

      <view class="history-header">
        <text class="history-title">历史记忆</text>
        <view class="clear-all" @tap="clearLocalData">全部清除</view>
      </view>

      <scroll-view class="conv-list" scroll-y>
        <block v-for="section in sections" :key="section.label">
          <view class="section-title">{{ section.label }}</view>
          <view
            class="conv"
            v-for="c in section.items"
            :key="c.id"
            :class="{ active: c.id === currentId }"
            @tap="$emit('select', c.id)"
            @longpress="$emit('remove', c.id)"
          >
            <view class="conv-info">
              <ExpandableText class="conv-title" :value="c.title" />
              <text class="conv-time">{{ formatRelative(c.updatedAt) }}</text>
            </view>
            <view class="conv-del" @tap.stop="$emit('remove', c.id)">
              <image class="conv-del-icon" src="/static/agent/icons/trash-2.svg" mode="aspectFit"></image>
            </view>
          </view>
        </block>
        <view v-if="!sorted.length" class="conv-empty">暂无历史对话</view>
      </scroll-view>

      <view class="my-section">
        <scroll-view class="my-list" scroll-y>
    <view class="my-cell" v-if="isManagement" @tap="goBaseData"><text class="my-cell-label">基础数据</text><text class="my-arrow">›</text></view>
    <view class="my-cell" v-if="isSystemAdmin" @tap="goCommonReports"><text class="my-cell-label">常用报表</text><text class="my-arrow">›</text></view>
    <view class="my-cell" v-if="isManagement" @tap="goProductionPlan"><text class="my-cell-label">排产计划</text><text class="my-arrow">›</text></view>
    <view class="my-cell" v-if="isManagement" @tap="goShiftSettlement"><text class="my-cell-label">班次结算</text><text class="my-arrow">›</text></view>
          <view v-if="me" class="my-profile-logout-row">
            <view class="my-profile" @tap="goMyProfile">
              <view class="my-avatar">
                <image v-if="me.avatar" class="user-avatar-image" :src="me.avatar" mode="aspectFill"></image>
                <text v-else>{{ (me.name || me.account || '?').slice(0, 1) }}</text>
              </view>
              <view class="my-profile-copy">
                <ExpandableText class="my-profile-name" :value="me.name || me.account" />
                <ExpandableText class="my-profile-meta" :value="profileMeta" />
              </view>
              <text class="my-arrow">›</text>
            </view>
            <view class="profile-logout" @tap.stop="logoutCurrent">退出登录</view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref, onMounted } from 'vue'
import ExpandableText from './ExpandableText.vue'
import { formatRelative } from '../utils/time'
import { initUserStore, getCurrentUser, roleLabel, lineLabel, logout } from '../store/userStore'
import { clearAll } from '../store/chatStore'
import {
  checkInToBackend,
  checkOutFromBackend,
  getCurrentBackendAttendance,
  getTransferWorkstations,
  transferToWorkstation
} from '../api/agentback'

const props = defineProps({
  conversations: {
    type: Array,
    default: () => []
  },
  currentId: {
    type: String,
    default: ''
  },
  settlementNoticeCount: { type: Number, default: 0 }
})

const emit = defineEmits(['close', 'new', 'select', 'remove', 'settlement'])
const me = computed(() => getCurrentUser())
const isSystemAdmin = computed(() => !!(me.value && ['admin', 'administrator', 'system_admin'].includes(me.value.role)))
const isManagement = computed(() => !!(me.value && ['admin', 'administrator', 'system_admin', 'manager'].includes(me.value.role)))
const profileMeta = computed(() => {
  if (!me.value) return ''
  const parts = [roleLabel(me.value.role)]
  if (me.value.role === 'employee') {
    parts.push(me.value.line ? lineLabel(me.value.line) : '未分配产线')
    if (me.value.workstationName) parts.push(me.value.workstationName)
  }
  return parts.join(' · ')
})

const checked = ref(false)
const checkinLocation = ref(null)
const checkinTime = ref('')
const showCheckin = ref(false)
const checkinSuccess = ref(false)
const checkinLoading = ref(false)
const backendAttendanceId = ref(null)

function isToday(ts) {
  if (!ts) return false
  const d = new Date(ts)
  const now = new Date()
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
}

function formatTime(ts) {
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const sorted = computed(() =>
  props.conversations
    .filter((item) => (
      (Array.isArray(item.messages) && item.messages.length > 0)
      || item.backendConversationId
    ))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
)

function sectionFor(ts) {
  const date = new Date(ts || 0)
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const day = 24 * 60 * 60 * 1000
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  if (start === today) return '今天'
  if (start >= today - day * 7) return '最近一周'
  return '更早'
}

const sections = computed(() => {
  const groups = [
    { label: '今天', items: [] },
    { label: '最近一周', items: [] },
    { label: '更早', items: [] }
  ]
  sorted.value.forEach((item) => {
    const group = groups.find((entry) => entry.label === sectionFor(item.updatedAt))
    if (group) group.items.push(item)
  })
  return groups.filter((group) => group.items.length)
})

function goMyProfile() {
  emit('close')
  setTimeout(() => uni.navigateTo({ url: '/agent/pages/profile-edit/profile-edit' }), 80)
}

function goBaseData() { emit('close'); setTimeout(() => uni.navigateTo({ url: '/agent/pages/base-data/base-data' }), 80) }
function goCommonReports() { emit('close'); setTimeout(() => uni.navigateTo({ url: '/agent/pages/common-reports/common-reports' }), 80) }
function goProductionPlan() { emit('close'); setTimeout(() => uni.navigateTo({ url: '/agent/pages/production-plan-release/production-plan-release' }), 80) }
function goShiftSettlement() { emit('close'); setTimeout(() => uni.navigateTo({ url: '/agent/pages/shift-settlement/shift-settlement' }), 80) }
function goMaterialIssues() { emit('close'); setTimeout(() => uni.navigateTo({ url: '/agent/pages/material-issues/material-issues' }), 80) }
function goWarehouseReceipts() { emit('close'); setTimeout(() => uni.navigateTo({ url: '/agent/pages/warehouse-receipts/warehouse-receipts' }), 80) }
function goDefects() { emit('close'); setTimeout(() => uni.navigateTo({ url: '/agent/pages/defects/defects' }), 80) }
function goReportMore() { emit('close'); setTimeout(() => uni.navigateTo({ url: '/agent/pages/report-more/report-more' }), 80) }
function clearLocalData() {
  uni.showModal({ title: '清空对话', content: '将删除本地全部对话记录，确认清空？', success: (res) => {
    if (!res.confirm) return
    clearAll().then((result) => {
      uni.showToast({
        title: result && result.ok ? '已全部清除' : '本地已清除，服务器稍后重试',
        icon: result && result.ok ? 'success' : 'none'
      })
    })
    return
    uni.showToast({ title: '已清空', icon: 'success' })
  } })
}

function logoutCurrent() {
  uni.showModal({ title: '退出登录', content: '确认退出当前账号？', success: (res) => {
    if (!res.confirm) return
    logout()
    emit('close')
    uni.reLaunch({ url: '/agent/pages/login/login' })
  } })
}

function closeCheckin() {
  showCheckin.value = false
}

async function syncBackendAttendance() {
  try {
    const result = await getCurrentBackendAttendance()
    if (!result.attendance) return
    backendAttendanceId.value = result.attendance.id
    checked.value = true
    checkinTime.value = formatTime(result.attendance.check_in_at)
  } catch (e) {
    // 后端离线时保留本地演示出勤状态。
  }
}

function getLocation() {
  checkinLoading.value = true
  checkinSuccess.value = false
  uni.getLocation({
    type: 'gcj02',
    success: async (res) => {
      checkinLocation.value = {
        longitude: res.longitude != null ? Number(res.longitude).toFixed(6) : '0.000000',
        latitude: res.latitude != null ? Number(res.latitude).toFixed(6) : '0.000000'
      }
      try {
        const backend = await checkInToBackend(checkinLocation.value)
        const attendance = backend.attendance || backend
        backendAttendanceId.value = attendance && attendance.id
        checkinTime.value = formatTime(attendance && attendance.check_in_at)
        checked.value = true
        checkinSuccess.value = true
        checkinLoading.value = false
        uni.showToast({ title: '签到成功', icon: 'success' })
      } catch (e) {
        checkinLoading.value = false
        uni.showToast({ title: e.message || '签到失败，请检查后端连接', icon: 'none' })
      }
    },
    fail: (err) => {
      checkinLoading.value = false
      if (err.errMsg && err.errMsg.indexOf('cancel') === -1) {
        uni.showModal({
          title: '定位失败',
          content: '无法获取定位，请检查是否开启定位权限。',
          showCancel: false
        })
      }
    }
  })
}

function checkOut() {
  checkinLoading.value = true
  uni.getLocation({
    type: 'gcj02',
    success: async (res) => {
      const location = {
        longitude: Number(res.longitude).toFixed(6),
        latitude: Number(res.latitude).toFixed(6)
      }
      try {
        await checkOutFromBackend(location)
        backendAttendanceId.value = null
        checked.value = false
        checkinSuccess.value = false
        checkinLoading.value = false
        showCheckin.value = false
        uni.showToast({ title: '签退成功', icon: 'success' })
      } catch (e) {
        checkinLoading.value = false
        uni.showToast({ title: e.message || '签退失败，请检查后端连接', icon: 'none' })
      }
    },
    fail: () => {
      checkinLoading.value = false
      uni.showModal({ title: '定位失败', content: '签退需要获取当前位置。', showCancel: false })
    }
  })
}

async function adjustWorkstation() {
  try {
    const workstations = await getTransferWorkstations()
    if (!workstations.length) return uni.showToast({ title: '后端尚未配置工位', icon: 'none' })
    uni.showActionSheet({
      itemList: workstations.map((item) => item.name + ' · ' + item.process_name),
      success: (result) => transferWorkstation(workstations[result.tapIndex]),
      fail: () => {}
    })
  } catch (e) {
    uni.showToast({ title: e.message || '无法获取工位列表', icon: 'none' })
  }
}

function transferWorkstation(workstation) {
  uni.getLocation({
    type: 'gcj02',
    success: async (res) => {
      try {
        await transferToWorkstation(workstation, {
          longitude: Number(res.longitude).toFixed(6),
          latitude: Number(res.latitude).toFixed(6)
        })
        uni.showToast({ title: '已调配至' + workstation.name, icon: 'success' })
      } catch (e) {
        uni.showToast({ title: e.message || '工位调配失败', icon: 'none' })
      }
    },
    fail: () => uni.showModal({ title: '定位失败', content: '工位调配需要获取当前位置。', showCancel: false })
  })
}
</script>

<style>
.mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 999;
}

.panel {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 600rpx;
  max-width: 92vw;
  box-sizing: border-box;
  background: #ffffff;
  border-radius: 0 24rpx 24rpx 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: slideIn 0.2s ease-out;
}

@keyframes slideIn {
  from {
    transform: translateX(-100%);
  }
  to {
    transform: translateX(0);
  }
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 40rpx 32rpx 20rpx;
}

.panel-title {
  font-size: 34rpx;
  font-weight: 700;
  color: #1a1a1a;
}

.close {
  width: 56rpx;
  height: 56rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.close image {
  width: 30rpx;
  height: 30rpx;
}

.new-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 20rpx 0 24rpx 24rpx;
  box-sizing: border-box;
  height: 84rpx;
  background: #eef2ff;
  border-radius: 999rpx;
  color: #1f2329;
  font-size: 28rpx;
  font-weight: 600;
}

.new-row { display: flex; align-items: center; padding-right: 24rpx; }
.new-row .new-btn { flex: 1; }
.scan-btn { width: 108rpx; height: 84rpx; margin: 20rpx 0 24rpx 12rpx; border-radius: 16rpx; background: #f3f5f8; color: #333; display: flex; flex-direction: column; align-items: center; justify-content: center; font-size: 19rpx; }
.scan-btn-icon { width: 34rpx; height: 34rpx; margin-bottom: 4rpx; }
.settlement-clock { position: relative; width: 84rpx; height: 84rpx; margin: 20rpx 0 24rpx 10rpx; border-radius: 16rpx; background: #eef8f6; color: #087e77; display: flex; align-items: center; justify-content: center; font-size: 44rpx; }
.settlement-badge { position: absolute; top: -7rpx; right: -7rpx; min-width: 28rpx; height: 28rpx; padding: 0 5rpx; box-sizing: border-box; border-radius: 16rpx; background: #d14343; color: #fff; font-size: 18rpx; line-height: 28rpx; text-align: center; }

.my-section {
  flex: 0 0 auto;
  flex-shrink: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-top: 1rpx solid #efeff2;
  background: #fbfcfd;
}

.my-list {
  flex: 0 0 auto;
  max-height: 40vh;
  min-height: 0;
  padding: 0 20rpx 14rpx;
  box-sizing: border-box;
}

.my-profile,
.my-cell {
  display: flex;
  align-items: center;
  min-height: 76rpx;
  padding: 14rpx 12rpx;
  box-sizing: border-box;
  border-bottom: 1rpx solid #eef0f2;
}

.my-profile {
  min-height: 92rpx;
  border-radius: 12rpx;
  background: #ffffff;
  margin-bottom: 6rpx;
}

.my-profile-logout-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  padding: 6rpx 0 0;
}

.my-profile-logout-row .my-profile {
  flex: 1;
  min-width: 0;
  margin-bottom: 0;
}

.profile-logout {
  flex-shrink: 0;
  padding: 14rpx 12rpx;
  border-radius: 10rpx;
  background: #fff1f0;
  color: #d4380d;
  font-size: 24rpx;
}

.my-avatar {
  width: 54rpx;
  height: 54rpx;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border-radius: 50%;
  background: #eaf0ff;
  color: #4d6bfe;
  font-size: 25rpx;
  font-weight: 700;
}

.my-avatar .user-avatar-image {
  width: 54rpx;
  height: 54rpx;
  border-radius: 50%;
}

.my-profile-copy,
.my-cell-copy {
  min-width: 0;
  flex: 1;
  margin-left: 14rpx;
}

.my-profile-name,
.my-cell-label,
.my-cell-value {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.my-profile-name,
.my-cell-label {
  color: #333333;
  font-size: 25rpx;
  font-weight: 600;
}

.my-profile-meta,
.my-cell-value {
  display: block;
  margin-top: 5rpx;
  color: #9aa0a6;
  font-size: 20rpx;
}

.my-cell-icon {
  width: 32rpx;
  height: 32rpx;
  flex-shrink: 0;
}

.my-arrow {
  flex-shrink: 0;
  margin-left: 10rpx;
  color: #b7bdc6;
  font-size: 30rpx;
}

.plus {
  width: 28rpx;
  height: 28rpx;
  margin-right: 10rpx;
}

.conv-list {
  flex: 1 1 0;
  min-height: 0;
  overflow: hidden;
  box-sizing: border-box;
  padding: 0 20rpx;
}

.history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 0 28rpx 12rpx;
}

.history-title {
  color: #1f2329;
  font-size: 27rpx;
  font-weight: 700;
}

.clear-all {
  padding: 10rpx 4rpx 10rpx 16rpx;
  color: #d4380d;
  font-size: 23rpx;
}

.section-title {
  padding: 18rpx 8rpx 12rpx;
  color: #8d949d;
  font-size: 24rpx;
  line-height: 1.3;
}

.conv {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  min-height: 92rpx;
  padding: 18rpx 16rpx 18rpx 18rpx;
  border-radius: 18rpx;
  background: #f7f8fa;
  margin-bottom: 12rpx;
  display: flex;
  flex-direction: row;
  align-items: center;
}

.conv.active {
  background: #f0f2f5;
}

.conv-info {
  flex: 1;
  width: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.conv-title {
  display: block;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  min-width: 0;
  font-size: 26rpx;
  color: #333333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conv.active .conv-title {
  color: #20242a;
  font-weight: 600;
}

.conv-time {
  font-size: 20rpx;
  color: #b0b3ba;
  margin-top: 4rpx;
}

.conv-del {
  flex-shrink: 0;
  width: 48rpx;
  height: 48rpx;
  margin-left: 12rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8rpx;
}

.conv-del-icon {
  width: 26rpx;
  height: 26rpx;
}

.conv-empty {
  text-align: center;
  color: #9aa0a6;
  font-size: 26rpx;
  padding: 60rpx 0;
}

.checkin-mask {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.checkin-panel {
  width: 560rpx;
  background: #ffffff;
  border-radius: 28rpx;
  padding: 50rpx 40rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.checkin-title {
  font-size: 34rpx;
  font-weight: 700;
  color: #1a1a1a;
  margin-bottom: 30rpx;
}

.checkin-info {
  width: 100%;
  background: #f5f6f7;
  border-radius: 16rpx;
  padding: 24rpx 28rpx;
  margin-bottom: 20rpx;
  box-sizing: border-box;
}

.checkin-loc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12rpx 0;
}

.checkin-loc-row + .checkin-loc-row {
  border-top: 1rpx solid #eceef1;
}

.checkin-loc-label {
  font-size: 26rpx;
  color: #8c8c8c;
}

.checkin-loc-value {
  font-size: 28rpx;
  color: #1a1a1a;
  font-weight: 600;
}

.checkin-tip {
  font-size: 26rpx;
  color: #8c8c8c;
  margin-bottom: 30rpx;
}

.checkin-time {
  font-size: 24rpx;
  color: #9aa0a6;
  margin-top: 10rpx;
}

.checkin-btns {
  display: flex;
  gap: 20rpx;
  margin-top: 20rpx;
}

.checkin-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10rpx;
  padding: 20rpx 40rpx;
  border-radius: 999rpx;
  font-size: 28rpx;
  font-weight: 600;
}

.checkin-btn.primary {
  background: #1f2329;
  color: #ffffff;
}

.checkin-btn.secondary {
  background: #f5f6f7;
  color: #5a5f66;
}

.location-icon {
  width: 28rpx;
  height: 28rpx;
}

.checkin-success {
  display: flex;
  flex-direction: column;
  align-items: center;
  margin-top: 20rpx;
}

.success-icon {
  width: 80rpx;
  height: 80rpx;
  border-radius: 50%;
  background: #4ade80;
  color: #ffffff;
  font-size: 44rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
}

.success-text {
  font-size: 30rpx;
  font-weight: 600;
  color: #4ade80;
  margin-top: 16rpx;
}

.checkin-loading {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-top: 20rpx;
  font-size: 26rpx;
  color: #5a5f66;
}

.loading-dot {
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  background: #4d6bfe;
  animation: pulse 0.8s ease-in-out infinite;
}

@keyframes pulse {
  0%, 100% { transform: scale(1); opacity: 0.4; }
  50% { transform: scale(1.3); opacity: 1; }
}
</style>
