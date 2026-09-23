<template>
  <view class="page">
    <workbench-reminder />
    <z-paging
      ref="paging"
      v-model="splitRows"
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
              <text class="page-title">拆单分组</text>
              <text class="page-subtitle">同步电脑端采购工作台，确认分组和收货点后进入采购决策</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || splitRows.length }}</text>
              <text>待处理</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索申请单/模具"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="refreshList"
              @clear="refreshList"
            />
          </view>

          <view class="list-head">
            <view>
              <text class="section-title">拆单申请</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !splitRows.length" class="state-card empty-card">
        <uni-icons type="folder-add" size="30" color="#94a3b8" />
        <text class="empty-title">暂无待拆单申请</text>
        <text class="empty-desc">下拉刷新同步采购工作台最新数据</text>
        <button class="ghost-btn reload-btn" @click="refreshList">重新加载</button>
      </view>

      <view v-else class="split-list">
        <view v-for="(item, index) in splitRows" :key="splitKey(item, index)" class="split-card">
          <view class="split-head">
            <view class="split-main">
              <text class="split-title">{{ displayText(item.requestNo) }}</text>
              <text class="split-subtitle">模具 {{ displayText(item.moldNo) }} · 交期 {{ dateText(item.expectedDate) }}</text>
            </view>
            <view :class="statusClass(item.actionType)">
              <text>{{ displayText(item.splitStatusLabel, '待拆单') }}</text>
            </view>
          </view>

          <view class="metric-grid">
            <view class="metric-item primary">
              <text class="metric-value">{{ numberText(item.pendingDetailCount) }}</text>
              <text class="metric-label">待拆明细</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ numberText(item.quantity) }}</text>
              <text class="metric-label">请购数量</text>
            </view>
            <view class="metric-item">
              <text class="metric-value">{{ displayText(item.priceSummary, '-') }}</text>
              <text class="metric-label">价格状态</text>
            </view>
          </view>

          <view class="process-box">
            <text>{{ displayText(item.processSummary, '待确认处理方式') }}</text>
          </view>

          <view v-if="approvalHandoffText(item)" class="handoff-box">
            <uni-icons type="checkbox-filled" size="15" color="#16a34a" />
            <text>{{ approvalHandoffText(item) }}</text>
          </view>

          <view class="card-actions">
            <button
              v-if="item.canClaim"
              class="primary-btn action-btn"
              :disabled="claimingRequestId === item.requestId"
              @click="claimRequest(item)"
            >
              {{ claimingRequestId === item.requestId ? '领取中...' : '领取任务' }}
            </button>
            <button v-if="item.canProcess" class="primary-btn action-btn" @click="openDetail(item)">
              拆单处理
            </button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff" @change="onDetailPopupChange">
      <view class="detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">拆单处理</text>
            <text class="popup-subtitle">{{ displayText(activeRow.requestNo, '采购申请') }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <view v-if="detailLoading" class="loading-card">
          <uni-icons type="spinner-cycle" size="28" color="#2563eb" />
          <text>正在加载拆单工作区...</text>
        </view>

        <scroll-view v-else scroll-y class="detail-scroll">
          <view class="summary-strip">
            <view>
              <text>{{ pendingDetails.length }}</text>
              <text>待拆明细</text>
            </view>
            <view>
              <text>{{ groupsForSubmit.length }}</text>
              <text>当前分组</text>
            </view>
            <view>
              <text>{{ missingSiteCount }}</text>
              <text>缺收货点</text>
            </view>
          </view>

          <view v-for="group in derivedGroups" :key="group.groupKey" class="group-card">
            <view class="group-head">
              <view>
                <text class="group-title">{{ groupTitle(group) }}</text>
                <text class="group-subtitle">模具 {{ displayText(group.moldNo) }} · {{ group.detailIds.length }} 条</text>
              </view>
              <view :class="groupStatusClass(group)">
                <text>{{ displayText(group.processTypeLabel || group.priceStatusLabel, '待确认') }}</text>
              </view>
            </view>

            <view class="group-metrics">
              <view>
                <text>{{ numberText(group.totalQuantity) }}</text>
                <text>总数量</text>
              </view>
              <view>
                <text>{{ displayText(group.receiveSiteName, '未选择') }}</text>
                <text>收货点</text>
              </view>
            </view>

            <view v-if="isHardwareBizType(group.bizType)" class="field-block read-only-block">
              <text class="label">收货点（ERP 自动带出）</text>
              <view class="readonly-box">
                <text>{{ displayText(group.receiveSiteName, 'ERP 自动带出收货点') }}</text>
                <text v-if="group.receiveAddressSnapshot" class="readonly-hint">{{ displayText(group.receiveAddressSnapshot) }}</text>
                <text class="readonly-hint">五金订单会沿用该收货点告知供应商</text>
              </view>
            </view>
            <view v-else class="field-block">
              <text class="label">收货点</text>
              <picker :range="receiveSitePickerOptions" range-key="label" :value="receiveSiteIndex(group)" @change="handleReceiveSiteChange(group, $event)">
                <view class="picker-box">
                  <text>{{ displayText(group.receiveSiteName, '请选择收货点') }}</text>
                  <uni-icons type="down" size="16" color="#94a3b8" />
                </view>
              </picker>
            </view>

            <view class="detail-list">
              <view v-for="detail in group.details" :key="detail.requestDetailId" class="detail-item">
                <view>
                  <text class="detail-name">{{ displayText(detail.materialName) }}</text>
                  <text class="detail-meta">{{ displayText(detail.materialNo) }} · 剩余 {{ numberText(detail.remainingQuantity) }} · 重量 {{ numberText(detail.weight) }}</text>
                </view>
              </view>
            </view>
          </view>

          <view class="detail-bottom-space"></view>
        </scroll-view>

        <view class="detail-actions">
          <button class="ghost-btn action-btn" @click="closeDetail">取消</button>
          <button class="primary-btn action-btn" :disabled="confirming || !groupsForSubmit.length" @click="confirmSplit">
            {{ confirming ? '提交中...' : '确认拆单' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, reactive, ref, nextTick } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { useToast } from '../hooks/useToast'
import { authGuard } from '../router/guard'
import { purchaseSplitGroupApi } from '../api/purchase/splitGroup'

const ACCESS_PERMISSIONS = [
  'purchase:workbench:list',
  'purchase:request:list',
  'ai:procurementConversation:purchaseUser',
]

const toast = useToast()
const paging = ref(null)
const detailPopup = ref(null)
const splitRows = ref([])
const allRows = ref([])
const receiveSites = ref([])
const total = ref(0)
const keyword = ref('')
const loaded = ref(false)
const initialized = ref(false)
const detailOpen = ref(false)
const detailLoading = ref(false)
const confirming = ref(false)
const claimingRequestId = ref(null)
const activeRow = reactive({})
const drawerData = ref(null)

const pendingDetails = computed(() => drawerData.value?.pendingDetails || [])
const derivedGroups = computed(() => {
  const groups = (drawerData.value?.groups || []).map((group) => ({ ...group, details: [], detailIds: [], totalQuantity: 0 }))
  const groupMap = new Map(groups.map((group) => [group.groupKey, group]))
  pendingDetails.value.forEach((detail) => {
    const group = groupMap.get(findDetailGroupKey(detail))
    if (!group) return
    group.detailIds.push(detail.requestDetailId)
    group.details.push(detail)
    group.totalQuantity = Number((group.totalQuantity + Number(detail.remainingQuantity || 0)).toFixed(3))
  })
  return groups
})
const groupsForSubmit = computed(() => derivedGroups.value.filter((group) => group.detailIds.length > 0))
const missingSiteCount = computed(() => groupsForSubmit.value.filter((group) => !group.receiveSiteId).length)
const listTipText = computed(() => loaded.value ? `共 ${total.value || splitRows.value.length} 条，点击进入拆单工作区` : '下拉刷新同步电脑端拆单列表')
const receiveSitePickerOptions = computed(() => [
  { id: null, label: '请选择收货点' },
  ...receiveSites.value.map((site) => ({ ...site, label: `${site.siteName} (${site.siteTypeLabel})` })),
])

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}

function numberText(value) {
  const number = Number(value || 0)
  return Number.isInteger(number) ? String(number) : number.toFixed(3).replace(/\.?0+$/, '')
}

function dateText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 10)
}

