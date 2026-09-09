<template>
  <view :class="['role-ai-workbench-header', { 'is-chairman-mode': modeVariant === 'chairman', 'has-supplier-tabs': modeVariant === 'chairman' || modeVariant === 'supplier' }]">
    <view class="role-ai-workbench-head">
      <view class="role-ai-menu-button" role="button" aria-label="打开工作台菜单" @click="$emit('open-drawer')">
        <uni-icons type="bars" size="21" color="#334155" />
      </view>
      <view class="role-ai-title-copy">
        <text class="role-ai-title">{{ title }}</text>
        <text v-if="subtitle" class="role-ai-subtitle">{{ subtitle }}</text>
      </view>
      <slot name="notification" />
    </view>

    <scroll-view class="role-ai-mode-scroll" scroll-x :show-scrollbar="false">
      <view class="role-ai-mode-tabs">
        <view
          v-for="item in modeItems"
          :key="item.key"
          :class="item.key === activeMode ? 'role-ai-mode-tab active' : 'role-ai-mode-tab'"
          role="tab"
          :aria-selected="item.key === activeMode"
          @click="$emit('change-mode', item.key)"
        >
          <uni-icons
            v-if="item.icon"
            :type="item.icon"
            size="16"
            :color="modeVariant === 'chairman' || modeVariant === 'supplier' ? '#334155' : item.key === activeMode ? '#176b4d' : '#475569'"
          />
          <text>{{ item.label }}</text>
          <text v-if="item.badge !== undefined && item.badge !== null" class="role-ai-mode-badge">{{ item.badge }}</text>
          <view :class="item.key === activeMode ? 'role-ai-mode-indicator active' : 'role-ai-mode-indicator'" />
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  subtitle: { type: String, default: '' },
  activeMode: { type: String, required: true },
  modeItems: { type: Array, default: () => [] },
  modeVariant: { type: String, default: '' }
})

defineEmits(['open-drawer', 'change-mode'])
</script>

<style scoped>
.role-ai-workbench-header{flex:0 0 auto;background:#fff;border-bottom:1rpx solid #dbe4ef}.role-ai-workbench-head{min-height:112rpx;padding:18rpx 24rpx 14rpx;display:flex;align-items:center;gap:16rpx;box-sizing:border-box}.role-ai-menu-button{flex:0 0 58rpx;width:58rpx;height:58rpx;margin:0;padding:0;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:flex;align-items:center;justify-content:center}.role-ai-title-copy{min-width:0;flex:1;display:grid;gap:4rpx}.role-ai-title{overflow:hidden;color:#0f172a;font-size:32rpx;font-weight:900;line-height:1.25;text-overflow:ellipsis;white-space:nowrap}.role-ai-subtitle{overflow:hidden;color:#64748b;font-size:21rpx;line-height:1.3;text-overflow:ellipsis;white-space:nowrap}.role-ai-mode-scroll{width:100%;white-space:nowrap;border-top:1rpx solid #eef2f7}.role-ai-mode-tabs{min-width:max-content;padding:0 20rpx;display:flex;align-items:stretch;gap:26rpx;box-sizing:border-box}.role-ai-mode-tab{position:relative;min-width:132rpx;height:82rpx;margin:0;padding:0;border:0;background:transparent;color:#64748b;display:inline-flex;align-items:center;justify-content:center;gap:8rpx;font-size:24rpx;font-weight:800}.role-ai-mode-tab.active{color:#176b4d}.role-ai-mode-badge{min-width:30rpx;height:30rpx;padding:0 7rpx;border-radius:999rpx;background:#ef4444;color:#fff;font-size:18rpx;line-height:30rpx;text-align:center;box-sizing:border-box}.role-ai-mode-indicator{position:absolute;right:0;bottom:0;left:0;height:4rpx;background:transparent}.role-ai-mode-indicator.active{background:#176b4d}
.role-ai-workbench-header.has-supplier-tabs .role-ai-menu-button{border:0;background:transparent;box-shadow:none}.role-ai-workbench-header.has-supplier-tabs .role-ai-mode-scroll{height:98rpx;border-top:0;border-bottom:0;background:#edf4fb;white-space:normal;box-sizing:border-box}.role-ai-workbench-header.has-supplier-tabs .role-ai-mode-tabs{display:grid;width:100%;min-width:0;height:98rpx;grid-template-columns:repeat(3,minmax(0,1fr));gap:10rpx;padding:14rpx 20rpx;box-sizing:border-box}.role-ai-workbench-header.has-supplier-tabs .role-ai-mode-tab{min-width:0;height:70rpx;min-height:70rpx;padding:0 12rpx;border:0;border-radius:12rpx;background:transparent;color:#0f172a;gap:8rpx;font-size:25rpx;font-weight:900}.role-ai-workbench-header.has-supplier-tabs .role-ai-mode-tab.active{background:#dce8f5;color:#0f172a;box-shadow:none}.role-ai-workbench-header.has-supplier-tabs .role-ai-mode-badge{background:#ef4444;color:#fff}.role-ai-workbench-header.has-supplier-tabs .role-ai-mode-indicator{display:none}
</style>
