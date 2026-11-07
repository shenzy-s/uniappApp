<template>
  <view class="manager-exception-panel">
    <view class="manager-exception-head">
      <view class="manager-exception-icon"><uni-icons type="info-filled" size="19" color="#b42318" /></view>
      <view class="manager-exception-heading">
        <text>供应商/加工方异常协同</text>
        <text>进行中 {{ activeCards.length }} 项 · 已归档 {{ archivedCards.length }} 项</text>
      </view>
      <view class="manager-exception-head-actions">
        <button class="app-refresh-button" :disabled="loading" @click.stop="emit('refresh')"><uni-icons type="refreshempty" size="15" color="#334155" /><text>{{ loading ? '刷新中' : '刷新' }}</text></button>
        <button @click.stop="expanded = !expanded">{{ expanded ? '收起' : '展开' }}</button>
      </view>
    </view>

    <view v-if="expanded" class="manager-exception-body">
      <view class="manager-exception-tabs">
        <button :class="activeFilter === 'active' ? 'active' : ''" @click="selectFilter('active')">进行中 {{ activeCards.length }}</button>
        <button :class="activeFilter === 'archived' ? 'active' : ''" @click="selectFilter('archived')">已归档 {{ archivedCards.length }}</button>
      </view>

      <view v-if="warning" class="manager-exception-warning">{{ warning }}</view>
      <view v-if="error" class="manager-exception-state error">
        <text>{{ error }}</text>
        <button :disabled="loading" @click="emit('refresh')">重试</button>
      </view>
      <view v-else-if="loading && !visibleCards.length" class="manager-exception-state">正在读取 ERP 异常协同...</view>
      <view v-else-if="!visibleCards.length" class="manager-exception-state empty">
        {{ activeFilter === 'active' ? '暂无进行中的异常' : '暂无已归档异常' }}
      </view>

      <view v-else class="manager-exception-list">
        <view v-for="card in visibleCards" :key="card.id" class="manager-exception-card">
          <button class="manager-exception-card-head" @click="toggleCard(card)">
            <uni-icons :type="cardExpanded(card) ? 'down' : 'right'" size="16" color="#64748b" />
            <view class="manager-exception-card-title">
              <view class="manager-exception-tags">
                <text>{{ card.originLabel }}</text>
                <text>{{ card.collaborationLabel }}</text>
              </view>
              <text>处理方式：{{ card.handlingDecisionLabel }}</text>
              <text>{{ card.supplierName }} · 发起 {{ formatDate(card.startedAt) }}</text>
            </view>
            <text :class="['manager-exception-status', card.archived ? 'archived' : 'active']">{{ card.statusLabel }}</text>
          </button>

          <view v-if="cardExpanded(card)" class="manager-exception-card-body">
            <view class="manager-exception-facts">
              <view class="wide"><text>异常单号</text><text>{{ card.exceptionNo }}</text></view>
              <view><text>采购单号</text><text>{{ card.orderNo || '未绑定采购单' }}</text></view>
              <view><text>责任供应商</text><text>{{ card.supplierName || '待核对' }}</text></view>
              <view><text>模具号</text><text>{{ card.moldNo || '-' }}</text></view>
              <view><text>影响数量</text><text>{{ quantityText(card) }}</text></view>
              <view><text>发起日期</text><text>{{ formatDate(card.startedAt) }}</text></view>
              <view class="wide"><text>异常问题</text><text>{{ card.reason || '异常信息待核对' }}</text></view>
              <view><text>处理方式</text><text>{{ card.handlingDecisionLabel }}</text></view>
              <view v-if="hasAmount(card)"><text>采购确认金额</text><text>{{ card.currency }} {{ formatAmount(card.approvedAmount) }}</text></view>
            </view>

            <view v-if="card.supplierReplyRemark || card.buyerConfirmedRemark" class="manager-exception-remarks">
              <view v-if="card.supplierReplyRemark"><text>供应商说明</text><text>{{ card.supplierReplyRemark }}</text></view>
              <view v-if="card.buyerConfirmedRemark"><text>采购确认说明</text><text>{{ card.buyerConfirmedRemark }}</text></view>
            </view>

            <view v-if="hasSourceEvidence(card)" class="manager-exception-evidence">
              <view class="manager-exception-evidence-head"><text>尺寸/重量证据</text><text>以服务端判定为准</text></view>
              <view v-for="(evidence, evidenceIndex) in sourceEvidenceRows(card)" :key="`${card.id}:evidence:${evidence.key || evidenceIndex}`" class="manager-exception-evidence-row">
                <text>{{ evidence.label }}</text>
                <view>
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

            <view v-if="card.lineItems.length" class="manager-exception-lines">
              <text>异常明细</text>
              <view v-for="(line, lineIndex) in card.lineItems" :key="line.lineKey || line.orderDetailId || lineIndex">
                <text>{{ lineTitle(line, lineIndex) }}</text>
                <text>订单数量 {{ quantityDisplay(line.orderQuantity) }} · 涉及数量 {{ quantityDisplay(line.quantity) }} · 单位 {{ line.unit || '-' }}</text>
                <text v-if="lineHasAmount(line)">单价 {{ card.currency }} {{ formatAmount(line.unitPrice) }} · 小计 {{ card.currency }} {{ lineTotal(line) }}</text>
              </view>
            </view>

            <view v-if="card.actionable" class="manager-exception-approval">
              <view class="manager-exception-approval-copy">
                <text>审批供应商扣款方案</text>
                <text>可核准扣款金额；如调整责任供应商或订单，原协商作废并退回责任采购重新协商。</text>
              </view>

              <view class="manager-exception-field">
                <text>审批结论</text>
                <view class="manager-exception-decision">
                  <button :class="draft(card).approvalDecision === 'approve' ? 'selected approve' : ''" :disabled="approvalBusy" @click="draft(card).approvalDecision = 'approve'">批准</button>
                  <button :class="draft(card).approvalDecision === 'reject' ? 'selected reject' : ''" :disabled="approvalBusy" @click="draft(card).approvalDecision = 'reject'">驳回</button>
                </view>
              </view>

              <view class="manager-exception-field">
                <text>扣款业务绑定</text>
                <button class="manager-exception-picker" :disabled="approvalBusy || !card.bindingOptions.length" @click="openBindingPicker(card)">
                  {{ selectedBindingLabel(card) }}
                </button>
              </view>

              <view class="manager-exception-field">
                <text>核准扣款金额</text>
                <input v-model="draft(card).approvedAmount" :disabled="approvalBusy" type="digit" placeholder="留空则沿用采购确认金额" />
              </view>

              <view class="manager-exception-field">
                <text>审批意见</text>
                <textarea v-model="draft(card).approvalReason" :disabled="approvalBusy" maxlength="1000" placeholder="请填写审批意见" />
              </view>

              <text v-if="draftErrors[card.id]" class="manager-exception-form-error">{{ draftErrors[card.id] }}</text>
              <button class="manager-exception-submit" :disabled="approvalBusy" @click="submit(card)">
                {{ submittingKey === card.id ? '提交中...' : '提交审批' }}
              </button>
            </view>
          </view>
        </view>
      </view>
    </view>

    <uni-popup ref="bindingPopup" type="bottom">
      <view class="manager-exception-binding-dialog">
        <view class="manager-exception-binding-head">
          <view><text>选择扣款业务绑定</text><text>供应商 · 模具 · 采购单 · 明细</text></view>
          <button @click="bindingPopup?.close()"><uni-icons type="closeempty" size="20" color="#475569" /></button>
        </view>
        <scroll-view class="manager-exception-binding-options" scroll-y>
          <button
            v-for="option in activeBindingCard?.bindingOptions || []"
            :key="option.value"
            :class="['manager-exception-binding-option', { selected: activeBindingCard && draft(activeBindingCard).approvalBindingKey === option.value }]"
            @click="chooseBindingOption(option)"
          >
            <text>{{ option.label }}</text>
            <uni-icons v-if="activeBindingCard && draft(activeBindingCard).approvalBindingKey === option.value" type="checkmarkempty" size="18" color="#3f7d6d" />
          </button>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import {
  buildPurchaseManagerExceptionApprovalPayload,
  createPurchaseManagerExceptionApprovalForm,
  normalizePurchaseManagerExceptionCards,
  validatePurchaseManagerExceptionApproval
} from '../../../../utils/purchaseManagerException.js'
import {
  supplierExceptionEvidenceRows,
  supplierExceptionEvidenceValue
} from '../../../../utils/supplierException.js'

