<template>
  <view v-if="visible" class="mplt-mask" @click="close">
    <view class="mplt-panel" @click.stop>
      <view class="mplt-head">
        <view class="mplt-head-main">
          <text class="mplt-title">{{ title || '部门排产待确认' }}</text>
          <text class="mplt-sub">{{ subtitle }}</text>
        </view>
        <text class="mplt-close" @click="close">×</text>
      </view>

      <scroll-view scroll-y class="mplt-body">
        <view class="mplt-status" :class="statusTone">
          <text class="mplt-status-text">{{ statusText }}</text>
        </view>

        <view v-if="loadError" class="mplt-error-box">
          <text class="mplt-error">{{ loadError }}</text>
          <text class="mplt-retry" @click="reload">重新读取</text>
        </view>

        <!-- 采购排产：五金 / 钢料 / 委外 三类日期，逐段一张卡片，移动端纵向排布 -->
        <block v-if="purchase">
          <view class="mplt-section-title">
            <text>请分别填写三类物料的开始与完成日期</text>
          </view>
          <view v-for="(segment, index) in segments" :key="segment.category" class="mplt-seg-card">
            <view class="mplt-seg-head">
              <text class="mplt-seg-label">{{ segment.label }}</text>
              <text v-if="!segment.start || !segment.end" class="mplt-seg-empty">待填写</text>
            </view>
            <view class="mplt-seg-dates">
              <picker
                class="mplt-seg-picker"
                mode="date"
                :value="segment.start"
                :disabled="busy || !ready"
                @change="(event) => onSegmentDate(index, 'start', event)"
              >
                <view class="mplt-picker" :class="{ empty: !segment.start }">
                  <text class="mplt-picker-cap">开始</text>
                  <text class="mplt-picker-val">{{ segment.start || '选择日期' }}</text>
                </view>
              </picker>
              <picker
                class="mplt-seg-picker"
                mode="date"
                :value="segment.end"
                :disabled="busy || !ready"
                @change="(event) => onSegmentDate(index, 'end', event)"
              >
                <view class="mplt-picker" :class="{ empty: !segment.end }">
                  <text class="mplt-picker-cap">完成</text>
                  <text class="mplt-picker-val">{{ segment.end || '选择日期' }}</text>
                </view>
              </picker>
            </view>
          </view>
          <text class="mplt-hint">最晚完成日期：{{ latestEnd || '待填写' }}{{ delayed ? '，已超过原要求，提交后进入延期审批' : '' }}</text>
        </block>

        <!-- 非采购排产：只回答「接不接这个窗口」，改期填建议日期 -->
        <block v-else>
          <view class="mplt-field">
            <text class="mplt-label">建议开始日期</text>
            <picker mode="date" :value="proposedStart" :disabled="busy || !ready" @change="onStartChange">
              <view class="mplt-picker" :class="{ empty: !proposedStart }">
                <text class="mplt-picker-cap">开始</text>
                <text class="mplt-picker-val">{{ proposedStart || '选择日期' }}</text>
              </view>
            </picker>
          </view>
          <view class="mplt-field">
            <text class="mplt-label">建议结束日期（模具交期）</text>
            <picker mode="date" :value="proposedEnd" :disabled="busy || !ready" @change="onEndChange">
              <view class="mplt-picker" :class="{ empty: !proposedEnd }">
                <text class="mplt-picker-cap">结束</text>
                <text class="mplt-picker-val">{{ proposedEnd || '选择日期' }}</text>
              </view>
            </picker>
          </view>
          <text class="mplt-hint">{{ windowHint }}</text>
        </block>

        <view class="mplt-field">
          <text class="mplt-label">处理意见{{ needComment ? '（必填）' : '（可选）' }}</text>
          <textarea
            v-model="comment"
            class="mplt-comment"
            :disabled="busy || !ready"
            placeholder="退回或申请延期时请说明原因"
            maxlength="500"
          />
        </view>

        <text v-if="error" class="mplt-error">{{ error }}</text>
      </scroll-view>

      <view class="mplt-actions">
        <button class="mplt-btn primary" :disabled="!actionable" @click="submit('accepted')">
          {{ busy ? '提交中…' : primaryText }}
        </button>
        <button class="mplt-btn" :disabled="!actionable" @click="submit('rejected')">退回</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { designManagerAiConversationApi } from '../api/design/managerAiConversation'
import { useToast } from '../hooks/useToast'

const emit = defineEmits(['updated'])
const toast = useToast()