function splitKey(item = {}, index = 0) {
  return item.requestId || item.requestNo || index
}

function statusClass(actionType) {
  if (actionType === 'order') return 'status-pill status-success'
  if (actionType === 'inquiry' || actionType === 'claim') return 'status-pill status-warning'
  return 'status-pill status-primary'
}

function groupStatusClass(group = {}) {
  if (group.processType === 'direct_order') return 'group-pill status-success'
  if (group.processType === 'inquiry_required') return 'group-pill status-warning'
  return 'group-pill status-primary'
}

function groupTitle(group = {}) {
  return group.categoryName || group.bizType || group.supplierName || '未分类分组'
}

function normalizeBizType(value) {
  const clean = String(value || '').trim().toLowerCase()
  if (['hardware', 'hardware_standard', 'standard_hardware', '五金'].includes(clean)) return 'hardware_standard'
  return clean
}

function isHardwareBizType(value) {
  return normalizeBizType(value) === 'hardware_standard'
}

function normalizeSplitRow(item = {}) {
  return {
    requestId: Number(item.requestId ?? item.request_id ?? 0),
    requestNo: item.requestNo ?? item.request_no ?? '',
    moldNo: item.moldNo ?? item.mold_no ?? '',
    expectedDate: item.expectedDate ?? item.expected_date,
    approvalSummary: item.approvalSummary ?? item.approval_summary ?? '',
    approvalName: item.approvalName ?? item.approval_name ?? '',
    approvalTime: item.approvalTime ?? item.approval_time,
    quantity: Number(item.quantity || 0),
    pendingDetailCount: Number(item.pendingDetailCount ?? item.pending_detail_count ?? 0),
    splitStatusLabel: item.splitStatusLabel ?? item.split_status_label ?? '待拆单',
    priceSummary: item.priceSummary ?? item.price_summary ?? '',
    processSummary: item.processSummary ?? item.process_summary ?? '',
    actionType: item.actionType ?? item.action_type ?? 'split',
    actionLabel: item.actionLabel ?? item.action_label ?? '拆单处理',
    claimStatus: item.claimStatus ?? item.claim_status ?? 'not_required',
    claimVersion: Number(item.claimVersion ?? item.claim_version ?? 0),
    buyerId: item.buyerId ?? item.buyer_id ?? null,
    buyerName: item.buyerName ?? item.buyer_name ?? '',
    claimedAt: item.claimedAt ?? item.claimed_at ?? null,
    canClaim: Boolean(item.canClaim ?? item.can_claim ?? false),
    canProcess: Boolean(item.canProcess ?? item.can_process ?? false),
    materialCategory: item.materialCategory ?? item.material_category ?? '',
    sourceType: item.sourceType ?? item.source_type ?? '',
    allStockPrepare: Boolean(item.allStockPrepare ?? item.all_stock_prepare ?? false),
    splitMode: item.splitMode ?? item.split_mode ?? null,
    splitModeVersion: Number(item.splitModeVersion ?? item.split_mode_version ?? 0),
    splitModeLabel: item.splitModeLabel ?? item.split_mode_label ?? '',
  }
}

