<template>
  <view class="page" :style="safeAreaStyle">
    <view class="head">
      <view class="title">问题反馈</view>
      <view class="sub">请描述遇到的问题，提交后由管理人员处理</view>
    </view>
    <view class="section">
      <textarea v-model="content" class="textarea" maxlength="4000" placeholder="请输入问题或建议" />
      <view class="count">{{ content.length }}/4000</view>
      <button class="primary" :disabled="submitting" @tap="submit">{{ submitting ? '正在提交' : '提交反馈' }}</button>
    </view>
    <view v-if="submitted" class="success">反馈已提交，感谢你的反馈。</view>

    <view v-if="isManagement" class="section feedback-list-section">
      <view class="section-head">
        <view class="section-title">反馈列表</view>
        <view class="refresh" @tap="loadFeedbacks">刷新</view>
      </view>
      <view v-if="feedbackLoading" class="empty">正在读取反馈...</view>
      <view v-else-if="!feedbacks.length" class="empty">暂无反馈</view>
      <view v-for="item in feedbacks" :key="item.id" class="feedback-item">
        <view class="feedback-meta">账号：{{ item.account }}　时间：{{ formatTime(item.time) }}</view>
        <textarea v-model="item.content" class="feedback-content" maxlength="4000" />
        <button class="save-feedback" :disabled="savingId === item.id" @tap="saveFeedback(item)">
          {{ savingId === item.id ? '正在保存' : '保存修改' }}
        </button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { listBackendFeedback, submitBackendFeedback, updateBackendFeedback } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const content = ref('')
const submitting = ref(false)
const submitted = ref(false)
const isManagement = computed(() => {
  const current = getCurrentUser()
  return !!(current && ['admin', 'administrator', 'manager', 'system_admin'].includes(current.role))
})
const feedbacks = ref([])
const feedbackLoading = ref(false)
const savingId = ref(null)

onShow(() => {
  if (!getCurrentUser()) uni.navigateBack()
  if (isManagement.value) void loadFeedbacks()
})

async function loadFeedbacks() {
  feedbackLoading.value = true
  try {
    feedbacks.value = await listBackendFeedback()
  } catch (error) {
    uni.showToast({ title: error.message || '反馈读取失败', icon: 'none' })
  } finally {
    feedbackLoading.value = false
  }
}

async function submit() {
  const value = content.value.trim()
  if (!value) return uni.showToast({ title: '请输入反馈内容', icon: 'none' })
  submitting.value = true
  submitted.value = false
  try {
    await submitBackendFeedback(value)
    content.value = ''
    submitted.value = true
  } catch (error) {
    uni.showToast({ title: error.message || '反馈提交失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

async function saveFeedback(item) {
  const content = String(item.content || '').trim()
  if (!content) return uni.showToast({ title: '反馈内容不能为空', icon: 'none' })
  savingId.value = item.id
  try {
    const result = await updateBackendFeedback(item.id, content)
    item.content = result.content
    uni.showToast({ title: '反馈已修改', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '反馈修改失败', icon: 'none' })
  } finally {
    savingId.value = null
  }
}

function formatTime(value) {
  return String(value || '').replace('T', ' ').replace(/\.\d+(?=[+-]\d\d:\d\d$|Z$)/, '')
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 40rpx 24rpx 48rpx; padding-top: calc(40rpx + env(safe-area-inset-top)); padding-top: calc(40rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); background: #f5f6f8; }
.head { margin-bottom: 24rpx; }
.title { color: #1f2329; font-size: 38rpx; font-weight: 700; }
.sub { margin-top: 10rpx; color: #8c959f; font-size: 24rpx; }
.section { padding: 24rpx; background: #fff; border-radius: 12rpx; }
.feedback-list-section { margin-top: 20rpx; }
.section-head { display: flex; align-items: center; justify-content: space-between; }
.section-title { color: #1f2329; font-size: 29rpx; font-weight: 700; }
.refresh { color: #4d6bfe; font-size: 23rpx; }
.feedback-item { padding: 22rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.feedback-item:last-child { border-bottom: 0; }
.feedback-meta { color: #8c959f; font-size: 22rpx; line-height: 1.5; }
.feedback-content { width: 100%; min-height: 160rpx; margin-top: 14rpx; padding: 16rpx; box-sizing: border-box; border-radius: 8rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; line-height: 1.5; }
.save-feedback { width: 100%; height: 66rpx; margin-top: 14rpx; line-height: 66rpx; border: 0; border-radius: 8rpx; background: #1f2329; color: #fff; font-size: 24rpx; }
.save-feedback::after { border: 0; }
.save-feedback[disabled] { opacity: .45; }
.empty { padding: 28rpx 0; color: #9aa0a6; font-size: 24rpx; text-align: center; }
.textarea { width: 100%; min-height: 300rpx; box-sizing: border-box; padding: 20rpx; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 27rpx; line-height: 1.6; }
.count { padding: 10rpx 0 22rpx; color: #a0a7b0; font-size: 22rpx; text-align: right; }
.primary { background: #1f2329; color: #fff; font-size: 28rpx; }
.success { margin-top: 20rpx; color: #0a8f65; font-size: 25rpx; text-align: center; }
</style>
