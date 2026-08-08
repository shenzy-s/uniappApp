<template>
  <uni-popup ref="popup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
    <view class="action-sheet">
      <view class="sheet-head">
        <view class="sheet-head-copy">
          <text class="sheet-title">品质分发处理</text>
          <text class="sheet-subtitle">{{ repairTitle }}</text>
        </view>
        <button class="icon-button" :disabled="submitting" @click="close">
          <uni-icons type="closeempty" size="23" color="#64748b" />
        </button>
      </view>
      <scroll-view scroll-y class="sheet-body">
        <view v-if="loading" class="state-card">正在读取品质分发详情...</view>
        <view v-else>
          <view v-if="errorMessage" class="state-card error">{{ errorMessage }}</view>
          <view class="stage-strip"><text>当前节点</text><text>{{ stageLabel }}</text></view>
          <view v-if="detailRows.length" class="detail-grid">
            <view v-for="row in detailRows" :key="row.label" class="detail-row">
              <text>{{ row.label }}</text><text>{{ row.value }}</text>
            </view>
          </view>
          <view v-if="existingSolution" class="solution-card">
            <text>责任部门方案</text><text>{{ existingSolution }}</text>
          </view>
          <view v-if="actionMode === 'solution'" class="form-field">
            <text>解决方法</text>
            <textarea v-model="solutionContent" auto-height maxlength="2000" placeholder="请填写本部门的解决方法" />
          </view>
          <view v-else-if="actionMode === 'confirm'" class="form-field">
            <text>确认结果</text>
            <view class="result-switch">
              <button :class="{ active: usable }" @click="usable = true">方案可用</button>
              <button :class="{ active: !usable, reject: !usable }" @click="usable = false">退回重填</button>
            </view>
          </view>
          <view v-if="actionMode" class="form-field">
            <text>补充说明</text>
            <textarea v-model="comment" auto-height maxlength="500" placeholder="选填" />
          </view>
          <view v-else class="state-card readonly">当前节点仅供跟进查看，没有需要你执行的操作。</view>
        </view>
      </scroll-view>
      <view class="sheet-actions">
        <button class="cancel-button" :disabled="submitting" @click="close">关闭</button>
        <button v-if="actionMode" class="submit-button" :disabled="submitDisabled" @click="submit">
          {{ submitting ? '提交中...' : submitLabel }}
        </button>
      </view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, ref } from 'vue'
import { API_CODE_SUCCESS, STORAGE_KEY_USER_INFO } from '../constants/app'
import { qualityDispatchApi } from '../api/common/qualityDispatch'
import { useToast } from '../hooks/useToast'

const emit = defineEmits(['updated'])
const toast = useToast()
const popup = ref(null)
const selected = ref({})
const context = ref({})
const repairOrderId = ref(0)
const stage = ref('')
const loading = ref(false)
const submitting = ref(false)
const errorMessage = ref('')
const solutionContent = ref('')
const comment = ref('')
const usable = ref(true)

function firstText(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue
    const text = String(value).trim()
    if (text) return text
  }
  return ''
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function positiveId(value) {
  const id = Number(value)
  return Number.isFinite(id) && id > 0 ? id : 0
}

function currentUserId() {
  const user = record(uni.getStorageSync(STORAGE_KEY_USER_INFO))
  return positiveId(firstText(user.userId, user.user_id, user.id))
}

function responsibleUserIds(item = {}) {
  const raw = item.responsibleUserIds ?? item.responsible_user_ids
  const values = Array.isArray(raw) ? raw : firstText(raw).split(/[,，\s]+/).filter(Boolean)
  const primary = firstText(item.responsibleUserId, item.responsible_user_id)
  return new Set([...values, primary].map(positiveId).filter(Boolean))
}

const canSubmitSolution = computed(() => {
  if (!['pending_solution', 'pending_parallel_processing'].includes(stage.value)) return false
  const userId = currentUserId()
  return userId > 0 && responsibleUserIds(selected.value).has(userId)
})

const canConfirm = computed(() => {
  if (stage.value !== 'pending_reporter_confirm') return false
  const reporterId = positiveId(firstText(
    selected.value.reporterUserId,
    selected.value.reporter_user_id,
    context.value.reporterUserId,
    context.value.reporter_user_id
  ))
  return reporterId > 0 && reporterId === currentUserId()
})

