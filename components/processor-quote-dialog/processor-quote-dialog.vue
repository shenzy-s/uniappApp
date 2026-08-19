<template>
  <uni-popup ref="popup" type="bottom" background-color="#ffffff" @change="handlePopupChange">
    <view class="quote-sheet">
      <view class="sheet-head">
        <view class="sheet-main">
          <text class="sheet-title">填写报价</text>
          <text class="sheet-subtitle">{{ displayText(currentItem.title, todoTitle || '询价报价') }}</text>
        </view>
        <button class="sheet-close" @click="close">
          <uni-icons type="closeempty" size="24" color="#64748b" />
        </button>
      </view>

      <view v-if="loading" class="sheet-state">
        <text>正在加载询价详情...</text>
      </view>
      <view v-else-if="loadError" class="sheet-state error">
        <text>{{ loadError }}</text>
        <button class="retry-btn" @click="reload">重新加载</button>
      </view>

      <template v-else>
        <scroll-view class="quote-form-scroll" scroll-y :show-scrollbar="false">
        <view class="quote-context">
          <view class="context-item">
            <text class="context-label">客户</text>
            <text class="context-value">{{ displayText(currentItem.customer_name) }}</text>
          </view>
          <view class="context-item">
            <text class="context-label">订单</text>
            <text class="context-value">{{ displayText(currentItem.order_no) }}</text>
          </view>
          <view class="context-item">
            <text class="context-label">报价截止</text>
            <text class="context-value">{{ formatDateText(currentItem.deadline) }}</text>
          </view>
          <view class="context-item">
            <text class="context-label">要求交期</text>
            <text class="context-value">{{ formatDateText(currentItem.delivery_date, true) }}</text>
          </view>
        </view>

        <view class="buyer-target-card">
          <text>采购方目标报价</text>
          <text>{{ buyerTargetQuoteText }}</text>
          <text>整单总额，仅供本次报价参考</text>
        </view>

        <view class="tax-option" @click="quoteForm.taxIncluded = !quoteForm.taxIncluded">
          <checkbox :checked="quoteForm.taxIncluded" color="#2f7df6" @click.stop="quoteForm.taxIncluded = !quoteForm.taxIncluded" />
          <text>报价含税（默认勾选，取消则为不含税）</text>
        </view>

        <view v-if="quoteLines.length > 1" class="quote-mode">
          <button :class="quoteMode === 'item' ? 'mode-btn active' : 'mode-btn'" @click="setQuoteMode('item')">分项报价</button>
          <button :class="quoteMode === 'lump' ? 'mode-btn active' : 'mode-btn'" @click="setQuoteMode('lump')">整单总价</button>
        </view>

        <view v-if="quoteMode === 'lump'" class="field-block">
          <text class="field-label required">整单总价</text>
          <input v-model="quoteForm.totalText" class="input" type="digit" placeholder="请输入整单总价" placeholder-class="placeholder" />
        </view>

        <view class="field-block">
          <text class="field-label required">承诺交付日期</text>
          <picker mode="date" :value="quoteForm.deliveryDate" @change="onDeliveryDateChange">
            <view :class="quoteForm.deliveryDate ? 'date-picker' : 'date-picker placeholder'">
              {{ quoteForm.deliveryDate || '请选择承诺交付日期' }}
            </view>
          </picker>
          <text v-if="currentItem.delivery_date" class="date-hint">询价要求：{{ formatDateText(currentItem.delivery_date) }}</text>
        </view>

        <view class="quote-lines">
          <view v-for="(line, index) in quoteLines" :key="lineKey(line, index)" class="line-card">
            <view class="line-head">
              <view class="line-main">
                <text class="line-title">{{ displayText(line.part_no) }}</text>
                <text class="line-subtitle">{{ displayText(line.part_name) }}</text>
              </view>
              <text class="qty-text">x{{ formatNumberText(line.qty, 0) }}</text>
            </view>
            <view class="line-details">
              <view class="wide"><text>所需工艺</text><text>{{ lineProcessesText(line) }}</text></view>
              <view><text>模具号</text><text>{{ displayText(line.mold_code || line.moldCode || line.mold_no) }}</text></view>
              <view><text>材质</text><text>{{ displayText(line.material) }}</text></view>
              <view class="wide"><text>长 × 宽 × 高</text><text>{{ lineDimensionsText(line) }}</text></view>
            </view>
            <view v-if="quoteMode === 'item'" class="line-input-row">
              <text class="field-label">单价</text>
              <input v-model="line.unitPriceText" class="line-input" type="digit" placeholder="0.00" placeholder-class="placeholder" />
              <text class="line-total">{{ lineTotalText(line) }}</text>
            </view>
          </view>
        </view>

        <view class="quote-summary">
          <text>报价合计</text>
          <text class="quote-total">{{ quoteTotalText }}</text>
        </view>

        <view class="field-block note-field">
          <text class="field-label">备注</text>
          <input v-model="quoteForm.note" class="input" type="text" placeholder="选填" placeholder-class="placeholder" />
        </view>
        </scroll-view>

        <view class="sheet-actions">
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitQuote">
            {{ submitting ? '处理中...' : '发送报价' }}
          </button>
        </view>
      </template>
    </view>
  </uni-popup>
