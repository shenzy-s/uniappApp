<template>
  <view class="external-reconcile-stack">
    <view v-if="tasks.length || loading" class="external-reconcile-panel">
      <view class="group-head" @click="expanded = !expanded">
        <view class="group-icon"><uni-icons type="compose" size="17" color="#2f6f5f" /></view>
        <view class="group-copy">
          <text>对账待处理</text>
          <text>{{ loading ? '正在同步网页端对账任务' : `${tasks.length} 项对账任务，展开后处理` }}</text>
        </view>
        <uni-icons :type="expanded ? 'top' : 'bottom'" size="15" color="#64748b" />
      </view>

      <view v-if="expanded" class="task-list">
        <view v-if="loading && !tasks.length" class="loading-state">正在读取对账待办...</view>
        <view v-for="task in tasks" :key="taskKey(task)" class="task-card">
        <view class="task-head">
          <view>
            <text>{{ taskTitle(task) }}</text>
            <text>{{ taskBusinessTitle(task) }}</text>
          </view>
          <text :class="{ progress: isProgressTask(task) }">{{ isProgressTask(task) ? '进行中' : '待处理' }}</text>
        </view>
        <view class="task-meta">
          <text>{{ statementMonth(task) }}</text>
          <text>{{ statementPartner(task) }}</text>
          <text>{{ statementDetailCount(task) }} 条明细</text>
          <text>对账 ¥{{ money(statementSettlementAmount(statementOf(task))) }}</text>
          <text v-if="hasStatementPriceAdjustment(statementOf(task))" class="task-adjustment-chip">
            价格调整 {{ signedMoney(statementPriceChange(statementOf(task))) }}
          </text>
        </view>
        <view :class="['task-actions', { 'progress-only': isProgressTask(task) }]">
          <button :disabled="taskBusy(task)" @click="openPreview(task)">预览</button>
          <template v-if="!isProgressTask(task)">
            <button :disabled="taskBusy(task) || draftCount(task) > 0" @click="confirmTask(task)">确认对账</button>
            <button :disabled="taskBusy(task)" @click="openWholeDispute(task)">提出异议</button>
          </template>
        </view>
        <view v-if="isProgressTask(task)" class="progress-notice">
          采购方正在处理本次异议，可随时点击“预览”查看异议内容和最新处理进度。
        </view>
        <text v-if="draftCount(task)" class="draft-notice">
          已暂存 {{ draftCount(task) }} 条明细异议，请检查后统一提交。
        </text>
        <view v-if="!isProgressTask(task) && disputeTaskKey === taskKey(task)" class="whole-dispute">
          <view>
            <text>整单期望扣款/调整总额（选填）</text>
            <input v-model="wholeAmount" type="digit" :disabled="draftCount(task) > 0" placeholder="填写调整总额，不是异议后金额" />
          </view>
          <view v-if="text(wholeAmount)" class="whole-amount-preview">
            <view><text>当前对账金额</text><text>¥{{ money(wholeDraftComparison(task).beforeAmount) }}</text></view>
            <view><text>调整总额</text><text>¥{{ money(wholeDraftComparison(task).requestedAdjustmentAmount) }}</text></view>
            <view><text>异议后对账金额</text><text>¥{{ money(wholeDraftComparison(task).afterAmount) }}</text></view>
            <text>金额变化 {{ signedMoney(wholeDraftComparison(task).differenceAmount) }}；最终金额按 ERP 十元取整规则计算。</text>
          </view>
          <view>
            <text>整单异议原因</text>
            <textarea v-model="wholeReason" maxlength="500" :placeholder="draftCount(task) ? '已选择明细异议，可补充整单说明' : '请说明异议原因'" :show-confirm-bar="false" />
          </view>
          <view class="whole-actions">
            <button :disabled="taskSubmitting(task)" @click="closeWholeDispute">取消</button>
            <button :disabled="taskSubmitting(task)" @click="submitDispute(task)">{{ taskSubmitting(task) ? '提交中...' : '提交异议' }}</button>
          </view>
        </view>
        </view>
      </view>
    </view>

    <view class="external-reconcile-archive">
      <view class="archive-head">
        <view>
          <text>已归档对账</text>
          <text>{{ archiveLoading ? '正在读取' : `${filteredArchiveRecords.length} 张对账单，可预览或下载 Excel` }}</text>
        </view>
        <button :disabled="archiveLoading" @click="loadArchivedReconcileRecords">刷新</button>
        <button @click="archiveExpanded = !archiveExpanded">{{ archiveExpanded ? '收起' : '展开' }}</button>
      </view>
      <view v-if="archiveExpanded" class="archive-body">
        <picker :range="archiveMonthOptions" :value="archiveMonthIndex" @change="changeArchiveMonth">
          <view class="archive-month-picker">
            <view><text>对账月份</text><text>{{ archiveMonth || '全部账期' }}</text></view>
            <uni-icons type="bottom" size="14" color="#64748b" />
          </view>
        </picker>
        <view v-if="archiveLoading && !archiveRecords.length" class="loading-state">正在读取已归档对账...</view>
        <view v-else-if="!filteredArchiveRecords.length" class="archive-empty">
          {{ archiveMonth ? '当前账期暂无已归档对账单。' : '当前加工商账户暂无已归档对账单。' }}
        </view>
        <view v-else class="archive-list">
          <view v-for="recordItem in filteredArchiveRecords" :key="recordItem.key" class="archive-card">
            <view>
              <text>{{ recordItem.partnerName || '对账单位' }}</text>
              <text>{{ recordItem.statementMonth || '账期未知' }} · {{ recordItem.statementNo || '-' }}</text>
            </view>
            <view>
              <text>{{ recordItem.statusLabel || '已归档' }}</text>
              <text>{{ recordItem.detailCount }} 条明细</text>
              <text>¥{{ money(recordItem.amountWithTax) }}</text>
              <text>{{ progressTime(recordItem.occurredAt) }}</text>
            </view>
            <button :disabled="detailLoading" @click="openArchivedPreview(recordItem)">查看明细</button>
          </view>
        </view>
      </view>
    </view>

    <uni-popup ref="previewPopup" type="bottom" background-color="#ffffff">
      <view class="preview-dialog">
        <view class="dialog-head">
          <view><text>对账单预览</text><text>{{ statementNo(activeStatement) }}</text></view>
          <button @click="closePreview"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view class="preview-scroll" scroll-y :show-scrollbar="false">
          <view v-if="detailLoading" class="loading-state">正在加载对账详情...</view>
          <template v-else>
            <view class="section">
              <text class="section-title">预览结果</text>
              <view class="summary-grid">
                <view><text>对账单位</text><text>{{ statementPartner(activeStatement) }}</text></view>
                <view><text>对账月份</text><text>{{ statementMonth(activeStatement) }}</text></view>
                <view><text>委外类型</text><text>{{ bizTypeLabel(activeStatement.bizType) }}</text></view>
                <view><text>明细数量</text><text>{{ activeDetails.length }} 条</text></view>
                <view><text>调整前合计</text><text>¥{{ money(activeStatement.amountWithTax) }}</text></view>
                <view><text>价格调整</text><text>{{ signedMoney(statementPriceChange(activeStatement)) }}</text></view>
                <view><text>结算取整</text><text>{{ signedMoney(statementRoundingChange(activeStatement)) }}</text></view>
                <view class="settlement-total"><text>最终对账金额</text><text>¥{{ money(statementSettlementAmount(activeStatement)) }}</text></view>
              </view>
              <view v-if="adjustedDetailCount" class="statement-adjustment-notice">
                <text>价格调整提醒</text>
                <text>
                  本单有 {{ adjustedDetailCount }} 条明细发生价格调整，整单最终按
                  ¥{{ money(statementSettlementAmount(activeStatement)) }} 对账。
                </text>
              </view>
              <view v-if="disputeComparison.hasDispute" class="dispute-amount-comparison">
                <view class="dispute-comparison-head">
                  <text>{{ disputeComparison.scopeLabel }}</text>
                  <text>{{ disputeComparison.statusLabel }}</text>
                </view>
                <view v-if="disputeComparison.hasAmount" class="dispute-comparison-grid">
                  <view><text>异议前对账金额</text><text>¥{{ money(disputeComparison.beforeAmount) }}</text></view>
                  <view>
                    <text>{{ disputeComparison.rejected ? '未采纳拟议金额' : '异议后对账金额' }}</text>
                    <text>¥{{ money(disputeComparison.proposedAmount) }}</text>
                  </view>
                  <view><text>拟调整差额</text><text>{{ signedMoney(disputeComparison.differenceAmount) }}</text></view>
                </view>
                <text v-else>本次异议只包含说明，未提出金额调整。</text>
                <text class="dispute-decision">
                  {{ disputeComparison.decisionText }}
                  <template v-if="disputeComparison.hasAmount">；当前生效金额 ¥{{ money(disputeComparison.effectiveAmount) }}</template>
                </text>
                <text v-if="latestDisputeReason">异议说明：{{ latestDisputeReason }}</text>
                <text v-if="latestDisputeHandleResult" class="dispute-handle-result">处理结果：{{ latestDisputeHandleResult }}</text>
              </view>
            </view>
            <view v-if="activeTaskProgress" class="section dispute-progress-section">
              <view class="section-head">
                <text class="section-title">异议处理进度</text>
                <text>{{ activeStatement.statusLabel || '外部有异议' }}</text>
              </view>
              <view v-if="latestDispute" class="dispute-summary">
                <view><text>异议状态</text><text>{{ disputeStatusLabel(latestDispute) }}</text></view>
                <view><text>提出人</text><text>{{ latestDispute.createdByName || activeStatement.disputedByName || '-' }}</text></view>
                <view v-if="hasNumericValue(latestDispute.requestedAdjustmentAmount) && !disputeDetailItems(latestDispute).length">
                  <text>期望扣款/调整总额</text><text>¥{{ money(latestDispute.requestedAdjustmentAmount) }}</text>
                </view>
                <view><text>提出时间</text><text>{{ progressTime(latestDispute.createdAt || activeStatement.disputedAt) }}</text></view>
                <view class="full"><text>异议原因</text><text>{{ latestDispute.reason || '-' }}</text></view>
              </view>
            </view>
            <view v-if="activeTaskArchived" class="section dispute-progress-section">
              <view class="section-head">
                <text class="section-title">审批流程节点</text>
                <text>{{ activeStatement.statusLabel || '已归档' }}</text>
              </view>
              <view class="progress-step-list">
                <view v-for="step in sortedApprovalSteps" :key="`${step.stepOrder}:${step.stepCode}:${step.id || ''}`" :class="['progress-step', progressStepTone(step)]">
                  <view><text>{{ step.stepName || '-' }}</text><text>{{ step.statusLabel || progressStatusLabel(step.status) }}</text></view>
                  <text>{{ progressStepOperator(step) }}</text>
                  <text v-if="step.operatedAt">{{ progressTime(step.operatedAt) }}</text>
                </view>
              </view>
            </view>
            <view class="section">
              <view class="section-head"><text class="section-title">对账明细</text><text>{{ activeDetails.length }} 条</text></view>
              <view v-if="!activeDetails.length" class="loading-state">暂无明细</view>
              <view
                v-for="(detail, index) in activeDetails"
                :key="`${detail.id || detail.ledgerNo || 'detail'}-${index}`"
                :class="[
                  'detail-row',
                  {
                    'detail-row--adjusted': hasPriceAdjustment(detail) && !lineDisputeComparison(detail),
                    'detail-row--disputed': lineDisputeFor(detail)
                  }
                ]"
              >
                <view class="detail-main">
                  <text>{{ detail.ledgerNo || '-' }}</text>
                  <text v-if="lineDisputeFor(detail)" class="disputed-tag">
                    {{ lineDisputeIsDraft(detail) ? '待提交异议' : lineDisputeStatus(detail) }}
                  </text>
                  <text v-else-if="hasPriceAdjustment(detail)" class="price-adjusted-tag">价格已调整</text>
                  <text>{{ detail.moldNo || '-' }} · 零件 {{ partLabel(detail) }}</text>
                  <text>{{ processLabel(detail) }} · {{ bizTypeLabel(detail.purchaseType || activeStatement.bizType) }} · 数量 {{ quantityText(detail) }}</text>
                  <view v-if="lineDisputeFor(detail)" class="line-dispute-alert">
                    <text v-if="lineDisputeHasAmount(detail)">
                      调整前 ¥{{ money(lineDisputeOriginalAmount(detail)) }}
                      → 异议后 ¥{{ money(lineDisputeProposedAmount(detail)) }}
                    </text>
                    <text v-else>本条异议未提出金额调整。</text>
                    <text v-if="lineDisputeHasAmount(detail)">
                      差额 {{ signedMoney(lineDisputeDifferenceAmount(detail)) }}；
                      当前生效 ¥{{ money(lineDisputeEffectiveAmount(detail)) }}
                    </text>
                    <text v-if="lineDisputeReason(detail)">说明：{{ lineDisputeReason(detail) }}</text>
                  </view>
                  <view v-else-if="hasPriceAdjustment(detail)" class="price-adjustment-alert">
                    <text>
                      调整前 ¥{{ money(priceAdjustmentInfo(detail).originalAmount) }}
                      → 调整后 ¥{{ money(priceAdjustmentInfo(detail).finalAmount) }}
                    </text>
                    <text>
                      价格调整 {{ signedMoney(priceAdjustmentInfo(detail).changeAmount) }}，
                      本明细按 ¥{{ money(priceAdjustmentInfo(detail).finalAmount) }} 对账
                    </text>
                    <text v-if="priceAdjustmentInfo(detail).reason">
                      原因：{{ priceAdjustmentInfo(detail).reason }}
                    </text>
                  </view>
                  <text v-else>扣款/调整 {{ adjustmentText(detail) }}</text>
                </view>
                <view class="detail-side">
                  <text v-if="hasPriceAdjustment(detail)" class="original-money">
                    原 ¥{{ money(priceAdjustmentInfo(detail).originalAmount) }}
                  </text>
                  <text :class="{ 'settlement-money': hasPriceAdjustment(detail) }">
                    {{ hasPriceAdjustment(detail) ? '对账 ' : '' }}¥{{ money(detailSettlementAmount(detail)) }}
                  </text>
                  <text v-if="lineDisputeFor(detail)" class="draft-tag">
                    {{ lineDisputeIsDraft(detail) ? '待提交异议' : lineDisputeStatus(detail) }}
                  </text>
                  <button @click="openChain(detail)">查看单据链</button>
                </view>
              </view>
            </view>
          </template>
        </scroll-view>
        <view class="dialog-actions">
          <button :disabled="detailLoading" @click="downloadStatement">下载 Excel</button>
          <button v-if="activeTaskReadOnly" :disabled="detailLoading" @click="closePreview">关闭</button>
          <button
            v-else-if="lineDrafts.length"
            class="submit-dispute-button"
            :disabled="detailLoading || submitting"
            @click="submitActiveDispute"
          >
            {{ submitting ? '提交中...' : `提交异议 (${lineDrafts.length})` }}
          </button>
          <button v-else :disabled="detailLoading || submitting" @click="confirmActiveTask">
            {{ submitting ? '提交中...' : '确认对账' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="chainPopup" type="bottom" background-color="#ffffff">
      <view class="chain-dialog">
        <view class="dialog-head">
          <view><text>业务单据链</text><text>{{ activeChainDetail.ledgerNo || '-' }}</text></view>
          <button @click="chainPopup?.close?.()"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <scroll-view class="chain-scroll" scroll-y :show-scrollbar="false">
          <view v-if="chainLoading" class="loading-state">正在读取单据链...</view>
          <template v-else>
            <view :class="['chain-summary', { 'chain-summary--disputed': lineDisputeFor(activeChainDetail) }]">
              <view><text>零件</text><text>{{ partLabel(activeChainDetail) }}</text></view>
              <view><text>模具/组装</text><text>{{ moldAssembly(activeChainDetail) }}</text></view>
              <view>
                <text>{{ hasPriceAdjustment(activeChainDetail) ? '调整前金额' : '对账金额' }}</text>
                <text>¥{{ money(priceAdjustmentInfo(activeChainDetail)?.originalAmount ?? activeChainDetail.amountWithTax) }}</text>
              </view>
              <view v-if="hasPriceAdjustment(activeChainDetail)" class="chain-adjusted-value">
                <text>价格调整</text><text>{{ signedMoney(priceAdjustmentInfo(activeChainDetail).changeAmount) }}</text>
              </view>
              <view v-if="hasPriceAdjustment(activeChainDetail)" class="chain-settlement-value">
                <text>实际对账金额</text><text>¥{{ money(priceAdjustmentInfo(activeChainDetail).finalAmount) }}</text>
              </view>
              <view v-if="lineDisputeHasAmount(activeChainDetail)">
                <text>异议后金额</text><text>¥{{ money(lineDisputeProposedAmount(activeChainDetail)) }}</text>
              </view>
              <view v-if="lineDisputeFor(activeChainDetail)">
                <text>异议状态</text><text>{{ lineDisputeIsDraft(activeChainDetail) ? '待提交异议' : lineDisputeStatus(activeChainDetail) }}</text>
              </view>
            </view>
            <view v-if="lineDisputeReason(activeChainDetail)" class="chain-dispute-result">
              <text>异议说明</text>
              <text>{{ lineDisputeReason(activeChainDetail) }}</text>
              <text v-if="lineDisputeHasAmount(activeChainDetail)">
                调整前 ¥{{ money(lineDisputeOriginalAmount(activeChainDetail)) }}
                → 异议后 ¥{{ money(lineDisputeProposedAmount(activeChainDetail)) }}
              </text>
            </view>
            <view v-if="hasPriceAdjustment(activeChainDetail)" class="chain-price-alert">
              <text>该明细价格已调整</text>
              <text>
                ¥{{ money(priceAdjustmentInfo(activeChainDetail).originalAmount) }}
                → ¥{{ money(priceAdjustmentInfo(activeChainDetail).finalAmount) }}，
                当前按调整后金额对账。
              </text>
              <text v-if="priceAdjustmentInfo(activeChainDetail).reason">
                原因：{{ priceAdjustmentInfo(activeChainDetail).reason }}
              </text>
            </view>
            <view v-if="chainNodes.length" class="chain-overview">
              <text>流转概览</text>
              <text>{{ chainNodes.map((node) => node.label).join(' → ') }}</text>
              <text>共关联 {{ chainNodes.length }} 个业务节点，单号用于追溯原始业务单据。</text>
            </view>
            <view class="chain-list">
              <view v-for="(node, index) in chainNodes" :key="node.key" :class="['chain-node', { 'tone-deduction': node.tone === 'deduction', 'tone-exception': node.tone === 'exception' }]">
                <text>{{ index + 1 }}</text>
                <view>
                  <view><text>{{ node.label }}</text><text>{{ node.status }}</text></view>
                  <text>{{ node.value }}</text>
                  <text>{{ node.timeLabel }} · {{ chainTime(node.occurredAt) }}</text>
                  <text v-if="node.note" class="node-note">{{ node.note }}</text>
                </view>
              </view>
              <view v-if="!chainNodes.length" class="loading-state">当前明细暂无关联业务单据。</view>
            </view>
            <view v-if="!activeTaskReadOnly" class="line-dispute">
              <text class="section-title">此明细金额异议</text>
              <input v-model="lineAmount" type="digit" placeholder="异议后的最终含税金额" />
              <textarea v-model="lineReason" maxlength="500" placeholder="填写异议说明，例如单价不一致、扣款金额需要重新核对" :show-confirm-bar="false" />
              <view v-if="lineAttachments.length" class="attachments">
                <view v-for="(attachment, index) in lineAttachments" :key="`${attachment.url}:${index}`">
                  <text>{{ attachment.name }}</text>
                  <button :disabled="attachmentUploading" @click="removeAttachment(index)">移除</button>
                </view>
              </view>
              <view class="line-actions">
                <button :disabled="attachmentUploading || submitting" @click="chooseAttachments">{{ attachmentUploading ? '上传中...' : '附件上传' }}</button>
                <button :disabled="submitting" @click="saveLineDraft">{{ lineDraftFor(activeChainDetail) ? '更新本次异议' : '暂存本条异议' }}</button>
                <button v-if="lineDraftFor(activeChainDetail)" :disabled="submitting" @click="removeLineDraft">移除本次异议</button>
              </view>
            </view>
          </template>
        </scroll-view>
        <view class="dialog-actions single"><button @click="chainPopup?.close?.()">关闭</button></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { API_CODE_SUCCESS } from '../../constants/app'
import { processorAiConversationApi } from '../../api/processor/aiConversation'
import {
  createReconcileDisputeIdempotencyKey,
  isSubmittedReconcileDisputePersisted,
  latestReconcileDispute,
  reconcileDisputeLineComparison,
  reconcileDisputeStatementComparison,
  reconcileDisputeStatusLabel,
  reconcileExternalDisputeFingerprint,
  reconcileExternalDisputePayload,
  reconcileWholeDraftComparison
} from '../../utils/reconcileDispute'
import {
  buildReconcileDocumentChain,
  reconcileDocumentChainExceptions
} from '../../utils/reconcileDocumentChain'

const props = defineProps({
  tasks: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false }
})
const emit = defineEmits(['refresh'])

const expanded = ref(false)
const archiveExpanded = ref(false)
const archiveLoading = ref(false)
const archiveRecords = ref([])
const archiveMonth = ref('')
const previewPopup = ref(null)
const chainPopup = ref(null)
const activeTask = ref({})
const activeStatement = ref({})
const activeDetails = ref([])
const adjustments = ref([])
const exceptions = ref([])
const disputes = ref([])
const approvalSteps = ref([])
const detailLoading = ref(false)
const submittingState = ref({})
const submitting = computed(() => taskSubmitting(activeTask.value))
const disputeTaskKey = ref('')
const wholeAmount = ref('')
const wholeReason = ref('')
const lineDrafts = ref([])
const activeChainDetail = ref({})
const chainNodes = ref([])
const chainLoading = ref(false)
const lineAmount = ref('')
const lineReason = ref('')
const lineAttachments = ref([])
const attachmentUploading = ref(false)
const disputeIdempotencyKeys = new Map()
const adjustedDetailCount = computed(() => activeDetails.value.filter((detail) => hasPriceAdjustment(detail)).length)
const activeTaskProgress = computed(() => isProgressTask(activeTask.value))
const activeTaskArchived = computed(() => isArchivedTask(activeTask.value))
const activeTaskReadOnly = computed(() => activeTaskProgress.value || activeTaskArchived.value)
const archiveMonthOptions = computed(() => [
  '全部账期',
  ...Array.from(new Set(
    archiveRecords.value
      .map((item) => firstText(item.statementMonth))
      .filter(Boolean)
  )).sort((left, right) => right.localeCompare(left))
])
const archiveMonthIndex = computed(() => {
  if (!archiveMonth.value) return 0
  return Math.max(archiveMonthOptions.value.indexOf(archiveMonth.value), 0)
})
const filteredArchiveRecords = computed(() => {
  if (!archiveMonth.value) return archiveRecords.value
  return archiveRecords.value.filter((item) => firstText(item.statementMonth) === archiveMonth.value)
})
const disputeContext = computed(() => ({
  statement: activeStatement.value,
  details: activeDetails.value,
  adjustmentBreakdown: adjustments.value,
  disputes: disputes.value
}))
const latestDispute = computed(() => latestReconcileDispute(disputeContext.value))
const disputeComparison = computed(() => reconcileDisputeStatementComparison(disputeContext.value))
const latestDisputeReason = computed(() => firstText(latestDispute.value?.reason))
const latestDisputeHandleResult = computed(() => firstText(
  latestDispute.value?.handleResult,
  latestDispute.value?.handle_result
))
const sortedApprovalSteps = computed(() => [...approvalSteps.value].sort(
  (left, right) => Number(left.stepOrder ?? left.step_order ?? 0) - Number(right.stepOrder ?? right.step_order ?? 0)
))

function text(value) {
  return value === undefined || value === null ? '' : String(value).trim()
}

function firstText(...values) {
  for (const value of values) {
    const next = text(value)
    if (next) return next
  }
  return ''
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function list(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.data)) return value.data
  return []
}

