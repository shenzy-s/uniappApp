<template>
  <view v-if="visible" class="line-checkin-message">
    <view class="line-checkin-panel">
      <view class="line-checkin-title">{{ mode === 'switch' ? '请选择切换后的产线' : '请选择签到产线' }}</view>
      <view class="line-checkin-options">
        <view
          v-for="line in lineOptions"
          :key="line"
          class="line-checkin-option"
          :class="{ selected: selected === line, disabled: loading || completed || (mode === 'switch' && currentLine === line) }"
          @tap="selectLine(line)"
        >
          <view class="line-checkin-radio"><view v-if="selected === line" class="line-checkin-radio-dot"></view></view>
          <text>{{ line }}产线</text>
          <text v-if="mode === 'switch' && currentLine === line" class="line-checkin-current">当前产线</text>
          <text v-if="selected === line" class="line-checkin-selected">已选择</text>
        </view>
      </view>
      <view v-if="completed" class="line-checkin-success">{{ selected }}产线{{ mode === 'switch' ? '切换' : '签到' }}成功，当前账号产线已更新。</view>
    </view>
  </view>
</template>

<script setup>
const props = defineProps({
  visible: { type: Boolean, default: false },
  selected: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  completed: { type: Boolean, default: false },
  mode: { type: String, default: 'checkin' },
  currentLine: { type: String, default: '' }
})
const emit = defineEmits(['select'])
const lineOptions = ['A', 'B']

function selectLine(line) {
  if (props.loading || props.completed || (props.mode === 'switch' && props.currentLine === line)) return
  emit('select', line)
}
</script>

<style scoped>
.line-checkin-message { width: 100%; padding: 20rpx 24rpx; box-sizing: border-box; }
.line-checkin-panel { width: 88%; max-width: 620rpx; padding: 28rpx 26rpx 24rpx; box-sizing: border-box; border-radius: 20rpx 20rpx 20rpx 6rpx; background: #fff; box-shadow: 0 8rpx 30rpx rgba(25, 45, 75, .1); }
.line-checkin-title { color: #1f2329; font-size: 34rpx; font-weight: 700; text-align: center; }
.line-checkin-options { margin-top: 28rpx; }
.line-checkin-option { display: flex; align-items: center; min-height: 92rpx; margin-top: 16rpx; padding: 0 22rpx; box-sizing: border-box; border: 2rpx solid #dfe3e8; border-radius: 16rpx; color: #303640; background: #fff; font-size: 29rpx; transition: background .15s, border-color .15s; }
.line-checkin-option:first-child { margin-top: 0; }
.line-checkin-option.selected { border-color: #3478f6; color: #1d5ed7; background: #eaf2ff; }
.line-checkin-option.disabled { opacity: .65; }
.line-checkin-radio { width: 34rpx; height: 34rpx; margin-right: 18rpx; box-sizing: border-box; border: 3rpx solid #aeb7c2; border-radius: 50%; background: #fff; display: flex; align-items: center; justify-content: center; }
.selected .line-checkin-radio { border-color: #3478f6; background: #3478f6; }
.line-checkin-radio-dot { width: 12rpx; height: 12rpx; border-radius: 50%; background: #fff; }
.line-checkin-selected { margin-left: auto; color: #3478f6; font-size: 22rpx; }
.line-checkin-current { margin-left: auto; color: #8c959f; font-size: 22rpx; }
.line-checkin-success { margin-top: 22rpx; padding: 16rpx; border-radius: 12rpx; color: #16834b; background: #effaf4; font-size: 24rpx; line-height: 1.5; text-align: center; }
</style>
