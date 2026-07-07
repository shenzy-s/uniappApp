<template>
  <workbench-reminder />
  <scroll-view class="page" scroll-y>
    <view v-if="hasRecord" class="card hero-card">
      <view class="hero-head">
        <view :class="reportTypeClass(record.reportType)"><text class="tag-text">{{ reportTypeLabel(record.reportType) }}</text></view>
        <text class="hero-time">{{ formatDateTime(record.reportTime) }}</text>
      </view>
      <text class="hero-title">{{ `${displayText(record.partCode)} / ${displayText(record.processName)}` }}</text>
      <text class="hero-subtitle">节点 {{ displayText(record.orderRef) }}</text>
    </view>

    <view v-if="hasRecord" class="card section-card">
      <text class="section-title">基本信息</text>
      <view class="info-list">
        <view class="info-item"><text class="info-label">工序节点</text><text class="info-value">{{ displayText(record.orderRef) }}</text></view>
        <view class="info-item"><text class="info-label">零件</text><text class="info-value">{{ displayText(record.partCode) }}</text></view>
        <view class="info-item"><text class="info-label">工序</text><text class="info-value">{{ displayText(record.processName) }}</text></view>
        <view class="info-item"><text class="info-label">报工类型</text><text class="info-value">{{ reportTypeLabel(record.reportType) }}</text></view>
        <view class="info-item"><text class="info-label">当前状态</text><text class="info-value">{{ operationStatusLabel(record.operationStatus) }}</text></view>
        <view class="info-item"><text class="info-label">排产状态</text><text class="info-value">{{ scheduleStatusLabel(record.operationplanStatus) }}</text></view>
        <view class="info-item"><text class="info-label">报工进度</text><text class="info-value">{{ formatPercent(record.progress) }}</text></view>
        <view class="info-item"><text class="info-label">设备资源</text><text class="info-value">{{ displayText(record.resource || record.scheduledResource) }}</text></view>
        <view class="info-item"><text class="info-label">操作人员</text><text class="info-value">{{ displayText(record.operator) }}</text></view>
        <view class="info-item"><text class="info-label">计划工时</text><text class="info-value">{{ formatHours(record.planHours) }}</text></view>
        <view class="info-item"><text class="info-label">实际工时</text><text class="info-value">{{ formatHours(record.actualHours) }}</text></view>
        <view class="info-item"><text class="info-label">准备工时</text><text class="info-value">{{ formatHours(record.setupHours) }}</text></view>
      </view>
    </view>

    <view v-if="hasRecord" class="card section-card">
      <text class="section-title">时间信息</text>
      <view class="info-list">
        <view class="info-item"><text class="info-label">报工时间</text><text class="info-value">{{ formatDateTime(record.reportTime) }}</text></view>
        <view class="info-item"><text class="info-label">开始时间</text><text class="info-value">{{ formatDateTime(record.delayStartTime) }}</text></view>
        <view class="info-item"><text class="info-label">结束时间</text><text class="info-value">{{ formatDateTime(record.delayEndTime) }}</text></view>
        <view class="info-item"><text class="info-label">预计完成</text><text class="info-value">{{ formatDateTime(record.estimatedCompletion) }}</text></view>
      </view>
    </view>

    <view v-if="hasRecord" class="card section-card">
      <text class="section-title">备注说明</text>
      <text class="remark-text">{{ hasText(record.remark) ? record.remark : '-' }}</text>
    </view>

    <view v-if="hasRecord && record.images.length > 0" class="card section-card">
      <text class="section-title">现场图片</text>
      <view class="image-grid">
        <image v-for="(item, index) in record.images" :key="item.path" class="image-thumb" :src="item.url" mode="aspectFill" @click="previewImages(index)" />
      </view>
    </view>

    <view v-if="!hasRecord" class="card section-card">
      <view class="empty-box">
        <text class="empty-text">当前没有可查看的报工记录。</text>
      </view>
    </view>
  </scroll-view>
</template>