function parseTracePayload(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value
  if (!text(value)) return {}
  try {
    return record(JSON.parse(String(value)))
  } catch {
    return {}
  }
}

function traceLatestEvent(trace = {}) {
  return list(trace.events)
    .slice()
    .sort((left, right) => firstText(
      left.occurredAt,
      left.occurred_at,
      left.createdAt,
      left.created_at
    ).localeCompare(firstText(
      right.occurredAt,
      right.occurred_at,
      right.createdAt,
      right.created_at
    )))
    .at(-1) || {}
}

function tracePayloadValue(payload = {}, ...keys) {
  for (const key of keys) {
    const value = payload[key]
    if (value !== undefined && value !== null && text(value)) return value
  }
  return ''
}

function normalizeArchivedReconcileRecords(traces = []) {
  const archivedPattern = /reconcile_completed|external_confirmed|confirmed|archived|已归档|对账已完成/i
  const grouped = new Map()
  list(traces).forEach((trace) => {
    const event = traceLatestEvent(trace)
    const payload = parseTracePayload(event.payload)
    const traceKey = firstText(trace.traceKey, trace.trace_key)
    const sourceType = firstText(payload.sourceType, payload.source_type)
    const entryType = firstText(payload.entryType, payload.entry_type)
    const isReconcile = traceKey.startsWith('reconcile:')
      || sourceType === 'erp_reconcile'
      || entryType.startsWith('purchase_reconcile_')
    const statusText = [
      trace.currentStage,
      trace.current_stage,
      trace.currentStatusLabel,
      trace.current_status_label,
      event.stage,
      event.statusLabel,
      event.status_label
    ].map(text).join(' ')
    if (!isReconcile || !archivedPattern.test(statusText)) return

    const statementIdValue = firstText(payload.statementId, payload.statement_id)
    const statementNoValue = firstText(
      payload.statementNo,
      payload.statement_no,
      record(trace.identifiers).orderNo
    )
    const key = firstText(statementIdValue, statementNoValue, traceKey)
    if (!key) return
    const explicitDetailCount = Number(tracePayloadValue(
      payload,
      'statementLedgerCount',
      'statement_ledger_count',
      'ledgerCount',
      'ledger_count'
    )) || 0
    const lineAmount = Number(tracePayloadValue(
      payload,
      'statementAmountWithTax',
      'statement_amount_with_tax',
      'amountWithTax',
      'amount_with_tax'
    )) || 0
    const occurredAt = firstText(
      event.occurredAt,
      event.occurred_at,
      event.createdAt,
      event.created_at
    )
    const statusLabel = firstText(
      trace.currentStatusLabel,
      trace.current_status_label,
      event.statusLabel,
      event.status_label,
      '已归档'
    )
    const existing = grouped.get(key)
    if (!existing) {
      grouped.set(key, {
        key,
        id: statementIdValue,
        statementId: statementIdValue,
        statementNo: statementNoValue,
        statementMonth: firstText(payload.statementMonth, payload.statement_month),
        partnerId: firstText(payload.partnerId, payload.partner_id),
        partnerName: firstText(
          payload.partnerName,
          payload.partner_name,
          payload.processorName,
          payload.processor_name,
          payload.supplierName,
          payload.supplier_name
        ),
        statusLabel,
        detailCount: Math.max(explicitDetailCount, 1),
        explicitDetailCount,
        amountWithTax: lineAmount,
        occurredAt,
        traceKeys: new Set([traceKey])
      })
      return
    }
    if (!existing.traceKeys.has(traceKey)) {
      existing.traceKeys.add(traceKey)
      if (!existing.explicitDetailCount) existing.detailCount += 1
      existing.amountWithTax += lineAmount
    }
    existing.explicitDetailCount = Math.max(existing.explicitDetailCount, explicitDetailCount)
    existing.detailCount = Math.max(
      existing.detailCount,
      existing.explicitDetailCount,
      existing.traceKeys.size
    )
    if (occurredAt > existing.occurredAt) {
      existing.occurredAt = occurredAt
      existing.statusLabel = statusLabel
    }
  })
  return Array.from(grouped.values())
    .map(({ traceKeys, explicitDetailCount, ...item }) => item)
    .sort((left, right) => String(right.occurredAt).localeCompare(String(left.occurredAt)))
}