</template>

<script setup>
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { API_CODE_SUCCESS } from '../../constants/app'
import { processorApi } from '../../api/processor/processor'
import { useToast } from '../../hooks/useToast'
import {
  displayText,
  formatDateText,
  formatMoney,
  formatNumberText,
  parseNumberInput,
  trimText,
} from '../../pages/processor/shared'

const emit = defineEmits(['submitted', 'closed'])
const props = defineProps({
  todo: {
    type: Object,
    default: () => ({}),
  },
  openRequest: {
    type: Number,
    default: 0,
  },
})

const toast = useToast()
const popup = ref(null)
const loading = ref(false)
const loadError = ref('')
const submitting = ref(false)
const currentTodo = ref({})
const currentItem = ref({})
const quoteMode = ref('item')
const quoteLines = ref([])
const quoteForm = reactive({ totalText: '', deliveryDate: '', note: '', taxIncluded: true })
let loadSequence = 0

function isAlreadySubmittedQuoteResponse(response = {}) {
  const message = trimText(response.message || response.msg)
  return Number(response.code) === 601 || (
    message.includes('已提交报价') &&
    message.includes('不能重复填写')
  )
}

function handleInvalidSubmittedQuote(response = {}) {
  if (!isAlreadySubmittedQuoteResponse(response)) return false
  toast.showErrorToast(response.message || response.msg || '该询价已提交报价，无需重复填写')
  emit('submitted', {
    invitationId: currentItem.value.invitation_id,
    todoId: currentTodo.value.id,
    stale: true,
  })
  close()
  return true
}

const QUOTE_META_PART_NO = '__QUOTE_META__'
const todoTitle = computed(() => trimText(currentTodo.value?.title))
const quoteTotalText = computed(() => formatMoney(quoteTotal()))
const buyerTargetQuoteText = computed(() => {
  const value = currentItem.value.our_quote_amount ?? currentItem.value.ourQuoteAmount
  const amount = Number(value)
  return value !== null && value !== undefined && value !== '' && Number.isFinite(amount) && amount > 0
    ? formatMoney(amount)
    : '—'
})

function todoPayload(todo = {}) {
  return todo?.payload && typeof todo.payload === 'object' ? todo.payload : {}
}

function invitationIdOf(todo = {}) {
  const payload = todoPayload(todo)
  return payload.invitationId || payload.invitation_id || todo.invitationId || todo.invitation_id || ''
}

function inquiryIdOf(todo = {}) {
  const payload = todoPayload(todo)
  return payload.inquiryId || payload.inquiry_id || (todo.refType === 'invitation' || todo.ref_type === 'invitation' ? todo.refId || todo.ref_id : '')
}

function findInvitation(rows, todo) {
  const invitationId = invitationIdOf(todo)
  if (invitationId) {
    const invitation = rows.find((item) => String(item.invitation_id) === String(invitationId))
    if (invitation) return invitation
  }
  const inquiryId = inquiryIdOf(todo)
  if (inquiryId) {
    return rows.find((item) => String(item.inquiry_id || item.inquiryId || '') === String(inquiryId))
  }
  return null
}

function parseDraftMeta(draftList) {
  return (Array.isArray(draftList) ? draftList : []).find((line) => line.part_no === QUOTE_META_PART_NO) || null
}

function dateValue(value) {
  return trimText(value).slice(0, 10)
}

function buildQuoteLines(item) {
  const drafts = (Array.isArray(item.draft_quote_json) ? item.draft_quote_json : [])
    .filter((line) => line.part_no !== QUOTE_META_PART_NO)
  return (Array.isArray(item.scope_json) ? item.scope_json : []).map((part) => {
    const partNo = part.part_no || part.part_code
    const draft = drafts.find((line) => line.part_no === partNo) || {}
    return {
      ...part,
      part_no: partNo,
      qty: part.qty || 1,
      unitPriceText: draft.unit_price ? String(draft.unit_price) : '',
    }
  })
}