const props = defineProps({
  items: { type: Array, default: () => [] },
  archivedItems: { type: Array, default: () => [] },
  launchOrders: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  error: { type: String, default: '' },
  warning: { type: String, default: '' },
  submittingKey: { type: String, default: '' }
})
const emit = defineEmits(['refresh', 'submit'])

const expanded = ref(false)
const bindingPopup = ref(null)
const activeBindingCardId = ref('')
const activeFilter = ref('active')
const filterTouched = ref(false)
const initialFilterApplied = ref(false)
const expandedCards = reactive({})
const drafts = reactive({})
const draftErrors = reactive({})

const activeCards = computed(() => normalizePurchaseManagerExceptionCards(props.items, 'active', props.launchOrders))
const archivedCards = computed(() => normalizePurchaseManagerExceptionCards(props.archivedItems, 'archived', props.launchOrders))
const visibleCards = computed(() => activeFilter.value === 'archived' ? archivedCards.value : activeCards.value)
const activeBindingCard = computed(() => activeCards.value.find((card) => card.id === activeBindingCardId.value) || null)
const approvalBusy = computed(() => Boolean(props.submittingKey))

watch(
  () => [props.loading, activeCards.value.length, archivedCards.value.length],
  ([loading, activeCount, archivedCount]) => {
    if (loading || initialFilterApplied.value || (!activeCount && !archivedCount)) return
    initialFilterApplied.value = true
    if (!filterTouched.value && !activeCount && archivedCount) activeFilter.value = 'archived'
  },
  { immediate: true }
)