/** 采购排产三类物料，与 ERP 工作台保持一致。 */
const SEGMENT_CATEGORIES = [
  { key: 'hardware', label: '五金' },
  { key: 'steel', label: '钢料' },
  { key: 'outsource', label: '委外' }
]

/** ERPTaskStatus 的中文标签，与 Web 卡片同源。 */
const STATUS_LABEL = {
  pending: '待填写',
  submitting: '正在回传 MoldPilot',
  awaiting_approval: '延期审批中',
  accepted: '日期已确认',
  rejected: '已退回',
  confirmed: '日期已确认',
  returned: '已退回下达人',
  invalidated: '原待办已变化，请等待重新下达',
  CONFIRMED: '日期已确认',
  DELAY_PENDING: '延期审批中',
  REJECTED: '延期被退回，请重新填写',
  RETURNED: '已退回下达人',
  INVALIDATED: '已失效'
}

const visible = ref(false)
const busy = ref(false)
const ready = ref(false)
const error = ref('')
const loadError = ref('')
const comment = ref('')
const task = ref({})
const context = ref({ taskStatus: 'pending', version: 0, feedback: {} })

const title = ref('')
const subtitle = ref('')
const purchase = ref(false)
const plannedStart = ref('')
const plannedEnd = ref('')
const proposedStart = ref('')
const proposedEnd = ref('')
const segments = ref(SEGMENT_CATEGORIES.map((item) => ({ category: item.key, label: item.label, start: '', end: '' })))

let pendingKey = ''
let pendingFingerprint = ''

function recordFrom(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstString(...values) {
  for (const value of values) {
    const text = String(value ?? '').trim()
    if (text) return text
  }
  return ''
}

function dateText(value) {
  const text = firstString(value)
  return text ? text.slice(0, 10) : ''
}

/** 小程序环境没有 crypto.randomUUID 时退化到随机串，保证同一次提交幂等。 */
function newKey() {
  const cryptoObj = typeof crypto !== 'undefined' ? crypto : null
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') return cryptoObj.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16)
    return (char === 'x' ? rand : (rand & 3) | 8).toString(16)
  })
}

const statusText = computed(() => STATUS_LABEL[context.value.taskStatus] || context.value.taskStatus || '待填写')
const statusTone = computed(() => {
  const status = String(context.value.taskStatus || 'pending')
  if (['pending', '待填写'].includes(status)) return 'tone-pending'
  if (status.toLowerCase().includes('delay') || status === 'awaiting_approval' || status === 'submitting') return 'tone-wait'
  return 'tone-done'
})
const actionable = computed(() => ready.value && !busy.value && context.value.taskStatus === 'pending')

const latestEnd = computed(() => {
  const ends = segments.value.map((item) => item.end).filter(Boolean).sort()
  return ends.length ? ends[ends.length - 1] : ''
})
const delayed = computed(() => Boolean(purchase.value && plannedEnd.value && latestEnd.value && latestEnd.value > plannedEnd.value))
const changedWindow = computed(
  () =>
    (proposedStart.value && proposedStart.value !== plannedStart.value) ||
    (proposedEnd.value && proposedEnd.value !== plannedEnd.value)
)
const needComment = computed(() => delayed.value)
const primaryText = computed(() => (delayed.value ? '确认日期并申请延期' : '确认日期'))
const windowHint = computed(() => {
  const span = plannedStart.value && plannedEnd.value ? `原窗口 ${plannedStart.value} 至 ${plannedEnd.value}` : '未提供原窗口'
  return changedWindow.value ? `${span}；将提交调整后的窗口，由原下达人审批` : `${span}；无变动直接确认即可`
})

function initialSegments(feedback) {
  const saved = Array.isArray(feedback?.segments) ? feedback.segments : []
  return SEGMENT_CATEGORIES.map((item) => {
    const hit = saved.find((row) => String(recordFrom(row).category || '') === item.key)
    return {
      category: item.key,
      label: item.label,
      start: dateText(recordFrom(hit).start),
      end: dateText(recordFrom(hit).end)
    }
  })
}

function notificationId() {
  const payload = recordFrom(task.value.payload)
  return firstString(payload.notificationId, payload.notification_id, task.value.source_biz_id)
}

