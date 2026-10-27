<template>
  <view class="me-page">
    <!-- 当前用户信息 -->
    <view class="profile" v-if="me" @tap="goMyProfile">
      <view class="avatar-wrap" @tap.stop="changeAvatar">
        <image v-if="me && me.avatar" class="avatar avatar-image" :src="me.avatar" mode="aspectFill"></image>
        <view v-else class="avatar">{{ me ? me.account.slice(0, 1) : '?' }}</view>
        <view class="avatar-edit">换</view>
      </view>
      <view class="info">
        <view class="name" @tap.stop="goMyProfile">{{ me ? (me.name || me.account) : '未登录' }}</view>
        <view class="desc">{{ profileDescription }}</view>
      </view>
      <view v-if="me" class="me-status" :class="'st-' + me.status">{{ statusLabel(me.status) }}</view>
    </view>
    <view class="profile-caption">账号信息</view>

    <!-- 功能入口 -->
    <view class="group" v-if="me">
      <view class="cell">
        <text class="cell-label">我的状态</text>
        <text class="cell-value">{{ me ? statusLabel(me.status) : '' }}</text>
      </view>
      <view class="cell" @tap="goMyProfile">
        <text class="cell-label">账户信息</text>
        <text class="cell-arrow">›</text>
      </view>
    </view>


    <view class="group" v-if="isAdminOrManager">
      <view class="cell" v-if="isSystemAdmin" @tap="goCommonReports">
        <text class="cell-label">常用统计报表</text>
        <text class="cell-arrow">›</text>
      </view>
      <view class="cell" @tap="goProductionPlan">
        <text class="cell-label">排产计划管理</text>
        <text class="cell-arrow">›</text>
      </view>
      <view class="cell" @tap="goAdjustmentOrder">
        <text class="cell-label">调整单</text>
        <text class="cell-arrow">›</text>
      </view>
      <view class="cell" @tap="goBaseData">
        <text class="cell-label">基础数据</text>
        <text class="cell-arrow">›</text>
      </view>
    </view>

    <!-- 设置 -->
    <view class="group">
      <view class="cell" v-if="false" @tap="goApiSettings">
        <text class="cell-label">接口地址设置</text>
        <text class="cell-arrow">›</text>
      </view>
      <view class="cell" @tap="clearData">
        <text class="cell-label">清空本地对话数据</text>
        <text class="cell-value"></text>
        <text class="cell-arrow">›</text>
      </view>
    </view>

    <!-- 退出登录 -->
    <view class="group" v-if="me">
      <view class="cell logout" @tap="doLogout">
        <text class="cell-label logout-text">退出登录</text>
        <text class="cell-arrow">›</text>
      </view>
    </view>
  </view>
</template>

<script setup>
import { ref, computed } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { clearAll } from '../../store/chatStore'
import {
  getManagementOverview
} from '../../api/agentback'
import {
  getCurrentUser,
  setAvatar,
  logout,
  roleLabel,
  statusLabel,
  lineLabel
} from '../../store/userStore'

const me = ref(getCurrentUser())

const isAdminOrManager = computed(() => !!(
  me.value && ['admin', 'administrator', 'system_admin', 'manager'].includes(me.value.role)
))
const isSystemAdmin = computed(() => !!(
  me.value && ['admin', 'administrator', 'system_admin'].includes(me.value.role)
))
const profileDescription = computed(() => {
  if (!me.value) return '请先登录'
  const parts = [roleLabel(me.value.role)]
  if (me.value.role === 'employee') {
    parts.push(me.value.line ? lineLabel(me.value.line) : '未分配产线')
    if (me.value.workstationName) parts.push(me.value.workstationName)
  }
  return parts.join(' · ')
})
function changeAvatar() {
  uni.chooseImage({
    count: 1,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: (res) => {
      const tempPath = res.tempFilePaths && res.tempFilePaths[0]
      if (!tempPath) return
      uni.saveFile({
        tempFilePath: tempPath,
        success: (saved) => {
          setAvatar(saved.savedFilePath || tempPath)
          refresh()
          uni.showToast({ title: '头像已更新', icon: 'success' })
        },
        fail: () => {
          setAvatar(tempPath)
          refresh()
        }
      })
    }
  })
}

async function refresh() {
  me.value = getCurrentUser()
  if (!isAdminOrManager.value) return
  try {
    const overview = await getManagementOverview()
  } catch (error) {
    console.warn('[agentback] 管理概览加载失败:', error.message)
  }
}

onShow(refresh)

function goMyProfile() {
  uni.navigateTo({ url: '/agent/pages/profile-edit/profile-edit' })
}

function goProductionPlan() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/production-plan-release/production-plan-release' })
}

function goProductionBatch() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/production-plan-release/production-plan-release' })
}

function goAdjustmentOrder() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/adjustment-order/adjustment-order' })
}

