<template>
  <view class="page">
    <view class="content">
        <view class="mode-switch">
          <view class="mode-switch-item" @click="switchToMold">
            <text>冲压数据</text>
          </view>
          <view class="mode-switch-item alarm active">
            <text>报警上报</text>
          </view>
        </view>
        <view class="form">
          <view class="form-item">
            <text class="label">设备编号</text>
            <picker class="picker" mode="selector" :range="deviceOptions" :value="deviceIndex" @change="onDeviceChange">
              <view class="picker-value" :class="{ placeholder: !deviceSelected }">
                <text class="picker-text">{{ deviceSelected ? deviceOptions[deviceIndex] : '请选择报警设备' }}</text>
                <text class="picker-arrow">v</text>
              </view>
            </picker>
          </view>

          <view class="form-item">
            <text class="label">报警时间</text>
            <view class="date-time-row">
              <picker class="date-picker" mode="date" :value="alarmStartDate" @change="onDateChange">
                <view class="picker-value"><text class="picker-text">{{ alarmStartDate }}</text></view>
              </picker>
              <picker class="time-picker" mode="time" :value="alarmStartTime" @change="onTimeChange">
                <view class="picker-value"><text class="picker-text">{{ alarmStartTime }}</text></view>
              </picker>
            </view>
          </view>

          <view class="form-item">
            <text class="label">报警原因</text>
            <textarea class="reason-input" v-model="alarmReason" placeholder="请输入报警原因" />
          </view>

          <view v-if="deviceSelected" class="alarm-status" :class="{ active: activeAlarm }">
            <text class="alarm-status-title">{{ alarmLoading ? '正在查询...' : (activeAlarm ? '报警中' : '设备正常') }}</text>
            <text v-if="activeAlarm" class="alarm-detail">开始时间：{{ activeAlarmStartedAt }}</text>
            <text v-if="activeAlarm" class="alarm-detail">报警原因：{{ activeAlarmReason }}</text>
          </view>
        </view>
    </view>

    <view class="action-bar">
      <button class="alarm-button" :disabled="alarmSubmitting || activeAlarm || !deviceSelected" @click="submitAlarm">
        {{ alarmSubmitting ? '上报中...' : '上报报警' }}
      </button>
    </view>

  </view>
</template>

<script setup>
import { ref } from 'vue'
import { getActivePressAlarm, submitPressAlarm } from '../../api/pressCollection'

const deviceOptions = ['RH-1', 'XLW-1', 'XY-1', 'XY-2', 'XY-3', 'XY-4', 'XY-5', 'XY-6', 'XY-7', 'XY-8', 'XY-9', 'XY-10', 'XY-11', 'XY-12', 'XY-13', 'XY-14', 'XY-15']

function padNumber(value) {
  return value < 10 ? `0${value}` : String(value)
}

function formatDate(value) {
  return `${value.getFullYear()}-${padNumber(value.getMonth() + 1)}-${padNumber(value.getDate())}`
}

function formatTime(value) {
  return `${padNumber(value.getHours())}:${padNumber(value.getMinutes())}`
}

function apiDateTime(dateValue, timeValue) {
  return `${dateValue}T${timeValue}:00+08:00`
}

function formatApiTime(value) {
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : `${formatDate(parsed)} ${formatTime(parsed)}`
}

const now = new Date()
const deviceIndex = ref(0)
const deviceSelected = ref(false)
const alarmStartDate = ref(formatDate(now))
const alarmStartTime = ref(formatTime(now))
const alarmReason = ref('')
const alarmSubmitting = ref(false)
const alarmLoading = ref(false)
const activeAlarm = ref(false)
const activeAlarmStartedAt = ref('')
const activeAlarmReason = ref('')

function onDateChange(e) {
  alarmStartDate.value = String(e.detail.value)
}

function onTimeChange(e) {
  alarmStartTime.value = String(e.detail.value)
}

function switchToMold() {
  uni.$emit('pressCollectionModeChange', 'mold')
}

function isBlank(value) {
  return String(value || '').trim().length === 0
}

function showMessage(title) {
  uni.showToast({ title, icon: 'none' })
}

function clearActiveAlarm() {
  activeAlarm.value = false
  activeAlarmStartedAt.value = ''
  activeAlarmReason.value = ''
}

function applyActiveAlarm(data) {
  const startedAtValue = data?.alarmStartedAt
  const reasonValue = data?.reason
  if (startedAtValue) {
    activeAlarm.value = true
    activeAlarmStartedAt.value = formatApiTime(startedAtValue)
    activeAlarmReason.value = reasonValue || ''
  } else {
    clearActiveAlarm()
  }
}

async function loadActiveAlarm() {
  if (!deviceSelected.value) return

  const requestedDevice = deviceOptions[deviceIndex.value]
  alarmLoading.value = true
  try {
    const res = await getActivePressAlarm(requestedDevice)
    if (res.statusCode >= 200 && res.statusCode < 300 && deviceSelected.value && deviceOptions[deviceIndex.value] === requestedDevice) {
      applyActiveAlarm(res.data || {})
    } else if (res.statusCode >= 300) {
      showMessage('报警状态查询失败')
    }
  } catch (error) {
    showMessage('报警状态查询失败')
  } finally {
    alarmLoading.value = false
  }
}

