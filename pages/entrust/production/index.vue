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
      :default-page-size="20"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :show-loading-more-when-reload="false"
      :hide-empty-view="true"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">生产进度</text>
              <text class="page-subtitle">同步电脑端委外生产进度，查看各工单零件加工状态和上报记录</text>
            </view>
            <view class="summary-badge">
              <text>{{ averageProgress }}</text>
              <text>%</text>
            </view>
          </view>

          <view class="overview-grid">
            <view class="overview-item">
              <text class="overview-value">{{ allRows.length }}</text>
              <text class="overview-label">工单</text>
            </view>
            <view class="overview-item">
              <text class="overview-value">{{ totalPartCount }}</text>
              <text class="overview-label">零件</text>
            </view>
            <view class="overview-item">
              <text class="overview-value">{{ completedPartCount }}</text>
              <text class="overview-label">已完成</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar
              v-model="keyword"
              class="search-bar"
              radius="18"
              placeholder="搜索工单号/项目"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button class="primary-btn query-btn" @click="handleSearch">搜索</button>
            <button class="ghost-btn query-btn" @click="resetSearch">重置</button>
          </view>

          <scroll-view scroll-x class="stage-tabs" :show-scrollbar="false">
            <view class="stage-tabs-inner">
              <view v-for="item in stageTabs" :key="item.value" :class="activeStage === item.value ? 'stage-tab active' : 'stage-tab'" @click="selectStage(item.value)">
                <text>{{ item.label }}</text>
                <text class="tab-count">{{ stageCount(item.value) }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">生产进度列表</text>
              <text class="section-tip">共 {{ filteredRows.length }} 个工单，状态：{{ activeStageLabel }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="loaded && !displayRows.length" class="empty-card">
        <uni-icons type="folder-add" size="32" color="#94a3b8" />
        <text class="empty-title">暂无生产进度</text>
        <text class="empty-desc">请调整搜索或状态后重试</text>
      </view>

      <view v-else class="progress-list">
        <view v-for="item in displayRows" :key="orderKey(item)" class="progress-card" @click="openDetail(item)">
          <view class="order-head">
            <view class="order-main">
              <text class="order-title">{{ displayText(item.order_no) }}</text>
              <text class="order-subtitle">{{ displayText(item.project_name || item.project_no) }}</text>
            </view>
            <view :class="stageClass(item.stage)">
              <text>{{ orderStageText(item.stage) }}</text>
            </view>
          </view>

          <view class="progress-head">
            <text>{{ formatNumberText(item.completed_parts, 0) }}/{{ formatNumberText(item.total_parts, 0) }} 已完成</text>
            <text>{{ progressPercent(item.overall_pct) }}%</text>
          </view>
          <view class="progress-track">
            <view class="progress-fill" :class="progressPercent(item.overall_pct) >= 100 ? 'done' : ''" :style="{ width: `${progressPercent(item.overall_pct)}%` }"></view>
          </view>

          <view class="part-preview">
            <view v-for="part in previewParts(item)" :key="partKey(part)" class="part-row">
              <view class="part-main">
                <text class="part-title">{{ displayText(part.part_no) }}</text>
                <text class="part-subtitle">{{ displayText(part.part_name) }}</text>
              </view>
              <view class="part-side">
                <text :class="partStatusClass(part.status)">{{ partStatusText(part.status) }}</text>
                <text class="part-pct">{{ progressPercent(part.progress_pct) }}%</text>
              </view>
            </view>
            <view v-if="(item.parts || []).length > 3" class="more-line">
              <text>还有 {{ (item.parts || []).length - 3 }} 个零件，点击查看全部</text>
            </view>
          </view>
        </view>
      </view>
    </z-paging>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ displayText(current.order_no, '生产进度详情') }}</text>
            <text class="popup-subtitle">{{ displayText(current.project_name || current.project_no) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>

        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-summary">
            <view class="detail-item"><text>工单阶段</text><text>{{ orderStageText(current.stage) }}</text></view>
            <view class="detail-item"><text>整体进度</text><text>{{ progressPercent(current.overall_pct) }}%</text></view>
            <view class="detail-item"><text>零件数量</text><text>{{ formatNumberText(current.total_parts, 0) }}</text></view>
            <view class="detail-item"><text>已完成</text><text>{{ formatNumberText(current.completed_parts, 0) }}</text></view>
          </view>

          <view class="detail-section">
            <view class="section-row">
              <text class="section-label">零件进度</text>
              <text class="section-count">{{ (current.parts || []).length }} 个</text>
            </view>
            <view v-for="part in current.parts || []" :key="partKey(part)" class="detail-part-card">
              <view class="part-row">
                <view class="part-main">
                  <text class="part-title">{{ displayText(part.part_no) }}</text>
                  <text class="part-subtitle">{{ displayText(part.part_name) }}</text>
                </view>
                <view class="part-side">
                  <text :class="partStatusClass(part.status)">{{ partStatusText(part.status) }}</text>
                  <text class="part-pct">{{ progressPercent(part.progress_pct) }}%</text>
                </view>
              </view>
              <view class="progress-track slim">
                <view class="progress-fill" :class="progressPercent(part.progress_pct) >= 100 ? 'done' : ''" :style="{ width: `${progressPercent(part.progress_pct)}%` }"></view>
              </view>
              <view class="part-meta">
                <text>上报 {{ formatDateText(part.reported_at, true) }}</text>
                <text>{{ displayText(part.remark, '暂无备注') }}</text>
              </view>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../constants/app'
import { entrustProductionApi } from '../api/entrust/production'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { displayText, formatDateText, formatNumberText, orderStageText, partStatusText } from '../utils/processorShared'

const ACCESS_PERMISSIONS = ['entrust:production:our']

const toast = useToast()
const paging = ref(null)
const detailPopup = ref(null)
const allRows = ref([])
const displayRows = ref([])
const initialized = ref(false)
const firstShowHandled = ref(false)
const loaded = ref(false)
const keyword = ref('')
const activeStage = ref('')
const current = reactive({})
const loading = ref(false)

const stageTabs = [
  { label: '全部', value: '' },
  { label: '待接单', value: 'pending_accept' },
  { label: '原料收货', value: 'material_receiving' },
  { label: '生产中', value: 'producing' },
  { label: '成品在途', value: 'shipping' },
  { label: '已交付', value: 'delivered' },
]

const filteredRows = computed(() => {
  return allRows.value.filter((item) => {
    const matchStage = activeStage.value ? item.stage === activeStage.value : true
    return matchStage
  })
})
const activeStageLabel = computed(() => stageTabs.find((item) => item.value === activeStage.value)?.label || '全部')
const totalPartCount = computed(() => allRows.value.reduce((sum, item) => sum + Number(item.total_parts || 0), 0))
const completedPartCount = computed(() => allRows.value.reduce((sum, item) => sum + Number(item.completed_parts || 0), 0))
const averageProgress = computed(() => {
  if (!allRows.value.length) return 0
  return Math.round(allRows.value.reduce((sum, item) => sum + progressPercent(item.overall_pct), 0) / allRows.value.length)
})

function progressPercent(value) {
  return Math.max(0, Math.min(100, Math.round(Number(value || 0))))
}

function firstValue(source = {}, keys = [], fallback = '') {
  for (const key of keys) {
    const value = source?.[key]
    if (value !== undefined && value !== null) return value
  }
  return fallback
}

function normalizePart(row = {}) {
  return {
    ...row,
    id: firstValue(row, ['id']),
    order_part_id: firstValue(row, ['order_part_id', 'orderPartId']),
    part_no: firstValue(row, ['part_no', 'partNo']),
    part_name: firstValue(row, ['part_name', 'partName']),
    status: firstValue(row, ['status'], 'pending'),
    progress_pct: firstValue(row, ['progress_pct', 'progressPct'], 0),
    remark: firstValue(row, ['remark']),
    reported_at: firstValue(row, ['reported_at', 'reportedAt']),
  }
}

function normalizeProgressGroup(row = {}) {
  const parts = Array.isArray(row.parts) ? row.parts.map(normalizePart) : []
  const totalParts = Number(firstValue(row, ['total_parts', 'totalParts'], parts.length)) || 0
  const completedParts = Number(firstValue(row, ['completed_parts', 'completedParts'], parts.filter((part) => part.status === 'completed').length)) || 0
  const overallPct = firstValue(row, ['overall_pct', 'overallPct'], totalParts > 0
    ? Math.round(parts.reduce((sum, part) => sum + progressPercent(part.progress_pct), 0) / totalParts)
    : 0)
  return {
    ...row,
    order_id: firstValue(row, ['order_id', 'orderId', 'id']),
    order_no: firstValue(row, ['order_no', 'orderNo']),
    project_id: firstValue(row, ['project_id', 'projectId']),
    project_name: firstValue(row, ['project_name', 'projectName']),
    project_no: firstValue(row, ['project_no', 'projectNo']),
    stage: firstValue(row, ['stage']),
    total_parts: totalParts,
    completed_parts: completedParts,
    overall_pct: overallPct,
    parts,
  }
}

function orderKey(item = {}) {
  return String(item.order_id || item.id || item.order_no || '')
}

function partKey(part = {}) {
  return String(part.order_part_id || part.id || part.part_no || '')
}

function previewParts(item = {}) {
  return (item.parts || []).slice(0, 3)
}

function stageCount(stage) {
  if (!stage) return allRows.value.length
  return allRows.value.filter((item) => item.stage === stage).length
}

function stageClass(stage) {
  if (stage === 'delivered') return 'stage-pill success'
  if (stage === 'producing') return 'stage-pill primary'
  if (stage === 'shipping') return 'stage-pill warning'
  return 'stage-pill muted'
}

function partStatusClass(status) {
  if (status === 'completed') return 'part-status done'
  if (status === 'pending') return 'part-status pending'
  return 'part-status active'
}

function completePaging(list = []) {
  displayRows.value = list
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(list, true)
    return
  }
  paging.value?.complete?.(list)
}

async function queryRows() {
  if (!initialized.value) {
    completePaging([])
    return
  }
  if (loading.value) return
  loading.value = true
  try {
    const query = {}
    const text = keyword.value.trim()
    if (text) query.q = text
    const res = await entrustProductionApi.list(query)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载生产进度失败')
      paging.value?.completeByError?.('加载失败')
      loading.value = false
      return
    }
    allRows.value = (Array.isArray(res.data) ? res.data : []).map(normalizeProgressGroup)
    loaded.value = true
    completePaging(filteredRows.value)
  } catch (error) {
    loaded.value = true
    toast.showErrorToast(error?.message || '加载生产进度失败')
    paging.value?.completeByError?.('加载失败')
  }
  loading.value = false
}