const actionMode = computed(() => {
  if (canSubmitSolution.value) return 'solution'
  if (canConfirm.value) return 'confirm'
  return ''
})

const stageLabel = computed(() => ({
  pending_quality_dispatch: '待品质分发',
  pending_solution: '待填解决方法',
  pending_parallel_processing: '内部与供应商同步处理中',
  pending_procurement_review: '待采购发起',
  pending_supplier_collaboration: '待采购发起',
  pending_supplier_reply: '待供应商回复',
  pending_buyer_confirmation: '待采购确认',
  pending_supplier_ack: '待供应商确认',
  pending_procurement_archive: '待采购归档',
  pending_reporter_confirm: '待上报方确认',
  pending_quality_archive: '待品质归档',
  archive: '已处理归档',
  archived: '已归档',
  closed: '已关闭'
}[stage.value] || stage.value || '品质处理'))

const repairTitle = computed(() => firstText(
  context.value.repairNo,
  context.value.repair_no,
  selected.value.repairNo,
  selected.value.repair_no,
  repairOrderId.value ? `整修单 ${repairOrderId.value}` : '品质分发单'
))

const existingSolution = computed(() => firstText(
  context.value.solutionContent,
  context.value.solution_content,
  selected.value.solutionContent,
  selected.value.solution_content
))

const detailRows = computed(() => [
  {
    label: '异常描述',
    value: firstText(context.value.abnormalDesc, context.value.abnormal_desc, selected.value.abnormalDesc, selected.value.abnormal_desc, selected.value.description)
  },
  {
    label: '异常原因',
    value: firstText(context.value.abnormalReason, context.value.abnormal_reason, selected.value.abnormalReason, selected.value.abnormal_reason)
  },
  {
    label: '上报方',
    value: [
      firstText(context.value.reporterDeptName, context.value.reporter_dept_name, selected.value.reporterDeptName, selected.value.reporter_dept_name),
      firstText(context.value.reporterUserName, context.value.reporter_user_name, selected.value.reporterUserName, selected.value.reporter_user_name)
    ].filter(Boolean).join(' / ')
  }
].filter((row) => row.value))

const submitLabel = computed(() => actionMode.value === 'confirm' ? '提交确认' : '提交解决方法')
const submitDisabled = computed(() => loading.value || submitting.value || (actionMode.value === 'solution' && !solutionContent.value.trim()))

async function loadContext() {
  if (!repairOrderId.value) {
    errorMessage.value = '缺少整修单 ID，无法读取品质分发详情。'
    return
  }
  loading.value = true
  errorMessage.value = ''
  try {
    const response = await qualityDispatchApi.getContext(repairOrderId.value)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message)
    context.value = record(response.data)
    stage.value = firstText(context.value.currentNode, context.value.current_node, stage.value)
    solutionContent.value = existingSolution.value
  } catch (error) {
    errorMessage.value = error?.message || '品质分发详情读取失败'
  } finally {
    loading.value = false
  }
}

async function open(item = {}) {
  selected.value = record(item)
  context.value = {}
  repairOrderId.value = positiveId(firstText(item.repairOrderId, item.repair_order_id, item.id))
  stage.value = firstText(item.stage, item.currentNode, item.current_node, item.status)
  solutionContent.value = firstText(item.solutionContent, item.solution_content)
  comment.value = ''
  usable.value = true
  errorMessage.value = ''
  popup.value?.open?.()
  await loadContext()
}

function close() {
  if (submitting.value) return
  popup.value?.close?.()
}

async function submit() {
  if (!actionMode.value || submitDisabled.value) return
  submitting.value = true
  errorMessage.value = ''
  try {
    const response = actionMode.value === 'solution'
      ? await qualityDispatchApi.submitSolution(repairOrderId.value, {
          solutionContent: solutionContent.value.trim(),
          ...(comment.value.trim() ? { comment: comment.value.trim() } : {})
        })
      : await qualityDispatchApi.confirm(repairOrderId.value, {
          usable: usable.value,
          ...(comment.value.trim() ? { comment: comment.value.trim() } : {})
        })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message)
    toast.showSuccessToast(actionMode.value === 'solution'
      ? '解决方法已提交'
      : usable.value ? '已确认方案可用' : '已退回责任部门')
    popup.value?.close?.()
    emit('updated', { item: selected.value, data: response.data })
  } catch (error) {
    errorMessage.value = error?.message || '品质分发处理失败'
  } finally {
    submitting.value = false
  }
}

