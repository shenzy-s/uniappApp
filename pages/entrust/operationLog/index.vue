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
      loading-more-no-more-text="没有更多操作日志"
      loading-more-default-text="上拉加载更多"
      @query="queryRows"
    >
      <template #top>
        <view class="top-panel">
          <view class="summary-card">
            <view class="summary-main">
              <text class="page-title">操作日志</text>
              <text class="page-subtitle">同步电脑端委外管理操作日志，查看工单流转、发货收货、进度上报和异常处理记录</text>
            </view>
            <view class="summary-badge">
              <text>{{ total || rows.length }}</text>
              <text>条</text>
            </view>
          </view>

          <view class="query-toolbar">
            <uni-search-bar v-model="keyword" class="search-bar" radius="18" placeholder="搜索工单号/描述/操作人" cancel-button="none" bg-color="#ffffff" @confirm="handleSearch" @clear="handleSearch" />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2563eb' : '#64748b'" />
              <text>筛选</text>
            </button>
          </view>

          <scroll-view scroll-x class="status-tabs" :show-scrollbar="false">
            <view class="status-tabs-inner">
              <view v-for="item in actionTabs" :key="item.value" :class="queryForm.action === item.value ? 'status-tab active' : 'status-tab'" @click="selectAction(item.value)">
                <text>{{ item.text }}</text>
              </view>
            </view>
          </scroll-view>

          <view class="list-head">
            <view>
              <text class="section-title">日志列表</text>
              <text class="section-tip">{{ listTipText }}</text>
            </view>
          </view>
        </view>
      </template>

      <view v-if="showEmpty" class="empty-card">
        <uni-icons type="list" size="34" color="#94a3b8" />
        <text class="empty-title">暂无操作日志</text>
        <text class="empty-desc">请调整搜索或筛选条件后重试</text>
      </view>

      <view v-else class="log-list">
        <view v-for="(item, index) in rows" :key="rowKey(item, index)" class="log-card" @click="openDetail(item)">
          <view class="card-head">
            <view :class="['action-icon', actionClass(item.action)]">
              <text>{{ actionShort(item.action) }}</text>
            </view>
            <view class="card-main">
              <text class="card-title">{{ displayText(item.orderNo, '未关联工单') }}</text>
              <text class="card-subtitle">{{ targetTypeText(item.targetType) }} · {{ dateTimeText(item.createdAt) }}</text>
            </view>
            <view :class="['action-pill', actionClass(item.action)]">
              <text>{{ actionText(item.action) }}</text>
            </view>
          </view>

          <text class="log-detail">{{ displayText(formatDetail(item.detail), '暂无操作描述') }}</text>

          <view class="info-grid">
            <view class="info-item">
              <text class="info-label">操作人</text>
              <text class="info-value">{{ operatorText(item) }}</text>
            </view>
            <view class="info-item">
              <text class="info-label">目标ID</text>
              <text class="info-value">{{ displayText(item.targetId) }}</text>
            </view>
          </view>

          <view v-if="item.changeBefore || item.changeAfter" class="change-box">
            <text class="change-label">变更</text>
            <text class="change-text">{{ displayText(item.changeBefore) }} -> {{ displayText(item.changeAfter) }}</text>
          </view>

          <view class="card-foot">
            <text class="foot-text">点击查看日志详情</text>
            <button class="ghost-btn mini-btn" @click.stop="openDetail(item)">详情</button>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选操作日志</text>
            <text class="popup-subtitle">按操作类型和工单ID快速定位记录</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">操作类型</text>
          <uni-data-checkbox v-model="queryForm.action" mode="button" :localdata="actionOptions" selected-color="#2563eb" />
        </view>
        <view class="field-block">
          <text class="label">工单ID</text>
          <uni-easyinput v-model="queryForm.orderId" type="number" placeholder="请输入工单ID" :input-border="false" :styles="inputStyles" />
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
          <view>
            <text class="popup-title">{{ displayText(current.orderNo, '日志详情') }}</text>
            <text class="popup-subtitle">{{ actionText(current.action) }} · {{ dateTimeText(current.createdAt) }}</text>
          </view>
          <button class="popup-close" @click="closeDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>操作类型</text><text>{{ actionText(current.action) }}</text></view>
            <view class="detail-item"><text>目标类型</text><text>{{ targetTypeText(current.targetType) }}</text></view>
            <view class="detail-item"><text>工单号</text><text>{{ displayText(current.orderNo) }}</text></view>
            <view class="detail-item"><text>工单ID</text><text>{{ displayText(current.orderId) }}</text></view>
            <view class="detail-item"><text>目标ID</text><text>{{ displayText(current.targetId) }}</text></view>
            <view class="detail-item"><text>操作人</text><text>{{ operatorText(current) }}</text></view>
            <view class="detail-item wide"><text>操作时间</text><text>{{ dateTimeText(current.createdAt) }}</text></view>
          </view>
          <view class="detail-section">
            <text class="section-label">操作描述</text>
            <text class="detail-text">{{ displayText(formatDetail(current.detail), '暂无操作描述') }}</text>
          </view>
          <view class="detail-section">
            <text class="section-label">变更内容</text>
            <text class="detail-text">{{ changeDetailText(current) }}</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { entrustLogApi } from '../api/entrust/log'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'

