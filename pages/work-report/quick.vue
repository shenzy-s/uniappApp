<template>
  <workbench-reminder />
  <scroll-view class="page" scroll-y>
    <view v-if="hasSelectedOrder" class="card section-card">
      <view class="section-head">
        <view>
          <text class="section-title">当前工序</text>
          <text class="section-tip">{{ form.orderRef }}</text>
        </view>
        <button class="ghost-btn" @click="resetForm">重置</button>
      </view>

      <view class="info-box">
        <view class="selected-head">
          <text class="selected-title">{{ displayText(form.partCode) }} / {{ displayText(form.processName) }}</text>
          <text class="selected-ref">{{ form.orderRef }}</text>
        </view>
        <view class="info-grid">
          <view class="info-item"><text class="info-label">当前状态</text><text class="info-value">{{ operationStatusLabel(form.operationStatus) }}</text></view>
          <view class="info-item"><text class="info-label">计划设备</text><text class="info-value">{{ displayText(form.scheduledResource) }}</text></view>
          <view class="info-item"><text class="info-label">排产状态</text><text class="info-value">{{ scheduleStatusLabel(form.operationplanStatus) }}</text></view>
          <view class="info-item"><text class="info-label">计划工时</text><text class="info-value">{{ formatHours(form.planHours) }}</text></view>
        </view>
      </view>

      <view class="form-item">
        <text class="label required">报工动作</text>
        <view class="report-type-grid">
          <view v-for="item in REPORT_TYPES" :key="item.value" :class="form.reportType === item.value ? 'report-type-chip report-type-chip-active' : 'report-type-chip'" @click="setReportType(item.value)">
            <text :class="form.reportType === item.value ? 'report-type-text report-type-text-active' : 'report-type-text'">{{ item.label }}</text>
          </view>
        </view>
      </view>

      <view class="form-item"><text class="label">设备资源</text><input v-model="form.resource" class="input" placeholder="默认带出计划设备，可按现场调整" placeholder-class="placeholder" /></view>
      <view class="form-item"><text class="label">操作人员</text><input v-model="form.operator" class="input" placeholder="请输入操作人员" placeholder-class="placeholder" /></view>

      <view class="row">
        <view class="col"><text class="label">实际工时(h)</text><input v-model="form.actualHours" class="input" type="digit" placeholder="例如 2.5" placeholder-class="placeholder" /></view>
        <view class="col"><text class="label">准备工时(h)</text><input v-model="form.setupHours" class="input" type="digit" placeholder="例如 0.5" placeholder-class="placeholder" /></view>
      </view>

      <view v-if="form.reportType === 'progress' || form.reportType === 'pause' || form.reportType === 'complete'" class="form-item">
        <view class="between"><text class="label">当前进度</text><text class="progress-text">{{ form.progress }}%</text></view>
        <slider :value="Number(form.progress)" :min="0" :max="100" :step="1" activeColor="#2563eb" backgroundColor="#dbeafe" block-color="#2563eb" @changing="handleProgressChanging" @change="handleProgressChange" />
      </view>

      <view class="datetime-row">
        <view class="datetime-col">
          <view class="between"><text class="label">开始时间</text><text class="mini-link" @click="clearDateTime('delayStartTime')">清空</text></view>
          <view class="row">
            <picker class="col" mode="date" :value="getDateValue(form.delayStartTime)" @change="handleDateChange('delayStartTime', $event)">
              <view class="picker-box"><text :class="extractDatePart(form.delayStartTime) ? 'picker-text' : 'picker-placeholder'">{{ extractDatePart(form.delayStartTime) || '选择日期' }}</text><text class="picker-arrow">›</text></view>
            </picker>
            <picker class="col" mode="time" :value="getTimeValue(form.delayStartTime)" @change="handleTimeChange('delayStartTime', $event)">
              <view class="picker-box"><text :class="extractTimePart(form.delayStartTime) ? 'picker-text' : 'picker-placeholder'">{{ extractTimePart(form.delayStartTime) || '选择时间' }}</text><text class="picker-arrow">›</text></view>
            </picker>
          </view>
        </view>
        <view class="datetime-col">
          <view class="between"><text class="label">结束时间</text><text class="mini-link" @click="clearDateTime('delayEndTime')">清空</text></view>
          <view class="row">
            <picker class="col" mode="date" :value="getDateValue(form.delayEndTime)" @change="handleDateChange('delayEndTime', $event)">
              <view class="picker-box"><text :class="extractDatePart(form.delayEndTime) ? 'picker-text' : 'picker-placeholder'">{{ extractDatePart(form.delayEndTime) || '选择日期' }}</text><text class="picker-arrow">›</text></view>
            </picker>
            <picker class="col" mode="time" :value="getTimeValue(form.delayEndTime)" @change="handleTimeChange('delayEndTime', $event)">
              <view class="picker-box"><text :class="extractTimePart(form.delayEndTime) ? 'picker-text' : 'picker-placeholder'">{{ extractTimePart(form.delayEndTime) || '选择时间' }}</text><text class="picker-arrow">›</text></view>
            </picker>
          </view>
        </view>
      </view>

      <view v-if="form.reportType === 'progress'" class="form-item">
        <view class="between"><text class="label">预计完成</text><text class="mini-link" @click="clearDateTime('estimatedCompletion')">清空</text></view>
        <view class="row">
          <picker class="col" mode="date" :value="getDateValue(form.estimatedCompletion)" @change="handleDateChange('estimatedCompletion', $event)">
            <view class="picker-box"><text :class="extractDatePart(form.estimatedCompletion) ? 'picker-text' : 'picker-placeholder'">{{ extractDatePart(form.estimatedCompletion) || '选择日期' }}</text><text class="picker-arrow">›</text></view>
          </picker>
          <picker class="col" mode="time" :value="getTimeValue(form.estimatedCompletion)" @change="handleTimeChange('estimatedCompletion', $event)">
            <view class="picker-box"><text :class="extractTimePart(form.estimatedCompletion) ? 'picker-text' : 'picker-placeholder'">{{ extractTimePart(form.estimatedCompletion) || '选择时间' }}</text><text class="picker-arrow">›</text></view>
          </picker>
        </view>
      </view>

      <view class="form-item"><text class="label">备注</text><textarea v-model="form.remark" class="textarea" placeholder="补充现场执行说明、异常描述等信息" placeholder-class="placeholder" /></view>

      <view class="form-item">
        <view class="between"><text class="label">现场图片</text><text class="mini-link">{{ `${form.images.length}/6` }}</text></view>
        <view class="image-grid">
          <view v-for="(item, index) in form.images" :key="item.path" class="image-card">
            <image class="image-thumb" :src="item.url" mode="aspectFill" @click="previewImages(index)" />
            <view class="remove-btn" @click="removeImage(index)"><text class="remove-text">×</text></view>
          </view>
          <view v-if="form.images.length < 6" class="image-add" @click="chooseImages">
            <text class="image-add-plus">{{ imageUploading ? '...' : '+' }}</text>
            <text class="image-add-label">{{ imageUploading ? '上传中' : '添加图片' }}</text>
          </view>
        </view>
      </view>

      <button class="primary-btn submit-btn" :disabled="saving || imageUploading" @click="submitForm">{{ saving ? '提交中...' : '提交报工' }}</button>
    </view>

    <view v-else class="card section-card">
      <view class="empty-box">
        <text class="empty-text">还没有选中工序节点。</text>
        <button class="primary-btn back-btn" @click="goSelectOrder">返回选择工序</button>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../constants/app'
