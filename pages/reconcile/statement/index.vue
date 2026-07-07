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
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多对账单"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">对账单管理</text>
              <text class="page-subtitle">同步电脑端对账管理对账单，查看账期、伙伴、金额、确认与归档状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <scroll-view v-if="isInternalUser" scroll-x class="type-tabs" :show-scrollbar="false">
            <view class="type-tabs-inner">
              <view v-for="item in statementTypeTabs" :key="item.value" :class="bizTypeTab === item.value ? 'type-tab active' : 'type-tab'" @click="selectBizType(item.value)">
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索对账单号/伙伴/模具" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2563eb' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view v-for="item in quickStatusOptions" :key="item.value" :class="queryForm.status === item.value ? 'status-tab active' : 'status-tab'" @click="selectStatus(item.value)">
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="stat-grid">
            <view class="stat-item">
              <text>{{ amountText(summaryAmount) }}</text>
              <text>价税合计</text>
            </view>
            <view class="stat-item">
              <text>{{ ledgerTotal }}</text>
              <text>流水数</text>
            </view>
            <view class="stat-item">
              <text>{{ exceptionTotal }}</text>
              <text>异常数</text>
            </view>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">对账单列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="empty-card">
        <uni-icons type="folder" size="34" color="#94a3b8" />
        <text class="empty-title">暂无对账单</text>
        <text class="empty-desc">请调整搜索或筛选条件后重试</text>
      </view>

      <view v-else class="statement-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="statement-card" @click="openDetail(item)">
          <view class="card-head">
            <view :class="['statement-icon', bizTypeClass(item.bizType)]">
              <text>{{ bizTypeShort(item.bizType) }}</text>
            </view>
            <view class="card-main">
              <text class="card-title">{{ displayText(item.statementNo, '未维护单号') }}</text>
              <text class="card-subtitle">{{ displayText(item.partnerName) }} · {{ displayText(item.statementMonth) }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ amountText(item.amountWithTax) }}</text>
              <text class="metric-label">价税合计</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.ledgerCount, '0') }}</text>
              <text class="metric-label">流水数</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.exceptionCount, '0') }}</text>
              <text class="metric-label">异常数</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">业务类型</text>
              <text class="info-value">{{ bizTypeText(item.bizType, item.bizTypeLabel) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">模具号</text>
              <text class="info-value">{{ displayText(item.moldNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">归档状态</text>
              <text class="info-value">{{ archiveStatusText(item) }}</text>
            </view>
          </view>

          <view class="amount-row">
            <text>未税 {{ amountText(item.amountWithoutTax) }}</text>
            <text>税额 {{ amountText(item.taxAmount) }}</text>
            <text>调整 {{ amountText(item.adjustmentAmount) }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.remark || item.createdAt, '点击查看对账明细') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canSupplierConfirm(item)" class="success-soft-btn mini-btn" @click.stop="confirmStatement(item)">确认</button>
              <button v-if="canCancel(item)" class="danger-soft-btn mini-btn" @click.stop="cancelStatement(item)">作废</button>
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
            <text class="popup-title">筛选对账单</text>
            <text class="popup-subtitle">按账期、伙伴、模具、来源单号、状态和归档状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block"><text class="label">账期月份</text><uni-easyinput v-model="queryForm.statementMonth" placeholder="例如 2026-06" :input-border="false" :styles="inputStyles" /></view>
        <view v-if="isInternalUser" class="field-block"><text class="label">伙伴名称</text><uni-easyinput v-model="queryForm.partnerName" placeholder="供应商/加工方名称" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">模具号</text><uni-easyinput v-model="queryForm.moldNo" placeholder="请输入模具号" :input-border="false" :styles="inputStyles" /></view>
        <view class="field-block"><text class="label">来源单号</text><uni-easyinput v-model="queryForm.sourceNo" placeholder="采购/发货/入库/退货单号" :input-border="false" :styles="inputStyles" /></view>
        <view v-if="isInternalUser" class="field-block"><text class="label">业务类型</text><uni-data-checkbox v-model="queryForm.bizType" mode="button" :localdata="bizTypeOptions" selected-color="#2563eb" /></view>
        <view class="field-block"><text class="label">状态</text><uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2563eb" /></view>
        <view class="field-block"><text class="label">归档状态</text><uni-data-checkbox v-model="queryForm.archiveStatus" mode="button" :localdata="archiveStatusOptions" selected-color="#2563eb" /></view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detailStatement.statementNo, '对账单详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detailStatement.partnerName) }} · {{ statusText(detailStatement) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-summary">
            <view class="detail-money">
              <text>{{ amountText(detailStatement.amountWithTax) }}</text>
              <text>价税合计</text>
            </view>
            <view class="detail-summary-grid">
              <view><text>未税</text><text>{{ amountText(detailStatement.amountWithoutTax) }}</text></view>
              <view><text>税额</text><text>{{ amountText(detailStatement.taxAmount) }}</text></view>
              <view><text>调整</text><text>{{ amountText(detailStatement.adjustmentAmount) }}</text></view>
              <view><text>开票</text><text>{{ amountText(detailStatement.invoiceAmount) }}</text></view>
            </view>
          </view>

          <view class="detail-grid">
            <view class="detail-item"><text>账期</text><text>{{ displayText(detailStatement.statementMonth) }}</text></view>
            <view class="detail-item"><text>业务类型</text><text>{{ bizTypeText(detailStatement.bizType, detailStatement.bizTypeLabel) }}</text></view>
            <view class="detail-item"><text>伙伴</text><text>{{ displayText(detailStatement.partnerName) }}</text></view>
            <view class="detail-item"><text>模具号</text><text>{{ displayText(detailStatement.moldNo) }}</text></view>
            <view class="detail-item"><text>流水数</text><text>{{ displayText(detailStatement.ledgerCount, '0') }}</text></view>
            <view class="detail-item"><text>异常数</text><text>{{ displayText(detailStatement.exceptionCount, '0') }}</text></view>
            <view class="detail-item"><text>归档</text><text>{{ archiveStatusText(detailStatement) }}</text></view>
            <view class="detail-item"><text>创建时间</text><text>{{ dateTimeText(detailStatement.createdAt) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detailStatement.remark, '暂无备注') }}</text></view>
          </view>

          <view class="detail-section">
            <view class="detail-section-head">
              <text>对账明细</text>
              <text>{{ detailRows.length }} 条</text>
            </view>
            <view v-if="detailLoading" class="loading-text">正在加载明细...</view>
            <view v-else-if="!detailRows.length" class="mini-empty">暂无明细</view>
            <view v-for="item in detailRows" :key="item.id || item.ledgerNo" class="detail-row-card">
              <view class="detail-row-head">
                <view>
                  <text class="detail-row-title">{{ displayText(item.ledgerNo || item.sourceChainText, '未维护流水号') }}</text>
                  <text class="detail-row-subtitle">{{ displayText(item.partName || item.materialName) }} · {{ displayText(item.businessActionLabel || item.businessAction) }}</text>
                </view>
                <text class="detail-row-money">{{ amountText(item.amountWithTax) }}</text>
              </view>
              <view class="detail-row-info">
                <text>数量 {{ displayText(item.quantity, '0') }}{{ item.unit || '' }}</text>
                <text>单价 {{ amountText(item.unitPrice) }}</text>
                <text>{{ displayText(item.purchaseTypeLabel || item.purchaseType) }}</text>
              </view>
              <text class="detail-row-chain">{{ displayText(item.sourceChainText || item.purchaseOrderNo || item.deliveryNo || item.inboundNo, '暂无来源链路') }}</text>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="canSupplierConfirm(detailStatement)" class="primary-btn action-btn" @click="confirmStatement(detailStatement)">确认无异议</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { reconcileStatementApi } from '../../../api/reconcile/statement'
import { authGuard, hasAnyPermission, hasAnyRole } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const ACCESS_PERMISSIONS = [
  'reconcile:statement:list',
  'reconcile:statement:query',
  'reconcile:statement:detail',
  'supplier:reconcile:page',
  'supplier:reconcile:list',
  'supplier:reconcile:confirm',
  'supplier:reconcile:dispute',
]
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const initialized = ref(false)
const firstShowHandled = ref(false)
const loaded = ref(false)
const filterVisible = ref(false)
const detailLoading = ref(false)
const bizTypeTab = ref('all')
const detail = ref({ statement: {}, details: [] })
const queryForm = reactive({ statementMonth: '', partnerName: '', moldNo: '', sourceNo: '', bizType: '', status: '', archiveStatus: '' })

const inputStyles = { backgroundColor: '#f8fafc', borderRadius: '18rpx', color: '#0f172a' }
const bizTypeOptions = [
  { text: '全部', value: '' },
  { text: '原材', value: 'material' },
  { text: '五金', value: 'hardware' },
  { text: '零件委外', value: 'part_outsource' },
  { text: '工序委外', value: 'process_outsource' },
  { text: '委外汇总', value: 'outsource' },
]
const statementTypeTabs = [
  { text: '全部', value: 'all' },
  { text: '原材', value: 'material' },
  { text: '五金', value: 'hardware' },
  { text: '委外', value: 'outsource' },
]
const internalStatusOptions = [
  { text: '全部', value: '' },
  { text: '已生成', value: 'generated' },
  { text: '内部确认中', value: 'internal_confirming' },
  { text: '内部已确认', value: 'internal_confirmed' },
  { text: '外部已确认', value: 'external_confirmed' },
  { text: '外部有异议', value: 'supplier_disputed' },
  { text: '已确认', value: 'confirmed' },
  { text: '已作废', value: 'cancelled' },
]
const supplierStatusOptions = [
  { text: '全部', value: '' },
  { text: '待确认', value: 'internal_confirmed' },
  { text: '已确认', value: 'external_confirmed' },
  { text: '已反馈异议', value: 'supplier_disputed' },
  { text: '已完成', value: 'confirmed' },
]
const archiveStatusOptions = [
  { text: '全部', value: '' },
  { text: '未归档', value: 'unarchived' },
  { text: '已归档', value: 'archived' },
]

const isInternalUser = computed(() => hasAnyPermission(['reconcile:statement:list', 'reconcile:statement:query', 'reconcile:statement:detail']))
const isSupplierUser = computed(() => !isInternalUser.value && hasAnyPermission(['supplier:reconcile:page', 'supplier:reconcile:list', 'supplier:reconcile:confirm', 'supplier:reconcile:dispute']))
const statusOptions = computed(() => isInternalUser.value ? internalStatusOptions : supplierStatusOptions)
const quickStatusOptions = computed(() => statusOptions.value)
const showEmpty = computed(() => loaded.value && !rows.value.length)
const listTipText = computed(() => `共 ${total.value || rows.value.length} 张对账单`)
const summaryAmount = computed(() => rows.value.reduce((sum, item) => sum + toNumber(item.amountWithTax, 0), 0))
const ledgerTotal = computed(() => rows.value.reduce((sum, item) => sum + toNumber(item.ledgerCount, 0), 0))
const exceptionTotal = computed(() => rows.value.reduce((sum, item) => sum + toNumber(item.exceptionCount, 0), 0))
const detailStatement = computed(() => detail.value?.statement || {})
const detailRows = computed(() => detail.value?.details || [])

function buildParams(pageNo, pageSize) {
  const params = {
    pageNum: pageNo,
    pageSize,
    statementMonth: queryForm.statementMonth,
    partnerName: queryForm.partnerName,
    moldNo: queryForm.moldNo,
    sourceNo: queryForm.sourceNo,
    bizType: queryForm.bizType,
    status: queryForm.status,
    archiveStatus: queryForm.archiveStatus,
  }
  const key = trimText(keyword.value)
  if (key) params.statementNo = key
  if (!isInternalUser.value) params.bizType = defaultExternalBizType()
  return params
}

async function queryRows(pageNo, pageSize) {
  if (!initialized.value) {
    completePaging([])
    return
  }
  try {
    const res = await reconcileStatementApi.list(buildParams(pageNo, pageSize), isSupplierUser.value)
    const list = (res?.rows || res?.data?.rows || res?.data || []).map(normalizeRow)
    total.value = Number(res?.total ?? res?.data?.total ?? list.length) || 0
    if (pageNo === 1) rows.value = list
    else rows.value = rows.value.concat(list)
    completePaging(list)
  } catch (error) {
    paging.value?.complete(false)
    toast.showErrorToast(error.message || '加载对账单失败')
  } finally {
    loaded.value = true
  }
}

function completePaging(list) {
  if (paging.value?.complete) paging.value.complete(list)
}
function reload() {
  loaded.value = false
  detail.value = { statement: {}, details: [] }
  paging.value?.reload()
}
function handleSearch() { reload() }
function selectStatus(value) { queryForm.status = value; reload() }
function selectBizType(value) {
  bizTypeTab.value = value
  queryForm.bizType = value === 'all' ? '' : value
  reload()
}
function openFilter() { filterPopup.value?.open('bottom') }
function closeFilter() { filterPopup.value?.close() }
function onFilterPopupChange(event) { filterVisible.value = !!event.show }
function confirmFilter() { closeFilter(); reload() }
function resetFilter() {
  Object.assign(queryForm, { statementMonth: '', partnerName: '', moldNo: '', sourceNo: '', bizType: '', status: '', archiveStatus: '' })
  bizTypeTab.value = 'all'
}

async function openDetail(row) {
  detailPopup.value?.open('bottom')
  detail.value = { statement: normalizeRow(row), details: [] }
  detailLoading.value = true
  try {
    const res = await reconcileStatementApi.detail(row.id, isSupplierUser.value)
    const payload = res?.data || res || {}
    detail.value = {
      statement: normalizeRow(payload.statement || row),
      details: (payload.details || []).map(normalizeDetailRow),
    }
  } catch (error) {
    toast.showErrorToast(error.message || '加载对账明细失败')
  } finally {
    detailLoading.value = false
  }
}
function closeDetail() { detailPopup.value?.close() }

function confirmStatement(row) {
  if (!row?.id) return
  uni.showModal({
    title: '确认对账单',
    content: `确认 ${row.statementNo || ''} 无异议并归档吗？`,
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await reconcileStatementApi.confirm(row.id)
        toast.showSuccessToast('对账单已确认')
        closeDetail()
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '确认失败')
      }
    }
  })
}
function cancelStatement(row) {
  if (!row?.id) return
  uni.showModal({
    title: '作废对账单',
    content: `确认作废 ${row.statementNo || ''} 吗？`,
    confirmColor: '#ef4444',
    success: async (res) => {
      if (!res.confirm) return
      try {
        await reconcileStatementApi.cancel(row.id)
        toast.showSuccessToast('对账单已作废')
        reload()
      } catch (error) {
        toast.showErrorToast(error.message || '作废失败')
      }
    }
  })
}

function canSupplierConfirm(row) {
  return isSupplierUser.value && hasAnyPermission(['supplier:reconcile:confirm']) && row?.status === 'internal_confirmed'
}
function canCancel(row) {
  return isInternalUser.value && hasAnyPermission(['reconcile:statement:generate']) && row?.status !== 'cancelled' && row?.archiveStatus !== 'archived'
}
function normalizeRow(row = {}) {
  return {
    ...row,
    id: row.id ?? row.ID,
    statementNo: row.statementNo ?? row.statement_no,
    statementMonth: row.statementMonth ?? row.statement_month,
    bizType: row.bizType ?? row.biz_type,
    bizTypeLabel: row.bizTypeLabel ?? row.biz_type_label,
    partnerName: row.partnerName ?? row.partner_name,
    moldNo: row.moldNo ?? row.mold_no,
    status: row.status,
    statusLabel: row.statusLabel ?? row.status_label,
    ledgerCount: row.ledgerCount ?? row.ledger_count,
    exceptionCount: row.exceptionCount ?? row.exception_count,
    amountWithoutTax: row.amountWithoutTax ?? row.amount_without_tax,
    taxAmount: row.taxAmount ?? row.tax_amount,
    amountWithTax: row.amountWithTax ?? row.amount_with_tax,
    adjustmentAmount: row.adjustmentAmount ?? row.adjustment_amount,
    invoiceAmount: row.invoiceAmount ?? row.invoice_amount,
    archiveStatus: row.archiveStatus ?? row.archive_status,
    archiveStatusLabel: row.archiveStatusLabel ?? row.archive_status_label,
    archivedAt: row.archivedAt ?? row.archived_at,
    createdAt: row.createdAt ?? row.created_at,
  }
}
function normalizeDetailRow(row = {}) {
  return {
    ...row,
    id: row.id ?? row.ID,
    ledgerNo: row.ledgerNo ?? row.ledger_no,
    sourceChainText: row.sourceChainText ?? row.source_chain_text,
    partName: row.partName ?? row.part_name,
    materialName: row.materialName ?? row.material_name,
    businessAction: row.businessAction ?? row.business_action,
    businessActionLabel: row.businessActionLabel ?? row.business_action_label,
    amountWithTax: row.amountWithTax ?? row.amount_with_tax,
    unitPrice: row.unitPrice ?? row.unit_price,
    purchaseType: row.purchaseType ?? row.purchase_type,
    purchaseTypeLabel: row.purchaseTypeLabel ?? row.purchase_type_label,
    purchaseOrderNo: row.purchaseOrderNo ?? row.purchase_order_no,
    deliveryNo: row.deliveryNo ?? row.delivery_no,
    inboundNo: row.inboundNo ?? row.inbound_no,
  }
}
function defaultExternalBizType() { return hasAnyRole(['processor']) ? 'outsource' : '' }
function bizTypeText(value, label) { return label || bizTypeOptions.find((item) => item.value === value)?.text || displayText(value) }
function bizTypeShort(value) {
  if (String(value || '').includes('outsource')) return '委'
  if (value === 'hardware') return '五'
  if (value === 'material') return '材'
  return '账'
}
function bizTypeClass(value) {
  if (String(value || '').includes('outsource')) return 'violet'
  if (value === 'hardware') return 'green'
  if (value === 'material') return 'blue'
  return ''
}
function statusText(row = {}) { return row.statusLabel || internalStatusOptions.concat(supplierStatusOptions).find((item) => item.value === row.status)?.text || displayText(row.status) }
function statusClass(value) {
  if (['confirmed', 'external_confirmed'].includes(value)) return 'status-pill success'
  if (['internal_confirmed', 'internal_confirming', 'generated'].includes(value)) return 'status-pill primary'
  if (['supplier_disputed', 'dispute_processing'].includes(value)) return 'status-pill warning'
  if (['internal_rejected', 'cancelled'].includes(value)) return 'status-pill danger'
  return 'status-pill muted'
}
function archiveStatusText(row = {}) {
  if (row.archiveStatusLabel) return row.archiveStatusLabel
  if (row.archiveStatus === 'archived' || row.archivedAt) return '已归档'
  return '未归档'
}
function amountText(value) {
  const amount = toNumber(value, 0)
  return `¥${amount.toFixed(2)}`
}
function toNumber(value, fallback) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : fallback }
function dateTimeText(value) { return value ? String(value).replace('T', ' ').slice(0, 16) : '-' }
function trimText(value) { return value == null ? '' : String(value).trim() }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function rowKey(item, index) { return item.id || item.statementNo || index }

