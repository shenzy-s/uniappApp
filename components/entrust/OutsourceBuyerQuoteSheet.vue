<template>
  <view class="buyer-sheet">
    <view class="sheet-head">
      <view>
        <text class="sheet-title">{{ step === 'send' ? '选择加工商发询价' : '填写我方报价与上限' }}</text>
        <text class="sheet-subtitle">{{ viewData.projectNo || `询价单 #${inquiryId}` }} · {{ viewData.projectName || '委外项目' }}</text>
      </view>
      <button class="close-btn" :disabled="submitting" @click="$emit('close')"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
    </view>

    <scroll-view scroll-y class="sheet-scroll">
      <view v-if="loading" class="state-card">正在加载采购价格信息...</view>
      <view v-else-if="error" class="state-card error">
        <text>{{ error }}</text>
        <button @click="load">重新加载</button>
      </view>
      <template v-else-if="viewData.inquiryId">
        <view class="price-summary">
          <view><text>排产核算价合计</text><text>{{ money(viewData.referenceTotalAmount) }}</text></view>
          <view><text>我方报价</text><text>{{ money(viewData.ourQuoteAmount) }}</text></view>
          <view class="wide"><text>直接接单上限</text><text>{{ money(viewData.autoAcceptMaxAmount) }}</text></view>
        </view>

        <view class="section-head"><text>零件核算明细</text><text>{{ viewData.parts.length }} 项</text></view>
        <view v-if="!viewData.parts.length" class="state-card">暂无零件核算明细</view>
        <view v-for="part in viewData.parts" :key="part.partNo" class="part-card">
          <view class="part-top"><view><text>{{ part.partName || part.partNo }}</text><text>{{ part.partNo }} · 模具 {{ part.moldCode || '—' }}</text></view><text>{{ money(part.referenceTotalAmount) }}</text></view>
          <view class="part-meta"><text>数量 {{ part.quantity }}</text><text>{{ part.material || '—' }}</text><text>{{ part.spec || dimensionText(part) }}</text></view>
          <text class="part-process">{{ part.processes.length ? part.processes.join('、') : '未设置工艺' }}</text>
        </view>

        <template v-if="step === 'quote'">
          <view class="section-head"><text>采购定价</text><text>金额单位：元</text></view>
          <view class="form-card">
            <label><text>我方报价（加工商可见）</text><input :value="form.ourQuoteAmount" type="digit" maxlength="14" placeholder="请输入我方报价" @input="handlePriceInput('ourQuoteAmount', $event)" @blur="normalizePriceField('ourQuoteAmount')" /></label>
            <label><text>直接接单区间上限（仅我方）</text><input :value="form.autoAcceptMaxAmount" type="digit" maxlength="14" placeholder="请输入区间上限" @input="handlePriceInput('autoAcceptMaxAmount', $event)" @blur="normalizePriceField('autoAcceptMaxAmount')" /></label>
          </view>
          <view class="notice">加工商只能看到我方报价。加工商报价合计不超过上限时由系统直接下单，超过上限时回到采购填写成交价。</view>
        </template>

        <template v-else>
          <view class="section-head"><text>候选加工商</text><text>已选 {{ selectedSupplierIds.length }} 家</text></view>
          <view v-if="candidateLoading" class="state-card">正在加载候选加工商...</view>
          <view v-else-if="candidateError" class="state-card error"><text>{{ candidateError }}</text><button @click="loadCandidates">重新加载</button></view>
          <view v-else-if="!candidates.length" class="state-card">暂无匹配到的候选加工商，请到委外项目确认匹配结果。</view>
          <button v-for="candidate in candidates" :key="candidate.supplierId" :class="['candidate-card', { active: selectedSupplierIds.includes(candidate.supplierId) }]" @click="toggleCandidate(candidate)">
            <view><text>{{ candidate.supplierName }}</text><text>{{ candidateMeta(candidate) }}</text></view>
            <uni-icons :type="selectedSupplierIds.includes(candidate.supplierId) ? 'checkbox-filled' : 'circle'" size="21" :color="selectedSupplierIds.includes(candidate.supplierId) ? '#2563eb' : '#94a3b8'" />
          </button>
        </template>
      </template>
    </scroll-view>

    <view class="sheet-actions">
      <button class="secondary" :disabled="submitting" @click="$emit('close')">取消</button>
      <button v-if="step === 'quote'" class="primary" :disabled="submitting || !viewData.quoteEditable" @click="saveQuote">{{ submitting ? '保存中...' : '保存并选择加工商' }}</button>
      <button v-else class="primary" :disabled="submitting || candidateLoading || !selectedSupplierIds.length" @click="sendInquiry">{{ submitting ? '发送中...' : `发送询价（${selectedSupplierIds.length}）` }}</button>
    </view>
  </view>