function applyInvitation(item) {
  currentItem.value = item
  const meta = parseDraftMeta(item.draft_quote_json)
  quoteMode.value = Array.isArray(item.scope_json) && item.scope_json.length > 1 && meta?.quote_mode === 'lump'
    ? 'lump'
    : 'item'
  quoteForm.totalText = meta?.quote_mode === 'lump' && meta.lump_sum ? String(meta.lump_sum) : ''
  quoteForm.deliveryDate = dateValue(meta?.delivery_date || item.delivery_date)
  quoteForm.note = ''
  quoteForm.taxIncluded = meta?.tax_included !== false && meta?.tax_included !== 'false'
  quoteLines.value = buildQuoteLines(item)
}

async function loadInvitation(todo, sequence) {
  loading.value = true
  loadError.value = ''
  try {
    const invitationId = invitationIdOf(todo)
    const response = invitationId
      ? await processorApi.getInvitation(invitationId)
      : await processorApi.listInvitations()
    if (sequence !== loadSequence) return
    if (response.code !== API_CODE_SUCCESS) {
      loadError.value = response.message || '加载询价失败'
      return
    }
    const item = invitationId
      ? (response.data && typeof response.data === 'object' && !Array.isArray(response.data) ? response.data : null)
      : findInvitation(Array.isArray(response.data) ? response.data : [], todo)
    if (!item) {
      loadError.value = '未找到这条询价，请刷新待办后重试'
      return
    }
    if (invitationId && String(item.invitation_id || item.invitationId || '') !== String(invitationId)) {
      loadError.value = '询价数据与当前待办不一致，请刷新待办后重试'
      return
    }
    if (!['sent', 'draft_quoted'].includes(item.invitation_status)) {
      loadError.value = item.invitation_status === 'quoted' ? '该询价已经报价' : '该询价当前不可报价'
      return
    }
    applyInvitation(item)
  } catch (error) {
    if (sequence === loadSequence) loadError.value = error?.message || '加载询价失败'
  } finally {
    if (sequence === loadSequence) loading.value = false
  }
}

async function open(todo = {}) {
  currentTodo.value = todo
  currentItem.value = {}
  quoteLines.value = []
  loadError.value = ''
  const sequence = ++loadSequence
  await nextTick()
  popup.value?.open()
  await loadInvitation(todo, sequence)
}

watch(
  () => props.openRequest,
  (request) => {
    if (request > 0) open(props.todo)
  }
)

function reload() {
  const sequence = ++loadSequence
  loadInvitation(currentTodo.value, sequence)
}

function close() {
  loadSequence += 1
  popup.value?.close()
}

function handlePopupChange(event) {
  if (!event?.show) emit('closed')
}

function lineKey(line, index) {
  return `${line.part_no || line.part_code || 'line'}-${index}`
}

function lineProcessesText(line = {}) {
  const source = line.processes ?? line.processes_json ?? line.processesJson ??
    line.process_list ?? line.processList ?? line.required_processes ?? line.requiredProcesses ?? line.process
  if (!Array.isArray(source)) return displayText(source)
  const names = source
    .map((process) => {
      if (typeof process === 'string' || typeof process === 'number') return trimText(process)
      if (!process || typeof process !== 'object') return ''
      return trimText(
        process.processName || process.process_name || process.name || process.label ||
        process.processCode || process.process_code || process.code
      )
    })
    .filter(Boolean)
  return names.length ? [...new Set(names)].join('、') : '-'
}

function lineDimensionsText(line = {}) {
  const length = line.length_val ?? line.lengthVal ?? line.length
  const width = line.width_val ?? line.widthVal ?? line.width
  const height = line.thickness_val ?? line.thicknessVal ?? line.thickness ?? line.height
  const dimensions = [length, width, height]
    .map((value) => trimText(value))
    .filter(Boolean)
  return dimensions.length >= 2 ? dimensions.join(' × ') : displayText(line.spec)
}

function onDeliveryDateChange(event) {
  quoteForm.deliveryDate = event?.detail?.value || ''
}

function setQuoteMode(mode) {
  const itemTotal = quoteLines.value.reduce((sum, line) => sum + lineTotal(line), 0)
  quoteMode.value = mode
  if (mode === 'lump' && !quoteForm.totalText && itemTotal > 0) quoteForm.totalText = String(itemTotal)
}

function lineTotal(line) {
  const unit = parseNumberInput(line.unitPriceText) || 0
  const qty = Number(line.qty || 1)
  return Number((unit * qty).toFixed(2))
}

