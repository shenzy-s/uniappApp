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
              <text class="page-title">委外工单</text>
              <text class="page-subtitle">进行中 {{ openCount }} 张 / 原料收货 {{ materialCount }} 张 / 共 {{ total || rows.length }} 张</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>张</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索工单号/项目编号/项目名称"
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

          <scroll-view scroll-x class="stage-tabs" :show-scrollbar="false">
            <view class="stage-tabs-inner">
              <view v-for="item in stageOptions" :key="item.value" :class="stageTabClass(item.value)" @click="selectStage(item.value)">
                <text>{{ item.label }}</text>
                <text class="status-count">{{ stageCount(item.value) }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">工单列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
            <button class="refresh-btn" @click="refreshList">
              <uni-icons type="refreshempty" size="18" color="#334155" />
            </button>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无委外工单</text>
        <text class="empty-desc">请调整状态、阶段或搜索条件后重试</text>
      </view>

      <view v-else class="order-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="order-card" @click="openDetail(item)">
          <view class="card-head">
            <view class="card-main">
              <text class="card-title">{{ displayText(item.orderNo) }}</text>
              <text class="card-subtitle">{{ displayText(item.supplierName) }} · {{ displayText(item.projectNo) }}</text>
            </view>
            <view :class="statusClass(item)"><text>{{ displayOrderStatus(item) }}</text></view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ moneyText(orderAmount(item)) }}</text>
              <text class="metric-label">总金额</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ outsourceTypeText(item.outsourceType) }}</text>
              <text class="metric-label">委外类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ dateText(item.deliveryDate) }}</text>
              <text class="metric-label">交期</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">项目名称</text>
              <text class="info-value">{{ displayText(item.projectName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">模具号</text>
              <text class="info-value">{{ displayText(firstMoldCode(item)) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">制单日期</text>
              <text class="info-value">{{ dateTimeText(item.createdAt) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ displayText(item.quoteNote || item.remark, '暂无备注') }}</text>
            <view class="card-actions">
              <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">预览</button>
              <button class="primary-soft-btn mini-btn" @click.stop="openDetail(item)">详情</button>
              <button v-if="canShowSupplyBtn(item)" class="warning-btn mini-btn" @click.stop="goSupply(item)">供料</button>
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
            <text class="popup-title">筛选委外工单</text>
            <text class="popup-subtitle">按状态、阶段、工单号和项目编号筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block"><text class="label">工单号</text><uni-easyinput v-model="queryForm.orderNo" placeholder="请输入工单号" :input-border="false" :styles="inputStyles" /></view>
          <view class="field-block"><text class="label">项目编号</text><uni-easyinput v-model="queryForm.projectNo" placeholder="请输入项目编号" :input-border="false" :styles="inputStyles" /></view>
        </view>
        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
        </view>
        <view class="field-block">
          <text class="label">阶段</text>
          <uni-data-checkbox v-model="queryForm.stage" mode="button" :localdata="stageFilterOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.orderNo, '委外工单详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.supplierName) }} · {{ displayOrderStatus(detail) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.projectName) }}</text>
              <text class="overview-desc">{{ displayText(detail.projectNo) }} · {{ outsourceTypeText(detail.outsourceType) }}</text>
            </view>
          </view>

          <view class="detail-grid">
            <view class="detail-item"><text>工单号</text><text>{{ displayText(detail.orderNo) }}</text></view>
            <view class="detail-item"><text>供应商</text><text>{{ displayText(detail.supplierName) }}</text></view>
            <view class="detail-item"><text>项目编号</text><text>{{ displayText(detail.projectNo) }}</text></view>
            <view class="detail-item"><text>模具号</text><text>{{ displayText(firstMoldCode(detail)) }}</text></view>
            <view class="detail-item"><text>总金额</text><text class="price-text">{{ moneyText(orderAmount(detail)) }}</text></view>
            <view class="detail-item"><text>交期</text><text>{{ dateText(detail.deliveryDate) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ detail.status || '-' }}</text></view>
            <view class="detail-item"><text>阶段</text><text>{{ stageText(detail.stage) }}</text></view>
            <view class="detail-item wide"><text>供应商联系人</text><text>{{ [detail.supplierContact, detail.supplierPhone].filter(Boolean).join(' / ') || '-' }}</text></view>
            <view class="detail-item wide"><text>收货地址</text><text>{{ displayText(detail.supplierAddress) }}</text></view>
            <view class="detail-item wide"><text>备注</text><text>{{ displayText(detail.quoteNote || detail.remark, '暂无备注') }}</text></view>
          </view>

          <view class="section-row">
            <text class="section-title small">工单明细</text>
            <text class="section-tip">{{ scopeItems(detail).length }} 项</text>
          </view>
          <view v-if="!scopeItems(detail).length" class="empty-mini">暂无明细</view>
          <view v-for="(part, index) in scopeItems(detail)" :key="`${part.part_no || part.partNo || index}`" class="part-card">
            <view class="part-head">
              <view>
                <text class="part-title">{{ displayText(part.part_name || part.partName || part.part_no || part.partNo) }}</text>
                <text class="part-subtitle">{{ displayText(part.part_no || part.partNo) }} · {{ displayText(part.mold_code || part.moldCode) }}</text>
              </view>
              <text class="qty-text">x{{ part.qty || 1 }}</text>
            </view>
            <view class="part-meta">
              <text>材料 {{ displayText(part.material) }}</text>
              <text>规格 {{ displayText(part.spec) }}</text>
            </view>
          </view>
        </scroll-view>

        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
          <button class="primary-soft-btn action-btn" @click="exportOrder(detail)">导出工单</button>
          <button v-if="canShowSupplyBtn(detail)" class="warning-btn action-btn" @click="goSupply(detail)">供料处理</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { authGuard } from '../../../router/guard'
import { entrustMyOrderApi } from '../../../api/entrust/myOrder'
import { useToast } from '../../../hooks/useToast'
import { displayText, formatNumberText, trimText } from '../../processor/shared'

const PAGE_SIZE = 10
const toast = useToast()
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const pagingRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const selectedStage = ref('')
const filterVisible = ref(false)
const initialized = ref(false)
const loaded = ref(false)
const loading = ref(false)
const detail = ref({})

const queryForm = reactive({ status: '', stage: '', orderNo: '', projectNo: '' })
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [
  { text: '全部', value: '' },
  { text: '进行中', value: 'open' },
  { text: '退货中', value: 'returning' },
  { text: '已结案', value: 'closed' },
  { text: '已拒绝', value: 'rejected' },
  { text: '已取消', value: 'cancelled' },
]
const stageOptions = [
  { label: '全部', value: '' },
  { label: '待接', value: 'pending_accept' },
  { label: '收货', value: 'material_receiving' },
  { label: '生产', value: 'producing' },
  { label: '在途', value: 'shipping' },
  { label: '交付', value: 'delivered' },
]
const stageFilterOptions = stageOptions.map((item) => ({ text: item.label, value: item.value }))

const openCount = computed(() => rows.value.filter((item) => item.status === 'open').length)
const materialCount = computed(() => rows.value.filter((item) => item.stage === 'material_receiving').length)
const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  Object.keys(queryForm).forEach((key) => { if (hasText(queryForm[key])) count += 1 })
  if (hasText(selectedStage.value)) count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 张委外工单`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)

function hasText(value) { return trimText(value).length > 0 }
function pick(row, keys, fallback = '') {
  for (const key of keys) {
    const value = row?.[key]
    if (value !== undefined && value !== null) return value
  }
  return fallback
}
function normalizeOrder(row = {}) {
  return {
    ...row,
    id: pick(row, ['id']),
    orderNo: pick(row, ['orderNo', 'order_no']),
    supplierName: pick(row, ['supplierName', 'supplier_name']),
    supplierContact: pick(row, ['supplierContact', 'supplier_contact']),
    supplierPhone: pick(row, ['supplierPhone', 'supplier_phone']),
    supplierAddress: pick(row, ['supplierAddress', 'supplier_address']),
    projectName: pick(row, ['projectName', 'project_name']),
    projectNo: pick(row, ['projectNo', 'project_no']),
    outsourceType: pick(row, ['outsourceType', 'outsource_type']),
    totalAmount: pick(row, ['totalAmount', 'total_amount']),
    unitPrice: pick(row, ['unitPrice', 'unit_price']),
    quantity: pick(row, ['quantity'], 1),
    deliveryDate: pick(row, ['deliveryDate', 'delivery_date']),
    createdAt: pick(row, ['createdAt', 'created_at']),
    status: pick(row, ['status']),
    stage: pick(row, ['stage']),
    scopeJson: Array.isArray(pick(row, ['scopeJson', 'scope_json'], [])) ? pick(row, ['scopeJson', 'scope_json'], []) : [],
    linesJson: Array.isArray(pick(row, ['linesJson', 'lines_json'], [])) ? pick(row, ['linesJson', 'lines_json'], []) : [],
    scopeItems: Array.isArray(pick(row, ['scopeItems', 'scope_items'], [])) ? pick(row, ['scopeItems', 'scope_items'], []) : [],
    moldNo: pick(row, ['moldNo', 'mold_no']),
    partNo: pick(row, ['partNo', 'part_no']),
    partName: pick(row, ['partName', 'part_name']),
    quoteNote: pick(row, ['quoteNote', 'quote_note']),
    remark: pick(row, ['remark']),
  }
}
function rowKey(item, index) { return item.id || item.orderNo || String(index) }
function buildQuery(pageNo, pageSize) {
  const query = { page_num: pageNo, page_size: pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^EO-/i.test(text)) query.orderNo = text
    else query.projectNo = text
  }
  if (hasText(queryForm.status)) query.status = queryForm.status
  const stage = queryForm.stage || selectedStage.value
  if (hasText(stage)) query.stage = stage
  if (hasText(queryForm.orderNo)) query.orderNo = queryForm.orderNo
  if (hasText(queryForm.projectNo)) query.projectNo = queryForm.projectNo
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await entrustMyOrderApi.listManagedOrders(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载委外工单失败')
      toast.showErrorToast(response.message || '加载委外工单失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeOrder)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载委外工单失败')
    toast.showErrorToast(error?.message || '加载委外工单失败')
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
function handleSearch() { closeFilter(); refreshList() }
function selectStage(value) {
  selectedStage.value = value
  queryForm.stage = value
  refreshList()
}
function stageTabClass(value) { return selectedStage.value === value ? 'stage-tab active' : 'stage-tab' }
function stageCount(value) {
  if (!value) return total.value || rows.value.length
  return rows.value.filter((item) => item.stage === value).length
}
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { selectedStage.value = queryForm.stage; closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  selectedStage.value = ''
  Object.assign(queryForm, { status: '', stage: '', orderNo: '', projectNo: '' })
  closeFilter()
  refreshList()
}
function openDetail(row = {}) { detail.value = normalizeOrder(row); detailPopup.value?.open?.('bottom') }
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
function stageText(stage) {
  return {
    pending_accept: '待接单',
    accepted: '已接单',
    material_receiving: '原料收货',
    producing: '生产中',
    shipping: '成品在途',
    delivered: '已交付',
  }[stage] || displayText(stage)
}
function displayOrderStatus(order = {}) {
  if (order.status === 'rejected') return '已拒绝'
  if (order.status === 'cancelled') return '已取消'
  if (order.status === 'returning') return '退货中'
  if (order.status === 'closed' || order.stage === 'delivered') return '已交付'
  return stageText(order.stage || order.status)
}
function statusClass(order = {}) {
  if (order.status === 'rejected' || order.status === 'cancelled') return 'status-pill danger'
  if (order.status === 'returning') return 'status-pill warning'
  if (order.stage === 'delivered' || order.status === 'closed') return 'status-pill success'
  return 'status-pill active'
}
function overviewClass(order = {}) {
  if (order.status === 'rejected' || order.status === 'cancelled') return 'overview-card danger'
  if (order.status === 'returning') return 'overview-card warning'
  if (order.stage === 'delivered' || order.status === 'closed') return 'overview-card success'
  return 'overview-card active'
}
function outsourceTypeText(type) {
  if (type === 'operation') return '工序委外'
  if (type === 'mold') return '模具委外'
  return '零件委外'
}
function dateText(value) { const text = trimText(value).replace('T', ' '); return text ? text.slice(0, 10) : '-' }
function dateTimeText(value) { const text = trimText(value).replace('T', ' '); return text ? text.slice(0, 19) : '-' }
function moneyText(value) {
  const num = Number(value || 0)
  return num > 0 ? `CNY ${formatNumberText(num, 2)}` : '-'
}
function orderAmount(order = {}) {
  const total = Number(order.totalAmount || 0)
  if (total > 0) return total
  const lineTotal = (order.linesJson || []).reduce((sum, line) => sum + Number(line.total_price || line.totalPrice || 0), 0)
  if (lineTotal > 0) return lineTotal
  return Number(order.unitPrice || 0) * Number(order.quantity || 1)
}
function scopeItems(order = {}) { return order.scopeItems?.length ? order.scopeItems : (order.scopeJson || []) }
function firstMoldCode(order = {}) {
  const first = scopeItems(order)[0] || {}
  return first.mold_code || first.moldCode || order.moldNo || ''
}
function canShowSupplyBtn(order = {}) {
  if (order.status === 'open') return ['accepted', 'material_receiving', 'producing'].includes(order.stage)
  return order.status === 'cancelled' || order.status === 'returning'
}
function goSupply(order = {}) {
  uni.navigateTo({ url: `/pages/warehouse/outsourceDelivery/index?order_id=${encodeURIComponent(order.id || '')}&orderNo=${encodeURIComponent(order.orderNo || '')}` })
}
function exportOrder() { toast.showToast('移动端暂不支持导出 PDF，请在电脑端导出工单') }

onLoad(async (options = {}) => {
  initialized.value = await authGuard(['entrust:order:list'])
  if (!initialized.value) return
  if (options.stage) { selectedStage.value = String(options.stage); queryForm.stage = selectedStage.value }
  if (options.orderNo || options.order_no) { queryForm.orderNo = String(options.orderNo || options.order_no) }
  refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.order-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.card-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.list-head,.card-head,.card-foot,.card-actions,.filter-actions,.form-actions,.popup-head,.overview-card,.section-row,.part-head { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn,.warning-btn,.refresh-btn,.mini-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.stage-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.stage-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.stage-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.stage-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.stage-tab text:first-child { font-size:25rpx; font-weight:900; color:inherit; }
.status-count { min-width:32rpx; height:32rpx; margin-left:10rpx; padding:0 8rpx; border-radius:16rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; font-weight:900; line-height:32rpx; text-align:center; box-sizing:border-box; }
.stage-tab.active .status-count { background:rgba(255,255,255,.22); color:#fff; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.refresh-btn { width:68rpx; height:68rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-title.small { font-size:28rpx; }
.section-tip,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.order-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.order-card { padding:22rpx; }
.card-head { align-items:flex-start; justify-content:space-between; gap:14rpx; }
.card-title,.popup-title,.empty-title,.overview-title,.part-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.card-subtitle,.part-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; max-width:150rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill.success,.overview-card.success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-pill.warning,.overview-card.warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-pill.danger,.overview-card.danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.status-pill.active,.overview-card.active { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#fff7ed; border-color:#fed7aa; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value,.price-text { color:#dc2626; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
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
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.section-row { align-items:center; justify-content:space-between; margin-top:24rpx; }
.empty-mini { margin-top:16rpx; padding:24rpx; border-radius:16rpx; background:#f8fafc; color:#64748b; font-size:24rpx; text-align:center; }
.part-card { margin-top:14rpx; padding:18rpx; border-radius:18rpx; background:#fff; border:2rpx solid #e6ebf2; }
.part-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.qty-text { flex-shrink:0; color:#2563eb; font-size:24rpx; font-weight:900; }
.part-meta { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:12rpx; }
.part-meta text { min-width:0; padding:12rpx; border-radius:12rpx; background:#f8fafc; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.page-bottom-space { height:120rpx; }
</style>