function reload() {
  paging.value?.reload?.()
}

function handleSearch() {
  reload()
}

function resetSearch() {
  keyword.value = ''
  activeStage.value = ''
  reload()
}

function selectStage(stage) {
  if (activeStage.value === stage) return
  activeStage.value = stage
  completePaging(filteredRows.value)
}

function openDetail(item) {
  Object.keys(current).forEach((key) => delete current[key])
  Object.assign(current, item)
  detailPopup.value?.open()
}

function closeDetail() {
  detailPopup.value?.close()
}

onLoad(async () => {
  const passed = await authGuard(ACCESS_PERMISSIONS)
  if (!passed) return
  initialized.value = true
  nextTick(reload)
})

onShow(() => {
  if (!initialized.value) return
  if (!firstShowHandled.value) {
    firstShowHandled.value = true
    return
  }
  reload()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#f4f7fb; }
.page-paging { height:100%; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card, .progress-card, .empty-card { background:#fff; border:2rpx solid #e6ebf2; border-radius:16rpx; box-shadow:0 10rpx 26rpx rgba(15,23,42,.06); }
.summary-card { display:flex; align-items:center; justify-content:space-between; gap:20rpx; padding:24rpx; }
.summary-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.25; font-weight:800; color:#162033; }
.page-subtitle, .section-tip, .order-subtitle, .part-subtitle, .empty-desc, .popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { flex-shrink:0; width:100rpx; height:100rpx; border-radius:18rpx; background:#eef4ff; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.summary-badge text:first-child { font-size:34rpx; line-height:1; font-weight:800; color:#2563eb; }
.summary-badge text:last-child { margin-top:6rpx; font-size:21rpx; color:#2563eb; font-weight:700; }
.overview-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12rpx; margin-top:16rpx; }
.overview-item { padding:18rpx; border-radius:14rpx; background:#fff; border:2rpx solid #e6ebf2; }
.overview-value { display:block; font-size:31rpx; font-weight:800; color:#162033; }
.overview-label { display:block; margin-top:6rpx; font-size:22rpx; color:#64748b; }
.query-toolbar { margin-top:18rpx; display:flex; align-items:center; gap:12rpx; }
.search-bar { flex:1; min-width:0; padding:0 !important; }
.search-bar :deep(.uni-searchbar) { padding:0 !important; }
.primary-btn,.ghost-btn { height:70rpx; border-radius:16rpx; display:flex; align-items:center; justify-content:center; font-size:24rpx; font-weight:900; box-sizing:border-box; margin:0; padding:0; }
.primary-btn { background:#2563eb; color:#fff; }
.ghost-btn { background:#fff; color:#334155; border:2rpx solid #dbe5f1; }
.query-btn { width:104rpx; flex-shrink:0; }
.stage-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.stage-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.stage-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.stage-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.stage-tab text:first-child { display:block; max-width:160rpx; font-size:25rpx; font-weight:900; line-height:1; color:inherit; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.tab-count { min-width:32rpx; height:32rpx; margin-left:10rpx; padding:0 8rpx; border-radius:16rpx; background:#f1f5f9; color:#64748b; font-size:20rpx; font-weight:900; line-height:32rpx; text-align:center; box-sizing:border-box; }
.stage-tab.active .tab-count { background:rgba(255,255,255,.22); color:#fff; }
.list-head { margin-top:20rpx; }
.section-title { display:block; font-size:31rpx; line-height:1.2; font-weight:800; color:#0f172a; }
.progress-list { padding:10rpx 24rpx 44rpx; }
.progress-card { padding:22rpx; margin-top:16rpx; }
.order-head, .progress-head, .part-row, .popup-head, .section-row { display:flex; align-items:center; }
.order-head, .progress-head, .popup-head, .section-row { justify-content:space-between; gap:16rpx; }
.order-main, .part-main, .popup-title-wrap { flex:1; min-width:0; }
.order-title, .part-title, .popup-title { display:block; font-size:28rpx; line-height:1.35; font-weight:800; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.stage-pill { flex-shrink:0; padding:8rpx 14rpx; border-radius:999rpx; font-size:22rpx; font-weight:800; }
.stage-pill.primary { background:#eef4ff; color:#2563eb; }
.stage-pill.warning { background:#fff7ed; color:#d97706; }
.stage-pill.success { background:#ecfdf5; color:#16a34a; }
.stage-pill.muted { background:#f1f5f9; color:#64748b; }
.progress-head { margin-top:18rpx; font-size:23rpx; color:#64748b; font-weight:800; }
.progress-track { height:14rpx; margin-top:12rpx; border-radius:999rpx; background:#e2e8f0; overflow:hidden; }
.progress-track.slim { height:10rpx; margin-top:14rpx; }
.progress-fill { height:100%; border-radius:999rpx; background:#2f7df6; }
.progress-fill.done { background:#16a34a; }
.part-preview { margin-top:18rpx; }
.part-row { justify-content:space-between; gap:16rpx; padding:14rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #edf2f7; }
.part-row + .part-row { margin-top:12rpx; }
.part-side { flex-shrink:0; text-align:right; }
.part-status { display:block; font-size:22rpx; font-weight:800; }
.part-status.active { color:#2563eb; }
.part-status.pending { color:#94a3b8; }
.part-status.done { color:#16a34a; }
.part-pct { display:block; margin-top:6rpx; font-size:22rpx; color:#64748b; font-weight:800; }
.more-line { margin-top:12rpx; padding:14rpx; border-radius:14rpx; background:#eef4ff; color:#2563eb; text-align:center; font-size:23rpx; font-weight:800; }
.empty-card { min-height:300rpx; margin:16rpx 24rpx 0; padding:22rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.empty-title { margin-top:14rpx; font-size:28rpx; font-weight:800; color:#334155; }
.popup-panel { padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); max-height:90vh; border-radius:28rpx 28rpx 0 0; background:#fff; }
.popup-close { flex-shrink:0; width:60rpx; height:60rpx; min-height:0; padding:0; margin:0; border:none; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.detail-scroll { max-height:72vh; margin-top:22rpx; }
.detail-summary { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.detail-item { min-width:0; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; }
.detail-item text:first-child { display:block; font-size:22rpx; color:#94a3b8; }
.detail-item text:last-child { display:block; margin-top:7rpx; font-size:25rpx; color:#334155; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-section { margin-top:22rpx; }
.section-label { font-size:28rpx; font-weight:800; color:#162033; }
.section-count { font-size:23rpx; color:#94a3b8; }
.detail-part-card { padding:18rpx; margin-top:14rpx; border-radius:14rpx; background:#fff; border:2rpx solid #e6ebf2; }
.part-meta { display:flex; flex-direction:column; gap:8rpx; margin-top:14rpx; }
.part-meta text { font-size:22rpx; color:#64748b; }
button::after { border:none; }

/* #ifdef APP-PLUS */
.summary-card, .order-head, .progress-head, .part-row, .popup-head, .section-row { gap:0; }
.summary-card > * + *, .order-head > * + *, .progress-head > * + *, .part-row > * + *, .popup-head > * + *, .section-row > * + * { margin-left:12rpx; }
.overview-grid, .detail-summary { gap:0; }
.overview-grid > *:not(:nth-child(3n + 1)) { margin-left:12rpx; }
.detail-summary > *:not(:nth-child(2n + 1)) { margin-left:12rpx; }
.detail-summary > *:nth-child(n + 3) { margin-top:12rpx; }
.part-meta { gap:0; }
.part-meta > * + * { margin-top:8rpx; }
/* #endif */

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