function lineTotalText(line) {
  return formatMoney(lineTotal(line))
}

function quoteTotal() {
  if (quoteMode.value === 'lump') return parseNumberInput(quoteForm.totalText) || 0
  return quoteLines.value.reduce((sum, line) => sum + lineTotal(line), 0)
}

function buildDraftJson() {
  const lines = quoteLines.value.map((line) => ({
    part_no: line.part_no,
    part_name: line.part_name || '',
    qty: line.qty || 1,
    unit_price: quoteMode.value === 'item' ? (parseNumberInput(line.unitPriceText) || 0) : 0,
    total_price: quoteMode.value === 'item' ? lineTotal(line) : 0,
  }))
  const meta = {
    part_no: QUOTE_META_PART_NO,
    delivery_date: quoteForm.deliveryDate || null,
    tax_included: quoteForm.taxIncluded,
  }
  if (quoteMode.value === 'lump') return [{ ...meta, quote_mode: 'lump', lump_sum: quoteTotal() }, ...lines]
  return [meta, ...lines]
}

function buildSubmitLines() {
  return quoteLines.value.map((line) => ({
    part_no: line.part_no,
    part_name: line.part_name || '',
    qty: line.qty || 1,
    unit_price: quoteMode.value === 'item' ? (parseNumberInput(line.unitPriceText) || 0) : 0,
    total_price: quoteMode.value === 'item' ? lineTotal(line) : 0,
    quote_mode: quoteMode.value,
  }))
}

function validateQuote() {
  if (quoteTotal() <= 0) {
    toast.showToast('请填写报价')
    return false
  }
  return true
}

function confirmDeliveryDateIfNeeded(requiredDate, promisedDate) {
  const required = dateValue(requiredDate)
  const promised = dateValue(promisedDate)
  if (!required || !promised || promised <= required) return Promise.resolve(true)
  return new Promise((resolve) => {
    uni.showModal({
      title: '确认承诺交期',
      content: `承诺交付日 ${promised} 晚于询价要求 ${required}，提交后将通知委外相关人员审批，是否继续？`,
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false),
    })
  })
}

async function submitQuote() {
  if (!validateQuote()) return
  if (!quoteForm.deliveryDate) {
    toast.showToast('请选择承诺交付日期')
    return
  }
  if (!(await confirmDeliveryDateIfNeeded(currentItem.value.delivery_date, quoteForm.deliveryDate))) return
  submitting.value = true
  try {
    const draftResponse = await processorApi.saveDraftQuote(currentItem.value.invitation_id, {
      draft_quote_json: buildDraftJson(),
    })
    if (draftResponse.code !== API_CODE_SUCCESS) {
      if (handleInvalidSubmittedQuote(draftResponse)) return
      toast.showErrorToast(draftResponse.message || '保存报价失败')
      return
    }
    const response = await processorApi.submitQuote(currentItem.value.invitation_id, {
      unit_price: quoteTotal(),
      delivery_date: quoteForm.deliveryDate,
      quote_mode: quoteMode.value,
      tax_included: quoteForm.taxIncluded,
      lines: buildSubmitLines(),
      note: `${quoteMode.value === 'lump' ? '【整单总价】' : ''}${trimText(quoteForm.note)}`,
    })
    if (response.code !== API_CODE_SUCCESS) {
      if (handleInvalidSubmittedQuote(response)) return
      toast.showErrorToast(response.message || '发送失败')
      return
    }
    toast.showSuccessToast('报价已发送')
    emit('submitted', { invitationId: currentItem.value.invitation_id, todoId: currentTodo.value.id })
    close()
  } finally {
    submitting.value = false
  }
}

</script>

