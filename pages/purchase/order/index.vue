<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="rows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">采购订单</text>
              <text class="page-subtitle">同步采购管理订单，查看接单、执行、到货和明细进度</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>订单</text>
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
              @confirm="refreshList"
              @clear="refreshList"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ filterText }}</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="state-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无采购订单</text>
        <text class="empty-desc">请调整订单号、模具号或状态后重试</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="order-list">
        <view v-for="(item, index) in rows" :key="orderKey(item, index)" class="order-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ display(item.orderNo, '未编号订单') }}</text>
              <text class="card-subtitle">{{ display(item.moldNo, '未关联模具') }} · {{ display(item.partnerName, '未指定供应商') }}</text>
            </view>
            <view :class="confirmClass(item)">
              <text>{{ confirmText(item) }}</text>
            </view>
          </view>

          <view class="tag-row">
            <text class="receive-tag">{{ receiveModeText(item) }}</text>
            <text :class="stageClass(item)">{{ display(item.currentStageLabel, '未开始') }}</text>
            <text v-if="item.deliveryRiskLabel" :class="riskClass(item)">{{ item.deliveryRiskLabel }}</text>
            <text :class="delayStatusClass(item)">{{ item.isDelayed ? '已延期' : '未延期' }}</text>
            <text v-if="item.isProgressBlocked" class="risk-tag danger">待处理异常 {{ item.openExceptionCount }}</text>
            <text v-else-if="item.hasExceptionHistory" :class="exceptionHistoryTagClass(item)">异常历史 {{ item.exceptionHistoryCount }}</text>
          </view>

          <view class="metric-grid">
            <view>
              <text>{{ number(item.orderedQuantity) }}</text>
              <text>订购数量</text>
            </view>
            <view>
              <text>{{ money(item.totalAmount) }}</text>
              <text>订单金额</text>
            </view>
            <view>
              <text>{{ dateText(item.expectedDate) }}</text>
              <text>预计到货</text>
            </view>
          </view>

          <view class="quantity-box">
            <text>本厂：发 {{ number(factoryDelivery(item)) }} / 到 {{ number(factoryArrival(item)) }} / 入 {{ number(factoryInbound(item)) }} / 退 {{ number(supplierReturn(item)) }}</text>
            <text>委外：发 {{ number(outsourceDelivery(item)) }} / 外协收 {{ number(outsourceProcessor(item)) }} / 公司确 {{ number(outsourceCompany(item)) }}</text>
          </view>

          <view :class="['exception-summary', exceptionPanelTone(item)]">
            <view class="exception-summary-head">
              <text>异常与进度影响</text>
              <text>{{ item.exceptionContextAvailable ? exceptionHistoryStatusText(item) : '信息暂不可用' }}</text>
            </view>
            <view v-if="item.exceptionContextAvailable" class="exception-metric-grid">
              <view><text>{{ item.openExceptionCount }}</text><text>待处理异常</text></view>
              <view><text>{{ number(item.openExceptionQuantity) }}</text><text>影响数量</text></view>
              <view><text>{{ item.isDelayed ? '是' : '否' }}</text><text>是否延期</text></view>
            </view>
            <text v-else class="exception-unavailable">未能取得异常契约数据，请进入详情重试</text>
          </view>

          <view class="card-foot">
            <text>{{ display(item.receivePartyName, '本公司') }}</text>
            <uni-icons type="right" size="17" color="#2563eb" />
          </view>
        </view>
      </view>
      <view class="bottom-space" />
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterChange">
      <view class="popup-panel filter-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选采购订单</text>
            <text class="popup-subtitle">按接单状态和订单状态缩小范围</text>
          </view>
          <button class="icon-btn" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="field-label">接单状态</text>
          <uni-data-checkbox v-model="queryForm.supplierConfirmStatus" mode="button" :localdata="confirmOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="field-label">订单状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="orderStatusOptions" selected-color="#2f7df6" />
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ display(detail.orderNo, '采购订单详情') }}</text>
            <text class="popup-subtitle">{{ display(detail.partnerName, '-') }} · {{ confirmText(detail) }}</text>
          </view>
          <button class="icon-btn" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view v-if="detailLoading" class="loading-card">
          <uni-load-more status="loading" />
        </view>
        <scroll-view v-else scroll-y class="detail-scroll">
          <view class="overview-grid">
            <view><text>{{ display(detail.requestNo) }}</text><text>采购申请</text></view>
            <view><text>{{ display(detail.projectNo) }}</text><text>项目号</text></view>
            <view><text>{{ display(detail.buyerName) }}</text><text>采购员</text></view>
            <view><text>{{ dateText(detail.latestExpectedDate || detail.expectedDate) }}</text><text>最新交期</text></view>
          </view>

          <view class="section-card">
            <text class="section-title">订单信息</text>
            <view class="info-row"><text>模具号</text><text>{{ display(detail.moldNo) }}</text></view>
            <view class="info-row"><text>收货方式</text><text>{{ receiveModeText(detail) }}</text></view>
            <view class="info-row"><text>收货方</text><text>{{ display(detail.receivePartyName, '本公司') }}</text></view>
            <view class="info-row"><text>执行阶段</text><text>{{ display(detail.currentStageLabel, '-') }}</text></view>
            <view class="info-row"><text>订单金额</text><text>{{ money(detail.totalAmount) }}</text></view>
            <view class="info-row"><text>接单反馈</text><text>{{ display(detail.supplierConfirmRemark) }}</text></view>
          </view>

          <view :class="['section-card', 'exception-panel', exceptionPanelTone(detail)]">
            <view class="section-row">
              <text class="section-title inline">异常与进度影响</text>
              <text :class="exceptionHistoryTagClass(detail)">{{ exceptionHistoryStatusText(detail) }}</text>
            </view>
            <view v-if="detail.exceptionContextAvailable" class="exception-detail-grid">
              <view><text>{{ detail.openExceptionCount }}</text><text>待处理异常</text></view>
              <view><text>{{ number(detail.openExceptionQuantity) }}</text><text>影响数量</text></view>
              <view><text>{{ (detail.openExceptionDetailIds || []).length }}</text><text>涉及明细</text></view>
              <view><text>{{ detail.isDelayed ? '是' : '否' }}</text><text>是否延期</text></view>
            </view>
            <text v-else class="exception-unavailable detail-unavailable">异常影响数据加载失败，下拉刷新或重新进入后重试</text>
          </view>

          <view class="section-card exception-history-section">
            <view class="section-row">
              <text class="section-title inline">异常历史</text>
              <text class="section-count">{{ detail.exceptionHistoryCount || 0 }} 条</text>
            </view>
            <view v-if="!detail.exceptionContextAvailable" class="inline-empty">异常历史暂不可用</view>
            <view v-else-if="!(detail.exceptionHistory || []).length" class="inline-empty">无异常记录</view>
            <template v-else>
              <view
                v-for="history in detail.exceptionHistory"
                :key="exceptionHistoryKey(history)"
                :class="['exception-history-row', { actionable: canOpenExceptionHistory(history) }]"
                @click.stop="openExceptionHistory(history)"
              >
                <view class="exception-history-head">
                  <view class="exception-history-title-wrap">
                    <text class="exception-history-title">{{ exceptionHistoryTitle(history) }}</text>
                    <text class="exception-history-no">{{ display(history.exceptionNo, '异常记录') }}</text>
                  </view>
                  <text :class="exceptionHistoryStatusClass(history)">{{ display(history.statusLabel, history.isResolved ? '已处理' : '待处理') }}</text>
                </view>
                <view class="exception-history-meta">
                  <text>{{ display(history.source, '业务异常') }}</text>
                  <text v-if="history.partNo">零件 {{ history.partNo }}</text>
                  <text>{{ dateTimeText(history.archivedAt || history.occurredAt) }}</text>
                </view>
                <text v-if="history.description" class="exception-history-description">{{ history.description }}</text>
                <text v-if="history.handlingResult" class="exception-history-result">处理结果：{{ history.handlingResult }}</text>
                <view v-if="canOpenExceptionHistory(history)" class="exception-history-link">
                  <text>查看异常详情</text>
                  <uni-icons type="right" size="15" color="#2563eb" />
                </view>
              </view>
            </template>
            <text v-if="detail.exceptionHistoryTruncated" class="history-truncated">仅展示最近的异常历史</text>
          </view>

          <view class="section-card">
            <view class="section-row">
              <text class="section-title inline">订单明细</text>
              <text class="section-count">{{ detailRows.length }} 条</text>
            </view>
            <view v-if="!detailRows.length" class="inline-empty">暂无订单明细</view>
            <view v-for="item in detailRows" :key="detailKey(item)" class="material-card">
              <view class="material-head">
                <view class="material-main">
                  <text class="material-title">{{ display(item.materialName) }}</text>
                  <text class="material-subtitle">{{ display(item.materialNo) }} · {{ display(item.specification) }}</text>
                </view>
                <view :class="detailStatusClass(item)">
                  <text>{{ detailRowStatusText(item) }}</text>
                </view>
              </view>
              <view class="material-grid">
                <text>订 {{ number(item.quantity) }}</text>
                <text>单价 {{ money(item.unitPrice) }}</text>
                <text>小计 {{ money(item.totalPrice) }}</text>
                <text>退 {{ number(item.supplierReturnQuantity) }}</text>
              </view>
              <view class="progress-line">
                <view class="progress-track">
                  <view class="progress-bar" :style="{ width: `${progressPercent(item)}%` }"></view>
                </view>
                <text>{{ dateText(item.supplierEstFinishTime) }} / {{ dateText(item.latestExpectedDate) }}</text>
              </view>
              <text v-if="item.delayReason" class="delay-reason">{{ item.delayReason }}</text>
            </view>
          </view>
          <view class="bottom-space" />
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { purchaseOrderApi } from '../api/purchase/order'
import {
  mergePurchaseOrderExceptionImpact,
  mergePurchaseOrderExceptionRows,
  purchaseOrderDetailHasOpenException,
  purchaseOrderExceptionImpact,
  purchaseOrderExceptionRouteId
} from '../api/purchase/orderCenterAdapter'

