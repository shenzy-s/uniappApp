<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="recordRows"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="false"
      :auto="false"
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多记录了"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">质检记录</text>
              <text class="page-subtitle">同步电脑端品质管理质检记录，集中查看质检结论、处理方式和明细结果</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索质检单/入库单"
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

          <view class="quick-row">
            <button
              v-for="item in recordStatusOptions"
              :key="item.value"
              :class="queryForm.status === item.value ? 'quick-chip active' : 'quick-chip'"
              @click="selectStatus(item.value)"
            >
              {{ item.text }}
            </button>
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">记录列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="state-card empty-card">
        <uni-icons type="calendar" size="32" color="#94a3b8" />
        <text class="empty-title">暂无质检记录</text>
        <text class="empty-desc">请调整筛选条件后重试</text>
      </view>

      <view v-else class="record-list">
        <view v-for="(item, index) in recordRows" :key="rowKey(item, index)" class="record-card" @click="openDetail(item)">
          <view class="record-head">
            <view :class="resultBadgeClass(item.result)">
              <text>{{ resultShortText(item.result) }}</text>
            </view>
            <view class="record-main">
              <text class="record-title">{{ displayText(item.inspectionNo, '未生成质检单') }}</text>
              <text class="record-subtitle">{{ displayText(item.inboundNo, '未关联入库单') }} · {{ displayText(item.partnerName, '未维护单位') }}</text>
            </view>
            <view :class="statusClass(item.status)">
              <text>{{ statusText(item.status) }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ resultText(item.result) }}</text>
              <text class="metric-label">质检结论</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ inspectionTypeText(item.inspectionType) }}</text>
              <text class="metric-label">质检类型</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ handlingActionText(item.handlingAction) }}</text>
              <text class="metric-label">处理方式</text>
            </view>
          </view>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">质检人</text>
              <text class="info-value">{{ displayText(item.inspectorName) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">仓库</text>
              <text class="info-value">{{ displayText(item.warehouse) }}</text>
            </view>
            <view class="info-item wide">
              <text class="info-label">完成时间</text>
              <text class="info-value">{{ dateTimeText(item.completedAt || item.updatedAt || item.createdAt) }}</text>
            </view>
          </view>

          <view class="card-foot">
            <text class="foot-text">{{ sourceTypeText(item.sourceType) }}</text>
            <button class="primary-soft-btn mini-btn" @click.stop="openDetail(item)">详情</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选质检记录</text>
            <text class="popup-subtitle">按质检单、入库单和处理结果筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-grid">
          <view class="field-block">
            <text class="label">质检单号</text>
            <uni-easyinput v-model="queryForm.inspectionNo" placeholder="请输入质检单号" :input-border="false" :styles="inputStyles" />
          </view>
          <view class="field-block">
            <text class="label">入库单号</text>
            <uni-easyinput v-model="queryForm.inboundNo" placeholder="请输入入库单号" :input-border="false" :styles="inputStyles" />
          </view>
        </view>
        <view class="field-block">
          <text class="label">状态</text>
          <uni-data-checkbox v-model="queryForm.status" mode="button" :localdata="statusOptions" selected-color="#2f7df6" />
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
            <text class="popup-title">{{ displayText(detail.inspectionNo, '质检记录详情') }}</text>
            <text class="popup-subtitle">{{ resultText(detail.result) }} · {{ handlingActionText(detail.handlingAction) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view :class="overviewClass(detail.result)">
            <view class="overview-main">
              <text class="overview-title">{{ displayText(detail.inboundNo) }}</text>
              <text class="overview-desc">{{ sourceTypeText(detail.sourceType) }} · {{ inspectionTypeText(detail.inspectionType) }}</text>
            </view>
          </view>
          <view class="detail-grid">
            <view class="detail-item"><text>质检单号</text><text>{{ displayText(detail.inspectionNo) }}</text></view>
            <view class="detail-item"><text>入库单号</text><text>{{ displayText(detail.inboundNo) }}</text></view>
            <view class="detail-item"><text>状态</text><text>{{ statusText(detail.status) }}</text></view>
            <view class="detail-item"><text>来源</text><text>{{ sourceTypeText(detail.sourceType) }}</text></view>
            <view class="detail-item"><text>仓库</text><text>{{ displayText(detail.warehouse) }}</text></view>
            <view class="detail-item"><text>质检类型</text><text>{{ inspectionTypeText(detail.inspectionType) }}</text></view>
            <view class="detail-item"><text>质检结论</text><text>{{ resultText(detail.result) }}</text></view>
            <view class="detail-item"><text>处理方式</text><text>{{ handlingActionText(detail.handlingAction) }}</text></view>
            <view class="detail-item"><text>质检人</text><text>{{ displayText(detail.inspectorName) }}</text></view>
            <view class="detail-item"><text>领取时间</text><text>{{ dateTimeText(detail.claimedAt) }}</text></view>
            <view class="detail-item wide"><text>完成时间</text><text>{{ dateTimeText(detail.completedAt || detail.updatedAt || detail.createdAt) }}</text></view>
            <view v-if="hasText(detail.remark)" class="detail-item wide"><text>说明</text><text>{{ trimText(detail.remark) }}</text></view>
          </view>

          <view class="detail-section">
            <view class="detail-section-head">
              <text>质检明细</text>
              <text>{{ detailDetails.length }} 项</text>
            </view>
            <view v-for="(item, index) in detailDetails" :key="detailRowKey(item, index)" class="detail-line">
              <view class="detail-line-head">
                <text>{{ displayText(item.materialName || item.materialNo, '物料') }}</text>
                <text>{{ detailResultText(item) }}</text>
              </view>
              <view class="detail-line-meta">
                <text>编码 {{ displayText(item.materialNo) }}</text>
                <text>规格 {{ displayText(item.specification) }}</text>
              </view>
              <text class="detail-line-sub">{{ displayText(item.unit, '无单位') }}</text>
              <view class="detail-line-grid">
                <text>入库 {{ qtyText(item.inboundQty) }}</text>
                <text>抽检 {{ qtyText(item.sampleQty) }}</text>
                <text>合格 {{ qtyText(item.qualifiedQty) }}</text>
                <text>不合格 {{ qtyText(item.unqualifiedQty) }}</text>
              </view>
              <view class="detail-result-block">
                <text class="detail-result-label">处理结果</text>
                <view class="detail-handling-tags">
                  <text v-for="tag in detailHandlingItems(item)" :key="tag.label" :class="tag.className">{{ tag.label }}</text>
                </view>
              </view>
              <view class="detail-reason-row">
                <text>原因</text>
                <text>{{ displayText(item.reason) }}</text>
              </view>
              <text v-if="hasText(item.remark)" class="line-remark">备注：{{ trimText(item.remark) }}</text>
            </view>
          </view>
        </scroll-view>
        <view class="form-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">关闭</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { inspectionApi } from '../../../api/quality/inspection'
import { useToast } from '../../../hooks/useToast'
import { authGuard } from '../../../router/guard'

const PAGE_SIZE = 20
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const recordRows = ref([])
const rows = ref([])
const total = ref(0)
const keyword = ref('')
const filterVisible = ref(false)
const loading = ref(false)
const loaded = ref(false)
const initialized = ref(false)
const detail = ref({})
const toast = useToast()

const queryForm = reactive({ inspectionNo: '', inboundNo: '', status: 'finished' })
const inputStyles = { backgroundColor: '#f8fafc', borderColor: '#dbe5f1', color: '#0f172a' }
const statusOptions = [
  { text: '全部记录', value: 'finished' },
  { text: '合格入库', value: 'completed' },
  { text: '部分合格', value: 'partial' },
  { text: '拒收退货', value: 'reject_return' },
]
const recordStatusOptions = statusOptions

const activeFilterCount = computed(() => {
  let count = hasText(keyword.value) ? 1 : 0
  if (hasText(queryForm.inspectionNo)) count += 1
  if (hasText(queryForm.inboundNo)) count += 1
  if (queryForm.status !== 'finished') count += 1
  return count
})
const filterButtonText = computed(() => activeFilterCount.value ? `筛选(${activeFilterCount.value})` : '筛选')
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条质检记录`)
const showEmpty = computed(() => loaded.value && !loading.value && rows.value.length === 0)
const detailDetails = computed(() => Array.isArray(detail.value?.details) ? detail.value.details : [])

function trimText(value) { return value == null ? '' : String(value).trim() }
function hasText(value) { return trimText(value).length > 0 }
function displayText(value, fallback = '-') { return trimText(value) || fallback }
function dateTimeText(value) { if (!value) return '-'; const text = String(value).replace('T', ' '); return text.length >= 16 ? text.slice(0, 16) : text }
function qtyValue(value) { const num = Number(value || 0); return Number.isFinite(num) ? Math.max(Number(num.toFixed(3)), 0) : 0 }
function qtyText(value) { const num = qtyValue(value); return Number.isInteger(num) ? String(num) : num.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') }
function normalizeTask(row = {}) {
  return {
    ...row,
    id: row.id,
    inspectionNo: row.inspectionNo ?? row.inspection_no,
    inboundNo: row.inboundNo ?? row.inbound_no,
    sourceType: row.sourceType ?? row.source_type,
    partnerName: row.partnerName ?? row.partner_name,
    warehouse: row.warehouse,
    status: row.status,
    inspectionType: row.inspectionType ?? row.inspection_type,
    result: row.result,
    handlingAction: row.handlingAction ?? row.handling_action,
    inspectorName: row.inspectorName ?? row.inspector_name,
    createdAt: row.createdAt ?? row.created_at,
    updatedAt: row.updatedAt ?? row.updated_at,
    claimedAt: row.claimedAt ?? row.claimed_at,
    completedAt: row.completedAt ?? row.completed_at,
    remark: row.remark,
    details: row.details || [],
  }
}
function normalizeDetail(row = {}) {
  return {
    ...row,
    inboundDetailId: row.inboundDetailId ?? row.inbound_detail_id,
    materialNo: row.materialNo ?? row.material_no,
    materialName: row.materialName ?? row.material_name,
    specification: row.specification,
    unit: row.unit,
    inboundQty: qtyValue(row.inboundQty ?? row.inbound_qty),
    sampleQty: qtyValue(row.sampleQty ?? row.sample_qty),
    qualifiedQty: qtyValue(row.qualifiedQty ?? row.qualified_qty),
    unqualifiedQty: qtyValue(row.unqualifiedQty ?? row.unqualified_qty),
    result: row.result,
    reason: row.reason || '',
    remark: row.remark || '',
  }
}
function rowKey(item, index) { return item.id || item.inspectionNo || String(index) }
function detailRowKey(item, index) { return item.inboundDetailId || item.materialNo || String(index) }
function buildQuery(pageNo, pageSize) {
  const query = { pageNum: pageNo, pageSize }
  const text = trimText(keyword.value)
  if (text) {
    if (/^IN|RK|QC|INS/i.test(text)) query.inspectionNo = text
    else query.inboundNo = text
  }
  if (hasText(queryForm.inspectionNo)) query.inspectionNo = queryForm.inspectionNo
  if (hasText(queryForm.inboundNo)) query.inboundNo = queryForm.inboundNo
  query.status = queryForm.status || 'finished'
  return query
}
async function queryRows(pageNo = 1, pageSize = PAGE_SIZE) {
  if (!initialized.value) { completePaging([], 0, pageSize); return }
  loading.value = true
  try {
    const response = await inspectionApi.list(buildQuery(pageNo, pageSize))
    if (response.code !== API_CODE_SUCCESS) {
      loaded.value = true
      completePagingError(response.message || '加载质检记录失败')
      toast.showErrorToast(response.message || '加载质检记录失败')
      return
    }
    const pageRows = (Array.isArray(response.rows) ? response.rows : []).map(normalizeTask)
    total.value = Number(response.total ?? pageRows.length) || 0
    loaded.value = true
    completePaging(pageNo === 1 ? pageRows : [...rows.value, ...pageRows], total.value, pageSize, pageRows)
  } catch (error) {
    loaded.value = true
    completePagingError(error?.message || '加载质检记录失败')
    toast.showErrorToast(error?.message || '加载质检记录失败')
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
function completePagingError(message) {
  rows.value = []
  total.value = 0
  recordRows.value = []
  paging.value?.completeByError?.(message)
}
function refreshList() { if (!loading.value) (paging.value?.reload ? paging.value.reload(true) : queryRows()) }
function handleSearch() { closeFilter(); refreshList() }
function selectStatus(status) { queryForm.status = status; refreshList() }
function openFilter() { filterVisible.value = true; filterPopup.value?.open?.('bottom') }
function closeFilter() { filterVisible.value = false; filterPopup.value?.close?.() }
function onFilterPopupChange(event) { filterVisible.value = Boolean(event?.show) }
function confirmFilter() { closeFilter(); refreshList() }
function resetFilter() {
  keyword.value = ''
  Object.assign(queryForm, { inspectionNo: '', inboundNo: '', status: 'finished' })
  closeFilter()
  refreshList()
}
async function loadDetail(row = {}) {
  const response = await inspectionApi.detail(row.id)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '加载质检记录详情失败')
    return null
  }
  return normalizeTask(response.data || response)
}
async function openDetail(row = {}) {
  const data = await loadDetail(row)
  if (!data) return
  detail.value = { ...data, details: (data.details || []).map(normalizeDetail) }
  detailPopup.value?.open?.('bottom')
}
function closeDetail() { detailPopup.value?.close?.() }
function onDetailPopupChange(event) { if (!event?.show) detail.value = {} }
function detailResult(row = {}) {
  const qualified = qtyValue(row.qualifiedQty)
  const unqualified = qtyValue(row.unqualifiedQty)
  if (qualified > 0 && unqualified > 0) return 'partial'
  if (unqualified > 0) return 'unqualified'
  if (qualified > 0) return 'qualified'
  return row.result
}
function statusText(value) { return { pending: '待领取', inspecting: '质检中', completed: '合格入库', partial: '部分合格', reject_return: '拒收退货', rejected: '拒收退货', returned: '拒收退货', finished: '全部记录' }[value] || displayText(value) }
function statusClass(value) {
  if (value === 'completed') return 'status-pill status-success'
  if (['reject_return', 'rejected', 'returned'].includes(value)) return 'status-pill status-danger'
  if (value === 'partial') return 'status-pill status-warning'
  return 'status-pill status-primary'
}
function resultBadgeClass(value) {
  if (value === 'qualified') return 'result-badge result-success'
  if (value === 'partial') return 'result-badge result-warning'
  if (value === 'unqualified') return 'result-badge result-danger'
  return 'result-badge result-default'
}
function overviewClass(value) {
  if (value === 'qualified') return 'overview-card status-success'
  if (value === 'partial') return 'overview-card status-warning'
  if (value === 'unqualified') return 'overview-card status-danger'
  return 'overview-card status-primary'
}
function sourceTypeText(value) { return { supplier_inbound: '供应商入库', processor_inbound: '加工商入库', material_inbound: '入库' }[value] || displayText(value) }
function inspectionTypeText(value) { return { exempt: '免检', sampling: '抽检', full: '全检' }[value] || '-' }
function resultText(value) { return { qualified: '合格', partial: '部分合格', unqualified: '不合格' }[value] || '-' }
function resultShortText(value) { return { qualified: '合', partial: '部', unqualified: '退' }[value] || '记' }
function handlingActionText(value) { return { inbound: '合格自动放行', partial: '部分放行/部分拒收退货', reject_return: '拒收退货' }[value] || '-' }
function detailResultText(row = {}) { return resultText(row.result || detailResult(row)) }
function detailHandlingItems(row = {}) {
  const result = row.result || detailResult(row)
  const qualified = qtyValue(row.qualifiedQty)
  const unqualified = qtyValue(row.unqualifiedQty)
  if (result === 'partial' || (qualified > 0 && unqualified > 0)) {
    return [
      { label: `合格入库 ${qtyText(qualified)}`, className: 'handling-tag handling-success' },
      { label: `拒收退货 ${qtyText(unqualified)}`, className: 'handling-tag handling-danger' },
    ]
  }
  if (result === 'qualified' || qualified > 0) {
    return [{ label: `合格入库 ${qtyText(qualified)}`, className: 'handling-tag handling-success' }]
  }
  if (result === 'unqualified' || unqualified > 0) {
    return [{ label: `拒收退货 ${qtyText(unqualified)}`, className: 'handling-tag handling-danger' }]
  }
  return [{ label: '-', className: 'handling-tag handling-muted' }]
}

onLoad(async (options = {}) => {
  initialized.value = await authGuard(['quality:inspection:record'])
  if (options.status) queryForm.status = options.status
  if (initialized.value) refreshList()
})
onShow(() => { if (initialized.value && loaded.value) refreshList() })
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.record-card,.state-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main,.record-main,.popup-title-wrap,.overview-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:96rpx; height:96rpx; border-radius:24rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.query-toolbar,.quick-row,.list-head,.record-head,.metric-grid,.info-grid,.card-foot,.filter-actions,.form-actions,.popup-head,.overview-card,.detail-line-head,.detail-line-grid { display:flex; }
.query-toolbar { align-items:center; gap:14rpx; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.filter-btn,.quick-chip,.popup-close,.ghost-btn,.primary-btn,.primary-soft-btn { margin:0; padding:0; border:0; }
.filter-btn { width:148rpx; height:76rpx; border-radius:18rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:800; color:#334155; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; color:#2f7df6; }
.quick-row { gap:12rpx; margin-top:18rpx; overflow-x:auto; white-space:nowrap; }
.quick-chip { flex-shrink:0; height:58rpx; padding:0 22rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#475569; font-size:23rpx; font-weight:900; }
.quick-chip.active { background:#eff6ff; border-color:#93c5fd; color:#2563eb; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle,.overview-desc { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.record-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.record-card { padding:22rpx; }
.record-head { align-items:center; gap:12rpx; }
.result-badge { flex-shrink:0; width:58rpx; height:58rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.result-success { background:#ecfdf5; color:#16a34a; }
.result-warning { background:#fff7ed; color:#f97316; }
.result-danger { background:#fef2f2; color:#dc2626; }
.result-default { background:#eff6ff; color:#2563eb; }
.record-title,.popup-title,.empty-title,.overview-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.record-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex-shrink:0; max-width:132rpx; min-height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text { font-size:21rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fff7ed; border-color:#fed7aa; color:#f97316; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.status-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.metric-grid { display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:25rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.info-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:18rpx; padding-top:16rpx; border-top:2rpx solid #eef2f7; }
.info-item.wide,.detail-item.wide { grid-column:1 / -1; }
.info-label { display:block; font-size:22rpx; font-weight:800; color:#64748b; }
.info-value { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.35; color:#334155; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-foot { align-items:center; justify-content:space-between; gap:14rpx; margin-top:18rpx; }
.foot-text { flex:1; min-width:0; color:#94a3b8; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ghost-btn,.primary-btn,.primary-soft-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; box-sizing:border-box; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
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
.detail-panel { min-height:72vh; }
.detail-scroll { max-height:66vh; }
.overview-card { padding:20rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; align-items:center; }
.overview-title { font-size:31rpx; line-height:1.25; }
.detail-item { padding:16rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #eef2f7; min-width:0; }
.detail-item text:first-child { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-item text:last-child { display:block; margin-top:8rpx; color:#0f172a; font-size:24rpx; line-height:1.4; word-break:break-all; }
.detail-section { margin-top:20rpx; }
.detail-section-head { display:flex; justify-content:space-between; color:#334155; font-size:24rpx; font-weight:900; }
.detail-line { margin-top:12rpx; padding:16rpx; border-radius:16rpx; background:#fff; border:2rpx solid #e2e8f0; }
.detail-line-head { justify-content:space-between; gap:12rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.detail-line-head text:first-child { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-line-meta { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:10rpx; color:#64748b; font-size:22rpx; }
.detail-line-meta text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-line-sub { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-line-grid { display:grid; grid-template-columns:1fr 1fr; gap:10rpx; margin-top:12rpx; color:#475569; font-size:22rpx; }
.detail-result-block { margin-top:12rpx; padding-top:12rpx; border-top:2rpx solid #f1f5f9; }
.detail-result-label { display:block; color:#64748b; font-size:22rpx; font-weight:800; }
.detail-handling-tags { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:8rpx; }
.handling-tag { min-height:40rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; font-size:21rpx; font-weight:900; border:2rpx solid transparent; box-sizing:border-box; }
.handling-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.handling-danger { background:#fef2f2; border-color:#fecaca; color:#dc2626; }
.handling-muted { background:#f8fafc; border-color:#e2e8f0; color:#64748b; }
.detail-reason-row { display:grid; grid-template-columns:88rpx 1fr; gap:10rpx; margin-top:12rpx; color:#475569; font-size:22rpx; line-height:1.45; }
.detail-reason-row text:first-child { color:#64748b; font-weight:800; }
.detail-reason-row text:last-child { color:#0f172a; word-break:break-all; }
.line-remark { display:block; margin-top:8rpx; color:#475569; font-size:22rpx; }
.page-bottom-space { height:120rpx; }
</style>
