<template>
  <view v-if="progress" class="design-upload-progress-card" :class="`is-${progress.state}`" aria-live="polite">
    <view class="progress-head">
      <view class="progress-title-wrap">
        <uni-icons :type="progress.state === 'completed' ? 'checkbox-filled' : progress.state === 'failed' ? 'close' : 'upload'" size="19" :color="progress.state === 'failed' ? '#b91c1c' : '#2563eb'" />
        <view class="progress-title-copy">
          <text class="progress-title">{{ progress.state === 'completed' ? '图纸处理完成' : progress.state === 'failed' ? '图纸处理未完成' : '图纸处理中' }}</text>
          <text class="progress-file">{{ progress.fileName }}</text>
        </view>
      </view>
      <text class="progress-percent">{{ Math.round(Number(progress.percent) || 0) }}%</text>
    </view>
    <view class="progress-track"><view class="progress-fill" :style="{ width: `${Math.min(100, Math.max(0, Number(progress.percent) || 0))}%` }" /></view>
    <view class="progress-stage-list">
      <view v-for="(stage, index) in steps" :key="stage" :class="stageClass(index)">
        <view class="stage-marker"><uni-icons v-if="index < progress.stepIndex || progress.state === 'completed'" type="checkmarkempty" size="14" color="#fff" /><text v-else>{{ index + 1 }}</text></view>
        <text class="progress-stage-label">{{ stage.replace(/^正在/, '') }}</text>
      </view>
    </view>
    <text v-if="progress.error" class="progress-error">{{ progress.error }}</text>
  </view>
</template>

<script setup>
import { DESIGN_UPLOAD_PROGRESS_STEPS } from '../utils/designUploadProgress'

const props = defineProps({
  progress: {
    type: Object,
    default: null
  }
})

const steps = DESIGN_UPLOAD_PROGRESS_STEPS
function stageClass(index) {
  if (props.progress?.state === 'completed' || index < Number(props.progress?.stepIndex || 0)) return 'progress-stage is-completed'
  if (props.progress?.state === 'failed' && index === Number(props.progress?.stepIndex || 0)) return 'progress-stage is-failed'
  if (index === Number(props.progress?.stepIndex || 0)) return 'progress-stage is-active'
  return 'progress-stage'
}
</script>

<style scoped>
.design-upload-progress-card { margin:0 0 18rpx; padding:22rpx; border:1rpx solid #bfdbfe; border-radius:14rpx; background:#eff6ff; box-sizing:border-box; }
.design-upload-progress-card.is-completed { border-color:#bbf7d0; background:#f0fdf4; }
.design-upload-progress-card.is-failed { border-color:#fecaca; background:#fef2f2; }
.progress-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.progress-title-wrap { min-width:0; display:flex; align-items:center; gap:12rpx; }
.progress-title-copy { min-width:0; display:grid; gap:4rpx; }
.progress-title { color:#0f172a; font-size:25rpx; font-weight:900; }
.progress-file { overflow:hidden; color:#64748b; font-size:21rpx; text-overflow:ellipsis; white-space:nowrap; }
.progress-percent { flex:0 0 auto; color:#2563eb; font-size:29rpx; font-weight:900; }
.is-completed .progress-percent { color:#15803d; }
.is-failed .progress-percent { color:#b91c1c; }
.progress-track { height:12rpx; margin-top:18rpx; border-radius:999rpx; background:#dbeafe; overflow:hidden; }
.progress-fill { height:100%; border-radius:inherit; background:#2563eb; transition:width .25s ease; }
.is-completed .progress-fill { background:#16a34a; }
.is-failed .progress-fill { background:#dc2626; }
.progress-stage-list { margin-top:20rpx; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.progress-stage { min-width:0; display:grid; justify-items:center; gap:8rpx; color:#94a3b8; font-size:18rpx; line-height:1.3; text-align:center; }
.progress-stage-label { display:block; overflow:hidden; max-width:100%; text-overflow:ellipsis; white-space:nowrap; }
.progress-stage.is-active { color:#1d4ed8; font-weight:800; }
.progress-stage.is-completed { color:#15803d; font-weight:800; }
.progress-stage.is-failed { color:#b91c1c; font-weight:800; }
.stage-marker { width:34rpx; height:34rpx; border:2rpx solid #cbd5e1; border-radius:50%; display:flex; align-items:center; justify-content:center; box-sizing:border-box; color:#94a3b8; font-size:17rpx; }
.is-active .stage-marker { border-color:#2563eb; background:#dbeafe; color:#1d4ed8; }
.is-completed .stage-marker { border-color:#16a34a; background:#16a34a; }
.is-failed .stage-marker { border-color:#dc2626; background:#fee2e2; color:#b91c1c; }
.progress-error { display:block; margin-top:16rpx; color:#b91c1c; font-size:21rpx; line-height:1.45; }
@media (max-width: 380px) {
  .progress-stage-list { grid-template-columns:repeat(2, minmax(0, 1fr)); row-gap:14rpx; }
  .progress-stage-label { white-space:normal; }
}
</style>
