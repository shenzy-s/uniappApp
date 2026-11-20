<template>
  <view class="expandable-text-host" :class="{ expanded: isExpanded }" @tap.stop="toggle">
    <view v-if="isExpanded" class="expandable-text-backdrop" @tap.stop="collapse"></view>
    <text class="expandable-text-value">{{ displayValue }}</text>
  </view>
</template>

<script setup>
import { computed, onBeforeUnmount } from 'vue'
import {
  activeExpandableTextId,
  collapseExpandableText,
  createExpandableTextId
} from '../utils/expandableText'

const props = defineProps({
  value: { type: [String, Number], default: '' },
  emptyText: { type: String, default: '--' }
})

const instanceId = createExpandableTextId()
const displayValue = computed(() => {
  const value = props.value == null ? '' : String(props.value)
  return value || props.emptyText
})
const isExpanded = computed(() => activeExpandableTextId.value === instanceId)

function toggle() {
  activeExpandableTextId.value = isExpanded.value ? '' : instanceId
}

function collapse() {
  collapseExpandableText()
}

onBeforeUnmount(() => {
  if (isExpanded.value) collapse()
})
</script>

<style>
.expandable-text-host {
  position: relative;
  display: block;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  overflow: hidden;
}

.expandable-text-value {
  position: relative;
  z-index: 1;
  display: block;
  width: 100%;
  min-width: 0;
  max-width: 100%;
  box-sizing: border-box;
  overflow: hidden;
  line-height: 1.4;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.expandable-text-host.expanded {
  z-index: 10001;
  overflow: visible;
}

.expandable-text-host.expanded .expandable-text-value {
  padding: 8rpx 10rpx;
  border-radius: 6rpx;
  background: #ffffff;
  box-shadow: 0 4rpx 18rpx rgba(31, 35, 41, 0.16);
  overflow: visible;
  overflow-wrap: anywhere;
  text-overflow: clip;
  white-space: normal;
  word-break: break-word;
}

.expandable-text-backdrop {
  position: fixed;
  z-index: 10000;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  background: transparent;
}
</style>
