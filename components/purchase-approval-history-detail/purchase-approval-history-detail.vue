<template>
  <uni-popup ref="popup" type="bottom" @change="handleChange">
    <view class="history-detail">
      <view class="history-head">
        <text>审批详情</text>
        <button class="history-close" aria-label="关闭审批详情" @click="close"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
      </view>
      <scroll-view scroll-y class="history-scroll">
        <view v-if="loading" class="history-state">正在读取审批详情...</view>
        <view v-else-if="error" class="history-state history-error">
          <text>{{ error }}</text>
          <button v-if="historyInstanceId(selected)" class="history-button" @click="load">重试</button>
        </view>
        <view v-else-if="detail" class="history-body">
          <view class="history-hero">
            <text class="history-eyebrow">{{ businessLabel }}</text>
            <text class="history-title">{{ detail.title }}</text>
            <text class="history-subtitle">{{ detail.businessNo }}</text>
            <text :class="['history-status', `tone-${detail.tone}`]">{{ detail.label }}</text>
          </view>
          <view class="history-summary">
            <view v-for="item in detail.summary" :key="item.label" class="history-field"><text class="history-label">{{ item.label }}</text><text>{{ item.value }}</text></view>
          </view>
          <text class="history-section-title">审批流程</text>
          <view v-if="!detail.nodes.length" class="history-state">暂无流程节点</view>
          <view v-for="node in detail.nodes" :key="node.key" :class="['history-node', `tone-${node.tone}`]">
            <view class="history-dot" />
            <text class="history-node-title">{{ node.title }}</text>
            <text class="history-node-status">{{ node.label }}</text>
            <text v-if="node.time !== '-'" class="history-label">{{ node.timeLabel }}：{{ node.time }}</text>
            <view v-for="person in node.people" :key="person" class="history-person">
              <text class="history-avatar">{{ person.slice(-2) }}</text>
              <view class="history-person-copy"><text>{{ person }}</text><text class="history-node-status">{{ node.personStatus }}</text></view>
            </view>
            <text v-if="node.comment" class="history-comment">意见：{{ node.comment }}</text>
            <button v-if="node.purchaseNode && detail.canViewMaterials" class="history-button" :disabled="materialLoading" @click="openMaterials">{{ materialLoading ? '读取中...' : '采购明细' }}</button>
          </view>
          <button v-if="detail.canViewMaterials && !hasPurchaseNode" class="history-button" :disabled="materialLoading" @click="openMaterials">{{ materialLoading ? '读取中...' : '采购明细' }}</button>
          <view v-if="materialError" class="history-state history-error"><text>{{ materialError }}</text><button class="history-button" :disabled="materialLoading" @click="openMaterials">重试采购明细</button></view>
          <template v-if="detail.ccNames.length"><text class="history-section-title">抄送人</text><text class="history-comment">{{ detail.ccNames.join('、') }}</text></template>
          <text class="history-section-title">审批记录</text>
          <view v-if="!detail.records.length" class="history-state">暂无审批记录</view>
          <view v-for="item in detail.records" :key="item.key" class="history-record">
            <text class="history-node-title">{{ item.title }} / {{ item.label }}</text>
            <text class="history-label">{{ item.person }} · {{ item.time }}</text>
            <text v-if="item.comment" class="history-comment">意见：{{ item.comment }}</text>
          </view>
        </view>
      </scroll-view>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { workflowTodoApi } from '@/api/workflow/todo'
import { purchaseApprovalApi } from '@/api/purchase/approval'
import { entrustInquiryApi } from '@/api/entrust/inquiry'
import { historyInstanceId, normalizeHistoryDetail } from '../../pages/purchase/utils/approvalHistoryDetail'

const emit = defineEmits(['materials'])
const popup = ref(null)
const selected = ref({})
const detail = ref(null)
const loading = ref(false)
const error = ref('')
const materialLoading = ref(false)
const materialError = ref('')
let generation = 0
const businessLabel = computed(() => ({ design_order: '采购申请', purchase_request: '采购申请', purchase_manual_dispatch: '人工直派审批', outsource_order: '委外订单', outsource_order_approval: '委外订单' })[detail.value?.businessType] || '工作流审批')
const hasPurchaseNode = computed(() => detail.value?.nodes.some(node => node.purchaseNode))

