<template>
  <view class="session-drawer-list">
    <view v-if="!sessions.length" class="empty">暂无历史会话</view>
    <view v-for="item in sessions" :key="item.sessionId" :class="['session', activeId === item.sessionId ? 'active' : '']" @click="$emit('open', item)">
      <view class="main">
        <view class="title-row"><text>{{ item.title || 'AI 对话' }}</text><text v-if="item.hasUnread" class="unread">未读</text></view>
        <text class="time">{{ item.updatedAt || '' }}</text>
      </view>
      <button @click.stop="$emit('archive', item)">{{ item.archived ? '恢复' : '归档' }}</button>
      <button @click.stop="$emit('remove', item)">删除</button>
    </view>
  </view>
</template>

<script setup>
defineProps({ sessions: { type: Array, default: () => [] }, activeId: { type: String, default: '' } })
defineEmits(['open', 'archive', 'remove'])
</script>

<style scoped>
.empty { padding:28rpx 0; color:#94a3b8; text-align:center; font-size:23rpx; }
.session { padding:14rpx 10rpx; border-radius:12rpx; display:flex; align-items:center; gap:8rpx; }
.session.active { background:#eff6ff; }
.main { flex:1; min-width:0; }
.title-row { display:flex; align-items:center; gap:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; }
.unread { color:#dc2626; font-size:19rpx; }
.time { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; }
.session button { width:auto; min-height:48rpx; margin:0; padding:0 10rpx; border:0; background:#f1f5f9; color:#475569; font-size:20rpx; }
</style>
