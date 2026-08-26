<template>
  <view class="page">
    <view class="content">
        <view class="mode-switch">
          <view class="mode-switch-item active">
            <text>冲压数据</text>
          </view>
          <view class="mode-switch-item alarm" @click="switchToAlarm">
            <text>报警上报</text>
          </view>
        </view>
        <view class="form">
          <view class="compact-fields-row">
            <view class="form-item compact-field">
              <text class="label">设备编号</text>
              <picker class="picker" mode="selector" :range="deviceOptions" :value="deviceIndex" @change="onDeviceChange">
                <view class="picker-value" :class="{ placeholder: !deviceSelected }">
                  <text class="picker-text">{{ deviceSelected ? deviceOptions[deviceIndex] : '请选择设备编号' }}</text>
                  <text class="picker-arrow">v</text>
                </view>
              </picker>
            </view>

            <view class="form-item compact-field">
              <text class="label">模式</text>
              <picker class="picker" mode="selector" :range="modeOptions" :value="modeIndex" @change="onModeChange">
                <view class="picker-value" :class="{ placeholder: !modeSelected }">
                  <text class="picker-text">{{ modeSelected ? modeOptions[modeIndex] : '请选择模式' }}</text>
                  <text class="picker-arrow">v</text>
                </view>
              </picker>
            </view>
          </view>

          <view class="form-item">
            <text class="label">冲压开始时间</text>
            <view class="date-time-row">
              <picker class="date-picker" mode="date" :value="moldStartDate" @change="onMoldDateChange">
                <view class="picker-value"><text class="picker-text">{{ moldStartDate }}</text></view>
              </picker>
              <picker class="time-picker" mode="time" :value="moldStartTime" @change="onMoldTimeChange">
                <view class="picker-value"><text class="picker-text">{{ moldStartTime }}</text></view>
              </picker>
            </view>
          </view>

          <view class="form-item">
            <view class="field-title-row">
              <text class="label field-label">模高</text>
              <view class="history-button" @click="openHistory('height', '模高历史')">
                <text class="history-button-text">历史</text>
              </view>
            </view>
            <input class="input" v-model="moldHeight" type="digit" placeholder="请输入模高" />
          </view>

          <view class="form-item">
            <view class="field-title-row">
              <text class="label field-label">产品编号</text>
              <view class="history-button" @click="openHistory('number', '产品编号历史')">
                <text class="history-button-text">历史</text>
              </view>
            </view>
            <input class="input" v-model="moldNumber" placeholder="请输入产品编号" />
          </view>

          <view class="form-item">
            <view class="field-title-row">
              <text class="label field-label">配方 ID</text>
              <view class="history-button" @click="openHistory('id', '配方 ID 历史')">
                <text class="history-button-text">历史</text>
              </view>
            </view>
            <input class="input" v-model="moldId" type="digit" placeholder="请输入配方 ID" />
          </view>

          <view class="form-item">
            <view class="field-title-row">
              <text class="label field-label">配方描述</text>
              <view class="history-button" @click="openHistory('description', '配方描述历史')">
                <text class="history-button-text">历史</text>
              </view>
            </view>
            <input class="input" v-model="recipeDescription" placeholder="请输入配方描述" />
          </view>
        </view>
    </view>

    <view class="action-bar">
      <button class="submit-button" :disabled="submitting" @click="submitReport">
        {{ submitting ? '提交中...' : '提交冲压数据' }}
      </button>
    </view>

    <view v-if="historyVisible || historyClosing" :class="['history-overlay', { closing: historyClosing }]" @click="closeHistory">
      <view class="history-sheet" @click.stop>
        <view class="history-sheet-header">
          <text class="history-sheet-title">{{ historyTitle }}</text>
          <view class="history-close" @click="closeHistory">
            <text class="history-close-text">x</text>
          </view>
        </view>
        <scroll-view class="history-sheet-list" scroll-y :show-scrollbar="false">
          <text v-if="currentHistory.length === 0" class="history-empty">暂无历史数据</text>
          <view v-for="(item, index) in currentHistory" :key="item" class="history-sheet-item">
            <text class="history-sheet-value" @click="selectHistory(item)">{{ item }}</text>
            <view class="history-sheet-delete" @click="removeCurrentHistory(index)">
              <text class="history-sheet-delete-text">x</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { onUnmounted, ref } from 'vue'
import { submitPressReport } from '../../api/pressCollection'

const MOLD_ID_HISTORY_KEY = 'pressCollectionMoldIdHistory'
const MOLD_NUMBER_HISTORY_KEY = 'pressCollectionMoldNumberHistory'
const RECIPE_DESCRIPTION_HISTORY_KEY = 'pressCollectionRecipeDescriptionHistory'
const MOLD_HEIGHT_HISTORY_KEY = 'pressCollectionMoldHeightHistory'
const MAX_HISTORY_COUNT = 50