function selectFilter(value) {
  filterTouched.value = true
  activeFilter.value = value
}

function cardExpanded(card) {
  return Boolean(expandedCards[card.id])
}

function toggleCard(card) {
  expandedCards[card.id] = !expandedCards[card.id]
  if (expandedCards[card.id] && card.actionable) draft(card)
}

function draft(card) {
  if (!drafts[card.id]) drafts[card.id] = createPurchaseManagerExceptionApprovalForm(card)
  return drafts[card.id]
}

function selectedBindingLabel(card) {
  const option = card.bindingOptions.find((item) => item.value === draft(card).approvalBindingKey)
  return option?.label || '请选择供应商 / 采购单 / 明细'
}

function openBindingPicker(card) {
  if (approvalBusy.value || !card.bindingOptions.length) return
  activeBindingCardId.value = card.id
  bindingPopup.value?.open('bottom')
}

function chooseBindingOption(option) {
  if (!activeBindingCard.value || approvalBusy.value) return
  draft(activeBindingCard.value).approvalBindingKey = option.value
  bindingPopup.value?.close()
}

function submit(card) {
  if (approvalBusy.value) return
  const form = draft(card)
  const error = validatePurchaseManagerExceptionApproval(card, form)
  draftErrors[card.id] = error
  if (error) return
  try {
    emit('submit', {
      key: card.id,
      card,
      payload: buildPurchaseManagerExceptionApprovalPayload(card, form)
    })
  } catch (submitError) {
    draftErrors[card.id] = submitError?.message || '审批数据校验失败'
  }
}

function displayValue(value) {
  return value === undefined || value === null || value === '' ? '-' : String(value)
}

function quantityDisplay(value) {
  const text = displayValue(value)
  if (text === '-') return text
  const number = Number(text)
  return Number.isFinite(number) && Number.isInteger(number) ? String(number) : text
}