function taskKey(task = {}) {
  return firstText(task.id, task.taskId, task.task_id, statementId(task), JSON.stringify(task))
}

function taskSubmitting(task = {}) {
  return Boolean(submittingState.value[taskKey(task)])
}

function setTaskSubmitting(task = {}, value = false) {
  const key = taskKey(task)
  if (!key) return
  const next = { ...submittingState.value }
  if (value) next[key] = true
  else delete next[key]
  submittingState.value = next
}

function taskDetailLoading(task = {}) {
  return Boolean(detailLoading.value && taskKey(activeTask.value) === taskKey(task))
}

function taskBusy(task = {}) {
  return taskDetailLoading(task) || taskSubmitting(task)
}

function taskViewCode(task = {}) {
  const payload = record(task.payload)
  return firstText(payload.viewCode, payload.view_code)
}

function taskStatementStatus(task = {}) {
  const payload = record(task.payload)
  const statement = statementOf(task)
  return firstText(statement.status, payload.status).toLowerCase()
}

function isProgressTask(task = {}) {
  const status = taskStatementStatus(task)
  return taskViewCode(task) === 'reconcile_external_progress'
    || Boolean(status && status !== 'internal_confirmed')
}

function isArchivedTask(task = {}) {
  return taskViewCode(task) === 'reconcile_archive'
}

