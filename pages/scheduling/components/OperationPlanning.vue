<template>
  <view class="planning-panel">
    <view v-if="delayText" class="warning">{{ delayText }}</view>
    <view v-if="operation.outsource_due_at">承诺到货：{{ moment(operation.outsource_due_at) }}</view>
    <view v-if="operation.outsource_ship_due_at">应发货：{{ moment(operation.outsource_ship_due_at) }}</view>
    <view v-if="operation.outsource_shipped_at">实际发货：{{ moment(operation.outsource_shipped_at) }}</view>
    <view v-if="operation.outsource_inbound_at">仓储入库：{{ moment(operation.outsource_inbound_at) }}</view>
    <view class="panel-title">排程变更</view>
    <view>变更 {{ Number(operation.reschedule_count || 0) }} 次 · {{ slide(operation.reschedule_slide_hours) }}</view>
    <button size="mini" :disabled="historyLoading" @tap="loadHistory">{{ historyLoading ? '加载中' : '查看变更记录' }}</button>
    <view v-if="historyError" class="warning">{{ historyError }}</view>
    <view v-if="historyLoaded && !history.length">暂无变更记录</view>
    <view v-for="(row, index) in history" :key="row.id || index" class="history-row">
      <view>{{ moment(row.created_at) }} · {{ row.trigger_type_label || '调整' }}</view>
      <view>开始：{{ moment(row.old_start) }} → {{ moment(row.new_start) }}</view>
      <view>结束：{{ moment(row.old_end) }} → {{ moment(row.new_end) }}</view>
      <view>{{ slide(row.slide_hours) }}</view>
    </view>

    <view class="panel-title">工序预留时间：{{ reserveHours(operation) }} 小时</view>
    <view v-if="adjustable">
      <view class="field-label">预留时间（0–168 小时）</view>
      <input v-model="hours" class="field" type="digit" :disabled="saving" placeholder="请输入小时数" />
      <textarea v-model="reason" class="field reason" :disabled="saving" :maxlength="500" placeholder="修改原因（选填）" />
      <view class="hint">保存后重新排产当前及后续未开工工序。</view>
      <button :disabled="saving" @tap="saveReserve">{{ saving ? '处理中…' : '保存预留时间并重排' }}</button>
    </view>

    <view v-if="operation.alternate_resource_id" class="alternate">
      <view class="panel-title">换台建议</view>
      <view>{{ operation.resource_id || operation.scheduled_resource || '原机台' }} → {{ operation.alternate_resource_name || operation.alternate_resource_id }}</view>
      <view>可提前 {{ Number(operation.alternate_advance_hours || 0).toFixed(1) }} 小时</view>
      <view>最早开工：{{ moment(operation.alternate_resource_start) }}</view>
      <view>零件尺寸：{{ operation.part_size_text || '未维护' }}</view>
      <view>原机台行程：{{ operation.current_travel_text || '未维护' }}</view>
      <view>目标行程：{{ operation.alternate_travel_text || '未维护' }}</view>
      <view v-if="oversize" class="warning">目标机台行程小于零件尺寸，请确认现场装夹条件。</view>
      <view v-else-if="!operation.alternate_travel_text || !operation.part_size_text" class="hint">尺寸或行程未维护，请现场确认装夹条件。</view>
      <view class="hint">换台将重排受影响工单，并撤回原机台 NC、改投新机台；新机台无数采能力时只撤回。NC 迁移失败会提示人工处理。</view>
      <button v-if="adjustable" :disabled="saving" @tap="adoptAlternate">{{ oversize ? '确认换台（超行程）' : '采纳换台建议' }}</button>
    </view>
    <view v-if="errorMessage" class="warning">{{ errorMessage }}</view>
    <view v-if="resultMessage" class="result">{{ resultMessage }}</view>
  </view>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { operationPlanningApi } from '../api/scheduling/operationPlanning'
import { buildAlternatePayload, buildReservePayload, canAdjustOperation, reserveHours, outsourceDelayText, formatPlanningTime as moment } from '../utils/operationPlanning'