onLoad(async () => {
  initialized.value = await authGuard(ACCESS_PERMISSIONS)
  if (initialized.value) reload()
})
onShow(() => {
  if (!initialized.value) return
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  if (loaded.value) reload()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; }
.page-paging { height:100vh; }
.top-panel { padding:24rpx 24rpx 0; box-sizing:border-box; }
.summary-card { min-height:174rpx; padding:28rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 12rpx 28rpx rgba(15,23,42,.05); display:flex; align-items:center; box-sizing:border-box; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:40rpx; font-weight:900; line-height:1.2; }
.page-subtitle { display:block; margin-top:12rpx; color:#64748b; font-size:25rpx; line-height:1.55; }
.summary-badge { width:118rpx; height:118rpx; margin-left:20rpx; border-radius:22rpx; background:#eef6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { color:#2563eb; font-size:38rpx; font-weight:900; line-height:1; }
.summary-badge text:last-child { margin-top:8rpx; color:#2563eb; font-size:24rpx; font-weight:800; }
.type-tabs,.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.type-tabs-inner,.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.type-tab,.status-tab { min-width:122rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.type-tab.active,.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.type-tab text,.status-tab text { font-size:25rpx; font-weight:900; line-height:1; }
.query-toolbar { margin-top:22rpx; display:flex; align-items:center; }
.search-bar { flex:1; min-width:0; }
.filter-btn { height:82rpx; margin:0 0 0 12rpx; padding:0 22rpx; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn text { margin-left:8rpx; font-size:26rpx; font-weight:900; }
.filter-btn.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.stat-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.stat-item { min-height:92rpx; margin-right:10rpx; padding:14rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.stat-item:last-child { margin-right:0; }
.stat-item text:first-child { display:block; color:#0f172a; font-size:27rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.stat-item text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; }
.list-head { margin-top:20rpx; display:flex; align-items:flex-end; justify-content:space-between; }
.section-title { display:block; color:#0f172a; font-size:34rpx; font-weight:900; }
.section-tip { display:block; margin-top:8rpx; color:#64748b; font-size:25rpx; }
.statement-list { padding:18rpx 24rpx 0; }
.statement-card { margin-bottom:18rpx; padding:22rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.card-head { display:flex; align-items:center; }
.statement-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.statement-icon text { color:#2563eb; font-size:25rpx; font-weight:900; }
.statement-icon.violet { background:#f5f3ff; }
.statement-icon.violet text { color:#7c3aed; }
.statement-icon.green { background:#f0fdf4; }
.statement-icon.green text { color:#16a34a; }
.card-main { flex:1; min-width:0; }
.card-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:88rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; border:2rpx solid #e2e8f0; background:#f8fafc; color:#64748b; }
.status-pill.primary { border-color:#bfdbfe; background:#eff6ff; color:#2563eb; }
.status-pill.success { border-color:#bbf7d0; background:#f0fdf4; color:#16a34a; }
.status-pill.warning { border-color:#fed7aa; background:#fff7ed; color:#ea580c; }
.status-pill.danger { border-color:#fecaca; background:#fef2f2; color:#dc2626; }
.status-pill text { font-size:22rpx; font-weight:900; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.metric-item { min-height:104rpx; margin-right:10rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.metric-item:last-child { margin-right:0; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.info-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(3, 1fr); }
.info-item { min-height:86rpx; margin-right:10rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; overflow:hidden; }
.info-item:last-child { margin-right:0; }
.info-label { display:block; color:#64748b; font-size:21rpx; }
.info-value { display:block; margin-top:8rpx; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.amount-row { margin-top:14rpx; padding:14rpx; border-radius:14rpx; background:#fbfdff; border:2rpx solid #edf2f7; display:flex; align-items:center; justify-content:space-between; }
.amount-row text { color:#64748b; font-size:22rpx; }
.card-foot { margin-top:18rpx; display:flex; align-items:center; justify-content:space-between; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:12rpx; display:flex; align-items:center; }
.mini-btn { min-width:82rpx; height:54rpx; margin:0 0 0 8rpx; padding:0 16rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; }
.ghost-btn { border:2rpx solid #dbe5f1; background:#fff; color:#0f172a; }
.success-soft-btn { border:2rpx solid #bbf7d0; background:#f0fdf4; color:#16a34a; }
.danger-soft-btn { border:2rpx solid #fecaca; background:#fef2f2; color:#dc2626; }
.primary-btn { border:0; background:#2563eb; color:#fff; }
.empty-card { margin:20rpx 24rpx; padding:40rpx 24rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; flex-direction:column; align-items:center; }
.empty-title { margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:24rpx; }
.page-bottom-space { height:140rpx; }
.popup-panel { max-height:86vh; padding:28rpx; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { display:flex; align-items:flex-start; justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.3; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.popup-close { width:56rpx; height:56rpx; margin:0 0 0 18rpx; padding:0; border:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:12rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions,.form-actions { margin-top:26rpx; display:flex; align-items:center; }
.action-btn { flex:1; height:76rpx; margin:0 0 0 14rpx; border-radius:18rpx; font-size:26rpx; font-weight:900; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.action-btn:first-child { margin-left:0; }
.detail-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-summary { padding:20rpx; border-radius:18rpx; background:#eff6ff; border:2rpx solid #bfdbfe; }
.detail-money text:first-child { display:block; color:#2563eb; font-size:42rpx; font-weight:900; }
.detail-money text:last-child { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; }
.detail-summary-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-summary-grid view { margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#fff; }
.detail-summary-grid text:first-child { display:block; color:#64748b; font-size:21rpx; }
.detail-summary-grid text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.detail-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(2, 1fr); }
.detail-item { min-height:84rpx; margin:0 10rpx 10rpx 0; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; box-sizing:border-box; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:25rpx; font-weight:800; line-height:1.4; word-break:break-all; }
.detail-section { margin-top:18rpx; }
.detail-section-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12rpx; }
.detail-section-head text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.detail-section-head text:last-child { color:#64748b; font-size:23rpx; }
.loading-text,.mini-empty { padding:28rpx; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:24rpx; text-align:center; }
.detail-row-card { margin-bottom:12rpx; padding:18rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; box-sizing:border-box; }
.detail-row-head { display:flex; align-items:flex-start; justify-content:space-between; }
.detail-row-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; line-height:1.35; }
.detail-row-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.detail-row-money { margin-left:14rpx; color:#2563eb; font-size:25rpx; font-weight:900; white-space:nowrap; }
.detail-row-info { margin-top:12rpx; display:flex; align-items:center; justify-content:space-between; }
.detail-row-info text { color:#64748b; font-size:22rpx; }
.detail-row-chain { display:block; margin-top:12rpx; padding:12rpx; border-radius:12rpx; background:#f8fafc; color:#475569; font-size:22rpx; line-height:1.4; }
</style>