import { workReportApi } from '../../api/work/workReport'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'
import { useUserStore } from '../../store/user'
import {
  REPORT_TYPES,
  clampProgress,
  composeDateTime,
  createDefaultForm,
  displayText,
  extractDatePart,
  extractPickerValue,
  extractTimePart,
  formatHours,
  getDateValue,
  getSelectedOrder,
  getTimeValue,
  hasText,
  normalizeDateTimeText,
  operationStatusLabel,
  parseDateText,
  parseOptionalNumber,
  scheduleStatusLabel,
  trimText
} from './shared'

const toast = useToast()
const userStore = useUserStore()
const saving = ref(false)
const imageUploading = ref(false)
const loaded = ref(false)
const form = reactive(createDefaultForm())

const hasSelectedOrder = computed(() => hasText(form.orderRef))

function getCurrentUsername() {
  return trimText(userStore.userInfo.value?.nickName || userStore.userInfo.value?.nick_name || userStore.userInfo.value?.userName || userStore.userInfo.value?.username)
}

function syncImageUrls() { form.imageUrls = form.images.map((item) => item.path).join(',') }

function resetForm() {
  const selected = getSelectedOrder()
  Object.assign(form, createDefaultForm(getCurrentUsername()))
  applyOrderSnapshot(selected)
}

