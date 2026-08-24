<template>
  <view class="supplier-exception-workbench">
    <view class="exception-panel-head">
      <view class="exception-panel-icon">
        <uni-icons type="checkbox" size="17" color="#64748b" />
      </view>
      <view class="exception-panel-copy">
        <text>供应商异常协同</text>
        <text>{{ loading ? '正在读取 ERP' : `进行中 ${activeCards.length} 项 · 已归档 ${archivedCards.length} 项` }}</text>
      </view>
      <button class="exception-small-btn" :disabled="loading" @click="emit('refresh')">
        <uni-icons type="refreshempty" size="14" color="#334155" />
        <text>刷新</text>
      </button>
      <button class="exception-small-btn" @click="togglePanel">
        <text>{{ expanded ? '收起' : '展开' }}</text>
        <uni-icons :type="expanded ? 'top' : 'bottom'" size="13" color="#64748b" />
      </button>
    </view>

    <view v-if="expanded" class="exception-panel-body">
      <view class="exception-filter-tabs">
        <button :class="{ active: filter === 'active' }" @click="filter = 'active'">
          <text>进行中</text><text>{{ activeCards.length }}</text>
        </button>
        <button :class="{ active: filter === 'archived' }" @click="filter = 'archived'">
          <text>已归档</text><text>{{ archivedCards.length }}</text>
        </button>
      </view>

      <view v-if="error" class="exception-state error">{{ error }}</view>
      <view v-else-if="loading && !visibleCards.length" class="exception-state">正在读取供应商异常...</view>
      <view v-else-if="!visibleCards.length" class="exception-state empty">
        {{ filter === 'archived' ? '暂无已归档异常' : '暂无进行中的异常' }}
      </view>
      <view v-else class="exception-list">
        <view v-for="card in visibleCards" :key="card.id" class="exception-card">
          <button class="exception-card-head" @click="toggleCard(card)">
            <view class="exception-card-head-main">
              <uni-icons :type="cardExpanded(card) ? 'top' : 'bottom'" size="14" color="#64748b" />
              <text v-if="card.originLabel" class="exception-origin-badge">{{ card.originLabel }}</text>
              <text class="exception-mode-badge">{{ card.collaborationLabel }}</text>
              <text class="exception-decision-summary">处理方式：{{ card.actionable ? formFor(card).decisionLabel : card.handlingDecisionLabel }}</text>
            </view>
            <view class="exception-card-head-meta">
              <text>{{ card.orderNo }}</text>
              <text>{{ formatDate(card.startedAt) }}</text>
              <text class="exception-status-badge">{{ card.statusLabel }}</text>
            </view>
          </button>

          <view v-if="cardExpanded(card)" class="exception-card-body">
            <view class="exception-facts">
              <view class="wide"><text>异常单号</text><text>{{ card.exceptionNo }}</text></view>
              <view><text>采购单号</text><text>{{ card.orderNo }}</text></view>
              <view><text>影响数量</text><text>{{ quantityText(card.affectedQty, card.unit) }}</text></view>
              <view><text>责任供应商</text><text>{{ card.supplierName }}</text></view>
              <view><text>模具</text><text>{{ card.moldNo }}</text></view>
              <view class="wide"><text>异常问题</text><text>{{ card.reason }}</text></view>
              <view v-if="card.replacementDeliveryNo" class="wide"><text>补发单号</text><text>{{ card.replacementDeliveryNo }}</text></view>
            </view>

            <view v-if="hasSourceEvidence(card)" class="exception-evidence">
              <view class="exception-evidence-heading"><text>尺寸/重量证据</text><text>服务端判定</text></view>
              <view v-for="(evidence, evidenceIndex) in sourceEvidenceRows(card)" :key="`${card.id}:evidence:${evidence.key || evidenceIndex}`" class="exception-evidence-row">
                <text class="exception-evidence-title">{{ evidence.label }}</text>
                <view class="exception-evidence-values">
                  <text v-if="evidence.specification">规格：{{ evidence.specification }}</text>
                  <text v-if="evidence.dimension">尺寸：{{ evidence.dimension }}</text>
                  <text v-if="evidence.expectedWeight !== undefined">理论/原重量：{{ evidenceValue(evidence.expectedWeight, ' KG') }}</text>
                  <text v-if="evidence.actualWeight !== undefined">实收/入库重量：{{ evidenceValue(evidence.actualWeight, ' KG') }}</text>
                  <text v-if="evidence.weightDifference !== undefined">重量差异：{{ evidenceValue(evidence.weightDifference, ' KG', true) }}</text>
                  <text v-if="evidence.tolerance">公差：{{ evidence.tolerance }}</text>
                  <text v-if="evidence.decision">判定：{{ evidence.decision }}</text>
                </view>
              </view>
            </view>

            <template v-if="card.actionable">
              <view class="exception-form-heading">
                <text>处理方案</text>
                <text>{{ card.question }}</text>
              </view>

              <view class="exception-form-grid">
                <view class="exception-field">
                  <text><text class="required">*</text>处理方式</text>
                  <picker :range="decisionOptions(card)" range-key="label" :value="decisionIndex(card)" @change="changeDecision(card, $event)">
                    <view class="exception-picker-value">{{ formFor(card).decisionLabel }}<uni-icons type="bottom" size="13" color="#64748b" /></view>
                  </picker>
                </view>
                <view class="exception-field">
                  <text><text class="required">*</text>预计交期</text>
                  <picker mode="date" :value="formFor(card).deliveryDate" @change="changeFormValue(card, 'deliveryDate', $event.detail.value)">
                    <view :class="['exception-picker-value', { placeholder: !formFor(card).deliveryDate }]">
                      {{ formFor(card).deliveryDate || '请选择日期' }}<uni-icons type="calendar" size="14" color="#64748b" />
                    </view>
                  </picker>
                </view>
              </view>

              <template v-if="settlementMode(card) !== 'none'">
                <view class="exception-lines-heading">
                  <view><text>物料 / 零件明细</text><text>处理数量必须为大于 0 的整数</text></view>
                  <button :disabled="!canAddLine(card)" @click="addLine(card)">
                    <uni-icons type="plusempty" size="14" color="#2563eb" /><text>添加明细</text>
                  </button>
                </view>
                <view class="exception-lines">
                  <view v-for="(line, lineIndex) in formFor(card).lineItems" :key="`${card.id}:${lineIndex}`" class="exception-line">
                    <view class="exception-line-number">{{ lineIndex + 1 }}</view>
                    <view class="exception-line-fields">
                      <picker :range="card.lineOptions" range-key="label" :value="lineOptionIndex(card, line)" @change="changeLineOption(card, lineIndex, $event)">
                        <view class="exception-picker-value line-picker">{{ line.label || '选择物料/零件' }}<uni-icons type="bottom" size="13" color="#64748b" /></view>
                      </picker>
                      <view class="exception-line-meta">
                        <text>订单数量 {{ quantityText(line.orderQuantity || line.requestedQuantity, line.unit) }}</text>
                        <text>{{ line.unit || '单位未标明' }}</text>
                      </view>
                      <view class="exception-line-inputs">
                        <label><text>对应数量</text><input type="number" inputmode="numeric" :value="line.quantity" placeholder="数量" @input="changeLineValue(card, lineIndex, 'quantity', $event.detail.value)" /></label>
                        <label v-if="settlementMode(card) === 'line_amount'"><text>单价</text><input type="digit" inputmode="decimal" :value="line.unitPrice" placeholder="单价" @input="changeLineValue(card, lineIndex, 'unitPrice', $event.detail.value)" /></label>
                      </view>
                    </view>
                    <button class="exception-line-remove" :disabled="formFor(card).lineItems.length <= 1" @click="removeLine(card, lineIndex)">
                      <uni-icons type="trash" size="16" color="#94a3b8" />
                    </button>
                  </view>
                </view>
              </template>

              <view v-if="hasFinancialAdjustment(card)" class="exception-money-card">
                <view class="exception-tax-field">
                  <text><text class="required">*</text>报价口径</text>
                  <view>
                    <button :class="{ active: formFor(card).taxIncluded }" @click="changeFormValue(card, 'taxIncluded', true)">含税</button>
                    <button :class="{ active: !formFor(card).taxIncluded }" @click="changeFormValue(card, 'taxIncluded', false)">未税</button>
                    <text v-if="formFor(card).taxIncluded">税率 13%</text>
                  </view>
                </view>
                <view class="exception-form-grid">
                  <label class="exception-field">
                    <text><text class="required">*</text>币种</text>
                    <input :value="formFor(card).currency" maxlength="12" placeholder="CNY" @input="changeFormValue(card, 'currency', String($event.detail.value || '').toUpperCase())" />
                  </label>
                  <label class="exception-field">
                    <text><text class="required">*</text>{{ settlementMode(card) === 'total_amount' ? '协商总额' : '总计金额' }}</text>
                    <input v-if="settlementMode(card) === 'total_amount'" type="digit" inputmode="decimal" :value="formFor(card).overallAmount" placeholder="请输入金额" @input="changeFormValue(card, 'overallAmount', $event.detail.value)" />
                    <view v-else class="exception-readonly-total">{{ formFor(card).currency || 'CNY' }} {{ calculatedTotal(card) || '0.00' }}</view>
                  </label>
                </view>
              </view>

              <label class="exception-remark-field">
                <text><text class="required">*</text>方案说明</text>
                <textarea :value="formFor(card).remark" maxlength="1000" placeholder="填写可执行的处理方案和补充说明" :show-confirm-bar="false" @input="changeFormValue(card, 'remark', $event.detail.value)" />
              </label>
              <text v-if="formErrors[card.id]" class="exception-form-error">{{ formErrors[card.id] }}</text>
              <view class="exception-actions">
                <button class="secondary" :disabled="isSubmitting(card)" @click="emit('conversation', card)">
                  <uni-icons type="chatboxes" size="15" color="#334155" /><text>需要沟通，发起会话</text>
                </button>
                <button class="primary" :disabled="isSubmitting(card)" @click="submit(card)">
                  {{ isSubmitting(card) ? '提交中...' : '提交处理方案' }}
                </button>
              </view>
            </template>

            <view v-else-if="card.archived" class="exception-result-card">
              <view><text>处理结果</text><text>{{ card.handlingDecisionLabel }}</text></view>
              <view><text>归档时间</text><text>{{ formatDate(card.archivedAt) }}</text></view>
              <view v-if="card.initialLineItems.length" class="exception-result-lines">
                <text>处理明细</text>
                <view v-for="(line, lineIndex) in card.initialLineItems" :key="`${card.id}:result:${lineIndex}`">
                  <text>{{ lineDisplayLabel(line, lineIndex) }}</text>
                  <text>{{ quantityText(line.quantity, line.unit) }}{{ line.unitPrice ? ` · 单价 ${line.unitPrice}` : '' }}</text>
                </view>
              </view>
              <view v-if="card.initialRemark"><text>供应商说明</text><text>{{ card.initialRemark }}</text></view>
              <text>该记录已归档，可作为后续对账依据。</text>
            </view>

            <view v-else class="exception-pending-note">
              {{ pendingNote(card) }}
            </view>
          </view>
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import {
  buildSupplierExceptionReplyPayload,
  createSupplierExceptionReplyForm,
  normalizeSupplierExceptionCards,
  supplierExceptionDecisionLabel,
  supplierExceptionDecisionOptions,
  supplierExceptionEvidenceRows,
  supplierExceptionEvidenceValue,
  supplierExceptionSettlementMode,
  validateSupplierExceptionReply
} from '../../utils/supplierException'

