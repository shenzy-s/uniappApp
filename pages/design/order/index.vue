<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="orderRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryOrders"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">设计订单</text>
              <text class="page-subtitle">同步设计管理设计订单，查看图纸导入后的采购流转状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || orderRows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索订单号/模具号"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ filterButtonText }}</text>
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">订单列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !orderRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无设计订单</text>
        <text class="empty-desc">请调整订单号、模具号或状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="order-list">
        <view v-for="(item, index) in orderRows" :key="orderKey(item, index)" class="order-card">
          <view class="order-head" @click="openDetail(item)">
            <view class="order-main">
              <text class="order-title">{{ displayText(item.orderNo) }}</text>
              <text class="order-subtitle">{{ displayText(item.moldNo) }} · {{ orderSourceLabel(item.sourceLabel) }}</text>
            </view>
            <view :class="statusClass(item.statusLabel)">
              <text>{{ orderStatusLabel(item.statusLabel) }}</text>
            </view>
          </view>

          <view class="metric-grid" @click="openDetail(item)">
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.itemCount, '0') }}</text>
              <text class="metric-label">物料数</text>
            </view>
            <view class="metric-item primary">
              <text class="metric-value">{{ displayText(item.amountDisplay) }}</text>
              <text class="metric-label">金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.purchaseOrderCount, '0') }}</text>
              <text class="metric-label">采购单</text>
            </view>
          </view>

          <view class="info-grid" @click="openDetail(item)">
            <view class="info-item">
              <text class="info-label">类型</text>
              <text class="info-value">{{ orderTypeLabel(item.typeLabel) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">来源</text>
              <text class="info-value">{{ orderSourceLabel(item.sourceLabel) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ formatTime(item.createdAt) }}</text>
            <view class="foot-actions">
              <button class="ghost-btn mini-btn" @click="openDetail(item)">查看</button>
              <button
                v-if="canRemoveOrder"
                class="danger-btn mini-btn"
                :disabled="removingRequestId === String(orderRequestId(item))"
                @click.stop="confirmRemoveOrder(item)"
              >
                {{ removingRequestId === String(orderRequestId(item)) ? '删除中' : '删除' }}
              </button>
            </view>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选设计订单</text>
            <text class="popup-subtitle">同步电脑端订单号、模具号和状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">订单状态</text>
          <uni-data-checkbox
            v-model="queryForm.status"
            mode="button"
            :localdata="statusOptions"
            selected-color="#2f7df6"
          />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ detailTitle }}</text>
            <text class="popup-subtitle">{{ detailSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view v-if="detailLoading" class="detail-loading">加载设计订单详情中...</view>
          <view v-else-if="detailLoadError" class="detail-load-error">
            <text>{{ detailLoadError }}</text>
            <button class="ghost-btn mini-btn" :disabled="detailLoading" @click="retryDetail">重新加载</button>
          </view>
          <template v-else>
            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">请购信息</text>
              </view>
              <view class="detail-grid">
                <view class="detail-item">
                  <text>设计员</text>
                  <text>{{ displayText(detail.designerName || detail.designerAccount) }}</text>
                </view>
                <view class="detail-item">
                  <text>提交日期</text>
                  <text>{{ formatDateOnly(detail.submitDate) }}</text>
                </view>
                <view class="detail-item">
                  <text>订单号</text>
                  <text>{{ displayText(detail.orderNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>当前状态</text>
                  <text>{{ orderStatusLabel(detail.currentStatusLabel) }}</text>
                </view>
                <view class="detail-item">
                  <text>模具号</text>
                  <text>{{ displayText(detail.moldNo) }}</text>
                </view>
                <view class="detail-item">
                  <text>订单类型</text>
                  <text>{{ displayText(detail.designOrderTypeLabel || orderTypeLabel(detail.typeLabel)) }}</text>
                </view>
                <view class="detail-item">
                  <text>交期</text>
                  <text>{{ formatDateOnly(detail.expectedDate) }}</text>
                </view>
                <view class="detail-item">
                  <text>请购原因</text>
                  <text>{{ displayText(detail.purchaseReasonLabel) }}</text>
                </view>
                <view class="detail-item">
                  <text>来源</text>
                  <text>{{ orderSourceLabel(detail.sourceLabel) }}</text>
                </view>
                <view class="detail-item">
                  <text>创建时间</text>
                  <text>{{ formatTime(detail.createdAt) }}</text>
                </view>
                <view class="detail-item">
                  <text>已转请购单</text>
                  <text>{{ displayText(detail.convertedRequestNo || detail.convertedRequestId) }}</text>
                </view>
              </view>

              <view v-if="hasText(detail.remark)" class="remark-box">
                <text class="remark-label">备注</text>
                <text>{{ detail.remark }}</text>
              </view>
              <view v-if="detail.abnormalFlag || hasText(detail.abnormalReason)" class="remark-box abnormal-remark">
                <text>{{ displayText(detail.abnormalReason, '存在异常标记') }}</text>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">采购流程进度</text>
                <text class="section-count">{{ orderStatusLabel(detail.currentStageLabel) }}</text>
              </view>
              <view v-if="!detail.nodes.length" class="mini-empty">暂无流程节点</view>
              <view v-else class="progress-list">
                <view v-for="node in detail.nodes" :key="node.code" :class="nodeClass(node)">
                  <text class="node-step">{{ node.status === 'completed' ? '✓' : node.step }}</text>
                  <view class="node-main">
                    <text>{{ displayText(node.label) }}</text>
                    <text>{{ displayText(node.hint || formatTime(node.finishedAt), '') }}</text>
                  </view>
                </view>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">审批状态</text>
              </view>
              <view class="approval-list">
                <view class="approval-row stage">
                  <text class="approval-label">业务阶段</text>
                  <text class="approval-value">{{ orderStatusLabel(detail.currentStageLabel || detail.currentStatusLabel) }}</text>
                </view>
                <view class="approval-row node">
                  <text class="approval-label">当前审批节点</text>
                  <text class="approval-value">{{ approvalNodeLabel(detail) }}</text>
                </view>
                <view class="approval-row result">
                  <text class="approval-label">审批状态</text>
                  <text class="approval-value">{{ approvalStatusLabel(detail.approvalStatus) }}</text>
                </view>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">物料状态</text>
                <text class="section-count">{{ detail.summary.totalCount }} 项</text>
              </view>
              <view class="summary-grid">
                <view class="summary-pill success">
                  <text>{{ detail.summary.completedCount }}</text>
                  <text>已入库</text>
                </view>
                <view class="summary-pill warning">
                  <text>{{ detail.summary.trackingCount }}</text>
                  <text>跟单中</text>
                </view>
                <view class="summary-pill primary">
                  <text>{{ detail.summary.arrivedCount }}</text>
                  <text>已到货</text>
                </view>
                <view class="summary-pill">
                  <text>{{ detail.summary.pendingOrderCount }}</text>
                  <text>待下单</text>
                </view>
              </view>
            </view>

            <view class="detail-section">
              <view class="section-row">
                <text class="section-label">物料明细</text>
                <text class="section-count">{{ detail.items.length }} 条</text>
              </view>
              <view v-if="!detail.items.length" class="mini-empty">暂无物料明细</view>
              <view v-for="item in detail.items" :key="itemKey(item)" class="material-card">
                <view class="material-head">
                  <view class="material-main">
                    <text class="material-title">{{ displayText(item.materialName) }}</text>
                    <text class="material-subtitle">{{ displayText(item.materialNo) }} · {{ displayText(item.specification) }}</text>
                  </view>
                  <view :class="itemStatusClass(item.statusLabel)">
                    <text>{{ orderStatusLabel(item.statusLabel, '待下单') }}</text>
                  </view>
                </view>
                <view class="material-meta">
                  <text>数量 {{ numberText(item.quantity) }}</text>
                  <text>材质 {{ displayText(item.materialMark) }}</text>
                  <text>材料类型 {{ displayText(materialTypeDisplay(item)) }}</text>
                  <text v-if="hasText(sizeText(item))">尺寸 {{ sizeText(item) }}</text>
                  <text>供应商 {{ displayText(item.supplierName) }}</text>
                </view>
                <view v-if="showMaterialDrawing(item)" class="material-drawing">
                  <view class="material-drawing-head">
                    <text class="material-drawing-label">图纸</text>
                    <text :class="drawingStatusClass(item)">{{ drawingStatusLabel(item) }}</text>
                  </view>
                  <view v-if="canPreviewDrawing(item) || canDownloadDrawing(item)" class="drawing-actions">
                    <button v-if="canPreviewDrawing(item)" class="drawing-action preview" @click.stop="previewDrawing(item)">
                      <uni-icons type="eye" size="15" color="#2563eb" />
                      <text>预览</text>
                    </button>
                    <button v-if="canDownloadDrawing(item)" class="drawing-action download" @click.stop="downloadDrawing(item)">
                      <uni-icons type="download" size="15" color="#15803d" />
                      <text>下载</text>
                    </button>
                  </view>
                </view>
                <view v-if="hasText(item.modifyReason)" class="modify-reason">
                  <text>修改原因</text>
                  <text>{{ item.modifyReason }}</text>
                </view>
                <view v-if="hasText(item.scrapDecisionLabel)" class="idle-box">
                  <text>{{ item.scrapDecisionLabel }}</text>
                  <text v-if="item.purchaseQuantityAfterDeduction != null">采购余量 {{ numberText(item.purchaseQuantityAfterDeduction) }}</text>
                </view>
                <view v-if="canShowIdleMatch(item) || canReleaseIdleDecision(item)" class="idle-actions">
                  <button v-if="canShowIdleMatch(item)" class="idle-action choose" :disabled="idleActionSubmitting" @click="openIdleDecision(item)">选择闲置料</button>
                  <button v-if="canReleaseIdleDecision(item)" class="idle-action release" :disabled="idleActionSubmitting" @click="releaseIdleDecision(item)">释放闲置料</button>
                </view>
                <view v-if="item.editable || hasText(item.editBlockedReason)" class="material-actions">
                  <text v-if="!item.editable" class="edit-blocked-reason">{{ item.editBlockedReason }}</text>
                  <button v-else class="material-edit-btn" @click="openItemEdit(item)">
                    <uni-icons type="compose" size="15" color="#2563eb" />
                    <text>修改</text>
                  </button>
                </view>
              </view>
            </view>

            <view
              v-if="detail.techRequirements.requirements.length || detail.techRequirements.toleranceRows.length"
              class="detail-section"
            >
              <view class="section-row">
                <text class="section-label">技术要求与公差</text>
              </view>
              <view v-if="detail.techRequirements.requirements.length" class="technical-requirement-list">
                <view
                  v-for="(item, index) in detail.techRequirements.requirements"
                  :key="`${index}-${item}`"
                  class="technical-requirement-row"
                >
                  <text class="technical-requirement-sequence">{{ index + 1 }}.</text>
                  <text class="technical-requirement-text">{{ item }}</text>
                </view>
              </view>
              <scroll-view
                v-if="detail.techRequirements.toleranceRows.length"
                scroll-x
                class="tolerance-table-scroll"
              >
                <view class="tolerance-table">
                  <view class="tolerance-row tolerance-head">
                    <text>序号</text>
                    <text>规格</text>
                    <text>长度公差</text>
                    <text>厚度公差</text>
                    <text>对角公差</text>
                  </view>
                  <view
                    v-for="(row, index) in detail.techRequirements.toleranceRows"
                    :key="`${row.seq}-${index}`"
                    class="tolerance-row"
                  >
                    <text>{{ displayText(row.seq, String(index + 1)) }}</text>
                    <text>{{ displayText(row.spec) }}</text>
                    <text>{{ displayText(row.lengthTol) }}</text>
                    <text>{{ displayText(row.thickTol) }}</text>
                    <text>{{ displayText(row.diagTol) }}</text>
                  </view>
                </view>
              </scroll-view>
            </view>
          </template>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="!detailLoading && !detailLoadError && canShowApproveButton" class="primary-btn action-btn" :disabled="submitting" @click="confirmApprove">
            {{ submitting ? '处理中...' : '审批通过' }}
          </button>
          <button v-if="!detailLoading && !detailLoadError && canShowResubmitButton" class="primary-btn action-btn" :disabled="resubmitting" @click="confirmResubmit">
            {{ resubmitting ? '提交中...' : '重新提交' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup
      ref="itemEditPopup"
      type="bottom"
      background-color="#ffffff"
      :is-mask-click="false"
      @change="onItemEditPopupChange"
    >
      <view class="popup-panel item-edit-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">修改物料明细</text>
            <text class="popup-subtitle">{{ itemEditSubtitle }}</text>
          </view>
          <button class="popup-close" :disabled="itemEditSubmitting" @click="closeItemEdit">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="item-edit-body">
          <view class="item-edit-context">
            <view>
              <text>物料名称</text>
              <text>{{ displayText(activeEditItem?.materialName) }}</text>
            </view>
            <view>
              <text>物料编码</text>
              <text>{{ displayText(activeEditItem?.materialNo) }}</text>
            </view>
          </view>

          <view class="field-block">
            <text class="label">材质</text>
            <input
              v-model="itemEditForm.materialMark"
              class="form-input"
              maxlength="100"
              placeholder="请输入材质"
              placeholder-class="form-placeholder"
            />
          </view>

          <view class="field-block">
            <text class="label">规格</text>
            <input
              v-model="itemEditForm.specification"
              class="form-input"
              maxlength="200"
              placeholder="请输入规格"
              placeholder-class="form-placeholder"
            />
          </view>

          <view class="field-block">
            <text class="label required-label">修改原因</text>
            <textarea
              v-model="itemEditForm.modifyReason"
              class="form-textarea"
              maxlength="500"
              :show-confirm-bar="false"
              placeholder="请填写修改原因"
              placeholder-class="form-placeholder"
            />
          </view>
        </scroll-view>

        <view class="form-actions item-edit-actions">
          <button class="ghost-btn action-btn" :disabled="itemEditSubmitting" @click="closeItemEdit">取消</button>
          <button class="primary-btn action-btn" :disabled="itemEditSubmitting" @click="saveItemEdit">
            {{ itemEditSubmitting ? '保存中...' : '保存修改' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="idleDecisionPopup" type="center" background-color="transparent">
      <view class="idle-decision-dialog">
        <view class="idle-decision-head">
          <view>
            <text>闲置料选择</text>
            <text>{{ idleDecisionSummary }}</text>
          </view>
          <button class="popup-close" :disabled="idleActionSubmitting" @click="closeIdleDecision">
            <uni-icons type="closeempty" size="20" color="#64748b" />
          </button>
        </view>
        <scroll-view class="idle-decision-body" scroll-y>
          <view v-for="candidate in activeIdleCandidates" :key="idleCandidateKey(candidate)" class="idle-candidate-card">
            <text class="idle-candidate-title">{{ idleCandidateLabel(candidate) }}</text>
            <text class="idle-candidate-detail">{{ idleCandidateDetail(candidate) }}</text>
            <text v-if="idleCandidateNote(candidate)" class="idle-candidate-note">{{ idleCandidateNote(candidate) }}</text>
            <view class="idle-candidate-actions">
              <button :disabled="idleActionSubmitting" @click="saveIdleDecision('use', candidate)">使用</button>
              <button :disabled="idleActionSubmitting" @click="saveIdleDecision('partial', candidate)">部分使用</button>
            </view>
          </view>
          <view v-if="!activeIdleCandidates.length" class="mini-empty">没有可用闲置料候选</view>
        </scroll-view>
        <view class="idle-decision-footer">
          <text v-if="idleActionError">{{ idleActionError }}</text>
          <button :disabled="idleActionSubmitting" @click="saveIdleDecision('skip')">不使用闲置料</button>
        </view>
      </view>
    </uni-popup>

    <drawing-preview-dialog ref="drawingPreviewDialog" />
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS, STORAGE_KEY_TOKEN } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { designOrderApi } from '../api/design/order'
import { designBusinessTypeLabel, designCodeLabel, designStatusLabel } from '../utils/designApproval'
import { downloadDrawingFile as downloadDrawingFileCompat, fetchDrawingBlob, drawingContentTypeIsImage, drawingContentTypeIsPdf, drawingFileIsPdf, drawingResponseIsDxf, drawingResponseIsImage, isDxfText, sniffBlobImage, sniffBlobPdf } from '../utils/drawingPreview'
import { materialTypeDisplay, resolveMaterialCollectionCategory, shouldShowMaterialDrawing } from '../../../utils/designMaterialSemantics'
import { resolveDrawingFileUrl } from '../../../utils/drawingPreviewResource'
import { notifyPersistedDownload, openPersistedDownload, persistDownloadedFile } from '../utils/downloadFileCompat'
import DrawingPreviewDialog from '../../../components/drawing-preview-dialog/drawing-preview-dialog.vue'

const PAGE_SIZE = 20
const IDLE_DECISION_STAGE_CODE = 'approval_confirm'
const ACCESS_PERMISSIONS = [
  'design:order:list',
  'design:order:approve',
  'design:order:edit',
  'ai:procurementConversation:designUser',
  'ai:procurementConversation:designManager',
]
const APPROVE_PERMISSIONS = [
  'design:order:approve',
  'design:order:edit',
  'ai:procurementConversation:designManager',
]

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const itemEditPopup = ref(null)
const idleDecisionPopup = ref(null)
const drawingPreviewDialog = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const detailLoadError = ref('')
const submitting = ref(false)
const orderRows = ref([])
const total = ref(0)
const activeRow = ref(null)
const activeEditItem = ref(null)
const routeRequestId = ref('')
const activeIdleRow = ref(null)
const activeIdleCandidates = ref([])
const idleActionSubmitting = ref(false)
const idleActionError = ref('')
const itemEditSubmitting = ref(false)
const resubmitting = ref(false)
const removingRequestId = ref('')
let detailLoadSequence = 0

const queryForm = reactive({
  keyword: '',
  status: '',
})

const itemEditForm = reactive({
  materialMark: '',
  specification: '',
  modifyReason: '',
})

const detail = reactive(createEmptyDetail())

const statusOptions = [
  { text: '全部', value: '' },
  { text: '待下单', value: '待下单' },
  { text: '跟单催货', value: '跟单催货' },
  { text: '发货物流', value: '发货物流' },
  { text: '收货验收', value: '收货验收' },
  { text: '完工入库', value: '完工入库' },
  { text: '已取消', value: '已取消' },
]

const canOperateDesignOrder = computed(() => hasAnyPermission(APPROVE_PERMISSIONS))
const activeStatusLabel = computed(() => statusOptions.find((item) => String(item.value) === String(queryForm.status))?.text || '全部')
const filterButtonText = computed(() => queryForm.status ? activeStatusLabel.value : '状态')
const listTipText = computed(() => `状态：${activeStatusLabel.value}，共 ${total.value || orderRows.value.length} 单`)
const detailTitle = computed(() => displayText(detail.orderNo || activeRow.value?.orderNo, '设计订单详情'))
const detailSubtitle = computed(() => `${displayText(detail.moldNo || activeRow.value?.moldNo)} · ${orderStatusLabel(detail.currentStatusLabel || activeRow.value?.statusLabel)}`)
const itemEditSubtitle = computed(() => {
  const item = activeEditItem.value
  return item ? `${displayText(item.materialNo)} · ${displayText(item.materialName)}` : '物料明细'
})
const canShowApproveButton = computed(() => Boolean(detail.canDesignApprove) && canOperateDesignOrder.value)
const canRemoveOrder = computed(() => hasAnyPermission(['design:order:edit']))
// Matches the web client: resubmit is only offered on a rejected order.
const canShowResubmitButton = computed(() => {
  return trimText(detail.approvalStatus).toLowerCase() === 'rejected' && hasAnyPermission(['design:order:edit'])
})
const detailMaterialCategory = computed(() => resolveMaterialCollectionCategory(detail.items, detail))
const idleDecisionSummary = computed(() => {
  const label = trimText(activeIdleRow.value?.scrapDecisionLabel || activeIdleRow.value?.scrapMatchSummary)
  return label || `有 ${activeIdleCandidates.value.length} 条闲置料可匹配，请确认是否使用`
})

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}

const DESIGN_ORDER_ACCESS_DENIED_MESSAGE = '设计订单不存在或无权访问'

function responseCode(response) {
  const code = Number(response?.code ?? response?.statusCode)
  return Number.isFinite(code) ? code : 0
}

function isAccessDeniedResponse(response) {
  const code = responseCode(response)
  const message = trimText(response?.message || response?.msg)
  return [401, 403, 404].includes(code) || message.includes(DESIGN_ORDER_ACCESS_DENIED_MESSAGE)
}

function orderFailureMessage(response, fallback) {
  return isAccessDeniedResponse(response)
    ? DESIGN_ORDER_ACCESS_DENIED_MESSAGE
    : displayText(response?.message || response?.msg, fallback)
}

function showOrderFailure(response, fallback, closeSheet = false) {
  toast.showErrorToast(orderFailureMessage(response, fallback))
  if (closeSheet && isAccessDeniedResponse(response)) closeDetail()
}

function orderStatusLabel(value, fallback = '-') { return designStatusLabel(value, fallback) }
function orderTypeLabel(value, fallback = '-') { return designBusinessTypeLabel(value, fallback) }
function orderSourceLabel(value, fallback = '-') { return designCodeLabel(value, fallback) }

function numberValue(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  return numberValue(value).toFixed(3).replace(/\.?0+$/, '') || '0'
}

function booleanValue(value) {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number') return value !== 0
  const text = trimText(value).toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(text)) return true
  if (['false', '0', 'no', 'n'].includes(text)) return false
  return null
}

function formatTime(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 16) : '-'
}

function formatDateOnly(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 10) : '-'
}

const TECHNICAL_REQUIREMENT_SEQUENCE_PREFIX =
  /^\s*(?:(?:\d+|[０-９]+)\s*[.．、:：)]|[（(]\s*(?:\d+|[０-９]+)\s*[）)]|[①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳])\s*/

function technicalRequirementText(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') {
    return trimText(value.text ?? value.content ?? value.requirement ?? value.value)
  }
  return trimText(value)
}

function removeTechnicalRequirementSequence(value) {
  return technicalRequirementText(value).replace(TECHNICAL_REQUIREMENT_SEQUENCE_PREFIX, '')
}

function normalizeTechnicalRequirements(source) {
  const record = source && typeof source === 'object' && !Array.isArray(source) ? source : {}
  const requirements = Array.isArray(record.requirements)
    ? record.requirements.map(removeTechnicalRequirementSequence).filter(Boolean)
    : []
  const toleranceSource = record.toleranceRows ?? record.tolerance_rows ?? record.toleranceTable ?? record.tolerance_table
  const toleranceRows = (Array.isArray(toleranceSource) ? toleranceSource : []).map((item, index) => {
    const row = item && typeof item === 'object' && !Array.isArray(item) ? item : {}
    return {
      seq: technicalRequirementText(row.seq ?? row.lineNo ?? row.line_no) || String(index + 1),
      spec: technicalRequirementText(row.spec ?? row.specification),
      lengthTol: technicalRequirementText(
        row.lengthTol ?? row.length_tol ?? row.lengthTolerance ?? row.length_tolerance,
      ),
      thickTol: technicalRequirementText(
        row.thickTol
          ?? row.thick_tol
          ?? row.thickTolerance
          ?? row.thick_tolerance
          ?? row.thicknessTolerance
          ?? row.thickness_tolerance,
      ),
      diagTol: technicalRequirementText(
        row.diagTol ?? row.diag_tol ?? row.diagonalTolerance ?? row.diagonal_tolerance,
      ),
    }
  })

  return { requirements, toleranceRows }
}

function isDetailPayload(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  return Object.keys(value).some((key) => [
    'requestId',
    'request_id',
    'orderNo',
    'order_no',
    'moldNo',
    'mold_no',
    'items',
    'nodes',
    'summary',
  ].includes(key))
}

function applyDetailPayload(payload, fallbackRequestId = '') {
  if (!isDetailPayload(payload)) throw new Error('详情接口未返回有效数据，请重试')
  const requestId = payload.requestId ?? payload.request_id ?? fallbackRequestId
  resetDetail({ ...payload, requestId })
}

function createEmptyDetail() {
  return {
    requestId: null,
    orderNo: '',
    moldNo: '',
    designerAccount: '',
    designerName: '',
    submitDate: '',
    designOrderTypeLabel: '',
    expectedDate: '',
    purchaseReasonLabel: '',
    remark: '',
    typeLabel: '',
    sourceLabel: '',
    currentStatusLabel: '',
    currentStageCode: '',
    currentStageLabel: '',
    currentApprovalNodeCode: '',
    currentApprovalNodeName: '',
    currentApprovalRoleLabel: '',
    approvalStatus: '',
    approvalVersion: '',
    convertedRequestId: null,
    convertedRequestNo: '',
    canDesignApprove: false,
    scrapDecisionEditable: null,
    scrapDecisionBlockedReason: '',
    abnormalFlag: false,
    abnormalReason: '',
    createdAt: '',
    summary: {
      completedCount: 0,
      trackingCount: 0,
      arrivedCount: 0,
      pendingOrderCount: 0,
      totalCount: 0,
    },
    nodes: [],
    items: [],
    techRequirements: {
      requirements: [],
      toleranceRows: [],
    },
  }
}

function normalizeOrder(source = {}) {
  return {
    id: source.id,
    requestId: source.requestId ?? source.request_id ?? source.id,
    orderNo: source.orderNo ?? source.order_no ?? source.requestNo ?? source.request_no ?? '',
    requestNo: source.requestNo ?? source.request_no ?? '',
    moldNo: source.moldNo ?? source.mold_no ?? '',
    typeLabel: source.typeLabel ?? source.type_label ?? '',
    itemCount: Number(source.itemCount ?? source.item_count ?? 0),
    sourceType: source.sourceType ?? source.source_type ?? '',
    sourceLabel: source.sourceLabel ?? source.source_label ?? '',
    statusLabel: source.statusLabel ?? source.status_label ?? '',
    purchaseOrderCount: Number(source.purchaseOrderCount ?? source.purchase_order_count ?? 0),
    totalAmount: source.totalAmount ?? source.total_amount,
    amountDisplay: source.amountDisplay ?? source.amount_display ?? '-',
    createdAt: source.createdAt ?? source.created_at ?? '',
  }
}

function normalizeDetail(source = {}) {
  const scrapDecisionEditable = source.scrapDecisionEditable ?? source.scrap_decision_editable
  return {
    ...createEmptyDetail(),
    requestId: source.requestId ?? source.request_id,
    orderNo: source.orderNo ?? source.order_no ?? '',
    moldNo: source.moldNo ?? source.mold_no ?? '',
    designerAccount: source.designerAccount ?? source.designer_account ?? '',
    designerName: source.designerName ?? source.designer_name ?? '',
    submitDate: source.submitDate ?? source.submit_date ?? '',
    designOrderTypeLabel: source.designOrderTypeLabel ?? source.design_order_type_label ?? '',
    expectedDate: source.expectedDate ?? source.expected_date ?? '',
    purchaseReasonLabel: source.purchaseReasonLabel ?? source.purchase_reason_label ?? '',
    remark: source.remark ?? '',
    typeLabel: source.typeLabel ?? source.type_label ?? '',
    sourceLabel: source.sourceLabel ?? source.source_label ?? '',
    currentStatusLabel: source.currentStatusLabel ?? source.current_status_label ?? '',
    currentStageCode: source.currentStageCode ?? source.current_stage_code ?? '',
    currentStageLabel: source.currentStageLabel ?? source.current_stage_label ?? '',
    currentApprovalNodeCode: source.currentApprovalNodeCode ?? source.current_approval_node_code ?? '',
    currentApprovalNodeName: source.currentApprovalNodeName ?? source.current_approval_node_name ?? '',
    currentApprovalRoleLabel: source.currentApprovalRoleLabel ?? source.current_approval_role_label ?? '',
    approvalStatus: source.approvalStatus ?? source.approval_status ?? '',
    approvalVersion: source.approvalVersion ?? source.approval_version ?? '',
    convertedRequestId: source.convertedRequestId ?? source.converted_request_id ?? null,
    convertedRequestNo: source.convertedRequestNo ?? source.converted_request_no ?? '',
    canDesignApprove: Boolean(source.canDesignApprove ?? source.can_design_approve),
    scrapDecisionEditable: booleanValue(scrapDecisionEditable),
    scrapDecisionBlockedReason: source.scrapDecisionBlockedReason ?? source.scrap_decision_blocked_reason ?? '',
    abnormalFlag: Boolean(source.abnormalFlag ?? source.abnormal_flag),
    abnormalReason: source.abnormalReason ?? source.abnormal_reason ?? '',
    createdAt: source.createdAt ?? source.created_at ?? '',
    techRequirements: normalizeTechnicalRequirements(
      source.techRequirements
        ?? source.tech_requirements
        ?? source.technicalRequirements
        ?? source.technical_requirements,
    ),
    summary: {
      completedCount: Number(source.summary?.completedCount ?? source.summary?.completed_count ?? 0),
      trackingCount: Number(source.summary?.trackingCount ?? source.summary?.tracking_count ?? 0),
      arrivedCount: Number(source.summary?.arrivedCount ?? source.summary?.arrived_count ?? 0),
      pendingOrderCount: Number(source.summary?.pendingOrderCount ?? source.summary?.pending_order_count ?? 0),
      totalCount: Number(source.summary?.totalCount ?? source.summary?.total_count ?? 0),
    },
    nodes: (Array.isArray(source.nodes) ? source.nodes : []).map((item) => ({
      code: item.code,
      label: item.label,
      step: Number(item.step ?? 0),
      status: item.status,
      finishedAt: item.finishedAt ?? item.finished_at ?? '',
      hint: item.hint ?? '',
    })),
    items: (Array.isArray(source.items) ? source.items : []).map((item) => ({
      id: item.id,
      seq: Number(item.seq ?? 0),
      materialNo: item.materialNo ?? item.material_no ?? '',
      materialName: item.materialName ?? item.material_name ?? '',
      materialMark: item.materialMark ?? item.material_mark ?? '',
      specification: item.specification ?? '',
      attachedOrderMaterialShape: item.attachedOrderMaterialShape ?? item.attached_order_material_shape ?? '',
      materialCategory: item.materialCategory ?? item.material_category ?? '',
      materialCategoryLabel: item.materialCategoryLabel ?? item.material_category_label ?? '',
      materialType: item.materialType ?? item.material_type ?? '',
      materialShape: item.materialShape ?? item.material_shape ?? '',
      length: item.length,
      width: item.width,
      height: item.height,
      quantity: item.quantity ?? 0,
      drawingStatus: item.drawingStatus ?? item.drawing_status ?? '',
      drawingStatusLabel: item.drawingStatusLabel ?? item.drawing_status_label ?? '',
      drawingAccessStatus: item.drawingAccessStatus ?? item.drawing_access_status ?? '',
      drawingPreviewUrl: item.drawingPreviewUrl ?? item.drawing_preview_url ?? '',
      drawingDownloadUrl: item.drawingDownloadUrl ?? item.drawing_download_url ?? '',
      drawingFileName: item.drawingFileName ?? item.drawing_file_name ?? '',
      statusLabel: item.statusLabel ?? item.status_label ?? '',
      supplierName: item.supplierName ?? item.supplier_name ?? '',
      editable: booleanValue(item.editable) === true,
      editBlockedReason: item.editBlockedReason ?? item.edit_blocked_reason ?? '',
      requestStageCode: item.requestStageCode ?? item.request_stage_code ?? '',
      modifyReason: item.modifyReason ?? item.modify_reason ?? '',
      scrapMatchAvailable: booleanValue(item.scrapMatchAvailable ?? item.scrap_match_available),
      scrapMatchSummary: item.scrapMatchSummary ?? item.scrap_match_summary ?? '',
      scrapMatchCandidates: item.scrapMatchCandidates ?? item.scrap_match_candidates ?? [],
      scrapDecision: item.scrapDecision ?? item.scrap_decision ?? '',
      scrapDecisionStatus: item.scrapDecisionStatus ?? item.scrap_decision_status ?? '',
      scrapDecisionLabel: item.scrapDecisionLabel ?? item.scrap_decision_label ?? '',
      scrapInventoryId: item.scrapInventoryId ?? item.scrap_inventory_id,
      scrapReservedQuantity: item.scrapReservedQuantity ?? item.scrap_reserved_quantity ?? 0,
      purchaseQuantityAfterDeduction: item.purchaseQuantityAfterDeduction ?? item.purchase_quantity_after_deduction,
      isDraftItem: booleanValue(item.isDraftItem ?? item.is_draft_item) === true,
      detailVersion: item.detailVersion ?? item.detail_version ?? '',
    })),
  }
}

function resetDetail(payload = {}) {
  const next = normalizeDetail(payload)
  Object.assign(detail, next)
}

function orderKey(item, index) {
  return item.requestId || item.id || item.orderNo || String(index)
}

function itemKey(item) {
  return item.id || `${item.seq}-${item.materialNo}`
}

function statusClass(value) {
  const text = trimText(value)
  if (text === '已取消') return 'status-pill status-danger'
  if (['完工入库', '已入库', '已用闲置'].includes(text)) return 'status-pill status-success'
  if (['跟单催货', '跟单中'].includes(text)) return 'status-pill status-warning'
  return 'status-pill status-primary'
}

function itemStatusClass(value) {
  const text = trimText(value)
  if (text === '已入库') return 'item-status status-success'
  if (['已收货', '已发货'].includes(text)) return 'item-status status-primary'
  if (['跟单中', '异常中'].includes(text)) return 'item-status status-warning'
  return 'item-status'
}

function drawingRawUrl(item = {}, preferred = 'preview') {
  const previewUrl = trimText(item.drawingPreviewUrl)
  const downloadUrl = trimText(item.drawingDownloadUrl)
  return preferred === 'download'
    ? downloadUrl || previewUrl
    : previewUrl || downloadUrl
}

function drawingUrl(item = {}, preferred = 'preview') {
  const rawUrl = drawingRawUrl(item, preferred)
  if (!rawUrl || rawUrl.startsWith('\\\\')) return ''
  return resolveDrawingFileUrl(rawUrl)
}

function drawingStatusValue(item = {}) {
  return trimText(item.drawingStatus).toLowerCase()
}

function drawingAccessStatusValue(item = {}) {
  return trimText(item.drawingAccessStatus).toLowerCase()
}

const DRAWING_ACCESS_DENIED_STATUSES = [
  'denied',
  'forbidden',
  'revoked',
  'expired',
  'unauthorized',
  'no_access',
  'no-access',
  'blocked',
  'not_allowed',
  'not-allowed',
  'access_denied',
  'access-denied',
  'permission_denied',
  'permission-denied',
  'false',
  '0',
]

function drawingIsUnavailable(item = {}) {
  const accessStatus = drawingAccessStatusValue(item)
  return accessStatus === 'unavailable' || DRAWING_ACCESS_DENIED_STATUSES.includes(accessStatus)
}

function drawingStatusLabel(item = {}) {
  if (drawingIsUnavailable(item)) return '图纸不可用'
  const label = trimText(item.drawingStatusLabel)
  if (label) return label
  const status = drawingStatusValue(item)
  if (['has_drawing', 'available', 'ready', 'true', '1', '有图'].includes(status)) return '有图'
  return '无图'
}

function drawingStatusClass(item = {}) {
  if (drawingIsUnavailable(item)) return 'drawing-status unavailable'
  return drawingStatusLabel(item) === '无图' ? 'drawing-status empty' : 'drawing-status ready'
}

function drawingCanAccess(item = {}) {
  const drawingStatus = trimText(item.drawingStatus).toLowerCase()
  const accessStatus = drawingAccessStatusValue(item)
  if (drawingStatus && !['has_drawing', 'available', 'ready', 'true', '1', '有图'].includes(drawingStatus)) return false
  if (accessStatus === 'unavailable') return false
  if (DRAWING_ACCESS_DENIED_STATUSES.includes(accessStatus)) return false
  return true
}

function canPreviewDrawing(item = {}) {
  return drawingCanAccess(item) && Boolean(drawingUrl(item, 'preview'))
}

function canDownloadDrawing(item = {}) {
  return drawingCanAccess(item) && Boolean(drawingUrl(item, 'download'))
}

function showMaterialDrawing(item = {}) {
  return shouldShowMaterialDrawing(detailMaterialCategory.value, {
    canPreview: canPreviewDrawing(item),
    canDownload: canDownloadDrawing(item),
    hasStatus: Boolean(
      trimText(item.drawingStatus)
      || trimText(item.drawingStatusLabel)
      || trimText(item.drawingAccessStatus),
    ),
  })
}

function drawingFileName(item = {}) {
  return trimText(item.drawingFileName) || trimText(item.materialName) || trimText(item.materialNo) || '采购图纸'
}

function drawingIsImage(item = {}, url = '') {
  return [url, item.drawingFileName, item.drawingPreviewUrl, item.drawingDownloadUrl]
    .some((value) => /\.(png|jpe?g|gif|bmp|webp)(?:[?#].*)?$/i.test(trimText(value)))
}

function downloadDrawingFile(url) {
  const token = uni.getStorageSync(STORAGE_KEY_TOKEN)
  return downloadDrawingFileCompat(url, {
    header: token ? { Authorization: `Bearer ${token}` } : {},
  })
}

function openDrawingPreviewDialog(options = {}) {
  drawingPreviewDialog.value?.open?.({
    title: options.title || '采购图纸',
    fileName: options.fileName || '采购图纸',
    ...options,
  })
}

async function previewDrawing(item = {}) {
  const url = drawingUrl(item, 'preview')
  if (!url) {
    toast.showToast('当前图纸缺少可预览地址')
    return
  }
  const fileName = drawingFileName(item)
  uni.showLoading({ title: '加载图纸', mask: true })
  try {
    // #ifdef H5
    const blob = await fetchDrawingBlob(url)
    let isImage = drawingContentTypeIsImage(blob.type)
    if (isImage === null) isImage = await sniffBlobImage(blob)
    if (!isImage && drawingIsImage(item, url)) isImage = true
    let isPdf = drawingContentTypeIsPdf(blob.type)
    if (isPdf === null) isPdf = await sniffBlobPdf(blob)
    if (!isPdf && (drawingFileIsPdf(fileName) || drawingFileIsPdf(url))) isPdf = true
    uni.hideLoading()
    if (isImage) {
      const objectUrl = URL.createObjectURL(blob)
      openDrawingPreviewDialog({
        mode: 'image',
        title: trimText(item.materialName) || '采购图纸',
        fileName,
        imageUrl: objectUrl,
        releaseUrl: objectUrl,
      })
      return
    }
    if (isPdf) {
      const objectUrl = URL.createObjectURL(blob)
      openDrawingPreviewDialog({
        mode: 'pdf',
        title: trimText(item.materialName) || '采购图纸',
        fileName,
        pdfUrl: objectUrl,
        releaseUrl: objectUrl,
      })
      return
    }
    const dxfText = await blob.text()
    if (isDxfText(dxfText)) {
      openDrawingPreviewDialog({
        mode: 'dxf',
        title: trimText(item.materialName) || '采购图纸',
        fileName,
        dxfText,
      })
      return
    }
    openDrawingPreviewDialog({
      title: trimText(item.materialName) || '采购图纸',
      fileName,
      notice: '移动端暂不支持该图纸格式，请在后台查看预览。',
    })
    return
    // #endif

    // #ifndef H5
    const response = await downloadDrawingFile(url)
    if (Number(response.statusCode || 0) !== API_CODE_SUCCESS) {
      throw new Error(`图纸加载失败 (${response.statusCode || '-'})`)
    }
    const filePath = response.tempFilePath || response.filePath
    if (!filePath) throw new Error('图纸加载失败')
    uni.hideLoading()
    const responseIsImage = drawingResponseIsImage(response)
    if (responseIsImage === true || (responseIsImage === null && drawingIsImage(item, url))) {
      openDrawingPreviewDialog({
        mode: 'image',
        title: trimText(item.materialName) || '采购图纸',
        fileName,
        imageUrl: filePath,
      })
      return
    }
    if (drawingResponseIsDxf(response)) {
      openDrawingPreviewDialog({
        title: trimText(item.materialName) || '采购图纸',
        fileName,
        notice: '该图纸为 CAD 文件，请下载后使用 CAD 软件查看。',
      })
      return
    }
    if (typeof uni.openDocument !== 'function') {
      toast.showToast('当前设备暂不支持打开该图纸')
      return
    }
    uni.openDocument({
      filePath,
      showMenu: true,
      fail: () => toast.showToast('当前设备可能不支持预览该图纸'),
    })
    // #endif
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸预览失败')
  }
}

async function downloadDrawing(item = {}) {
  const url = drawingUrl(item, 'download')
  if (!url) {
    toast.showToast('当前图纸缺少可下载地址')
    return
  }
  const fileName = drawingFileName(item)
  uni.showLoading({ title: '下载图纸', mask: true })
  try {
    // #ifdef H5
    const blob = await fetchDrawingBlob(url)
    const objectUrl = URL.createObjectURL(blob)
    const documentRef = globalThis?.document
    if (!documentRef?.createElement || !documentRef?.body) throw new Error('当前端不支持下载图纸')
    const link = documentRef.createElement('a')
    link.href = objectUrl
    link.download = fileName
    documentRef.body.appendChild(link)
    link.click()
    documentRef.body.removeChild(link)
    setTimeout(() => URL.revokeObjectURL(objectUrl), 60 * 1000)
    uni.hideLoading()
    toast.showSuccessToast('图纸开始下载')
    return
    // #endif

    // #ifndef H5
    const response = await downloadDrawingFile(url)
    if (Number(response.statusCode || 0) !== API_CODE_SUCCESS) {
      throw new Error(`图纸下载失败 (${response.statusCode || '-'})`)
    }
    const filePath = response.tempFilePath || response.filePath
    if (!filePath) throw new Error('图纸下载失败')
    const saved = await persistDownloadedFile({
      tempFilePath: filePath,
      fileName,
      saveImageToAlbum: drawingIsImage(item, url),
    })
    uni.hideLoading()
    await notifyPersistedDownload(saved, fileName)
    if (!saved.savedToAlbum) {
      try {
        await openPersistedDownload(saved)
      } catch (openError) {
        toast.showToast('图纸已保存，请从下载目录或文件打开页查看')
      }
    }
    // #endif
  } catch (error) {
    uni.hideLoading()
    toast.showErrorToast(error?.message || '图纸下载失败')
  }
}

function nodeClass(node = {}) {
  const status = trimText(node.status)
  if (status === 'completed') return 'progress-node completed'
  if (status === 'current') return 'progress-node current'
  return 'progress-node'
}

const APPROVAL_STATUS_LABELS = {
  draft: '草稿',
  design_pending: '待设计主管审批',
  pending_design: '待设计主管审批',
  pending: '审批中',
  design_approved: '设计审批已通过',
  approved: '已通过',
  rejected: '已驳回',
  not_required: '无需审批',
  completed: '已完成',
  canceled: '已取消',
  cancelled: '已取消',
}

function approvalStatusLabel(value) {
  const normalized = trimText(value).toLowerCase()
  return APPROVAL_STATUS_LABELS[normalized] || designStatusLabel(value)
}

function approvalNodeLabel(source = {}) {
  const nodeName = trimText(source.currentApprovalNodeName || source.current_approval_node_name)
  if (nodeName) return nodeName
  const approvalStatus = trimText(source.approvalStatus || source.approval_status).toLowerCase()
  const stageCode = trimText(source.currentStageCode || source.current_stage_code)
  if (approvalStatus === 'pending' || stageCode === IDLE_DECISION_STAGE_CODE) {
    return '未读取到 ERP 审批节点'
  }
  return '-'
}

function sizeText(item = {}) {
  const values = [item.length, item.width, item.height].map((value) => numberValue(value)).filter((value) => value > 0)
  return values.length ? values.join('x') : ''
}

function scrapCandidates(item = {}) {
  const candidates = item.scrapMatchCandidates ?? item.scrap_match_candidates ?? []
  return Array.isArray(candidates) ? candidates : []
}

function scrapDecisionStatus(item = {}) {
  return trimText(item.scrapDecisionStatus ?? item.scrap_decision_status).toLowerCase()
}

function canOperateIdleDecision() {
  if (!canOperateDesignOrder.value) return false
  if (detail.scrapDecisionEditable !== null) return detail.scrapDecisionEditable
  return trimText(detail.currentStageCode) === IDLE_DECISION_STAGE_CODE
}

function canShowIdleMatch(item = {}) {
  const hasCandidate = item.scrapMatchAvailable === true || scrapCandidates(item).length > 0
  return canOperateIdleDecision() && hasCandidate && !['active', 'skipped', 'used'].includes(scrapDecisionStatus(item))
}

function canReleaseIdleDecision(item = {}) {
  return canOperateIdleDecision() && scrapDecisionStatus(item) === 'active'
}

function idleDecisionBlockedReason(fallback = '闲置料只能在设计主管审批前选择') {
  return displayText(detail.scrapDecisionBlockedReason, fallback)
}

function idleCandidateKey(candidate = {}) {
  return candidate.id ?? candidate.scrapInventoryId ?? candidate.scrap_inventory_id ?? idleCandidateLabel(candidate)
}

function idleCandidateLabel(candidate = {}) {
  const scrapNo = displayText(candidate.scrapNo ?? candidate.scrap_no ?? candidate.scrapInventoryNo ?? candidate.scrap_inventory_no, '闲置料')
  return `${scrapNo} / 可用 ${numberText(candidate.availableQuantity ?? candidate.available_quantity)}`
}

function idleCandidateDetail(candidate = {}) {
  const detailParts = [
    candidate.materialNo ?? candidate.material_no,
    candidate.materialName ?? candidate.material_name,
    candidate.materialMark ?? candidate.material_mark,
    candidate.specification ?? candidate.spec ?? candidate.size,
  ].filter(hasText)
  return detailParts.join(' / ') || '-'
}

function idleCandidateNote(candidate = {}) {
  return trimText(candidate.matchNote ?? candidate.match_note)
}

function openIdleDecision(item = {}) {
  if (!canOperateIdleDecision()) {
    toast.showErrorToast(idleDecisionBlockedReason())
    return
  }
  activeIdleRow.value = item
  activeIdleCandidates.value = scrapCandidates(item)
  idleActionError.value = ''
  idleDecisionPopup.value?.open?.('center')
}

function closeIdleDecision() {
  if (!idleActionSubmitting.value) idleDecisionPopup.value?.close?.()
}

function confirmIdleAction(content, title) {
  return new Promise((resolve) => {
    uni.showModal({
      title,
      content,
      success: (result) => resolve(Boolean(result.confirm)),
      fail: () => resolve(false),
    })
  })
}

function promptIdleQuantity(defaultValue) {
  return new Promise((resolve) => {
    uni.showModal({
      title: '部分使用闲置料',
      editable: true,
      placeholderText: '请输入本次使用数量',
      content: defaultValue > 0 ? String(defaultValue) : '',
      success: (result) => resolve(result.confirm ? result.content : null),
      fail: () => resolve(null),
    })
  })
}

async function saveIdleDecision(decision, candidate = null) {
  if (idleActionSubmitting.value) return
  const item = activeIdleRow.value
  if (!item) return
  if (!canOperateIdleDecision()) {
    idleActionError.value = idleDecisionBlockedReason()
    toast.showErrorToast(idleActionError.value)
    return
  }

  const payload = { decision, matchNote: '' }
  try {
    if (decision === 'skip') {
      const confirmed = await confirmIdleAction('确认本明细不使用闲置料，继续正常下单？', '不使用闲置料')
      if (!confirmed) return
      payload.matchNote = '不使用闲置料'
    } else {
      const selected = candidate || activeIdleCandidates.value[0]
      const scrapInventoryId = selected?.id ?? selected?.scrapInventoryId ?? selected?.scrap_inventory_id
      const demandQuantity = numberValue(item.quantity)
      const availableQuantity = numberValue(selected?.availableQuantity ?? selected?.available_quantity)
      if (!scrapInventoryId) throw new Error('闲置料候选缺少库存标识')
      if (demandQuantity <= 0) throw new Error('明细数量必须大于 0')
      if (availableQuantity <= 0) throw new Error('当前闲置库存可用数量不足')

      let usedQuantity = demandQuantity
      if (decision === 'partial') {
        const suggestedQuantity = numberValue(selected?.suggestedQuantity ?? selected?.suggested_quantity)
        const input = await promptIdleQuantity(Math.min(suggestedQuantity || availableQuantity, demandQuantity, availableQuantity))
        if (input === null) return
        usedQuantity = Number(input)
        if (!Number.isFinite(usedQuantity) || usedQuantity <= 0) throw new Error('使用数量必须大于 0')
        if (usedQuantity > demandQuantity) throw new Error('使用数量不能超过需求数量')
        if (usedQuantity > availableQuantity) throw new Error('使用数量不能超过闲置库存可用数量')
      } else if (availableQuantity < demandQuantity) {
        throw new Error('闲置库存数量不足，不能完全使用')
      }
      payload.scrapInventoryId = scrapInventoryId
      payload.usedQuantity = usedQuantity
      payload.matchNote = idleCandidateNote(selected)
    }

    idleActionSubmitting.value = true
    const response = item.isDraftItem
      ? await designOrderApi.saveDraftItemScrapDecision(detail.requestId, item.seq, payload)
      : await designOrderApi.saveItemScrapDecision(item.id, { ...payload, detailVersion: item.detailVersion })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '保存闲置料决策失败')
    toast.showSuccessToast(decision === 'partial' ? '已部分使用闲置料' : decision === 'use' ? '已使用闲置料' : '已标记不使用闲置料')
    idleDecisionPopup.value?.close?.()
    await refreshIdleDecisionDetail('闲置料已保存，但明细刷新失败')
  } catch (error) {
    idleActionError.value = error?.message || '闲置料操作失败'
    toast.showErrorToast(idleActionError.value)
    if (idleActionError.value.includes('闲置料已锁定') || idleActionError.value.includes('设计主管已审批通过')) {
      await refreshIdleDecisionDetail()
    }
  } finally {
    idleActionSubmitting.value = false
  }
}

async function releaseIdleDecision(item = {}) {
  if (idleActionSubmitting.value) return
  if (!canReleaseIdleDecision(item)) {
    toast.showErrorToast(idleDecisionBlockedReason('闲置料只能在设计主管审批前释放'))
    return
  }
  const confirmed = await confirmIdleAction('确认释放当前明细占用的闲置料？', '释放闲置料')
  if (!confirmed) return

  idleActionSubmitting.value = true
  try {
    const response = item.isDraftItem
      ? await designOrderApi.releaseDraftItemScrapDecision(detail.requestId, item.seq)
      : await designOrderApi.releaseItemScrapDecision(item.id, { detailVersion: item.detailVersion })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '释放闲置料失败')
    toast.showSuccessToast('已释放闲置料')
    await refreshIdleDecisionDetail('闲置料已释放，但明细刷新失败')
  } catch (error) {
    toast.showErrorToast(error?.message || '释放闲置料失败')
    if (String(error?.message || '').includes('闲置料已锁定') || String(error?.message || '').includes('设计主管已审批通过')) {
      await refreshIdleDecisionDetail()
    }
  } finally {
    idleActionSubmitting.value = false
  }
}

async function refreshCurrentDetail() {
  if (!detail.requestId) return
  const requestId = detail.requestId
  const response = await designOrderApi.detail(requestId)
  if (responseCode(response) !== API_CODE_SUCCESS) {
    if (isAccessDeniedResponse(response)) closeDetail()
    throw new Error(orderFailureMessage(response, '加载设计订单详情失败'))
  }
  applyDetailPayload(response.data, requestId)
  refreshList()
}

async function refreshIdleDecisionDetail(errorMessage = '') {
  try {
    await refreshCurrentDetail()
  } catch (error) {
    if (errorMessage) toast.showErrorToast(error?.message || errorMessage)
  }
}

function buildQuery(pageNo, pageSize) {
  const query = {
    pageNum: pageNo,
    pageSize,
  }
  if (hasText(queryForm.keyword)) query.keyword = trimText(queryForm.keyword)
  if (hasText(queryForm.status)) query.status = trimText(queryForm.status)
  return query
}

async function queryOrders(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const response = await designOrderApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载设计订单列表失败')
      toast.showErrorToast(response.message || '加载设计订单列表失败')
      return
    }
    const rows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeOrder)
    total.value = Number(response.total ?? rows.length) || 0
    loaded.value = true
    completePaging(rows, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载设计订单列表失败')
    toast.showErrorToast(error?.message || '加载设计订单列表失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  orderRows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  orderRows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryOrders()
}

function handleSearch() {
  refreshList()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterVisible.value = false
  filterPopup.value?.close?.()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function resetFilter() {
  queryForm.keyword = ''
  queryForm.status = ''
  closeFilter()
  refreshList()
}

async function openDetail(row = {}) {
  const requestId = row.requestId || row.id
  if (!requestId) {
    toast.showErrorToast('缺少设计订单标识')
    return
  }
  const loadSequence = ++detailLoadSequence
  activeRow.value = row
  detailLoadError.value = ''
  resetDetail({
    requestId,
    orderNo: row.orderNo,
    moldNo: row.moldNo,
    sourceLabel: row.sourceLabel,
    currentStatusLabel: row.statusLabel,
    createdAt: row.createdAt,
  })
  detailLoading.value = true
  detailPopup.value?.open?.('bottom')
  try {
    const response = await designOrderApi.detail(requestId)
    if (loadSequence !== detailLoadSequence) return
    if (responseCode(response) !== API_CODE_SUCCESS) {
      detailLoadError.value = orderFailureMessage(response, '加载设计订单详情失败')
      toast.showErrorToast(detailLoadError.value)
      if (isAccessDeniedResponse(response)) closeDetail()
      return
    }
    applyDetailPayload(response.data, requestId)
  } catch (error) {
    if (loadSequence !== detailLoadSequence) return
    detailLoadError.value = error?.message || '加载设计订单详情失败，请重试'
    toast.showErrorToast(detailLoadError.value)
  } finally {
    if (loadSequence === detailLoadSequence) detailLoading.value = false
  }
}

async function retryDetail() {
  if (detailLoading.value) return
  const row = activeRow.value || {
    requestId: detail.requestId,
    orderNo: detail.orderNo,
    moldNo: detail.moldNo,
    sourceLabel: detail.sourceLabel,
    statusLabel: detail.currentStatusLabel,
    createdAt: detail.createdAt,
  }
  if (!row.requestId && !row.id) return
  await openDetail(row)
}

function closeDetail() {
  detailLoadSequence += 1
  detailLoading.value = false
  detailLoadError.value = ''
  if (!itemEditSubmitting.value) itemEditPopup.value?.close?.()
  detailPopup.value?.close?.()
  activeRow.value = null
  resetDetail()
}

function onDetailPopupChange(event) {
  if (!event?.show) {
    detailLoadSequence += 1
    detailLoading.value = false
    detailLoadError.value = ''
    activeRow.value = null
    resetDetail()
  }
}

function resetItemEdit() {
  activeEditItem.value = null
  itemEditForm.materialMark = ''
  itemEditForm.specification = ''
  itemEditForm.modifyReason = ''
}

function openItemEdit(item = {}) {
  if (!item.editable) {
    toast.showErrorToast(displayText(item.editBlockedReason, '当前物料禁止修改'))
    return
  }
  if (!item.id) {
    toast.showErrorToast('物料明细缺少标识')
    return
  }
  activeEditItem.value = item
  itemEditForm.materialMark = trimText(item.materialMark)
  itemEditForm.specification = trimText(item.specification)
  itemEditForm.modifyReason = trimText(item.modifyReason)
  itemEditPopup.value?.open?.('bottom')
}

function closeItemEdit() {
  if (!itemEditSubmitting.value) itemEditPopup.value?.close?.()
}

function onItemEditPopupChange(event) {
  if (!event?.show && !itemEditSubmitting.value) resetItemEdit()
}

async function saveItemEdit() {
  if (itemEditSubmitting.value) return
  const item = activeEditItem.value
  if (!item?.id) {
    toast.showErrorToast('物料明细缺少标识')
    return
  }
  const materialMark = trimText(itemEditForm.materialMark)
  const specification = trimText(itemEditForm.specification)
  const modifyReason = trimText(itemEditForm.modifyReason)
  if (!modifyReason) {
    toast.showErrorToast('请填写修改原因')
    return
  }
  if (materialMark === trimText(item.materialMark) && specification === trimText(item.specification)) {
    toast.showErrorToast('未检测到变更')
    return
  }

  let saved = false
  itemEditSubmitting.value = true
  try {
    const response = await designOrderApi.updateItem(item.id, {
      materialMark,
      specification,
      modifyReason,
    })
    if (response.code !== API_CODE_SUCCESS) {
      if (isAccessDeniedResponse(response)) closeDetail()
      throw new Error(orderFailureMessage(response, '修改设计订单明细失败'))
    }
    saved = true
    toast.showSuccessToast('修改成功')
    itemEditPopup.value?.close?.()
    try {
      await refreshCurrentDetail()
    } catch (error) {
      toast.showErrorToast(error?.message || '修改已保存，但详情刷新失败')
    }
  } catch (error) {
    toast.showErrorToast(isAccessDeniedResponse(error) ? DESIGN_ORDER_ACCESS_DENIED_MESSAGE : (error?.message || '修改设计订单明细失败'))
  } finally {
    itemEditSubmitting.value = false
    if (saved) resetItemEdit()
  }
}

function confirmApprove() {
  if (!detail.requestId || submitting.value) return
  uni.showModal({
    title: '审批通过',
    content: '确认审批通过？已选择的闲置料会保留，未选择的物料将正常采购。',
    confirmText: '确认通过',
    confirmColor: '#2563eb',
    success: async (result) => {
      if (!result.confirm) return
      await approveCurrentOrder()
    },
  })
}

async function approveCurrentOrder() {
  submitting.value = true
  try {
    if (!detail.approvalVersion) {
      toast.showErrorToast('审批详情缺少物料版本，请刷新详情后再审批')
      return
    }
    const response = await designOrderApi.approve(detail.requestId, { approvalVersion: detail.approvalVersion })
    if (response.code !== API_CODE_SUCCESS) {
      showOrderFailure(response, '设计订单审批通过失败', true)
      return
    }
    toast.showSuccessToast('审批通过')
    await openDetail({ requestId: detail.requestId, orderNo: detail.orderNo })
    refreshList()
  } finally {
    submitting.value = false
  }
}

function confirmResubmit() {
  if (!detail.requestId || resubmitting.value) return
  uni.showModal({
    title: '重新提交设计订单',
    content: '确认补充资料后重新提交当前设计订单审批？',
    confirmText: '重新提交',
    confirmColor: '#2563eb',
    success: async (result) => {
      if (!result.confirm) return
      await resubmitCurrentOrder()
    },
  })
}

async function resubmitCurrentOrder() {
  resubmitting.value = true
  try {
    const response = await designOrderApi.resubmit(detail.requestId)
    if (response.code !== API_CODE_SUCCESS) {
      showOrderFailure(response, '设计订单重新提交失败', true)
      return
    }
    toast.showSuccessToast('重新提交成功')
    await openDetail({ requestId: detail.requestId, orderNo: detail.orderNo })
    refreshList()
  } finally {
    resubmitting.value = false
  }
}

function orderRequestId(item = {}) {
  return item.requestId ?? item.request_id ?? item.id ?? ''
}

function confirmRemoveOrder(item = {}) {
  const requestId = orderRequestId(item)
  if (!requestId || removingRequestId.value) return
  uni.showModal({
    title: '删除设计订单',
    content: '确认删除该设计订单？删除后会释放已占用的闲置料，并从设计订单和采购审批中移除。',
    confirmText: '确认删除',
    confirmColor: '#dc2626',
    success: async (result) => {
      if (!result.confirm) return
      await removeOrder(requestId)
    },
  })
}

async function removeOrder(requestId) {
  removingRequestId.value = String(requestId)
  try {
    const response = await designOrderApi.remove(requestId)
    if (response.code !== API_CODE_SUCCESS) {
      showOrderFailure(response, '删除设计订单失败', String(detail.requestId || '') === String(requestId))
      return
    }
    toast.showSuccessToast('删除成功')
    // Close the detail sheet when the order it shows has just been removed.
    if (String(detail.requestId || '') === String(requestId)) {
      closeDetail()
    }
    refreshList()
  } finally {
    removingRequestId.value = ''
  }
}

async function initPage(options = {}) {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  if (options.keyword) {
    queryForm.keyword = String(options.keyword)
  }
  if (options.requestId) {
    routeRequestId.value = String(options.requestId)
  }
  initialized.value = true
  await nextTick()
  refreshList()
  if (routeRequestId.value) {
    await openDetail({ requestId: routeRequestId.value })
  }
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.order-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.order-main,.popup-title-wrap,.material-main,.node-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.order-head,.card-foot,.foot-actions,.filter-actions,.popup-head,.form-actions,.section-row,.material-head,.progress-node { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn { margin:0; padding:0; border:0; }
.filter-btn { width:168rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:18rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.order-subtitle,.empty-desc,.popup-subtitle,.material-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.order-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.order-card { padding:22rpx; }
.order-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.order-title,.popup-title,.empty-title,.material-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill { flex-shrink:0; max-width:180rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; background:#eff6ff; border:2rpx solid #bfdbfe; color:#2563eb; box-sizing:border-box; }
.status-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.metric-grid { display:grid; grid-template-columns:.8fr 1fr .8fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:28rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.foot-actions { flex-shrink:0; gap:10rpx; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.danger-btn { background:#fef2f2; border:2rpx solid #fecaca; color:#dc2626; }
.danger-btn[disabled] { opacity:.6; }
.mini-btn { width:104rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.popup-panel { max-height:84vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; }
.detail-panel { max-height:92vh; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding-bottom:18rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; font-weight:900; color:#334155; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-scroll { max-height:70vh; }
.detail-loading,.detail-load-error,.mini-empty { min-height:160rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.detail-load-error { flex-direction:column; gap:16rpx; padding:24rpx; text-align:center; color:#b91c1c; line-height:1.45; box-sizing:border-box; }
.detail-section { margin-top:20rpx; padding:20rpx; border-radius:18rpx; background:#fff; border:2rpx solid #eef2f7; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#f8fafc; }
.detail-item text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.remark-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fffbeb; color:#92400e; font-size:23rpx; line-height:1.45; }
.remark-box text { display:block; word-break:break-word; }
.remark-label { margin-bottom:4rpx; color:#c2410c; font-weight:900; }
.abnormal-remark { background:#fef2f2; color:#b91c1c; }
.section-row,.material-head { align-items:center; justify-content:space-between; gap:16rpx; }
.section-label { font-size:27rpx; font-weight:900; color:#0f172a; }
.section-count { color:#94a3b8; font-size:22rpx; }
.progress-list { margin-top:14rpx; display:flex; flex-direction:column; gap:12rpx; }
.progress-node { align-items:center; gap:14rpx; padding:14rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.progress-node.current { background:#eff6ff; border-color:#bfdbfe; }
.progress-node.completed { background:#ecfdf5; border-color:#bbf7d0; }
.node-step { width:44rpx; height:44rpx; border-radius:50%; background:#e2e8f0; color:#64748b; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; }
.progress-node.current .node-step { background:#2563eb; color:#fff; }
.progress-node.completed .node-step { background:#16a34a; color:#fff; }
.node-main text:first-child { display:block; font-size:25rpx; font-weight:900; color:#0f172a; }
.node-main text:last-child { display:block; margin-top:4rpx; font-size:21rpx; color:#94a3b8; }
.approval-list { margin-top:14rpx; display:flex; flex-direction:column; gap:12rpx; }
.approval-row { min-height:72rpx; padding:12rpx 16rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; box-sizing:border-box; }
.approval-row.stage { background:#eff6ff; border-color:#bfdbfe; }
.approval-row.node { background:#f5f3ff; border-color:#ddd6fe; }
.approval-row.result { background:#fff7ed; border-color:#fed7aa; }
.approval-label { flex-shrink:0; color:#64748b; font-size:22rpx; font-weight:800; }
.approval-value { min-width:0; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; text-align:right; word-break:break-all; }
.approval-row.stage .approval-value { color:#2563eb; }
.approval-row.node .approval-value { color:#7c3aed; }
.approval-row.result .approval-value { color:#ea580c; }
.summary-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:14rpx; }
.summary-pill { min-width:0; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.summary-pill text:first-child { display:block; font-size:30rpx; font-weight:900; color:#0f172a; }
.summary-pill text:last-child { display:block; margin-top:6rpx; font-size:22rpx; color:#64748b; }
.summary-pill.success { background:#ecfdf5; border-color:#bbf7d0; }
.summary-pill.warning { background:#fffbeb; border-color:#fde68a; }
.summary-pill.primary { background:#eff6ff; border-color:#bfdbfe; }
.material-card { margin-top:14rpx; padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.item-status { flex-shrink:0; padding:7rpx 12rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; }
.item-status text { font-size:21rpx; font-weight:900; }
.material-meta { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:12rpx; }
.material-meta text { padding:7rpx 12rpx; border-radius:999rpx; background:#fff; color:#64748b; font-size:21rpx; }
.material-drawing { margin-top:14rpx; padding:14rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; }
.material-drawing-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.material-drawing-label { color:#334155; font-size:22rpx; font-weight:900; }
.drawing-status { padding:6rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.drawing-status.ready { border:2rpx solid #bbf7d0; background:#f0fdf4; color:#15803d; }
.drawing-status.empty { border:2rpx solid #e2e8f0; background:#f8fafc; color:#94a3b8; }
.drawing-status.unavailable { border:2rpx solid #fecaca; background:#fef2f2; color:#b91c1c; }
.drawing-actions { display:flex; align-items:center; justify-content:flex-end; gap:10rpx; margin-top:12rpx; }
.drawing-action { width:auto; height:52rpx; min-height:52rpx; margin:0; padding:0 16rpx; border-radius:10rpx; display:flex; align-items:center; justify-content:center; gap:6rpx; font-size:21rpx; font-weight:900; }
.drawing-action.preview { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.drawing-action.download { border:2rpx solid #bbf7d0; background:#f0fdf4; color:#15803d; }
.modify-reason { margin-top:12rpx; padding:12rpx; border-radius:14rpx; background:#fff7ed; color:#9a3412; font-size:22rpx; line-height:1.45; display:flex; flex-direction:column; gap:4rpx; }
.modify-reason text:first-child { color:#c2410c; font-weight:900; }
.material-actions { min-height:54rpx; margin-top:12rpx; padding-top:12rpx; border-top:2rpx solid #e2e8f0; display:flex; align-items:center; justify-content:flex-end; gap:12rpx; }
.edit-blocked-reason { flex:1; min-width:0; color:#94a3b8; font-size:20rpx; line-height:1.4; word-break:break-word; }
.material-edit-btn { width:auto; height:54rpx; min-height:54rpx; margin:0; padding:0 22rpx; border:2rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.technical-requirement-list { margin-top:14rpx; padding:4rpx 0; }
.technical-requirement-row { display:flex; align-items:flex-start; gap:10rpx; padding:9rpx 0; color:#334155; font-size:23rpx; line-height:1.55; }
.technical-requirement-sequence { flex:0 0 38rpx; color:#2563eb; font-weight:900; text-align:right; }
.technical-requirement-text { flex:1; min-width:0; word-break:break-word; }
.tolerance-table-scroll { width:100%; margin-top:14rpx; border:2rpx solid #dbe5f1; border-radius:14rpx; box-sizing:border-box; }
.tolerance-table { width:930rpx; background:#fff; }
.tolerance-row { min-height:72rpx; display:grid; grid-template-columns:90rpx 240rpx 200rpx 200rpx 200rpx; border-top:2rpx solid #e2e8f0; box-sizing:border-box; }
.tolerance-row:first-child { border-top:0; }
.tolerance-row text { min-width:0; padding:14rpx 12rpx; border-left:2rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; box-sizing:border-box; }
.tolerance-row text:first-child { border-left:0; text-align:center; }
.tolerance-head { min-height:66rpx; background:#f8fafc; }
.tolerance-head text { color:#475569; font-weight:900; display:flex; align-items:center; }
.tolerance-head text:first-child { justify-content:center; }
.item-edit-panel { max-height:88vh; display:flex; flex-direction:column; }
.item-edit-body { flex:1; min-height:0; max-height:64vh; padding-bottom:8rpx; box-sizing:border-box; }
.item-edit-context { margin-top:18rpx; padding:16rpx; border:2rpx solid #dbe5f1; border-radius:16rpx; background:#f8fafc; display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.item-edit-context view { min-width:0; }
.item-edit-context text:first-child { display:block; color:#94a3b8; font-size:20rpx; }
.item-edit-context text:last-child { display:block; margin-top:5rpx; color:#0f172a; font-size:24rpx; font-weight:900; word-break:break-word; }
.required-label::after { content:' *'; color:#dc2626; }
.form-input,.form-textarea { width:100%; border:2rpx solid #dbe5f1; border-radius:14rpx; background:#fff; color:#0f172a; font-size:25rpx; box-sizing:border-box; }
.form-input { height:76rpx; padding:0 18rpx; }
.form-textarea { min-height:150rpx; padding:16rpx 18rpx; line-height:1.5; }
.form-placeholder { color:#94a3b8; }
.item-edit-actions { flex:0 0 auto; margin-top:18rpx; }
.item-edit-actions button[disabled],.popup-close[disabled] { opacity:.55; }
.idle-box { margin-top:12rpx; padding:12rpx; border-radius:14rpx; background:#f0fdf4; color:#16a34a; font-size:22rpx; line-height:1.45; display:flex; flex-direction:column; gap:4rpx; }
.idle-actions { display:flex; flex-wrap:wrap; gap:10rpx; margin-top:12rpx; }
.idle-action { width:auto; height:54rpx; min-height:54rpx; margin:0; padding:0 16rpx; border-radius:12rpx; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.idle-action.choose { border:2rpx solid #fdba74; background:#fff7ed; color:#c2410c; }
.idle-action.release { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.idle-action[disabled] { opacity:.55; }
.idle-decision-dialog { width:640rpx; max-width:92vw; max-height:78vh; border-radius:18rpx; background:#fff; box-shadow:0 30rpx 80rpx rgba(15,23,42,.22); display:flex; flex-direction:column; overflow:hidden; }
.idle-decision-head { flex:0 0 auto; padding:20rpx 20rpx 16rpx; border-bottom:2rpx solid #e2e8f0; display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.idle-decision-head view { min-width:0; display:grid; gap:6rpx; }
.idle-decision-head view text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.idle-decision-head view text:last-child { color:#c2410c; font-size:21rpx; line-height:1.4; word-break:break-word; }
.idle-decision-body { flex:1; min-height:0; max-height:56vh; padding:16rpx 20rpx; box-sizing:border-box; }
.idle-candidate-card { padding:16rpx 0; border-bottom:2rpx solid #e2e8f0; display:grid; gap:8rpx; }
.idle-candidate-card:last-child { border-bottom:0; }
.idle-candidate-title { color:#0f172a; font-size:24rpx; font-weight:900; }
.idle-candidate-detail { color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.idle-candidate-note { color:#64748b; font-size:20rpx; line-height:1.4; word-break:break-word; }
.idle-candidate-actions { display:flex; align-items:center; justify-content:flex-end; gap:10rpx; }
.idle-candidate-actions button,.idle-decision-footer button { width:auto; height:50rpx; min-height:50rpx; margin:0; padding:0 18rpx; border:0; border-radius:10rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:900; }
.idle-candidate-actions button:last-child { border:2rpx solid #bfdbfe; background:#eff6ff; color:#2563eb; }
.idle-decision-footer { flex:0 0 auto; padding:14rpx 20rpx 20rpx; border-top:2rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.idle-decision-footer text { flex:1; min-width:0; color:#b91c1c; font-size:20rpx; line-height:1.35; }
.idle-decision-footer button { border:2rpx solid #cbd5e1; background:#f1f5f9; color:#334155; }
.idle-candidate-actions button[disabled],.idle-decision-footer button[disabled] { opacity:.55; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.foot-actions,.filter-actions,.form-actions,.material-meta,.material-actions,.drawing-actions,.progress-list,.approval-list,.technical-requirement-row { gap:0; }
.query-toolbar > * + *,.foot-actions > * + *,.filter-actions > * + *,.form-actions > * + *,.material-meta > * + *,.drawing-actions > * + * { margin-left:12rpx; }
.progress-list > * + * { margin-top:12rpx; }
.approval-list > * + * { margin-top:12rpx; }
.technical-requirement-row > * + * { margin-left:10rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