function approvalHandoffText(item = {}) {
  const summary = displayText(item.approvalSummary, '')
  const name = displayText(item.approvalName, '')
  if (!summary && !name) return ''
  const time = dateTimeText(item.approvalTime)
  const text = summary || `已由 ${name} 审批通过`
  return time ? `${text} · ${time}` : text
}

function dateTimeText(value) {
  const text = trimText(value)
  if (!text) return ''
  return text.replace('T', ' ').slice(0, 16)
}

function normalizeDetail(item = {}) {
  return {
    requestDetailId: Number(item.requestDetailId ?? item.request_detail_id ?? 0),
    materialNo: item.materialNo ?? item.material_no ?? '',
    materialName: item.materialName ?? item.material_name ?? '',
    moldNo: item.moldNo ?? item.mold_no ?? '',
    remainingQuantity: Number(item.remainingQuantity ?? item.remaining_quantity ?? 0),
    weight: Number(item.weight ?? 0),
  }
}

function normalizeGroup(item = {}) {
  const receiveSiteId = item.receiveSiteId ?? item.receive_site_id
  return {
    groupKey: item.groupKey ?? item.group_key ?? '',
    moldNo: item.moldNo ?? item.mold_no ?? '',
    bizType: item.bizType ?? item.biz_type ?? '',
    categoryName: item.categoryName ?? item.category_name ?? '',
    priceStatusLabel: item.priceStatusLabel ?? item.price_status_label ?? '',
    processType: item.processType ?? item.process_type ?? '',
    processTypeLabel: item.processTypeLabel ?? item.process_type_label ?? '',
    receiveSiteId: receiveSiteId === undefined || receiveSiteId === null || receiveSiteId === '' ? null : Number(receiveSiteId),
    receiveSiteName: item.receiveSiteName ?? item.receive_site_name ?? '',
    receiveSiteType: item.receiveSiteType ?? item.receive_site_type ?? '',
    receiveAddressSnapshot: item.receiveAddressSnapshot ?? item.receive_address_snapshot ?? '',
    detailIds: (item.detailIds ?? item.detail_ids ?? []).map(Number).filter(Boolean),
    totalQuantity: Number(item.totalQuantity ?? item.total_quantity ?? 0),
  }
}