const props = defineProps({
  items: { type: Array, default: () => [] },
  archivedItems: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  submittingKey: { type: String, default: '' }
})

const emit = defineEmits(['refresh', 'submit', 'conversation', 'expanded'])
const filter = ref('active')
const expanded = ref(false)
const expandedCards = reactive({})
const forms = reactive({})
const formErrors = reactive({})

const activeCards = computed(() => normalizeSupplierExceptionCards(props.items, 'active'))
const archivedCards = computed(() => normalizeSupplierExceptionCards(props.archivedItems, 'archived'))
const visibleCards = computed(() => filter.value === 'archived' ? archivedCards.value : activeCards.value)

watch(
  () => [...activeCards.value, ...archivedCards.value],
  (cards) => cards.forEach((card) => ensureForm(card)),
  { immediate: true }
)

function ensureForm(card) {
  if (!forms[card.id]) forms[card.id] = createSupplierExceptionReplyForm(card)
  return forms[card.id]
}

function formFor(card) {
  const form = ensureForm(card)
  return {
    ...form,
    decisionLabel: supplierExceptionDecisionLabel(form.decision)
  }
}

function togglePanel() {
  expanded.value = !expanded.value
  if (expanded.value) emit('expanded')
}

function toggleCard(card) {
  expandedCards[card.id] = !expandedCards[card.id]
}

