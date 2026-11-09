<template>
  <view class="page">
    <view class="hero">
      <text class="hero-title">工程联络单审批</text>
      <text class="hero-desc">与电脑端同一套审批协议：签名通过需要选择是否重排，驳回需填写原因。</text>
    </view>

    <view v-if="!detail" class="card">
      <view class="card-head">
        <text class="card-title">待我审批（{{ items.length }}）</text>
        <text class="card-action" @click="load">刷新</text>
      </view>
      <view v-if="loading" class="empty">正在加载…</view>
      <view v-else-if="!items.length" class="empty">没有待审批的工程联络单</view>
      <view v-for="item in items" :key="item.id" class="row" @click="open(item)">
        <view class="row-main">
          <text class="row-title">{{ item.title || item.snapshot?.detail?.sheet?.moldNumber || '工程联络单' }}</text>
          <text class="row-sub">{{ item.snapshot?.detail?.sheet?.customerName || '' }} · {{ item.snapshot?.detail?.sheet?.moldNumber || '' }}</text>
        </view>
        <text class="row-tag">{{ item.business_type === 'contact_sheet' ? '品质审批' : (item.business_type || '审批') }}</text>
      </view>
    </view>

    <view v-else class="card">
      <view class="card-head">
        <text class="card-title">{{ sheet.moldNumber || '工程联络单' }}</text>
        <text class="card-action" @click="back">返回列表</text>
      </view>
      <view class="kv"><text class="kv-k">客户</text><text class="kv-v">{{ sheet.customerName || '未填写' }}</text></view>
      <view class="kv"><text class="kv-k">模具编号</text><text class="kv-v">{{ sheet.moldNumber || '未填写' }}</text></view>
      <view class="kv"><text class="kv-k">责任部门</text><text class="kv-v">{{ sheet.responsibleDepartment || '未填写' }}</text></view>
      <view class="kv"><text class="kv-k">申请日期</text><text class="kv-v">{{ sheet.applicationDate || '未填写' }}</text></view>
      <view class="kv"><text class="kv-k">变更说明</text><text class="kv-v">{{ sheet.description || '未填写' }}</text></view>
      <view class="kv"><text class="kv-k">相关单位</text><text class="kv-v">{{ unitNames || '未勾选' }}</text></view>

      <view v-if="canApprove" class="field">
        <text class="field-label">项目是否重排</text>
        <view class="chip-row">
          <view class="chip" :class="{ 'chip-active': replan === true }" @click="replan = true">重排</view>
          <view class="chip" :class="{ 'chip-active': replan === false }" @click="replan = false">不重排</view>
        </view>
      </view>
      <view v-if="canApprove" class="field">
        <text class="field-label">品质签名（须与本人姓名一致）</text>
        <input class="field-input" :value="signature" maxlength="100" @input="onSignature" />
      </view>
      <view class="field">
        <text class="field-label">审批意见{{ canReject ? '（驳回必填）' : '' }}</text>
        <textarea class="field-textarea" :value="comment" maxlength="2000" @input="onComment" />
      </view>

      <text v-if="errorMessage" class="field-error">{{ errorMessage }}</text>
      <view class="action-row">
        <button v-if="canApprove" class="primary-btn" :disabled="busy" @click="decide('APPROVE')">签名并通过</button>
        <button v-if="canReject" class="ghost-btn" :disabled="busy" @click="decide('REJECT')">驳回</button>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { contactApprovalApi } from '../../../api/common/contactApproval'
import { STORAGE_KEY_USER_INFO } from '../../../constants/app'

const items = ref([])
const loading = ref(false)
const busy = ref(false)
const detail = ref(null)
const errorMessage = ref('')
const comment = ref('')
const replan = ref(null)
const signature = ref(defaultSignature())

onShow(() => { void load() })

function defaultSignature() {
  const info = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
  return info.nickName || info.nick_name || info.userName || ''
}

const sheet = computed(() => detail.value?.snapshot?.detail?.sheet || detail.value?.sheet || {})
const actions = computed(() => detail.value?.allowed_actions || [])
const canApprove = computed(() => actions.value.includes('APPROVE'))
const canReject = computed(() => actions.value.includes('REJECT'))
const unitNames = computed(() => (sheet.value.units || []).filter((unit) => unit.checked).map((unit) => unit.label).join('、'))

