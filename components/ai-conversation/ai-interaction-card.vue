<template>
  <view v-if="normalized" class="interaction-card">
    <text class="interaction-title">{{ normalized.title || '需要处理' }}</text>
    <text v-if="normalized.message || normalized.description" class="interaction-message">{{ normalized.message || normalized.description }}</text>
    <view class="actions">
      <button v-for="(option, index) in normalized.options" :key="String(option.value ?? index)" :disabled="busy" @click="$emit('submit', normalized, option.value)">
        {{ option.label || option.title || option.value }}
      </button>
      <button v-if="!normalized.options.length" :disabled="busy" @click="$emit('submit', normalized, true)">
        {{ normalized.submitLabel || '前往业务页面处理' }}
      </button>
    </view>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { normalizeAiInteraction } from '../../utils/aiConversationContract'

const props = defineProps({ interaction: { type: Object, default: null }, busy: Boolean })
defineEmits(['submit'])
const normalized = computed(() => normalizeAiInteraction(props.interaction))
</script>

<style scoped>
.interaction-card { margin-top:14rpx; padding:18rpx; border:2rpx solid #fed7aa; border-radius:14rpx; background:#fff7ed; }
.interaction-title,.interaction-message { display:block; }
.interaction-title { color:#9a3412; font-size:25rpx; font-weight:900; }
.interaction-message { margin-top:8rpx; color:#475569; font-size:22rpx; line-height:1.5; }
.actions { margin-top:14rpx; display:flex; flex-wrap:wrap; gap:10rpx; }
.actions button { min-height:62rpx; margin:0; padding:0 18rpx; border:0; border-radius:12rpx; background:#2563eb; color:#fff; font-size:23rpx; font-weight:800; }
</style>
