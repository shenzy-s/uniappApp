<template>
  <view class="drawing-card">
    <view class="heading"><text>拆图回执</text><button size="mini" :disabled="confirming || !actionable" @tap="load(true)">{{ confirming ? '正在提交' : '确认拆图 / 补拆' }}</button></view>
    <text class="hint">确认后可同时启动自动预排产，无需等待拆图完成。缺钢料料单可稍后补充。</text>
    <view v-if="error" class="error" @tap="load(false)">{{ error }}（点击刷新）</view>
    <text v-if="!receipt && !error">正在检查钢料料单…</text>
    <view v-for="item in items" :key="item.moldNo" class="mold">
      <text>{{ item.moldNo }} · {{ labels[item.status] || item.status }}</text>
      <text class="hint">{{ item.sourceFileName || '未上传钢料料单' }}</text>
      <progress v-if="['queued', 'running'].includes(item.status)" :percent="Number(item.progress) || 0" show-info stroke-width="4" />
      <text class="hint">{{ item.error || item.phase }}</text>
      <text v-if="['completed', 'partial'].includes(item.status)" class="hint">{{ resultText(item) }}</text>
    </view>
  </view>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { productionPlannerAiConversationApi as api } from '../api/production/plannerAiConversation'

const props = defineProps({ sessionId: String, uploadId: String, active: { type: Boolean, default: true } })
const emit = defineEmits(['receipt'])
const labels = { waiting_steel: '等待钢料料单', ready: '待确认拆图', queued: '排队中', running: '拆图中', completed: '已完成', partial: '部分完成，可补拆', failed: '失败，可重试' }
const receipt = ref(null), error = ref(''), confirming = ref(false)
const items = computed(() => receipt.value?.items || [])
const actionable = computed(() => items.value.some(item => item.ready && ['ready', 'failed', 'partial'].includes(item.status)))
let generation = 0, sequence = 0, applied = 0, polling = false, timer = null
function stop() { if (timer) clearTimeout(timer); timer = null }
function schedule() {
  stop()
  if (props.active) timer = setTimeout(() => load(false), items.value.some(item => ['queued', 'running'].includes(item.status)) ? 5000 : 30000)
}
async function load(confirm = false) {
  if (!props.active || !props.sessionId || !props.uploadId || confirming.value || (!confirm && polling)) return
  if (confirm) confirming.value = true
  else polling = true
  const current = generation, seq = ++sequence
  if (confirm) applied = seq - 1
  stop()
  try {
    const result = await api.getCostSheetDrawingReceipt(props.sessionId, props.uploadId, confirm)
    if (current !== generation || seq <= applied) return
    if (Number(result.code) !== 200) throw new Error(result.message || result.msg || '拆图请求失败')
    applied = seq
    receipt.value = result.data
    error.value = ''
    emit('receipt', result.data)
  } catch (reason) {
    if (current === generation && seq > applied) error.value = reason.message || '拆图请求失败'
  } finally {
    if (current === generation) {
      if (confirm) confirming.value = false
      else polling = false
      schedule()
    }
  }
}
function resultText(item) {
  const found = new Set((item.parts || []).filter(part => part.found).map(part => part.part_code))
  const requested = item.requestedPartCodes || []
  const missing = requested.filter(part => !found.has(part))
  return missing.length ? `已匹配 ${requested.length - missing.length}/${requested.length}，暂无图纸：${missing.join('、')}` : '零件图纸已同步'
}
watch(() => [props.sessionId, props.uploadId, props.active], () => {
  generation++; stop(); polling = false; confirming.value = false
  receipt.value = null; error.value = ''; void load()
}, { immediate: true })
onBeforeUnmount(() => { generation++; stop() })
</script>

<style scoped>
.drawing-card { margin: 16rpx 0; padding: 24rpx; border-radius: 16rpx; background: #fff; }
.heading { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; font-weight: 600; }
.heading button { margin: 0; flex-shrink: 0; }
.hint { display: block; font-size: 24rpx; color: #64748b; margin-top: 8rpx; overflow-wrap: anywhere; }
.mold { padding: 16rpx 0; border-top: 1px solid #e2e8f0; margin-top: 16rpx; }
.error { color: #b45309; padding: 12rpx 0; }
</style>