const props = defineProps({ operation: { type: Object, required: true } })
const emit = defineEmits(['changed', 'busy'])
const hours = ref('0')
const reason = ref('')
const saving = ref(false)
const history = ref([])
const historyLoading = ref(false)
const historyLoaded = ref(false)
const historyError = ref('')
const errorMessage = ref('')
const resultMessage = ref('')
let historyVersion = 0
const adjustable = computed(() => canAdjustOperation(props.operation))
const oversize = computed(() => String(props.operation.alternate_travel_fit) === 'false')
const delayText = computed(() => outsourceDelayText(props.operation))
watch(() => props.operation, () => {
  historyVersion += 1
  hours.value = String(reserveHours(props.operation))
  reason.value = ''
  history.value = []
  historyLoaded.value = false
  historyLoading.value = false
  historyError.value = ''
  errorMessage.value = ''
  resultMessage.value = ''
}, { immediate: true })

function slide(value) {
  const hours = Number(value || 0)
  if (!Number.isFinite(hours) || hours === 0) return '无净顺延'
  return `${hours > 0 ? '顺延' : '提前'} ${Math.abs(hours).toFixed(1)} 小时`
}

async function loadHistory() {
  if (historyLoading.value || !props.operation.reference) return
  const version = ++historyVersion
  historyLoading.value = true
  historyError.value = ''
  try {
    const result = await operationPlanningApi.history(props.operation.reference)
    if (version !== historyVersion) return
    history.value = Array.isArray(result.rows) ? result.rows : []
    historyLoaded.value = true
  } catch (error) {
    if (version === historyVersion) historyError.value = error.message || '加载失败，请重试'
  } finally {
    if (version === historyVersion) historyLoading.value = false
  }
}

function confirm(title, content) {
  return new Promise(resolve => uni.showModal({ title, content, success: result => resolve(result.confirm), fail: () => resolve(false) }))
}

async function perform(action) {
  if (saving.value) return
  saving.value = true
  emit('busy', true)
  errorMessage.value = ''
  resultMessage.value = ''
  try { await action() } catch (error) { errorMessage.value = error.message || '操作失败，请刷新后重试' }
  finally { saving.value = false; emit('busy', false) }
}

function saveReserve() {
  return perform(async () => {
    const payload = buildReservePayload(props.operation, hours.value, reason.value)
    if (!await confirm('保存并重排', `预留时间改为 ${payload.reserve_hours} 小时，随后重排后续未开工工序。`)) return
    await operationPlanningApi.saveReserve(payload)
    resultMessage.value = '预留时间已更新，后续未开工工序已重排'
    emit('changed')
  })
}

function adoptAlternate() {
  return perform(async () => {
    const payload = buildAlternatePayload(props.operation)
    if (!await confirm(oversize.value ? '超行程换台确认' : '换台确认', `${oversize.value ? '目标行程小于零件尺寸。' : ''}确认换到 ${payload.moves[0].targetMachine}？将重排工单并迁移 NC 程序。`)) return
    const result = await operationPlanningApi.adoptAlternate(payload)
    const warnings = [ ...(result.ncMigration?.warnings || []), ...(result.travelWarnings || []).map(item => item?.message) ].filter(Boolean)
    resultMessage.value = warnings.length ? `换台完成，需处理：${warnings.join('；')}` : '换台完成'
    if (warnings.length) await new Promise(resolve => uni.showModal({ title: '换台已完成，请处理告警', content: warnings.join('；'), showCancel: false, complete: resolve }))
    emit('changed')
  })
}
</script>

<style scoped>
.planning-panel { padding: 24rpx 0; font-size: 25rpx; line-height: 1.7; color: #334155; overflow-wrap: anywhere; }
.panel-title { margin-top: 24rpx; font-weight: 700; color: #0f172a; }
.warning { color: #b45309; background: #fffbeb; padding: 12rpx; border-radius: 8rpx; }
.hint { color: #64748b; font-size: 23rpx; margin: 10rpx 0; }
.field { box-sizing: border-box; width: 100%; border: 1px solid #cbd5e1; border-radius: 10rpx; padding: 16rpx; margin: 12rpx 0; height: 80rpx; }
.reason { height: 130rpx; }
.history-row { padding: 14rpx 0; border-bottom: 1px solid #e2e8f0; font-size: 23rpx; }
button { margin: 16rpx 0; color: #1d4ed8; background: #eff6ff; font-size: 25rpx; }
.result { color: #15803d; padding-top: 16rpx; }
</style>