</template>

<script setup>
import { reactive, ref, watch } from 'vue'
import { API_CODE_SUCCESS } from '@/constants/app'
import { entrustInquiryApi } from '@/api/entrust/inquiry'
import { entrustProjectApi } from '@/api/entrust/project'
import {
  buyerQuoteAmountInputText,
  buyerQuoteDecimalInputText,
  normalizeBuyerQuoteParts,
  normalizeBuyerQuoteView,
  normalizeInquiryCandidates,
  validateBuyerQuoteValues,
} from '@/utils/entrustBuyerQuote'

const props = defineProps({
  inquiryId: { type: [Number, String], required: true },
  projectId: { type: [Number, String], default: '' },
  referenceTotalAmount: { type: [Number, String], default: null },
  initialMode: { type: String, default: 'buyer_quote' },
})
const emit = defineEmits(['close', 'completed'])

const loading = ref(false)
const submitting = ref(false)
const error = ref('')
const viewData = ref({ inquiryId: null, parts: [], quotes: [], quoteEditable: false })
const step = ref('quote')
const candidates = ref([])
const candidateLoading = ref(false)
const candidateError = ref('')
const selectedSupplierIds = ref([])
const form = reactive({ ourQuoteAmount: '0', autoAcceptMaxAmount: '0' })

