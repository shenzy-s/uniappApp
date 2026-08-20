<template>
  <view :class="['todo-panel', { collector }]">
    <template v-if="!collector">
    <view class="panel-head">
      <view><text>委外采购价格待办</text><text>填价、发询价及超区间成交价</text></view>
      <button :disabled="loading" @click="loadAll"><uni-icons type="refreshempty" size="16" color="#334155" /></button>
    </view>
    <view v-if="!enabled" class="state">当前账号未启用委外采购操作。</view>
    <template v-else>
      <view v-for="group in groups" :key="group.mode" class="todo-group">
        <view class="group-head"><text>{{ group.title }}</text><text>{{ group.rows.length }} 项</text></view>
        <view v-if="group.loading" class="state">正在加载...</view>
        <view v-else-if="group.error" class="state error"><text>{{ group.error }}</text><button @click="loadGroup(group.mode)">重试</button></view>
        <view v-else-if="!group.rows.length" class="state compact">暂无{{ group.title }}</view>
        <button v-for="row in group.rows" :key="`${group.mode}-${row.inquiryId}`" class="todo-card" @click="openRow(row)">
          <view class="card-head"><view><text>{{ row.projectNo || `询价单#${row.inquiryId}` }}</text><text>{{ row.projectName || row.title || '委外项目' }}</text></view><text>{{ actionLabel(row.mode) }}</text></view>
          <view class="meta"><text>{{ outsourceTypeLabel(row.outsourceType) }}</text><text>交期 {{ dateText(row.deliveryDate) }}</text><text>核算价 {{ money(row.referenceTotalAmount) }}</text></view>
          <view v-if="row.mode === 'final_price'" class="range-meta"><text>超区间报价 {{ row.overRangeCount }} 份</text><text>最低超区间报价 {{ money(row.lowestOverQuoteAmount) }}</text></view>
        </button>
      </view>
    </template>
    </template>

    <uni-popup ref="quotePopup" type="bottom" background-color="transparent" :is-mask-click="false">
      <OutsourceBuyerQuoteSheet
        v-if="activeRow && activeRow.mode !== 'final_price'"
        :inquiry-id="activeRow.inquiryId"
        :project-id="activeRow.projectId"
        :initial-mode="activeRow.mode"
        @close="closeQuote"
        @completed="handleQuoteCompleted"
      />
    </uni-popup>
    <uni-popup ref="finalPopup" type="bottom" background-color="transparent" :is-mask-click="false">
      <OutsourceFinalPriceSheet
        v-if="activeRow && activeRow.mode === 'final_price'"
        :inquiry-id="activeRow.inquiryId"
        @close="closeFinal"
        @completed="handleFinalCompleted"
      />
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { API_CODE_SUCCESS } from '@/constants/app'
import { entrustInquiryApi } from '@/api/entrust/inquiry'
import { normalizeBuyerQuotePendingRows } from '@/utils/entrustBuyerQuote'
import OutsourceBuyerQuoteSheet from '@/components/entrust/OutsourceBuyerQuoteSheet.vue'
import OutsourceFinalPriceSheet from '@/components/entrust/OutsourceFinalPriceSheet.vue'