function normalizeReceiveSite(item = {}) {
  const siteType = item.siteType ?? item.site_type ?? ''
  return {
    id: Number(item.id || 0),
    siteCode: item.siteCode ?? item.site_code ?? '',
    siteName: item.siteName ?? item.site_name ?? '',
    siteType,
    siteTypeLabel: siteType === 'outsource' ? '委外点' : siteType === 'factory' ? '本厂' : siteType || '-',
    address: item.address ?? '',
  }
}

function normalizeDrawerData(source = {}) {
  return {
    requestId: Number(source.requestId ?? source.request_id ?? 0),
    requestNo: source.requestNo ?? source.request_no ?? '',
    pendingDetails: (source.pendingDetails ?? source.pending_details ?? []).map(normalizeDetail),
    groups: (source.groups || []).map(normalizeGroup),
  }
}

function findDetailGroupKey(detail = {}) {
  const id = Number(detail.requestDetailId || 0)
  const group = (drawerData.value?.groups || []).find((item) => item.detailIds.includes(id))
  return group?.groupKey || ''
}

async function loadReceiveSites() {
  const response = await purchaseSplitGroupApi.listReceiveSites()
  if (response.code !== API_CODE_SUCCESS) return
  const rows = response.rows || response.data?.rows || response.data || []
  receiveSites.value = rows.map(normalizeReceiveSite).filter((item) => item.id)
}

async function queryRows(pageNum, pageSize) {
  if (pageNum === 1) {
    const response = await purchaseSplitGroupApi.list()
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || response.msg || '加载拆单分组列表失败')
      paging.value?.complete(false)
      loaded.value = true
      return
    }
    const payload = response.data
    const responseRows = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.rows)
        ? payload.rows
        : Array.isArray(response.rows)
          ? response.rows
          : []
    allRows.value = responseRows.map(normalizeSplitRow)
    total.value = allRows.value.length
  }
  const kw = trimText(keyword.value).toLowerCase()
  const filtered = kw
    ? allRows.value.filter((item) => [item.requestNo, item.moldNo].some((text) => String(text || '').toLowerCase().includes(kw)))
    : allRows.value
  total.value = filtered.length
  const start = (pageNum - 1) * pageSize
  loaded.value = true
  paging.value?.complete(filtered.slice(start, start + pageSize))
}

