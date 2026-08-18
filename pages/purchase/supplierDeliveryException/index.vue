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
              <text class="page-title">异常处理</text>
              <text class="page-subtitle">同步采购管理异常处理，跟进入库退回、对账影响和处理状态</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryForm.keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索发货单/采购单/供应商"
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

          <view class="status-tabs">
            <view
              v-for="item in statusTabs"
              :key="item.value"
              :class="queryForm.processStatus === item.value ? 'status-tab active' : 'status-tab'"
              @click="selectStatus(item.value)"
            >
              <text>{{ item.text }}</text>
              <text>{{ statusCount(item.value) }}</text>
            </view>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">异常列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !rows.length" class="state-card empty-card">
        <uni-icons type="info" size="34" color="#94a3b8" />
        <text class="empty-title">暂无异常记录</text>
        <text class="empty-desc">请调整搜索或筛选条件后重试</text>
      </view>

      <view v-else class="exception-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="exception-card">
          <view class="card-head" @click="openDetail(item)">
            <view class="mark-box">
              <text>异</text>
            </view>
            <view class="card-main">
              <text class="card-title">{{ displayText(item.deliveryNo, item.purchaseOrderNo || '异常记录') }}</text>
              <text class="card-subtitle">{{ displayText(item.partnerName, '未关联供应商') }} · {{ displayText(item.materialName, '未关联物料') }}</text>
            </view>
            <view :class="processStatusClass(item.processStatus)">
              <text>{{ processStatusText(item.processStatus) }}</text>
            </view>
          </view>

          <view class="metric-grid" @click="openDetail(item)">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.exceptionQty) }}</text>
              <text class="metric-label">退回数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ exceptionTypeText(item.exceptionType) }}</text>
              <text class="metric-label">异常类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ moneyText(item.settlementAmount) }}</text>
              <text class="metric-label">影响金额</text>
            </view>
          </view>

          <view class="info-grid" @click="openDetail(item)">
            <view class="info-item">
              <text class="info-label">采购单</text>
              <text class="info-value">{{ displayText(item.purchaseOrderNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">退货单</text>
              <text class="info-value">{{ displayText(item.returnNo) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">对账状态</text>
              <text class="info-value">{{ settlementStatusText(item.settlementImpactStatus) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">记录时间</text>
              <text class="info-value">{{ dateText(item.createdAt, true) }}</text>
            </view>
          </view>

          <view v-if="hasText(item.processRemark || item.settlementRemark || item.remark)" class="remark-box" @click="openDetail(item)">
            <text>{{ displayText(item.processRemark || item.settlementRemark || item.remark) }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.logisticsNo, '暂无物流单号') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click="openDetail(item)">详情</button>
              <button v-if="item.processStatus !== 'closed'" class="primary-btn mini-btn" :disabled="actionLoading" @click="openAction(item)">
                {{ item.processStatus === 'processing' ? '关闭' : '处理' }}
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
            <text class="popup-title">筛选异常</text>
            <text class="popup-subtitle">按异常类型、处理状态和单号查询</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view class="field-block">
          <text class="label">处理状态</text>
          <uni-data-checkbox v-model="queryForm.processStatus" mode="button" :localdata="processStatusOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">异常类型</text>
          <uni-data-checkbox v-model="queryForm.exceptionType" mode="button" :localdata="exceptionTypeOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">发货单号</text>
          <uni-easyinput v-model="queryForm.deliveryNo" placeholder="输入发货单号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">采购单号</text>
          <uni-easyinput v-model="queryForm.purchaseOrderNo" placeholder="输入采购单号" :input-border="false" :styles="inputStyles" />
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
          <view class="detail-section">
            <view class="detail-grid">
              <view class="detail-item"><text>发货单</text><text>{{ displayText(detail.deliveryNo) }}</text></view>
              <view class="detail-item"><text>采购单</text><text>{{ displayText(detail.purchaseOrderNo) }}</text></view>
              <view class="detail-item"><text>退货单</text><text>{{ displayText(detail.returnNo) }}</text></view>
              <view class="detail-item"><text>供应商</text><text>{{ displayText(detail.partnerName) }}</text></view>
              <view class="detail-item"><text>物料</text><text>{{ displayText(detail.materialName) }}</text></view>
              <view class="detail-item"><text>退回数量</text><text>{{ numberText(detail.exceptionQty) }}</text></view>
              <view class="detail-item"><text>异常类型</text><text>{{ exceptionTypeText(detail.exceptionType) }}</text></view>
              <view class="detail-item"><text>处理状态</text><text>{{ processStatusText(detail.processStatus) }}</text></view>
              <view class="detail-item"><text>对账状态</text><text>{{ settlementStatusText(detail.settlementImpactStatus) }}</text></view>
              <view class="detail-item"><text>影响金额</text><text>{{ moneyText(detail.settlementAmount) }}</text></view>
              <view class="detail-item"><text>金额口径</text><text>{{ taxIncludedText(detail.settlementTaxIncluded, detail.settlementTaxRate) }}</text></view>
              <view class="detail-item"><text>物流单号</text><text>{{ displayText(detail.logisticsNo) }}</text></view>
            </view>
          </view>

          <view class="detail-section">
            <text class="section-label">处理说明</text>
            <text class="detail-text">{{ displayText(detail.processRemark || detail.remark, '暂无处理说明') }}</text>
          </view>
          <view class="detail-section">
            <text class="section-label">对账备注</text>
            <text class="detail-text">{{ displayText(detail.settlementRemark, '暂无对账备注') }}</text>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button v-if="detail.processStatus !== 'closed'" class="primary-btn action-btn" :disabled="actionLoading" @click="openAction(detail)">
            {{ detail.processStatus === 'processing' ? '关闭异常' : '处理异常' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="actionPopup" type="bottom" background-color="#ffffff" :is-mask-click="!actionLoading">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ actionMode === 'closed' ? '关闭异常记录' : '处理异常记录' }}</text>
            <text class="popup-subtitle">{{ displayText(actionTarget.deliveryNo, actionTarget.purchaseOrderNo || '异常记录') }}</text>
          </view>
          <button class="popup-close" :disabled="actionLoading" @click="closeAction">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">处理状态</text>
          <view :class="processStatusClass(actionMode)">
            <text>{{ processStatusText(actionMode) }}</text>
          </view>
        </view>
        <view class="field-block">
          <text class="label">处理说明</text>
          <uni-easyinput
            v-model="actionForm.processRemark"
            type="textarea"
            placeholder="请输入处理说明"
            :input-border="false"
            :styles="inputStyles"
          />
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" :disabled="actionLoading" @click="closeAction">取消</button>
          <button class="primary-btn action-btn" :disabled="actionLoading" @click="submitAction">
            {{ actionLoading ? '提交中...' : '确认提交' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard, hasAnyPermission } from '../router/guard'
import { purchaseSupplierDeliveryExceptionApi } from '../api/purchase/supplierDeliveryException'

const PAGE_SIZE = 20
const ACCESS_PERMISSIONS = ['purchase:supplierDeliveryException:list', 'purchase:supplierDeliveryException:handle']

const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const actionPopup = ref(null)
const rows = ref([])
const total = ref(0)
const loaded = ref(false)
const initialized = ref(false)
const filterVisible = ref(false)
const detailVisible = ref(false)
const actionLoading = ref(false)
const statusTotals = reactive({})

const queryForm = reactive({
  keyword: '',
  deliveryNo: '',
  purchaseOrderNo: '',
  exceptionType: '',
  processStatus: '',
})

const detail = reactive({})
const actionTarget = reactive({})
const actionForm = reactive({ processRemark: '' })
const actionMode = ref('processing')

const exceptionTypeOptions = [
  { text: '全部', value: '' },
  { text: '发货单修改', value: 'delivery_modify' },
  { text: '数量不符', value: 'quantity_mismatch' },
  { text: '包装破损', value: 'package_damage' },
  { text: '材质问题', value: 'material_issue' },
  { text: '质检不合格', value: 'quality_ng' },
  { text: '入库后退货', value: 'post_inbound_return' },
  { text: '其他', value: 'other' },
]

const processStatusOptions = [
  { text: '全部', value: '' },
  { text: '已登记', value: 'created' },
  { text: '处理中', value: 'processing' },
  { text: '已关闭', value: 'closed' },
]

const statusTabs = processStatusOptions
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }

const activeFilterCount = computed(() => ['keyword', 'deliveryNo', 'purchaseOrderNo', 'exceptionType', 'processStatus'].filter((key) => hasText(queryForm[key])).length)
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条，状态：${processStatusText(queryForm.processStatus || 'all')}`)
const detailTitle = computed(() => displayText(detail.deliveryNo, detail.purchaseOrderNo || '异常详情'))
const detailSubtitle = computed(() => `${displayText(detail.partnerName, '供应商')} · ${exceptionTypeText(detail.exceptionType)}`)

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function hasText(value) {
  return trimText(value).length > 0
}

function displayText(value, fallback = '-') {
  return trimText(value) || fallback
}

function numberValue(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : 0
}

function numberText(value) {
  return numberValue(value).toFixed(3).replace(/\.?0+$/, '') || '0'
}

function moneyText(value) {
  if (!hasText(value)) return '-'
  return numberValue(value).toFixed(2)
}

function dateText(value, withTime = false) {
  const text = trimText(value).replace('T', ' ')
  if (!text) return '-'
  return withTime ? text.slice(0, 16) : text.slice(0, 10)
}

function exceptionTypeText(value) {
  return exceptionTypeOptions.find((item) => item.value === value)?.text || displayText(value)
}

function processStatusText(value) {
  if (value === 'all' || value === '') return '全部'
  if (value === 'processing') return '处理中'
  if (value === 'closed') return '已关闭'
  return '已登记'
}

function processStatusClass(value) {
  if (value === 'closed') return 'status-pill status-success'
  if (value === 'processing') return 'status-pill status-warning'
  return 'status-pill status-muted'
}

function settlementStatusText(value) {
  return {
    pending_counterparty: '待责任方确认',
    counterparty_confirmed: '责任方已确认',
    pending_internal: '待内部结论',
    pending_discussion: '待协商',
    confirmed_to_reconcile: '已确认进对账',
    no_adjustment: '无需调整',
  }[value] || displayText(value)
}

function taxIncludedText(value, taxRate) {
  if (!hasText(value)) return '-'
  if (Number(value) === 1) return '含税'
  const rate = Number(taxRate ?? 13)
  return Number.isFinite(rate) ? `未税 ${rate.toFixed(2)}%` : '未税'
}

function normalizeRow(row = {}) {
  const exceptionType = row.exceptionType ?? row.exception_type ?? ''
  return {
    ...row,
    id: row.id,
    deliveryNo: row.deliveryNo ?? row.delivery_no,
    purchaseOrderNo: row.purchaseOrderNo ?? row.purchase_order_no,
    returnNo: row.returnNo ?? row.return_no,
    partnerName: row.partnerName ?? row.partner_name,
    materialName: row.materialName ?? row.material_name,
    exceptionQty: row.exceptionQty ?? row.exception_qty ?? 0,
    exceptionType,
    processStatus: row.processStatus ?? row.process_status ?? 'created',
    processRemark: row.processRemark ?? row.process_remark,
    settlementImpactStatus: row.settlementImpactStatus ?? row.settlement_impact_status,
    settlementAmount: row.settlementAmount ?? row.settlement_amount,
    settlementTaxIncluded: row.settlementTaxIncluded ?? row.settlement_tax_included,
    settlementTaxRate: row.settlementTaxRate ?? row.settlement_tax_rate,
    settlementRemark: row.settlementRemark ?? row.settlement_remark ?? row.settlementResolution ?? row.settlement_resolution,
    logisticsNo: row.logisticsNo ?? row.logistics_no,
    createdAt: row.createdAt ?? row.created_at,
    remark: row.remark,
  }
}

function rowKey(item, index) {
  return item.id || `${item.deliveryNo || item.purchaseOrderNo || 'exception'}-${index}`
}

function statusCount(value) {
  if (!value) return total.value || rows.value.length
  return statusTotals[value] || rows.value.filter((item) => item.processStatus === value).length
}

function buildQuery(pageNum, pageSize) {
  const query = {
    pageNum,
    pageSize,
    deliveryNo: queryForm.deliveryNo,
    purchaseOrderNo: queryForm.purchaseOrderNo,
    exceptionType: queryForm.exceptionType,
    processStatus: queryForm.processStatus,
  }
  const keyword = trimText(queryForm.keyword)
  if (keyword) {
    query.deliveryNo = query.deliveryNo || keyword
    query.purchaseOrderNo = query.purchaseOrderNo || keyword
  }
  return query
}

async function queryRows(pageNum = 1, pageSize = PAGE_SIZE) {
  if (!hasAnyPermission(ACCESS_PERMISSIONS)) {
    rows.value = []
    total.value = 0
    loaded.value = true
    paging.value?.complete?.([])
    return
  }
  const response = await purchaseSupplierDeliveryExceptionApi.list(buildQuery(pageNum, pageSize))
  const list = (response.rows || response.data?.rows || []).map(normalizeRow)
  total.value = Number(response.total ?? response.data?.total ?? list.length) || 0
  loaded.value = true
  updateStatusTotals(list)
  paging.value?.complete?.(list)
}

function updateStatusTotals(list = []) {
  statusTotals.created = list.filter((item) => item.processStatus === 'created').length
  statusTotals.processing = list.filter((item) => item.processStatus === 'processing').length
  statusTotals.closed = list.filter((item) => item.processStatus === 'closed').length
}

function reload() {
  paging.value?.reload?.()
}

function handleSearch() {
  reload()
}

function selectStatus(value) {
  queryForm.processStatus = value
  reload()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open?.('bottom')
}

function closeFilter() {
  filterPopup.value?.close?.()
  filterVisible.value = false
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event.show)
}

function resetFilter() {
  queryForm.keyword = ''
  queryForm.deliveryNo = ''
  queryForm.purchaseOrderNo = ''
  queryForm.exceptionType = ''
  queryForm.processStatus = ''
  closeFilter()
  reload()
}

function confirmFilter() {
  closeFilter()
  reload()
}

function openDetail(row = {}) {
  Object.keys(detail).forEach((key) => delete detail[key])
  Object.assign(detail, normalizeRow(row))
  detailVisible.value = true
  detailPopup.value?.open?.('bottom')
}

function closeDetail() {
  detailPopup.value?.close?.()
  detailVisible.value = false
}

function onDetailPopupChange(event) {
  detailVisible.value = Boolean(event.show)
}

function openAction(row = {}) {
  Object.keys(actionTarget).forEach((key) => delete actionTarget[key])
  Object.assign(actionTarget, normalizeRow(row))
  actionMode.value = actionTarget.processStatus === 'processing' ? 'closed' : 'processing'
  actionForm.processRemark = actionTarget.processRemark || ''
  actionPopup.value?.open?.('bottom')
}

function closeAction() {
  if (actionLoading.value) return
  actionPopup.value?.close?.()
}

async function submitAction() {
  if (!actionTarget.id || actionLoading.value) return
  actionLoading.value = true
  const response = await purchaseSupplierDeliveryExceptionApi.action(actionTarget.id, {
    processStatus: actionMode.value,
    processRemark: actionForm.processRemark,
  })
  actionLoading.value = false
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '处理失败')
    return
  }
  toast.showSuccessToast('处理成功')
  closeAction()
  closeDetail()
  reload()
}

onLoad(async () => {
  await authGuard()
})

onShow(() => {
  if (!initialized.value) {
    initialized.value = true
    nextTick(reload)
  }
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top)); background:#f4f7fb; box-sizing:border-box; overflow:hidden; }
.page-paging { height:100%; }
.top-panel { padding:22rpx 24rpx 0; }
.summary-card,.state-card,.exception-card,.popup-panel { border:2rpx solid #dbe5f1; border-radius:20rpx; background:#fff; box-shadow:0 10rpx 28rpx rgba(15,23,42,.05); }
.summary-card { padding:26rpx 24rpx; display:flex; align-items:center; justify-content:space-between; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; color:#0f172a; font-size:36rpx; line-height:1.25; font-weight:900; }
.page-subtitle { display:block; margin-top:10rpx; color:#64748b; font-size:24rpx; line-height:1.45; }
.summary-badge { width:92rpx; height:92rpx; margin-left:18rpx; border-radius:20rpx; background:#eef4ff; color:#2563eb; display:flex; flex-direction:column; align-items:center; justify-content:center; flex-shrink:0; }
.summary-badge text:first-child { font-size:34rpx; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:22rpx; font-weight:800; }
.query-toolbar,.card-head,.card-foot,.card-actions,.popup-head,.filter-actions,.form-actions { display:flex; align-items:center; }
.query-toolbar { margin-top:20rpx; }
.search-bar { flex:1; min-width:0; }
.filter-btn { width:142rpx; height:72rpx; margin:0 0 0 14rpx; padding:0; border:2rpx solid #dbe5f1; border-radius:18rpx; background:#fff; color:#0f172a; font-size:24rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.filter-btn text { margin-left:6rpx; }
.filter-btn.active { border-color:#93c5fd; color:#2563eb; background:#eff6ff; }
.status-tabs { margin-top:18rpx; white-space:nowrap; overflow-x:auto; display:flex; }
.status-tab { height:58rpx; margin-right:12rpx; padding:0 18rpx; border:2rpx solid #dbe5f1; border-radius:999rpx; background:#fff; display:flex; align-items:center; color:#334155; font-size:23rpx; font-weight:900; flex-shrink:0; }
.status-tab text + text { margin-left:8rpx; color:#64748b; }
.status-tab.active { border-color:#2f7df6; background:#2f7df6; color:#fff; }
.status-tab.active text + text { color:#fff; }
.list-head { margin-top:20rpx; }
.section-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; }
.section-tip { display:block; margin-top:6rpx; color:#64748b; font-size:23rpx; }
.state-card { margin:24rpx; min-height:220rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:14rpx; color:#0f172a; font-size:28rpx; font-weight:900; }
.empty-desc { margin-top:8rpx; color:#64748b; font-size:23rpx; }
.exception-list { padding:22rpx 24rpx 0; }
.exception-card { margin-bottom:20rpx; padding:22rpx; }
.mark-box { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:16rpx; background:#fff1f2; color:#e11d48; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.mark-box text { font-size:26rpx; font-weight:900; }
.card-main { flex:1; min-width:0; }
.card-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.3; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:23rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { min-width:84rpx; height:44rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; box-sizing:border-box; }
.status-success { background:#ecfdf5; color:#16a34a; border:2rpx solid #bbf7d0; }
.status-warning { background:#fff7ed; color:#ea580c; border:2rpx solid #fed7aa; }
.status-muted { background:#f8fafc; color:#64748b; border:2rpx solid #e2e8f0; }
.metric-grid { margin-top:18rpx; display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12rpx; }
.metric-item { min-width:0; padding:16rpx; border:2rpx solid #e6ebf2; border-radius:14rpx; background:#f8fafc; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; color:#0f172a; font-size:27rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; }
.info-grid { margin-top:16rpx; display:grid; grid-template-columns:1fr 1fr; gap:14rpx 18rpx; }
.info-label { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.info-value { display:block; margin-top:6rpx; color:#0f172a; font-size:24rpx; line-height:1.35; }
.remark-box { margin-top:16rpx; padding:16rpx; border-radius:14rpx; background:#fff7ed; color:#9a3412; font-size:23rpx; line-height:1.45; }
.card-foot { justify-content:space-between; margin-top:18rpx; padding-top:18rpx; border-top:2rpx solid #eef2f7; }
.foot-text { flex:1; min-width:0; color:#64748b; font-size:23rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { margin-left:14rpx; }
button { margin:0; padding:0; border:0; }
button::after { border:none; }
.mini-btn { min-width:96rpx; height:58rpx; padding:0 18rpx; border-radius:14rpx; font-size:23rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#0f172a; }
.primary-btn { background:#2563eb; color:#fff; }
.popup-panel { max-height:86vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); box-sizing:border-box; }
.popup-head { justify-content:space-between; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; line-height:1.3; font-weight:900; }
.popup-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; line-height:1.4; }
.popup-close { width:64rpx; height:64rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions,.form-actions { margin-top:26rpx; gap:14rpx; }
.action-btn { flex:1; height:74rpx; border-radius:16rpx; font-size:25rpx; font-weight:900; }
.detail-panel { height:86vh; display:flex; flex-direction:column; }
.detail-scroll { flex:1; min-height:0; margin-top:18rpx; }
.detail-section { margin-bottom:18rpx; padding:18rpx; border-radius:16rpx; background:#f8fafc; }
.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:16rpx; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:6rpx; color:#0f172a; font-size:24rpx; line-height:1.35; word-break:break-all; }
.section-label { display:block; color:#334155; font-size:25rpx; font-weight:900; }
.detail-text { display:block; margin-top:12rpx; color:#475569; font-size:24rpx; line-height:1.55; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.query-toolbar,.filter-actions,.form-actions,.card-actions { gap:0; }
.query-toolbar > * + *,.filter-actions > * + *,.form-actions > * + *,.card-actions > * + * { margin-left:12rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