function cardExpanded(card) {
  return Boolean(expandedCards[card.id])
}

function decisionOptions(card) {
  return supplierExceptionDecisionOptions(card)
}

function decisionIndex(card) {
  const index = decisionOptions(card).findIndex((item) => item.value === ensureForm(card).decision)
  return Math.max(index, 0)
}

function changeDecision(card, event) {
  const option = decisionOptions(card)[Number(event.detail.value)]
  if (option) changeFormValue(card, 'decision', option.value)
}

function changeFormValue(card, key, value) {
  ensureForm(card)[key] = value
  formErrors[card.id] = ''
}

function settlementMode(card) {
  return supplierExceptionSettlementMode(ensureForm(card).decision)
}

function hasFinancialAdjustment(card) {
  return ['line_amount', 'total_amount'].includes(settlementMode(card))
}

function lineOptionIndex(card, line) {
  const index = card.lineOptions.findIndex((option) => option.lineKey === line.lineKey)
  return Math.max(index, 0)
}

function changeLineOption(card, lineIndex, event) {
  const option = card.lineOptions[Number(event.detail.value)]
  if (!option) return
  const current = ensureForm(card).lineItems[lineIndex] || {}
  ensureForm(card).lineItems.splice(lineIndex, 1, {
    ...option,
    quantity: current.quantity || option.quantity || option.orderQuantity || '',
    unitPrice: current.unitPrice || option.unitPrice || ''
  })
  formErrors[card.id] = ''
}