function statementOf(task = {}) {
  const payload = record(task.payload)
  return normalizeStatement(record(task.statement || payload.statement || task.data?.statement))
}

function statementId(task = {}) {
  const payload = record(task.payload)
  const statement = record(task.statement || payload.statement || task.data?.statement)
  return firstText(task.statementId, task.statement_id, payload.statementId, payload.statement_id, statement.id, statement.statementId)
}

function workflowTaskId(task = {}) {
  const payload = record(task.payload)
  const workflow = record(payload.workflow)
  return firstText(
    workflow.taskId,
    workflow.task_id,
    payload.taskId,
    payload.task_id
  )
}

function statementNo(value = {}) {
  const statement = value.payload ? statementOf(value) : value
  return firstText(statement.statementNo, statement.statement_no, '-')
}

function statementMonth(value = {}) {
  const statement = value.payload ? statementOf(value) : value
  return firstText(statement.statementMonth, statement.statement_month, '-')
}

function statementPartner(value = {}) {
  const statement = value.payload ? statementOf(value) : value
  return firstText(statement.partnerName, statement.partner_name, statement.processorName, statement.processor_name, '-')
}

function statementDetailCount(task = {}) {
  const statement = statementOf(task)
  return Number(statement.ledgerCount ?? statement.ledger_count ?? 0)
}

function taskTitle(task = {}) {
  return firstText(task.title, `加工方对账确认：${statementNo(task)}`)
}

function taskBusinessTitle(task = {}) {
  if (isProgressTask(task)) {
    return firstText(task.subtitle, '对账单位对账 · 外部有异议，可随时预览最新处理结果。')
  }
  const statement = statementOf(task)
  const current = firstText(statement.businessTitle, statement.business_title)
  if (current && current !== '对账单位对账') return current
  const month = statementMonth(statement).replace(/^\d{4}-/, '').replace(/^0/, '')
  return `${statementPartner(statement)}${month === '-' ? '' : `${month}月`}${bizTypeLabel(statement.bizType)}对账`
}

function normalizeStatement(item = {}) {
  return {
    ...item,
    id: item.id ?? item.statementId ?? item.statement_id,
    statementNo: item.statementNo ?? item.statement_no,
    statementMonth: item.statementMonth ?? item.statement_month,
    bizType: item.bizType ?? item.biz_type,
    partnerName: item.partnerName ?? item.partner_name ?? item.processorName ?? item.processor_name,
    ledgerCount: item.ledgerCount ?? item.ledger_count,
    amountWithTax: item.amountWithTax ?? item.amount_with_tax,
    adjustmentAmount: item.adjustmentAmount ?? item.adjustment_amount,
    roundingAmount: item.roundingAmount ?? item.rounding_amount,
    invoiceAmount: item.invoiceAmount ?? item.invoice_amount
  }
}

function normalizeDetail(item = {}) {
  return {
    ...item,
    id: item.id ?? item.detailId ?? item.detail_id,
    ledgerId: item.ledgerId ?? item.ledger_id,
    ledgerNo: item.ledgerNo ?? item.ledger_no,
    moldNo: item.moldNo ?? item.mold_no,
    assemblyNo: item.assemblyNo ?? item.assembly_no,
    partNo: item.partNo ?? item.part_no,
    partName: item.partName ?? item.part_name,
    operationName: item.operationName ?? item.operation_name ?? item.processName ?? item.process_name,
    purchaseType: item.purchaseType ?? item.purchase_type,
    purchaseRequestNo: item.purchaseRequestNo ?? item.purchase_request_no,
    purchaseOrderNo: item.purchaseOrderNo ?? item.purchase_order_no,
    outsourceOrderNo: item.outsourceOrderNo ?? item.outsource_order_no,
    deliveryNo: item.deliveryNo ?? item.delivery_no,
    inboundNo: item.inboundNo ?? item.inbound_no,
    inspectionNo: item.inspectionNo ?? item.inspection_no,
    returnNo: item.returnNo ?? item.return_no,
    amountWithTax: item.amountWithTax ?? item.amount_with_tax
  }
}

function bizTypeLabel(value) {
  const labels = { part_outsource: '零件委外', process_outsource: '工序委外', outsource: '委外' }
  const values = Array.from(new Set(firstText(value).split(/[,，、|/]+/).map((item) => item.trim()).filter(Boolean)))
  return values.length ? values.map((item) => labels[item] || item).join('、') : '-'
}

function money(value) {
  const number = Number(value ?? 0)
  return Number.isFinite(number) ? number.toFixed(2) : firstText(value, '0.00')
}

function numericValue(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function hasNumericValue(value) {
  return value !== undefined && value !== null && text(value) !== '' && Number.isFinite(Number(value))
}

function signedMoney(value) {
  const number = numericValue(value)
  if (number > 0) return `+¥${money(number)}`
  if (number < 0) return `-¥${money(Math.abs(number))}`
  return '¥0.00'
}

function statementPriceChange(statement = {}) {
  return -numericValue(statement.adjustmentAmount ?? statement.adjustment_amount)
}

function hasStatementPriceAdjustment(statement = {}) {
  return Math.abs(statementPriceChange(statement)) > 0.000001
}

function statementRoundingChange(statement = {}) {
  const explicit = statement.roundingAmount ?? statement.rounding_amount
  if (hasNumericValue(explicit) && Math.abs(Number(explicit)) > 0.000001) {
    return -Math.abs(Number(explicit))
  }
  const amount = numericValue(statement.amountWithTax ?? statement.amount_with_tax)
  const adjustment = numericValue(statement.adjustmentAmount ?? statement.adjustment_amount)
  const invoice = statement.invoiceAmount ?? statement.invoice_amount
  if (!hasNumericValue(invoice)) return 0
  return Number(invoice) - (amount - adjustment)
}

function statementSettlementAmount(statement = {}) {
  const invoice = statement.invoiceAmount ?? statement.invoice_amount
  if (hasNumericValue(invoice)) return Number(invoice)
  const amount = numericValue(statement.amountWithTax ?? statement.amount_with_tax)
  const adjustment = numericValue(statement.adjustmentAmount ?? statement.adjustment_amount)
  return amount - adjustment + statementRoundingChange(statement)
}

function disputeStatusLabel(dispute = {}) {
  return reconcileDisputeStatusLabel(dispute)
}

function disputeDetailItems(dispute = {}) {
  return list(dispute.detailItems || dispute.detail_items)
}

function wholeDraftComparison(task = {}) {
  return reconcileWholeDraftComparison(statementOf(task), wholeAmount.value)
}

function progressStatusLabel(value) {
  const labels = {
    approved: '已通过',
    completed: '已完成',
    pending: '待处理',
    waiting: '未开始',
    not_started: '未开始',
    rejected: '已退回'
  }
  return labels[firstText(value).toLowerCase()] || firstText(value, '-')
}

function progressStepTone(step = {}) {
  const status = firstText(step.status).toLowerCase()
  if (['approved', 'completed'].includes(status)) return 'done'
  if (status === 'pending') return 'current'
  if (status === 'rejected') return 'rejected'
  return 'waiting'
}

function progressStepOperator(step = {}) {
  const names = list(step.approverNames ?? step.approver_names)
  return firstText(step.operatorName, step.operator_name, names.join('、'), '待处理人未指定')
}

function progressTime(value) {
  const next = firstText(value)
  if (!next) return '时间未记录'
  return next.replace('T', ' ').replace(/Z$/, '').slice(0, 16)
}

function partLabel(detail = {}) {
  return [firstText(detail.partNo, detail.part_no), firstText(detail.partName, detail.part_name)].filter(Boolean).join(' / ') || '-'
}

function processLabel(detail = {}) {
  const type = firstText(detail.purchaseType, detail.purchase_type, activeStatement.value.bizType).toLowerCase()
  if (type !== 'process_outsource') return '工序 —'
  return `工序 ${firstText(detail.operationName, detail.operation_name, detail.processName, detail.process_name, '-')}`
}

function quantityText(detail = {}) {
  return `${firstText(detail.quantity, '0')}${firstText(detail.unit)}`
}

function moldAssembly(detail = {}) {
  return [firstText(detail.moldNo, detail.mold_no), firstText(detail.assemblyNo, detail.assembly_no)].filter(Boolean).join(' / ') || '-'
}

function detailAdjustments(detail = {}) {
  const ledgerId = firstText(detail.ledgerId, detail.ledger_id)
  return adjustments.value.filter((item) => firstText(item.ledgerId, item.ledger_id) === ledgerId)
}

function priceAdjustmentInfo(detail = {}) {
  const rows = detailAdjustments(detail)
  if (!rows.length) return null
  const lastWithFinal = [...rows].reverse().find((item) => hasNumericValue(item.finalAmount ?? item.final_amount))
  const firstWithOriginal = rows.find((item) => hasNumericValue(item.originalAmount ?? item.original_amount))
  const originalAmount = numericValue(
    firstWithOriginal?.originalAmount ?? firstWithOriginal?.original_amount,
    numericValue(detail.amountWithTax ?? detail.amount_with_tax)
  )
  const adjustmentContribution = -rows.reduce((sum, item) => sum + numericValue(item.amount), 0)
  const finalAmount = hasNumericValue(lastWithFinal?.finalAmount ?? lastWithFinal?.final_amount)
    ? Number(lastWithFinal.finalAmount ?? lastWithFinal.final_amount)
    : originalAmount + adjustmentContribution
  const reason = rows
    .map((item) => firstText(item.reason, item.label))
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index)
    .join('；')
  return {
    originalAmount,
    finalAmount,
    changeAmount: finalAmount - originalAmount,
    reason,
    referenceNo: firstText(...rows.map((item) => item.referenceNo ?? item.reference_no))
  }
}