function toast(message) { uni.showToast({ title: message, icon: 'none', duration: 2500 }) }
function money(value) { if (value === null || value === undefined || value === '') return '—'; const number = Number(value); return Number.isFinite(number) ? `¥${number.toFixed(2)}` : '—' }
function dimensionText(part) { return [part.lengthVal, part.widthVal, part.thicknessVal].map((item) => item ?? '—').join(' × ') }
function candidateMeta(candidate) {
  const coverage = candidate.coverageRatio == null ? '' : `覆盖 ${Math.round(candidate.coverageRatio * 100)}%`
  const status = { sent: '已发询价待报价', draft_quoted: '报价未提交', quoted: '已报价', declined: '已拒绝' }[candidate.inquiryStatus] || ''
  return [candidate.groupKey ? `${candidate.groupKey}组` : '', candidate.region, coverage, status].filter(Boolean).join(' · ') || '候选加工商'
}
function fillForm() {
  form.ourQuoteAmount = buyerQuoteAmountInputText(viewData.value.ourQuoteAmount)
  form.autoAcceptMaxAmount = buyerQuoteAmountInputText(viewData.value.autoAcceptMaxAmount)
}
function normalizePriceField(field) {
  form[field] = buyerQuoteAmountInputText(form[field])
}
function handlePriceInput(field, event) {
  const value = buyerQuoteDecimalInputText(event?.detail?.value)
  form[field] = value
  return value
}
function numericAmount(value) {
  if (value === null || value === undefined || value === '') return null
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}
function partsReferenceTotal(parts = []) {
  const amounts = parts
    .map((part) => numericAmount(part.referenceTotalAmount))
    .filter((amount) => amount !== null)
  return amounts.length ? amounts.reduce((total, amount) => total + amount, 0) : null
}
async function load() {
  loading.value = true
  error.value = ''
  try {
    const response = await entrustInquiryApi.buyerQuote(props.inquiryId)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '加载采购价格失败')
    const normalized = normalizeBuyerQuoteView(response)
    if (!normalized) throw new Error('未找到该询价单的采购价格信息')
    if (normalized.outsourceType === 'operation') throw new Error('单工序委外不进入询价报价流程')
    let parts = normalized.parts
    if (!parts.length && normalized.projectId) {
      try {
        const projectPartsResponse = await entrustProjectApi.listParts(normalized.projectId)
        parts = normalizeBuyerQuoteParts(projectPartsResponse)
      } catch (_) {
        // The inquiry total remains available even when the project parts endpoint is unavailable.
      }
    }
    viewData.value = {
      ...normalized,
      parts,
      referenceTotalAmount:
        normalized.referenceTotalAmount
        ?? numericAmount(props.referenceTotalAmount)
        ?? partsReferenceTotal(parts),
    }
    fillForm()
    step.value = props.initialMode === 'inquiry_send' ? 'send' : 'quote'
    if (step.value === 'send') await loadCandidates()
  } catch (loadError) {
    error.value = loadError?.message || '加载采购价格失败'
  } finally {
    loading.value = false
  }
}
async function loadCandidates() {
  const projectId = viewData.value.projectId || Number(props.projectId)
  if (!projectId) { candidateError.value = '缺少项目ID，无法加载候选加工商'; return }
  candidateLoading.value = true
  candidateError.value = ''
  try {
    const response = await entrustProjectApi.matchResult(projectId)
    candidates.value = normalizeInquiryCandidates(response)
  } catch (loadError) {
    candidateError.value = loadError?.message || '加载候选加工商失败'
  } finally {
    candidateLoading.value = false
  }
}
function toggleCandidate(candidate) {
  selectedSupplierIds.value = selectedSupplierIds.value.includes(candidate.supplierId)
    ? selectedSupplierIds.value.filter((id) => id !== candidate.supplierId)
    : selectedSupplierIds.value.concat(candidate.supplierId)
}
async function saveQuote() {
  const validated = validateBuyerQuoteValues(form)
  if (!validated.valid) { toast(validated.message); return }
  if (!viewData.value.quoteEditable) { toast('询价单已发出，不能修改采购报价与上限'); return }
  submitting.value = true
  try {
    const response = await entrustInquiryApi.saveBuyerQuote(viewData.value.inquiryId, validated.values)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '保存失败')
    const refresh = await entrustInquiryApi.buyerQuote(viewData.value.inquiryId)
    if (refresh.code !== API_CODE_SUCCESS) throw new Error('报价已保存，但重新加载失败，请关闭后重试')
    const refreshed = normalizeBuyerQuoteView(refresh)
    if (refreshed) {
      viewData.value = {
        ...viewData.value,
        ...refreshed,
        parts: refreshed.parts.length ? refreshed.parts : viewData.value.parts,
        referenceTotalAmount: refreshed.referenceTotalAmount ?? viewData.value.referenceTotalAmount,
      }
    }
    fillForm()
    step.value = 'send'
    await loadCandidates()
    toast('报价与上限已保存，请选择加工商')
    emit('completed', { action: 'quote_saved', inquiryId: viewData.value.inquiryId })
  } catch (submitError) {
    toast(submitError?.message || '保存失败')
  } finally {
    submitting.value = false
  }
}
async function sendInquiry() {
  if (!selectedSupplierIds.value.length) { toast('请至少选择一个加工商'); return }
  submitting.value = true
  try {
    const response = await entrustInquiryApi.sendInquiry(viewData.value.inquiryId, [...new Set(selectedSupplierIds.value)])
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '发送询价失败')
    toast(`已向 ${selectedSupplierIds.value.length} 个加工商发出询价`)
    emit('completed', { action: 'inquiry_sent', inquiryId: viewData.value.inquiryId })
  } catch (submitError) {
    toast(submitError?.message || '发送询价失败')
  } finally {
    submitting.value = false
  }
}

watch(() => [props.inquiryId, props.initialMode], load, { immediate: true })
</script>

