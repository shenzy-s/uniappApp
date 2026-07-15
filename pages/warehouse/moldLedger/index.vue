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
      :default-page-size="20"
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
              <text class="page-title">模具流水台账</text>
              <text class="page-subtitle">同步电脑端仓储管理模具流水台账，查看采购、入库、委外和库存动作链路</text>
            </view>
            <view class="summary-badge">
              <text>{{ summary.totalCount || total || rows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="summary-grid">
            <view class="summary-item inbound">
              <text class="summary-value">{{ numberText(summary.inboundQuantity) }}</text>
              <text class="summary-label">入库数量</text>
            </view>
            <view class="summary-item outbound">
              <text class="summary-value">{{ numberText(summary.outboundQuantity) }}</text>
              <text class="summary-label">出库数量</text>
            </view>
            <view class="summary-item adjust">
              <text class="summary-value">{{ numberText(summary.adjustQuantity) }}</text>
              <text class="summary-label">调整数量</text>
            </view>
            <view class="summary-item amount">
              <text class="summary-value">{{ amountText(summary.amountWithTax) }}</text>
              <text class="summary-label">含税金额</text>
            </view>
            <view class="summary-item count">
              <text class="summary-value">{{ summary.totalCount || total || rows.length }}</text>
              <text class="summary-label">流水条数</text>
            </view>
          </view>

          <scroll-view scroll-x class="type-switch-scroll" show-scrollbar="false">
            <view class="type-switch">
              <button
                v-for="item in purchaseTypeViewOptions"
                :key="item.value"
                :class="activePurchaseTypeView === item.value ? 'type-chip active' : 'type-chip'"
                @click="changePurchaseTypeView(item.value)"
              >{{ item.text }}</button>
            </view>
          </scroll-view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索模具/项目/来源单号"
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
              <text class="section-title">流水明细</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无模具流水</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="ledger-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="ledger-card" @click="openChain(item)">
          <view class="ledger-head">
            <view class="ledger-main">
              <text class="ledger-title">{{ displayText(item.ledgerNo, '未生成流水号') }}</text>
              <text class="ledger-subtitle">{{ displayText(item.moldNo, '未关联模具') }} · {{ displayText(item.projectNo, '未关联项目') }}</text>
            </view>
            <view :class="directionClass(item.direction)">
              <text>{{ item.directionLabel || directionText(item.direction) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.quantity) }} {{ displayText(item.unit, '') }}</text>
              <text class="metric-label">数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ amountText(item.amountWithTax) }}</text>
              <text class="metric-label">含税金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ item.purchaseTypeLabel || purchaseTypeText(item.purchaseType) }}</text>
              <text class="metric-label">采购类型</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">业务动作</text>
              <text class="info-value">{{ item.businessActionLabel || businessActionText(item.businessAction) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">供应商/加工方</text>
              <text class="info-value">{{ displayText(item.supplierName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">仓库</text>
              <text class="info-value">{{ displayText(item.warehouseName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">项目号</text>
              <text class="info-value">{{ displayText(item.projectNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">来源单号</text>
              <text class="info-value">{{ sourceNo(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">物料/零件</text>
              <text class="info-value">{{ materialText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">对账状态</text>
              <text class="info-value">{{ item.reconciliationStatusLabel || reconciliationStatusText(item.reconciliationStatus) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">发生时间</text>
              <text class="info-value">{{ dateTimeText(item.occurTime) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ dateTimeText(item.occurTime) }}</text>
            <button v-if="canViewChain" class="primary-soft-btn mini-btn" @click.stop="openChain(item)">单据链</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选模具流水</text>
            <text class="popup-subtitle">按模具、项目、来源单号、供应商、采购类型、业务动作和方向筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">模具号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">项目号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block"><text class="label">来源单号</text><uni-easyinput v-model="queryForm.sourceNo" placeholder="PO/发货/入库/委外" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">供应商</text><uni-easyinput v-model="queryForm.supplierName" placeholder="请输入供应商/加工方" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">采购类型</text><uni-data-checkbox v-model="queryForm.purchaseType" mode="button" :localdata="purchaseTypeOptions" selected-color="#2f7df6" /></view>
        <view class="field-block"><text class="label">业务动作</text><uni-data-checkbox v-model="queryForm.businessAction" mode="button" :localdata="businessActionOptions" selected-color="#2f7df6" /></view>
        <view class="field-block"><text class="label">方向</text><uni-data-checkbox v-model="queryForm.direction" mode="button" :localdata="directionOptions" selected-color="#2f7df6" /></view>
        <view class="field-grid">
          <view class="field-block"><text class="label">开始时间</text><uni-easyinput v-model="queryForm.beginTime" placeholder="YYYY-MM-DD HH:mm:ss" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">结束时间</text><uni-easyinput v-model="queryForm.endTime" placeholder="YYYY-MM-DD HH:mm:ss" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="chainPopup" type="bottom" background-color="#ffffff" @change="onChainPopupChange">
      <view class="popup-panel chain-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">单据链</text>
            <text class="popup-subtitle">{{ displayText(chainLedger.ledgerNo) }} · {{ displayText(chainLedger.moldNo) }}</text>
          </view>
          <button class="popup-close" @click="closeChain">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="chain-scroll">
          <view class="overview-card">
            <view class="overview-main">
              <text class="overview-title">{{ sourceChainText(chainLedger) }}</text>
              <text class="overview-desc">{{ chainLedger.businessActionLabel || businessActionText(chainLedger.businessAction) }} · {{ chainLedger.purchaseTypeLabel || purchaseTypeText(chainLedger.purchaseType) }}</text>
            </view>
          </view>

          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item"><text>流水号</text><text>{{ displayText(chainLedger.ledgerNo) }}</text></view>
              <view class="detail-item"><text>模具号</text><text>{{ displayText(chainLedger.moldNo) }}</text></view>
              <view class="detail-item"><text>业务动作</text><text>{{ chainLedger.businessActionLabel || businessActionText(chainLedger.businessAction) }}</text></view>
              <view class="detail-item"><text>采购类型</text><text>{{ chainLedger.purchaseTypeLabel || purchaseTypeText(chainLedger.purchaseType) }}</text></view>
              <view class="detail-item"><text>供应商</text><text>{{ displayText(chainLedger.supplierName) }}</text></view>
              <view class="detail-item"><text>仓库</text><text>{{ displayText(chainLedger.warehouseName) }}</text></view>
              <view class="detail-item wide"><text>来源单据链</text><text>{{ sourceChainText(chainLedger) }}</text></view>
              <view class="detail-item"><text>来源类型</text><text>{{ sourceTableText(chainLedger.sourceTable) }}</text></view>
              <view class="detail-item"><text>来源明细</text><text>{{ ledgerDetailText(chainLedger) }}</text></view>
              <view class="detail-item wide"><text>备注</text><text>{{ displayText(chainLedger.remark, '暂无备注') }}</text></view>
            </view>
          </view>

          <view class="chain-section">
            <text class="chain-section-title">关联单据</text>
            <view v-if="!chainNodes.length" class="mini-empty">暂无关联单据</view>
            <view v-for="node in chainNodes" :key="nodeKey(node)" class="chain-node">
              <view class="node-dot"></view>
              <view class="node-main">
                <text class="node-title">{{ displayText(node.label) }}</text>
                <text class="node-no">{{ displayText(node.no || node.id) }}</text>
                <text class="node-time">{{ nodeTimeText(node) }}</text>
              </view>
            </view>
          </view>

          <view class="chain-section">
            <text class="chain-section-title">当前明细流水 ({{ chainLedgers.length }})</text>
            <view v-if="!chainLedgers.length" class="mini-empty">暂无当前明细流水</view>
            <view v-for="(ledger, index) in chainLedgers" :key="rowKey(ledger, index)" class="chain-ledger">
              <view>
                <text class="chain-ledger-title">{{ ledger.businessActionLabel || businessActionText(ledger.businessAction) }}</text>
                <text class="chain-ledger-subtitle">{{ dateTimeText(ledger.occurTime) }} · {{ sourceNo(ledger) }}</text>
                <text class="chain-ledger-subtitle">{{ materialText(ledger) }} · {{ ledger.directionLabel || directionText(ledger.direction) }}</text>
              </view>
              <text class="chain-ledger-qty">{{ numberText(ledger.quantity) }} {{ displayText(ledger.unit, '') }}</text>
            </view>
          </view>

          <view class="chain-section">
            <text class="chain-section-title">主单流水 ({{ chainDocumentLedgers.length }})</text>
            <view v-if="!chainDocumentLedgers.length" class="mini-empty">暂无主单流水</view>
            <view v-for="(ledger, index) in chainDocumentLedgers" :key="`document-${rowKey(ledger, index)}`" class="chain-ledger">
              <view>
                <text class="chain-ledger-title">{{ ledger.businessActionLabel || businessActionText(ledger.businessAction) }}</text>
                <text class="chain-ledger-subtitle">{{ dateTimeText(ledger.occurTime) }} · {{ sourceNo(ledger) }}</text>
                <text class="chain-ledger-subtitle">{{ materialText(ledger) }} · {{ ledger.directionLabel || directionText(ledger.direction) }}</text>
              </view>
              <text class="chain-ledger-qty">{{ numberText(ledger.quantity) }} {{ displayText(ledger.unit, '') }}</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { useToast } from '../../../hooks/useToast'
import { authGuard, hasAnyPermission } from '../../../router/guard'
import { moldLedgerApi } from '../../../api/warehouse/moldLedger'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['warehouse:moldLedger:list']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const chainPopup = ref(null)
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const chainLoading = ref(false)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const chain = ref({ ledger: null, nodes: [], ledgers: [], documentLedgers: [] })
const summary = ref({
  inboundQuantity: 0,
  outboundQuantity: 0,
  adjustQuantity: 0,
  amountWithTax: 0,
  totalCount: 0,
})

const queryForm = reactive({
  moldNo: '',
  projectNo: '',
  sourceNo: '',
  supplierName: '',
  purchaseType: '',
  businessAction: '',
  direction: '',
  beginTime: '',
  endTime: '',
})

const purchaseTypeOptions = [
  { text: '全部', value: '' },
  { text: '原材', value: 'material' },
  { text: '五金', value: 'hardware' },
  { text: '工序委外', value: 'process_outsource' },
  { text: '零件委外', value: 'part_outsource' },
]
const purchaseTypeViewOptions = [
  { text: '全部', value: 'all' },
  { text: '原材', value: 'material' },
  { text: '五金', value: 'hardware' },
  { text: '零件委外', value: 'part_outsource' },
  { text: '工序委外', value: 'process_outsource' },
]
const businessActionOptions = [
  { text: '全部', value: '' },
  { text: '供应商发货', value: 'supplier_delivery' },
  { text: '到货确认', value: 'arrival_confirm' },
  { text: '采购入库', value: 'inbound' },
  { text: '质检合格', value: 'inspection_pass' },
  { text: '质检不合格', value: 'inspection_reject' },
  { text: '供应商退货', value: 'supplier_return' },
  { text: '委外发料', value: 'outsource_issue' },
  { text: '委外回库', value: 'outsource_return' },
  { text: '装配入库', value: 'assembly_finished_inbound' },
  { text: '库存调整', value: 'inventory_adjust' },
]
const directionOptions = [
  { text: '全部', value: '' },
  { text: '入库', value: 'in' },
  { text: '出库', value: 'out' },
  { text: '调整', value: 'adjust' },
]
const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  color: '#0f172a',
}

const canViewChain = computed(() => hasAnyPermission(['warehouse:moldLedger:chain']))
const activePurchaseTypeView = ref('all')
const chainLedger = computed(() => normalizeLedger(chain.value.ledger || {}))
const chainNodes = computed(() => Array.isArray(chain.value.nodes) ? chain.value.nodes : [])
const chainLedgers = computed(() => (Array.isArray(chain.value.ledgers) ? chain.value.ledgers : []).map(normalizeLedger))
const chainDocumentLedgers = computed(() => (Array.isArray(chain.value.documentLedgers) ? chain.value.documentLedgers : []).map(normalizeLedger))
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) count += 1
  })
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条流水`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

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

function toNumber(value) {
  const parsed = Number(value ?? 0)
  return Number.isFinite(parsed) ? parsed : 0
}

function numberText(value) {
  const numberValue = toNumber(value)
  return Number.isInteger(numberValue) ? String(numberValue) : numberValue.toFixed(3).replace(/\.?0+$/, '')
}

function amountText(value) {
  const numberValue = toNumber(value)
  return numberValue.toFixed(2)
}

function unwrapPayload(response = {}) {
  const payload = response?.data ?? response
  if (payload?.data && typeof payload.data === 'object' && !Array.isArray(payload.data)) return payload.data
  return payload
}

function extractRows(response = {}) {
  const payload = unwrapPayload(response)
  const rows = response.rows ?? payload.rows ?? payload.list ?? payload.items ?? payload.records ?? []
  return Array.isArray(rows) ? rows : []
}

function extractTotal(response = {}, fallback = 0) {
  const payload = unwrapPayload(response)
  return Number(response.total ?? payload.total ?? payload.count ?? payload.totalCount ?? fallback) || fallback
}

function normalizeChain(response = {}, fallbackLedger = {}) {
  const payload = unwrapPayload(response)
  return {
    ledger: payload.ledger || fallbackLedger,
    nodes: Array.isArray(payload.nodes) ? payload.nodes : [],
    ledgers: Array.isArray(payload.ledgers) && payload.ledgers.length ? payload.ledgers : [fallbackLedger],
    documentLedgers: Array.isArray(payload.documentLedgers) && payload.documentLedgers.length ? payload.documentLedgers : [fallbackLedger],
  }
}

function dateTimeText(value) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  return text.length >= 16 ? text.slice(0, 16) : text
}

function normalizeLedger(row = {}) {
  const source = unwrapPayload(row)
  return {
    ...source,
    id: source.id,
    ledgerNo: source.ledgerNo ?? source.ledger_no,
    documentChainKey: source.documentChainKey ?? source.document_chain_key,
    occurTime: source.occurTime ?? source.occur_time,
    moldNo: source.moldNo ?? source.mold_no,
    projectNo: source.projectNo ?? source.project_no,
    partNo: source.partNo ?? source.part_no,
    partName: source.partName ?? source.part_name,
    materialCode: source.materialCode ?? source.material_code,
    materialName: source.materialName ?? source.material_name,
    purchaseType: source.purchaseType ?? source.purchase_type,
    businessAction: source.businessAction ?? source.business_action,
    direction: source.direction,
    warehouseName: source.warehouseName ?? source.warehouse_name ?? source.warehouse,
    supplierName: source.supplierName ?? source.supplier_name ?? source.processorName ?? source.processor_name,
    purchaseOrderNo: source.purchaseOrderNo ?? source.purchase_order_no,
    deliveryNo: source.deliveryNo ?? source.delivery_no,
    inboundNo: source.inboundNo ?? source.inbound_no,
    inspectionNo: source.inspectionNo ?? source.inspection_no,
    returnNo: source.returnNo ?? source.return_no,
    outsourceOrderNo: source.outsourceOrderNo ?? source.outsource_order_no,
    assemblyNo: source.assemblyNo ?? source.assembly_no,
    sourceTable: source.sourceTable ?? source.source_table,
    sourceNo: source.sourceNo ?? source.source_no,
    sourceChainText: source.sourceChainText ?? source.source_chain_text,
    quantity: source.quantity ?? 0,
    unit: source.unit,
    amountWithTax: source.amountWithTax ?? source.amount_with_tax ?? 0,
    reconciliationStatus: source.reconciliationStatus ?? source.reconciliation_status,
    remark: source.remark,
    purchaseTypeLabel: source.purchaseTypeLabel ?? source.purchase_type_label,
    businessActionLabel: source.businessActionLabel ?? source.business_action_label,
    directionLabel: source.directionLabel ?? source.direction_label,
    reconciliationStatusLabel: source.reconciliationStatusLabel ?? source.reconciliation_status_label,
  }
}

function rowKey(item, index) {
  return item.id || item.ledgerNo || String(index)
}

function nodeKey(node = {}) {
  return `${node.type || 'node'}-${node.no || node.id || Math.random()}`
}

function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^(PO|DL|IN|QC|RT|OUT|ASM|WML|ML)/i.test(text)) query.sourceNo = text
    else if (/^(M|MO|MJ|MD)/i.test(text)) query.moldNo = text
    else query.projectNo = text
  }
  Object.keys(queryForm).forEach((key) => {
    if (hasText(queryForm[key])) query[key] = queryForm[key]
  })
  if (activePurchaseTypeView.value !== 'all') query.purchaseType = activePurchaseTypeView.value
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
    const [listResponse, summaryResponse] = await Promise.all([
      moldLedgerApi.list(query),
      pageNo === 1 ? moldLedgerApi.summary(query) : Promise.resolve(null),
    ])
    if (listResponse.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(listResponse.message || '加载模具流水台账失败')
      toast.showErrorToast(listResponse.message || '加载模具流水台账失败')
      return
    }
    if (summaryResponse?.code === API_CODE_SUCCESS) {
      summary.value = unwrapPayload(summaryResponse) || summary.value
    }
    const pageRows = extractRows(listResponse).map(normalizeLedger)
    total.value = extractTotal(listResponse, pageRows.length)
    const list = pageNo === 1 ? pageRows : [...rows.value, ...pageRows]
    loaded.value = true
    completePaging(list, total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载模具流水台账失败')
    toast.showErrorToast(error?.message || '加载模具流水台账失败')
  } finally {
    loading.value = false
  }
}

function completePaging(list, totalCount, pageSize, pageList = list) {
  rows.value = list
  const noMore = list.length >= totalCount || pageList.length < pageSize
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(pageList, noMore)
    return
  }
  paging.value?.completeByTotal?.(pageList, totalCount)
}

function completePagingError(message) {
  rows.value = []
  total.value = 0
  pagingRows.value = []
  paging.value?.completeByError?.(message)
}

function refreshList() {
  if (loading.value) return
  paging.value?.reload ? paging.value.reload(true) : queryRows()
}

function handleSearch() {
  closeFilter()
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
  keyword.value = ''
  Object.keys(queryForm).forEach((key) => {
    queryForm[key] = ''
  })
  activePurchaseTypeView.value = 'all'
  closeFilter()
  refreshList()
}

function changePurchaseTypeView(value) {
  activePurchaseTypeView.value = value || 'all'
  queryForm.purchaseType = value && value !== 'all' ? value : ''
  refreshList()
}

async function openChain(row = {}) {
  if (!canViewChain.value) {
    toast.showToast('暂无单据链权限')
    return
  }
  const current = normalizeLedger(row)
  chain.value = { ledger: current, nodes: [], ledgers: [current], documentLedgers: [current] }
  chainPopup.value?.open?.('bottom')
  if (!current.id && !current.documentChainKey) return
  chainLoading.value = true
  try {
    const response = await moldLedgerApi.documentChain({
      ledgerId: current.id,
      documentChainKey: current.documentChainKey,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载单据链失败')
      return
    }
    chain.value = normalizeChain(response, current)
  } finally {
    chainLoading.value = false
  }
}

function closeChain() {
  chainPopup.value?.close?.()
}

function onChainPopupChange(event) {
  if (!event?.show) chain.value = { ledger: null, nodes: [], ledgers: [], documentLedgers: [] }
}

function purchaseTypeText(value) {
  const match = purchaseTypeOptions.find((item) => item.value === value)
  return match?.text || displayText(value)
}

function businessActionText(value) {
  const match = businessActionOptions.find((item) => item.value === value)
  return match?.text || displayText(value)
}

function directionText(value) {
  if (value === 'in') return '入库'
  if (value === 'out') return '出库'
  if (value === 'adjust') return '调整'
  return displayText(value)
}

function directionClass(value) {
  if (value === 'in') return 'direction-pill direction-in'
  if (value === 'out') return 'direction-pill direction-out'
  if (value === 'adjust') return 'direction-pill direction-adjust'
  return 'direction-pill direction-info'
}

function reconciliationStatusText(value) {
  if (value === 'pending') return '待对账'
  if (value === 'in_statement') return '已进对账单'
  if (value === 'reconciled') return '已完成'
  if (value === 'excluded') return '不参与'
  return displayText(value)
}

function sourceNo(row = {}) {
  return displayText(row.sourceNo || row.purchaseOrderNo || row.deliveryNo || row.inboundNo || row.inspectionNo || row.returnNo || row.outsourceOrderNo || row.assemblyNo)
}

function sourceChainText(row = {}) {
  if (hasText(row.sourceChainText)) return row.sourceChainText
  const items = [
    ['采购订单', row.purchaseOrderNo],
    ['供应商发货', row.deliveryNo],
    ['入库单', row.inboundNo],
    ['质检单', row.inspectionNo],
    ['退货单', row.returnNo],
    ['委外单', row.outsourceOrderNo],
    ['装配单', row.assemblyNo],
  ]
  const text = items.filter(([, no]) => hasText(no)).map(([label, no]) => `${label}: ${no}`).join(' / ')
  return text || sourceNo(row)
}

function sourceTableText(value) {
  const labels = {
    material_inbound_detail: '入库明细',
    quality_inspection_detail: '质检明细',
    material_stock_flow: '物料库存流水',
    part_inventory_flow: '零件库存流水',
    entrust_material_shipment_line: '委外发料明细',
    entrust_product_shipment_line: '委外回库明细',
  }
  return labels[value] || displayText(value)
}

function materialText(row = {}) {
  const code = row.materialCode || row.partNo
  const name = row.materialName || row.partName
  return [code, name].filter((item) => hasText(item)).join(' ') || '-'
}

function ledgerDetailText(row = {}) {
  const material = materialText(row)
  const quantity = `${numberText(row.quantity)} ${displayText(row.unit, '')}`.trim()
  return [material !== '-' ? material : '', quantity].filter(Boolean).join(' / ') || '-'
}

function nodeTimeText(node = {}) {
  const createdAt = dateTimeText(node.createdAt || node.created_at)
  const updatedAt = dateTimeText(node.updatedAt || node.updated_at)
  return `创建 ${createdAt} / 修改 ${updatedAt}`
}

async function initPage() {
  const allowed = await authGuard(ACCESS_PERMISSIONS)
  if (!allowed) return
  initialized.value = true
  refreshList()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.ledger-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.ledger-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.summary-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; margin-top:16rpx; }
.summary-item { min-width:0; padding:18rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; background:#fff; }
.summary-item.inbound { background:#ecfdf5; border-color:#bbf7d0; }
.summary-item.outbound { background:#fff7ed; border-color:#fed7aa; }
.summary-item.adjust { background:#f8fafc; border-color:#dbe5f1; }
.summary-item.amount { background:#eff6ff; border-color:#bfdbfe; }
.summary-item.count { background:#f5f3ff; border-color:#ddd6fe; }
.summary-value { display:block; font-size:28rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.summary-label { display:block; margin-top:8rpx; font-size:22rpx; color:#64748b; }
.type-switch-scroll { margin-top:16rpx; width:100%; white-space:nowrap; }
.type-switch { display:flex; gap:12rpx; min-width:max-content; }
.type-chip { flex-shrink:0; height:62rpx; margin:0; padding:0 22rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; font-size:24rpx; font-weight:900; line-height:62rpx; }
.type-chip.active { background:#2563eb; border-color:#2563eb; color:#fff; }
.query-toolbar,.list-head,.ledger-head,.card-foot,.filter-actions,.popup-head,.overview-card { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.ledger-subtitle,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.ledger-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.ledger-card { padding:22rpx; }
.ledger-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.ledger-title,.popup-title,.empty-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.direction-pill { flex-shrink:0; max-width:160rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.direction-pill text { font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.direction-in { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.direction-out { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.direction-adjust,.direction-info { background:#f8fafc; border-color:#dbe5f1; color:#64748b; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:26rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.mini-btn { width:126rpx; height:58rpx; font-size:23rpx; }
.action-btn { flex:1; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.field-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions { gap:14rpx; margin-top:24rpx; }
.chain-panel { min-height:72vh; }
.chain-scroll { max-height:68vh; }
.overview-card { padding:20rpx; border-radius:18rpx; background:#eff6ff; border:2rpx solid #bfdbfe; align-items:center; }
.overview-title { display:block; font-size:27rpx; line-height:1.45; font-weight:900; color:#0f172a; }
.detail-section,.chain-section { margin-top:22rpx; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item.wide { grid-column:1 / -1; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.chain-section-title { display:block; margin-bottom:14rpx; font-size:28rpx; font-weight:900; color:#0f172a; }
.mini-empty { padding:22rpx; border-radius:16rpx; background:#f8fafc; color:#94a3b8; font-size:24rpx; text-align:center; }
.chain-node { display:flex; align-items:flex-start; gap:14rpx; padding:18rpx 0; border-bottom:2rpx solid #eef2f7; }
.node-dot { width:18rpx; height:18rpx; margin-top:8rpx; border-radius:50%; background:#2563eb; flex-shrink:0; }
.node-main { flex:1; min-width:0; }
.node-title,.chain-ledger-title { display:block; font-size:26rpx; line-height:1.35; font-weight:900; color:#0f172a; }
.node-no,.node-time,.chain-ledger-subtitle { display:block; margin-top:6rpx; font-size:22rpx; line-height:1.4; color:#64748b; word-break:break-all; }
.chain-ledger { display:flex; align-items:center; justify-content:space-between; gap:14rpx; padding:18rpx; margin-bottom:12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; }
.chain-ledger > view { flex:1; min-width:0; }
.chain-ledger-qty { flex-shrink:0; max-width:170rpx; font-size:24rpx; font-weight:900; color:#2563eb; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.page-bottom-space { height:32rpx; }
</style>