const deviceOptions = ['RH-1', 'XLW-1', 'XY-1', 'XY-2', 'XY-3', 'XY-4', 'XY-5', 'XY-6', 'XY-7', 'XY-8', 'XY-9', 'XY-10', 'XY-11', 'XY-12', 'XY-13', 'XY-14', 'XY-15', 'XY-1-2', 'XY-1-2-3', 'XY-1-2-3-4', 'XY-1-2-3-4-5', 'XY-1-2-3-4-5-6']
const deviceGroups = [
  ['RH-1'],
  ['XLW-1'],
  ['XY-1'],
  ['XY-2'],
  ['XY-3'],
  ['XY-4'],
  ['XY-5'],
  ['XY-6'],
  ['XY-7'],
  ['XY-8'],
  ['XY-9'],
  ['XY-10'],
  ['XY-11'],
  ['XY-12'],
  ['XY-13'],
  ['XY-14'],
  ['XY-15'],
  ['XY-1', 'XY-2'],
  ['XY-1', 'XY-2', 'XY-3'],
  ['XY-1', 'XY-2', 'XY-3', 'XY-4'],
  ['XY-1', 'XY-2', 'XY-3', 'XY-4', 'XY-5'],
  ['XY-1', 'XY-2', 'XY-3', 'XY-4', 'XY-5', 'XY-6']
]
const modeOptions = ['寸动', '连续', '单打']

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

function loadHistory(key) {
  const saved = uni.getStorageSync(key)
  return Array.isArray(saved) ? saved : []
}

function addHistory(current, value) {
  const result = [value]
  for (let i = 0; i < current.length && result.length < MAX_HISTORY_COUNT; i += 1) {
    if (current[i] !== value) result.push(current[i])
  }
  return result
}

const now = new Date()
const deviceIndex = ref(0)
const deviceSelected = ref(false)
const moldStartDate = ref(formatDate(now))
const moldStartTime = ref(formatTime(now))
const moldNumber = ref('')
const moldId = ref('')
const recipeDescription = ref('')
const moldHeight = ref('')
const moldIdHistory = ref(loadHistory(MOLD_ID_HISTORY_KEY))
const moldNumberHistory = ref(loadHistory(MOLD_NUMBER_HISTORY_KEY))
const recipeDescriptionHistory = ref(loadHistory(RECIPE_DESCRIPTION_HISTORY_KEY))
const moldHeightHistory = ref(loadHistory(MOLD_HEIGHT_HISTORY_KEY))
const modeIndex = ref(0)
const modeSelected = ref(false)
const submitting = ref(false)
const historyVisible = ref(false)
const historyClosing = ref(false)
const historyType = ref('')
const historyTitle = ref('')
const currentHistory = ref([])
let historyCloseTimer = null

function onDeviceChange(e) {
  deviceIndex.value = Number(e.detail.value)
  deviceSelected.value = true
}

function onModeChange(e) {
  modeIndex.value = Number(e.detail.value)
  modeSelected.value = true
}

function switchToAlarm() {
  uni.$emit('pressCollectionModeChange', 'alarm')
}

function onMoldDateChange(e) {
  moldStartDate.value = String(e.detail.value)
}

function onMoldTimeChange(e) {
  moldStartTime.value = String(e.detail.value)
}

function isBlank(value) {
  return String(value || '').trim().length === 0
}

function showMessage(title) {
  uni.showToast({ title, icon: 'none' })
}

function openHistory(type, title) {
  if (historyCloseTimer) {
    clearTimeout(historyCloseTimer)
    historyCloseTimer = null
  }
  historyClosing.value = false
  historyType.value = type
  historyTitle.value = title
  if (type === 'height') currentHistory.value = moldHeightHistory.value
  else if (type === 'number') currentHistory.value = moldNumberHistory.value
  else if (type === 'id') currentHistory.value = moldIdHistory.value
  else currentHistory.value = recipeDescriptionHistory.value
  historyVisible.value = true
}

function closeHistory() {
  if (!historyVisible.value || historyClosing.value) return
  historyClosing.value = true
  if (historyCloseTimer) clearTimeout(historyCloseTimer)
  historyCloseTimer = setTimeout(() => {
    historyVisible.value = false
    historyClosing.value = false
    historyCloseTimer = null
  }, 180)
}

function selectHistory(value) {
  if (historyType.value === 'height') moldHeight.value = value
  else if (historyType.value === 'number') moldNumber.value = value
  else if (historyType.value === 'id') moldId.value = value
  else recipeDescription.value = value
  closeHistory()
}