/** 打开待办卡片：先渲染卡片信息，再向 ERP 取权威上下文（版本号、当前状态）。 */
function open(nextTask = {}) {
  task.value = recordFrom(nextTask)
  const payload = recordFrom(task.value.payload)
  const schedule = recordFrom(payload.schedule)
  const feedback = recordFrom(payload.taskFeedback)

  const projectCode = firstString(payload.projectCode, recordFrom(payload.project).number)
  const moldNumber = firstString(payload.moldNumber, recordFrom(payload.mold).number)
  plannedStart.value = dateText(firstString(payload.plannedStart, schedule.plannedStart))
  plannedEnd.value = dateText(firstString(payload.plannedEnd, schedule.plannedEnd))
  purchase.value = firstString(payload.lane, schedule.lane) === 'purchase'
  proposedStart.value = dateText(feedback.proposedStart) || plannedStart.value
  proposedEnd.value = dateText(feedback.proposedEnd) || dateText(payload.moldDue) || plannedEnd.value
  segments.value = initialSegments(feedback)

  const windowText =
    plannedStart.value && plannedEnd.value ? `${plannedStart.value} 至 ${plannedEnd.value}` : '未提供窗口'
  title.value = firstString(task.value.title) || '部门排产待确认'
  subtitle.value = [projectCode, moldNumber, windowText].filter(Boolean).join(' · ')

  context.value = { taskStatus: 'pending', version: 0, feedback: {} }
  comment.value = ''
  error.value = ''
  loadError.value = ''
  busy.value = false
  ready.value = false
  pendingKey = newKey()
  pendingFingerprint = ''
  visible.value = true
  void loadContext()
}

async function loadContext() {
  const id = notificationId()
  if (!id) {
    loadError.value = '待办标识缺失，请刷新后重试。'
    return
  }
  loadError.value = ''
  try {
    const res = await designManagerAiConversationApi.getMoldPilotLaneContext(id)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '读取详情失败')
    const data = recordFrom(res.data?.data || res.data)
    context.value = {
      taskStatus: firstString(data.taskStatus) || 'pending',
      version: Number(data.version || 0),
      feedback: recordFrom(data.feedback)
    }
    const feedback = context.value.feedback
    const savedSegments = initialSegments(feedback)
    if (savedSegments.some((item) => item.start || item.end)) segments.value = savedSegments
    if (dateText(feedback.proposedStart)) proposedStart.value = dateText(feedback.proposedStart)
    if (dateText(feedback.proposedEnd)) proposedEnd.value = dateText(feedback.proposedEnd)
    ready.value = true
  } catch (err) {
    loadError.value = err?.message || '读取排产待办详情失败，请重试。'
  }
}

function reload() {
  void loadContext()
}

function close() {
  visible.value = false
}

function onStartChange(event) {
  proposedStart.value = event?.detail?.value || ''
}

function onEndChange(event) {
  proposedEnd.value = event?.detail?.value || ''
}

function onSegmentDate(index, field, event) {
  const value = event?.detail?.value || ''
  const next = segments.value.map((item, current) => (current === index ? { ...item, [field]: value } : item))
  segments.value = next
}

function buildBody(decision) {
  const cleanComment = comment.value.trim()
  const segmentPayload = segments.value.map((item) => ({ category: item.category, start: item.start, end: item.end }))
  const segmentsReady = segmentPayload.every((item) => item.start && item.end && item.end >= item.start)
  return {
    decision,
    comment: cleanComment,
    segments: purchase.value && (decision === 'accepted' || segmentsReady) ? segmentPayload : [],
    expectedVersion: Number(context.value.version || 0),
    proposedStart: !purchase.value && changedWindow.value ? proposedStart.value || plannedStart.value || null : null,
    proposedEnd: !purchase.value && changedWindow.value ? proposedEnd.value || plannedEnd.value || null : null
  }
}