function applyOrderSnapshot(payload = {}) {
  if (!payload) return
  form.orderRef = trimText(payload.reference ?? payload.orderRef ?? payload.order_ref)
  form.operationName = trimText(payload.operationName ?? payload.operation_name)
  form.partCode = trimText(payload.partCode ?? payload.part_code)
  form.processName = trimText(payload.processName ?? payload.process_name)
  form.operationplanStatus = trimText(payload.operationplanStatus ?? payload.operationplan_status)
  form.operationStatus = trimText(payload.operationStatus ?? payload.operation_status)
  form.scheduledResource = trimText(payload.scheduledResource ?? payload.scheduled_resource)
  form.planHours = payload.planHours ?? payload.plan_hours ?? ''
  form.quantity = payload.quantity ?? ''
  form.quantityCompleted = payload.quantityCompleted ?? payload.quantity_completed ?? ''
  form.startTime = normalizeDateTimeText(payload.startTime ?? payload.start_time)
  form.endTime = normalizeDateTimeText(payload.endTime ?? payload.end_time)
  form.progress = clampProgress(payload.progress ?? form.progress ?? 0, form.reportType)
  form.resource = trimText(payload.resource) || form.scheduledResource
  form.operator = trimText(payload.operator) || getCurrentUsername()
}

function hydrateFromStorage() {
  const selected = getSelectedOrder()
  Object.assign(form, createDefaultForm(getCurrentUsername()))
  applyOrderSnapshot(selected)
}

function setReportType(value) {
  form.reportType = value
  syncReportTypeDefaults()
}

function syncReportTypeDefaults() {
  form.progress = clampProgress(form.progress, form.reportType)
  if (form.reportType === 'complete' || form.reportType === 'start') form.estimatedCompletion = ''
}

function handleDateChange(field, event) { const nextDate = extractPickerValue(event); if (nextDate) form[field] = composeDateTime(nextDate, extractTimePart(form[field]) || '00:00') }
function handleTimeChange(field, event) { const nextTime = extractPickerValue(event); if (nextTime) form[field] = composeDateTime(extractDatePart(form[field]) || getDateValue(''), nextTime) }
function clearDateTime(field) { form[field] = '' }
function handleProgressChanging(event) { form.progress = clampProgress(event?.detail?.value ?? 0, form.reportType) }
function handleProgressChange(event) { form.progress = clampProgress(event?.detail?.value ?? 0, form.reportType) }

function validateNumberText(value, label) {
  const text = trimText(value)
  if (!text) return true
  if (Number.isNaN(Number(text))) {
    toast.showToast(`${label}必须为数字`)
    return false
  }
  return true
}

function validateForm() {
  if (!hasText(form.orderRef)) { toast.showToast('请先选择工序节点'); return false }
  if (!validateNumberText(form.actualHours, '实际工时')) return false
  if (!validateNumberText(form.setupHours, '准备工时')) return false
  const startTimestamp = parseDateText(form.delayStartTime)
  const endTimestamp = parseDateText(form.delayEndTime)
  if (startTimestamp != null && endTimestamp != null && startTimestamp > endTimestamp) { toast.showToast('开始时间不能晚于结束时间'); return false }
  if (imageUploading.value) { toast.showToast('图片上传中，请稍候'); return false }
  return true
}