const ACCESS_PERMISSIONS = ['purchase:order:list']
const PAGE_SIZE = 20

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const filterVisible = ref(false)
const rows = ref([])
const total = ref(0)
const detailRows = ref([])

const queryForm = reactive({
  keyword: '',
  supplierConfirmStatus: '',
  status: '',
})

const detail = reactive({})

const confirmOptions = [
  { text: '全部', value: '' },
  { text: '待接单', value: 0 },
  { text: '已接单', value: 1 },
  { text: '已拒绝', value: 2 },
]

const orderStatusOptions = [
  { text: '全部', value: '' },
  { text: '待接单', value: 0 },
  { text: '执行中', value: 1 },
  { text: '到货中', value: 2 },
  { text: '已完成', value: 3 },
  { text: '已取消', value: 4 },
]

const filterText = computed(() => {
  const parts = []
  const confirm = confirmOptions.find((item) => String(item.value) === String(queryForm.supplierConfirmStatus))
  const status = orderStatusOptions.find((item) => String(item.value) === String(queryForm.status))
  if (queryForm.supplierConfirmStatus !== '') parts.push(confirm?.text)
  if (queryForm.status !== '') parts.push(status?.text)
  return parts.filter(Boolean).join('/') || '筛选'
})

function trim(value) {
  return value == null ? '' : String(value).trim()
}