async function load() {
  loading.value = true
  try {
    const rows = await contactApprovalApi.list()
    items.value = (Array.isArray(rows) ? rows : []).filter((row) => row.business_type === 'contact_sheet')
  } catch (error) {
    items.value = []
    uni.showToast({ title: error?.message || '读取待审批失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function open(item) {
  busy.value = true
  errorMessage.value = ''
  comment.value = ''
  replan.value = null
  try {
    detail.value = await contactApprovalApi.detail(item.id)
  } catch (error) {
    uni.showToast({ title: error?.message || '读取审批详情失败', icon: 'none' })
  } finally {
    busy.value = false
  }
}

function back() {
  detail.value = null
  errorMessage.value = ''
  void load()
}

function onComment(event) {
  comment.value = event?.detail?.value ?? ''
}

function onSignature(event) {
  signature.value = event?.detail?.value ?? ''
}

/** 复用 Web 的 DecisionInput + contact_sheet_signoff；payload 字段一个不多。 */
async function decide(decision) {
  if (busy.value) return
  const current = detail.value
  if (!current) return
  if (decision === 'REJECT' && !comment.value.trim()) {
    errorMessage.value = '请填写驳回原因，将随通知发送给签名人'
    return
  }
  if (decision === 'APPROVE') {
    if (replan.value === null) {
      errorMessage.value = '请选择重排或不重排'
      return
    }
    if (!signature.value.trim()) {
      errorMessage.value = '请填写品质签名'
      return
    }
  }
  busy.value = true
  errorMessage.value = ''
  try {
    const payload = {
      instance_id: current.id,
      seat_id: current.seat_id,
      seat_version: current.seat_version,
      version: current.version,
      snapshot_hash: current.snapshot_hash,
      decision,
      comment: comment.value,
      ...(decision === 'APPROVE'
        ? {
            contact_sheet_signoff: {
              checked: true,
              signature: signature.value.trim(),
              requires_project_replan: replan.value === true,
              selected_departments: (sheet.value.units || []).filter((unit) => unit.checked).map((unit) => unit.label),
              unit_signatures: (sheet.value.units || [])
                .filter((unit) => unit.checked && unit.signature)
                .map((unit) => ({ unit_label: unit.label, signature: unit.signature })),
            },
          }
        : {}),
    }
    const intent = await contactApprovalApi.decisionIntent(payload)
    await contactApprovalApi.confirm(intent.id, intent.challenge)
    uni.showToast({ title: decision === 'APPROVE' ? '已签名通过' : '已驳回', icon: 'none' })
    back()
  } catch (error) {
    errorMessage.value = error?.message || '提交审批失败'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.page { min-height: 100vh; padding: 24rpx 24rpx 60rpx; background: var(--app-bg, #f4f7fb); }
.hero { padding: 28rpx 24rpx; border-radius: 20rpx; background: var(--app-surface, #fff); border: 1rpx solid #e2e8f0; }
.hero-title { display: block; color: #0f172a; font-size: 34rpx; font-weight: 800; }
.hero-desc { display: block; margin-top: 10rpx; color: #64748b; font-size: 24rpx; line-height: 1.6; }
.card { margin-top: 20rpx; padding: 24rpx; border-radius: 20rpx; background: var(--app-surface, #fff); border: 1rpx solid #e2e8f0; }
.card-head { display: flex; align-items: center; justify-content: space-between; }
.card-title { color: #0f172a; font-size: 28rpx; font-weight: 800; }
.card-action { color: var(--app-primary, #2563eb); font-size: 24rpx; font-weight: 700; }
.empty { padding: 40rpx 0; color: #94a3b8; font-size: 24rpx; text-align: center; }
.row { display: flex; align-items: center; gap: 16rpx; padding: 20rpx 0; border-top: 1rpx solid #eef2f7; }
.row-main { flex: 1; min-width: 0; }
.row-title { display: block; color: #0f172a; font-size: 27rpx; font-weight: 700; }
.row-sub { display: block; margin-top: 6rpx; color: #94a3b8; font-size: 22rpx; }
.row-tag { padding: 4rpx 12rpx; border-radius: 999rpx; background: #eef2ff; color: #4338ca; font-size: 21rpx; font-weight: 700; }
.kv { display: flex; gap: 16rpx; padding: 14rpx 0; border-top: 1rpx solid #eef2f7; font-size: 25rpx; }
.kv:first-of-type { border-top: none; }
.kv-k { flex: 0 0 150rpx; color: #64748b; }
.kv-v { flex: 1; color: #0f172a; line-height: 1.5; word-break: break-all; }
.field { padding-top: 18rpx; }
.field-label { display: block; color: #475569; font-size: 24rpx; }
.field-input { margin-top: 10rpx; min-height: 72rpx; padding: 0 18rpx; border: 1rpx solid #dbe3ee; border-radius: 12rpx; background: #f8fafc; font-size: 27rpx; }
.field-textarea { margin-top: 10rpx; width: 100%; height: 140rpx; padding: 14rpx 18rpx; border: 1rpx solid #dbe3ee; border-radius: 12rpx; background: #f8fafc; font-size: 27rpx; box-sizing: border-box; }
.field-error { display: block; margin-top: 12rpx; color: #dc2626; font-size: 23rpx; }
.chip-row { display: flex; gap: 16rpx; margin-top: 12rpx; }
.chip { padding: 12rpx 26rpx; border-radius: 999rpx; border: 1rpx solid #dbe3ee; background: #f8fafc; color: #475569; font-size: 24rpx; }
.chip-active { border-color: var(--app-primary, #2563eb); background: #e0edff; color: #1d4ed8; font-weight: 700; }
.action-row { display: flex; gap: 20rpx; margin-top: 24rpx; }
.primary-btn, .ghost-btn { flex: 1; height: 84rpx; line-height: 84rpx; border-radius: 16rpx; font-size: 28rpx; font-weight: 800; }
.primary-btn { background: var(--app-primary, #2563eb); color: #fff; }
.ghost-btn { background: #f1f5f9; color: #334155; }
</style>