function buildPayload() {
  syncImageUrls()
  return {
    report_type: form.reportType,
    order_ref: trimText(form.orderRef),
    resource: trimText(form.resource) || null,
    operator: trimText(form.operator) || null,
    actual_hours: parseOptionalNumber(form.actualHours),
    setup_hours: parseOptionalNumber(form.setupHours),
    progress: clampProgress(form.progress, form.reportType),
    delay_start_time: normalizeDateTimeText(form.delayStartTime) || null,
    delay_end_time: normalizeDateTimeText(form.delayEndTime) || null,
    estimated_completion: form.reportType === 'progress' ? normalizeDateTimeText(form.estimatedCompletion) || null : null,
    image_urls: trimText(form.imageUrls) || null,
    remark: trimText(form.remark) || null
  }
}

async function chooseImages() {
  if (imageUploading.value) return
  const remainCount = 6 - form.images.length
  if (remainCount <= 0) { toast.showToast('最多上传 6 张图片'); return }
  try {
    const chooseResult = await new Promise((resolve, reject) => {
      uni.chooseImage({ count: remainCount, sizeType: ['compressed'], sourceType: ['album', 'camera'], success: resolve, fail: reject })
    })
    const tempFilePaths = chooseResult?.tempFilePaths || []
    if (!Array.isArray(tempFilePaths) || tempFilePaths.length === 0) return
    imageUploading.value = true
    for (const filePath of tempFilePaths) {
      const uploadResult = await workReportApi.uploadImage(filePath)
      form.images.push({ path: uploadResult.fileName, url: uploadResult.url })
    }
    syncImageUrls()
    toast.showSuccessToast('图片上传成功')
  } catch (error) {
    if (error?.errMsg && String(error.errMsg).includes('cancel')) return
    toast.showErrorToast(error.message || '图片上传失败')
  } finally {
    imageUploading.value = false
  }
}

function previewImages(index) {
  uni.previewImage({ current: form.images[index]?.url, urls: form.images.map((item) => item.url) })
}

function removeImage(index) {
  form.images.splice(index, 1)
  syncImageUrls()
}

async function submitForm() {
  if (saving.value || !validateForm()) return
  saving.value = true
  try {
    const res = await workReportApi.save(buildPayload())
    if (res.code === API_CODE_SUCCESS && res.data?.success === true) {
      toast.showSuccessToast('报工提交成功')
      resetForm()
      return
    }
    toast.showErrorToast(res.message || '报工提交失败')
  } catch (error) {
    toast.showErrorToast(error.message || '报工提交失败')
  } finally {
    saving.value = false
  }
}

function goSelectOrder() {
  uni.navigateBack({
    fail: () => {
      uni.redirectTo({ url: '/pages/work-report/index' })
    }
  })
}

onLoad(async () => {
  const ok = await authGuard()
  if (!ok) return
  hydrateFromStorage()
  loaded.value = true
})

onShow(() => {
  if (loaded.value) hydrateFromStorage()
})
</script>