function hasAmount(card) {
  return card.approvedAmount !== undefined && card.approvedAmount !== null && String(card.approvedAmount).trim() !== ''
}

function formatAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount.toFixed(2) : displayValue(value)
}

function lineHasAmount(line) {
  return line.unitPrice !== undefined && line.unitPrice !== null && String(line.unitPrice).trim() !== ''
}

function lineTotal(line) {
  const total = Number(line.quantity) * Number(line.unitPrice)
  return Number.isFinite(total) ? total.toFixed(2) : '-'
}

function lineTitle(line, index) {
  const material = [line.materialNo, line.materialName].filter(Boolean).join(' · ')
  const part = [line.partNo, line.partName].filter(Boolean).join(' · ')
  return [material, part].filter(Boolean).join(' / ') || `订单明细 ${index + 1}`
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

function quantityText(card) {
  return `${quantityDisplay(card.affectedQty)}${card.unit ? ` ${card.unit}` : ''}`
}

function formatDate(value) {
  const text = String(value || '').trim()
  if (!text) return '-'
  return text.replace('T', ' ').replace(/\.\d+Z?$/, '').replace(/-/g, '/').slice(0, 16)
}
</script>

<style scoped>
.manager-exception-panel{min-width:0;margin-bottom:18rpx;border:1rpx solid #fecaca;border-radius:17rpx;background:#fff;box-shadow:0 5rpx 18rpx rgba(127,29,29,.05);overflow:hidden}.manager-exception-head{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:14rpx;padding:20rpx 22rpx}.manager-exception-icon{width:58rpx;height:58rpx;border-radius:14rpx;background:#fff1f2;display:flex;align-items:center;justify-content:center}.manager-exception-heading{min-width:0;display:grid;gap:5rpx}.manager-exception-heading text:first-child{font-size:28rpx;font-weight:900;color:#7f1d1d;overflow-wrap:anywhere}.manager-exception-heading text:last-child{font-size:21rpx;color:#64748b}.manager-exception-head-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8rpx}.manager-exception-head-actions button{width:auto;min-height:54rpx;margin:0;padding:0 14rpx;border:1rpx solid #fecaca;border-radius:10rpx;background:#fff;color:#991b1b;font-size:20rpx}.manager-exception-head-actions button[disabled]{opacity:.5}.manager-exception-body{min-width:0;padding:0 22rpx 22rpx;display:grid;gap:14rpx}.manager-exception-tabs{display:grid;grid-template-columns:1fr 1fr;gap:10rpx}.manager-exception-tabs button{margin:0;min-height:58rpx;border:1rpx solid #fed7aa;border-radius:999rpx;background:#fff7ed;color:#9a3412;font-size:21rpx}.manager-exception-tabs button.active{border-color:#ea580c;background:#ffedd5;font-weight:900}.manager-exception-warning{padding:13rpx 15rpx;border:1rpx solid #fde68a;border-radius:11rpx;background:#fffbeb;color:#92400e;font-size:21rpx;line-height:1.5;overflow-wrap:anywhere}.manager-exception-state{padding:24rpx;border:1rpx dashed #fca5a5;border-radius:13rpx;background:#fffafa;color:#64748b;font-size:23rpx;text-align:center}.manager-exception-state.error{display:flex;align-items:center;justify-content:space-between;gap:12rpx;color:#b91c1c;text-align:left}.manager-exception-state.error text{min-width:0;overflow-wrap:anywhere}.manager-exception-state.error button{width:auto;margin:0;padding:8rpx 16rpx;border:0;border-radius:999rpx;background:#fee2e2;color:#991b1b;font-size:21rpx}.manager-exception-list{min-width:0;display:grid;gap:13rpx}.manager-exception-card{min-width:0;border:1rpx solid #fecaca;border-left:6rpx solid #b42318;border-radius:14rpx;background:#fff;overflow:hidden}.manager-exception-card-head{width:100%;min-width:0;margin:0;padding:16rpx;border:0;background:#fff;display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:start;gap:11rpx;text-align:left;box-sizing:border-box}.manager-exception-card-title{min-width:0;display:grid;gap:5rpx}.manager-exception-tags{min-width:0;display:flex;flex-wrap:wrap;gap:7rpx}.manager-exception-tags text{padding:4rpx 9rpx;border-radius:999rpx;background:#fff1f2;color:#9f1239;font-size:18rpx;font-weight:800;overflow-wrap:anywhere}.manager-exception-tags text:last-child{background:#fff7ed;color:#c2410c}.manager-exception-card-title>text{min-width:0;color:#334155;font-size:21rpx;line-height:1.4;overflow-wrap:anywhere;word-break:break-word}.manager-exception-card-title>text:nth-child(2){font-weight:900;color:#0f172a}.manager-exception-status{padding:5rpx 10rpx;border-radius:999rpx;font-size:19rpx;white-space:nowrap}.manager-exception-status.active{background:#ffedd5;color:#c2410c}.manager-exception-status.archived{background:#dcfce7;color:#166534}.manager-exception-card-body{min-width:0;padding:0 16rpx 17rpx;display:grid;gap:15rpx}.manager-exception-facts{min-width:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9rpx}.manager-exception-facts>view{min-width:0;padding:11rpx;border-radius:10rpx;background:#f8fafc;display:grid;gap:4rpx}.manager-exception-facts>view.wide{grid-column:1/-1}.manager-exception-facts text:first-child{font-size:18rpx;color:#94a3b8}.manager-exception-facts text:last-child{min-width:0;font-size:21rpx;font-weight:800;color:#334155;overflow-wrap:anywhere;word-break:break-word}.manager-exception-remarks,.manager-exception-lines{min-width:0;padding:14rpx;border:1rpx solid #e2e8f0;border-radius:11rpx;background:#f8fafc;display:grid;gap:11rpx}.manager-exception-remarks>view,.manager-exception-lines>view{min-width:0;display:grid;gap:4rpx}.manager-exception-remarks>view text:first-child,.manager-exception-lines>text{font-size:21rpx;font-weight:900;color:#0f172a}.manager-exception-remarks>view text:last-child,.manager-exception-lines>view text{font-size:20rpx;color:#475569;line-height:1.5;overflow-wrap:anywhere;word-break:break-word}.manager-exception-lines>view text:first-child{font-weight:900;color:#334155}.manager-exception-approval{min-width:0;padding:15rpx;border:1rpx solid #fed7aa;border-radius:12rpx;background:#fffaf5;display:grid;gap:15rpx}.manager-exception-approval-copy{display:grid;gap:5rpx}.manager-exception-approval-copy text:first-child{font-size:24rpx;font-weight:900;color:#7c2d12}.manager-exception-approval-copy text:last-child{font-size:20rpx;color:#78716c;line-height:1.5}.manager-exception-field{min-width:0;display:grid;gap:8rpx}.manager-exception-field>text{font-size:20rpx;font-weight:800;color:#334155}.manager-exception-field input,.manager-exception-field textarea,.manager-exception-picker{width:100%;max-width:100%;min-width:0;border:1rpx solid #fdba74;border-radius:10rpx;background:#fff;box-sizing:border-box;font-size:22rpx;color:#0f172a;overflow-wrap:anywhere;word-break:break-word}.manager-exception-field input{height:68rpx;padding:0 13rpx;line-height:68rpx}.manager-exception-field textarea{height:150rpx;min-height:150rpx;padding:13rpx}.manager-exception-picker{min-height:66rpx;padding:13rpx;display:flex;align-items:center}.manager-exception-decision{display:grid;grid-template-columns:1fr 1fr;gap:10rpx}.manager-exception-decision button{margin:0;min-height:62rpx;border:1rpx solid #d1d5db;border-radius:10rpx;background:#fff;color:#475569;font-size:22rpx}.manager-exception-decision button.selected.approve{border-color:#3f7d6d;background:#e8f5ef;color:#24594d;font-weight:900}.manager-exception-decision button.selected.reject{border-color:#dc2626;background:#fee2e2;color:#b91c1c;font-weight:900}.manager-exception-form-error{color:#b91c1c;font-size:20rpx;overflow-wrap:anywhere}.manager-exception-submit{width:100%;min-height:70rpx;margin:0;border:0;border-radius:11rpx;background:#3f7d6d;color:#fff;font-size:24rpx;font-weight:900}.manager-exception-submit[disabled],.manager-exception-field input[disabled],.manager-exception-field textarea[disabled]{opacity:.55}
.manager-exception-panel{overflow:visible}.manager-exception-picker{margin:0;line-height:1.45;text-align:left;white-space:normal;justify-content:flex-start}.manager-exception-picker::after{border:0}.manager-exception-binding-dialog{height:62vh;padding:22rpx 22rpx calc(22rpx + env(safe-area-inset-bottom));border-radius:24rpx 24rpx 0 0;background:#f8fafc;box-sizing:border-box;display:flex;flex-direction:column}.manager-exception-binding-head{display:flex;align-items:center;justify-content:space-between;gap:14rpx;padding-bottom:16rpx;border-bottom:1rpx solid #e2e8f0}.manager-exception-binding-head>view{min-width:0;display:grid;gap:4rpx}.manager-exception-binding-head text:first-child{font-size:28rpx;font-weight:900;color:#0f172a}.manager-exception-binding-head text:last-child{font-size:20rpx;color:#64748b}.manager-exception-binding-head button{flex:0 0 54rpx;width:54rpx;height:54rpx;margin:0;padding:0;border:0;border-radius:50%;background:#eef2f7}.manager-exception-binding-options{flex:1;min-height:0;padding-top:16rpx}.manager-exception-binding-option{width:100%;min-width:0;margin:0 0 12rpx;padding:16rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12rpx;text-align:left;box-sizing:border-box}.manager-exception-binding-option::after{border:0}.manager-exception-binding-option text{min-width:0;font-size:22rpx;line-height:1.55;color:#334155;white-space:normal;overflow-wrap:anywhere;word-break:break-word}.manager-exception-binding-option.selected{border-color:#3f7d6d;background:#e8f5ef}.manager-exception-binding-option.selected text{color:#24594d;font-weight:900}
.manager-exception-evidence{min-width:0;padding:14rpx;border:1rpx solid #bfdbfe;border-radius:11rpx;background:#f8fbff;display:grid;gap:10rpx}.manager-exception-evidence-head{display:flex;align-items:center;justify-content:space-between;gap:10rpx}.manager-exception-evidence-head text:first-child{font-size:21rpx;font-weight:900;color:#1e4e78}.manager-exception-evidence-head text:last-child{font-size:18rpx;color:#64748b}.manager-exception-evidence-row{min-width:0;padding:10rpx;border:1rpx solid #dbeafe;border-radius:9rpx;background:#fff;display:grid;gap:6rpx}.manager-exception-evidence-row>text{font-size:20rpx;font-weight:900;color:#334155;overflow-wrap:anywhere}.manager-exception-evidence-row>view{display:flex;flex-wrap:wrap;gap:4rpx 12rpx}.manager-exception-evidence-row>view text{font-size:19rpx;color:#475569;line-height:1.45;overflow-wrap:anywhere;word-break:break-word}
@media (max-width:390px){.manager-exception-head{grid-template-columns:auto minmax(0,1fr)}.manager-exception-head-actions{grid-column:1/-1}.manager-exception-head-actions button{flex:1}.manager-exception-facts{grid-template-columns:minmax(0,1fr)}.manager-exception-facts>view.wide{grid-column:auto}.manager-exception-card-head{grid-template-columns:auto minmax(0,1fr)}.manager-exception-status{grid-column:2;justify-self:start}}
button.app-refresh-button { flex: 0 0 auto; width: auto; min-width: 104rpx; padding-right: 16rpx; padding-left: 16rpx; gap: 8rpx; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
button.app-refresh-button > text { flex: 0 0 auto; font-size: 20rpx !important; font-weight: 700; line-height: 1 !important; white-space: nowrap; }
</style>