function changeLineValue(card, lineIndex, key, value) {
  const line = ensureForm(card).lineItems[lineIndex]
  if (line) line[key] = value
  formErrors[card.id] = ''
}

function canAddLine(card) {
  return ensureForm(card).lineItems.length < card.lineOptions.length
}

function addLine(card) {
  const form = ensureForm(card)
  const used = new Set(form.lineItems.map((line) => line.lineKey))
  const option = card.lineOptions.find((item) => !used.has(item.lineKey))
  if (!option) return
  form.lineItems.push({
    ...option,
    quantity: option.quantity || option.orderQuantity || '',
    unitPrice: option.unitPrice || ''
  })
  formErrors[card.id] = ''
}

function removeLine(card, lineIndex) {
  const form = ensureForm(card)
  if (form.lineItems.length <= 1) return
  form.lineItems.splice(lineIndex, 1)
  formErrors[card.id] = ''
}

function calculatedTotal(card) {
  const total = ensureForm(card).lineItems.reduce((sum, line) => {
    const quantity = Number(line.quantity || 0)
    const price = Number(line.unitPrice || 0)
    return Number.isFinite(quantity) && Number.isFinite(price) ? sum + quantity * price : sum
  }, 0)
  return total > 0 ? total.toFixed(2) : ''
}

function isSubmitting(card) {
  return props.submittingKey === card.id
}

function submit(card) {
  const form = ensureForm(card)
  const error = validateSupplierExceptionReply(card, form)
  if (error) {
    formErrors[card.id] = error
    return
  }
  formErrors[card.id] = ''
  emit('submit', {
    key: card.id,
    card,
    payload: buildSupplierExceptionReplyPayload(card, form)
  })
}