async function submit(decision) {
  if (!actionable.value) {
    if (!ready.value && !loadError.value) error.value = '正在读取待办详情，请稍候。'
    return
  }
  if (decision === 'accepted' && purchase.value) {
    const incomplete = segments.value.some((item) => !item.start || !item.end || item.end < item.start)
    if (incomplete) {
      error.value = '请完整填写五金、钢料、委外的开始与完成日期，完成日期不能早于开始日期。'
      return
    }
  }
  if (decision === 'rejected' && !comment.value.trim()) {
    error.value = '退回必须填写原因。'
    return
  }
  if (decision === 'accepted' && needComment.value && !comment.value.trim()) {
    error.value = '最晚完成日期超过原要求日期，请填写延期原因。'
    return
  }

  const body = buildBody(decision)
  const fingerprint = JSON.stringify(body)
  if (fingerprint !== pendingFingerprint) {
    pendingFingerprint = fingerprint
    pendingKey = newKey()
  }

  busy.value = true
  error.value = ''
  try {
    const res = await designManagerAiConversationApi.submitMoldPilotLaneFeedback(notificationId(), {
      ...body,
      idempotencyKey: pendingKey
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '提交失败')
    const data = recordFrom(res.data?.data || res.data)
    if (data.taskStatus) {
      context.value = {
        taskStatus: firstString(data.taskStatus),
        version: Number(data.version || context.value.version || 0),
        feedback: recordFrom(data.feedback)
      }
    }
    toast.showToast(decision === 'accepted' ? '已提交部门排产' : '已退回下达人')
    visible.value = false
    emit('updated')
  } catch (err) {
    error.value = err?.message || '提交失败，请稍后重试。'
    void loadContext()
  } finally {
    busy.value = false
  }
}

defineExpose({ open, close })
</script>

<style scoped>
.mplt-mask {
  position: fixed;
  inset: 0;
  z-index: 999;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: flex-end;
  justify-content: center;
}

.mplt-panel {
  width: 100%;
  max-height: 88vh;
  background: #ffffff;
  border-radius: 16px 16px 0 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.mplt-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 14px 16px 10px;
  border-bottom: 1px solid #f1f5f9;
}

.mplt-head-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.mplt-title {
  font-size: 16px;
  font-weight: 600;
  color: #0f172a;
}

.mplt-sub {
  font-size: 12px;
  color: #64748b;
  line-height: 1.4;
}

.mplt-close {
  font-size: 22px;
  line-height: 1;
  color: #94a3b8;
  padding: 0 6px;
}

.mplt-body {
  flex: 1;
  padding: 12px 16px 4px;
  max-height: 62vh;
  box-sizing: border-box;
}

.mplt-status {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  margin-bottom: 10px;
}

.mplt-status-text {
  font-size: 12px;
}

.tone-pending {
  background: #eff6ff;
}

.tone-pending .mplt-status-text {
  color: #1d4ed8;
}

.tone-wait {
  background: #fff7ed;
}

.tone-wait .mplt-status-text {
  color: #c2410c;
}

.tone-done {
  background: #f1f5f9;
}

.tone-done .mplt-status-text {
  color: #475569;
}

.mplt-section-title {
  font-size: 12px;
  color: #64748b;
  margin-bottom: 8px;
  line-height: 1.5;
}

.mplt-seg-card {
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 10px 12px 12px;
  margin-bottom: 10px;
  background: #fcfdff;
}

.mplt-seg-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.mplt-seg-label {
  font-size: 14px;
  font-weight: 600;
  color: #1e293b;
}

.mplt-seg-empty {
  font-size: 11px;
  color: #b45309;
  background: #fffbeb;
  border-radius: 4px;
  padding: 1px 6px;
}

.mplt-seg-dates {
  display: flex;
  gap: 10px;
}

.mplt-seg-picker {
  flex: 1;
  min-width: 0;
}

.mplt-field {
  margin-bottom: 12px;
}

.mplt-label {
  display: block;
  font-size: 12px;
  color: #64748b;
  margin-bottom: 6px;
}

.mplt-picker {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 40px;
  padding: 0 10px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #ffffff;
  box-sizing: border-box;
}

.mplt-picker-cap {
  font-size: 11px;
  color: #94a3b8;
  flex-shrink: 0;
}

.mplt-picker-val {
  font-size: 14px;
  color: #0f172a;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.mplt-picker.empty .mplt-picker-val {
  color: #94a3b8;
}

.mplt-hint {
  display: block;
  font-size: 11px;
  color: #94a3b8;
  line-height: 1.6;
  margin-bottom: 8px;
}

.mplt-comment {
  width: 100%;
  box-sizing: border-box;
  min-height: 68px;
  padding: 10px 12px;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  font-size: 13px;
  background: #ffffff;
  line-height: 1.5;
}

.mplt-error {
  display: block;
  font-size: 12px;
  color: #dc2626;
  line-height: 1.5;
}

.mplt-error-box {
  padding: 10px 12px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  border-radius: 10px;
  margin-bottom: 10px;
}

.mplt-retry {
  display: inline-block;
  margin-top: 6px;
  font-size: 12px;
  color: #2563eb;
}

.mplt-actions {
  display: flex;
  gap: 10px;
  padding: 10px 16px calc(16px + env(safe-area-inset-bottom));
  border-top: 1px solid #f1f5f9;
}

.mplt-btn {
  flex: 1;
  margin: 0;
  font-size: 14px;
  line-height: 1.2;
  padding: 12px 0;
  border-radius: 10px;
  background: #f1f5f9;
  color: #334155;
  border: none;
}

.mplt-btn.primary {
  background: #2563eb;
  color: #ffffff;
}

.mplt-btn[disabled] {
  opacity: 0.55;
}
</style>