function goPayrollReport() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/payroll-report/payroll-report' })
}

function goReportMore() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/report-more/report-more' })
}

function goCommonReports() {
  if (!isSystemAdmin.value) return
  uni.navigateTo({ url: '/agent/pages/common-reports/common-reports' })
}

function goBaseData() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/base-data/base-data' })
}

function goProductionReport() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/production-report/production-report' })
}

function goMaterialIssues() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/material-issues/material-issues' })
}

function goWarehouseReceipts() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/warehouse-receipts/warehouse-receipts' })
}

function goApiSettings() {
  if (!isSystemAdmin.value) return
  uni.navigateTo({ url: '/agent/pages/api-settings/api-settings' })
}

function goDefects() {
  if (!isAdminOrManager.value) return
  uni.navigateTo({ url: '/agent/pages/defects/defects' })
}

function clearData() {
  uni.showModal({
    title: '清空数据',
    content: '将删除本地全部对话记录，确认清空？',
    success: (res) => {
      if (res.confirm) {
        clearAll().then((result) => {
          uni.showToast({
            title: result && result.ok ? '已全部清除' : '本地已清除，服务器稍后重试',
            icon: result && result.ok ? 'success' : 'none'
          })
        })
        return
        uni.showToast({ title: '已清空', icon: 'success' })
      }
    }
  })
}

function doLogout() {
  uni.showModal({
    title: '退出登录',
    content: '确认退出当前账号？',
    success: (res) => {
      if (res.confirm) {
        logout()
        uni.reLaunch({ url: '/agent/pages/login/login' })
      }
    }
  })
}
</script>

<style>
.me-page {
  min-height: 100vh;
  background: #f7f8fa;
  padding: 28rpx 24rpx 48rpx;
  box-sizing: border-box;
}

.profile {
  display: flex;
  align-items: center;
  background: #ffffff;
  border-radius: 16rpx;
  padding: 28rpx 24rpx;
  box-shadow: 0 4rpx 18rpx rgba(31, 35, 41, 0.03);
}

.profile-caption {
  color: #9aa0a6;
  font-size: 23rpx;
  margin: 28rpx 8rpx 12rpx;
}

.avatar {
  width: 88rpx;
  height: 88rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #4d6bfe, #7a9bff);
  color: #ffffff;
  font-size: 36rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 20rpx;
}

.avatar-wrap {
  position: relative;
  width: 88rpx;
  height: 88rpx;
  flex-shrink: 0;
  margin-right: 20rpx;
}

.avatar-wrap .avatar {
  margin-right: 0;
}

.avatar-image {
  display: block;
}