<style scoped>
.page { min-height: 100vh; background: var(--app-bg); padding: 20rpx 0 40rpx; }
.page-head,.card { margin: 0 24rpx 20rpx; }
.page-head { padding: 12rpx 6rpx 4rpx; }
.page-title { display: block; font-size: 38rpx; font-weight: 700; color: var(--app-text); }
.page-subtitle { display: block; margin-top: 10rpx; font-size: 24rpx; line-height: 1.6; color: var(--app-text-muted); }
.card { background: var(--app-surface); border-radius: 28rpx; border: 2rpx solid var(--app-border); box-shadow: var(--app-shadow); }
.section-card { padding: 28rpx 24rpx; }
.section-head,.row,.between,.selected-head { display: flex; }
.section-head,.between,.selected-head { justify-content: space-between; align-items: center; }
.section-head { margin-bottom: 24rpx; gap: 16rpx; }
.section-title { display: block; font-size: 31rpx; font-weight: 700; color: var(--app-text); }
.section-tip { display: block; margin-top: 8rpx; font-size: 22rpx; color: var(--app-text-muted); }
.ghost-btn,.primary-btn { min-height: 76rpx; border-radius: 18rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; font-weight: 600; }
.ghost-btn { background: var(--app-surface-soft); color: var(--app-text-secondary); border: 2rpx solid var(--app-border); }
.primary-btn { background: var(--app-primary); color: #fff; }
.info-box,.empty-box { padding: 22rpx; border-radius: 20rpx; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); }
.selected-head { margin-bottom: 18rpx; }
.selected-title { font-size: 30rpx; font-weight: 700; color: var(--app-text); }
.selected-ref,.placeholder,.picker-placeholder,.mini-link,.empty-text { color: var(--app-text-muted); }
.selected-ref { font-size: 22rpx; }
.info-grid,.report-type-grid,.image-grid { display: grid; }
.info-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14rpx; }
.info-item { padding: 16rpx 18rpx; border-radius: 16rpx; background: #fff; }
.info-label { display: block; font-size: 22rpx; color: var(--app-text-muted); }
.info-value { display: block; margin-top: 8rpx; font-size: 24rpx; line-height: 1.6; color: var(--app-text); word-break: break-all; }
.form-item { margin-top: 24rpx; }
.label { display: block; margin-bottom: 12rpx; font-size: 24rpx; color: var(--app-text-secondary); }
.required::before { content: '* '; color: var(--app-danger); }
.report-type-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14rpx; }
.report-type-chip { min-height: 88rpx; padding: 0 20rpx; border-radius: 20rpx; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); display: flex; align-items: center; justify-content: center; }
.report-type-chip-active { background: var(--app-primary-soft); border-color: var(--app-primary); }
.report-type-text { font-size: 28rpx; font-weight: 600; color: var(--app-text-secondary); }
.report-type-text-active { color: var(--app-primary); }
.input,.textarea,.picker-box { width: 100%; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); border-radius: 20rpx; }
.input,.picker-box { min-height: 86rpx; padding: 0 24rpx; display: flex; align-items: center; }
.textarea { min-height: 180rpx; padding: 18rpx 24rpx; font-size: 28rpx; color: var(--app-text); }
.col,.datetime-col { flex: 1; min-width: 0; }
.row { gap: 16rpx; }
.picker-text { color: var(--app-text); }
.picker-arrow { margin-left: auto; font-size: 32rpx; color: var(--app-text-muted); }
.progress-text { font-size: 26rpx; font-weight: 700; color: var(--app-primary); }
.datetime-row { display: flex; flex-direction: column; gap: 20rpx; margin-top: 24rpx; }
.image-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16rpx; }
.image-card,.image-add { position: relative; height: 180rpx; border-radius: 18rpx; overflow: hidden; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); }
.image-thumb { width: 100%; height: 100%; }
.image-add { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8rpx; }
.image-add-plus { font-size: 46rpx; color: var(--app-primary); }
.image-add-label { font-size: 22rpx; color: var(--app-text-secondary); }
.remove-btn { position: absolute; right: 10rpx; top: 10rpx; width: 38rpx; height: 38rpx; border-radius: 19rpx; background: rgba(15, 23, 42, 0.58); display: flex; align-items: center; justify-content: center; }
.remove-text { color: #fff; font-size: 24rpx; line-height: 1; }
.submit-btn,.back-btn { margin-top: 24rpx; min-height: 84rpx; font-size: 30rpx; }


/* #ifdef APP-PLUS */
.section-head {
  gap: 0;
}

.section-head > * + * {
  margin-left: 16rpx;
}

.info-grid {
  gap: 0;
}

.info-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 14rpx;
}

.info-grid > *:nth-child(n + 3) {
  margin-top: 14rpx;
}

.report-type-grid {
  gap: 0;
}

.report-type-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 14rpx;
}

.report-type-grid > *:nth-child(n + 3) {
  margin-top: 14rpx;
}

.row {
  gap: 0;
}

.row > * + * {
  margin-left: 16rpx;
}

.datetime-row {
  gap: 0;
}

.datetime-row > * + * {
  margin-top: 20rpx;
}

.image-grid {
  gap: 0;
}

.image-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 16rpx;
}

.image-grid > *:nth-child(n + 4) {
  margin-top: 16rpx;
}

.image-add {
  gap: 0;
}

.image-add > * + * {
  margin-top: 8rpx;
}
/* #endif */
</style>
