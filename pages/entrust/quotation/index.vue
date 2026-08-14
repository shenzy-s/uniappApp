<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="displayRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryList"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-head">
              <view>
                <text class="page-title">报价管理</text>
                <text class="page-subtitle">待处理 {{ pendingTodoCount }} 项 / 共 {{ rows.length }} 项</text>
              </view>
              <view class="summary-badge">
                <text>{{ activeStatusLabel }}</text>
              </view>
            </view>
            <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
              <view class="status-tabs-inner">
                <view
                  v-for="item in statusOptions"
                  :key="item.value"
                  :class="statusTabClass(item.value)"
                  @click="selectStatus(item.value)"
                >
                  <text>{{ item.label }}</text>
                  <text class="status-count">{{ statusCount(item.value) }}</text>
                </view>
              </view>
            </scroll-view>
          </view>
        </view>
      </template>

      <view v-if="loaded && displayRows.length === 0" class="empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">{{ emptyTitle }}</text>
        <text class="empty-desc">{{ emptyDesc }}</text>
      </view>

      <view v-else class="card-list">
        <view v-for="item in displayRows" :key="item.record_key || item.invitation_id" class="inquiry-card">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ displayText(item.title) }}</text>
              <text class="card-subtitle">{{ displayText(item.customer_name) }} / {{ displayText(item.order_no) }}</text>
            </view>
            <uni-tag :text="invitationStatusText(item.invitation_status)" :type="statusTagType(item.invitation_status)" size="small" :circle="true" />
          </view>

          <view class="deadline-row">
            <view :class="deadlineClass(item)">
              <text class="deadline-label">报价截止</text>
              <text class="deadline-value">{{ formatDateText(item.deadline) }}</text>
              <text class="deadline-tip">{{ deadlineTip(item) }}</text>
            </view>
            <view class="deadline-cell">
              <text class="deadline-label">交付日期</text>
              <text class="deadline-value">{{ formatDateText(item.delivery_date) }}</text>
            </view>
          </view>

          <view class="info-line">
            <text>询价 {{ formatDateText(item.inquiry_date) }}</text>
            <text>{{ materialText(item.material_preparation) }}</text>
            <text>{{ (item.scope_json || []).length }} 项明细</text>
          </view>

          <view class="quick-actions">
            <button class="quick-btn" @click="openInquiryPreview(item)">
              <uni-icons type="eye" size="15" color="#334155" />
              <text>询价</text>
            </button>
            <button class="quick-btn" @click="goDrawingByScope(item.scope_json)">
              <uni-icons type="folder-add" size="15" color="#334155" />
              <text>图纸</text>
            </button>
            <button v-if="hasDraft(item) && !isErpQuoteTask(item)" class="quick-btn warning" @click="openQuotationPreview(item)">
              <uni-icons type="paperclip" size="15" color="#d97706" />
              <text>报价单</text>
            </button>
            <button class="quick-btn" @click="goChat(item)">
              <uni-icons type="chatboxes" size="15" color="#334155" />
              <text>对话</text>
            </button>
          </view>

          <view class="action-row">
            <button v-if="canQuote(item)" class="primary-btn action-btn" @click="openQuote(item)">{{ item.invitation_status === 'draft_quoted' ? '继续报价' : '填写报价' }}</button>
            <button v-if="item.invitation_status === 'draft_quoted'" class="success-btn action-btn" @click="sendDraftQuote(item)">发送报价</button>
            <button v-if="canQuote(item) && !isErpQuoteTask(item)" class="danger-btn action-btn" @click="openDecline(item)">拒绝</button>
            <view v-if="item.invitation_status === 'quoted'" class="result-text success">已发送报价</view>
            <view v-if="item.invitation_status === 'declined'" class="result-text danger">已拒绝询价</view>
          </view>
        </view>
      </view>
    </z-paging>

    <uni-popup ref="quotePopup" type="bottom" background-color="#ffffff">
      <view class="sheet quote-sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">填写报价</text>
            <text class="sheet-subtitle">{{ displayText(currentItem.title) }}</text>
          </view>
          <button class="sheet-close" @click="closeQuote">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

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
            <text class="context-label">截止</text>
            <text class="context-value">{{ formatDateText(currentItem.deadline) }}</text>
          </view>
        </view>

        <view class="erp-quote-tip">
          当前报价按含税价提交，默认税率 13%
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
                <text class="line-subtitle">{{ displayText(line.part_name) }} / {{ displayText(line.material) }}</text>
              </view>
              <text class="qty-text">x{{ formatNumberText(line.qty, 0) }}</text>
            </view>
            <view class="line-meta">
              <text>模具 {{ displayText(line.mold_code) }}</text>
              <text>参考 {{ formatMoney(line.total_amount) }}</text>
            </view>
            <view class="line-input-row">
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

        <view class="field-block">
          <text class="field-label">备注</text>
          <textarea v-model="quoteForm.note" class="textarea" placeholder="选填" placeholder-class="placeholder" />
        </view>
        </scroll-view>

        <view class="sheet-actions">
          <button v-if="!isErpQuoteTask(currentItem)" class="ghost-btn action-btn" :disabled="submitting" @click="saveDraft">保存草稿</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="submitQuote">{{ submitting ? '提交中...' : '提交报价' }}</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="previewPopup" type="bottom" background-color="#ffffff">
      <view class="sheet preview-sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">{{ previewMode === 'quotation' ? '报价单预览' : '询价单预览' }}</text>
            <text class="sheet-subtitle">{{ displayText(currentItem.title) }}</text>
          </view>
          <button class="sheet-close" @click="closePreview">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view class="preview-scroll" scroll-y>
          <template v-if="previewMode === 'inquiry'">
            <view class="preview-info">
              <view class="preview-info-item">
                <text class="preview-label">客户</text>
                <text class="preview-value">{{ displayText(currentItem.customer_name) }}</text>
              </view>
              <view class="preview-info-item">
                <text class="preview-label">订单号</text>
                <text class="preview-value">{{ displayText(currentItem.order_no) }}</text>
              </view>
              <view class="preview-info-item">
                <text class="preview-label">询价日期</text>
                <text class="preview-value">{{ formatDateText(currentItem.inquiry_date) }}</text>
              </view>
              <view class="preview-info-item">
                <text class="preview-label">截止日期</text>
                <text class="preview-value">{{ formatDateText(currentItem.deadline) }}</text>
              </view>
              <view class="preview-info-item">
                <text class="preview-label">交付日期</text>
                <text class="preview-value">{{ formatDateText(currentItem.delivery_date) }}</text>
              </view>
              <view class="preview-info-item">
                <text class="preview-label">备料情况</text>
                <text class="preview-value">{{ materialText(currentItem.material_preparation) }}</text>
              </view>
            </view>

            <view class="preview-section-head">
              <text class="preview-section-title">询价明细</text>
              <text class="preview-section-count">{{ previewLines.length }} 项</text>
            </view>

            <view v-for="(line, index) in previewLines" :key="lineKey(line, index)" class="inquiry-preview-card">
              <view class="preview-line-head">
                <view class="preview-line-main">
                  <text class="line-title">{{ displayText(line.part_no || line.part_code) }}</text>
                  <text class="line-subtitle">{{ displayText(line.part_name) }}</text>
                </view>
                <text class="qty-text">x{{ formatNumberText(line.qty, 0) }}</text>
              </view>
              <view class="preview-detail-grid">
                <view class="preview-detail-item">
                  <text class="preview-label">模具号</text>
                  <text class="preview-value">{{ displayText(line.mold_code) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">材料</text>
                  <text class="preview-value">{{ displayText(line.material) }}</text>
                </view>
                <view class="preview-detail-item wide">
                  <text class="preview-label">规格</text>
                  <text class="preview-value">{{ displayText(line.spec) }}</text>
                </view>
                <view class="preview-detail-item wide">
                  <text class="preview-label">所需工艺</text>
                  <text class="preview-value">{{ processText(line.processes) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">参考单价</text>
                  <text class="preview-value price">{{ formatMoney(line.unit_price) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">参考合计</text>
                  <text class="preview-value price">{{ formatMoney(line.total_amount) }}</text>
                </view>
              </view>
            </view>

            <view class="preview-total-row">
              <text>参考总价</text>
              <text>{{ formatMoney(previewRefTotal) }}</text>
            </view>
          </template>

          <template v-else>
            <view class="preview-info">
              <view class="preview-info-item">
                <text class="preview-label">客户</text>
                <text class="preview-value">{{ displayText(currentItem.customer_name) }}</text>
              </view>
              <view class="preview-info-item">
                <text class="preview-label">订单号</text>
                <text class="preview-value">{{ displayText(currentItem.order_no) }}</text>
              </view>
              <view class="preview-info-item">
                <text class="preview-label">交付日期</text>
                <text class="preview-value">{{ formatDateText(currentItem.delivery_date) }}</text>
              </view>
            </view>

            <view class="preview-section-head">
              <text class="preview-section-title">报价明细</text>
              <text class="preview-section-count">{{ quotationPreviewLines.length }} 项</text>
            </view>

            <view v-for="(line, index) in quotationPreviewLines" :key="lineKey(line, index)" class="quotation-preview-card">
              <view class="preview-line-head">
                <view class="preview-line-main">
                  <text class="line-title">{{ displayText(line.part_no) }}</text>
                  <text class="line-subtitle">{{ displayText(line.part_name) }} / {{ displayText(line.material) }}</text>
                </view>
                <text class="qty-text">x{{ formatNumberText(line.qty, 0) }}</text>
              </view>
              <view class="preview-detail-grid">
                <view class="preview-detail-item">
                  <text class="preview-label">模具号</text>
                  <text class="preview-value">{{ displayText(line.mold_code) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">规格</text>
                  <text class="preview-value">{{ displayText(line.spec) }}</text>
                </view>
                <view class="preview-detail-item wide">
                  <text class="preview-label">所需工艺</text>
                  <text class="preview-value">{{ processText(line.processes) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">参考加工费</text>
                  <text class="preview-value">{{ formatMoney(line.processing_fee) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">参考热处理费</text>
                  <text class="preview-value">{{ formatMoney(line.heat_treatment_fee) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">参考单价</text>
                  <text class="preview-value">{{ formatMoney(line.unit_price_ref) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">参考合计</text>
                  <text class="preview-value">{{ formatMoney(line.total_amount) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">报价单价</text>
                  <text class="preview-value price">{{ formatMoney(line.unit_price) }}</text>
                </view>
                <view class="preview-detail-item">
                  <text class="preview-label">报价总计</text>
                  <text class="preview-value price">{{ formatMoney(line.total_price) }}</text>
                </view>
              </view>
            </view>

            <view class="preview-total-row">
              <text>报价合计</text>
              <text>{{ formatMoney(quotationPreviewTotal) }}</text>
            </view>
          </template>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="declinePopup" type="bottom" background-color="#ffffff">
      <view class="sheet">
        <view class="sheet-head">
          <view class="sheet-main">
            <text class="sheet-title">拒绝询价</text>
            <text class="sheet-subtitle">{{ displayText(currentItem.title) }}</text>
          </view>
          <button class="sheet-close" @click="closeDecline">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="field-label required">拒绝备注</text>
          <textarea v-model="declineRemark" class="textarea" placeholder="请填写拒绝理由" placeholder-class="placeholder" />
        </view>
        <button class="danger-btn full-btn" :disabled="submitting" @click="confirmDecline">确认拒绝</button>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { authGuard } from '../router/guard'
import { entrustQuotationApi } from '../api/entrust/quotation'
import { supplierApi } from '../api/supplier/supplier'
import { supplierQuoteApi } from '../api/supplier/quote'
import { useToast } from '../hooks/useToast'
import {
  displayText,
  firstPartFromScope,
  formatDateText,
  formatMoney,
  formatNumberText,
  invitationStatusText,
  parseNumberInput,
  trimText,
} from '../utils/processorShared'

const toast = useToast()
const paging = ref(null)
const quotePopup = ref(null)
const previewPopup = ref(null)
const declinePopup = ref(null)
const rows = ref([])
const displayRows = ref([])
const loaded = ref(false)
const initialized = ref(false)
const firstShowHandled = ref(false)
const submitting = ref(false)
const queryStatus = ref('')
const routeProjectNo = ref('')
const currentItem = ref({})
const quoteLines = ref([])
const quoteForm = reactive({ deliveryDate: '', note: '' })
const previewMode = ref('inquiry')
const declineRemark = ref('')
let pendingOptions = {}

const QUOTE_META_PART_NO = '__QUOTE_META__'
const statusOptions = [
  { label: '全部', value: '' },
  { label: '待填', value: 'sent' },
  { label: '草稿', value: 'draft_quoted' },
  { label: '已报价', value: 'quoted' },
  { label: '已拒绝', value: 'declined' },
]

const filteredList = computed(() => {
  return rows.value.filter((item) => {
    if (queryStatus.value && item.invitation_status !== queryStatus.value) return false
    if (!routeProjectNo.value) return true
    return JSON.stringify(item).includes(routeProjectNo.value)
  })
})

const previewLines = computed(() => {
  if (previewMode.value === 'quotation') {
    return (currentItem.value.draft_quote_json || []).filter((item) => item.part_no !== QUOTE_META_PART_NO)
  }
  return currentItem.value.scope_json || []
})

const quoteTotalText = computed(() => formatMoney(quoteTotal()))
const pendingTodoCount = computed(() => statusCount('sent') + statusCount('draft_quoted'))
const activeStatusOption = computed(() => statusOptions.find((item) => item.value === queryStatus.value) || statusOptions[0])
const activeStatusLabel = computed(() => activeStatusOption.value?.label || '全部')
const emptyTitle = computed(() => (queryStatus.value ? `暂无${activeStatusLabel.value}询价` : '暂无询价邀请'))
const emptyDesc = computed(() => (queryStatus.value ? '可切换其他状态查看，或下拉刷新' : '下拉刷新后重试'))
const previewRefTotal = computed(() =>
  (currentItem.value.scope_json || []).reduce((sum, item) => sum + Number(item.total_amount || 0), 0)
)
const quotationPreviewLines = computed(() => buildQuotationPreviewLines(currentItem.value))
const quotationPreviewTotal = computed(() =>
  quotationPreviewLines.value.reduce((sum, line) => sum + quotationLineTotal(line), 0)
)

function firstText(...values) {
  for (const value of values) {
    const text = trimText(value)
    if (text) return text
  }
  return ''
}

function normalizeSupplierQuoteScope(row = {}) {
  const payload = row.payload && typeof row.payload === 'object' ? row.payload : {}
  const order = row.order && typeof row.order === 'object' ? row.order : {}
  const source = Array.isArray(payload.details)
    ? payload.details
    : (Array.isArray(order.details) ? order.details : [])

  if (!source.length) {
    return [{
      part_no: firstText(payload.materialNo, payload.partNo, payload.groupNo, row.purchaseOrderId, row.id),
      part_name: firstText(payload.materialName, payload.categoryName, payload.partName, order.orderNo, 'supplier quote task'),
      material: firstText(payload.materialMark, payload.materialName, payload.material),
      qty: Number(payload.quantity || payload.totalQuantity || 1) || 1,
      mold_code: firstText(payload.moldNo, order.moldNo),
      spec: firstText(payload.specification, payload.spec),
      processes: [],
      unit_price: Number(payload.unitPrice || 0) || 0,
      total_amount: Number(payload.totalAmount || 0) || 0,
    }]
  }

  return source.map((detail, index) => ({
    part_no: firstText(detail.materialNo, detail.material_no, detail.partNo, detail.part_no, detail.requestDetailId, `line-${index + 1}`),
    part_name: firstText(detail.materialName, detail.material_name, detail.partName, detail.part_name, payload.categoryName, 'supplier quote detail'),
    material: firstText(detail.materialMark, detail.material_mark, detail.materialName, detail.material_name, detail.material),
    qty: Number(detail.quantity || detail.group_quantity || detail.groupQuantity || detail.qty || 1) || 1,
    mold_code: firstText(detail.moldNo, detail.mold_no, payload.moldNo, order.moldNo),
    spec: firstText(detail.specification, detail.spec, detail.size),
    processes: Array.isArray(detail.processes) ? detail.processes : [],
    unit_price: Number(detail.unitPrice || detail.unit_price || 0) || 0,
    total_amount: Number(detail.totalPrice || detail.total_price || detail.totalAmount || 0) || 0,
  }))
}

function normalizeSupplierQuoteTask(row = {}) {
  const payload = row.payload && typeof row.payload === 'object' ? row.payload : {}
  const order = row.order && typeof row.order === 'object' ? row.order : {}
  const taskId = row.id ?? row.orderSupplierId ?? payload.dispatchId ?? payload.groupId ?? payload.groupNo
  const statusText = String(row.status ?? payload.status ?? order.status ?? '').toLowerCase()
  const invitationStatus = /quoted|submitted|replied|received/.test(statusText) ? 'quoted' : 'sent'

  return {
    invitation_id: `supplier-${taskId}`,
    invitation_status: invitationStatus,
    title: firstText(payload.groupNo, payload.requestNo, order.orderNo, row.purchaseOrderId, 'supplier quote task'),
    customer_name: firstText(row.supplierName, payload.supplierName, payload.buyerName, 'supplier quote'),
    order_no: firstText(payload.requestNo, payload.groupNo, order.requestNo, order.orderNo, row.purchaseOrderId),
    deadline: firstText(payload.deadlineAt, row.deadlineAt, payload.deliveryDate, row.publishedAt),
    delivery_date: firstText(payload.deliveryDate, row.deadlineAt, row.publishedAt),
    inquiry_date: firstText(row.publishedAt, payload.publishedAt, row.createdAt),
    material_preparation: 'supplier',
    scope_json: normalizeSupplierQuoteScope(row),
    draft_quote_json: [],
    source_type: 'supplier_agent_quote',
    task_type: 'supplier_quote',
    raw_task: row,
  }
}

function isSupplierQuoteTask(row = {}) {
  const payload = row.payload && typeof row.payload === 'object' ? row.payload : {}
  const order = row.order && typeof row.order === 'object' ? row.order : {}
  const status = String(row.status ?? payload.status ?? order.status ?? '').toLowerCase()
  const id = String(row.id ?? row.orderSupplierId ?? payload.itemKey ?? '')
  const purchaseOrderId = String(row.purchaseOrderId ?? row.purchase_order_id ?? '')
  const actions = Array.isArray(payload.actions) ? payload.actions.map((item) => String(item).toLowerCase()) : []
  return (
    id.startsWith('dispatch:') ||
    purchaseOrderId.startsWith('group:') ||
    status.includes('quote') ||
    Boolean(payload.requiresPrice) ||
    actions.includes('submit_quote')
  )
}

function isSupplierAgentQuote(item = {}) {
  return item.source_type === 'supplier_agent_quote' || item.task_type === 'supplier_quote'
}

function openSupplierAiTodo() {
  uni.navigateTo({ url: '/pages/supplier/residentAiConversation/index' })
}

function supplierResponseRows(response = {}) {
  if (typeof response === 'string') {
    try {
      return supplierResponseRows(JSON.parse(response))
    } catch (_error) {
      return []
    }
  }
  if (Array.isArray(response)) return response
  if (Array.isArray(response.data)) return response.data
  if (Array.isArray(response.rows)) return response.rows
  if (Array.isArray(response.items)) return response.items
  if (Array.isArray(response.data?.rows)) return response.data.rows
  if (Array.isArray(response.data?.items)) return response.data.items
  if (Array.isArray(response.data?.data)) return response.data.data
  return []
}

async function loadSupplierQuoteRows() {
  try {
    const supplierRes = await supplierApi.listSupplierBusinessTasks({ limit: 200, offset: 0 })
    if (supplierRes.code !== API_CODE_SUCCESS) return []
    return supplierResponseRows(supplierRes)
      .filter(isSupplierQuoteTask)
      .map(normalizeSupplierQuoteTask)
  } catch (_error) {
    return []
  }
}

function statusCount(status) {
  if (!status) return rows.value.length
  return rows.value.filter((item) => item.invitation_status === status).length
}

function isErpQuoteTask(item = {}) {
  return item.record_type === 'supplier_quote_task'
}

function erpInvitationStatus(status) {
  if (status === 'quote_replied') return 'quoted'
  if (['closed', 'cancelled'].includes(status)) return 'declined'
  return 'sent'
}

function normalizeErpTaskDetails(item = {}) {
  const payload = item.payload && typeof item.payload === 'object' ? item.payload : {}
  const details = Array.isArray(item.details) && item.details.length
    ? item.details
    : (Array.isArray(payload.details) ? payload.details : [])
  return details.map((detail = {}) => ({
    request_detail_id: detail.requestDetailId ?? detail.request_detail_id,
    part_no: detail.materialNo || detail.material_no || detail.part_no || '',
    part_name: detail.materialName || detail.material_name || detail.part_name || '',
    material: detail.material || detail.materialMark || detail.material_mark || '',
    spec: detail.specification || detail.spec || '',
    qty: detail.quantity ?? detail.groupQuantity ?? detail.group_quantity ?? detail.qty ?? 1,
    mold_code: detail.moldNo || detail.mold_no || item.moldNo || item.mold_no || payload.moldNo || payload.mold_no || '',
    processes: Array.isArray(detail.processes) ? detail.processes : [],
    unit_price: 0,
    total_amount: 0,
  }))
}

function normalizeErpQuoteTask(item = {}) {
  const taskId = item.id
  const payload = item.payload && typeof item.payload === 'object' ? item.payload : {}
  const sourceNo = item.sourceNo || item.source_no || payload.groupNo || payload.group_no || `报价任务 ${taskId}`
  return {
    ...item,
    record_type: 'supplier_quote_task',
    record_key: `supplier-quote-${taskId}`,
    quote_task_id: taskId,
    invitation_id: `supplier-quote-${taskId}`,
    invitation_status: erpInvitationStatus(item.status),
    title: `采购询价 - ${sourceNo}`,
    customer_name: '采购',
    order_no: sourceNo,
    deadline: item.deadlineAt || item.deadline_at,
    delivery_date: item.requiredDeliveryDate || item.required_delivery_date,
    inquiry_date: item.publishedAt || item.published_at,
    material_preparation: 'our_side',
    scope_json: normalizeErpTaskDetails(item),
    draft_quote_json: [],
  }
}

function statusTagType(status) {
  if (status === 'quoted') return 'success'
  if (status === 'declined') return 'error'
  if (status === 'draft_quoted') return 'warning'
  return 'default'
}

function statusTabClass(status) {
  const active = queryStatus.value === status ? ' active' : ''
  return `status-tab ${status || 'all'}${active}`
}

function materialText(value) {
  return value === 'supplier' ? '加工方备料' : '我方备料'
}

function processText(processes) {
  return Array.isArray(processes) && processes.length ? processes.join('、') : '-'
}

function partNoOf(item = {}) {
  return item.part_no || item.part_code || item.partNo || item.partCode || ''
}

function lineQty(item = {}) {
  const qty = Number(item.qty)
  return Number.isFinite(qty) && qty > 0 ? qty : 1
}

function quotationLineTotal(line = {}) {
  const savedTotal = Number(line.total_price || 0)
  if (savedTotal > 0) return savedTotal
  return Number(((Number(line.unit_price || 0)) * lineQty(line)).toFixed(2))
}

function buildQuotationPreviewLines(item = {}) {
  const scope = Array.isArray(item.scope_json) ? item.scope_json : []
  const drafts = (Array.isArray(item.draft_quote_json) ? item.draft_quote_json : [])
    .filter((line) => line.part_no !== QUOTE_META_PART_NO)
  const scopeMap = new Map(scope.map((part) => [partNoOf(part), part]))

  return drafts.map((draft) => {
    const scopeItem = scopeMap.get(partNoOf(draft)) || {}
    const qty = draft.qty || scopeItem.qty || 1
    return {
      ...scopeItem,
      ...draft,
      part_no: partNoOf(draft) || partNoOf(scopeItem),
      part_name: draft.part_name || scopeItem.part_name || '',
      material: draft.material || scopeItem.material || '',
      qty,
      mold_code: draft.mold_code || scopeItem.mold_code || '',
      spec: draft.spec || scopeItem.spec || '',
      processes: draft.processes || scopeItem.processes || [],
      processing_fee: scopeItem.processing_fee || 0,
      heat_treatment_fee: scopeItem.heat_treatment_fee || 0,
      unit_price_ref: scopeItem.unit_price || 0,
      total_amount: scopeItem.total_amount || 0,
      unit_price: Number(draft.unit_price || 0),
      total_price: quotationLineTotal({ ...draft, qty }),
    }
  })
}

function deadlineClass(item) {
  const text = trimText(item?.deadline)
  if (!text || ['quoted', 'declined'].includes(item?.invitation_status)) return 'deadline-cell'
  const deadline = new Date(`${text.slice(0, 10)}T23:59:59`)
  const diffDays = (deadline.getTime() - Date.now()) / (24 * 60 * 60 * 1000)
  if (Number.isNaN(diffDays)) return 'deadline-cell'
  if (diffDays < 0) return 'deadline-cell danger'
  if (diffDays <= 2) return 'deadline-cell warning'
  return 'deadline-cell'
}

function deadlineTip(item) {
  const text = trimText(item?.deadline)
  if (!text || ['quoted', 'declined'].includes(item?.invitation_status)) return ''
  const deadline = new Date(`${text.slice(0, 10)}T23:59:59`)
  const diffDays = Math.ceil((deadline.getTime() - Date.now()) / (24 * 60 * 60 * 1000))
  if (Number.isNaN(diffDays)) return ''
  if (diffDays < 0) return '已过期'
  if (diffDays === 0) return '今日截止'
  if (diffDays <= 2) return `${diffDays} 天内截止`
  return ''
}

function canQuote(item) {
  return ['sent', 'draft_quoted'].includes(item?.invitation_status)
}

function hasDraft(item) {
  return Array.isArray(item?.draft_quote_json) && item.draft_quote_json.length > 0
}

function lineKey(line, index) {
  return `${line.part_no || line.part_code || 'line'}-${index}`
}

function completePaging(success = true) {
  if (!paging.value) return
  const done = (result) => {
    if (result && typeof result.catch === 'function') result.catch(() => {})
  }
  if (success) displayRows.value = filteredList.value
  const list = Array.isArray(displayRows.value) ? displayRows.value : []
  if (success && typeof paging.value.completeByTotal === 'function') {
    done(paging.value.completeByTotal(list, list.length))
    return
  }
  if (success && typeof paging.value.complete === 'function') done(paging.value.complete(list))
  if (!success) {
    loaded.value = true
    displayRows.value = filteredList.value
    const fallbackList = Array.isArray(displayRows.value) ? displayRows.value : []
    if (typeof paging.value.completeByNoMore === 'function') done(paging.value.completeByNoMore(fallbackList, true, true))
    else if (typeof paging.value.complete === 'function') done(paging.value.complete(fallbackList))
    return
  }
}

function refreshList() {
  queryList()
}

function selectStatus(status) {
  if (queryStatus.value === status) return
  queryStatus.value = status
  displayRows.value = filteredList.value
  completePaging(true)
}

async function queryList() {
  if (!initialized.value) {
    completePaging(true)
    return
  }
  try {
    const [erpRes, legacyRes, supplierRows] = await Promise.all([
      supplierQuoteApi.listAllTasks(),
      entrustQuotationApi.listInvitations(),
      loadSupplierQuoteRows(),
    ])
    const erpSucceeded = Number(erpRes?.code) === API_CODE_SUCCESS
    const legacySucceeded = Number(legacyRes?.code) === API_CODE_SUCCESS
    if (!erpSucceeded && !legacySucceeded && !supplierRows.length) {
      toast.showErrorToast(erpRes?.message || legacyRes?.message || '加载询价失败')
      completePaging(false)
      return
    }
    const erpRows = erpSucceeded
      ? (erpRes.rows || erpRes.data?.rows || []).map(normalizeErpQuoteTask)
      : []
    const legacyRows = legacySucceeded
      ? (Array.isArray(legacyRes.data) ? legacyRes.data : legacyRes.rows || [])
      : []
    rows.value = [...erpRows, ...supplierRows, ...legacyRows]
    displayRows.value = filteredList.value
    loaded.value = true
    completePaging(true)
    nextTick(applyPendingRoute)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载询价失败')
    completePaging(false)
  }
}

function parseDraftMeta(draftList) {
  return (draftList || []).find((line) => line.part_no === QUOTE_META_PART_NO) || null
}

function dateValue(value) {
  return trimText(value).slice(0, 10)
}

function onDeliveryDateChange(event) {
  quoteForm.deliveryDate = event?.detail?.value || ''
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

function buildQuoteLines(item) {
  const drafts = (item.draft_quote_json || []).filter((line) => line.part_no !== QUOTE_META_PART_NO)
  return (item.scope_json || []).map((part) => {
    const draft = drafts.find((line) => line.part_no === (part.part_no || part.part_code)) || {}
    return {
      ...part,
      part_no: part.part_no || part.part_code,
      qty: part.qty || 1,
      unitPriceText: draft.unit_price ? String(draft.unit_price) : '',
    }
  })
}

function openQuote(item) {
  if (isSupplierAgentQuote(item)) {
    openSupplierAiTodo()
    return
  }
  currentItem.value = item
  const meta = parseDraftMeta(item.draft_quote_json)
  quoteForm.deliveryDate = dateValue(meta?.delivery_date || item.delivery_date)
  quoteForm.note = ''
  quoteLines.value = buildQuoteLines(item)
  quotePopup.value?.open()
}

function closeQuote() {
  quotePopup.value?.close()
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
  return quoteLines.value.reduce((sum, line) => sum + lineTotal(line), 0)
}

function buildDraftJson() {
  const lines = quoteLines.value.map((line) => ({
    part_no: line.part_no,
    part_name: line.part_name || '',
    qty: line.qty || 1,
    unit_price: parseNumberInput(line.unitPriceText) || 0,
    total_price: lineTotal(line),
  }))
  const meta = { part_no: QUOTE_META_PART_NO, delivery_date: quoteForm.deliveryDate || null }
  return [meta, ...lines]
}

function buildSubmitLines() {
  return quoteLines.value.map((line) => ({
    part_no: line.part_no,
    part_name: line.part_name || '',
    qty: line.qty || 1,
    unit_price: parseNumberInput(line.unitPriceText) || 0,
    total_price: lineTotal(line),
    quote_mode: 'item',
  }))
}

function validateQuote() {
  if (quoteLines.value.length && quoteLines.value.some((line) => !(parseNumberInput(line.unitPriceText) > 0))) {
    toast.showToast('请填写所有明细单价')
    return false
  }
  if (quoteTotal() <= 0) {
    toast.showToast('请填写报价')
    return false
  }
  return true
}

async function saveDraft() {
  if (!validateQuote()) return
  submitting.value = true
  try {
    const res = await entrustQuotationApi.saveDraftQuote(currentItem.value.invitation_id, { draft_quote_json: buildDraftJson() })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '保存失败')
      return
    }
    toast.showSuccessToast('草稿已保存')
    closeQuote()
    refreshList()
  } finally {
    submitting.value = false
  }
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
    if (isErpQuoteTask(currentItem.value)) {
      const linePrices = quoteLines.value.map((line, index) => ({
        requestDetailId: line.request_detail_id,
        detailIndex: index + 1,
        materialNo: line.part_no,
        materialName: line.part_name,
        specification: line.spec,
        quantity: Number(line.qty || 1),
        quotedPrice: parseNumberInput(line.unitPriceText) || 0,
      }))
      const erpRes = await supplierQuoteApi.submitTask(currentItem.value.quote_task_id, {
        totalPrice: quoteTotal(),
        linePrices,
        deliveryDate: `${quoteForm.deliveryDate}T00:00:00`,
        taxIncluded: true,
        taxRate: 13,
        remark: trimText(quoteForm.note),
        attachments: [],
      })
      if (Number(erpRes?.code) !== API_CODE_SUCCESS) {
        toast.showErrorToast(erpRes?.message || '发送失败')
        return
      }
      toast.showSuccessToast(erpRes?.message || '报价已发送')
      closeQuote()
      refreshList()
      return
    }
    await entrustQuotationApi.saveDraftQuote(currentItem.value.invitation_id, { draft_quote_json: buildDraftJson() })
    const res = await entrustQuotationApi.submitQuote(currentItem.value.invitation_id, {
      unit_price: quoteTotal(),
      delivery_date: quoteForm.deliveryDate,
      lines: buildSubmitLines(),
      note: trimText(quoteForm.note),
    })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '发送失败')
      return
    }
    toast.showSuccessToast('报价已发送')
    closeQuote()
    refreshList()
  } finally {
    submitting.value = false
  }
}

async function sendDraftQuote(item) {
  const meta = parseDraftMeta(item.draft_quote_json)
  const lines = (item.draft_quote_json || []).filter((line) => line.part_no !== QUOTE_META_PART_NO)
  const total = lines.reduce((sum, line) => sum + Number(line.total_price || 0), 0)
  if (!total) {
    toast.showToast('请先填写报价')
    return
  }
  const deliveryDate = dateValue(meta?.delivery_date || item.delivery_date)
  if (!deliveryDate) {
    toast.showToast('请选择承诺交付日期后再发送')
    openQuote(item)
    return
  }
  if (!(await confirmDeliveryDateIfNeeded(item.delivery_date, deliveryDate))) return
  const res = await entrustQuotationApi.submitQuote(item.invitation_id, {
    unit_price: total,
    delivery_date: deliveryDate,
    lines,
    note: '',
  })
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '发送失败')
    return
  }
  toast.showSuccessToast('报价已发送')
  refreshList()
}

function openInquiryPreview(item) {
  currentItem.value = item
  previewMode.value = 'inquiry'
  previewPopup.value?.open()
}

function openQuotationPreview(item) {
  currentItem.value = item
  previewMode.value = 'quotation'
  previewPopup.value?.open()
}

function closePreview() {
  previewPopup.value?.close()
}

function openDecline(item) {
  if (isSupplierAgentQuote(item)) {
    openSupplierAiTodo()
    return
  }
  currentItem.value = item
  declineRemark.value = ''
  declinePopup.value?.open()
}

function closeDecline() {
  declinePopup.value?.close()
}

async function confirmDecline() {
  if (!trimText(declineRemark.value)) {
    toast.showToast('请填写拒绝备注')
    return
  }
  submitting.value = true
  try {
    const res = await entrustQuotationApi.declineInvitation(currentItem.value.invitation_id, { decline_remark: trimText(declineRemark.value) })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '拒绝失败')
      return
    }
    toast.showSuccessToast('已拒绝')
    closeDecline()
    refreshList()
  } finally {
    submitting.value = false
  }
}

function goChat(item) {
  if (isSupplierAgentQuote(item)) {
    openSupplierAiTodo()
    return
  }
  const contact = displayText(item.customer_name || item.created_by_name || item.created_by, '询价方')
  uni.showToast({ title: `请在电脑端联系${contact}`, icon: 'none' })
}

function goDrawingByScope(scope) {
  const part = firstPartFromScope(scope || [])
  uni.navigateTo({ url: `/pages/processor/drawing/index?moldCode=${encodeURIComponent(part.moldCode)}&partCode=${encodeURIComponent(part.partCode)}` })
}

function applyPendingRoute() {
  const options = pendingOptions || {}
  if (options.status) queryStatus.value = String(options.status) === 'quote_pending' ? 'sent' : String(options.status)
  if (options.projectNo || options.project_no || options.groupNo || options.group_no) {
    routeProjectNo.value = String(options.projectNo || options.project_no || options.groupNo || options.group_no)
  }
  displayRows.value = filteredList.value
  const routeInvitationId = options.invitationId || options.invitation_id
  const routeTaskId = options.taskId || options.task_id || options.dispatchId || options.dispatch_id
  if ((routeInvitationId || routeTaskId || routeProjectNo.value) && options.action === 'quote') {
    const target = rows.value.find((item) => (
      (routeInvitationId && String(item.invitation_id) === String(routeInvitationId))
      || (routeTaskId && String(item.quote_task_id) === String(routeTaskId))
      || (routeProjectNo.value && String(item.order_no) === routeProjectNo.value)
    ))
    if (target && canQuote(target)) openQuote(target)
    pendingOptions = {}
  }
}

async function initPage(options = {}) {
  const passed = await authGuard(['supplier:quote:list', 'entrust:quotation:list', 'entrust:processor:inquiry'])
  if (!passed) return
  pendingOptions = options || {}
  if (options.status) queryStatus.value = String(options.status) === 'quote_pending' ? 'sent' : String(options.status)
  if (options.projectNo || options.project_no || options.groupNo || options.group_no) {
    routeProjectNo.value = String(options.projectNo || options.project_no || options.groupNo || options.group_no)
  }
  initialized.value = true
  nextTick(refreshList)
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background: #f4f7fb; }
.page-paging { height: 100%; }
.top-panel { padding: 20rpx 24rpx 10rpx; }
.summary-card, .inquiry-card, .empty-card { background: #fff; border: 2rpx solid #e6ebf2; border-radius: 16rpx; box-shadow: 0 10rpx 26rpx rgba(15,23,42,.06); }
.summary-card { padding: 24rpx; }
.summary-head, .card-head, .quick-actions, .action-row, .sheet-head, .line-head, .line-input-row, .quote-summary, .sheet-actions, .deadline-row, .info-line, .quote-context { display: flex; align-items: center; }
.summary-head, .card-head, .sheet-head, .quote-summary { justify-content: space-between; gap: 16rpx; }
.erp-quote-tip { margin:16rpx 0; padding:14rpx 18rpx; border-radius:12rpx; background:#eff6ff; color:#1d4ed8; font-size:23rpx; line-height:1.5; }
.page-title { display:block; font-size: 38rpx; font-weight: 800; color:#162033; }
.page-subtitle, .card-subtitle, .meta-label, .empty-desc, .sheet-subtitle, .line-subtitle, .line-meta, .mini-text { display:block; margin-top: 8rpx; font-size: 23rpx; line-height: 1.45; color:#64748b; }
.summary-badge { flex-shrink:0; height:52rpx; padding:0 20rpx; border-radius:999rpx; background:#eef4ff; display:flex; align-items:center; justify-content:center; }
.summary-badge text { font-size:24rpx; font-weight:800; color:#2f7df6; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab text:first-child { display:block; max-width:160rpx; font-size:25rpx; font-weight:900; line-height:1; color:inherit; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-count { min-width:32rpx; height:32rpx; margin-left:10rpx; padding:0 8rpx; border-radius:16rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; font-weight:900; line-height:32rpx; text-align:center; box-sizing:border-box; }
.status-tab.active .status-count { background:rgba(255,255,255,.22); color:#fff; }
.card-list { padding: 10rpx 24rpx 44rpx; }
.inquiry-card, .empty-card { padding: 22rpx; margin-top: 16rpx; }
.card-main, .sheet-main, .line-main { flex:1; min-width:0; }
.card-title, .sheet-title, .line-title { display:block; font-size:28rpx; line-height:1.35; font-weight:800; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.deadline-row { gap:14rpx; margin-top:18rpx; }
.deadline-cell { flex:1; min-width:0; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.deadline-cell.warning { background:#fff7ed; border-color:#fed7aa; }
.deadline-cell.danger { background:#fff1f0; border-color:#fecaca; }
.deadline-label { display:block; font-size:22rpx; color:#94a3b8; }
.deadline-value { display:block; margin-top:7rpx; font-size:26rpx; font-weight:800; color:#334155; }
.deadline-tip { display:block; margin-top:6rpx; font-size:21rpx; color:#94a3b8; }
.deadline-cell.warning .deadline-value { color:#d97706; }
.deadline-cell.warning .deadline-tip { color:#d97706; }
.deadline-cell.danger .deadline-value { color:#dc2626; }
.deadline-cell.danger .deadline-tip { color:#dc2626; }
.info-line { flex-wrap:wrap; gap:10rpx; margin-top:16rpx; }
.info-line text { padding:8rpx 12rpx; border-radius:999rpx; background:#f8fafc; font-size:22rpx; color:#64748b; }
.quick-actions { flex-wrap:wrap; gap:10rpx; margin-top:18rpx; }
.quick-btn { height:52rpx; min-height:0; margin:0; padding:0 14rpx; border:none; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.quick-btn text { margin-left:6rpx; font-size:22rpx; color:#334155; }
.quick-btn.warning { background:#fff7ed; }
.quick-btn.warning text { color:#d97706; }
.action-row { gap: 12rpx; margin-top: 18rpx; }
.primary-btn, .success-btn, .danger-btn, .ghost-btn { height:66rpx; min-height:0; margin:0; border:none; border-radius:12rpx; font-size:24rpx; font-weight:700; display:flex; align-items:center; justify-content:center; }
.primary-btn { background:#2f7df6; color:#fff; }
.success-btn { background:#18a058; color:#fff; }
.danger-btn { background:#dc2626; color:#fff; }
.ghost-btn { background:#fff; color:#334155; border:2rpx solid #dbe3ee; }
.action-btn { flex:1; min-width:0; }
.result-text { flex:1; height:66rpx; border-radius:12rpx; display:flex; align-items:center; justify-content:center; font-size:24rpx; font-weight:700; background:#f8fafc; }
.result-text.success { color:#18a058; }
.result-text.danger { color:#dc2626; }
.empty-card { min-height: 300rpx; margin-left:24rpx; margin-right:24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:14rpx; font-size:28rpx; font-weight:700; color:#334155; }
.sheet { padding: 28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); max-height: 88vh; box-sizing:border-box; border-radius: 28rpx 28rpx 0 0; background:#fff; }
.quote-sheet { height:88vh; display:flex; flex-direction:column; overflow:hidden; }
.quote-form-scroll { flex:1; width:100%; height:0; min-height:0; margin-top:18rpx; overflow:hidden; }
.sheet-close { width:60rpx; height:60rpx; min-height:0; padding:0; margin:0; border:none; background:#f8fafc; border-radius:999rpx; display:flex; align-items:center; justify-content:center; }
.quote-context { gap:12rpx; }
.context-item { flex:1; min-width:0; padding:14rpx; border-radius:12rpx; background:#f8fafc; }
.context-label { display:block; font-size:21rpx; color:#94a3b8; }
.context-value { display:block; margin-top:6rpx; font-size:23rpx; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.field-block { margin-top:20rpx; }
.field-label { display:block; margin-bottom:10rpx; font-size:24rpx; color:#334155; font-weight:700; }
.required::before { content:'* '; color:#dc2626; }
.input, .textarea, .line-input { width:100%; box-sizing:border-box; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#162033; font-size:26rpx; }
.input { height:76rpx; padding:0 18rpx; }
.date-picker { display:flex; align-items:center; height:76rpx; padding:0 18rpx; box-sizing:border-box; border:2rpx solid #dbe3ee; border-radius:12rpx; background:#f8fafc; color:#162033; font-size:26rpx; }
.date-hint { display:block; margin-top:8rpx; color:#94a3b8; font-size:22rpx; }
.textarea { min-height:118rpx; padding:18rpx; }
.placeholder { color:#94a3b8; }
.quote-lines, .preview-scroll { margin-top:18rpx; }
.preview-scroll { max-height:44vh; }
.line-card { padding:18rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.line-card + .line-card { margin-top:14rpx; }
.qty-text { flex-shrink:0; font-size:24rpx; color:#2f7df6; font-weight:700; }
.line-meta { display:flex; justify-content:space-between; gap:12rpx; }
.line-meta text { font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.line-input-row { gap:12rpx; margin-top:16rpx; }
.line-input-row .field-label { margin:0; flex-shrink:0; }
.line-input { flex:1; height:66rpx; padding:0 16rpx; }
.line-total { flex-shrink:0; min-width:130rpx; text-align:right; font-size:24rpx; color:#dc2626; font-weight:800; }
.quote-summary { margin-top:18rpx; padding:18rpx; border-radius:14rpx; background:#fff7ed; color:#9a3412; font-size:26rpx; font-weight:800; }
.quote-total { color:#dc2626; }
.sheet-actions { flex-shrink:0; gap:12rpx; padding-top:18rpx; border-top:2rpx solid #eef2f7; background:#fff; }
.preview-info { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:18rpx; }
.preview-info-item { min-width:0; padding:14rpx; border-radius:12rpx; background:#f8fafc; }
.preview-label { display:block; font-size:21rpx; color:#94a3b8; line-height:1.2; }
.preview-value { display:block; margin-top:6rpx; font-size:23rpx; line-height:1.4; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-value.price { color:#dc2626; font-weight:800; }
.preview-section-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; margin-top:22rpx; }
.preview-section-title { font-size:27rpx; font-weight:800; color:#162033; }
.preview-section-count { font-size:23rpx; color:#94a3b8; }
.inquiry-preview-card { padding:18rpx; border-radius:14rpx; background:#fff; border:2rpx solid #e6ebf2; margin-top:14rpx; }
.preview-line-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.preview-line-main { flex:1; min-width:0; }
.preview-detail-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:16rpx; }
.preview-detail-item { min-width:0; padding:14rpx; border-radius:12rpx; background:#f8fafc; }
.preview-detail-item.wide { grid-column:1 / -1; }
.preview-total-row { margin-top:18rpx; padding:18rpx; border-radius:14rpx; background:#fff7ed; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.preview-total-row text { font-size:26rpx; font-weight:800; color:#9a3412; }
.preview-total-row text:last-child { color:#dc2626; }
.full-btn { width:100%; margin-top:22rpx; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.quick-actions, .action-row, .line-input-row, .sheet-actions, .deadline-row, .info-line, .quote-context { gap:0; }
.quick-actions > * + *, .action-row > * + *, .line-input-row > * + *, .sheet-actions > * + *, .deadline-row > * + *, .info-line > * + *, .quote-context > * + * { margin-left:12rpx; }
.preview-info, .preview-detail-grid { gap:0; }
.preview-info > *:not(:nth-child(2n + 1)), .preview-detail-grid > *:not(:nth-child(2n + 1)) { margin-left:14rpx; }
.preview-info > *:nth-child(n + 3), .preview-detail-grid > *:nth-child(n + 3) { margin-top:14rpx; }
.preview-detail-grid > *.wide { margin-left:0 !important; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
