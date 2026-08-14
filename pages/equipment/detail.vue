<template>
  <view class="equipment-detail-page">
    <workbench-reminder />
    <scroll-view class="page-body" scroll-y>
      <loading v-if="loading" text="设备详情加载中..." />

      <empty v-else-if="!loading && !detail.id" text="未找到对应设备" />

      <view v-else class="detail-card">
        <view class="detail-head">
          <view class="title-group">
            <text class="detail-title">{{ detail.equipmentName || detail.equipmentCode || '主资源详情' }}</text>
            <text class="detail-subtitle">{{ detail.equipmentCode || '-' }}</text>
          </view>
          <view :class="getEquipmentStatusClass(detail.status)">
            <text class="status-tag-text">{{ getEquipmentStatusLabel(detail.status) }}</text>
          </view>
        </view>

        <view class="info-section">
          <view class="info-row">
            <text class="info-label">类别</text>
            <text class="info-value">{{ detail.category || '-' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">产能</text>
            <text class="info-value">{{ detail.productionCapacity || '-' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">品牌</text>
            <text class="info-value">{{ detail.brand || '-' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">系统软件</text>
            <text class="info-value">{{ detail.systemSoftware || '-' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">机台行程</text>
            <text class="info-value">{{ detail.travelRange || '-' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">设备型号</text>
            <text class="info-value">{{ detail.model || '-' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">使用部门</text>
            <text class="info-value">{{ detail.department || '-' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">启用年月</text>
            <text class="info-value">{{ detail.commissionYearMonth || '-' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">加工精度</text>
            <text class="info-value">{{ detail.machiningAccuracy || '-' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">可加工工序</text>
            <text class="info-value">{{ getEquipmentProcessText(detail) }}</text>
          </view>
          <view class="info-row info-row-top">
            <text class="info-label">可加工范围</text>
            <text class="info-value multiline">{{ detail.machiningRange || '-' }}</text>
          </view>
          <view class="info-row info-row-top">
            <text class="info-label">备注</text>
            <text class="info-value multiline">{{ detail.remark || '-' }}</text>
          </view>
        </view>

        <view class="action-bar">
          <button class="ghost-btn" @click="handleBack">返回</button>
          <button class="primary-btn" @click="handleEdit">编辑主资源</button>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import Empty from '../../components/empty/empty.vue'
import Loading from '../../components/loading/loading.vue'
import { equipmentApi } from './api/system/equipment'
import { authGuard } from './router/guard'
import { useToast } from './hooks/useToast'
import {
  createEquipmentForm,
  getEquipmentProcessText,
  getEquipmentStatusClass,
  getEquipmentStatusLabel,
  normalizeEquipment
} from './utils/equipment'

const toast = useToast()
const detail = reactive(createEquipmentForm())
const loading = ref(false)

function handleBack() {
  uni.navigateBack()
}

function handleEdit() {
  uni.navigateTo({ url: `/pages/equipment/form?id=${encodeURIComponent(detail.id)}` })
}

async function loadDetail(id) {
  loading.value = true
  try {
    const res = await equipmentApi.get(id)
    Object.assign(detail, createEquipmentForm(), normalizeEquipment(res?.data || res || {}))
  } catch (error) {
    Object.assign(detail, createEquipmentForm())
    toast.showErrorToast(error.message || '加载设备详情失败')
  } finally {
    loading.value = false
  }
}

onLoad(async (options) => {
  const allowed = await authGuard(['system:equipment:list'])
  if (!allowed) {
    return
  }

  if (!options?.id) {
    toast.showToast('缺少设备ID')
    return
  }

  loadDetail(options.id)
})
</script>

<style scoped>
.equipment-detail-page {
  min-height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));
  background: var(--app-bg);
}

.hero {
  margin: 24rpx 24rpx 0;
  padding: 28rpx 24rpx;
  background: var(--app-surface);
  border-radius: var(--app-radius-lg);
  box-shadow: var(--app-shadow);
}

.hero-title {
  display: block;
  font-size: 36rpx;
  font-weight: 700;
  color: var(--app-text);
}

.hero-subtitle {
  display: block;
  margin-top: 10rpx;
  font-size: 24rpx;
  line-height: 1.7;
  color: var(--app-text-muted);
}

.page-body {
  height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px) - 150rpx);
  min-height: 0;
  padding-bottom: env(safe-area-inset-bottom);
  box-sizing: border-box;
}

.detail-card {
  margin: 24rpx;
  background: var(--app-surface);
  border-radius: var(--app-radius-lg);
  padding: 24rpx;
  box-shadow: var(--app-shadow);
}

.detail-head,
.info-row,
.action-bar {
  display: flex;
}

.detail-head {
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 24rpx;
}

.title-group {
  flex: 1;
}

.detail-title {
  display: block;
  font-size: 34rpx;
  font-weight: 700;
  color: var(--app-text);
}

.detail-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--app-text-muted);
}

.info-section {
  border-radius: 20rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
  padding: 0 22rpx;
}

.info-row {
  align-items: center;
  justify-content: space-between;
  gap: 18rpx;
  padding: 18rpx 0;
  border-bottom: 2rpx solid var(--app-border);
}

.info-row:last-child {
  border-bottom: none;
}

.info-row-top {
  align-items: flex-start;
}

.info-label {
  width: 150rpx;
  font-size: 24rpx;
  color: var(--app-text-muted);
}

.info-value {
  flex: 1;
  font-size: 26rpx;
  line-height: 1.7;
  color: var(--app-text);
  text-align: right;
  word-break: break-all;
}

.multiline {
  text-align: left;
}

.action-bar {
  gap: 12rpx;
  margin-top: 24rpx;
}

.primary-btn,
.ghost-btn {
  flex: 1;
  min-height: 80rpx;
  border-radius: 18rpx;
  font-size: 28rpx;
  font-weight: 600;
}

.primary-btn {
  background: var(--app-primary);
  color: #ffffff;
}

.ghost-btn {
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
  border: 2rpx solid var(--app-border);
}

.status-tag {
  min-width: 108rpx;
  height: 48rpx;
  padding: 0 14rpx;
  border-radius: 999px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.status-normal {
  background: var(--app-success-soft);
}

.status-maintain {
  background: var(--app-warning-soft);
}

.status-stop {
  background: var(--app-danger-soft);
}

.status-unknown {
  background: var(--app-surface-soft);
}

.status-tag-text {
  font-size: 22rpx;
  font-weight: 600;
  color: var(--app-text-secondary);
}


/* #ifdef APP-PLUS */
.detail-head {
  gap: 0;
}

.detail-head > * + * {
  margin-left: 16rpx;
}

.info-row {
  gap: 0;
}

.info-row > * + * {
  margin-left: 18rpx;
}

.action-bar {
  gap: 0;
}

.action-bar > * + * {
  margin-left: 12rpx;
}
/* #endif */
</style>