<style scoped>
.buyer-sheet{height:88vh;background:#f5f7fb;border-radius:24rpx 24rpx 0 0;display:flex;flex-direction:column;overflow:hidden}.sheet-head{padding:22rpx;background:#fff;border-bottom:1rpx solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:16rpx}.sheet-head>view{display:grid;gap:6rpx;min-width:0}.sheet-title{font-size:30rpx;font-weight:900;color:#0f172a}.sheet-subtitle{font-size:21rpx;color:#64748b;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.close-btn{width:54rpx;height:54rpx;margin:0;padding:0;border:0;border-radius:50%;background:#eef2f7;display:flex;align-items:center;justify-content:center}.sheet-scroll{flex:1;min-height:0;height:0}.state-card{margin:20rpx;padding:22rpx;border:1rpx dashed #cbd5e1;border-radius:14rpx;background:#fff;color:#475569;display:grid;gap:12rpx}.state-card.error{color:#b91c1c;background:#fff1f2}.state-card button{width:auto;margin:0;padding:0 18rpx;height:58rpx;background:#fff;border:1rpx solid #cbd5e1;color:#334155;font-size:21rpx}.price-summary{margin:20rpx;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx}.price-summary>view{padding:16rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:grid;gap:6rpx}.price-summary .wide{grid-column:1/-1}.price-summary text:first-child{color:#64748b;font-size:20rpx}.price-summary text:last-child{color:#0f172a;font-size:25rpx;font-weight:900}.section-head{padding:8rpx 22rpx 12rpx;display:flex;justify-content:space-between;align-items:center}.section-head text:first-child{font-size:27rpx;font-weight:900;color:#0f172a}.section-head text:last-child{font-size:20rpx;color:#64748b}.part-card,.form-card,.candidate-card{margin:0 20rpx 14rpx;padding:18rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff;box-sizing:border-box}.part-top{display:flex;justify-content:space-between;gap:14rpx}.part-top>view{min-width:0;display:grid;gap:4rpx}.part-top>view text:first-child{font-size:25rpx;font-weight:900}.part-top>view text:last-child{font-size:20rpx;color:#64748b}.part-top>text{color:#dc2626;font-size:25rpx;font-weight:900}.part-meta{margin-top:12rpx;display:flex;gap:14rpx;flex-wrap:wrap;color:#475569;font-size:21rpx}.part-process{display:block;margin-top:10rpx;color:#334155;font-size:21rpx}.form-card{display:grid;gap:18rpx}.form-card label{display:grid;gap:8rpx}.form-card label>text{font-size:22rpx;font-weight:800;color:#334155}.form-card input{height:72rpx;padding:0 16rpx;border:1rpx solid #cbd5e1;border-radius:10rpx;background:#fff;font-size:25rpx;box-sizing:border-box}.notice{margin:0 20rpx 20rpx;padding:16rpx;border-radius:12rpx;background:#eff6ff;color:#1e40af;font-size:21rpx;line-height:1.5}.candidate-card{width:calc(100% - 40rpx);margin-top:0;display:flex;align-items:center;justify-content:space-between;text-align:left}.candidate-card.active{border-color:#2563eb;background:#eff6ff}.candidate-card>view{min-width:0;display:grid;gap:5rpx}.candidate-card>view text:first-child{font-size:24rpx;font-weight:900;color:#0f172a}.candidate-card>view text:last-child{font-size:20rpx;color:#64748b;line-height:1.4}.sheet-actions{padding:16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom));border-top:1rpx solid #e2e8f0;background:#fff;display:grid;grid-template-columns:.7fr 1.3fr;gap:14rpx}.sheet-actions button{height:76rpx;margin:0;border-radius:12rpx;font-size:25rpx;font-weight:900}.secondary{background:#fff;border:1rpx solid #cbd5e1;color:#334155}.primary{background:#2563eb;border:1rpx solid #2563eb;color:#fff}.sheet-actions button[disabled]{opacity:.5}
</style>
