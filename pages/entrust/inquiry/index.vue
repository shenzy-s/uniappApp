<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="pagingRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="PAGE_SIZE"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多数据了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">询价管理</text>
              <text class="page-subtitle">按项目汇总委外询价、报价排名、下单状态和图纸入口</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>项</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索项目编号/名称/模具号"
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
              <text class="section-title">询价项目</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button class="refresh-btn app-refresh-button" @click="refreshList">
              <uni-icons type="refreshempty" size="18" color="#334155" />
              <text>刷新</text>
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无询价项目</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="inquiry-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" :class="cardClass(item)" @click="openDetail(item)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ displayText(item.projectName) }}</text>
              <text class="card-subtitle">{{ displayText(item.projectNo) }} · {{ displayText(item.moldNos, '未维护模具号') }}</text>
            </view>
            <view :class="orderStatusClass(item)"><text>{{ orderStatusText(item) }}</text></view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ outsourceTypeText(item.outsourceType) }}</text>
              <text class="metric-label">委外类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.inquiryCount, '0') }}</text>
              <text class="metric-label">询价次数</text>
            </view>
            <view class="metric-item">
              <text class="metric-value"><text class="quoted-count">{{ item.quotedSupplierCount || 0 }}</text> / {{ item.totalSupplierCount || 0 }}</text>
              <text class="metric-label">{{ item.isHeatTreatment ? '已回复/总数' : '已报价/总数' }}</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">最近询价</text>
              <text class="info-value">{{ dateTimeText(item.latestInquiryAt) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">报价排名</text>
              <text class="info-value">{{ supplierSummaryText(item) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ item.hasOrder ? '已有有效订单' : item.quotedSupplierCount > 0 ? '可进入比价下单' : '等待加工方回复' }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">查看</button>
              <button v-if="canAward && !item.hasOrder" class="primary-soft-btn mini-btn" @click.stop="openDetail(item)">比价</button>
              <button class="primary-soft-btn mini-btn app-refresh-button" @click.stop="refreshGroup"><uni-icons type="refreshempty" size="15" color="#334155" /><text>刷新</text></button>
              <button class="warning-btn mini-btn" @click.stop="openDrawing(item)">图纸</button>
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
            <text class="popup-title">筛选询价</text>
            <text class="popup-subtitle">按项目、模具、委外类型和下单状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">项目编号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目编号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">模具号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block">
          <text class="label">委外类型</text>
          <uni-data-checkbox v-model="queryForm.outsourceType" mode="button" :localdata="outsourceTypeOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">下单状态</text>
          <uni-data-checkbox v-model="queryForm.orderState" mode="button" :localdata="orderStateOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.projectName, '询价详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.projectNo) }} · {{ outsourceTypeText(detail.outsourceType) }} · {{ orderStatusText(detail) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.projectName) }}</text>
              <text class="overview-desc">最近询价 {{ dateTimeText(detail.latestInquiryAt) }}</text>
            </view>
          </view>

          <view class="detail-grid">
            <view class="detail-item"><text>项目编号</text><text>{{ displayText(detail.projectNo) }}</text></view>
            <view class="detail-item"><text>模具号</text><text>{{ displayText(detail.moldNos) }}</text></view>
            <view class="detail-item"><text>询价次数</text><text>{{ displayText(detail.inquiryCount, '0') }}</text></view>
            <view class="detail-item"><text>报价进度</text><text>{{ detail.quotedSupplierCount || 0 }} / {{ detail.totalSupplierCount || 0 }}</text></view>
          </view>

          <view v-if="buyerQuoteLoading" class="empty-mini">正在加载内部价格信息...</view>
          <view v-else-if="buyerQuoteView" class="pricing-summary">
            <view><text>核算总价</text><text>{{ moneyText(buyerQuoteView.referenceTotalAmount) }}</text></view>
            <view><text>采购报价</text><text>{{ moneyText(buyerQuoteView.ourQuoteAmount) }}</text></view>
            <view><text>接单区间</text><text>{{ moneyText(buyerQuoteView.autoAcceptMinAmount) }} ~ {{ moneyText(buyerQuoteView.autoAcceptMaxAmount) }}</text></view>
            <view><text>最终成交价</text><text>{{ moneyText(buyerQuoteView.finalDealAmount) }}</text></view>
          </view>
          <view v-else-if="buyerQuoteError" class="price-load-error">{{ buyerQuoteError }}</view>

          <view class="section-row">
            <text class="section-title small">加工方报价排名</text>
            <text class="section-tip">{{ suppliers.length }} 家</text>
          </view>

          <view v-if="!suppliers.length" class="empty-mini">暂无加工方报价数据</view>
          <view v-for="supplier in suppliers" :key="supplierKey(supplier)" class="supplier-card">
            <view class="supplier-head">
              <view class="rank-badge"><text>{{ supplier.rank ? `#${supplier.rank}` : '-' }}</text></view>
              <view class="supplier-main">
                <text class="supplier-name">{{ displayText(supplier.supplierName) }}</text>
                <text class="supplier-subtitle">{{ regionText(supplier) }} · {{ invitationStatusText(supplier.invitationStatus, detail) }}</text>
                <text v-if="quoteRangeResult(supplier)" :class="['range-label', quoteRangeResult(supplier)]">{{ buyerQuoteRangeLabel(quoteRangeResult(supplier)) }}</text>
              </view>
              <text class="supplier-price">{{ moneyText(supplier.unitPrice) }}</text>
            </view>

            <view class="supplier-info-grid">
              <view><text>报价交期</text><text>{{ displayText(supplier.quoteDeliveryDate) }} {{ daysLabel(supplier.quoteDeliveryDate) }}</text></view>
              <view><text>报价时间</text><text>{{ dateTimeText(supplier.quotedAt) }}</text></view>
              <view class="wide"><text>排名描述</text><text>{{ displayText(supplier.rankDescription) }}</text></view>
              <view class="wide"><text>备注</text><text>{{ displayText(supplier.note, '暂无备注') }}</text></view>
            </view>

            <view v-if="supplier.linesJson.length" class="quote-lines">
              <view v-for="(line, lineIndex) in supplier.linesJson.slice(0, 4)" :key="`${supplierKey(supplier)}-${lineIndex}`" class="quote-line">
                <text>{{ displayText(line.part_name || line.part_no) }}</text>
                <text>{{ moneyText(line.total_price) }}</text>
              </view>
              <text v-if="supplier.linesJson.length > 4" class="more-line">还有 {{ supplier.linesJson.length - 4 }} 项明细</text>
            </view>

            <view v-if="supplier.quoteHistory.length" class="history-box">
              <text class="history-title">历史报价</text>
              <view v-for="(history, historyIndex) in supplier.quoteHistory.slice(0, 3)" :key="`${supplierKey(supplier)}-h-${historyIndex}`" class="history-row">
                <text>{{ dateTimeText(history.quoted_at || history.quotedAt) }}</text>
                <text>{{ moneyText(history.unit_price || history.unitPrice) }}</text>
              </view>
            </view>

            <view class="supplier-actions">
              <button v-if="canSubmitFinalPrice(supplier)" class="primary-btn action-btn" @click="openFinalPrice(supplier)">填写成交价并审批</button>
              <button v-else-if="canAwardSupplier(supplier)" class="primary-btn action-btn" @click="openAward(supplier)">确认下单</button>
              <button v-else-if="supplier.hasEffectiveOrder" class="ghost-btn action-btn" disabled>已有有效订单</button>
              <button v-else-if="quoteRangeResult(supplier) === 'in_range'" class="ghost-btn action-btn" disabled>区间内已自动处理</button>
              <button v-else-if="quoteRangeResult(supplier) === 'range_unset'" class="ghost-btn action-btn" disabled>未设置接单区间</button>
              <button class="ghost-btn action-btn" @click="goChat(supplier)">对话</button>
              <button class="warning-btn action-btn" @click="exportQuotation(supplier)">导出报价单</button>
            </view>
          </view>

          <view class="section-row">
            <text class="section-title small">询价单</text>
            <text class="section-tip">{{ inquiries.length }} 次</text>
          </view>
          <view v-for="(inquiry, index) in inquiries" :key="inquiry.id || index" class="inquiry-mini-card">
            <text>{{ displayText(inquiry.title || inquiry.order_no || inquiry.orderNo, `第 ${index + 1} 次询价`) }}</text>
            <text>询价 {{ dateText(inquiry.inquiry_date || inquiry.inquiryDate) }} · 截止 {{ dateText(inquiry.deadline) }}</text>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button class="warning-btn action-btn" @click="openDrawing(detail)">图纸</button>
          <button class="primary-soft-btn action-btn" @click="exportInquiry(detail)">导出询价单</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="awardPopup" type="bottom" background-color="#ffffff" :is-mask-click="!submitting">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">选择审批人并下单</text>
            <text class="popup-subtitle">{{ displayText(awardTarget.supplierName) }} · {{ moneyText(awardTarget.unitPrice) }}</text>
          </view>
          <button class="popup-close" :disabled="submitting" @click="closeAward">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view v-if="approvalLoading" class="empty-mini">正在读取审批节点...</view>
        <view v-else-if="!approvalNodes.length" class="empty-mini">未取到审批节点配置，将按角色默认全员可审。</view>
        <view v-for="node in approvalNodes" :key="nodeCode(node)" class="field-block">
          <text class="label">{{ nodeName(node) }}</text>
          <picker :range="candidateNames(node)" :value="candidateIndex(node)" @change="selectCandidate(node, $event)">
            <view class="picker-btn">{{ selectedCandidateName(node) }}</view>
          </picker>
        </view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" :disabled="submitting" @click="closeAward">取消</button>
          <button class="primary-btn action-btn" :disabled="submitting" @click="confirmAward">确认下单</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="finalPricePopup" type="bottom" background-color="transparent" :is-mask-click="false">
      <OutsourceFinalPriceSheet
        v-if="finalPriceInquiryId"
        :inquiry-id="finalPriceInquiryId"
        @close="closeFinalPrice"
        @completed="handleFinalPriceCompleted"
      />
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { entrustInquiryApi } from '@/api/entrust/inquiry'
import OutsourceFinalPriceSheet from '@/components/entrust/OutsourceFinalPriceSheet.vue'
import { buyerQuoteRangeLabel, normalizeBuyerQuoteView } from '@/utils/entrustBuyerQuote'
import { exportCsvFile } from '@/utils/csvExport'
import { displayText, formatNumberText, trimText } from '../utils/processorShared'

const PAGE_SIZE = 10
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const awardPopup = ref(null)
const finalPricePopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const submitting = ref(false)
const detail = ref({})
const buyerQuoteView = ref(null)
const buyerQuoteLoading = ref(false)
const buyerQuoteError = ref('')
const finalPriceInquiryId = ref('')
const awardTarget = ref({})
const approvalLoading = ref(false)
const approvalNodes = ref([])
const approvalForm = reactive({})

const queryForm = reactive({ projectNo: '', moldNo: '', outsourceType: '', orderState: '' })
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const outsourceTypeOptions = [
  { text: '全部', value: '' },
  { text: '零件委外', value: 'part' },
  { text: '工序委外', value: 'operation' },
  { text: '模具委外', value: 'mold' },
]
const orderStateOptions = [
  { text: '全部', value: '' },
  { text: '已下单', value: 'ordered' },
  { text: '待下单', value: 'pending_order' },
  { text: '未报价', value: 'waiting_quote' },
]

const canAward = computed(() => hasAnyPermission(['entrust:inquiry:award']))
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 个询价项目`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const suppliers = computed(() => Array.isArray(detail.value.suppliers) ? detail.value.suppliers : [])
const inquiries = computed(() => Array.isArray(detail.value.inquiries) ? detail.value.inquiries : [])

function hasText(value) { return trimText(value).length > 0 }
function pick(row, keys, fallback = '') {
  for (const key of keys) {
    const value = row?.[key]
    if (value !== undefined && value !== null) return value
  }
  return fallback
}
function normalizeSupplier(row = {}) {
  return {
    ...row,
    supplierId: pick(row, ['supplierId', 'supplier_id']),
    supplierName: pick(row, ['supplierName', 'supplier_name']),
    requestId: pick(row, ['requestId', 'request_id']),
    invitationId: pick(row, ['invitationId', 'invitation_id']),
    quotationId: pick(row, ['quotationId', 'quotation_id']),
    invitationStatus: pick(row, ['invitationStatus', 'invitation_status']),
    unitPrice: pick(row, ['unitPrice', 'unit_price']),
    quoteDeliveryDate: pick(row, ['quoteDeliveryDate', 'quote_delivery_date']),
    quotedAt: pick(row, ['quotedAt', 'quoted_at']),
    rankDescription: pick(row, ['rankDescription', 'rank_description']),
    hasEffectiveOrder: Boolean(pick(row, ['hasEffectiveOrder', 'has_effective_order'], false)),
    awardBlockedReason: pick(row, ['awardBlockedReason', 'award_blocked_reason']),
    linesJson: Array.isArray(pick(row, ['linesJson', 'lines_json'], [])) ? pick(row, ['linesJson', 'lines_json'], []) : [],
    quoteHistory: Array.isArray(pick(row, ['quoteHistory', 'quote_history'], [])) ? pick(row, ['quoteHistory', 'quote_history'], []) : [],
    province: pick(row, ['province']),
    city: pick(row, ['city']),
    note: pick(row, ['note']),
    rank: pick(row, ['rank']),
  }
}
function normalizeRow(row = {}) {
  return {
    ...row,
    projectId: pick(row, ['projectId', 'project_id']),
    projectNo: pick(row, ['projectNo', 'project_no']),
    projectName: pick(row, ['projectName', 'project_name']),
    moldNos: pick(row, ['moldNos', 'mold_nos']),
    outsourceType: pick(row, ['outsourceType', 'outsource_type']),
    inquiryCount: Number(pick(row, ['inquiryCount', 'inquiry_count'], 0)) || 0,
    quotedSupplierCount: Number(pick(row, ['quotedSupplierCount', 'quoted_supplier_count'], 0)) || 0,
    totalSupplierCount: Number(pick(row, ['totalSupplierCount', 'total_supplier_count'], 0)) || 0,
    latestInquiryAt: pick(row, ['latestInquiryAt', 'latest_inquiry_at']),
    hasOrder: Boolean(pick(row, ['hasOrder', 'has_order'], false)),
    isHeatTreatment: Boolean(pick(row, ['isHeatTreatment', 'is_heat_treatment'], false)),
    suppliers: (Array.isArray(row.suppliers) ? row.suppliers : []).map(normalizeSupplier),
    inquiries: Array.isArray(row.inquiries) ? row.inquiries : [],
  }
}
function rowKey(item, index) { return item.projectId || item.projectNo || String(index) }
function supplierKey(item = {}) { return item.supplierId || item.supplierName || item.quotationId || item.requestId }
function buildQuery(pageNo, pageSize) {
  const query = { page_num: pageNo, page_size: pageSize }
  const text = trimText(keyword.value)
  if (text) query.keyword = text
  if (hasText(queryForm.projectNo)) query.project_no = queryForm.projectNo
  if (hasText(queryForm.moldNo)) query.mold_no = queryForm.moldNo
  if (hasText(queryForm.outsourceType)) query.outsource_type = queryForm.outsourceType
  return query
}
function applyClientFilters(list = []) {
  const text = trimText(keyword.value).toLowerCase()
  return list.filter((item) => {
    if (text) {
      const haystack = [item.projectNo, item.projectName, item.moldNos].join(' ').toLowerCase()
      if (!haystack.includes(text)) return false
    }
    if (hasText(queryForm.projectNo) && !String(item.projectNo || '').includes(queryForm.projectNo)) return false
    if (hasText(queryForm.moldNo) && !String(item.moldNos || '').includes(queryForm.moldNo)) return false
    if (hasText(queryForm.outsourceType) && item.outsourceType !== queryForm.outsourceType) return false
    if (queryForm.orderState === 'ordered' && !item.hasOrder) return false
    if (queryForm.orderState === 'pending_order' && (item.hasOrder || item.quotedSupplierCount <= 0)) return false
    if (queryForm.orderState === 'waiting_quote' && (item.hasOrder || item.quotedSupplierCount > 0)) return false
    return true
  })
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await entrustInquiryApi.groupedList(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载询价管理列表失败')
      toast.showErrorToast(response.message || '加载询价管理列表失败')
      return
    }
    const pageRows = applyClientFilters((Array.isArray(response.rows) ? response.rows : []).map(normalizeRow))
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载询价管理列表失败')
    toast.showErrorToast(error?.message || '加载询价管理列表失败')
  } finally {
    loading.value = false
  }
}
function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) { paging.value.completeByNoMore(pageList, noMore); return }
  paging.value?.completeByTotal?.(pageList, totalCount)
}
function completePagingError(message) { rows.value = []; total.value = 0; pagingRows.value = []; paging.value?.completeByError?.(message) }
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function refreshGroup() { refreshList() }
function handleSearch() { closeFilter(); refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { projectNo: '', moldNo: '', outsourceType: '', orderState: '' })
  closeFilter()
  refreshList()
}
async function openDetail(row = {}) {
  detail.value = normalizeRow(row)
  buyerQuoteView.value = null
  buyerQuoteError.value = ''
  detailPopup.value?.open?.('bottom')
  if (!['part', 'mold'].includes(detail.value.outsourceType)) return
  const requestId = suppliers.value.find((supplier) => supplier.requestId)?.requestId
  if (!requestId && !detail.value.projectId) return
  buyerQuoteLoading.value = true
  try {
    const response = requestId
      ? await entrustInquiryApi.buyerQuote(requestId)
      : await entrustInquiryApi.projectBuyerQuote(detail.value.projectId)
    if (response.code === API_CODE_SUCCESS) buyerQuoteView.value = normalizeBuyerQuoteView(response)
    else buyerQuoteError.value = response.message || '内部价格信息加载失败'
  } catch (error) {
    buyerQuoteError.value = error?.message || '内部价格信息加载失败'
  } finally {
    buyerQuoteLoading.value = false
  }
}
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) {
  if (!event?.show) {
    detail.value = {}
    buyerQuoteView.value = null
    buyerQuoteError.value = ''
  }
}
function outsourceTypeText(value) { return { operation: '工序委外', part: '零件委外', mold: '模具委外' }[value] || displayText(value) }
function invitationStatusText(value, group = {}) {
  if (value === 'sent' || value === 'draft_quoted') return '待回复'
  if (value === 'quoted') return group?.isHeatTreatment ? '已回复交期' : '已报价'
  if (value === 'declined') return '已拒绝'
  return displayText(value)
}
function orderStatusText(item = {}) {
  if (item.hasOrder) return '已下单'
  if (Number(item.quotedSupplierCount || 0) > 0) return '待下单'
  return item.isHeatTreatment ? '待回复交期' : '未报价'
}
function orderStatusClass(item = {}) {
  if (item.hasOrder) return 'status-pill success'
  if (Number(item.quotedSupplierCount || 0) > 0) return 'status-pill warning'
  return 'status-pill muted'
}
function cardClass(item = {}) {
  if (item.hasOrder) return 'inquiry-card ordered'
  if (Number(item.quotedSupplierCount || 0) > 0) return 'inquiry-card pending'
  return 'inquiry-card'
}
function overviewClass(item = {}) {
  if (item.hasOrder) return 'overview-card success'
  if (Number(item.quotedSupplierCount || 0) > 0) return 'overview-card warning'
  return 'overview-card muted'
}
function dateText(value) { const text = trimText(value).replace('T', ' '); return text ? text.slice(0, 10) : '-' }
function dateTimeText(value) { const text = trimText(value).replace('T', ' '); return text ? text.slice(0, 19) : '-' }
function moneyText(value) {
  const num = Number(value || 0)
  return num > 0 ? `CNY ${formatNumberText(num, 2)}` : '-'
}
function supplierSummaryText(item = {}) {
  const quoted = (item.suppliers || []).filter((supplier) => supplier.invitationStatus === 'quoted').length
  return quoted ? `${quoted} 家已回复` : '暂无回复'
}
function regionText(supplier = {}) {
  const province = String(supplier.province || '').replace('省', '')
  const city = String(supplier.city || '').replace('市', '')
  if (province === '山东' && city === '青岛') return '同城'
  if (province === '山东') return '同省'
  return province || city ? [province, city].filter(Boolean).join('/') : '外地'
}
function daysLabel(dateStr) {
  const text = trimText(dateStr)
  if (!text) return ''
  const today = new Date(); today.setHours(0, 0, 0, 0)
  const target = new Date(text); target.setHours(0, 0, 0, 0)
  const diff = Math.round((target - today) / (24 * 60 * 60 * 1000))
  if (Number.isNaN(diff)) return ''
  if (diff < 0) return `已逾期${Math.abs(diff)}天`
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  return `${diff}天后`
}
function canAwardSupplier(supplier = {}) {
  if (!canAward.value) return false
  if (supplier.hasEffectiveOrder) return false
  if (supplier.invitationStatus !== 'quoted') return false
  if (quoteRangeResult(supplier)) return false
  return Boolean(supplier.unitPrice || supplier.quoteDeliveryDate) && supplier.requestId && supplier.quotationId
}
function quoteForSupplier(supplier = {}) {
  if (!buyerQuoteView.value) return null
  return buyerQuoteView.value.quotes.find((quote) =>
    (supplier.quotationId && Number(quote.quotationId) === Number(supplier.quotationId)) ||
    (supplier.invitationId && Number(quote.invitationId) === Number(supplier.invitationId)) ||
    (supplier.supplierId && Number(quote.supplierId) === Number(supplier.supplierId))
  ) || null
}
function quoteRangeResult(supplier = {}) { return quoteForSupplier(supplier)?.rangeResult || '' }
function canSubmitFinalPrice(supplier = {}) {
  return canAward.value && !supplier.hasEffectiveOrder && supplier.invitationStatus === 'quoted' && quoteRangeResult(supplier) === 'over_range'
}
function openFinalPrice(supplier = {}) {
  const quote = quoteForSupplier(supplier)
  const inquiryId = buyerQuoteView.value?.inquiryId
  if (!quote?.quotationId || !inquiryId) { toast.showErrorToast('缺少超区间报价信息'); return }
  finalPriceInquiryId.value = inquiryId
  finalPricePopup.value?.open?.('bottom')
}
function closeFinalPrice() {
  finalPricePopup.value?.close?.()
  finalPriceInquiryId.value = ''
}
function handleFinalPriceCompleted() {
  closeFinalPrice()
  closeDetail()
  refreshList()
}
async function openAward(supplier = {}) {
  awardTarget.value = supplier
  approvalNodes.value = []
  Object.keys(approvalForm).forEach((key) => { delete approvalForm[key] })
  awardPopup.value?.open?.('bottom')
  approvalLoading.value = true
  try {
    const response = await entrustInquiryApi.launchConfig('outsource_order_approval')
    const config = response.data || response || {}
    const nodes = (config.nodes || []).filter((node) => node.nodeType === 'approval' || node.node_type === 'approval')
    approvalNodes.value = nodes
    nodes.forEach((node) => {
      const candidates = candidateUsers(node)
      approvalForm[nodeCode(node)] = candidates[0]?.value || ''
    })
  } finally {
    approvalLoading.value = false
  }
}
function closeAward() { if (!submitting.value) awardPopup.value?.close?.() }
function nodeCode(node = {}) { return node.nodeCode || node.node_code || node.code || '' }
function nodeName(node = {}) { return node.nodeName || node.node_name || node.name || '审批节点' }
function candidateUsers(node = {}) {
  return (node.candidateUsers || node.candidate_users || []).map((user) => ({
    value: String(user.userId ?? user.user_id ?? user.id ?? ''),
    text: `${user.nickName || user.nick_name || user.userName || user.user_name || '审批人'}${user.userName || user.user_name ? `（${user.userName || user.user_name}）` : ''}`,
  })).filter((item) => item.value)
}
function candidateNames(node = {}) { const list = candidateUsers(node); return list.length ? list.map((item) => item.text) : ['无候选人'] }
function candidateIndex(node = {}) {
  const list = candidateUsers(node)
  const current = approvalForm[nodeCode(node)]
  const index = list.findIndex((item) => item.value === String(current))
  return Math.max(index, 0)
}
function selectedCandidateName(node = {}) { return candidateNames(node)[candidateIndex(node)] || '请选择审批人' }
function selectCandidate(node = {}, event) {
  const list = candidateUsers(node)
  const target = list[Number(event.detail?.value || 0)]
  if (target) approvalForm[nodeCode(node)] = target.value
}
async function confirmAward() {
  if (!awardTarget.value?.requestId || !awardTarget.value?.quotationId) {
    toast.showErrorToast('缺少询价单或报价单信息')
    return
  }
  const overrides = approvalNodes.value
    .filter((node) => approvalForm[nodeCode(node)])
    .map((node) => ({ nodeCode: nodeCode(node), userIds: [Number(approvalForm[nodeCode(node)])].filter(Boolean) }))
  submitting.value = true
  try {
    const response = await entrustInquiryApi.award(awardTarget.value.requestId, awardTarget.value.quotationId, overrides)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '确认下单失败')
      return
    }
    toast.showSuccessToast('已提交下单审批')
    closeAward()
    closeDetail()
    refreshList()
  } finally {
    submitting.value = false
  }
}
function goChat(supplier = {}) {
  if (!supplier.supplierId) { toast.showToast('缺少加工方信息'); return }
  uni.navigateTo({ url: `/pages/entrust/chat/index?supplierId=${encodeURIComponent(supplier.supplierId)}` })
}
function openDrawing(row = {}) {
  const projectNo = row.projectNo || row.project_no || ''
  uni.navigateTo({ url: `/pages/processor/drawing/index?projectNo=${encodeURIComponent(projectNo)}&moldCode=${encodeURIComponent(row.moldNos || '')}` })
}
async function exportInquiry(row = {}) {
  const sourceRows = Array.isArray(row.inquiries) && row.inquiries.length ? row.inquiries : [row]
  const exportRows = sourceRows.map((item, index) => ({
    sequence: index + 1,
    projectNo: row.projectNo,
    projectName: row.projectName,
    moldNos: row.moldNos,
    title: item.title || item.order_no || item.orderNo || `第 ${index + 1} 次询价`,
    inquiryDate: item.inquiry_date || item.inquiryDate || row.latestInquiryAt,
    deadline: item.deadline,
    supplierCount: row.totalSupplierCount,
    quotedCount: row.quotedSupplierCount,
  }))
  try {
    await exportCsvFile({
      fileName: `委外询价单_${row.projectNo || Date.now()}`,
      headers: [
        { key: 'sequence', label: '序号' }, { key: 'projectNo', label: '项目编号' },
        { key: 'projectName', label: '项目名称' }, { key: 'moldNos', label: '模具号' },
        { key: 'title', label: '询价标题' }, { key: 'inquiryDate', label: '询价时间' },
        { key: 'deadline', label: '截止时间' }, { key: 'supplierCount', label: '加工方数量' },
        { key: 'quotedCount', label: '已报价数量' },
      ],
      rows: exportRows,
    })
    toast.showSuccessToast('询价单已生成')
  } catch (error) {
    toast.showErrorToast(error?.message || error?.errMsg || '导出询价单失败')
  }
}

async function exportQuotation(supplier = {}) {
  const lineRows = supplier.linesJson?.length ? supplier.linesJson : [{}]
  const exportRows = lineRows.map((line, index) => ({
    sequence: index + 1,
    supplierName: supplier.supplierName,
    partNo: line.part_no || line.partNo,
    partName: line.part_name || line.partName,
    quantity: line.quantity || line.qty,
    unitPrice: line.unit_price || line.unitPrice || supplier.unitPrice,
    totalPrice: line.total_price || line.totalPrice,
    deliveryDate: supplier.quoteDeliveryDate,
    quotedAt: supplier.quotedAt,
    note: supplier.note,
  }))
  try {
    await exportCsvFile({
      fileName: `委外报价单_${supplier.supplierName || Date.now()}`,
      headers: [
        { key: 'sequence', label: '序号' }, { key: 'supplierName', label: '加工方' },
        { key: 'partNo', label: '零件号' }, { key: 'partName', label: '零件名称' },
        { key: 'quantity', label: '数量' }, { key: 'unitPrice', label: '单价' },
        { key: 'totalPrice', label: '总价' }, { key: 'deliveryDate', label: '报价交期' },
        { key: 'quotedAt', label: '报价时间' }, { key: 'note', label: '备注' },
      ],
      rows: exportRows,
    })
    toast.showSuccessToast('报价单已生成')
  } catch (error) {
    toast.showErrorToast(error?.message || error?.errMsg || '导出报价单失败')
  }
}

onLoad(async (options = {}) => {
  initialized.value = await authGuard(['entrust:inquiry:list'])
  if (options.keyword) keyword.value = String(options.keyword)
  if (options.projectNo || options.project_no) queryForm.projectNo = String(options.projectNo || options.project_no)
  if (options.moldCode || options.mold_code) queryForm.moldNo = String(options.moldCode || options.mold_code)
  if (options.outsourceType || options.outsource_type) queryForm.outsourceType = String(options.outsourceType || options.outsource_type)
  if (options.orderState || options.order_state) queryForm.orderState = String(options.orderState || options.order_state)
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.inquiry-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.card-main,.popup-title-wrap,.overview-main,.supplier-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.card-head,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head,.overview-card,.section-row,.supplier-head,.supplier-actions { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.refresh-btn,.mini-btn,.picker-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.refresh-btn { width:68rpx; height:68rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-title.small { font-size:28rpx; }
.section-tip,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.inquiry-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.inquiry-card { padding:22rpx; }
.inquiry-card.ordered { background:#f0fdf4; border-color:#bbf7d0; }
.inquiry-card.pending { background:#fff7ed; border-color:#fed7aa; }
.card-head { align-items:flex-start; justify-content:space-between; gap:14rpx; }
.card-title,.popup-title,.empty-title,.overview-title,.supplier-name { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.card-subtitle,.supplier-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; max-width:150rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill.success,.overview-card.success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-pill.warning,.overview-card.warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-pill.muted,.overview-card.muted { background:#f8fafc; border-color:#e2e8f0; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value,.quoted-count { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid,.supplier-info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.card-actions { align-items:center; gap:8rpx; flex-wrap:wrap; justify-content:flex-end; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.warning-btn { background:#fff7ed; color:#f97316; border:2rpx solid #fed7aa; }
.mini-btn { width:92rpx; height:56rpx; font-size:22rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions,.form-actions { gap:14rpx; margin-top:24rpx; }
.detail-panel { min-height:78vh; }
.detail-scroll { max-height:66vh; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { font-size:31rpx; line-height:1.25; }
.detail-item,.supplier-info-grid view { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child,.supplier-info-grid text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child,.supplier-info-grid text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.pricing-summary { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:16rpx; padding:16rpx; border-radius:16rpx; background:#fff7ed; border:2rpx solid #fed7aa; }
.pricing-summary view { min-width:0; }
.pricing-summary text:first-child { display:block; color:#9a3412; font-size:21rpx; }
.pricing-summary text:last-child { display:block; margin-top:6rpx; color:#7c2d12; font-size:23rpx; font-weight:900; word-break:break-all; }
.price-load-error { margin-top:14rpx; padding:14rpx; border-radius:12rpx; background:#fff1f2; color:#be123c; font-size:22rpx; }
.section-row { align-items:center; justify-content:space-between; margin-top:24rpx; }
.supplier-card,.inquiry-mini-card { margin-top:14rpx; padding:18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #e6ebf2; }
.supplier-head { align-items:flex-start; gap:14rpx; }
.rank-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:24rpx; font-weight:900; }
.supplier-price { flex-shrink:0; max-width:180rpx; color:#dc2626; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.range-label { display:inline-flex; width:max-content; margin-top:8rpx; padding:4rpx 10rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; font-weight:900; }
.range-label.in_range { background:#dcfce7; color:#15803d; }
.range-label.over_range { background:#fee2e2; color:#b91c1c; }
.range-label.range_unset { background:#fef3c7; color:#a16207; }
.supplier-info-grid .wide { grid-column:1 / -1; }
.quote-lines,.history-box { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.quote-line,.history-row { display:flex; align-items:center; justify-content:space-between; gap:14rpx; padding:8rpx 0; }
.quote-line text,.history-row text { font-size:23rpx; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.quote-line text:last-child,.history-row text:last-child { color:#dc2626; font-weight:900; }
.more-line,.history-title { display:block; margin-top:6rpx; color:#94a3b8; font-size:22rpx; }
.supplier-actions { gap:10rpx; margin-top:16rpx; }
.empty-mini { margin-top:16rpx; padding:24rpx; border-radius:16rpx; background:#f8fafc; color:#64748b; font-size:24rpx; text-align:center; }
.inquiry-mini-card text { display:block; font-size:24rpx; color:#0f172a; font-weight:800; }
.inquiry-mini-card text:last-child { margin-top:8rpx; color:#64748b; font-size:22rpx; font-weight:400; }
.picker-btn { width:100%; min-height:72rpx; padding:0 20rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #dbe5f1; color:#0f172a; font-size:25rpx; text-align:left; box-sizing:border-box; display:flex; align-items:center; }
.page-bottom-space { height:120rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