function pendingNote(card) {
  if (card.status === 'waiting_internal_approval') return '处理方案正在采购方审批，结果会自动同步到此卡片。'
  if (['supplier_replied', 'buyer_reviewing'].includes(card.status)) return '处理方案已提交，等待采购方确认。'
  if (card.statusLabel === '待补货发货') return '采购方已确认补发，请按采购要求完成补货发货。'
  return '当前异常正在流程中处理，处理结果会自动同步到此卡片。'
}

function formatDate(value) {
  const text = String(value || '')
  const date = text.match(/^\d{4}-\d{2}-\d{2}/)?.[0]
  return date ? date.replace(/-/g, '/') : '-'
}

function quantityText(value, unit = '') {
  const text = String(value ?? '').trim()
  if (!text || text === '-') return '-'
  const number = Number(text)
  const result = Number.isFinite(number) && Number.isInteger(number) ? String(number) : text
  return `${result}${unit || ''}`
}

function lineDisplayLabel(line = {}, index = 0) {
  return line.label || [line.materialNo, line.partNo].filter(Boolean).join(' / ') || `明细 ${index + 1}`
}

function sourceEvidenceRows(card = {}) {
  return supplierExceptionEvidenceRows(card)
}

function evidenceValue(value, suffix = '', signed = false) {
  return supplierExceptionEvidenceValue(value, suffix, signed)
}

function hasSourceEvidence(card = {}) {
  return sourceEvidenceRows(card).length > 0
}
</script>

