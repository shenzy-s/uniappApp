<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="displayDetails"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryDetails"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-head">
              <view class="summary-main">
                <text class="summary-title">{{ displayText(detailForm.orderNo, '采购订单详情') }}</text>
                <text class="summary-desc">{{ displayText(detailForm.partnerName, '未维护供应商') }}</text>
              </view>
              <view :class="statusClass(detailForm.supplierConfirmStatus)">
                <view class="status-icon">
                  <uni-icons
                    :type="statusIcon(detailForm.supplierConfirmStatus)"
                    size="14"
                    :color="statusColor(detailForm.supplierConfirmStatus)"
                  />
                </view>
                <text class="status-text">{{ statusText(detailForm.supplierConfirmStatus) }}</text>
              </view>
            </view>

            <view :class="statusOverviewClass(detailForm.supplierConfirmStatus)">
              <view class="status-overview-icon">
                <uni-icons
                  :type="statusIcon(detailForm.supplierConfirmStatus)"
                  size="18"
                  :color="statusColor(detailForm.supplierConfirmStatus)"
                />
              </view>
              <view class="status-overview-main">
                <text class="status-overview-title">{{ statusText(detailForm.supplierConfirmStatus) }}</text>
                <text class="status-overview-desc">{{ statusTipText(detailForm.supplierConfirmStatus) }}</text>
                <text v-if="statusRemark(detailForm)" class="status-overview-remark">
                  {{ statusRemark(detailForm) }}
                </text>
              </view>
            </view>

            <view class="summary-grid">
              <view class="summary-item">
                <text class="summary-value">{{ buyerName }}</text>
                <text class="summary-label">采购方</text>
              </view>
              <view class="summary-item">
                <text class="summary-value">{{ sourceRequestNo }}</text>
                <text class="summary-label">来源申请</text>
              </view>
              <view class="summary-item">
                <text class="summary-value">{{ replyDeadlineText }}</text>
                <text class="summary-label">回复截止</text>
              </view>
              <view class="summary-item">
                <text class="summary-value">{{ orderDeliveryDateText }}</text>
                <text class="summary-label">订单交期</text>
              </view>
              <view class="summary-item">
                <text class="summary-value">{{ detailList.length }}</text>
                <text class="summary-label">明细数</text>
              </view>
              <view class="summary-item">
                <text class="summary-value">{{ totalAmountText }}</text>
                <text class="summary-label">合计</text>
              </view>
            </view>

            <view class="pricing-strip">
              <text>报价口径</text>
              <text>{{ taxIncludedText }}</text>
              <text>税率 {{ taxRateText }}</text>
              <text>{{ currencyText }}</text>
            </view>

            <view v-if="showOrderActions" class="action-row">
              <button
                class="success-btn action-btn"
                :disabled="submittingAccept"
                @click="handleAccept"
              >
                <uni-icons type="checkmarkempty" size="17" color="#ffffff" />
                <text>{{ submittingAccept ? '提交中...' : '确认接单' }}</text>
              </button>
              <button class="danger-btn action-btn" @click="openRejectDialog">
                <uni-icons type="closeempty" size="18" color="#ffffff" />
                <text>拒绝</text>
              </button>
            </view>

            <view v-else-if="showFulfillmentDetails" class="action-row">
              <button class="primary-btn action-btn" @click="handleCreateDelivery">
                <uni-icons type="paperplane" size="17" color="#ffffff" />
                <text>新增发货单</text>
              </button>
            </view>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">订单明细</text>
              <text class="section-tip">{{ showFulfillmentDetails ? '点击明细更新供货进度' : '核对订单物料信息' }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmptyDetails" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无订单明细</text>
        <text class="empty-desc">请返回列表确认订单数据</text>
      </view>

      <view v-else class="detail-list">
        <view
          v-for="(item, index) in displayDetails"
          :key="detailKey(item, index)"
          class="detail-card"
          @click="handleDetailClick(item)"
        >
          <view v-if="!showFulfillmentDetails" class="basic-detail-grid">
            <view class="basic-detail-item">
              <text class="basic-detail-label">物料号</text>
              <text class="basic-detail-value">{{ displayText(item.partNo) }}</text>
            </view>
            <view class="basic-detail-item">
              <text class="basic-detail-label">物料名</text>
              <text class="basic-detail-value">{{ displayText(item.materialName) }}</text>
            </view>
            <view class="basic-detail-item">
              <text class="basic-detail-label">规格</text>
              <text class="basic-detail-value">{{ displayText(item.specification) }}</text>
            </view>
            <view class="basic-detail-item">
              <text class="basic-detail-label">模号</text>
              <text class="basic-detail-value">{{ displayText(item.moldNo) }}</text>
            </view>
            <view class="basic-detail-item">
              <text class="basic-detail-label">材质</text>
              <text class="basic-detail-value">{{ displayText(item.material) }}</text>
            </view>
            <view class="basic-detail-item">
              <text class="basic-detail-label">单位</text>
              <text class="basic-detail-value">{{ displayText(item.unit) }}</text>
            </view>
            <view class="basic-detail-item">
              <text class="basic-detail-label">已入库数量</text>
              <text class="basic-detail-value">{{ formatNumberText(item.receivedQuantity, 3) }}</text>
            </view>
            <view v-if="showQuoteAndOrderPrices" class="basic-detail-item">
              <text class="basic-detail-label">报价</text>
              <text class="basic-detail-value price">{{ moneyText(item.supplierQuotedUnitPrice) }}</text>
            </view>
            <view class="basic-detail-item">
              <text class="basic-detail-label">{{ showQuoteAndOrderPrices ? '接单价' : '单价' }}</text>
              <text class="basic-detail-value price">{{ moneyText(item.unitPrice) }}</text>
            </view>
            <view class="basic-detail-item">
              <text class="basic-detail-label">数量</text>
              <text class="basic-detail-value">{{ formatNumberText(item.quantity, 3) }}</text>
            </view>
            <view class="basic-detail-item">
              <text class="basic-detail-label">小计</text>
              <text class="basic-detail-value price">{{ moneyText(item.subtotal) }}</text>
            </view>
          </view>
          <view v-if="!showFulfillmentDetails" class="drawing-actions">
            <text :class="item.drawingStatus === 'has_drawing' ? 'drawing-tag success' : 'drawing-tag'">
              {{ item.drawingStatusLabel || (item.drawingStatus === 'has_drawing' ? '有图' : '无图') }}
            </text>
            <button
              v-if="item.drawingPreviewUrl && item.drawingAccessStatus !== 'unavailable'"
              class="link-btn"
              @click.stop="previewDrawing(item)"
            >预览</button>
            <button
              v-if="item.drawingDownloadUrl && item.drawingAccessStatus !== 'unavailable'"
              class="link-btn"
              @click.stop="downloadDrawing(item)"
            >下载</button>
          </view>

          <template v-else>
            <view class="detail-head">
              <view class="detail-main">
                <text class="detail-title">{{ displayText(item.materialName) }}</text>
                <text class="detail-subtitle">{{ displayText(item.moldNo) }} / {{ displayText(item.partNo) }}</text>
              </view>
              <view :class="progressClass(item)">
                <view class="status-icon">
                  <uni-icons :type="progressIcon(item)" size="14" :color="progressColor(item)" />
                </view>
                <text class="status-text">{{ progressBadgeText(item) }}</text>
              </view>
            </view>

            <view class="metric-grid">
              <view class="metric-item">
                <text class="metric-value">{{ formatNumberText(item.quantity, 3) }}</text>
                <text class="metric-label">数量</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ formatNumberText(item.receivedQuantity, 3) }}</text>
                <text class="metric-label">已入库</text>
              </view>
              <view class="metric-item">
                <text class="metric-value">{{ formatNumberText(item.supplierDeliveryQuantity, 3) }}</text>
                <text class="metric-label">已发</text>
              </view>
              <view class="metric-item warning">
                <text class="metric-value">{{ formatNumberText(item.supplyRemainingQuantity, 3) }}</text>
                <text class="metric-label">待供</text>
              </view>
            </view>

            <view class="info-grid">
              <view class="info-item">
                <text class="info-label">规格</text>
                <text class="info-value">{{ displayText(item.specification) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">材质</text>
                <text class="info-value">{{ displayText(item.material) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">单位</text>
                <text class="info-value">{{ displayText(item.unit) }}</text>
              </view>
              <view v-if="showQuoteAndOrderPrices" class="info-item">
                <text class="info-label">报价</text>
                <text class="info-value price">{{ moneyText(item.supplierQuotedUnitPrice) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">{{ showQuoteAndOrderPrices ? '接单价' : '单价' }}</text>
                <text class="info-value price">{{ moneyText(item.unitPrice) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">小计</text>
                <text class="info-value price">{{ moneyText(item.subtotal) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">已退回</text>
                <text class="info-value">{{ formatNumberText(item.supplierReturnQuantity, 3) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">完成度</text>
                <text class="info-value">{{ formatPercent(item.supplierProgressPercent) }}</text>
              </view>
              <view class="info-item">
                <text class="info-label">预计完成</text>
                <text class="info-value">{{ formatDateText(item.supplierEstFinishTime) }}</text>
              </view>
              <view class="info-item full">
                <text class="info-label">最新到货</text>
                <text class="info-value">{{ formatDateText(item.latestExpectedDate) }}</text>
              </view>
              <view v-if="Number(item.delayFlag) === 1" class="info-item full danger-soft">
                <text class="info-label">延期原因</text>
                <text class="info-value">{{ displayText(item.delayReason) }}</text>
              </view>
            </view>

            <view class="detail-footer">
              <view class="drawing-actions footer-drawing">
                <text :class="item.drawingStatus === 'has_drawing' ? 'drawing-tag success' : 'drawing-tag'">
                  {{ item.drawingStatusLabel || (item.drawingStatus === 'has_drawing' ? '有图' : '无图') }}
                </text>
                <button
                  v-if="item.drawingPreviewUrl && item.drawingAccessStatus !== 'unavailable'"
                  class="link-btn"
                  @click.stop="previewDrawing(item)"
                >预览</button>
                <button
                  v-if="item.drawingDownloadUrl && item.drawingAccessStatus !== 'unavailable'"
                  class="link-btn"
                  @click.stop="downloadDrawing(item)"
                >下载</button>
              </view>
              <view class="entry-action">
                <text class="entry-text">更新进度</text>
                <uni-icons type="right" size="18" color="#2f7df6" />
              </view>
            </view>
          </template>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <supplier-order-acceptance-sheet
      ref="acceptanceSheet"
      :order="detailForm"
      :details="detailList"
      :submitting="submittingAccept"
      @accept="submitAccept"
      @reject="openRejectDialog"
    />

    <uni-popup ref="rejectPopup" type="bottom" background-color="#ffffff" @change="onRejectPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view class="popup-main">
            <text class="popup-title">拒绝接单</text>
            <text class="popup-subtitle">{{ displayText(detailForm.orderNo) }}</text>
          </view>
          <button class="popup-close" @click="closeRejectDialog">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label required">拒绝原因</text>
          <uni-easyinput
            v-model="rejectRemark"
            class="remark-input"
            type="textarea"
            :maxlength="200"
            :auto-height="false"
            placeholder="请输入拒绝原因"
            :input-border="false"
            :styles="easyInputStyles"
          />
        </view>

        <view class="popup-actions">
          <button class="ghost-btn action-btn" @click="closeRejectDialog">取消</button>
          <button class="danger-btn action-btn" :disabled="submittingReject" @click="submitReject">
            {{ submittingReject ? '提交中...' : '确认拒绝' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import SupplierOrderAcceptanceSheet from '../components/supplier-order-acceptance-sheet/supplier-order-acceptance-sheet.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { normalizeSupplierPurchaseOrderId, supplierApi } from '../api/supplier/supplier'
import {
  displayText,
  formatDateText,
  formatNumberText,
  formatPercent,
  trimText,
} from '../shared'

const toast = useToast()
const paging = ref(null)
const acceptanceSheet = ref(null)
const rejectPopup = ref(null)
const loaded = ref(false)
const loading = ref(false)
const detailForm = ref({})
const detailList = ref([])
const displayDetails = ref([])
const orderId = ref('')
const submittingAccept = ref(false)
const rejectVisible = ref(false)
const rejectRemark = ref('')
const submittingReject = ref(false)

const showOrderActions = computed(() => Number(detailForm.value?.supplierConfirmStatus) === 0)
const showFulfillmentDetails = computed(() => Number(detailForm.value?.supplierConfirmStatus) === 1)
const showEmptyDetails = computed(() => loaded.value && !loading.value && detailList.value.length === 0)
const showQuoteAndOrderPrices = computed(() => priceDisplayMode(detailForm.value) === 'quote_and_order_price')
const buyerName = computed(() => firstText(
  detailForm.value.buyerCompanyName,
  detailForm.value.buyer_company_name,
  detailForm.value.purchaseCompanyName,
  detailForm.value.purchase_company_name,
  getObject(detailForm.value.payload).buyerCompanyName,
  getObject(detailForm.value.payload).buyer_company_name,
  '青岛瑞利杰金属有限公司'
))
const sourceRequestNo = computed(() => displayText(firstText(
  detailForm.value.requestNo,
  detailForm.value.request_no,
  detailForm.value.sourceRequestNo,
  detailForm.value.source_request_no,
  detailForm.value.purchaseRequestNo,
  detailForm.value.purchase_request_no
)))
const replyDeadlineText = computed(() => formatDateText(firstText(
  detailForm.value.replyDeadline,
  detailForm.value.reply_deadline,
  detailForm.value.acceptReplyDeadline,
  detailForm.value.accept_reply_deadline,
  detailForm.value.deadlineAt,
  detailForm.value.deadline_at
), true))
const orderDeliveryDateText = computed(() => formatDateText(firstText(
  detailForm.value.requiredDeliveryDate,
  detailForm.value.required_delivery_date,
  detailForm.value.expectedDeliveryDate,
  detailForm.value.expected_delivery_date,
  detailForm.value.expectedDate,
  detailForm.value.expected_date,
  detailForm.value.deliveryDate,
  detailForm.value.delivery_date
), true))
const taxIncludedText = computed(() => {
  const value = detailForm.value.taxIncluded ?? detailForm.value.tax_included
  if (value === false || value === 0 || value === 'false') return '未税'
  return '含税'
})
const taxRateText = computed(() => {
  const value = detailForm.value.taxRate ?? detailForm.value.tax_rate
  if (value === undefined || value === null || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return String(value)
  return `${Number((number > 1 ? number : number * 100).toFixed(4)).toString()}%`
})
const currencyText = computed(() => firstText(
  detailForm.value.currencyName,
  detailForm.value.currency_name,
  detailForm.value.currency,
  'CNY / 人民币'
))
const totalAmountText = computed(() => moneyText(
  detailForm.value.totalAmountWithTax ??
  detailForm.value.total_amount_with_tax ??
  detailForm.value.amountWithTax ??
  detailForm.value.amount_with_tax ??
  detailForm.value.totalAmount ??
  detailForm.value.total_amount
))

const easyInputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '16rpx',
  color: '#0f172a'
}

function statusText(value) {
  const status = Number(value)
  if (status === 1) return '已接单'
  if (status === 2) return '已拒绝'
  return '待接单'
}

function statusClass(value) {
  const status = Number(value)
  if (status === 1) return 'status-pill status-success'
  if (status === 2) return 'status-pill status-danger'
  return 'status-pill status-warning'
}

function statusOverviewClass(value) {
  const status = Number(value)
  if (status === 1) return 'status-overview status-success'
  if (status === 2) return 'status-overview status-danger'
  return 'status-overview status-warning'
}

function statusIcon(value) {
  const status = Number(value)
  if (status === 1) return 'checkmarkempty'
  if (status === 2) return 'closeempty'
  return 'flag'
}

function statusColor(value) {
  const status = Number(value)
  if (status === 1) return '#16a34a'
  if (status === 2) return '#dc2626'
  return '#d97706'
}

function statusTipText(value) {
  const status = Number(value)
  if (status === 1) return '订单已确认，可继续维护明细供货进度'
  if (status === 2) return '订单已拒绝，明细仅用于查看当前记录'
  return '等待确认接单，请先处理后再推进供货'
}

function statusRemark(row = {}) {
  return trimText(row.supplierConfirmRemark ?? row.supplier_confirm_remark)
}

function normalizeDetail(item = {}) {
  return {
    ...item,
    id: item.id ?? item.orderDetailId ?? item.order_detail_id,
    moldNo: item.moldNo ?? item.mold_no,
    partNo: item.materialNo ?? item.material_no ?? item.partNo ?? item.part_no,
    materialName: item.materialName ?? item.material_name,
    specification: item.specification ?? item.spec ?? item.model,
    material: item.material ?? item.materialGrade ?? item.material_grade ?? item.grade,
    unit: item.unit ?? item.unitName ?? item.unit_name,
    quantity: item.quantity ?? 0,
    unitPrice: item.unitPrice ?? item.unit_price ?? item.price,
    supplierQuotedUnitPrice: item.supplierQuotedUnitPrice ?? item.supplier_quoted_unit_price,
    subtotal: item.amountWithTax ?? item.amount_with_tax ?? item.totalAmount ?? item.total_amount ?? item.subtotal,
    receivedQuantity: item.receivedQuantity ?? item.received_quantity ?? item.inboundQuantity ?? item.inbound_quantity ?? 0,
    supplierDeliveryQuantity: item.supplierDeliveryQuantity ?? item.supplier_delivery_quantity ?? 0,
    supplierReturnQuantity: item.supplierReturnQuantity ?? item.supplier_return_quantity ?? 0,
    supplyRemainingQuantity: item.supplyRemainingQuantity ?? item.supply_remaining_quantity ?? 0,
    supplierProgressPercent: item.supplierProgressPercent ?? item.supplier_progress_percent ?? 0,
    supplierEstFinishTime: item.supplierEstFinishTime ?? item.supplier_est_finish_time ?? '',
    latestExpectedDate: item.latestExpectedDate ?? item.latest_expected_date ?? '',
    delayReason: item.delayReason ?? item.delay_reason ?? '',
    delayFlag: item.delayFlag ?? item.delay_flag ?? 0,
    drawingId: item.drawingId,
    drawingStatus: item.drawingStatus,
    drawingStatusLabel: item.drawingStatusLabel,
    drawingSource: item.drawingSource,
    drawingAccessStatus: item.drawingAccessStatus,
    drawingPreviewUrl: item.drawingPreviewUrl,
    drawingDownloadUrl: item.drawingDownloadUrl,
    drawingFileName: item.drawingFileName,
  }
}

function firstText(...values) {
  for (const value of values) {
    const text = trimText(value)
    if (text) return text
  }
  return ''
}

function getObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function priceDisplayMode(source = {}) {
  const value = source.pricingDisplayMode ?? source.pricing_display_mode
  return value === 'quote_and_order_price' ? value : 'order_price_only'
}

function moneyText(value) {
  if (value === undefined || value === null || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return displayText(value)
  return `CNY ${formatNumberText(number, 2)}`
}

function progressBadgeText(item) {
  if (Number(item?.delayFlag) === 1) return '延期'
  if (Number(item?.supplierProgressPercent) >= 100) return '已完成'
  return `完成 ${formatPercent(item?.supplierProgressPercent || 0)}`
}

function progressClass(item) {
  if (Number(item?.delayFlag) === 1) return 'status-pill status-danger'
  if (Number(item?.supplierProgressPercent) >= 100) return 'status-pill status-success'
  return 'status-pill status-primary'
}

function progressIcon(item) {
  if (Number(item?.delayFlag) === 1) return 'info'
  if (Number(item?.supplierProgressPercent) >= 100) return 'checkmarkempty'
  return 'spinner-cycle'
}

function progressColor(item) {
  if (Number(item?.delayFlag) === 1) return '#dc2626'
  if (Number(item?.supplierProgressPercent) >= 100) return '#16a34a'
  return '#2f7df6'
}

function detailKey(item, index) {
  return item?.id || `${item?.materialName || 'detail'}-${index}`
}

async function loadDetail() {
  if (!orderId.value || loading.value) return
  loading.value = true
  try {
    const response = await supplierApi.getPurchaseOrder(orderId.value)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载订单详情失败')
      return
    }
    detailForm.value = response.data || {}
    detailList.value = (detailForm.value.detailList || detailForm.value.detail_list || []).map((row) => normalizeDetail(row))
    loaded.value = true
    completeDetailsView()
  } finally {
    loading.value = false
  }
}

function queryDetails(pageNo = 1, pageSize = 20) {
  const start = (pageNo - 1) * pageSize
  const pageRows = detailList.value.slice(start, start + pageSize)
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(pageRows, detailList.value.length)
    return
  }
  paging.value?.completeByNoMore?.(pageRows, start + pageRows.length >= detailList.value.length)
}

function completeDetailsView() {
  nextTick(() => {
    if (paging.value?.reload) {
      paging.value.reload()
      return
    }
    queryDetails()
  })
}

function handleAccept() {
  acceptanceSheet.value?.open?.()
}

async function submitAccept(payload = {}) {
  submittingAccept.value = true
  try {
    const response = await supplierApi.acceptPurchaseOrder(orderId.value, {
      promisedDeliveryDate: payload.promisedDeliveryDate,
      remark: trimText(payload.remark),
      receiveAddress: trimText(payload.receiveAddress),
      expectedVersion: detailForm.value.statusVersion ?? detailForm.value.status_version ?? 0,
      idempotencyKey: `uniapp-order-accept:${orderId.value}:${Date.now()}`,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '接单失败')
      return
    }
    toast.showSuccessToast('接单成功')
    acceptanceSheet.value?.close?.()
    await loadDetail()
  } finally {
    submittingAccept.value = false
  }
}

function openRejectDialog() {
  rejectRemark.value = ''
  rejectVisible.value = true
  rejectPopup.value?.open?.('bottom')
}

function closeRejectDialog() {
  rejectVisible.value = false
  rejectRemark.value = ''
  rejectPopup.value?.close?.()
}

function onRejectPopupChange(event) {
  rejectVisible.value = Boolean(event?.show)
  if (!event?.show) {
    rejectRemark.value = ''
  }
}

async function submitReject() {
  if (!trimText(rejectRemark.value)) {
    toast.showToast('请输入拒绝原因')
    return
  }

  submittingReject.value = true
  try {
    const reason = trimText(rejectRemark.value)
    const response = await supplierApi.rejectPurchaseOrder(orderId.value, {
      reason,
      remark: reason,
      expectedVersion: detailForm.value.statusVersion ?? detailForm.value.status_version ?? 0,
      idempotencyKey: `uniapp-order-reject:${orderId.value}:${Date.now()}`,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '拒绝接单失败')
      return
    }
    toast.showSuccessToast('已拒绝接单')
    closeRejectDialog()
    await loadDetail()
  } finally {
    submittingReject.value = false
  }
}

function goItemDetail(item) {
  if (!item?.id || !orderId.value) {
    toast.showToast('当前明细缺少主键，暂时无法查看')
    return
  }
  uni.navigateTo({
    url: `/pages/supplier/order/item-detail?orderId=${encodeURIComponent(orderId.value)}&detailId=${encodeURIComponent(item.id)}`,
  })
}

function handleCreateDelivery() {
  const orderIdText = trimText(orderId.value || detailForm.value?.id || detailForm.value?.orderId)
  const orderNoText = trimText(detailForm.value?.orderNo || detailForm.value?.order_no)
  const params = ['mode=create']
  if (orderIdText) params.push(`orderId=${encodeURIComponent(orderIdText)}`)
  if (orderNoText) params.push(`orderNo=${encodeURIComponent(orderNoText)}`)
  uni.navigateTo({ url: `/pages/supplier/delivery/detail?${params.join('&')}` })
}

function handleDetailClick(item) {
  if (!showFulfillmentDetails.value) return
  goItemDetail(item)
}

function previewDrawing(item = {}) {
  const url = trimText(item.drawingPreviewUrl)
  if (!url || item.drawingAccessStatus === 'unavailable') {
    toast.showToast(item.drawingStatus === 'has_drawing' ? '图纸已登记，但文件暂不可访问' : '当前明细没有可预览的图纸')
    return
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank')
    return
  }
  toast.showToast('请在网页端预览图纸')
}

function downloadDrawing(item = {}) {
  const url = trimText(item.drawingDownloadUrl)
  if (!url || item.drawingAccessStatus === 'unavailable') {
    toast.showToast('缺少可下载的图纸')
    return
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank')
    return
  }
  if (typeof uni.downloadFile === 'function') {
    uni.downloadFile({
      url,
      success: (res) => {
        if (res.tempFilePath && typeof uni.openDocument === 'function') {
          uni.openDocument({ filePath: res.tempFilePath, showMenu: true })
        }
      },
      fail: () => toast.showToast('图纸下载失败')
    })
    return
  }
  toast.showToast('请在网页端下载图纸')
}

async function initPage(id) {
  const passed = await authGuard(['supplier:purchaseOrder:list'], ['supplier'])
  if (!passed) return
  orderId.value = normalizeSupplierPurchaseOrderId(id)
  if (!orderId.value) {
    toast.showErrorToast('缺少订单ID')
    return
  }
  await loadDetail()
}

onLoad((options) => {
  initPage(options?.id)
})

onShow(() => {
  if (orderId.value && loaded.value) {
    loadDetail()
  }
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: #f4f7fb;
}
.page-paging {
  height: 100%;
}
.top-panel {
  padding: 20rpx 24rpx 10rpx;
}
.summary-card,
.detail-card,
.state-card {
  background: #ffffff;
  border: 2rpx solid #dbe5f1;
  border-radius: 20rpx;
  box-shadow: 0 10rpx 28rpx rgba(15, 23, 42, 0.04);
}
.summary-card {
  padding: 24rpx;
}
.summary-head,
.action-row,
.detail-head,
.detail-footer,
.popup-head,
.popup-actions {
  display: flex;
}
.summary-head,
.detail-head,
.popup-head {
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
}
.summary-main,
.detail-main,
.popup-main {
  flex: 1;
  min-width: 0;
}
.summary-title {
  display: block;
  font-size: 34rpx;
  line-height: 1.3;
  font-weight: 800;
  color: #0f172a;
  word-break: break-all;
}
.status-pill {
  flex-shrink: 0;
  min-width: 132rpx;
  min-height: 48rpx;
  padding: 0 14rpx 0 12rpx;
  border-radius: 999rpx;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: 2rpx solid transparent;
}
.status-icon {
  width: 28rpx;
  height: 28rpx;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.status-text {
  font-size: 22rpx;
  line-height: 1;
  font-weight: 800;
  white-space: nowrap;
}
.status-warning {
  background: #fffbeb;
  border-color: #fde68a;
  color: #d97706;
}
.status-success {
  background: #ecfdf5;
  border-color: #bbf7d0;
  color: #16a34a;
}
.status-danger {
  background: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}
.status-primary {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #2f7df6;
}
.status-overview {
  margin-top: 20rpx;
  padding: 18rpx 20rpx;
  border-radius: 18rpx;
  border: 2rpx solid transparent;
  display: flex;
  align-items: flex-start;
  gap: 14rpx;
}
.status-overview-icon {
  flex-shrink: 0;
  width: 42rpx;
  height: 42rpx;
  margin-top: 2rpx;
  border-radius: 50%;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}
.status-overview-main {
  flex: 1;
  min-width: 0;
}
.status-overview-title {
  display: block;
  font-size: 27rpx;
  line-height: 1.25;
  font-weight: 800;
  color: currentColor;
}
.status-overview-desc,
.status-overview-remark {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
}
.status-overview-desc {
  color: #475569;
}
.status-overview-remark {
  padding-top: 8rpx;
  border-top: 2rpx solid rgba(148, 163, 184, 0.18);
  color: #334155;
  word-break: break-all;
}
.summary-desc,
.section-tip,
.detail-subtitle,
.empty-desc,
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.45;
  color: #64748b;
}
.summary-grid {
  margin-top: 22rpx;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
}
.pricing-strip {
  margin-top: 14rpx;
  padding: 12rpx 14rpx;
  border: 2rpx solid #dbe5f1;
  border-radius: 14rpx;
  background: #f8fafc;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
}
.pricing-strip text {
  color: #475569;
  font-size: 21rpx;
  font-weight: 800;
}
.pricing-strip text:first-child {
  color: #64748b;
}
.summary-item,
.metric-item,
.info-item {
  border-radius: 16rpx;
  background: #f8fafc;
  border: 2rpx solid #edf2f7;
}
.summary-item {
  min-height: 96rpx;
  padding: 14rpx 8rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.summary-value,
.metric-value {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 28rpx;
  line-height: 1.15;
  font-weight: 800;
  color: #0f172a;
}
.summary-label,
.metric-label {
  display: block;
  margin-top: 8rpx;
  font-size: 21rpx;
  color: #64748b;
}
.action-row {
  gap: 14rpx;
  margin-top: 22rpx;
}
.list-head {
  margin-top: 18rpx;
  padding: 0 2rpx;
}
.section-title,
.detail-title,
.popup-title,
.empty-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.35;
  font-weight: 800;
  color: #0f172a;
}
.detail-list {
  padding: 0 24rpx;
  display: flex;
  flex-direction: column;
  gap: 16rpx;
}
.detail-card {
  padding: 22rpx;
}
.basic-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12rpx;
}
.basic-detail-item {
  min-width: 0;
  min-height: 88rpx;
  padding: 14rpx 16rpx;
  border: 2rpx solid #edf2f7;
  border-radius: 14rpx;
  background: #f8fafc;
  box-sizing: border-box;
}
.basic-detail-label {
  display: block;
  color: #64748b;
  font-size: 22rpx;
}
.basic-detail-value {
  display: block;
  margin-top: 6rpx;
  color: #0f172a;
  font-size: 25rpx;
  line-height: 1.4;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.basic-detail-value.price,
.info-value.price {
  color: #047857;
  font-weight: 900;
}
.detail-title {
  font-size: 29rpx;
  word-break: break-all;
}
.metric-grid {
  margin-top: 18rpx;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10rpx;
}
.metric-item {
  min-height: 92rpx;
  padding: 12rpx 6rpx;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.metric-item.warning {
  background: #fff7ed;
  border-color: #fed7aa;
}
.metric-value {
  font-size: 26rpx;
}
.info-grid {
  margin-top: 12rpx;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.info-item {
  min-height: 82rpx;
  padding: 12rpx 14rpx;
}
.info-item.full {
  grid-column: 1 / -1;
}
.info-item.danger-soft {
  background: #fef2f2;
  border-color: #fecaca;
}
.info-label {
  display: block;
  font-size: 22rpx;
  color: #64748b;
}
.info-value {
  display: block;
  margin-top: 6rpx;
  font-size: 24rpx;
  line-height: 1.4;
  color: #0f172a;
  word-break: break-all;
}
.detail-footer {
  align-items: center;
  justify-content: space-between;
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 2rpx solid #edf2f7;
  gap: 12rpx;
}
.drawing-actions {
  margin-top: 14rpx;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10rpx;
}
.footer-drawing {
  flex: 1;
  min-width: 0;
  margin-top: 0;
}
.drawing-tag {
  min-height: 42rpx;
  padding: 0 12rpx;
  border: 2rpx solid #dbe5f1;
  border-radius: 999rpx;
  background: #f8fafc;
  color: #64748b;
  font-size: 21rpx;
  font-weight: 800;
  display: flex;
  align-items: center;
}
.drawing-tag.success {
  border-color: #bbf7d0;
  background: #ecfdf5;
  color: #047857;
}
.link-btn {
  min-width: 88rpx;
  min-height: 44rpx;
  margin: 0;
  padding: 0 14rpx;
  border: 2rpx solid #bfdbfe;
  border-radius: 10rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 22rpx;
  font-weight: 800;
  line-height: 44rpx;
}
.entry-action {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 6rpx;
}
.entry-text {
  font-size: 24rpx;
  color: #2f7df6;
  font-weight: 800;
}
.state-card {
  margin: 16rpx 24rpx 0;
  min-height: 240rpx;
  padding: 28rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 14rpx;
}
.page-bottom-space {
  height: 40rpx;
}
.success-btn,
.primary-btn,
.danger-btn,
.ghost-btn,
.popup-close {
  margin: 0;
  padding: 0;
  border: 0;
}
.success-btn,
.primary-btn,
.danger-btn,
.ghost-btn {
  min-height: 78rpx;
  border-radius: 18rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  font-size: 27rpx;
  font-weight: 800;
}
.success-btn {
  background: #16a34a;
  color: #ffffff;
}
.primary-btn {
  background: #2563eb;
  color: #ffffff;
}
.danger-btn {
  background: #ef4444;
  color: #ffffff;
}
.ghost-btn {
  background: #f8fafc;
  color: #475569;
  border: 2rpx solid #dbe5f1;
}
.action-btn {
  flex: 1;
}
.popup-panel {
  padding: 28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom));
  border-radius: 28rpx 28rpx 0 0;
}
.popup-close {
  width: 64rpx;
  height: 64rpx;
  border-radius: 16rpx;
  background: #f8fafc;
  display: flex;
  align-items: center;
  justify-content: center;
}
.field-block {
  margin-top: 24rpx;
}
.label {
  display: block;
  margin-bottom: 12rpx;
  font-size: 25rpx;
  font-weight: 700;
  color: #334155;
}
.required::before {
  content: '* ';
  color: #ef4444;
}
.remark-input :deep(.uni-easyinput__content) {
  min-height: 132rpx;
  box-sizing: border-box;
}
.remark-input :deep(.uni-easyinput__content-textarea) {
  min-height: 132rpx;
  padding: 14rpx 18rpx !important;
  box-sizing: border-box;
  font-size: 25rpx;
  line-height: 1.5;
}
.popup-actions {
  gap: 16rpx;
  margin-top: 30rpx;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.summary-head,
.detail-head,
.popup-head {
  gap: 0;
}

.summary-head > * + *,
.detail-head > * + *,
.popup-head > * + * {
  margin-left: 18rpx;
}

.status-pill {
  gap: 0;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.status-overview {
  gap: 0;
}

.status-overview > * + * {
  margin-left: 14rpx;
}

.summary-grid {
  gap: 0;
}

.summary-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 10rpx;
}

.summary-grid > *:nth-child(n + 4) {
  margin-top: 10rpx;
}

.action-row {
  gap: 0;
}

.action-row > * + * {
  margin-left: 14rpx;
}

.detail-list {
  gap: 0;
}

.detail-list > * + * {
  margin-top: 16rpx;
}

.basic-detail-grid {
  gap: 0;
}

.basic-detail-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 12rpx;
}

.basic-detail-grid > *:nth-child(n + 3) {
  margin-top: 12rpx;
}

.metric-grid {
  gap: 0;
}

.metric-grid > *:not(:nth-child(4n + 1)) {
  margin-left: 10rpx;
}

.metric-grid > *:nth-child(n + 5) {
  margin-top: 10rpx;
}

.info-grid {
  gap: 0;
}

.info-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 10rpx;
}

.info-grid > *:nth-child(n + 3) {
  margin-top: 10rpx;
}

.state-card {
  gap: 0;
}

.state-card > * + * {
  margin-top: 14rpx;
}

.success-btn,
.primary-btn,
.danger-btn,
.ghost-btn {
  gap: 0;
}

.success-btn > * + *,
.primary-btn > * + *,
.danger-btn > * + *,
.ghost-btn > * + * {
  margin-left: 8rpx;
}

.popup-actions {
  gap: 0;
}

.popup-actions > * + * {
  margin-left: 16rpx;
}
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