function open(row) {
  selected.value = row || {}
  popup.value?.open('bottom')
  load()
}
function invalidate() { generation += 1; loading.value = false; materialLoading.value = false }
function close() { invalidate(); popup.value?.close() }
function handleChange(event) { if (!event.show) invalidate() }
onBeforeUnmount(invalidate)
async function load() {
  const current = ++generation
  detail.value = null
  error.value = ''
  materialError.value = ''
  materialLoading.value = false
  const id = historyInstanceId(selected.value)
  if (!id) { loading.value = false; error.value = '该记录缺少有效流程实例编号，暂时无法查看详情。'; return }
  loading.value = true
  try {
    const response = await workflowTodoApi.detail(id)
    if (current !== generation) return
    const data = response.data
    if (!data || !(data.instance || data.processInstance || data.process_instance)) throw new Error('审批流程不存在或已不可访问，请刷新记录后重试。')
    detail.value = normalizeHistoryDetail(data, selected.value)
  } catch (failure) {
    if (current === generation) error.value = failure?.message || '审批详情读取失败，请重试。'
  } finally { if (current === generation) loading.value = false }
}
async function openMaterials() {
  if (!detail.value || materialLoading.value) return
  const current = generation
  const model = detail.value
  materialLoading.value = true
  materialError.value = ''
  try {
    let materialDetail = model.approvalDetail
    let pricing = null
    // These read endpoints also accept completed requests; no pending task is required.
    if (model.businessId && ['design_order', 'purchase_request'].includes(model.businessType)) {
      const response = await purchaseApprovalApi.requestDetail(model.businessId)
      if (response.code !== 200) throw new Error(response.message || '采购明细读取失败')
      materialDetail = { ...materialDetail, ...response.data, request: { ...materialDetail.request, ...response.data?.request }, nodes: materialDetail.nodes, records: materialDetail.records }
    } else if (model.businessId && ['outsource_order', 'outsource_order_approval'].includes(model.businessType)) {
      const response = await entrustInquiryApi.orderApprovalDetail(model.businessId)
      if (response.code !== 200) throw new Error(response.message || '委外采购明细读取失败')
      pricing = response.data
      materialDetail = { ...materialDetail, details: pricing?.details || pricing?.items || materialDetail.details }
    }
    if (current !== generation) return
    emit('materials', { row: { ...selected.value, businessType: model.businessType, requestId: model.businessId }, detail: materialDetail, pricing })
  } catch (failure) {
    if (current === generation) materialError.value = failure?.message || '采购明细读取失败，请重试。'
  } finally { if (current === generation) materialLoading.value = false }
}
defineExpose({ open, close })
</script>

<style scoped>
.history-detail { height: 88vh; display: flex; flex-direction: column; overflow: hidden; background: #fff; border-radius: 24rpx 24rpx 0 0; padding-bottom: env(safe-area-inset-bottom); box-sizing: border-box; }
.history-head { flex: none; display: flex; justify-content: space-between; align-items: center; padding: 12rpx 24rpx; border-bottom: 1rpx solid #e2e8f0; font-size: 32rpx; font-weight: 700; }
.history-close { width: 80rpx; height: 80rpx; padding: 0; margin: 0; display: flex; align-items: center; justify-content: center; background: transparent; }
.history-close::after, .history-button::after { border: 0; }
.history-scroll { flex: 1; height: 0; min-height: 0; }
.history-body { padding: 24rpx; color: #0f172a; font-size: 28rpx; line-height: 1.5; }
.history-hero, .history-record, .history-person-copy { display: flex; flex-direction: column; gap: 8rpx; min-width: 0; }
.history-hero { padding: 20rpx; background: #f8fbff; border: 1rpx solid #dbeafe; border-radius: 12rpx; }
.history-title { font-size: 32rpx; font-weight: 700; }
.history-title, .history-subtitle, .history-field, .history-comment, .history-person-copy, .history-node-title, .history-label { white-space: normal; overflow-wrap: anywhere; word-break: break-all; }
.history-eyebrow { color: #059669; font-size: 24rpx; }
.history-subtitle, .history-label { font-size: 24rpx; color: #64748b; }
.history-status { align-self: flex-start; padding: 4rpx 14rpx; border-radius: 8rpx; background: #f1f5f9; font-size: 24rpx; }
.history-status.tone-done, .tone-done .history-node-status { color: #15803d; }
.history-status.tone-danger, .tone-danger .history-node-status { color: #b91c1c; }
.history-status.tone-pending, .tone-pending .history-node-status { color: #b45309; }
.history-status.tone-muted, .tone-muted .history-node-status { color: #64748b; }
.history-summary { display: flex; flex-wrap: wrap; margin-top: 20rpx; border: 1rpx solid #e2e8f0; border-radius: 12rpx; }
.history-field { width: 50%; min-width: 0; padding: 16rpx; box-sizing: border-box; display: flex; flex-direction: column; gap: 8rpx; }
.history-section-title { display: block; margin: 28rpx 0 20rpx; font-size: 30rpx; font-weight: 700; }
.history-node { position: relative; margin-left: 12rpx; padding: 0 0 28rpx 30rpx; border-left: 2rpx solid #dbe4ef; display: flex; flex-direction: column; align-items: flex-start; gap: 8rpx; min-width: 0; }
.history-dot { position: absolute; top: 10rpx; left: -10rpx; width: 14rpx; height: 14rpx; border: 2rpx solid #94a3b8; border-radius: 50%; background: #fff; }
.tone-done .history-dot { border-color: #16a34a; }
.tone-danger .history-dot { border-color: #dc2626; }
.tone-pending .history-dot { border-color: #d97706; }
.history-node-title { font-weight: 700; }
.history-node-status { font-size: 24rpx; }
.history-person { display: flex; gap: 14rpx; align-items: center; min-width: 0; max-width: 100%; margin-top: 8rpx; }
.history-avatar { flex: none; width: 56rpx; height: 56rpx; border-radius: 50%; background: #eff6ff; color: #2563eb; text-align: center; line-height: 56rpx; font-size: 24rpx; }
.history-comment { display: block; max-width: 100%; padding: 12rpx; background: #f8fafc; color: #475569; font-size: 24rpx; box-sizing: border-box; }
.history-record { padding: 18rpx; border: 1rpx solid #e2e8f0; border-radius: 12rpx; margin-bottom: 12rpx; }
.history-button { min-height: 80rpx; max-width: 100%; margin: 8rpx 0; padding: 16rpx 22rpx; line-height: 1.5; font-size: 26rpx; color: #2563eb; background: #eff6ff; border-radius: 12rpx; }
.history-button[disabled] { opacity: .6; }
.history-state { padding: 28rpx; color: #64748b; font-size: 26rpx; white-space: normal; overflow-wrap: anywhere; }
.history-error { color: #b91c1c; }
</style>