const ACCESS_PERMISSIONS = ['entrust:log:list']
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
const current = reactive({})
const queryForm = reactive({ action: '', orderId: '' })

const inputStyles = { backgroundColor: '#f8fafc', borderRadius: '18rpx', color: '#0f172a' }
const actionOptions = [
  { text: '全部', value: '' },
  { text: '接单', value: 'accept' },
  { text: '拒绝', value: 'reject' },
  { text: '发货', value: 'ship' },
  { text: '收货', value: 'receive' },
  { text: '上报进度', value: 'report_progress' },
  { text: '新建异常', value: 'create_exception' },
  { text: '处理异常', value: 'resolve_exception' },
  { text: '改阶段', value: 'change_stage' },
]
const actionTabs = actionOptions
const listTipText = computed(() => `共 ${total.value || rows.value.length} 条操作日志`)
const showEmpty = computed(() => loaded.value && !rows.value.length)

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function displayText(value, fallback = '-') {
  return trimText(value) || fallback
}

function buildParams(pageNo, pageSize) {
  const word = trimText(keyword.value)
  const params = {
    page_num: pageNo,
    page_size: pageSize,
    action: queryForm.action,
    order_id: queryForm.orderId,
  }
  if (/^\d+$/.test(word) && !params.order_id) params.order_id = word
  return params
}

async function queryRows(pageNo, pageSize) {
  if (!initialized.value) {
    completePaging([])
    return
  }
  try {
    const res = await entrustLogApi.list(buildParams(pageNo, pageSize))
    const list = normalizeRows(res)
    const filtered = applyClientSearch(list)
    total.value = Number(res.total ?? res.data?.total ?? filtered.length)
    rows.value = pageNo === 1 ? filtered : rows.value.concat(filtered)
    loaded.value = true
    completePaging(filtered, list.length < pageSize)
  } catch (error) {
    loaded.value = true
    toast.showErrorToast(error?.message || '加载委外操作日志失败')
    paging.value?.completeByError?.('加载失败')
  }
}

function normalizeRows(res = {}) {
  const list = Array.isArray(res.rows) ? res.rows : Array.isArray(res.data?.rows) ? res.data.rows : Array.isArray(res.data) ? res.data : []
  return list.map(normalizeRow)
}

function normalizeRow(row = {}) {
  return {
    id: row.id,
    orderId: row.order_id ?? row.orderId,
    orderNo: row.order_no ?? row.orderNo,
    targetType: row.target_type ?? row.targetType,
    targetId: row.target_id ?? row.targetId,
    action: row.action,
    detail: row.detail,
    changeBefore: row.change_before ?? row.changeBefore,
    changeAfter: row.change_after ?? row.changeAfter,
    operatorId: row.operator_id ?? row.operatorId,
    operatorName: row.operator_name ?? row.operatorName,
    createdAt: row.created_at ?? row.createdAt,
  }
}

function applyClientSearch(list = []) {
  const word = trimText(keyword.value).toLowerCase()
  if (!word || /^\d+$/.test(word)) return list
  return list.filter((item) => {
    const haystack = [item.orderNo, item.detail, item.operatorName, item.action, item.targetType].map(trimText).join('|').toLowerCase()
    return haystack.includes(word)
  })
}

function completePaging(list = [], noMore = false) {
  if (paging.value?.completeByNoMore) {
    paging.value.completeByNoMore(list, noMore)
    return
  }
  paging.value?.complete?.(list)
}

function reload() {
  loaded.value = false
  paging.value?.reload?.()
}

function handleSearch() {
  reload()
}

function selectAction(action) {
  if (queryForm.action === action) return
  queryForm.action = action
  reload()
}

