<template>
  <uni-popup ref="popup" type="left">
    <view class="drawer">
      <view class="drawer-head">
        <text class="drawer-title">{{ title }}</text>
        <button class="drawer-close" @click="close"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
      </view>
      <scroll-view class="drawer-scroll" scroll-y>
        <view class="drawer-nav">
          <button
            v-for="item in items"
            :key="item.key"
            :class="item.key === activeMode ? 'drawer-link active' : 'drawer-link'"
            @click="selectMode(item.key)"
          >
            <uni-icons v-if="item.icon" :type="item.icon" size="17" color="#334155" />
            <text>{{ item.label }}</text>
          </button>
        </view>
        <slot name="business-tree" />
        <view class="drawer-history">
          <view class="drawer-section-title"><uni-icons type="chat" size="17" color="#64748b" /><text>对话</text></view>
          <slot name="conversation-prefix" />
          <view v-if="loading" class="session-empty">正在读取历史记录...</view>
          <view v-else-if="error" class="session-empty error">{{ error }}</view>
          <view v-else-if="!sessions.length" class="session-empty">暂无对话</view>
          <view v-for="session in sessions" :key="session.id" class="session-item" @click="$emit('select-session', session)">
            <view><text>{{ session.title }}</text><text>{{ session.updatedAtLabel || session.updatedAt || '-' }}</text></view>
            <button @click.stop="$emit('delete-session', session)"><uni-icons type="trash" size="16" color="#94a3b8" /></button>
          </view>
        </view>
      </scroll-view>
    </view>
  </uni-popup>
</template>

<script setup>
import { ref } from 'vue'

defineProps({
  title: { type: String, default: '' },
  activeMode: { type: String, default: '' },
  items: { type: Array, default: () => [] },
  sessions: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' }
})

const emit = defineEmits(['change', 'select-session', 'delete-session'])
const popup = ref(null)

function open() { popup.value?.open('left') }
function close() { popup.value?.close() }
function selectMode(mode) { close(); emit('change', mode) }

defineExpose({ open, close })
</script>

<style scoped>
.drawer{width:560rpx;max-width:82vw;height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px));padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom));background:#f8fafc;box-sizing:border-box;display:flex;flex-direction:column}.drawer-head,.session-item{display:flex;align-items:center;justify-content:space-between;gap:14rpx}.drawer-head{flex:0 0 auto;padding-bottom:18rpx;border-bottom:1rpx solid #e2e8f0}.drawer-title{font-size:30rpx;font-weight:900}.drawer-close,.session-item button{margin:0;padding:0;border:0;background:transparent}.drawer-close{width:58rpx;height:58rpx;border-radius:50%;background:#eef2f7}.drawer-scroll{flex:1;min-height:0}.drawer-nav{padding:18rpx 0;border-bottom:1rpx solid #e2e8f0}.drawer-link{width:100%;height:72rpx;margin:0 0 10rpx;padding:0 18rpx;border:0;border-radius:10rpx;background:transparent;display:flex;align-items:center;justify-content:flex-start;gap:12rpx;font-size:25rpx;font-weight:900}.drawer-link.active{background:#dbe7f6;color:#1d4ed8}.drawer-history{padding:18rpx 0 30rpx}.drawer-section-title{display:flex;gap:10rpx;padding:0 14rpx 14rpx;color:#64748b;font-size:27rpx;font-weight:900}.session-empty{padding:16rpx 14rpx;color:#94a3b8;font-size:24rpx}.session-empty.error{color:#dc2626}.session-item{width:100%;padding:14rpx;border-top:1rpx solid #e2e8f0;text-align:left}.session-item>view{display:grid;gap:4rpx;min-width:0}.session-item text:first-child{font-size:23rpx;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.session-item text:last-child{font-size:20rpx;color:#94a3b8}.session-item button{width:48rpx;height:48rpx}
</style>
