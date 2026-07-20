<template>
  <view v-if="actions.length" class="action-list">
    <button v-for="action in actions" :key="action.id" class="action-button" :disabled="busy" @click="$emit('action', action)">
      <text class="action-title">{{ action.title || action.label || '继续处理' }}</text>
      <text v-if="action.description" class="action-description">{{ action.description }}</text>
    </button>
  </view>
</template>

<script setup>
import { computed } from 'vue'
import { normalizeAiUiAction } from '../../utils/aiConversationContract'

const props = defineProps({ items: { type: Array, default: () => [] }, busy: Boolean })
defineEmits(['action'])
const actions = computed(() => props.items.map(normalizeAiUiAction).filter(Boolean))
</script>

<style scoped>
.action-list { margin-top:14rpx; display:flex; flex-direction:column; gap:10rpx; }
.action-button { min-height:74rpx; margin:0; padding:14rpx 18rpx; border:2rpx solid #bfdbfe; border-radius:14rpx; background:#eff6ff; color:#1d4ed8; text-align:left; }
.action-title,.action-description { display:block; font-size:24rpx; line-height:1.4; }
.action-title { font-weight:900; }
.action-description { margin-top:5rpx; color:#475569; font-size:21rpx; }
</style>