function refreshList() {
  paging.value?.reload()
}

async function openDetail(row = {}) {
  Object.assign(activeRow, row)
  detailLoading.value = true
  drawerData.value = null
  detailPopup.value?.open?.('bottom')
  try {
    if (!receiveSites.value.length) await loadReceiveSites()
    const response = await purchaseSplitGroupApi.detail(row.requestId)
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '加载拆单分组详情失败')
      closeDetail()
      return
    }
    drawerData.value = normalizeDrawerData(response.data || response || {})
    applyDefaultReceiveSites()
  } finally {
    detailLoading.value = false
  }
}

function closeDetail() {
  detailPopup.value?.close?.()
}

function onDetailPopupChange(event = {}) {
  detailOpen.value = Boolean(event.show)
}

function findDefaultReceiveSite() {
  return receiveSites.value.find((site) => site.siteCode === 'FACTORY-DEFAULT')
    || receiveSites.value.find((site) => site.siteType === 'factory')
    || receiveSites.value[0]
    || null
}

function applyDefaultReceiveSites() {
  const site = findDefaultReceiveSite()
  if (!site || !drawerData.value?.groups?.length) return
  drawerData.value.groups.forEach((group) => {
    if (isHardwareBizType(group.bizType)) {
      applyReceiveSiteToGroup(group, group.receiveSiteId || site.id)
    }
  })
}

function receiveSiteIndex(group = {}) {
  const index = receiveSitePickerOptions.value.findIndex((site) => String(site.id || '') === String(group.receiveSiteId || ''))
  return Math.max(index, 0)
}

function handleReceiveSiteChange(group = {}, event = {}) {
  const option = receiveSitePickerOptions.value[Number(event.detail?.value || 0)]
  applyReceiveSiteToGroup(group, option?.id || null)
}

function applyReceiveSiteToGroup(group = {}, receiveSiteId) {
  const matched = receiveSites.value.find((site) => String(site.id) === String(receiveSiteId))
  if (!matched) {
    if (receiveSiteId !== undefined && receiveSiteId !== null && receiveSiteId !== '') {
      group.receiveSiteId = Number(receiveSiteId)
    }
    return
  }
  group.receiveSiteId = matched.id || null
  group.receiveSiteName = matched.siteName || ''
  group.receiveSiteType = matched.siteType || ''
  group.receiveAddressSnapshot = matched.address || ''
}

function claimRequest(row = {}) {
  if (!row.requestId || !row.canClaim || claimingRequestId.value) return
  uni.showModal({
    title: '领取任务',
    content: `确认领取采购申请 ${displayText(row.requestNo, row.requestId)}？领取后进入拆单处理。`,
    confirmText: '确认领取',
    cancelText: '取消',
    confirmColor: '#2563eb',
    success: async (result) => {
      if (!result.confirm) return
      claimingRequestId.value = row.requestId
      try {
        const response = await purchaseSplitGroupApi.claim(row.requestId, row.claimVersion)
        if (response.code !== API_CODE_SUCCESS) {
          toast.showErrorToast(response.message || response.msg || '领取采购申请失败')
          return
        }
        row.canClaim = false
        row.canProcess = true
        row.claimStatus = 'claimed'
        toast.showSuccessToast(response.message || '领取成功')
        refreshList()
      } catch (error) {
        toast.showErrorToast(error?.message || '领取采购申请失败')
      } finally {
        claimingRequestId.value = null
      }
    },
  })
}

