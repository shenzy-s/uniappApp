<template>
  <view class="page" v-if="canAccess" :style="safeAreaStyle">
    <view class="head">
      <view class="title">快捷提问</view>
      <view class="sub">保存后会同步到 Web 与所有在线小程序</view>
    </view>

    <view class="section">
      <view class="section-title">已配置问题</view>
      <view v-if="loading" class="empty">正在读取配置...</view>
      <view v-else-if="!prompts.length" class="empty">暂未配置快捷提问</view>
      <view v-for="(prompt, index) in prompts" :key="prompt.id" class="prompt-row">
        <view class="prompt-main">
          <input class="input label-input" v-model="prompt.label" maxlength="40" placeholder="显示名称" @blur="save" />
          <textarea class="textarea" v-model="prompt.message" maxlength="4000" placeholder="发送给助手的问题" :auto-height="true" @blur="save"></textarea>
          <view class="prompt-foot">
            <text>{{ prompt.enabled ? '已启用' : '已停用' }}</text>
            <switch :checked="prompt.enabled" color="#1f2329" @change="toggleEnabled(index, $event)" />
          </view>
        </view>
        <view class="remove" @tap="removePrompt(index)">删除</view>
      </view>
    </view>

    <view class="section">
      <view class="section-title">新增快捷提问</view>
      <input class="input" v-model="draft.label" maxlength="40" placeholder="显示名称，例如：今日产量" />
      <textarea class="textarea" v-model="draft.message" maxlength="4000" placeholder="发送给助手的完整问题" :auto-height="true"></textarea>
      <button class="secondary" @tap="addPrompt">添加</button>
    </view>

    <button class="primary" :disabled="saving" @tap="save">{{ saving ? '正在保存' : '保存并同步' }}</button>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { initUserStore, getCurrentUser } from '../../store/userStore'
import { getBackendUiConfig, updateBackendQuickPrompts } from '../../api/agentback'
import { useAgentSafeArea } from '../../utils/safeArea'

const { safeAreaStyle } = useAgentSafeArea()
initUserStore()
const user = getCurrentUser()
const canAccess = computed(() => !!(user && (user.role === 'admin' || user.role === 'manager')))
const prompts = ref([])
const draft = ref({ label: '', message: '' })
const loading = ref(false)
const saving = ref(false)

onShow(load)

function normalizePrompts(value) {
  return (value || []).map((item, index) => ({
    id: String(item.id || ('quick-' + index)),
    label: String(item.label || ''),
    message: String(item.message || ''),
    enabled: item.enabled !== false
  }))
}

async function load() {
  if (!canAccess.value) return uni.navigateBack()
  loading.value = true
  try {
    const config = await getBackendUiConfig()
    prompts.value = normalizePrompts(config.quick_prompts)
  } catch (error) {
    uni.showToast({ title: error.message || '快捷提问读取失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function addPrompt() {
  const label = draft.value.label.trim()
  const message = draft.value.message.trim()
  if (!label || !message) return uni.showToast({ title: '请填写名称和提问内容', icon: 'none' })
  prompts.value.push({ id: 'mp-' + Date.now(), label, message, enabled: true })
  draft.value = { label: '', message: '' }
  save()
}

function toggleEnabled(index, event) {
  if (!prompts.value[index]) return
  prompts.value[index].enabled = !!event.detail.value
  save()
}

function removePrompt(index) {
  const prompt = prompts.value[index]
  if (!prompt) return
  uni.showModal({
    title: '删除快捷提问',
    content: '确定删除“' + prompt.label + '”吗？',
    success: (result) => {
      if (!result.confirm) return
      prompts.value.splice(index, 1)
      save()
    }
  })
}

async function save() {
  if (saving.value || !canAccess.value) return
  const invalid = prompts.value.some((item) => !item.label.trim() || !item.message.trim())
  if (invalid) return uni.showToast({ title: '快捷提问的名称和内容不能为空', icon: 'none' })
  saving.value = true
  try {
    const result = await updateBackendQuickPrompts(normalizePrompts(prompts.value))
    prompts.value = normalizePrompts(result.quick_prompts)
    uni.showToast({ title: '已同步', icon: 'success' })
  } catch (error) {
    uni.showToast({ title: error.message || '保存失败', icon: 'none' })
  } finally {
    saving.value = false
  }
}
</script>

<style>
.page { min-height: 100vh; box-sizing: border-box; padding: 32rpx 20rpx 48rpx; padding-top: calc(32rpx + env(safe-area-inset-top)); padding-top: calc(32rpx + var(--agent-safe-area-top, 0px)); padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); padding-bottom: calc(48rpx + var(--agent-safe-area-bottom, 0px)); background: #f5f6f8; }
.head { margin: 4rpx 4rpx 20rpx; }
.title { color: #1f2329; font-size: 36rpx; font-weight: 700; }
.sub { margin-top: 8rpx; color: #8c959f; font-size: 23rpx; }
.section { margin-bottom: 18rpx; padding: 24rpx; border-radius: 12rpx; background: #fff; }
.section-title { margin-bottom: 18rpx; color: #1f2329; font-size: 29rpx; font-weight: 700; }
.prompt-row { display: flex; gap: 16rpx; padding: 18rpx 0; border-bottom: 1rpx solid #f0f1f3; }
.prompt-row:last-child { border-bottom: 0; }
.prompt-main { min-width: 0; flex: 1; }
.input, .textarea { width: 100%; box-sizing: border-box; border-radius: 10rpx; background: #f5f6f8; color: #1f2329; font-size: 25rpx; }
.input { height: 72rpx; padding: 0 18rpx; }
.textarea { min-height: 84rpx; margin-top: 12rpx; padding: 16rpx 18rpx; line-height: 1.5; }
.label-input { font-weight: 600; }
.prompt-foot { display: flex; align-items: center; justify-content: space-between; margin-top: 12rpx; color: #8c959f; font-size: 22rpx; }
.remove { align-self: flex-start; padding: 14rpx 0; color: #d45a5a; font-size: 24rpx; }
.secondary, .primary { width: 100%; height: 76rpx; line-height: 76rpx; border: 0; border-radius: 10rpx; font-size: 27rpx; }
.secondary { margin-top: 14rpx; background: #eef2ff; color: #4d6bfe; }
.primary { background: #1f2329; color: #fff; }
.secondary::after, .primary::after { border: 0; }
.primary[disabled] { opacity: .45; }
.empty { padding: 28rpx 0; color: #9aa0a6; font-size: 24rpx; text-align: center; }
</style>