<style scoped>
.supplier-exception-workbench { margin-bottom:18rpx; border:1rpx solid #f2c6c6; border-radius:14rpx; background:#fff; overflow:hidden; }
.exception-panel-head { min-height:88rpx; padding:14rpx 18rpx; display:grid; grid-template-columns:50rpx minmax(0,1fr) auto auto; align-items:center; gap:10rpx; box-sizing:border-box; }
.exception-panel-icon { width:50rpx; height:50rpx; border-radius:10rpx; background:#fff1f2; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.exception-panel-copy { min-width:0; display:grid; gap:2rpx; }
.exception-panel-copy text:first-child { font-size:26rpx; font-weight:900; color:#172033; }
.exception-panel-copy text:last-child { color:#64748b; font-size:20rpx; }
.exception-small-btn { width:auto; min-width:0; height:52rpx; margin:0; padding:0 10rpx; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#334155; font-size:20rpx; white-space:nowrap; display:flex; align-items:center; gap:5rpx; }
.exception-small-btn::after,.exception-card-head::after,.exception-filter-tabs button::after,.exception-lines-heading button::after,.exception-line-remove::after,.exception-tax-field button::after,.exception-actions button::after { border:0; }
.exception-panel-body { padding:0 18rpx 18rpx; border-top:1rpx solid #f8dddd; }
.exception-filter-tabs { display:flex; gap:12rpx; padding:12rpx 0 14rpx; }
.exception-filter-tabs button { width:auto; height:54rpx; margin:0; padding:0 18rpx; border:1rpx solid #e2e8f0; border-radius:9rpx; background:#fff; color:#64748b; font-size:21rpx; display:flex; align-items:center; gap:10rpx; }
.exception-filter-tabs button text:last-child { min-width:30rpx; padding:2rpx 8rpx; border-radius:999rpx; background:#f1f5f9; text-align:center; }
.exception-filter-tabs button.active { border-color:#f1aeb5; color:#b4232f; background:#fff8f8; font-weight:800; }
.exception-filter-tabs button.active text:last-child { background:#fee2e2; }
.exception-state { padding:22rpx; border-radius:10rpx; background:#f8fafc; color:#64748b; font-size:22rpx; text-align:center; }
.exception-state.empty { border:1rpx dashed #dbe4ef; background:#fff; }
.exception-state.error { color:#b91c1c; background:#fff1f2; }
.exception-list { display:grid; gap:14rpx; }
.exception-card { border:2rpx solid #f1b8bd; border-left:6rpx solid #be2638; border-radius:14rpx; overflow:hidden; background:#fff; }
.exception-card-head { width:100%; min-height:82rpx; margin:0; padding:14rpx 16rpx; border:0; border-radius:0; background:#fffafa; text-align:left; line-height:1.35; }
.exception-card-head-main,.exception-card-head-meta { display:flex; align-items:center; gap:8rpx; min-width:0; }
.exception-card-head-main { flex-wrap:wrap; }
.exception-card-head-meta { margin-top:8rpx; padding-left:30rpx; color:#64748b; font-size:19rpx; }
.exception-card-head-meta text:first-child { min-width:0; flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.exception-origin-badge,.exception-mode-badge,.exception-status-badge { padding:3rpx 9rpx; border-radius:999rpx; font-size:18rpx; }
.exception-origin-badge { color:#b4232f; background:#fee2e2; }
.exception-mode-badge { color:#7c2d12; background:#ffedd5; }
.exception-status-badge { color:#166534; background:#dcfce7; flex-shrink:0; }
.exception-decision-summary { color:#172033; font-size:21rpx; font-weight:800; }
.exception-card-body { padding:16rpx; border-top:1rpx solid #f4d4d7; }
.exception-facts { display:grid; grid-template-columns:1fr 1fr; border:1rpx solid #e6dfe0; border-radius:10rpx; overflow:hidden; }
.exception-facts>view { min-width:0; padding:11rpx 12rpx; display:grid; gap:4rpx; border-right:1rpx solid #eee7e8; border-bottom:1rpx solid #eee7e8; }
.exception-facts>view:nth-child(even),.exception-facts>view.wide { border-right:0; }
.exception-facts>view.wide { grid-column:1 / -1; }
.exception-facts>view>text:first-child { color:#7c5559; font-size:19rpx; }
.exception-facts>view>text:last-child { color:#172033; font-size:21rpx; font-weight:700; word-break:break-all; }
.exception-form-heading { padding:18rpx 0 12rpx; display:grid; gap:3rpx; }
.exception-form-heading text:first-child { color:#172033; font-size:24rpx; font-weight:900; }
.exception-form-heading text:last-child { color:#64748b; font-size:19rpx; }
.exception-form-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.exception-field { min-width:0; display:grid; gap:7rpx; color:#475569; font-size:20rpx; }
.exception-field>input,.exception-picker-value,.exception-readonly-total { height:66rpx; padding:0 14rpx; border:1rpx solid #d8e0ea; border-radius:9rpx; background:#fff; box-sizing:border-box; color:#172033; font-size:21rpx; display:flex; align-items:center; justify-content:space-between; }
.exception-picker-value.placeholder { color:#94a3b8; }
.required { color:#dc2626; }
.exception-lines-heading { margin-top:18rpx; padding-bottom:9rpx; display:flex; align-items:center; gap:10rpx; }
.exception-lines-heading>view { min-width:0; flex:1; display:grid; gap:2rpx; }
.exception-lines-heading>view text:first-child { color:#172033; font-size:22rpx; font-weight:800; }
.exception-lines-heading>view text:last-child { color:#94a3b8; font-size:18rpx; }
.exception-lines-heading button { width:auto; height:50rpx; margin:0; padding:0 12rpx; border:1rpx solid #bfdbfe; border-radius:8rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; display:flex; align-items:center; gap:4rpx; }
.exception-lines { display:grid; gap:10rpx; }
.exception-line { padding:12rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:9rpx; }
.exception-line-number { width:34rpx; height:34rpx; border-radius:50%; background:#e2e8f0; color:#475569; font-size:18rpx; font-weight:800; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.exception-line-fields { min-width:0; flex:1; display:grid; gap:8rpx; }
.line-picker { height:60rpx; background:#fff; }
.exception-line-meta { display:flex; justify-content:space-between; gap:12rpx; color:#64748b; font-size:18rpx; }
.exception-line-inputs { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.exception-line-inputs label { display:grid; gap:4rpx; color:#64748b; font-size:18rpx; }
.exception-line-inputs input { height:58rpx; padding:0 12rpx; border:1rpx solid #d8e0ea; border-radius:8rpx; background:#fff; font-size:21rpx; box-sizing:border-box; }
.exception-line-remove { width:44rpx; height:44rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.exception-money-card { margin-top:14rpx; padding:13rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; }
.exception-tax-field { margin-bottom:12rpx; display:grid; gap:7rpx; color:#475569; font-size:20rpx; }
.exception-tax-field>view { display:flex; align-items:center; gap:8rpx; }
.exception-tax-field button { width:auto; height:48rpx; margin:0; padding:0 15rpx; border:1rpx solid #cbd5e1; border-radius:7rpx; background:#fff; color:#64748b; font-size:19rpx; }
.exception-tax-field button.active { border-color:#4f8a76; background:#eaf5ef; color:#27614e; font-weight:800; }
.exception-tax-field>view>text { margin-left:auto; color:#64748b; font-size:18rpx; }
.exception-readonly-total { background:#f1f5f9; font-weight:800; justify-content:flex-start; }
.exception-remark-field { margin-top:15rpx; display:grid; gap:7rpx; color:#475569; font-size:20rpx; }
.exception-remark-field textarea { width:100%; height:142rpx; padding:12rpx; border:1rpx solid #d8e0ea; border-radius:9rpx; box-sizing:border-box; color:#172033; font-size:21rpx; }
.exception-form-error { display:block; margin-top:10rpx; color:#b91c1c; font-size:20rpx; }
.exception-actions { margin-top:16rpx; padding-top:14rpx; border-top:1rpx solid #e2e8f0; display:flex; justify-content:flex-end; gap:10rpx; }
.exception-actions button { width:auto; height:62rpx; margin:0; padding:0 18rpx; border-radius:9rpx; font-size:20rpx; font-weight:800; display:flex; align-items:center; gap:6rpx; }
.exception-actions .secondary { border:1rpx solid #b7c8bf; background:#fff; color:#334155; }
.exception-actions .primary { border:1rpx solid #39745f; background:#39745f; color:#fff; }
.exception-result-card,.exception-pending-note { margin-top:14rpx; padding:14rpx; border-radius:10rpx; font-size:20rpx; }
.exception-result-card { border:1rpx solid #b9dfce; background:#f0fdf7; display:grid; gap:8rpx; }
.exception-result-card>view { display:grid; grid-template-columns:120rpx 1fr; gap:10rpx; }
.exception-result-card>view text:first-child { color:#64748b; }
.exception-result-card>view text:last-child { color:#172033; font-weight:700; }
.exception-result-card>.exception-result-lines { display:grid; grid-template-columns:120rpx 1fr; gap:8rpx 10rpx; }
.exception-result-lines>view { grid-column:2; display:flex; justify-content:space-between; gap:10rpx; color:#172033; font-weight:700; }
.exception-result-card>text { color:#39745f; }
.exception-pending-note { border:1rpx solid #dbe4ef; background:#f8fafc; color:#64748b; }
.exception-evidence { margin-top:14rpx; padding:14rpx; border:1rpx solid #c7dced; border-radius:10rpx; background:#f7fbff; display:grid; gap:10rpx; }
.exception-evidence-heading { display:flex; align-items:center; justify-content:space-between; gap:10rpx; color:#1e4e78; font-size:21rpx; font-weight:900; }
.exception-evidence-heading text:last-child { color:#64748b; font-size:18rpx; font-weight:600; }
.exception-evidence-row { min-width:0; padding:10rpx; border:1rpx solid #dbe8f3; border-radius:8rpx; background:#fff; display:grid; gap:5rpx; }
.exception-evidence-title { color:#334155; font-size:20rpx; font-weight:800; overflow-wrap:anywhere; }
.exception-evidence-values { display:flex; flex-wrap:wrap; gap:4rpx 12rpx; }
.exception-evidence-values text { color:#475569; font-size:19rpx; line-height:1.45; overflow-wrap:anywhere; word-break:break-word; }
button[disabled] { opacity:.55; }

</style>