<script setup>
import { computed, reactive } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { authGuard } from '../../router/guard'
import {
  displayText,
  formatDateTime,
  formatHours,
  formatPercent,
  getSelectedReport,
  hasText,
  operationStatusLabel,
  reportTypeClass,
  reportTypeLabel,
  scheduleStatusLabel
} from './shared'

const record = reactive(createEmptyRecord())
const hasRecord = computed(() => hasText(record.orderRef) || record.id != null)

function createEmptyRecord() {
  return {
    id: '',
    reportType: '',
    orderRef: '',
    partCode: '',
    processName: '',
    operationplanStatus: '',
    operationStatus: '',
    scheduledResource: '',
    resource: '',
    operator: '',
    planHours: '',
    progress: '',
    delayStartTime: '',
    delayEndTime: '',
    estimatedCompletion: '',
    actualHours: '',
    setupHours: '',
    remark: '',
    reportTime: '',
    images: []
  }
}

function hydrateRecord() {
  Object.assign(record, createEmptyRecord(), getSelectedReport() || {})
}

function previewImages(index) {
  uni.previewImage({ current: record.images[index]?.url, urls: record.images.map((item) => item.url) })
}

onLoad(async () => {
  const ok = await authGuard(['production:workReport:list', 'work:report:list'])
  if (!ok) return
  hydrateRecord()
})

onShow(() => {
  hydrateRecord()
})
</script>

<style scoped>
.page { min-height: 100vh; background: var(--app-bg); padding: 20rpx 0 40rpx; }
.page-head,.card { margin: 0 24rpx 20rpx; }
.page-head { padding: 12rpx 6rpx 4rpx; }
.page-title { display: block; font-size: 38rpx; font-weight: 700; color: var(--app-text); }
.page-subtitle { display: block; margin-top: 10rpx; font-size: 24rpx; line-height: 1.6; color: var(--app-text-muted); }
.card { background: var(--app-surface); border-radius: 28rpx; border: 2rpx solid var(--app-border); box-shadow: var(--app-shadow); }
.hero-card,.section-card { padding: 28rpx 24rpx; }
.hero-head { display: flex; justify-content: space-between; align-items: center; }
.hero-time,.empty-text { color: var(--app-text-muted); }
.hero-time { font-size: 22rpx; }
.hero-title { display: block; margin-top: 18rpx; font-size: 32rpx; font-weight: 700; color: var(--app-text); }
.hero-subtitle { display: block; margin-top: 10rpx; font-size: 24rpx; color: var(--app-text-muted); }
.section-title { display: block; margin-bottom: 20rpx; font-size: 30rpx; font-weight: 700; color: var(--app-text); }
.info-list { display: flex; flex-direction: column; gap: 12rpx; }
.info-item { display: flex; justify-content: space-between; gap: 20rpx; padding: 18rpx 20rpx; border-radius: 18rpx; background: var(--app-surface-soft); }
.info-label { flex: none; font-size: 22rpx; color: var(--app-text-muted); }
.info-value { flex: 1; text-align: right; font-size: 24rpx; line-height: 1.6; color: var(--app-text); word-break: break-all; }
.remark-text { font-size: 26rpx; line-height: 1.8; color: var(--app-text-secondary); }
.image-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16rpx; }
.image-thumb { width: 100%; height: 200rpx; border-radius: 18rpx; }
.empty-box { padding: 22rpx; border-radius: 20rpx; background: var(--app-surface-soft); border: 2rpx solid var(--app-border); }
.tag { min-width: 92rpx; min-height: 46rpx; padding: 0 16rpx; border-radius: 999rpx; display: flex; align-items: center; justify-content: center; }
.tag-primary { background: var(--app-primary-soft); }
.tag-warning { background: var(--app-warning-soft); }
.tag-success { background: var(--app-success-soft); }
.tag-muted { background: var(--app-surface-soft); }
.tag-text { font-size: 22rpx; font-weight: 600; color: var(--app-text-secondary); }


/* #ifdef APP-PLUS */
.info-list {
  gap: 0;
}

.info-list > * + * {
  margin-top: 12rpx;
}

.info-item {
  gap: 0;
}

.info-item > * + * {
  margin-left: 20rpx;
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
/* #endif */
</style>