function openFilter() {
  filterVisible.value = true
  filterPopup.value?.open()
}

function closeFilter() {
  filterPopup.value?.close()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event.show)
}

function resetFilter() {
  queryForm.action = ''
  queryForm.orderId = ''
  keyword.value = ''
  closeFilter()
  reload()
}

function confirmFilter() {
  closeFilter()
  reload()
}

function openDetail(row) {
  Object.keys(current).forEach((key) => delete current[key])
  Object.assign(current, row)
  detailPopup.value?.open()
}

function closeDetail() {
  detailPopup.value?.close()
}

function rowKey(item = {}, index = 0) {
  return String(item.id || `${item.orderId || 'log'}-${item.createdAt || index}`)
}

function actionText(value) {
  return ({
    accept: '接单',
    reject: '拒绝',
    ship: '发货',
    receive: '收货',
    report_progress: '上报进度',
    create_exception: '新建异常',
    resolve_exception: '处理异常',
    change_stage: '改阶段',
  })[value] || displayText(value)
}

function actionShort(value) {
  return ({
    accept: '接',
    reject: '拒',
    ship: '发',
    receive: '收',
    report_progress: '进',
    create_exception: '异',
    resolve_exception: '处',
    change_stage: '改',
  })[value] || '记'
}

function actionClass(value) {
  if (['accept', 'receive', 'resolve_exception'].includes(value)) return 'success'
  if (['reject', 'create_exception'].includes(value)) return 'danger'
  if (['ship', 'report_progress'].includes(value)) return 'warning'
  if (value === 'change_stage') return 'muted'
  return 'primary'
}

function targetTypeText(value) {
  return ({
    order: '工单',
    part: '零件',
    shipment: '发货单',
    exception: '异常',
    progress: '进度',
  })[value] || displayText(value)
}

function operatorText(row = {}) {
  return row.operatorName || (row.operatorId ? `ID:${row.operatorId}` : '-')
}

function dateTimeText(value) {
  const text = trimText(value).replace('T', ' ')
  return text ? text.slice(0, 19) : '-'
}

function formatDetail(value) {
  return displayText(value, '').replace(/\b(pending|in_progress|completed)\b/g, (match) => ({
    pending: '待开始',
    in_progress: '进行中',
    completed: '已完成',
  })[match] || match)
}