function confirmSplit() {
  if (!drawerData.value || confirming.value) return
  if (missingSiteCount.value) {
    toast.showToast('请先为所有拆单分组选择收货点')
    return
  }
  uni.showModal({
    title: '确认拆单',
    content: `确认提交 ${displayText(drawerData.value.requestNo, '当前申请')} 的 ${groupsForSubmit.value.length} 个分组？`,
    confirmText: '确认',
    confirmColor: '#2563eb',
    success: async (res) => {
      if (!res.confirm) return
      await submitSplit()
    },
  })
}

async function submitSplit() {
  confirming.value = true
  try {
    const assignments = groupsForSubmit.value.flatMap((group) => group.detailIds.map((requestDetailId) => ({
      requestDetailId: Number(requestDetailId),
      targetGroupKey: group.groupKey,
      receiveSiteId: group.receiveSiteId,
      receiveSiteName: group.receiveSiteName,
      receiveSiteType: group.receiveSiteType,
      receiveAddressSnapshot: group.receiveAddressSnapshot,
    })))
    const response = await purchaseSplitGroupApi.confirm({
      requestId: drawerData.value.requestId,
      assignments,
      autoRoute: true,
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '提交拆单分组失败')
      return
    }
    toast.showSuccessToast(response.message || '拆单已提交')
    closeDetail()
    refreshList()
  } finally {
    confirming.value = false
  }
}

async function initPage() {
  const ok = await authGuard(ACCESS_PERMISSIONS)
  if (!ok) return
  initialized.value = true
  await loadReceiveSites()
  await nextTick()
  refreshList()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && loaded.value && !detailOpen.value) refreshList()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.split-card,.state-card,.group-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.page-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { width:104rpx; height:104rpx; border-radius:24rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; }