function hasPriceAdjustment(detail = {}) {
  return Boolean(priceAdjustmentInfo(detail))
}

function detailSettlementAmount(detail = {}) {
  return priceAdjustmentInfo(detail)?.finalAmount ?? numericValue(detail.amountWithTax ?? detail.amount_with_tax)
}

function adjustmentText(detail = {}) {
  const draft = lineDraftFor(detail)
  if (draft) return draft.requestedAdjustmentAmount === undefined ? '有异议' : `异议后 ¥${money(draft.requestedAdjustmentAmount)}`
  const amount = detailAdjustments(detail).reduce((sum, item) => sum + Number(item.amount || 0), 0)
  if (!amount) return '—'
  return amount > 0 ? `-¥${money(amount)}` : `+¥${money(Math.abs(amount))}`
}

function lineDraftFor(detail = {}) {
  const id = firstText(detail.id, detail.detailId, detail.detail_id)
  return lineDrafts.value.find((item) => firstText(item.detailId) === id) || null
}

function lineDisputeComparison(detail = {}) {
  return reconcileDisputeLineComparison(disputeContext.value, detail)
}

function lineDisputeFor(detail = {}) {
  return lineDraftFor(detail) || lineDisputeComparison(detail)?.item || null
}

function lineDisputeIsDraft(detail = {}) {
  return Boolean(lineDraftFor(detail))
}

function lineDisputeHasAmount(detail = {}) {
  const draft = lineDraftFor(detail)
  if (draft) return hasNumericValue(draft.requestedAdjustmentAmount)
  return Boolean(lineDisputeComparison(detail)?.hasAmount)
}

function lineDisputeOriginalAmount(detail = {}) {
  const draft = lineDraftFor(detail)
  if (draft) return detailSettlementAmount(detail)
  return lineDisputeComparison(detail)?.originalAmount
}

function lineDisputeProposedAmount(detail = {}) {
  const draft = lineDraftFor(detail)
  if (draft) return draft.requestedAdjustmentAmount
  return lineDisputeComparison(detail)?.proposedAmount
}

function lineDisputeEffectiveAmount(detail = {}) {
  if (lineDraftFor(detail)) return detailSettlementAmount(detail)
  return lineDisputeComparison(detail)?.effectiveAmount
}

function lineDisputeDifferenceAmount(detail = {}) {
  const original = Number(lineDisputeOriginalAmount(detail))
  const proposed = Number(lineDisputeProposedAmount(detail))
  return Number.isFinite(original) && Number.isFinite(proposed) ? proposed - original : 0
}

function lineDisputeStatus(detail = {}) {
  return lineDisputeComparison(detail)?.statusLabel || disputeStatusLabel(latestDispute.value || {})
}

function lineDisputeReason(detail = {}) {
  return firstText(lineDraftFor(detail)?.reason, lineDisputeComparison(detail)?.reason)
}

function draftCount(task = {}) {
  return taskKey(task) === taskKey(activeTask.value) ? lineDrafts.value.length : 0
}

function changeArchiveMonth(event) {
  const index = Number(event?.detail?.value || 0)
  archiveMonth.value = index > 0 ? archiveMonthOptions.value[index] : ''
}

async function loadArchivedReconcileRecords() {
  archiveLoading.value = true
  try {
    const res = await processorAiConversationApi.listArchivedReconcileTraces()
    if (Number(res?.code) !== API_CODE_SUCCESS) {
      throw new Error(res?.message || '读取已归档对账失败')
    }
    archiveRecords.value = normalizeArchivedReconcileRecords(res.data)
    if (
      archiveMonth.value
      && !archiveRecords.value.some((item) => item.statementMonth === archiveMonth.value)
    ) {
      archiveMonth.value = ''
    }
  } catch (error) {
    archiveRecords.value = []
    uni.showToast({ title: error?.message || '读取已归档对账失败', icon: 'none' })
  } finally {
    archiveLoading.value = false
  }
}

async function openArchivedPreview(item = {}) {
  if (!firstText(item.statementId)) {
    uni.showToast({ title: '当前归档记录缺少对账单标识', icon: 'none' })
    return
  }
  await openPreview({
    id: `reconcile:archive:processor:${item.statementId}`,
    title: `已归档对账：${item.statementNo || item.statementId}`,
    payload: {
      viewCode: 'reconcile_archive',
      statement: {
        ...item,
        id: item.statementId,
        archiveStatus: 'archived'
      }
    }
  })
}

async function loadDetail(task = {}) {
  const id = statementId(task)
  if (!id) throw new Error('当前待办缺少对账单标识')
  detailLoading.value = true
  try {
    const res = await processorAiConversationApi.getReconcileStatement(id)
    if (Number(res?.code) !== API_CODE_SUCCESS) throw new Error(res?.message || '加载对账单详情失败')
    const payload = res.data || {}
    activeStatement.value = normalizeStatement(payload.statement || statementOf(task))
    activeDetails.value = list(payload.details).map(normalizeDetail)
    adjustments.value = list(payload.adjustmentBreakdown || payload.adjustment_breakdown)
    exceptions.value = list(payload.exceptions || payload.exceptionGroups || payload.exception_groups)
    disputes.value = list(payload.disputes)
    approvalSteps.value = list(payload.approvalSteps || payload.approval_steps)
  } finally {
    detailLoading.value = false
  }
}

async function openPreview(task = {}) {
  if (taskKey(task) !== taskKey(activeTask.value)) lineDrafts.value = []
  activeTask.value = task
  previewPopup.value?.open?.('bottom')
  try {
    await loadDetail(task)
  } catch (error) {
    uni.showToast({ title: error?.message || '加载对账单详情失败', icon: 'none' })
  }
}

function closePreview() {
  previewPopup.value?.close?.()
}

function openWholeDispute(task = {}) {
  if (isProgressTask(task) || isArchivedTask(task)) {
    uni.showToast({ title: '采购方正在处理异议，当前仅可预览进度', icon: 'none' })
    return
  }
  if (taskKey(task) !== taskKey(activeTask.value)) lineDrafts.value = []
  activeTask.value = task
  disputeTaskKey.value = taskKey(task)
  wholeAmount.value = ''
  wholeReason.value = ''
}

function closeWholeDispute() {
  disputeTaskKey.value = ''
  wholeAmount.value = ''
  wholeReason.value = ''
}

async function confirmTask(task = {}) {
  if (isProgressTask(task) || isArchivedTask(task)) {
    uni.showToast({ title: isArchivedTask(task) ? '已归档对账单仅可查看' : '采购方正在处理异议，当前仅可预览进度', icon: 'none' })
    return
  }
  if (draftCount(task)) {
    uni.showToast({ title: '已有明细异议，请提交或移除后再确认', icon: 'none' })
    return
  }
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: '确认对账',
      content: `确认对账单 ${statementNo(task)} 无异议？确认后将自动归档。`,
      confirmText: '确认对账',
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false)
    })
  })
  if (!confirmed) return
  await submitAction(task, 'confirm', { detailIds: [], detailItems: [] })
}

async function confirmActiveTask() {
  if (taskKey(activeTask.value)) await confirmTask(activeTask.value)
}

async function submitActiveDispute() {
  if (taskKey(activeTask.value)) await submitDispute(activeTask.value)
}