function changeDetailText(row = {}) {
  if (!row.changeBefore && !row.changeAfter) return '暂无变更内容'
  return `${displayText(row.changeBefore)} -> ${displayText(row.changeAfter)}`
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
.top-panel { padding:20rpx 24rpx 10rpx; box-sizing:border-box; }
.summary-card, .log-card, .empty-card { background:#fff; border:2rpx solid #e6ebf2; border-radius:16rpx; box-shadow:0 10rpx 26rpx rgba(15,23,42,.06); }
.summary-card { min-height:166rpx; padding:24rpx; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.summary-main, .card-main { flex:1; min-width:0; }
.page-title { display:block; font-size:38rpx; line-height:1.25; font-weight:900; color:#162033; }
.page-subtitle, .section-tip, .card-subtitle, .empty-desc, .popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
.summary-badge { flex-shrink:0; width:112rpx; height:112rpx; margin-left:20rpx; border-radius:20rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.summary-badge text:first-child { font-size:34rpx; line-height:1; font-weight:900; color:#2563eb; }
.summary-badge text:last-child { margin-top:6rpx; font-size:21rpx; color:#2563eb; font-weight:800; }
.query-toolbar { display:flex; align-items:center; margin-top:18rpx; }
.search-bar { flex:1; min-width:0; }
.filter-btn { flex-shrink:0; height:76rpx; min-height:0; margin:0 0 0 14rpx; padding:0 20rpx; border-radius:16rpx; background:#fff; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.filter-btn.active { background:#eff6ff; border-color:#93c5fd; }
.filter-btn text { margin-left:6rpx; font-size:25rpx; font-weight:900; color:#334155; }
.filter-btn.active text { color:#2563eb; }
.status-tabs { width:100%; margin-top:18rpx; white-space:nowrap; }
.status-tabs-inner { display:inline-flex; align-items:center; min-width:100%; padding:2rpx 0; box-sizing:border-box; }
.status-tab { min-width:120rpx; height:62rpx; margin-right:12rpx; padding:0 20rpx; border-radius:31rpx; background:#fff; border:2rpx solid #dbe5f1; color:#334155; display:flex; align-items:center; justify-content:center; box-sizing:border-box; flex-shrink:0; }
.status-tab.active { color:#fff; border-color:#2563eb; background:#2563eb; box-shadow:0 10rpx 22rpx rgba(37,99,235,.22); }
.status-tab text { font-size:25rpx; font-weight:900; line-height:1; color:inherit; }
.list-head { margin-top:20rpx; }
.section-title { display:block; font-size:31rpx; line-height:1.2; font-weight:900; color:#0f172a; }
.log-list { padding:10rpx 24rpx 140rpx; }
.log-card { padding:22rpx; margin-top:16rpx; box-sizing:border-box; }
.card-head, .card-foot, .filter-actions, .popup-head { display:flex; align-items:center; justify-content:space-between; }
.action-icon { width:58rpx; height:58rpx; margin-right:16rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.action-icon text { font-size:25rpx; font-weight:900; }
.action-icon.primary, .action-pill.primary { background:#eff6ff; color:#2563eb; border-color:#bfdbfe; }
.action-icon.success, .action-pill.success { background:#ecfdf5; color:#16a34a; border-color:#bbf7d0; }
.action-icon.warning, .action-pill.warning { background:#fff7ed; color:#d97706; border-color:#fed7aa; }
.action-icon.danger, .action-pill.danger { background:#fff1f0; color:#dc2626; border-color:#fecaca; }
.action-icon.muted, .action-pill.muted { background:#f8fafc; color:#64748b; border-color:#e2e8f0; }
.card-title, .popup-title { display:block; font-size:29rpx; line-height:1.35; font-weight:900; color:#162033; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.action-pill { flex-shrink:0; min-width:86rpx; height:48rpx; margin-left:12rpx; padding:0 14rpx; border-radius:24rpx; border:2rpx solid; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.action-pill text { font-size:22rpx; font-weight:900; }
.log-detail { display:block; margin-top:16rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; font-size:24rpx; line-height:1.45; color:#334155; word-break:break-all; }
.info-grid, .detail-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; margin-top:14rpx; }
.info-item, .detail-item { min-width:0; padding:16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #e6ebf2; box-sizing:border-box; }
.info-label, .detail-item text:first-child { display:block; font-size:21rpx; color:#64748b; }
.info-value, .detail-item text:last-child { display:block; margin-top:8rpx; font-size:24rpx; color:#334155; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.change-box { margin-top:14rpx; padding:16rpx; border-radius:14rpx; background:#fff7ed; border:2rpx solid #fed7aa; }
.change-label { display:block; font-size:21rpx; color:#d97706; font-weight:900; }
.change-text { display:block; margin-top:8rpx; color:#7c2d12; font-size:23rpx; line-height:1.45; word-break:break-all; }
.card-foot { gap:14rpx; margin-top:18rpx; }
.foot-text { flex:1; min-width:0; font-size:22rpx; color:#94a3b8; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mini-btn, .action-btn { height:58rpx; min-height:0; margin:0; border:none; border-radius:12rpx; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.mini-btn { padding:0 18rpx; }
.ghost-btn { background:#fff; color:#334155; border:2rpx solid #dbe3ee; }
.primary-btn { background:#2563eb; color:#fff; }
.empty-card { min-height:300rpx; margin:16rpx 24rpx 0; padding:22rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; box-sizing:border-box; }
.empty-title { margin-top:14rpx; font-size:28rpx; font-weight:900; color:#334155; }
.page-bottom-space { height:140rpx; }
.popup-panel { padding:28rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); max-height:90vh; border-radius:28rpx 28rpx 0 0; background:#fff; box-sizing:border-box; }
.popup-head { gap:16rpx; align-items:flex-start; }
.popup-close { flex-shrink:0; width:60rpx; height:60rpx; min-height:0; padding:0; margin:0; border:none; border-radius:999rpx; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:22rpx; }
.label { display:block; margin-bottom:10rpx; font-size:24rpx; color:#334155; font-weight:900; }
.filter-actions { gap:12rpx; margin-top:24rpx; }
.action-btn { flex:1; }
.detail-panel { max-height:92vh; }
.detail-scroll { max-height:72vh; margin-top:22rpx; }
.detail-item.wide { grid-column:1 / span 2; }
.detail-section { margin-top:22rpx; }
.section-label { display:block; font-size:28rpx; font-weight:900; color:#162033; }
.detail-text { display:block; margin-top:12rpx; padding:16rpx; border-radius:14rpx; background:#f8fafc; font-size:24rpx; line-height:1.5; color:#334155; word-break:break-all; }
button::after { border:none; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