function removeCurrentHistory(index) {
  if (historyType.value === 'height') {
    moldHeightHistory.value.splice(index, 1)
    uni.setStorageSync(MOLD_HEIGHT_HISTORY_KEY, moldHeightHistory.value)
    currentHistory.value = moldHeightHistory.value
  } else if (historyType.value === 'number') {
    moldNumberHistory.value.splice(index, 1)
    uni.setStorageSync(MOLD_NUMBER_HISTORY_KEY, moldNumberHistory.value)
    currentHistory.value = moldNumberHistory.value
  } else if (historyType.value === 'id') {
    moldIdHistory.value.splice(index, 1)
    uni.setStorageSync(MOLD_ID_HISTORY_KEY, moldIdHistory.value)
    currentHistory.value = moldIdHistory.value
  } else {
    recipeDescriptionHistory.value.splice(index, 1)
    uni.setStorageSync(RECIPE_DESCRIPTION_HISTORY_KEY, recipeDescriptionHistory.value)
    currentHistory.value = recipeDescriptionHistory.value
  }
}

function rememberMoldInputs(numberValue, idValue, descriptionValue, heightValue) {
  moldIdHistory.value = addHistory(moldIdHistory.value, idValue)
  moldNumberHistory.value = addHistory(moldNumberHistory.value, numberValue)
  recipeDescriptionHistory.value = addHistory(recipeDescriptionHistory.value, descriptionValue)
  moldHeightHistory.value = addHistory(moldHeightHistory.value, heightValue)
  uni.setStorageSync(MOLD_ID_HISTORY_KEY, moldIdHistory.value)
  uni.setStorageSync(MOLD_NUMBER_HISTORY_KEY, moldNumberHistory.value)
  uni.setStorageSync(RECIPE_DESCRIPTION_HISTORY_KEY, recipeDescriptionHistory.value)
  uni.setStorageSync(MOLD_HEIGHT_HISTORY_KEY, moldHeightHistory.value)
}

function validateForm() {
  if (!deviceSelected.value) return showMessage('请选择设备编号'), false
  if (isBlank(moldNumber.value)) return showMessage('请输入产品编号'), false
  if (isBlank(moldId.value)) return showMessage('请输入配方 ID'), false

  const recipeId = Number(moldId.value)
  if (!Number.isFinite(recipeId) || recipeId <= 0 || Math.floor(recipeId) !== recipeId) {
    return showMessage('配方 ID 必须为正整数'), false
  }

  if (isBlank(recipeDescription.value)) return showMessage('请输入配方描述'), false
  if (isBlank(moldHeight.value)) return showMessage('请输入模高'), false

  const height = Number(moldHeight.value)
  if (!Number.isFinite(height) || height <= 0) return showMessage('模高必须是大于 0 的数字'), false
  if (Math.floor(height) !== height) return showMessage('模高必须为正整数'), false
  if (!modeSelected.value) return showMessage('请选择模式'), false

  return true
}

function resetMoldForm() {
  deviceIndex.value = 0
  deviceSelected.value = false
  moldNumber.value = ''
  moldId.value = ''
  recipeDescription.value = ''
  moldHeight.value = ''
  modeIndex.value = 0
  modeSelected.value = false
  const current = new Date()
  moldStartDate.value = formatDate(current)
  moldStartTime.value = formatTime(current)
}

async function submitReport() {
  if (submitting.value || !validateForm()) return

  const submittedMoldId = moldId.value.trim()
  const submittedMoldNumber = moldNumber.value.trim()
  const submittedRecipeDescription = recipeDescription.value.trim()
  const submittedMoldHeight = String(Math.floor(Number(moldHeight.value)))
  submitting.value = true

  try {
    const res = await submitPressReport({
      deviceNos: deviceGroups[deviceIndex.value],
      moldNumber: submittedMoldNumber,
      moldId: Number(submittedMoldId),
      recipeDescription: submittedRecipeDescription,
      moldHeight: Number(submittedMoldHeight),
      mode: modeOptions[modeIndex.value],
      moldStartedAt: apiDateTime(moldStartDate.value, moldStartTime.value),
      reportedAt: Date.now()
    })

    if (res.statusCode >= 200 && res.statusCode < 300) {
      rememberMoldInputs(submittedMoldNumber, submittedMoldId, submittedRecipeDescription, submittedMoldHeight)
      showMessage('冲压数据提交成功')
      resetMoldForm()
    } else if (res.statusCode === 404) {
      showMessage('没有可匹配的设备数据')
    } else if (res.statusCode === 422) {
      showMessage('提交内容格式不正确')
    } else {
      showMessage('提交失败，请稍后重试')
    }
  } catch (error) {
    showMessage('网络异常，请检查连接')
  } finally {
    submitting.value = false
  }
}