defineExpose({ open, close })
</script>

<style scoped>
.action-sheet { height:82vh; max-height:1180rpx; min-height:720rpx; padding-bottom:env(safe-area-inset-bottom); background:#f8fafc; display:flex; flex-direction:column; box-sizing:border-box; }
.sheet-head { flex:0 0 auto; min-height:104rpx; padding:22rpx 24rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:20rpx; box-sizing:border-box; }
.sheet-head-copy { min-width:0; }
.sheet-title { display:block; color:#0f172a; font-size:31rpx; line-height:1.25; font-weight:900; }
.sheet-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.icon-button { flex:0 0 58rpx; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:0; border-radius:8rpx; background:#eef2f7; display:flex; align-items:center; justify-content:center; }
.icon-button::after { border:0; }
.sheet-body { flex:1; min-height:0; padding:22rpx 24rpx; box-sizing:border-box; }
.state-card { padding:24rpx; border:1rpx solid #dbe4ef; border-radius:8rpx; background:#fff; color:#475569; font-size:24rpx; line-height:1.55; }
.state-card.error { margin-bottom:18rpx; border-color:#fecaca; background:#fef2f2; color:#b91c1c; }
.state-card.readonly { margin-top:20rpx; background:#f1f5f9; }
.stage-strip { min-height:72rpx; padding:0 20rpx; border-left:6rpx solid #2563eb; background:#eff6ff; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.stage-strip text:first-child { color:#64748b; font-size:22rpx; }
.stage-strip text:last-child { color:#1d4ed8; font-size:24rpx; font-weight:900; text-align:right; }
.detail-grid { margin-top:18rpx; border-top:1rpx solid #dbe4ef; background:#fff; }
.detail-row { padding:20rpx; border:1rpx solid #dbe4ef; border-top:0; display:grid; grid-template-columns:150rpx minmax(0,1fr); gap:18rpx; }
.detail-row text:first-child { color:#64748b; font-size:22rpx; }
.detail-row text:last-child { color:#1e293b; font-size:24rpx; line-height:1.5; word-break:break-all; }
.solution-card { margin-top:18rpx; padding:20rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; }
.solution-card text:first-child { display:block; color:#1d4ed8; font-size:22rpx; font-weight:900; }
.solution-card text:last-child { display:block; margin-top:10rpx; color:#1e3a8a; font-size:24rpx; line-height:1.55; white-space:pre-wrap; }
.form-field { margin-top:22rpx; }
.form-field > text { display:block; margin-bottom:10rpx; color:#334155; font-size:23rpx; font-weight:800; }
.form-field textarea { width:100%; min-height:150rpx; padding:18rpx; border:1rpx solid #cbd5e1; border-radius:8rpx; background:#fff; color:#0f172a; font-size:25rpx; line-height:1.5; box-sizing:border-box; }
.result-switch { display:grid; grid-template-columns:1fr 1fr; border:1rpx solid #cbd5e1; border-radius:8rpx; overflow:hidden; background:#fff; }
.result-switch button { height:70rpx; margin:0; padding:0 12rpx; border:0; border-radius:0; background:#fff; color:#475569; font-size:24rpx; line-height:70rpx; }
.result-switch button + button { border-left:1rpx solid #cbd5e1; }
.result-switch button.active { background:#dcfce7; color:#166534; font-weight:900; }
.result-switch button.active.reject { background:#fee2e2; color:#b91c1c; }
.result-switch button::after { border:0; }
.sheet-actions { flex:0 0 auto; padding:18rpx 24rpx; border-top:1rpx solid #dbe4ef; background:#fff; display:grid; grid-template-columns:1fr 1fr; gap:16rpx; }
.sheet-actions button { height:76rpx; margin:0; border-radius:8rpx; font-size:25rpx; font-weight:900; line-height:76rpx; }
.cancel-button { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.submit-button { border:0; background:#2563eb; color:#fff; }
.sheet-actions button::after { border:0; }
.sheet-actions button[disabled] { opacity:.5; }
</style>