async function submitDispute(task = {}) {
  if (isProgressTask(task) || isArchivedTask(task)) {
    uni.showToast({ title: isArchivedTask(task) ? '已归档对账单仅可查看' : '采购方正在处理异议，当前仅可预览进度', icon: 'none' })
    return
  }
  const reason = text(wholeReason.value)
  if (!reason && !lineDrafts.value.some((item) => text(item.reason))) {
    uni.showToast({ title: '请填写整单原因或加入单条异议', icon: 'none' })
    return
  }
  const amountText = text(wholeAmount.value)
  let formalPayload
  try {
    formalPayload = reconcileExternalDisputePayload(
      reason,
      amountText,
      lineDrafts.value
    )
  } catch (error) {
    uni.showToast({ title: error.message, icon: 'none' })
    return
  }
  await submitAction(task, 'dispute', formalPayload)
}

async function submitAction(task, action, payload) {
  const id = statementId(task)
  if (!id || taskSubmitting(task)) return
  const previousDisputeId = Number(latestDispute.value?.id || 0)
  setTaskSubmitting(task, true)
  try {
    const continuationRes = await processorAiConversationApi.getReconcileContinuation(
      id,
      workflowTaskId(task) || undefined
    )
    if (Number(continuationRes?.code) !== API_CODE_SUCCESS) {
      throw new Error(continuationRes?.message || '读取对账续办状态失败')
    }
    const continuation = record(continuationRes.data?.data || continuationRes.data)
    const businessRevision = Number(continuation.businessRevision ?? continuation.business_revision)
    if (!Number.isInteger(businessRevision) || businessRevision <= 0) {
      throw new Error('当前对账单缺少有效业务版本，请刷新后重试')
    }
    const finalPayload = {
      ...payload,
      businessRevision
    }
    let disputeFingerprint = ''
    if (action === 'dispute') {
      disputeFingerprint = reconcileExternalDisputeFingerprint(payload)
      const idempotencyKey = disputeIdempotencyKeys.get(disputeFingerprint)
        || createReconcileDisputeIdempotencyKey('processor-reconcile-dispute')
      disputeIdempotencyKeys.set(disputeFingerprint, idempotencyKey)
      finalPayload.idempotencyKey = idempotencyKey
    }
    const res = await processorAiConversationApi.submitReconcileExternalAction(
      id,
      action,
      finalPayload
    )
    if (Number(res?.code) !== API_CODE_SUCCESS) throw new Error(res?.message || '提交失败')
    const submittedDisputeId = Number(
      res?.data?.disputeId
      ?? res?.data?.dispute_id
      ?? res?.data?.data?.disputeId
      ?? res?.data?.data?.dispute_id
      ?? 0
    )
    await verifySubmittedAction(id, action, {
      submittedDisputeId,
      previousDisputeId
    })
    if (disputeFingerprint) disputeIdempotencyKeys.delete(disputeFingerprint)
    lineDrafts.value = []
    closeWholeDispute()
    closePreview()
    uni.showToast({ title: action === 'confirm' ? '对账已确认' : '异议已提交', icon: 'success' })
    emit('refresh')
  } catch (error) {
    uni.showToast({ title: error?.message || '提交失败', icon: 'none' })
  } finally {
    setTaskSubmitting(task)
  }
}

async function verifySubmittedAction(statementIdValue, action, {
  submittedDisputeId = 0,
  previousDisputeId = 0
} = {}) {
  let lastStatus = ''
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 250))
    const res = await processorAiConversationApi.getReconcileStatement(statementIdValue)
    if (Number(res?.code) !== API_CODE_SUCCESS) continue
    const payload = res.data || {}
    const statement = record(payload.statement)
    const persistedDisputes = list(payload.disputes)
    lastStatus = firstText(statement.status).toLowerCase()
    const confirmed = ['external_confirmed', 'confirmed', 'archived'].includes(lastStatus)
    const submittedDisputePersisted = isSubmittedReconcileDisputePersisted(
      persistedDisputes,
      submittedDisputeId,
      previousDisputeId
    )
    const disputed = ['supplier_disputed', 'dispute_processing'].includes(lastStatus)
      && submittedDisputePersisted
    if ((action === 'confirm' && confirmed) || (action === 'dispute' && disputed)) return
  }
  throw new Error(action === 'confirm'
    ? `服务器尚未确认对账结果${lastStatus ? `（当前状态：${lastStatus}）` : ''}，请刷新后重试`
    : `服务器尚未保存异议${lastStatus ? `（当前状态：${lastStatus}）` : ''}，草稿已保留，请重试提交`)
}

async function downloadStatement() {
  if (!activeStatement.value.id) return
  try {
    const result = await processorAiConversationApi.downloadReconcileStatement(activeStatement.value.id)
    if (result?.tempFilePath && typeof uni.openDocument === 'function') {
      uni.openDocument({ filePath: result.tempFilePath, fileType: 'xlsx', showMenu: true })
    }
  } catch (error) {
    uni.showToast({ title: error?.message || '下载对账单失败', icon: 'none' })
  }
}

function buildChain(detail, rawNodes) {
  return buildReconcileDocumentChain(
    detail,
    rawNodes,
    reconcileDocumentChainExceptions({ exceptions: exceptions.value }, detail)
  )
}

async function openChain(detail = {}) {
  if (!activeStatement.value.id || !detail.id) return
  activeChainDetail.value = detail
  chainNodes.value = []
  chainPopup.value?.open?.('bottom')
  chainLoading.value = true
  try {
    const res = await processorAiConversationApi.getReconcileDocumentChain(activeStatement.value.id, detail.id)
    if (Number(res?.code) !== API_CODE_SUCCESS) throw new Error(res?.message || '加载单据链失败')
    const payload = res.data || {}
    activeChainDetail.value = { ...detail, ...normalizeDetail(payload.detail || {}) }
    const rawNodes = list(payload.nodes || payload.chain?.nodes || payload.items || payload)
    chainNodes.value = buildChain(activeChainDetail.value, rawNodes)
    loadLineDraft()
  } catch (error) {
    uni.showToast({ title: error?.message || '加载单据链失败', icon: 'none' })
  } finally {
    chainLoading.value = false
  }
}

function chainTime(value) {
  const next = firstText(value)
  if (!next) return '时间未记录'
  return next.replace('T', ' ').replace(/Z$/, '').slice(0, 16)
}

function loadLineDraft() {
  const draft = lineDraftFor(activeChainDetail.value)
  lineAmount.value = draft?.requestedAdjustmentAmount === undefined ? '' : String(draft.requestedAdjustmentAmount)
  lineReason.value = firstText(draft?.reason)
  lineAttachments.value = list(draft?.attachments)
}

function saveLineDraft() {
  const detailId = Number(activeChainDetail.value.id)
  if (!Number.isFinite(detailId) || detailId <= 0) {
    uni.showToast({ title: '当前明细缺少业务编号', icon: 'none' })
    return
  }
  const amountText = text(lineAmount.value)
  const amount = amountText ? Number(amountText) : undefined
  if (amountText && !Number.isFinite(amount)) {
    uni.showToast({ title: '异议后金额格式不正确', icon: 'none' })
    return
  }
  const reason = text(lineReason.value)
  if (!reason) {
    uni.showToast({ title: '请填写单条异议说明', icon: 'none' })
    return
  }
  lineDrafts.value = [
    ...lineDrafts.value.filter((item) => Number(item.detailId) !== detailId),
    { detailId, requestedAdjustmentAmount: amount, reason, attachments: lineAttachments.value.slice() }
  ]
  disputeTaskKey.value = taskKey(activeTask.value)
  chainPopup.value?.close?.()
  uni.showToast({ title: '已暂存本条异议，请点击“提交异议”同步网页端', icon: 'none', duration: 2600 })
}

function removeLineDraft() {
  const detailId = Number(activeChainDetail.value.id)
  lineDrafts.value = lineDrafts.value.filter((item) => Number(item.detailId) !== detailId)
  loadLineDraft()
}

function removeAttachment(index) {
  lineAttachments.value = lineAttachments.value.filter((item, itemIndex) => itemIndex !== index)
}

async function chooseAttachments() {
  const remaining = 5 - lineAttachments.value.length
  if (remaining <= 0) {
    uni.showToast({ title: '每次异议最多上传 5 个附件', icon: 'none' })
    return
  }
  if (typeof uni.chooseFile !== 'function') {
    uni.showToast({ title: '当前环境不支持附件选择', icon: 'none' })
    return
  }
  const selected = await new Promise((resolve) => {
    uni.chooseFile({
      count: remaining,
      extension: ['png', 'jpg', 'jpeg', 'gif', 'pdf', 'doc', 'docx', 'xls', 'xlsx', 'txt', 'zip'],
      success: (result) => resolve(list(result.tempFiles)),
      fail: () => resolve([])
    })
  })
  attachmentUploading.value = true
  try {
    for (const file of selected) {
      const size = Number(file.size || 0)
      if (size > 5 * 1024 * 1024) throw new Error(`附件 ${firstText(file.name, '文件')} 超过 5MB`)
      const filePath = firstText(file.path, file.tempFilePath)
      const name = firstText(file.name, filePath.split('/').pop(), '附件')
      const res = await processorAiConversationApi.uploadReconcileAttachment(filePath, name)
      if (Number(res?.code) !== API_CODE_SUCCESS) throw new Error(res?.message || '附件上传失败')
      lineAttachments.value.push({ name, url: res.data.url, contentType: firstText(file.type), size })
    }
  } catch (error) {
    uni.showToast({ title: error?.message || '附件上传失败', icon: 'none' })
  } finally {
    attachmentUploading.value = false
  }
}

