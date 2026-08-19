<template>
  <view class="final-sheet">
    <view class="sheet-head"><view><text>填写最终成交价</text><text>{{ viewData.projectNo || `询价单 #${inquiryId}` }}</text></view><button :disabled="submitting" @click="$emit('close')"><uni-icons type="closeempty" size="22" color="#64748b" /></button></view>
    <scroll-view scroll-y class="sheet-scroll">
      <view v-if="loading" class="state-card">正在加载超区间报价...</view>
      <view v-else-if="error" class="state-card error"><text>{{ error }}</text><button @click="load">重新加载</button></view>
      <template v-else>
        <view class="summary-grid">
          <view><text>核算价</text><text>{{ money(viewData.referenceTotalAmount) }}</text></view>
          <view><text>我方报价</text><text>{{ money(viewData.ourQuoteAmount) }}</text></view>
          <view class="wide"><text>直接接单区间</text><text>{{ money(viewData.autoAcceptMinAmount) }} ~ {{ money(viewData.autoAcceptMaxAmount) }}</text></view>
        </view>
        <view class="section-head"><text>选择超区间报价</text><text>{{ overQuotes.length }} 份</text></view>
        <view v-if="!overQuotes.length" class="state-card error">当前没有可提交的超区间报价。</view>
        <button v-for="quote in overQuotes" :key="quote.quotationId" :class="['quote-card', { active: Number(form.quotationId) === quote.quotationId }]" @click="selectQuote(quote)">
          <view><text>{{ quote.supplierName || `加工商#${quote.supplierId}` }}</text><text>报价 {{ money(quote.quoteTotalAmount) }} · {{ rangeLabel(quote.rangeResult) }}</text></view>
          <uni-icons :type="Number(form.quotationId) === quote.quotationId ? 'checkbox-filled' : 'circle'" size="21" :color="Number(form.quotationId) === quote.quotationId ? '#dc2626' : '#94a3b8'" />
        </button>
        <view class="form-card"><text>最终成交价</text><input v-model="form.finalDealAmount" type="digit" placeholder="请输入与加工商谈定的成交价" /><text>提交后进入下单审批，审批通过后加工商仍需确认接单。</text></view>
        <view class="section-head"><text>零件核算明细</text><text>{{ viewData.parts.length }} 项</text></view>
        <view v-for="part in viewData.parts" :key="part.partNo" class="part-card"><view><text>{{ part.partName || part.partNo }}</text><text>{{ part.partNo }} · 模具 {{ part.moldCode || '—' }}</text></view><text>{{ money(part.referenceTotalAmount) }}</text></view>
      </template>
    </scroll-view>
    <view class="actions"><button class="secondary" :disabled="submitting" @click="$emit('close')">取消</button><button class="primary" :disabled="submitting || !overQuotes.length" @click="submit">{{ submitting ? '提交中...' : '按成交价提交审批' }}</button></view>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { API_CODE_SUCCESS } from '@/constants/app'
import { entrustInquiryApi } from '@/api/entrust/inquiry'
import { buyerQuoteRangeLabel, entrustNumber, normalizeBuyerQuoteView } from '@/utils/entrustBuyerQuote'

const props = defineProps({ inquiryId: { type: [Number, String], required: true } })
const emit = defineEmits(['close', 'completed'])
const loading = ref(false)
const submitting = ref(false)
const error = ref('')
const viewData = ref({ inquiryId: null, quotes: [], parts: [] })
const form = reactive({ quotationId: '', finalDealAmount: '' })
const overQuotes = computed(() => viewData.value.quotes.filter((quote) => quote.rangeResult === 'over_range' && quote.quotationId != null))
function money(value) { if (value === null || value === undefined || value === '') return '—'; const number = Number(value); return Number.isFinite(number) ? `¥${number.toFixed(2)}` : '—' }
function rangeLabel(value) { return buyerQuoteRangeLabel(value) }
function toast(message) { uni.showToast({ title: message, icon: 'none', duration: 2500 }) }
function selectQuote(quote) { form.quotationId = String(quote.quotationId); form.finalDealAmount = quote.quoteTotalAmount ?? viewData.value.finalDealAmount ?? '' }
async function load() {
  loading.value = true
  error.value = ''
  try {
    const response = await entrustInquiryApi.buyerQuote(props.inquiryId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '加载失败')
    const normalized = normalizeBuyerQuoteView(response)
    if (!normalized) throw new Error('未找到该询价单价格信息')
    viewData.value = normalized
    if (overQuotes.value.length) selectQuote(overQuotes.value[0])
  } catch (loadError) { error.value = loadError?.message || '加载失败' }
  finally { loading.value = false }
}
async function submit() {
  const quotationId = entrustNumber(form.quotationId)
  const finalDealAmount = entrustNumber(form.finalDealAmount)
  const selected = overQuotes.value.find((quote) => quote.quotationId === quotationId)
  if (!selected) { toast('请选择超区间报价'); return }
  if (finalDealAmount == null || finalDealAmount <= 0) { toast('成交价必须大于 0'); return }
  submitting.value = true
  try {
    const response = await entrustInquiryApi.submitFinalDealPrice(viewData.value.inquiryId, {
      quotationId,
      finalDealAmount: Number(finalDealAmount.toFixed(2)),
      approverOverrides: [],
      selectedPartNos: [],
    })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '提交失败')
    toast('已按成交价提交下单审批')
    emit('completed', { inquiryId: viewData.value.inquiryId })
  } catch (submitError) { toast(submitError?.message || '提交失败') }
  finally { submitting.value = false }
}
watch(() => props.inquiryId, load, { immediate: true })
</script>