.summary-badge text:first-child { font-size:32rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:20rpx; font-weight:800; }
.query-toolbar,.list-head,.split-head,.card-actions,.popup-head,.detail-actions,.group-head { display:flex; }
.query-toolbar { align-items:center; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.search-bar :deep(.uni-searchbar__box) { height:76rpx; border:2rpx solid #dbe5f1; box-sizing:border-box; }
button::after { border:0; }
.ghost-btn,.primary-btn,.danger-btn,.popup-close { margin:0; padding:0; border:0; }
.list-head { margin-top:18rpx; padding:0 2rpx; align-items:center; justify-content:space-between; }
.section-title { display:block; font-size:32rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.split-subtitle,.empty-desc,.popup-subtitle,.group-subtitle,.detail-meta { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.split-list { padding:0 24rpx; display:flex; flex-direction:column; gap:16rpx; }
.split-card { padding:22rpx; }
.split-head,.group-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.split-main { flex:1; min-width:0; }
.split-title,.popup-title,.empty-title,.group-title { display:block; font-size:30rpx; line-height:1.35; font-weight:900; color:#0f172a; word-break:break-all; }
.status-pill,.group-pill { flex-shrink:0; min-width:92rpx; min-height:46rpx; padding:0 14rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; border:2rpx solid transparent; box-sizing:border-box; }
.status-pill text,.group-pill text { font-size:22rpx; font-weight:900; white-space:nowrap; }
.status-success { background:#ecfdf5; border-color:#bbf7d0; color:#16a34a; }
.status-warning { background:#fffbeb; border-color:#fde68a; color:#d97706; }
.status-primary { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.metric-grid { display:grid; grid-template-columns:.85fr .85fr 1.2fr; gap:12rpx; margin-top:18rpx; }
.metric-item { min-width:0; padding:16rpx 12rpx; border-radius:16rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.metric-item.primary { background:#eff6ff; border-color:#bfdbfe; }
.metric-value { display:block; font-size:26rpx; line-height:1.2; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item.primary .metric-value { color:#2563eb; }
.metric-label { display:block; margin-top:8rpx; font-size:21rpx; color:#64748b; }
.process-box { margin-top:14rpx; padding:13rpx 14rpx; border-radius:14rpx; background:#f8fafc; color:#334155; font-size:23rpx; line-height:1.45; }
.handoff-box { margin-top:12rpx; min-height:48rpx; padding:10rpx 14rpx; border-radius:14rpx; background:#f0fdf4; color:#166534; font-size:22rpx; line-height:1.35; display:flex; align-items:center; box-sizing:border-box; }
.handoff-box text { margin-left:8rpx; flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions { justify-content:flex-end; margin-top:18rpx; }
.ghost-btn,.primary-btn,.danger-btn { height:68rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:25rpx; font-weight:900; }
.ghost-btn { background:#fff; border:2rpx solid #dbe5f1; color:#334155; }
.primary-btn { background:#2563eb; color:#fff; }
.primary-btn[disabled] { opacity:.55; }
.danger-btn { background:#fef2f2; color:#dc2626; border:2rpx solid #fecaca; }
.action-btn { flex:1; }
.card-actions .action-btn { flex:0 0 210rpx; }
.empty-card { min-height:360rpx; margin:80rpx 40rpx; padding:40rpx 24rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { margin-top:16rpx; }
.reload-btn { width:220rpx; margin-top:22rpx; }
.detail-panel { height:90vh; border-radius:24rpx 24rpx 0 0; background:#fff; display:flex; flex-direction:column; overflow:hidden; }
.popup-head { align-items:center; justify-content:space-between; gap:18rpx; padding:24rpx; border-bottom:2rpx solid #eef2f7; }
.popup-close { width:58rpx; height:58rpx; min-height:0; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.loading-card { flex:1; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:14rpx; color:#64748b; font-size:24rpx; }
.detail-scroll { flex:1; min-height:0; background:#f8fafc; }
.summary-strip { margin:18rpx 24rpx 0; display:grid; grid-template-columns:1fr 1fr 1fr; gap:12rpx; }
.summary-strip view { min-width:0; padding:16rpx 10rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; text-align:center; }
.summary-strip text:first-child { display:block; font-size:30rpx; font-weight:900; color:#2563eb; }
.summary-strip text:last-child { display:block; margin-top:5rpx; font-size:20rpx; color:#64748b; }
.group-card { margin:16rpx 24rpx 0; padding:20rpx; box-shadow:none; }
.group-metrics { display:grid; grid-template-columns:.85fr 1.15fr; gap:12rpx; margin-top:14rpx; }
.group-metrics view { min-width:0; padding:14rpx 12rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.group-metrics text:first-child { display:block; font-size:24rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.group-metrics text:last-child { display:block; margin-top:6rpx; font-size:20rpx; color:#64748b; }
.field-block { margin-top:16rpx; }
.label { display:block; margin-bottom:9rpx; font-size:23rpx; font-weight:900; color:#334155; }
.picker-box { height:68rpx; padding:0 18rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.picker-box text { flex:1; min-width:0; color:#0f172a; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.read-only-block .readonly-box { padding:16rpx 18rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #dbe5f1; }
.read-only-block .readonly-box text { display:block; }
.read-only-block .readonly-box text:first-child { color:#0f172a; font-size:24rpx; font-weight:800; }
.read-only-block .readonly-hint { margin-top:8rpx; color:#64748b; font-size:20rpx; line-height:1.45; }
.detail-list { margin-top:14rpx; border-top:2rpx solid #eef2f7; }
.detail-item { padding:14rpx 0; border-bottom:2rpx solid #f1f5f9; }
.detail-name { display:block; font-size:24rpx; line-height:1.25; font-weight:900; color:#0f172a; }
.detail-bottom-space { height:24rpx; }
.detail-actions { padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:2rpx solid #eef2f7; background:#fff; gap:14rpx; }
.page-bottom-space { height:34rpx; }
/* #ifdef APP-PLUS */
.summary-card,.split-head,.group-head,.detail-actions { gap:0; }
.summary-card > * + *,.split-head > * + *,.group-head > * + *,.detail-actions > * + * { margin-left:14rpx; }
.split-list > * + * { margin-top:16rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