const props = defineProps({
  enabled: { type: Boolean, default: true },
  collector: { type: Boolean, default: false },
})
const emit = defineEmits(['completed', 'rows-change'])
const loading = ref(false)
const quotePopup = ref(null)
const finalPopup = ref(null)
const activeRow = ref(null)
const state = reactive({
  buyer_quote: { rows: [], loading: false, error: '' },
  inquiry_send: { rows: [], loading: false, error: '' },
  final_price: { rows: [], loading: false, error: '' },
})
const groups = computed(() => [
  { mode: 'buyer_quote', title: '待填报价与区间', ...state.buyer_quote },
  { mode: 'inquiry_send', title: '待选加工商发询价', ...state.inquiry_send },
  { mode: 'final_price', title: '待填成交价', ...state.final_price },
])
const config = {
  buyer_quote: { method: 'pendingBuyerQuoteList' },
  inquiry_send: { method: 'pendingInquirySendList' },
  final_price: { method: 'pendingFinalPriceList' },
}
function money(value) { if (value === null || value === undefined || value === '') return '—'; const amount = Number(value); return Number.isFinite(amount) ? `¥${amount.toFixed(2)}` : '—' }
function dateText(value) { return value ? String(value).replace('T', ' ').slice(0, 16) : '—' }
function outsourceTypeLabel(value) { return { operation: '单工序委外', part: '零件委外', mold: '模具委外' }[value] || value || '委外' }
function actionLabel(mode) { return { buyer_quote: '填写报价', inquiry_send: '发送询价', final_price: '填写成交价' }[mode] || '处理' }
async function loadGroup(mode) {
  if (!props.enabled || !config[mode]) return
  const target = state[mode]
  target.loading = true
  target.error = ''
  try {
    const response = await entrustInquiryApi[config[mode].method]({ page_num: 1, page_size: 100 })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '加载失败')
    target.rows = normalizeBuyerQuotePendingRows(response, mode)
  } catch (error) { target.error = error?.message || '加载失败' }
  finally { target.loading = false }
}
async function loadAll() {
  if (!props.enabled) return
  loading.value = true
  await Promise.all(['buyer_quote', 'inquiry_send', 'final_price'].map(loadGroup))
  loading.value = false
  emit('rows-change', Object.values(state).flatMap((item) => item.rows))
}
function openRow(row) {
  activeRow.value = row
  if (row.mode === 'final_price') finalPopup.value?.open?.('bottom')
  else quotePopup.value?.open?.('bottom')
}
function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim()) return String(value).trim()
  }
  return ''
}
function actionTarget(action = {}) {
  const payload = action.payload && typeof action.payload === 'object' ? action.payload : {}
  const routeQuerySource = action.routeQuery || action.route_query || payload.routeQuery || payload.route_query
  const routeQuery = routeQuerySource && typeof routeQuerySource === 'object' ? routeQuerySource : {}
  return {
    inquiryId: firstText(routeQuery.inquiryId, routeQuery.inquiry_id),
    projectNo: firstText(routeQuery.projectNo, routeQuery.project_no, action.projectNo, action.project_no, payload.projectNo, payload.project_no),
  }
}
function rowInquiryId(row = {}) { return firstText(row.inquiryId, row.inquiry_id) }
function rowProjectNo(row = {}) { return firstText(row.projectNo, row.project_no) }
async function openAction(actionType, action = {}) {
  if (!props.enabled) {
    uni.showToast({ title: '当前账号未启用委外采购操作', icon: 'none' })
    return false
  }
  const type = firstText(actionType).toLowerCase()
  const mode = type.startsWith('outsource.final_price.')
    ? 'final_price'
    : (type === 'outsource.buyer_quote.send' ? 'inquiry_send' : 'buyer_quote')
  const target = actionTarget(action)
  if (!target.inquiryId && !target.projectNo) {
    uni.showToast({ title: 'AI 动作缺少询价单或项目编号', icon: 'none' })
    return false
  }
  await loadAll()
  if (target.inquiryId) {
    const knownRow = Object.values(state).flatMap((item) => item.rows).find((row) => rowInquiryId(row) === target.inquiryId)
    const resolvedMode = type === 'outsource.buyer_quote.open' && knownRow?.mode ? knownRow.mode : mode
    openRow({ ...(knownRow || {}), inquiryId: target.inquiryId, mode: resolvedMode })
    await nextTick()
    return true
  }
  if (mode === 'final_price') {
    uni.showToast({ title: '成交价动作必须提供询价单编号', icon: 'none' })
    return false
  }
  const modeRows = type === 'outsource.buyer_quote.open'
    ? [...state.buyer_quote.rows, ...state.inquiry_send.rows]
    : state[mode].rows
  const matches = modeRows.filter((row) => rowProjectNo(row) === target.projectNo)
  if (matches.length !== 1) {
    const message = matches.length ? '项目对应多条待办，请从待办列表选择' : '未找到对应的委外价格待办'
    uni.showToast({ title: message, icon: 'none' })
    return false
  }
  openRow({ ...matches[0], mode: matches[0].mode || mode })
  await nextTick()
  return true
}
function closeQuote() { quotePopup.value?.close?.(); activeRow.value = null }
function closeFinal() { finalPopup.value?.close?.(); activeRow.value = null }
async function handleQuoteCompleted(event = {}) {
  await loadAll()
  emit('completed', event)
  if (event.action === 'inquiry_sent') closeQuote()
}
async function handleFinalCompleted(event = {}) { await loadAll(); emit('completed', event); closeFinal() }

watch(() => props.enabled, (enabled) => { if (enabled) loadAll() }, { immediate: true })

defineExpose({ reload: loadAll, openAction })
</script>

<style scoped>
.todo-panel{margin:0 0 20rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff;overflow:hidden}.todo-panel.collector{margin:0;border:0;background:transparent;overflow:visible}.panel-head{padding:18rpx 22rpx;border-bottom:1rpx solid #eef2f7;display:flex;justify-content:space-between;align-items:center}.panel-head>view{display:grid;gap:4rpx}.panel-head>view text:first-child{font-size:27rpx;font-weight:900}.panel-head>view text:last-child{font-size:20rpx;color:#64748b}.panel-head button{width:54rpx;height:54rpx;margin:0;padding:0;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff}.todo-group{padding:16rpx 20rpx;border-bottom:1rpx solid #eef2f7}.todo-group:last-child{border-bottom:0}.group-head{display:flex;justify-content:space-between;margin-bottom:12rpx}.group-head text:first-child{font-size:24rpx;font-weight:900}.group-head text:last-child{font-size:20rpx;color:#64748b}.state{padding:18rpx;border:1rpx dashed #cbd5e1;border-radius:10rpx;color:#64748b;font-size:21rpx;display:flex;justify-content:space-between;align-items:center;gap:12rpx}.state.compact{padding:14rpx}.state.error{color:#b91c1c;background:#fff1f2}.state button{width:auto;height:52rpx;margin:0;padding:0 14rpx;border:1rpx solid #cbd5e1;background:#fff;color:#334155;font-size:20rpx}.todo-card{width:100%;margin:0 0 12rpx;padding:16rpx;border:1rpx solid #dbe4ef;border-radius:11rpx;background:#fff;text-align:left;display:grid;gap:11rpx}.todo-card:last-child{margin-bottom:0}.card-head{display:flex;justify-content:space-between;gap:12rpx}.card-head>view{min-width:0;display:grid;gap:3rpx}.card-head>view text:first-child{font-size:24rpx;font-weight:900;color:#0f172a}.card-head>view text:last-child{font-size:20rpx;color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.card-head>text{flex-shrink:0;padding:5rpx 10rpx;border-radius:999rpx;background:#eff6ff;color:#1d4ed8;font-size:19rpx;font-weight:900}.meta,.range-meta{display:flex;gap:10rpx 16rpx;flex-wrap:wrap;color:#475569;font-size:20rpx}.range-meta{padding-top:10rpx;border-top:1rpx solid #eef2f7;color:#b45309}
</style>