function onDeviceChange(e) {
  deviceIndex.value = Number(e.detail.value)
  deviceSelected.value = true
  clearActiveAlarm()
  loadActiveAlarm()
}

async function submitAlarm() {
  if (alarmSubmitting.value || activeAlarm.value) return
  if (!deviceSelected.value) return showMessage('请选择报警设备')
  if (isBlank(alarmReason.value)) return showMessage('请输入报警原因')

  alarmSubmitting.value = true
  try {
    const res = await submitPressAlarm({
      deviceNo: deviceOptions[deviceIndex.value],
      alarmStartedAt: apiDateTime(alarmStartDate.value, alarmStartTime.value),
      reason: alarmReason.value.trim()
    })

    if (res.statusCode >= 200 && res.statusCode < 300) {
      showMessage('报警上报成功')
      alarmReason.value = ''
      loadActiveAlarm()
    } else if (res.statusCode === 409) {
      showMessage('该设备已有未结束报警')
      loadActiveAlarm()
    } else {
      showMessage('报警上报失败')
    }
  } catch (error) {
    showMessage('网络异常，请检查连接')
  } finally {
    alarmSubmitting.value = false
  }
}
</script>

<style>
page {
  width: 100%;
  min-height: 100%;
  background-color: #f4f7fb;
}

.page {
  width: 100%;
  min-height: 100%;
  padding: 0;
  background-color: #f4f7fb;
  position: relative;
  box-sizing: border-box;
}

.content {
  width: 100%;
  padding: 14px 12px 10px;
  box-sizing: border-box;
  position: relative;
  z-index: 2;
}

.action-bar {
  position: relative;
  width: 100%;
  max-width: 544px;
  height: 60px;
  padding: 0 12px;
  margin: 2px auto calc(18px + env(safe-area-inset-bottom));
  background-color: transparent;
  border-top: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: row;
  align-items: center;
}

.mode-switch {
  width: 100%;
  max-width: 520px;
  margin: 0 auto 12px;
  padding: 4px;
  border: 1px solid #dbe5f1;
  border-radius: 10px;
  background-color: #ffffff;
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.04);
  box-sizing: border-box;
  display: flex;
  flex-direction: row;
  gap: 4px;
}

.mode-switch-item {
  flex: 1;
  height: 38px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748b;
  font-size: 14px;
  font-weight: 700;
}

.mode-switch-item.active {
  background-color: #0f766e;
  color: #ffffff;
  box-shadow: 0 6px 14px rgba(15, 118, 110, 0.18);
}

.mode-switch-item.alarm {
  color: #be123c;
}

.mode-switch-item.alarm.active {
  background-color: #d92d20;
  color: #ffffff;
  box-shadow: 0 6px 14px rgba(217, 45, 32, 0.16);
}

.form {
  width: 100%;
  max-width: 520px;
  margin-left: auto;
  margin-right: auto;
  padding: 16px;
  background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
  border: 1px solid #dbe5f1;
  border-radius: 10px;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.05);
  box-sizing: border-box;
}

.form-item {
  margin-bottom: 14px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.label {
  margin-bottom: 8px;
  font-size: 14px;
  font-weight: 700;
  color: #1e293b;
  text-align: left;
}

.reason-input {
  width: 100%;
  height: 92px;
  padding: 12px;
  border: 1px solid #cfd8e3;
  border-radius: 7px;
  background-color: #fbfdff;
  font-size: 16px;
  color: #111827;
  box-sizing: border-box;
}

.picker {
  width: 100%;
}

.picker-value {
  height: 46px;
  padding: 0 12px;
  border: 1px solid #cfd8e3;
  border-radius: 7px;
  background-color: #fbfdff;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
}

.picker-text {
  flex: 1;
  font-size: 16px;
  color: #111827;
  text-align: left;
}

.picker-arrow {
  font-size: 14px;
  color: #6b7280;
}

.picker-value.placeholder .picker-text {
  color: #9ca3af;
}

.date-time-row {
  width: 100%;
  display: flex;
  flex-direction: row;
  align-items: center;
}

.date-picker {
  flex: 3;
  margin-right: 8px;
}

.time-picker {
  flex: 2;
}

.alarm-status {
  margin-bottom: 14px;
  padding: 12px;
  border: 1px solid #bbf7d0;
  border-radius: 8px;
  background-color: #f0fdf4;
  display: flex;
  flex-direction: column;
}

.alarm-status.active {
  border-color: #fecaca;
  background-color: #fef2f2;
}

.alarm-status-title {
  font-size: 16px;
  font-weight: 700;
  color: #15803d;
}

.alarm-status.active .alarm-status-title {
  color: #dc2626;
}

.alarm-detail {
  margin-top: 6px;
  font-size: 13px;
  color: #4b5563;
}

.alarm-button {
  flex: 1;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
  line-height: 48px;
  box-sizing: border-box;
  background-color: #dc2626;
  box-shadow: 0 10px 22px rgba(220, 38, 38, 0.18);
}

.alarm-button[disabled] {
  background-color: #cbd5e1;
  color: #ffffff;
  box-shadow: none;
}

.alarm-button::after {
  border: 0;
}
</style>