<style scoped>
.quote-sheet { height:88vh; padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.sheet-head, .quote-mode, .line-head, .line-input-row, .quote-summary, .sheet-actions { display:flex; align-items:center; }
.sheet-head { flex-shrink:0; }
.sheet-head, .quote-summary { justify-content:space-between; gap:16rpx; }
.sheet-main, .line-main { flex:1; min-width:0; }
.sheet-title, .line-title { display:block; font-size:28rpx; line-height:1.35; font-weight:800; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sheet-subtitle, .line-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.sheet-close { width:60rpx; height:60rpx; min-height:0; padding:0; margin:0; border:none; background:#f8fafc; border-radius:999rpx; display:flex; align-items:center; justify-content:center; }
.sheet-state { min-height:360rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:20rpx; color:#64748b; font-size:25rpx; }
.sheet-state.error { color:#dc2626; }
.retry-btn { height:64rpx; min-height:0; margin:0; padding:0 24rpx; border:none; border-radius:12rpx; background:#2f7df6; color:#fff; font-size:24rpx; }
.quote-form-scroll { flex:1; width:100%; height:0; min-height:0; overflow:hidden; }
.quote-context { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12rpx; margin-top:22rpx; }
.context-item { min-width:0; padding:14rpx; border-radius:12rpx; background:#f8fafc; }
.context-label { display:block; font-size:21rpx; color:#94a3b8; }
.context-value { display:block; margin-top:6rpx; font-size:23rpx; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.buyer-target-card { display:flex; align-items:baseline; gap:10rpx; margin:16rpx 0 12rpx; padding:16rpx 18rpx; border:2rpx solid #a7d9cf; border-radius:12rpx; background:#eef9f6; }
.buyer-target-card text:first-child { flex-shrink:0; color:#64748b; font-size:22rpx; }
.buyer-target-card text:nth-child(2) { flex-shrink:0; color:#047857; font-size:30rpx; font-weight:800; }
.buyer-target-card text:last-child { min-width:0; color:#94a3b8; font-size:20rpx; }
.tax-option { display:flex; align-items:center; gap:10rpx; margin-bottom:16rpx; padding:14rpx 16rpx; border:2rpx solid #e2e8f0; border-radius:12rpx; color:#475569; font-size:22rpx; }
.tax-option checkbox { flex-shrink:0; transform:scale(.8); }
.quote-mode { gap:12rpx; padding:8rpx; border-radius:14rpx; background:#f8fafc; }
.mode-btn { flex:1; height:62rpx; min-height:0; margin:0; border:none; border-radius:12rpx; background:transparent; color:#64748b; font-size:24rpx; }
.mode-btn.active { background:#2f7df6; color:#fff; font-weight:700; }
.field-block { margin-top:20rpx; }
.field-label { display:block; margin-bottom:10rpx; font-size:24rpx; color:#334155; font-weight:700; }
.required::before { content:'* '; color:#dc2626; }
.input, .line-input { width:100%; box-sizing:border-box; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#162033; font-size:26rpx; }
.input { height:76rpx; padding:0 18rpx; }
.date-picker { display:flex; align-items:center; height:76rpx; padding:0 18rpx; box-sizing:border-box; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#162033; font-size:26rpx; }
.date-hint { display:block; margin-top:8rpx; color:#94a3b8; font-size:22rpx; }
.placeholder { color:#94a3b8; }
.quote-lines { margin-top:18rpx; }
.line-card { padding:18rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.line-card + .line-card { margin-top:14rpx; }
.qty-text { flex-shrink:0; font-size:24rpx; color:#2f7df6; font-weight:700; }
.line-details { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx 18rpx; margin-top:14rpx; }
.line-details view { min-width:0; }
.line-details .wide { grid-column:1 / -1; }
.line-details view > text:first-child { display:block; color:#94a3b8; font-size:20rpx; }
.line-details view > text:last-child { display:block; margin-top:3rpx; color:#475569; font-size:22rpx; line-height:1.4; overflow-wrap:anywhere; }
.line-input-row { gap:12rpx; margin-top:16rpx; }
.line-input-row .field-label { margin:0; flex-shrink:0; }
.line-input { flex:1; height:66rpx; padding:0 16rpx; }
.line-total { flex-shrink:0; min-width:130rpx; text-align:right; font-size:24rpx; color:#dc2626; font-weight:800; }
.quote-summary { margin-top:18rpx; padding:18rpx; border-radius:14rpx; background:#fff7ed; color:#9a3412; font-size:26rpx; font-weight:800; }
.quote-total { color:#dc2626; }
.note-field { padding-bottom:18rpx; }
.sheet-actions { flex-shrink:0; gap:12rpx; padding-top:18rpx; border-top:2rpx solid #eef2f7; background:#fff; }
.primary-btn, .ghost-btn { height:66rpx; min-height:0; margin:0; border-radius:12rpx; font-size:24rpx; font-weight:700; display:flex; align-items:center; justify-content:center; }
.primary-btn { border:none; background:#2f7df6; color:#fff; }
.ghost-btn { background:#fff; color:#334155; border:2rpx solid #dbe3ee; }
.action-btn { flex:1; min-width:0; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.sheet-head, .quote-mode, .line-input-row, .sheet-actions { gap:0; }
.sheet-head > * + *, .quote-mode > * + *, .line-input-row > * + *, .sheet-actions > * + * { margin-left:12rpx; }
/* #endif */
</style>