.avatar-edit {
  position: absolute;
  right: -4rpx;
  bottom: -4rpx;
  width: 30rpx;
  height: 30rpx;
  border-radius: 50%;
  background: #1f2329;
  border: 3rpx solid #ffffff;
  color: #ffffff;
  font-size: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.info {
  display: flex;
  flex-direction: column;
  flex: 1;
}

.name {
  font-size: 32rpx;
  font-weight: 700;
  color: #1a1a1a;
}

.desc {
  font-size: 24rpx;
  color: #8c8c8c;
  margin-top: 10rpx;
}

.me-status {
  font-size: 22rpx;
  padding: 7rpx 16rpx;
  border-radius: 999rpx;
  font-weight: 600;
}

.st-normal { background: #e7f8ee; color: #16a34a; }
.st-disabled { background: #fff4e5; color: #ea8a1f; }
.st-cancelled { background: #f0f1f3; color: #8c8c8c; }
.st-pending { background: #eef2ff; color: #4d6bfe; }

.group {
  background: #ffffff;
  border-radius: 14rpx;
  margin-top: 12rpx;
  overflow: hidden;
  box-shadow: 0 4rpx 18rpx rgba(31, 35, 41, 0.025);
}

.checkin-group {
  padding: 24rpx;
}

.group-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.group-title {
  color: #333333;
  font-size: 28rpx;
  font-weight: 600;
}

.group-sub {
  color: #9aa0a6;
  font-size: 22rpx;
  margin-top: 8rpx;
}

.location-box {
  box-sizing: border-box;
  width: 100%;
  margin-top: 20rpx;
  padding: 20rpx;
  border-radius: 12rpx;
  background: #f7f8fa;
}

.location-label {
  color: #5d6570;
  font-size: 24rpx;
  margin-top: 22rpx;
}

.map-wrap {
  position: relative;
  width: 100%;
  height: 300rpx;
  margin-top: 12rpx;
  overflow: hidden;
  border-radius: 12rpx;
  background: #edf0f2;
}

.location-map {
  width: 100%;
  height: 100%;
}

.map-hint {
  position: absolute;
  left: 16rpx;
  bottom: 14rpx;
  padding: 8rpx 14rpx;
  border-radius: 8rpx;
  background: rgba(255, 255, 255, 0.9);
  color: #69717c;
  font-size: 21rpx;
}

.location-name {
  color: #333333;
  font-size: 26rpx;
}

.location-coord {
  margin-top: 8rpx;
  color: #9aa0a6;
  font-size: 22rpx;
}

.empty-location {
  color: #9aa0a6;
  font-size: 24rpx;
}

.location-actions {
  display: flex;
  gap: 16rpx;
  margin-top: 18rpx;
}

.location-action {
  flex: 1;
  height: 68rpx;
  border-radius: 10rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24rpx;
}

.location-action.secondary {
  background: #f1f3f5;
  color: #5d6570;
}

.location-action.primary {
  background: #1f2329;
  color: #ffffff;
}

.location-fields {
  margin-top: 18rpx;
}

.location-name-input {
  height: 72rpx;
  padding: 0 18rpx;
  box-sizing: border-box;
  background: #f7f8fa;
  border-radius: 10rpx;
  color: #333333;
  font-size: 24rpx;
}

.field-ph {
  color: #b0b5bd;
}

.radius-row {
  display: flex;
  align-items: center;
  height: 72rpx;
  margin-top: 12rpx;
  padding: 0 18rpx;
  box-sizing: border-box;
  background: #f7f8fa;
  border-radius: 10rpx;
}

.radius-label {
  flex: 1;
  color: #5d6570;
  font-size: 24rpx;
}

.radius-input {
  width: 140rpx;
  text-align: right;
  color: #333333;
  font-size: 26rpx;
}

.radius-unit {
  margin-left: 8rpx;
  color: #9aa0a6;
  font-size: 23rpx;
}

.wage-group {
  padding: 24rpx;
}

.wage-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.shift-picker {
  min-width: 118rpx;
  height: 54rpx;
  padding: 0 14rpx;
  box-sizing: border-box;
  border-radius: 10rpx;
  background: #f1f3f5;
  color: #333333;
  font-size: 23rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.picker-arrow {
  margin-left: 8rpx;
  color: #9aa0a6;
  font-size: 28rpx;
}

.wage-rule {
  margin-top: 18rpx;
  padding: 14rpx 16rpx;
  border-radius: 10rpx;
  background: #f7f8fa;
  color: #7b838d;
  font-size: 22rpx;
  line-height: 1.5;
}

.wage-empty {
  padding: 32rpx 0 12rpx;
  color: #9aa0a6;
  font-size: 24rpx;
  text-align: center;
}

.wage-row {
  padding: 20rpx 0;
  border-bottom: 1rpx solid #f0f1f3;
}

.wage-row:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}

.wage-user {
  display: flex;
  align-items: center;
  min-width: 0;
}

.wage-avatar {
  width: 56rpx;
  height: 56rpx;
  border-radius: 50%;
  flex-shrink: 0;
  background: #eef2ff;
  color: #4d6bfe;
  font-size: 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.wage-avatar-text {
  font-weight: 600;
}

.wage-user-info {
  min-width: 0;
  margin-left: 14rpx;
}

.wage-name {
  color: #333333;
  font-size: 26rpx;
  font-weight: 600;
}

.wage-meta {
  margin-top: 5rpx;
  color: #9aa0a6;
  font-size: 21rpx;
}

.wage-fields {
  display: flex;
  align-items: center;
  margin-top: 16rpx;
  gap: 10rpx;
}

.coefficient-field {
  flex: 1;
  min-width: 0;
  height: 64rpx;
  display: flex;
  align-items: center;
  padding: 0 12rpx;
  box-sizing: border-box;
  border-radius: 10rpx;
  background: #f7f8fa;
}

.coefficient-label {
  color: #9aa0a6;
  font-size: 21rpx;
  white-space: nowrap;
}

.coefficient-input {
  width: 0;
  flex: 1;
  min-width: 0;
  margin-left: 8rpx;
  color: #333333;
  font-size: 24rpx;
  text-align: right;
}

.wage-save {
  width: 86rpx;
  height: 64rpx;
  border-radius: 10rpx;
  background: #1f2329;
  color: #ffffff;
  font-size: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.cell {
  display: flex;
  align-items: center;
  min-height: 96rpx;
  box-sizing: border-box;
  padding: 24rpx;
  border-bottom: 1rpx solid #f2f3f5;
}

.cell:last-child {
  border-bottom: none;
}

.cell-label {
  font-size: 28rpx;
  color: #333333;
  flex: 1;
}

.cell-value {
  font-size: 24rpx;
  color: #9aa0a6;
  margin-right: 12rpx;
}

.cell-arrow {
  font-size: 32rpx;
  color: #c3c9d4;
}

.logout {
  justify-content: center;
}

.logout-text {
  color: #f56c6c;
  text-align: center;
  font-weight: 600;
}


</style>