function display(value, fallback = '-') {
  return trim(value) || fallback
}

function numberValue(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function number(value) {
  const parsed = numberValue(value)
  return Number.isInteger(parsed) ? String(parsed) : parsed.toFixed(3).replace(/\.?0+$/, '')
}

function money(value) {
  if (value === null || value === undefined || value === '') return '-'
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed.toFixed(2).replace(/\.?0+$/, '') : '-'
}

function dateText(value) {
  const text = trim(value).replace('T', ' ')
  return text ? text.slice(0, 10) : '-'
}

function dateTimeText(value) {
  const text = trim(value).replace('T', ' ')
  return text ? text.slice(0, 16) : '-'
}

function pick(source, ...keys) {
  for (const key of keys) {
    if (source?.[key] !== undefined && source?.[key] !== null) return source[key]
  }
  return undefined
}

function quantity(source, keys, fallback = 0) {
  return numberValue(keys.map((key) => pick(source, key)).find((value) => value !== undefined) ?? fallback)
}

function receiveMode(row = {}) {
  return pick(row, 'receiveMode', 'receive_mode')
}

function receiveModeText(row = {}) {
  return receiveMode(row) === 'direct_to_outsource' ? '直送委外' : '本公司仓库'
}

function factoryDelivery(row = {}) {
  const fallback = receiveMode(row) === 'direct_to_outsource' ? 0 : pick(row, 'deliveryQuantity', 'delivery_quantity')
  return quantity(row, ['factoryDeliveryQuantity', 'factory_delivery_quantity'], fallback)
}

function factoryArrival(row = {}) {
  const fallback = receiveMode(row) === 'direct_to_outsource' ? 0 : pick(row, 'arrivalConfirmedQuantity', 'arrival_confirmed_quantity')
  return quantity(row, ['factoryArrivalQuantity', 'factory_arrival_quantity'], fallback)
}

function factoryInbound(row = {}) {
  const fallback = receiveMode(row) === 'direct_to_outsource' ? 0 : pick(row, 'inboundQuantity', 'inbound_quantity')
  return quantity(row, ['factoryInboundQuantity', 'factory_inbound_quantity'], fallback)
}

function supplierReturn(row = {}) {
  return quantity(row, ['supplierReturnQuantity', 'supplier_return_quantity'])
}

function outsourceDelivery(row = {}) {
  const fallback = receiveMode(row) === 'direct_to_outsource' ? pick(row, 'deliveryQuantity', 'delivery_quantity') : 0
  return quantity(row, ['outsourceDeliveryQuantity', 'outsource_delivery_quantity'], fallback)
}

function outsourceProcessor(row = {}) {
  const fallback = receiveMode(row) === 'direct_to_outsource' ? pick(row, 'arrivalConfirmedQuantity', 'arrival_confirmed_quantity') : 0
  return quantity(row, ['outsourceProcessorQuantity', 'outsource_processor_quantity'], fallback)
}

function outsourceCompany(row = {}) {
  const fallback = receiveMode(row) === 'direct_to_outsource' ? pick(row, 'inboundQuantity', 'inbound_quantity') : 0
  return quantity(row, ['outsourceCompanyQuantity', 'outsource_company_quantity'], fallback)
}

function confirmText(row = {}) {
  const label = pick(row, 'supplierConfirmStatusLabel', 'supplier_confirm_status_label')
  if (label) return label
  const status = Number(pick(row, 'supplierConfirmStatus', 'supplier_confirm_status') ?? 0)
  if (status === 1) return '已接单'
  if (status === 2) return '已拒绝'
  return '待接单'
}

function confirmClass(row = {}) {
  const status = Number(pick(row, 'supplierConfirmStatus', 'supplier_confirm_status') ?? 0)
  if (status === 1) return 'status-pill success'
  if (status === 2) return 'status-pill danger'
  return 'status-pill warning'
}

function stageClass(row = {}) {
  const code = pick(row, 'currentStageCode', 'current_stage_code')
  if (['finish_inbound', 'completed'].includes(code)) return 'stage-tag success'
  if (['follow_up', 'shipping_logistics', 'receiving_inspection'].includes(code)) return 'stage-tag warning'
  if (code === 'cancelled') return 'stage-tag danger'
  return 'stage-tag'
}

function riskClass(row = {}) {
  const status = pick(row, 'deliveryRiskStatus', 'delivery_risk_status')
  if (['overdue', 'due_today'].includes(status)) return 'risk-tag danger'
  if (status === 'due_soon') return 'risk-tag warning'
  return 'risk-tag success'
}

function normalizeOrder(source = {}) {
  const orderedQuantity = pick(source, 'orderedQuantity', 'ordered_quantity', 'quantity') ?? 0
  return {
    ...source,
    id: pick(source, 'id', 'orderId', 'order_id'),
    orderNo: pick(source, 'orderNo', 'order_no'),
    requestNo: pick(source, 'requestNo', 'request_no'),
    projectNo: pick(source, 'projectNo', 'project_no'),
    moldNo: pick(source, 'moldNo', 'mold_no'),
    partnerName: pick(source, 'partnerName', 'partner_name', 'supplierName', 'supplier_name'),
    receivePartyName: pick(source, 'receivePartyName', 'receive_party_name'),
    supplierConfirmStatus: pick(source, 'supplierConfirmStatus', 'supplier_confirm_status') ?? 0,
    supplierConfirmStatusLabel: pick(source, 'supplierConfirmStatusLabel', 'supplier_confirm_status_label'),
    supplierConfirmRemark: pick(source, 'supplierConfirmRemark', 'supplier_confirm_remark'),
    currentStageCode: pick(source, 'currentStageCode', 'current_stage_code'),
    currentStageLabel: pick(source, 'currentStageLabel', 'current_stage_label'),
    deliveryRiskStatus: pick(source, 'deliveryRiskStatus', 'delivery_risk_status'),
    deliveryRiskLabel: pick(source, 'deliveryRiskLabel', 'delivery_risk_label'),
    expectedDate: pick(source, 'expectedDate', 'expected_date'),
    latestExpectedDate: pick(source, 'latestExpectedDate', 'latest_expected_date'),
    totalAmount: pick(source, 'totalAmount', 'total_amount'),
    orderedQuantity,
    ...purchaseOrderExceptionImpact(source),
  }
}

function normalizeDetail(source = {}) {
  return {
    ...source,
    id: pick(source, 'id', 'orderDetailId', 'order_detail_id'),
    materialNo: pick(source, 'materialNo', 'material_no', 'partNo', 'part_no'),
    materialName: pick(source, 'materialName', 'material_name'),
    materialMark: pick(source, 'materialMark', 'material_mark'),
    quantity: pick(source, 'quantity'),
    unitPrice: pick(source, 'unitPrice', 'unit_price'),
    totalPrice: pick(source, 'totalPrice', 'total_price'),
    supplierProgressPercent: pick(source, 'supplierProgressPercent', 'supplier_progress_percent') ?? 0,
    supplierEstFinishTime: pick(source, 'supplierEstFinishTime', 'supplier_est_finish_time'),
    latestExpectedDate: pick(source, 'latestExpectedDate', 'latest_expected_date'),
    supplierReturnQuantity: pick(source, 'supplierReturnQuantity', 'supplier_return_quantity') ?? 0,
    delayFlag: pick(source, 'delayFlag', 'delay_flag') ?? 0,
    delayReason: pick(source, 'delayReason', 'delay_reason'),
  }
}

function resetDetail(payload = {}) {
  Object.keys(detail).forEach((key) => delete detail[key])
  Object.assign(detail, normalizeOrder(payload))
  detailRows.value = (payload.detailList || payload.detail_list || payload.details || payload.rows || []).map(normalizeDetail)
}

function exceptionContextRows(response = {}) {
  const payload = response.data || response || {}
  if (Array.isArray(payload.orders)) return payload.orders
  if (Array.isArray(payload.rows)) return payload.rows
  if (Array.isArray(payload.data?.orders)) return payload.data.orders
  return []
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const keyword = trim(queryForm.keyword)
  if (keyword) {
    if (/^PO/i.test(keyword)) query.orderNo = keyword
    else query.moldNo = keyword
  }
  if (queryForm.supplierConfirmStatus !== '') query.supplierConfirmStatus = queryForm.supplierConfirmStatus
  if (queryForm.status !== '') query.status = queryForm.status
  return query
}

async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) {
    completePaging([], 0, pageSize)
    return
  }
  loading.value = true
  try {
    const query = buildQuery(pageNo, pageSize)
    const [response, exceptionResponse] = await Promise.all([
      purchaseOrderApi.list(query),
      purchaseOrderApi.exceptionContextList(query)
    ])
    loaded.value = true
    if (response.code !== API_CODE_SUCCESS) {
      completePagingError(response.message)
      toast.showErrorToast(response.message)
      return
    }
    const sourceRows = Array.isArray(response.rows)
      ? response.rows
      : (Array.isArray(response.data) ? response.data : (response.data?.rows || []))
    const impactRows = Number(exceptionResponse.code) === API_CODE_SUCCESS
      ? exceptionContextRows(exceptionResponse)
      : []
    const list = mergePurchaseOrderExceptionRows(sourceRows, impactRows).map(normalizeOrder)
    total.value = Number(response.total ?? response.data?.total ?? list.length) || 0
    completePaging(list, total.value, pageSize)
  } catch (error) {
    loaded.value = true
    const message = error?.message || '加载采购订单失败'
    completePagingError(message)
    toast.showErrorToast(message)
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize) {
  rows.value = list
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(list, totalCount)
    return
  }
  paging.value?.completeByNoMore?.(list, list.length < pageSize)
}