<style scoped>
.final-sheet{height:88vh;background:#f5f7fb;border-radius:24rpx 24rpx 0 0;display:flex;flex-direction:column;overflow:hidden}.sheet-head{padding:22rpx;background:#fff;border-bottom:1rpx solid #e2e8f0;display:flex;align-items:center;justify-content:space-between}.sheet-head>view{display:grid;gap:5rpx}.sheet-head>view text:first-child{font-size:30rpx;font-weight:900}.sheet-head>view text:last-child{font-size:21rpx;color:#64748b}.sheet-head button{width:54rpx;height:54rpx;margin:0;padding:0;border:0;border-radius:50%;background:#eef2f7}.sheet-scroll{flex:1;min-height:0;height:0}.state-card{margin:20rpx;padding:22rpx;border:1rpx dashed #cbd5e1;border-radius:14rpx;background:#fff;color:#475569;display:grid;gap:12rpx}.state-card.error{color:#b91c1c;background:#fff1f2}.state-card button{width:auto;height:58rpx;margin:0;background:#fff;border:1rpx solid #cbd5e1}.summary-grid{margin:20rpx;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx}.summary-grid>view{padding:16rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:grid;gap:5rpx}.summary-grid .wide{grid-column:1/-1}.summary-grid text:first-child{font-size:20rpx;color:#64748b}.summary-grid text:last-child{font-size:25rpx;font-weight:900}.section-head{padding:6rpx 22rpx 12rpx;display:flex;justify-content:space-between}.section-head text:first-child{font-size:27rpx;font-weight:900}.section-head text:last-child{font-size:20rpx;color:#64748b}.quote-card,.part-card,.form-card{width:calc(100% - 40rpx);margin:0 20rpx 14rpx;padding:18rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff;box-sizing:border-box}.quote-card,.part-card{display:flex;align-items:center;justify-content:space-between;text-align:left}.quote-card.active{border-color:#dc2626;background:#fff1f2}.quote-card>view,.part-card>view{min-width:0;display:grid;gap:5rpx}.quote-card>view text:first-child,.part-card>view text:first-child{font-size:24rpx;font-weight:900}.quote-card>view text:last-child,.part-card>view text:last-child{font-size:20rpx;color:#64748b}.part-card>text{color:#dc2626;font-size:24rpx;font-weight:900}.form-card{display:grid;gap:10rpx}.form-card>text:first-child{font-size:23rpx;font-weight:900}.form-card>text:last-child{font-size:20rpx;color:#64748b}.form-card input{height:74rpx;padding:0 16rpx;border:1rpx solid #cbd5e1;border-radius:10rpx;font-size:25rpx;box-sizing:border-box}.actions{padding:16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom));background:#fff;border-top:1rpx solid #e2e8f0;display:grid;grid-template-columns:.7fr 1.3fr;gap:14rpx}.actions button{height:76rpx;margin:0;border-radius:12rpx;font-size:24rpx;font-weight:900}.secondary{background:#fff;border:1rpx solid #cbd5e1;color:#334155}.primary{background:#dc2626;border:1rpx solid #dc2626;color:#fff}.actions button[disabled]{opacity:.5}
</style>