onMounted(() => {
  void loadArchivedReconcileRecords()
})

</script>

<style scoped>
.external-reconcile-stack{display:grid;gap:18rpx;margin:0 0 22rpx}
.external-reconcile-panel{margin:0 0 22rpx;border:1rpx solid #b9d4cd;border-radius:14rpx;background:#fff;overflow:hidden}
.external-reconcile-stack>.external-reconcile-panel{margin:0}
.external-reconcile-archive{overflow:hidden;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff}.archive-head{padding:16rpx;display:flex;align-items:center;gap:9rpx}.archive-head>view{min-width:0;flex:1;display:grid;gap:4rpx}.archive-head>view text:first-child{color:#0f172a;font-size:24rpx;font-weight:900}.archive-head>view text:last-child{color:#64748b;font-size:19rpx;line-height:1.4}.archive-head button,.archive-card>button{width:auto;min-height:52rpx;margin:0;padding:0 13rpx;border:1rpx solid #d6e1ee;border-radius:9rpx;background:#fff;color:#334155;font-size:19rpx;font-weight:800}.archive-head button[disabled],.archive-card>button[disabled]{opacity:.5}.archive-body{padding:0 14rpx 14rpx;border-top:1rpx solid #e2e8f0;display:grid;gap:12rpx}.archive-month-picker{padding:13rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#f8fafc;display:flex;align-items:center;justify-content:space-between}.archive-month-picker>view{display:grid;gap:3rpx}.archive-month-picker text:first-child{color:#64748b;font-size:18rpx}.archive-month-picker text:last-child{color:#0f172a;font-size:21rpx;font-weight:900}.archive-empty{padding:18rpx;border:1rpx dashed #cbd5e1;border-radius:10rpx;background:#f8fafc;color:#64748b;font-size:20rpx;text-align:center}.archive-list{display:grid;gap:10rpx}.archive-card{padding:14rpx;border:1rpx solid #dbe4ef;border-radius:11rpx;background:#fff;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10rpx}.archive-card>view:first-child{min-width:0;display:grid;gap:5rpx}.archive-card>view:first-child text:first-child{overflow:hidden;color:#0f172a;font-size:22rpx;font-weight:900;text-overflow:ellipsis;white-space:nowrap}.archive-card>view:first-child text:last-child{color:#64748b;font-size:18rpx}.archive-card>view:nth-child(2){grid-column:1/-1;display:flex;flex-wrap:wrap;gap:7rpx}.archive-card>view:nth-child(2) text{padding:3rpx 8rpx;border-radius:999rpx;background:#f1f5f9;color:#475569;font-size:17rpx}.archive-card>button{grid-column:1/-1;justify-self:end;border-color:#93c5fd;background:#eff6ff;color:#1d4ed8}
.group-head{padding:18rpx;display:flex;align-items:center;gap:12rpx;background:#f1f7f5}
.group-icon{width:54rpx;height:54rpx;border-radius:12rpx;background:#e2f1ec;display:flex;align-items:center;justify-content:center}
.group-copy{flex:1;min-width:0;display:grid;gap:4rpx}.group-copy text:first-child{color:#0f172a;font-size:25rpx;font-weight:900}.group-copy text:last-child{color:#64748b;font-size:20rpx}
.task-list{padding:14rpx;display:grid;gap:12rpx}.task-card{padding:16rpx;border:1rpx solid #b9d4cd;border-radius:12rpx;display:grid;gap:12rpx}
.task-head{display:flex;align-items:flex-start;gap:12rpx}.task-head>view{flex:1;min-width:0;display:grid;gap:5rpx}.task-head>view text:first-child{color:#0f172a;font-size:24rpx;font-weight:900}.task-head>view text:last-child{color:#64748b;font-size:20rpx;line-height:1.4}.task-head>text{padding:5rpx 10rpx;border-radius:999rpx;background:#ecfdf5;color:#047857;font-size:18rpx;font-weight:900}.task-head>text.progress{background:#eff6ff;color:#2563eb}
.task-meta{display:flex;flex-wrap:wrap;gap:8rpx}.task-meta text{padding:4rpx 9rpx;border:1rpx solid #dbe4ef;border-radius:999rpx;color:#475569;font-size:19rpx}.task-meta .task-adjustment-chip{border-color:#fecaca;background:#fff1f2;color:#be123c;font-weight:900}.task-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8rpx}
.task-actions button,.whole-actions button{height:58rpx;min-height:58rpx;margin:0;padding:0 6rpx;border:1rpx solid #9fc5bb;border-radius:9rpx;background:#fff;color:#2f6f5f;font-size:20rpx;font-weight:900}.task-actions button:nth-child(2),.whole-actions button:last-child{background:#2f6f5f;color:#fff}.task-actions button:last-child{border-color:#f59e0b;color:#b45309;background:#fff}.task-actions button[disabled]{border-color:#dbe4ef;background:#eef2f7;color:#94a3b8}
.task-actions.progress-only{grid-template-columns:1fr}.task-actions.progress-only button{border-color:#2f6f5f;background:#2f6f5f;color:#fff}.progress-notice{padding:11rpx 13rpx;border-radius:9rpx;background:#f1f5f9;color:#475569;font-size:19rpx;line-height:1.45}
.draft-notice{padding:10rpx 12rpx;border-radius:9rpx;background:#fff7ed;color:#b45309;font-size:20rpx}.whole-dispute{padding:14rpx;border:1rpx solid #fed7aa;border-radius:10rpx;background:#fffaf5;display:grid;gap:12rpx}.whole-dispute>view:not(.whole-actions){display:grid;gap:7rpx}.whole-dispute text{color:#475569;font-size:20rpx;font-weight:800}.whole-dispute input,.whole-dispute textarea,.line-dispute input,.line-dispute textarea{width:100%;padding:12rpx;border:1rpx solid #dbe4ef;border-radius:9rpx;background:#fff;color:#0f172a;font-size:21rpx;box-sizing:border-box}.whole-dispute input,.line-dispute input{height:62rpx}.whole-dispute textarea,.line-dispute textarea{height:118rpx}.whole-actions{display:grid;grid-template-columns:1fr 1fr;gap:9rpx}
.whole-dispute>.whole-amount-preview{padding:11rpx;border:2rpx solid #ef4444;border-radius:9rpx;background:#fff1f2;grid-template-columns:repeat(3,minmax(0,1fr));gap:8rpx}.whole-amount-preview>view{min-width:0;padding:8rpx;border:1rpx solid #fecaca;border-radius:7rpx;background:#fff;display:grid;gap:3rpx}.whole-amount-preview>view text:first-child{color:#64748b;font-size:17rpx}.whole-amount-preview>view text:last-child{color:#b91c1c;font-size:19rpx;font-weight:900;word-break:break-all}.whole-amount-preview>text{grid-column:1/-1;color:#991b1b;font-size:18rpx;line-height:1.45}
.preview-dialog{width:100vw;height:88vh;max-height:88vh;background:#f8fafc;border-radius:18rpx 18rpx 0 0;display:flex;flex-direction:column;overflow:hidden}.chain-dialog{width:100vw;height:74vh;max-height:74vh;background:#f8fafc;border-radius:18rpx 18rpx 0 0;display:flex;flex-direction:column;overflow:hidden}
.dialog-head{padding:18rpx 20rpx;border-bottom:1rpx solid #dbe4ef;background:#fff;display:flex;align-items:center;gap:12rpx}.dialog-head>view{flex:1;display:grid;gap:4rpx}.dialog-head>view text:first-child{color:#0f172a;font-size:27rpx;font-weight:900}.dialog-head>view text:last-child{color:#64748b;font-size:20rpx}.dialog-head button{width:52rpx;height:52rpx;min-height:52rpx;margin:0;padding:0;border:0;background:transparent}
.preview-scroll,.chain-scroll{flex:1 1 0;min-height:0;height:0}.loading-state{margin:18rpx;padding:18rpx;border:1rpx dashed #cbd5e1;border-radius:10rpx;color:#64748b;font-size:21rpx;text-align:center}.section{margin:16rpx;padding:16rpx;border:1rpx solid #dbe4ef;border-radius:12rpx;background:#fff;display:grid;gap:13rpx}.section-title{color:#0f172a;font-size:24rpx;font-weight:900}.section-head{display:flex;justify-content:space-between;align-items:center}.section-head>text:last-child{color:#64748b;font-size:19rpx}
.summary-grid{display:grid;grid-template-columns:1fr 1fr;gap:9rpx}.summary-grid>view{padding:11rpx;border:1rpx solid #dbe4ef;border-radius:9rpx;background:#f8fafc;display:grid;gap:4rpx}.summary-grid text:first-child{color:#64748b;font-size:18rpx}.summary-grid text:last-child{color:#0f172a;font-size:20rpx;font-weight:900}.summary-grid .settlement-total{border-color:#86b8ab;background:#edf7f4}.summary-grid .settlement-total text:last-child{color:#176b58}.statement-adjustment-notice{padding:13rpx;border:2rpx solid #ef4444;border-radius:10rpx;background:#fff1f2;display:grid;gap:5rpx}.statement-adjustment-notice text:first-child{color:#b91c1c;font-size:21rpx;font-weight:900}.statement-adjustment-notice text:last-child{color:#881337;font-size:19rpx;line-height:1.45}
.dispute-amount-comparison{padding:13rpx;border:2rpx solid #ef4444;border-radius:10rpx;background:#fff1f2;display:grid;gap:9rpx}.dispute-comparison-head{display:flex;align-items:center;justify-content:space-between;gap:9rpx}.dispute-comparison-head text:first-child{color:#991b1b;font-size:21rpx;font-weight:900}.dispute-comparison-head text:last-child{padding:4rpx 8rpx;border-radius:999rpx;background:#fee2e2;color:#b91c1c;font-size:17rpx;font-weight:900}.dispute-comparison-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7rpx}.dispute-comparison-grid>view{min-width:0;padding:9rpx;border:1rpx solid #fecaca;border-radius:8rpx;background:#fff;display:grid;gap:3rpx}.dispute-comparison-grid text:first-child{color:#64748b;font-size:16rpx}.dispute-comparison-grid text:last-child{color:#b91c1c;font-size:19rpx;font-weight:900;word-break:break-all}.dispute-amount-comparison>text{color:#7f1d1d;font-size:18rpx;line-height:1.45;white-space:pre-wrap}.dispute-amount-comparison>.dispute-decision{padding:8rpx;border-radius:8rpx;background:#fff;font-weight:900}.dispute-amount-comparison>.dispute-handle-result{font-weight:900}
.dispute-progress-section{border-color:#bfdbfe;background:#f8fbff}.dispute-summary{display:grid;grid-template-columns:1fr 1fr;gap:9rpx}.dispute-summary>view{padding:10rpx;border:1rpx solid #dbeafe;border-radius:9rpx;background:#fff;display:grid;gap:4rpx}.dispute-summary>view.full{grid-column:1/-1}.dispute-summary text:first-child{color:#64748b;font-size:18rpx}.dispute-summary text:last-child{color:#0f172a;font-size:20rpx;font-weight:800;line-height:1.4}.progress-step-list{display:grid;gap:9rpx}.progress-step{padding:11rpx 12rpx;border-left:5rpx solid #cbd5e1;border-radius:8rpx;background:#fff;display:grid;gap:4rpx}.progress-step>view{display:flex;justify-content:space-between;gap:10rpx}.progress-step>view text:first-child{color:#0f172a;font-size:20rpx;font-weight:900}.progress-step>view text:last-child,.progress-step>text{color:#64748b;font-size:18rpx}.progress-step.done{border-left-color:#22c55e}.progress-step.current{border-left-color:#2563eb;background:#eff6ff}.progress-step.current>view text:last-child{color:#2563eb;font-weight:900}.progress-step.rejected{border-left-color:#ef4444;background:#fff1f2}.progress-step.rejected>view text:last-child{color:#dc2626;font-weight:900}
.detail-row{padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;display:flex;gap:10rpx}.detail-row--adjusted,.detail-row--disputed{border:2rpx solid #ef4444;background:#fff1f2;box-shadow:0 0 0 2rpx rgba(239,68,68,.08)}.detail-main{flex:1;min-width:0;display:grid;gap:5rpx}.detail-main text:first-child{color:#0f172a;font-size:22rpx;font-weight:900}.detail-main text:nth-child(n+2){color:#64748b;font-size:19rpx;line-height:1.4}.detail-main .price-adjusted-tag,.detail-main .disputed-tag{width:max-content;padding:3rpx 9rpx;border-radius:999rpx;background:#dc2626;color:#fff!important;font-size:17rpx!important;font-weight:900}.price-adjustment-alert,.line-dispute-alert{margin-top:4rpx;padding:9rpx;border:1rpx solid #fca5a5;border-radius:8rpx;background:#fff;display:grid;gap:3rpx}.price-adjustment-alert text,.line-dispute-alert text{color:#991b1b!important;font-size:18rpx!important;line-height:1.4}.price-adjustment-alert text:first-child,.line-dispute-alert text:first-child{font-weight:900}.detail-side{flex:0 0 auto;display:grid;justify-items:end;align-content:start;gap:8rpx}.detail-side>text{color:#0f172a;font-size:21rpx;font-weight:900}.detail-side .original-money{color:#94a3b8;font-size:17rpx;font-weight:700;text-decoration:line-through}.detail-side .settlement-money{color:#b91c1c}.detail-side button{height:48rpx;min-height:48rpx;margin:0;padding:0 10rpx;border:1rpx solid #93c5fd;border-radius:8rpx;background:#eff6ff;color:#2563eb;font-size:18rpx;font-weight:900}.draft-tag{padding:3rpx 8rpx;border-radius:999rpx;background:#dc2626;color:#fff;font-size:17rpx}
.dialog-actions{padding:14rpx 18rpx calc(14rpx + env(safe-area-inset-bottom));border-top:1rpx solid #dbe4ef;background:#fff;display:grid;grid-template-columns:1fr 1fr;gap:10rpx}.dialog-actions.single{grid-template-columns:1fr}.dialog-actions button{height:68rpx;min-height:68rpx;margin:0;border:1rpx solid #2f6f5f;border-radius:10rpx;background:#fff;color:#2f6f5f;font-size:23rpx;font-weight:900}.dialog-actions button:last-child{background:#2f6f5f;color:#fff}.dialog-actions .submit-dispute-button{border-color:#dc2626;background:#dc2626;color:#fff}
.chain-summary{margin:16rpx;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9rpx}.chain-summary>view{padding:11rpx;border:1rpx solid #dbe4ef;border-radius:9rpx;background:#fff;min-width:0}.chain-summary text{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.chain-summary text:first-child{color:#64748b;font-size:18rpx}.chain-summary text:last-child{margin-top:4rpx;color:#0f172a;font-size:20rpx;font-weight:900}.chain-summary .chain-adjusted-value,.chain-summary .chain-settlement-value{border-color:#fca5a5;background:#fff1f2}.chain-summary .chain-adjusted-value text:last-child,.chain-summary .chain-settlement-value text:last-child{color:#b91c1c}.chain-price-alert{margin:0 16rpx 14rpx;padding:13rpx;border:2rpx solid #ef4444;border-radius:10rpx;background:#fff1f2;display:grid;gap:4rpx}.chain-price-alert text{color:#991b1b;font-size:19rpx;line-height:1.4}.chain-price-alert text:first-child{font-size:21rpx;font-weight:900}
.chain-summary--disputed{padding:10rpx;border:2rpx solid #ef4444;border-radius:11rpx;background:#fff1f2}.chain-summary--disputed>view:nth-child(n+3) text:last-child{color:#b91c1c}.chain-dispute-result{margin:0 16rpx 14rpx;padding:12rpx;border:2rpx solid #ef4444;border-radius:10rpx;background:#fff1f2;display:grid;gap:5rpx}.chain-dispute-result text{color:#7f1d1d;font-size:19rpx;line-height:1.45}.chain-dispute-result text:first-child{color:#991b1b;font-weight:900}
.chain-overview{margin:0 16rpx 14rpx;padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:grid;gap:5rpx}.chain-overview text:first-child{color:#0f172a;font-size:22rpx;font-weight:900}.chain-overview text:nth-child(2){color:#2f6f5f;font-size:19rpx}.chain-overview text:last-child{color:#64748b;font-size:18rpx}.chain-list{padding:0 16rpx 16rpx;display:grid;gap:10rpx}.chain-node{padding:14rpx;border:1rpx solid #dbe4ef;border-radius:10rpx;background:#fff;display:flex;gap:12rpx}.chain-node>text{width:40rpx;height:40rpx;border-radius:50%;background:#e9f5f1;color:#2f6f5f;display:flex;align-items:center;justify-content:center;font-size:19rpx;font-weight:900}.chain-node>view{flex:1;min-width:0;display:grid;gap:4rpx}.chain-node>view>view{display:flex;justify-content:space-between;gap:8rpx}.chain-node>view>view text:first-child{color:#0f172a;font-size:22rpx;font-weight:900}.chain-node>view>view text:last-child{color:#047857;font-size:17rpx}.chain-node>view>text{color:#475569;font-size:19rpx}.node-note{padding:7rpx;background:#fff7ed;color:#b45309!important}
.chain-node.tone-deduction>text{background:#fff8eb;color:#9a4c08}.chain-node.tone-exception>text{background:#f7f2ff;color:#6d28d9}
.line-dispute{margin:0 16rpx 18rpx;padding:15rpx;border:1rpx solid #fed7aa;border-radius:11rpx;background:#fffaf5;display:grid;gap:11rpx}.line-actions{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7rpx}.line-actions button{height:54rpx;min-height:54rpx;margin:0;padding:0 5rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#fff;color:#334155;font-size:18rpx;font-weight:900}.line-actions button:nth-child(2){border-color:#f59e0b;color:#b45309}.line-actions button:last-child{color:#dc2626}.attachments{display:grid;gap:7rpx}.attachments>view{padding:8rpx;border:1rpx solid #dbe4ef;border-radius:8rpx;background:#fff;display:flex;gap:8rpx;align-items:center}.attachments text{flex:1;min-width:0;color:#475569;font-size:18rpx;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.attachments button{height:40rpx;min-height:40rpx;margin:0;padding:0 8rpx;border:0;background:transparent;color:#dc2626;font-size:17rpx}
</style>