onUnmounted(() => {
  if (historyCloseTimer) clearTimeout(historyCloseTimer)
})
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

.form {
  width: 100%;
  max-width: 520px;
  margin-left: auto;
  margin-right: auto;
  padding: 16px 14px 14px;
  background: linear-gradient(180deg, #ffffff 0%, #fbfdff 100%);
  border: 1px solid #dbe5f1;
  border-radius: 10px;
  box-shadow: 0 10px 24px rgba(15, 23, 42, 0.05);
  box-sizing: border-box;
}

.form-item {
  margin-bottom: 10px;
  display: flex;
  flex-direction: column;
  align-items: stretch;
}

.compact-fields-row {
  width: 100%;
  display: flex;
  flex-direction: row;
  gap: 10px;
}

.compact-field {
  flex: 1;
  min-width: 0;
}

.label {
  margin-bottom: 7px;
  font-size: 14px;
  font-weight: 700;
  color: #1e293b;
  text-align: left;
}

.field-title-row {
  width: 100%;
  height: 28px;
  margin-bottom: 4px;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
}

.field-label {
  margin-bottom: 0;
}

.history-button {
  height: 26px;
  padding-left: 12px;
  padding-right: 12px;
  border: 1px solid #bfdbfe;
  border-radius: 7px;
  background-color: #eff6ff;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}

.history-button-text {
  font-size: 12px;
  color: #1d4ed8;
}

.input {
  width: 100%;
  height: 42px;
  padding: 0 12px;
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
  height: 42px;
  padding: 0 12px;
  border: 1px solid #cfd8e3;
  border-radius: 7px;
  background-color: #fbfdff;
  font-size: 16px;
  color: #111827;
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

.history-overlay {
  position: fixed;
  left: 0;
  top: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(17, 24, 39, 0.42);
  z-index: 10;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  animation: historyOverlayIn 180ms ease-out both;
  will-change: opacity;
}

.history-overlay.closing {
  animation: historyOverlayOut 160ms ease-in both;
}

.history-sheet {
  width: 100%;
  height: 58%;
  max-height: 58%;
  padding-bottom: calc(16px + env(safe-area-inset-bottom));
  background-color: #ffffff;
  border-top-left-radius: 12px;
  border-top-right-radius: 12px;
  box-shadow: 0 -10px 28px rgba(15, 23, 42, 0.14);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  animation: historySheetIn 220ms cubic-bezier(0.16, 1, 0.3, 1) both;
  transform: translateZ(0);
  will-change: transform;
}

.history-overlay.closing .history-sheet {
  animation: historySheetOut 160ms cubic-bezier(0.4, 0, 1, 1) both;
}

.history-sheet-header {
  height: 52px;
  padding-left: 18px;
  padding-right: 10px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
}

.history-sheet-title {
  font-size: 16px;
  font-weight: 600;
  color: #111827;
}

.history-close,
.history-sheet-delete {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.history-close-text {
  font-size: 25px;
  color: #64748b;
}

.history-sheet-list {
  width: 100%;
  height: 0;
  flex: 1;
}

.history-sheet-item {
  height: 50px;
  margin-left: 16px;
  margin-right: 16px;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  flex-direction: row;
  align-items: center;
  box-sizing: border-box;
}

.history-sheet-value {
  flex: 1;
  font-size: 15px;
  color: #1f2937;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.history-sheet-delete-text {
  font-size: 22px;
  color: #dc2626;
}

.history-empty {
  padding-top: 48px;
  font-size: 14px;
  color: #9ca3af;
  text-align: center;
}

@keyframes historyOverlayIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes historyOverlayOut {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}

@keyframes historySheetIn {
  from {
    transform: translateY(100%);
  }
  to {
    transform: translateY(0);
  }
}

@keyframes historySheetOut {
  from {
    transform: translateY(0);
  }
  to {
    transform: translateY(100%);
  }
}

.submit-button {
  margin: 0 auto;
  width: 100%;
  height: 48px;
  padding: 0;
  border: 0;
  border-radius: 8px;
  background-color: #2563eb;
  color: #ffffff;
  font-size: 16px;
  font-weight: 700;
  line-height: 48px;
  box-shadow: 0 10px 22px rgba(37, 99, 235, 0.22);
  box-sizing: border-box;
}

.submit-button[disabled] {
  background-color: #93c5fd;
  color: #ffffff;
  box-shadow: none;
}

.submit-button::after {
  border: 0;
}
</style>