function completePagingError(message) {
  rows.value = []
  total.value = 0
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryRows()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterVisible.value = false
  filterPopup.value?.close?.()
}

function onFilterChange(event) {
  filterVisible.value = Boolean(event.show)
}

function resetFilter() {
  queryForm.supplierConfirmStatus = ''
  queryForm.status = ''
  refreshList()
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

async function openDetail(row = {}) {
  const id = row.id || row.orderId || row.order_id
  if (!id) return
  resetDetail(row)
  detailLoading.value = true
  detailPopup.value?.open?.('bottom')
  try {
    const [response, exceptionResponse] = await Promise.all([
      purchaseOrderApi.detail(id),
      purchaseOrderApi.exceptionContextDetail(row)
    ])
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message)
      return
    }
    const payload = response.data || response || {}
    const impactRow = Number(exceptionResponse.code) === API_CODE_SUCCESS
      ? exceptionContextRows(exceptionResponse)[0]
      : null
    const cachedImpact = { ...detail }
    resetDetail({
      ...mergePurchaseOrderExceptionImpact(payload, impactRow || cachedImpact),
      exceptionContextAvailable: Boolean(impactRow || cachedImpact.exceptionContextAvailable)
    })
    if (!detailRows.value.length) {
      const detailResponse = await purchaseOrderApi.detailList(id)
      if (detailResponse.code === API_CODE_SUCCESS) {
        const list = Array.isArray(detailResponse.rows)
          ? detailResponse.rows
          : (Array.isArray(detailResponse.data) ? detailResponse.data : (detailResponse.data?.rows || []))
        detailRows.value = list.map(normalizeDetail)
      }
    }
  } catch (error) {
    toast.showErrorToast(error?.message || '加载采购订单详情失败')
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function orderKey(item, index) {
  return item.id || item.orderNo || String(index)
}

function detailKey(item) {
  return item.id || `${item.materialNo || 'detail'}-${item.specification || ''}`
}

function detailStatusClass(item = {}) {
  return detailRowHasOpenException(item) || Number(item.delayFlag || 0) === 1
    ? 'item-status danger'
    : 'item-status primary'
}

function detailRowHasOpenException(item = {}) {
  return Boolean(detail.isProgressBlocked) && purchaseOrderDetailHasOpenException(detail, item)
}

function detailRowStatusText(item = {}) {
  if (detailRowHasOpenException(item)) return '异常影响'
  return Number(item.delayFlag || 0) === 1 ? '延期' : `${number(item.supplierProgressPercent)}%`
}

function delayStatusClass(item = {}) {
  return item.isDelayed ? 'risk-tag danger' : 'risk-tag success'
}

function exceptionHistoryTagClass(item = {}) {
  if (item.isProgressBlocked) return 'risk-tag danger'
  if (['archived', 'resolved'].includes(item.exceptionHistoryStatus)) return 'risk-tag success'
  return 'risk-tag'
}

function exceptionHistoryStatusText(item = {}) {
  if (trim(item.exceptionHistoryStatusLabel)) return item.exceptionHistoryStatusLabel
  if (item.hasOpenException) return `当前有 ${number(item.openExceptionCount)} 条异常待处理`
  if (item.exceptionHistoryStatus === 'archived') return `曾发生 ${number(item.exceptionHistoryCount)} 条异常，已归档`
  if (item.exceptionHistoryStatus === 'resolved') return `曾发生 ${number(item.exceptionHistoryCount)} 条异常，已处理`
  if (item.hasExceptionHistory) return `曾发生 ${number(item.exceptionHistoryCount)} 条异常`
  return '无异常记录'
}

function exceptionPanelTone(item = {}) {
  if (!item.exceptionContextAvailable) return 'exception-unavailable-tone'
  if (item.isProgressBlocked) return 'exception-active-tone'
  if (item.isDelayed) return 'exception-delay-tone'
  if (['archived', 'resolved'].includes(item.exceptionHistoryStatus)) return 'exception-resolved-tone'
  return 'exception-clear-tone'
}

function exceptionHistoryKey(item = {}) {
  return `${item.recordSource || 'exception'}-${item.exceptionId || item.exceptionNo || item.occurredAt || 'history'}`
}

function exceptionHistoryTitle(item = {}) {
  return display(item.exceptionTypeLabel || item.exceptionType, '其他异常')
}

function exceptionHistoryStatusClass(item = {}) {
  if (item.isArchived || item.isResolved) return 'item-status success'
  return 'item-status danger'
}

function canOpenExceptionHistory(item = {}) {
  return Boolean(purchaseOrderExceptionRouteId(item))
}

function openExceptionHistory(item = {}) {
  const exceptionId = purchaseOrderExceptionRouteId(item)
  if (!exceptionId) return
  closeDetail()
  uni.navigateTo({ url: `/pages/exception/detail?id=${encodeURIComponent(exceptionId)}` })
}

function progressPercent(item = {}) {
  return Math.max(0, Math.min(100, numberValue(item.supplierProgressPercent)))
}

onLoad(async () => {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  initialized.value = true
  setTimeout(refreshList, 0)
})

onShow(() => {
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style lang="scss" scoped>
.page { height: 100vh; background: #f4f7fb; color: #172033; }
.page-paging { height: 100%; }
.top-panel { padding: 24rpx 24rpx 10rpx; }
.summary-card { display: flex; align-items: center; justify-content: space-between; padding: 28rpx; background: #fff; border-radius: 16rpx; box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, .06); }
.summary-main { min-width: 0; display: flex; flex-direction: column; }
.page-title { font-size: 36rpx; font-weight: 700; }
.page-subtitle { margin-top: 8rpx; color: #64748b; font-size: 24rpx; line-height: 1.45; }
.summary-badge { flex: 0 0 112rpx; height: 96rpx; margin-left: 20rpx; display: flex; flex-direction: column; align-items: center; justify-content: center; background: #eef4ff; border-radius: 12rpx; color: #2563eb; }
.summary-badge text:first-child { font-size: 34rpx; font-weight: 700; }
.summary-badge text:last-child { font-size: 21rpx; }
.query-toolbar { display: flex; align-items: center; gap: 12rpx; margin-top: 14rpx; }
.search-bar { flex: 1; min-width: 0; }
.filter-btn { height: 70rpx; padding: 0 20rpx; display: flex; align-items: center; gap: 8rpx; border-radius: 35rpx; background: #fff; color: #64748b; font-size: 24rpx; }
.filter-btn.active { color: #2f7df6; background: #eef4ff; }
.filter-btn::after, .icon-btn::after, .ghost-btn::after, .primary-btn::after { border: 0; }
.order-list { padding: 6rpx 24rpx 0; }
.order-card, .state-card { margin-bottom: 20rpx; padding: 26rpx; background: #fff; border-radius: 16rpx; box-shadow: 0 6rpx 20rpx rgba(15, 23, 42, .05); }
.card-head, .popup-head, .material-head, .section-row { display: flex; justify-content: space-between; align-items: flex-start; }
.card-main, .material-main, .popup-title-wrap { min-width: 0; display: flex; flex-direction: column; }
.card-title { font-size: 30rpx; font-weight: 700; }
.card-subtitle, .material-subtitle { margin-top: 8rpx; color: #64748b; font-size: 23rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.status-pill, .stage-tag, .risk-tag, .receive-tag, .item-status { flex-shrink: 0; padding: 7rpx 14rpx; border-radius: 8rpx; font-size: 22rpx; background: #eff6ff; color: #2563eb; }
.status-pill { margin-left: 16rpx; }
.success { background: #ecfdf5; color: #16a34a; }
.warning { background: #fff7ed; color: #d97706; }
.danger { background: #fef2f2; color: #dc2626; }
.tag-row { display: flex; flex-wrap: wrap; gap: 10rpx; margin-top: 20rpx; }
.metric-grid, .overview-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12rpx; margin-top: 22rpx; }
.metric-grid view, .overview-grid view { min-width: 0; padding: 18rpx 10rpx; text-align: center; background: #f8fafc; border-radius: 10rpx; }
.metric-grid text, .overview-grid text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.metric-grid text:first-child, .overview-grid text:first-child { font-weight: 700; font-size: 25rpx; }
.metric-grid text:last-child, .overview-grid text:last-child { margin-top: 5rpx; color: #94a3b8; font-size: 21rpx; }
.quantity-box { margin-top: 18rpx; padding: 18rpx; display: flex; flex-direction: column; gap: 8rpx; color: #475569; font-size: 23rpx; line-height: 1.45; background: #f8fafc; border-radius: 10rpx; }
.exception-summary { margin-top: 16rpx; padding: 18rpx; border-left: 6rpx solid #94a3b8; background: #f8fafc; }
.exception-summary-head, .exception-history-head, .exception-history-link { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.exception-summary-head text:first-child { flex-shrink: 0; color: #334155; font-size: 24rpx; font-weight: 700; }
.exception-summary-head text:last-child { min-width: 0; color: #64748b; font-size: 22rpx; line-height: 1.4; text-align: right; overflow-wrap: anywhere; }
.exception-metric-grid, .exception-detail-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10rpx; margin-top: 14rpx; }
.exception-metric-grid view, .exception-detail-grid view { min-width: 0; text-align: center; }
.exception-metric-grid text, .exception-detail-grid text { display: block; overflow-wrap: anywhere; }
.exception-metric-grid text:first-child, .exception-detail-grid text:first-child { color: #0f172a; font-size: 25rpx; font-weight: 700; }
.exception-metric-grid text:last-child, .exception-detail-grid text:last-child { margin-top: 4rpx; color: #64748b; font-size: 20rpx; }
.exception-unavailable { display: block; margin-top: 14rpx; color: #64748b; font-size: 22rpx; line-height: 1.5; }
.exception-active-tone { border-left-color: #dc2626; background: #fff7f7; }
.exception-delay-tone { border-left-color: #d97706; background: #fffbeb; }
.exception-resolved-tone { border-left-color: #16a34a; background: #f6fef9; }
.exception-clear-tone { border-left-color: #2563eb; }
.exception-unavailable-tone { border-left-color: #94a3b8; }
.card-foot { display: flex; justify-content: flex-end; align-items: center; gap: 6rpx; margin-top: 18rpx; color: #2563eb; font-size: 23rpx; }
.state-card { margin: 20rpx 24rpx; display: flex; flex-direction: column; align-items: center; color: #64748b; }
.empty-title { margin-top: 12rpx; font-weight: 600; }
.empty-desc { margin-top: 8rpx; font-size: 23rpx; }
.reload-btn { margin-top: 18rpx; }
.popup-panel { border-radius: 24rpx 24rpx 0 0; overflow: hidden; background: #fff; }
.filter-panel { padding-bottom: calc(24rpx + env(safe-area-inset-bottom)); }
.detail-panel { height: 84vh; }
.popup-head { padding: 26rpx 28rpx; border-bottom: 1rpx solid #e2e8f0; }
.popup-title, .popup-subtitle { display: block; }
.popup-title { font-size: 32rpx; font-weight: 700; }
.popup-subtitle { margin-top: 5rpx; color: #64748b; font-size: 23rpx; }
.icon-btn { width: 64rpx; height: 64rpx; padding: 0; line-height: 64rpx; background: transparent; }
.field-block { padding: 24rpx 28rpx 0; }
.field-label { display: block; margin-bottom: 14rpx; color: #475569; font-size: 24rpx; font-weight: 600; }
.filter-actions { display: flex; gap: 18rpx; padding: 28rpx; }
.action-btn { flex: 1; height: 76rpx; line-height: 76rpx; border-radius: 10rpx; font-size: 26rpx; }
.ghost-btn { color: #475569; background: #f1f5f9; }
.primary-btn { color: #fff; background: #2f7df6; }
.loading-card { padding: 80rpx 0; }
.detail-scroll { height: calc(84vh - 118rpx); background: #f4f7fb; }
.overview-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 24rpx; }
.section-card { margin: 0 24rpx 20rpx; padding: 26rpx; background: #fff; border-radius: 14rpx; }
.section-title { display: block; margin-bottom: 16rpx; font-size: 28rpx; font-weight: 700; }
.section-title.inline { margin-bottom: 0; }
.section-count { color: #64748b; font-size: 23rpx; }
.exception-panel { border-left: 6rpx solid #94a3b8; }
.exception-panel.exception-active-tone { border-left-color: #dc2626; }
.exception-panel.exception-delay-tone { border-left-color: #d97706; }
.exception-panel.exception-resolved-tone { border-left-color: #16a34a; }
.exception-panel.exception-clear-tone { border-left-color: #2563eb; }
.exception-detail-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); margin-top: 22rpx; }
.detail-unavailable { margin-top: 22rpx; }
.exception-history-section { padding-bottom: 10rpx; }
.exception-history-row { padding: 22rpx 0; border-bottom: 1rpx solid #e2e8f0; }
.exception-history-row.actionable:active { background: #f8fafc; }
.exception-history-title-wrap { min-width: 0; display: flex; flex-direction: column; }
.exception-history-title { color: #172033; font-size: 25rpx; font-weight: 700; overflow-wrap: anywhere; }
.exception-history-no { margin-top: 5rpx; color: #64748b; font-size: 21rpx; overflow-wrap: anywhere; }
.exception-history-meta { display: flex; flex-wrap: wrap; gap: 8rpx 16rpx; margin-top: 14rpx; color: #64748b; font-size: 21rpx; line-height: 1.4; }
.exception-history-description, .exception-history-result { display: block; margin-top: 12rpx; color: #475569; font-size: 23rpx; line-height: 1.55; overflow-wrap: anywhere; }
.exception-history-result { color: #166534; }
.exception-history-link { justify-content: flex-end; margin-top: 14rpx; color: #2563eb; font-size: 22rpx; }
.history-truncated { display: block; padding: 18rpx 0 8rpx; color: #64748b; font-size: 21rpx; text-align: center; }
.info-row { display: flex; justify-content: space-between; gap: 24rpx; padding: 15rpx 0; border-bottom: 1rpx solid #f1f5f9; font-size: 24rpx; }
.info-row text:first-child { color: #64748b; }
.info-row text:last-child { text-align: right; }
.material-card { padding: 22rpx 0; border-bottom: 1rpx solid #f1f5f9; }
.material-title { font-size: 26rpx; font-weight: 600; }
.material-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; margin-top: 16rpx; color: #475569; font-size: 23rpx; }
.progress-line { display: flex; align-items: center; gap: 14rpx; margin-top: 14rpx; color: #64748b; font-size: 22rpx; }
.progress-track { flex: 1; height: 10rpx; overflow: hidden; background: #e2e8f0; border-radius: 999rpx; }
.progress-bar { height: 100%; background: #2f7df6; border-radius: 999rpx; }
.delay-reason { display: block; margin-top: 12rpx; color: #dc2626; font-size: 22rpx; }
.inline-empty { padding: 34rpx 0; text-align: center; color: #94a3b8; font-size: 24rpx; }
.bottom-space { height: 40rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
