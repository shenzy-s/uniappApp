<template>
  <view class="page">
    <z-paging
      ref="pagingRef"
      v-model="orderList"
      :auto="false"
      :default-page-size="pageSize"
      :fixed="true"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :hide-empty-view="listLoading"
      empty-view-text="暂无排产工单"
      empty-view-reload-text="请调整筛选条件后重试"
      @query="queryList"
    >
      <view class="top-space">
          <view class="hero-card">
            <view>
              <view class="hero-title">排产管理工作台</view>
              <view class="hero-desc">同步排产端仪表盘工作台，查看工序任务、工单进度与执行操作</view>
            </view>
            <view class="hero-count">
              <text class="hero-count__num">{{ totalCount }}</text>
              <text class="hero-count__unit">单</text>
            </view>
          </view>

          <view class="range-tabs">
            <view
              v-for="item in rangeOptions"
              :key="item.value"
              :class="['range-tab', { active: timeRange === item.value }]"
              @tap="changeTimeRange(item.value)"
            >
              {{ item.label }}
            </view>
          </view>

          <view class="section-head">
            <view>
              <view class="section-title">工序任务</view>
              <view class="section-sub">包含未开始生产任务</view>
            </view>
            <view class="mini-action" @tap="toggleProcessCards">
              {{ showAllProcess ? '收起' : '展开' }}
            </view>
          </view>

          <view class="process-grid">
            <view v-for="card in visibleProcessCards" :key="card.code" class="process-card">
              <view class="process-top">
                <view class="process-name">{{ card.label }}</view>
                <view class="process-code">{{ card.code }}</view>
              </view>
              <view class="process-num">{{ card.taskCount }}</view>
              <view class="process-meta">生产任务数</view>
              <view class="process-stat">
                <text>计划 {{ card.planCount }}</text>
                <text>{{ card.percent }}%</text>
              </view>
              <view class="progress-line">
                <view class="progress-fill" :style="{ width: `${card.percent}%`, background: card.barColor }" />
              </view>
            </view>
          </view>

          <view class="list-header">
            <view>
              <view class="section-title">工单进度报表</view>
              <view class="section-sub">共 {{ totalCount }} 条结果</view>
            </view>
          </view>

          <scroll-view scroll-x class="filter-scroll" :show-scrollbar="false">
            <view class="filter-row">
              <view
                v-for="tab in orderTabs"
                :key="tab.value"
                :class="['filter-chip', { active: orderFilter === tab.value }]"
                @tap="changeOrderFilter(tab.value)"
              >
                {{ tab.label }}
              </view>
            </view>
          </scroll-view>
      </view>

      <view v-if="listLoading" class="list-loading">
        <view class="loading-dot"></view>
        <text>加载中...</text>
      </view>

      <view v-if="!listLoading" class="order-card" v-for="item in orderList" :key="item.key">
        <view class="order-main">
          <view class="order-icon">{{ item.processShort }}</view>
          <view class="order-title-wrap">
            <view class="order-title">{{ item.title }}</view>
            <view class="order-sub">{{ item.subtitle }}</view>
          </view>
          <view :class="['status-pill', item.statusClass]">{{ item.statusText }}</view>
        </view>

        <view class="metric-grid">
          <view class="metric-cell active">
            <view class="metric-value">{{ item.processLabel }}</view>
            <view class="metric-label">工序</view>
          </view>
          <view class="metric-cell">
            <view class="metric-value">{{ item.resource }}</view>
            <view class="metric-label">设备</view>
          </view>
          <view class="metric-cell">
            <view class="metric-value">{{ item.worker }}</view>
            <view class="metric-label">人员</view>
          </view>
        </view>

        <view class="info-grid">
          <view>
            <view class="info-label">项目</view>
            <view class="info-value">{{ item.project }}</view>
          </view>
          <view>
            <view class="info-label">模具</view>
            <view class="info-value">{{ item.mold }}</view>
          </view>
          <view>
            <view class="info-label">零件</view>
            <view class="info-value">{{ item.part }}</view>
          </view>
          <view>
            <view class="info-label">计划数量</view>
            <view class="info-value">{{ item.quantity }}</view>
          </view>
        </view>

        <view class="time-line">
          <view>计划：{{ item.planTime }}</view>
          <view>实际：{{ item.actualTime }}</view>
        </view>

        <view class="card-actions">
          <button class="action-btn" size="mini" @tap="openDetail(item.raw)">详情</button>
          <button
            v-for="action in item.actions"
            :key="action.value"
            class="action-btn primary"
            size="mini"
            :disabled="action.loading"
            @tap="handleAction(item.raw, action.value)"
          >
            {{ action.label }}
          </button>
        </view>
      </view>
      <view class="list-bottom-space"></view>
    </z-paging>

    <uni-popup ref="detailPopupRef" type="bottom" background-color="#fff">
      <view class="detail-sheet">
        <view class="sheet-head">
          <view class="sheet-title">工单详情</view>
          <uni-icons type="closeempty" size="22" color="#64748b" @tap="closeDetail" />
        </view>
        <view v-if="detailRecord" class="detail-body">
          <view v-for="row in detailRows" :key="row.label" class="detail-row">
            <text class="detail-label">{{ row.label }}</text>
            <text class="detail-value">{{ row.value }}</text>
          </view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script>
import { computed, nextTick, onMounted, ref } from 'vue'
import { onPullDownRefresh, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { schedulingWorkbenchApi } from '../../../api/scheduling/workbench'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const PROCESS_DEFS = [
  { code: 'S', label: 'CNC开粗', barColor: '#22c55e' },
  { code: 'Z', label: '钻床', barColor: '#14b8a6' },
  { code: 'QC', label: '质检', barColor: '#3b82f6' },
  { code: 'DG', label: '攻牙', barColor: '#f97316' },
  { code: 'PTR', label: '普通热处理', barColor: '#f59e0b' },
  { code: 'M', label: '大水磨', barColor: '#16a34a' },
  { code: 'WC', label: '快丝', barColor: '#ef4444' },
  { code: 'ZKR', label: '真空热处理', barColor: '#8b5cf6' },
  { code: 'SS', label: 'CNC精铣', barColor: '#22c55e' },
  { code: 'WE', label: '慢丝', barColor: '#0d9488' },
  { code: 'CM', label: '粗磨', barColor: '#2563eb' },
  { code: 'JM', label: '精磨', barColor: '#2563eb' },
  { code: 'YM', label: '小磨床', barColor: '#0891b2' },
  { code: 'WZ', label: '中丝', barColor: '#dc2626' },
  { code: 'EDM', label: '放电加工', barColor: '#ea580c' },
  { code: 'DK', label: '雕刻', barColor: '#7c3aed' },
]

const ORDER_TABS = [
  { label: '全部', value: 'all' },
  { label: '未开始', value: 'not_started' },
  { label: '执行中', value: 'running' },
  { label: '零件委外', value: 'part_outsourced' },
  { label: '工序委外', value: 'process_outsourced' },
  { label: '委外中', value: 'outsourced' },
  { label: '可完成', value: 'finishable' },
  { label: '已完成', value: 'completed' },
  { label: '3天到期', value: 'due_3d' },
  { label: '超期未完', value: 'overdue' },
  { label: '今日完成', value: 'today_done' },
  { label: '本月完成', value: 'month_done' },
]

const ACTION_LABELS = {
  start: '开始',
  sendback: '派回',
  finish: '完成',
  cancel: '取消',
  pause: '暂停',
}

function pick(record, keys, fallback = '-') {
  for (const key of keys) {
    const value = record?.[key]
    if (value !== undefined && value !== null && value !== '') return value
  }
  return fallback
}

function formatText(value, fallback = '-') {
  if (value === undefined || value === null || value === '') return fallback
  return String(value)
}

function formatTime(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 16)
}

function normalizeStatus(value) {
  return String(value || '').trim().toLowerCase()
}

function getOrderStatusState(record) {
  const dbStatus = normalizeStatus(record?.db_status)
  const businessStatus = normalizeStatus(record?.business_status || record?.status)
  if (businessStatus === 'completed' || businessStatus === 'closed') {
    return { dbStatus, businessStatus, displayStatus: businessStatus }
  }
  if (!businessStatus && (dbStatus === 'completed' || dbStatus === 'closed')) {
    return { dbStatus, businessStatus, displayStatus: dbStatus }
  }
  if (record?.is_outsourced) {
    return { dbStatus, businessStatus, displayStatus: 'outsourced' }
  }
  return { dbStatus, businessStatus, displayStatus: businessStatus || dbStatus || 'pending' }
}

function isOrderDone(record) {
  const { dbStatus, businessStatus, displayStatus } = getOrderStatusState(record)
  return [dbStatus, businessStatus, displayStatus].some((status) => ['completed', 'closed'].includes(status))
}

function canOrderAction(record, action) {
  const { dbStatus, businessStatus } = getOrderStatusState(record)
  if (isOrderDone(record)) return false
  if (record?.is_outsourced) {
    return action === 'finish'
      && record?.is_last_outsource_process
      && !['completed', 'closed'].includes(dbStatus)
      && !['completed', 'closed'].includes(businessStatus)
  }
  if (record?.start_blocked && action === 'start') return false
  if (action === 'start') {
    return ['proposed', 'approved'].includes(dbStatus)
      || (dbStatus === 'confirmed' && businessStatus === 'scheduled')
      || ['paused', 'sendback', 'canceled'].includes(businessStatus)
  }
  if (action === 'sendback') return ['approved', 'confirmed'].includes(dbStatus) || ['running', 'paused'].includes(businessStatus)
  if (action === 'finish') return ['running', 'paused'].includes(businessStatus)
  if (action === 'cancel') return ['proposed', 'approved', 'confirmed'].includes(dbStatus) || ['running', 'paused', 'sendback'].includes(businessStatus)
  if (action === 'pause') return businessStatus === 'running'
  return false
}

function statusText(record) {
  const status = getOrderStatusState(record).displayStatus
  const map = {
    proposed: '待排',
    approved: '已审核',
    confirmed: '已确认',
    scheduled: '待开始',
    running: '执行中',
    paused: '暂停',
    sendback: '派回',
    canceled: '取消',
    completed: '完成',
    closed: '关闭',
    outsourced: '委外',
    pending: '待处理',
  }
  return map[status] || formatText(status)
}

function statusClass(record) {
  const status = getOrderStatusState(record).displayStatus
  if (['completed', 'closed'].includes(status)) return 'success'
  if (['running'].includes(status)) return 'primary'
  if (['outsourced', 'paused', 'sendback'].includes(status)) return 'warning'
  if (['canceled'].includes(status)) return 'danger'
  return 'default'
}

function normalizeRows(data) {
  const raw = data?.rows || data?.results || data?.list || data?.data?.rows || data?.data?.results || []
  return Array.isArray(raw) ? raw : []
}

export default {
  setup() {
    const toast = useToast()
    const pagingRef = ref(null)
    const detailPopupRef = ref(null)
    const orderList = ref([])
    const overview = ref({ process_cards: {} })
    const totalCount = ref(0)
    const timeRange = ref('today')
    const orderFilter = ref('all')
    const showAllProcess = ref(false)
    const detailRecord = ref(null)
    const actionLoading = ref({})
    const listLoading = ref(false)
    const pageSize = 10
    let initialized = false

    const rangeOptions = [
      { label: '今天', value: 'today' },
      { label: '昨天', value: 'yesterday' },
      { label: '本月', value: 'month' },
    ]

    const orderTabs = ORDER_TABS

    const processCards = computed(() => {
      const source = overview.value?.process_cards || {}
      const usedKeys = new Set()
      const cards = PROCESS_DEFS.map((item) => {
        const data = source[item.code] || {}
        usedKeys.add(item.code)
        const taskCount = Number(data.taskCount || data.task_count || data.count || 0)
        const planCount = Number(data.planCount || data.plan_count || data.plan || 0)
        const percent = Number(data.percent || data.progress || 0)
        return { ...item, taskCount, planCount, percent: Math.max(0, Math.min(100, percent)) }
      })
      Object.keys(source).forEach((key, index) => {
        if (usedKeys.has(key)) return
        const data = source[key] || {}
        const taskCount = Number(data.taskCount || data.task_count || data.count || 0)
        const planCount = Number(data.planCount || data.plan_count || data.plan || 0)
        const percent = Number(data.percent || data.progress || 0)
        cards.push({
          code: key,
          label: key,
          barColor: ['#3b82f6', '#8b5cf6', '#f97316', '#14b8a6'][index % 4],
          taskCount,
          planCount,
          percent: Math.max(0, Math.min(100, percent)),
        })
      })
      const active = cards.filter((item) => item.taskCount > 0)
      const inactive = cards.filter((item) => item.taskCount <= 0)
      return [...active, ...inactive]
    })

    const visibleProcessCards = computed(() => (
      showAllProcess.value ? processCards.value : processCards.value.slice(0, 6)
    ))

    const detailRows = computed(() => {
      const row = detailRecord.value || {}
      return [
        { label: '工单编号', value: formatText(pick(row, ['gongdan_id', 'reference', 'order_no'])) },
        { label: '项目编号', value: formatText(pick(row, ['project_code', 'project_no'])) },
        { label: '模具编号', value: formatText(pick(row, ['mold_code', 'mold_no'])) },
        { label: '零件编号', value: formatText(pick(row, ['part_code', 'item', 'item_code'])) },
        { label: '工序', value: formatText(pick(row, ['process_label', 'operation', 'process'])) },
        { label: '设备', value: formatText(pick(row, ['resource_id', 'resource', 'machine'])) },
        { label: '人员', value: formatText(pick(row, ['assigned_worker_display', 'worker', 'operator'])) },
        { label: '状态', value: statusText(row) },
        { label: '计划开始', value: formatTime(pick(row, ['startdate', 'plan_start', 'planned_start'], '')) },
        { label: '计划结束', value: formatTime(pick(row, ['enddate', 'plan_end', 'planned_end'], '')) },
        { label: '实际开始', value: formatTime(pick(row, ['actual_start'], '')) },
        { label: '实际结束', value: formatTime(pick(row, ['actual_end'], '')) },
      ]
    })

    function normalizeOrder(row, index) {
      const reference = pick(row, ['reference', 'gongdan_id', 'order_no', 'id'], index)
      const processLabel = formatText(pick(row, ['process_label', 'operation', 'process']))
      const actions = Object.keys(ACTION_LABELS)
        .filter((action) => canOrderAction(row, action))
        .map((action) => ({
          value: action,
          label: ACTION_LABELS[action],
          loading: actionLoading.value[reference] === action,
        }))

      return {
        key: `${reference}-${index}`,
        raw: row,
        title: formatText(pick(row, ['gongdan_id', 'reference', 'order_no'])),
        subtitle: `${formatText(pick(row, ['project_code', 'project_no']))} · ${formatText(pick(row, ['mold_code', 'mold_no']))}`,
        processShort: processLabel.slice(0, 1) || '工',
        processLabel,
        resource: formatText(pick(row, ['resource_id', 'resource', 'machine'])),
        worker: formatText(pick(row, ['assigned_worker_display', 'worker', 'operator'])),
        project: formatText(pick(row, ['project_code', 'project_no'])),
        mold: formatText(pick(row, ['mold_code', 'mold_no'])),
        part: formatText(pick(row, ['part_code', 'item', 'item_code'])),
        quantity: formatText(pick(row, ['quantity', 'qty'], 0)),
        planTime: `${formatTime(pick(row, ['startdate', 'plan_start', 'planned_start'], ''))} ~ ${formatTime(pick(row, ['enddate', 'plan_end', 'planned_end'], ''))}`,
        actualTime: `${formatTime(pick(row, ['actual_start'], ''))} ~ ${formatTime(pick(row, ['actual_end'], ''))}`,
        statusText: statusText(row),
        statusClass: statusClass(row),
        actions,
      }
    }

    async function loadOverview() {
      const res = await schedulingWorkbenchApi.overview()
      if (res.code === API_CODE_SUCCESS) {
        overview.value = res.data || { process_cards: {} }
      }
    }

    async function queryList(pageNo, pageSizeValue) {
      await loadOverview()
      const res = await schedulingWorkbenchApi.orders({
        filter: orderFilter.value,
        period_type: timeRange.value,
        page: pageNo,
        page_size: pageSizeValue || pageSize,
      })
      if (res.code !== API_CODE_SUCCESS) {
        toast.error(res.msg || '加载排产工单失败')
        pagingRef.value?.complete(false)
        return
      }
      const rows = normalizeRows(res.data).map(normalizeOrder)
      totalCount.value = Number(res.data?.total || rows.length || 0)
      if (pagingRef.value?.completeByTotal) {
        pagingRef.value.completeByTotal(rows, totalCount.value)
      } else {
        pagingRef.value?.complete(rows)
      }
    }

    function reload() {
      nextTick(() => pagingRef.value?.reload())
    }

    async function refreshCurrentList() {
      listLoading.value = true
      try {
        await loadOverview()
        const res = await schedulingWorkbenchApi.orders({
          filter: orderFilter.value,
          period_type: timeRange.value,
          page: 1,
          page_size: pageSize,
        })
        if (res.code !== API_CODE_SUCCESS) {
          toast.error(res.msg || '加载排产工单失败')
          return
        }
        const rows = normalizeRows(res.data).map(normalizeOrder)
        totalCount.value = Number(res.data?.total || rows.length || 0)
        orderList.value = rows
      } finally {
        listLoading.value = false
      }
    }

    function changeTimeRange(value) {
      if (timeRange.value === value) return
      timeRange.value = value
      refreshCurrentList()
    }

    function changeOrderFilter(value) {
      if (orderFilter.value === value) return
      orderFilter.value = value
      refreshCurrentList()
    }

    function toggleProcessCards() {
      showAllProcess.value = !showAllProcess.value
    }

    function openDetail(record) {
      detailRecord.value = record
      detailPopupRef.value?.open()
    }

    function closeDetail() {
      detailPopupRef.value?.close()
    }

    async function handleAction(record, action) {
      const reference = pick(record, ['reference', 'gongdan_id', 'order_no'], '')
      if (!reference || !canOrderAction(record, action)) return
      actionLoading.value = { ...actionLoading.value, [reference]: action }
      const res = await schedulingWorkbenchApi.orderAction({ reference, action })
      actionLoading.value = { ...actionLoading.value, [reference]: '' }
      if (res.code !== API_CODE_SUCCESS) {
        toast.error(res.msg || '工单操作失败')
        return
      }
      toast.success(res.data?.message || `${ACTION_LABELS[action]}成功`)
      reload()
    }

    function start() {
      if (initialized) return
      if (!authGuard()) return
      initialized = true
      reload()
    }

    onMounted(start)

    onShow(start)

    onPullDownRefresh(async () => {
      reload()
      setTimeout(() => uni.stopPullDownRefresh(), 300)
    })

    return {
      pagingRef,
      detailPopupRef,
      orderList,
      totalCount,
      timeRange,
      rangeOptions,
      orderFilter,
      orderTabs,
      showAllProcess,
      listLoading,
      visibleProcessCards,
      pageSize,
      detailRecord,
      detailRows,
      queryList,
      changeTimeRange,
      changeOrderFilter,
      toggleProcessCards,
      openDetail,
      closeDetail,
      handleAction,
    }
  },
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f3f7fc;
}

.top-space {
  padding: 24rpx;
  padding-bottom: 8rpx;
}

.hero-card,
.order-card,
.detail-sheet {
  border: 1rpx solid #d9e4f2;
  border-radius: 16rpx;
  background: #fff;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.04);
}

.hero-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  padding: 26rpx;
}

.hero-title,
.section-title,
.order-title,
.sheet-title {
  color: #0f172a;
  font-weight: 800;
}

.hero-title {
  font-size: 38rpx;
}

.hero-desc,
.section-sub,
.order-sub,
.info-label,
.metric-label,
.time-line {
  color: #64748b;
}

.hero-desc {
  margin-top: 12rpx;
  font-size: 26rpx;
  line-height: 1.55;
}

.hero-count {
  min-width: 112rpx;
  padding: 16rpx 12rpx;
  border-radius: 16rpx;
  background: #eef6ff;
  text-align: center;
}

.hero-count__num {
  display: block;
  color: #2563eb;
  font-size: 38rpx;
  font-weight: 900;
}

.hero-count__unit {
  color: #2563eb;
  font-size: 22rpx;
  font-weight: 700;
}

.range-tabs {
  display: flex;
  gap: 8rpx;
  margin-top: 22rpx;
  padding: 8rpx;
  border-radius: 999rpx;
  background: #e2e8f0;
}

.range-tab {
  flex: 1;
  height: 56rpx;
  border-radius: 999rpx;
  color: #475569;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 56rpx;
  text-align: center;
}

.range-tab.active {
  background: #fff;
  color: #2563eb;
  box-shadow: 0 6rpx 16rpx rgba(37, 99, 235, 0.14);
}

.section-head,
.list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 26rpx;
}

.section-title {
  font-size: 34rpx;
}

.section-sub {
  margin-top: 8rpx;
  font-size: 24rpx;
}

.mini-action {
  padding: 8rpx 20rpx;
  border-radius: 999rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 24rpx;
  font-weight: 700;
}

.process-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16rpx;
  margin-top: 18rpx;
}

.process-card {
  min-width: 0;
  padding: 20rpx;
  border: 1rpx solid #dbe6f3;
  border-radius: 14rpx;
  background: #fff;
}

.process-top,
.process-stat,
.order-main,
.card-actions,
.sheet-head {
  display: flex;
  align-items: center;
}

.process-top,
.process-stat,
.sheet-head {
  justify-content: space-between;
}

.process-name {
  color: #0f172a;
  font-size: 25rpx;
  font-weight: 800;
}

.process-code {
  color: #94a3b8;
  font-size: 22rpx;
}

.process-num {
  margin-top: 18rpx;
  color: #0f172a;
  font-size: 42rpx;
  font-weight: 900;
}

.process-meta,
.process-stat {
  color: #64748b;
  font-size: 22rpx;
}

.process-stat {
  margin-top: 16rpx;
}

.progress-line {
  height: 8rpx;
  margin-top: 10rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: #e2e8f0;
}

.progress-fill {
  height: 100%;
  border-radius: 999rpx;
}

.filter-scroll {
  margin-top: 18rpx;
  white-space: nowrap;
}

.filter-row {
  display: inline-flex;
  gap: 14rpx;
  min-width: 100%;
}

.filter-chip {
  flex-shrink: 0;
  height: 54rpx;
  padding: 0 24rpx;
  border: 1rpx solid #d6e3f3;
  border-radius: 999rpx;
  background: #fff;
  color: #334155;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 54rpx;
}

.filter-chip.active {
  border-color: #2563eb;
  background: #2563eb;
  color: #fff;
}

.order-card {
  margin: 16rpx 24rpx;
  padding: 22rpx;
}

.order-main {
  gap: 18rpx;
}

.order-icon {
  width: 58rpx;
  height: 58rpx;
  border-radius: 14rpx;
  background: #eef2ff;
  color: #4f46e5;
  font-size: 28rpx;
  font-weight: 900;
  line-height: 58rpx;
  text-align: center;
}

.order-title-wrap {
  min-width: 0;
  flex: 1;
}

.order-title {
  overflow: hidden;
  font-size: 30rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-sub {
  margin-top: 6rpx;
  overflow: hidden;
  font-size: 23rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.status-pill {
  flex-shrink: 0;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  font-size: 22rpx;
  font-weight: 800;
}

.status-pill.default {
  background: #f1f5f9;
  color: #475569;
}

.status-pill.primary {
  background: #dbeafe;
  color: #2563eb;
}

.status-pill.success {
  background: #dcfce7;
  color: #16a34a;
}

.status-pill.warning {
  background: #fff7ed;
  color: #ea580c;
}

.status-pill.danger {
  background: #fee2e2;
  color: #dc2626;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 20rpx;
}

.metric-cell {
  min-width: 0;
  padding: 16rpx;
  border: 1rpx solid #e2e8f0;
  border-radius: 12rpx;
  background: #f8fafc;
}

.metric-cell.active {
  border-color: #bfdbfe;
  background: #eff6ff;
}

.metric-value {
  overflow: hidden;
  color: #0f172a;
  font-size: 26rpx;
  font-weight: 800;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.metric-label {
  margin-top: 8rpx;
  font-size: 22rpx;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18rpx 24rpx;
  margin-top: 22rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid #e2e8f0;
}

.info-label {
  font-size: 22rpx;
  font-weight: 700;
}

.info-value {
  margin-top: 8rpx;
  overflow: hidden;
  color: #0f172a;
  font-size: 25rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.time-line {
  margin-top: 18rpx;
  padding: 14rpx;
  border-radius: 12rpx;
  background: #f8fafc;
  font-size: 22rpx;
  line-height: 1.6;
}

.card-actions {
  justify-content: flex-end;
  gap: 12rpx;
  margin-top: 18rpx;
}

.action-btn {
  height: 56rpx;
  margin: 0;
  padding: 0 22rpx;
  border: 1rpx solid #d6e3f3;
  border-radius: 999rpx;
  background: #fff;
  color: #0f172a;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 54rpx;
}

.action-btn.primary {
  border-color: #bfdbfe;
  background: #eff6ff;
  color: #2563eb;
}

.list-loading {
  display: flex;
  min-height: 260rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 12rpx;
  margin: 16rpx 24rpx;
  padding: 40rpx 0;
  border: 1rpx solid #d9e4f2;
  border-radius: 16rpx;
  background: #fff;
  color: #64748b;
  font-size: 24rpx;
  font-weight: 700;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.04);
}

.loading-dot {
  width: 36rpx;
  height: 36rpx;
  border: 5rpx solid rgba(37, 99, 235, 0.16);
  border-top-color: #2563eb;
  border-radius: 50%;
  animation: loading-spin 0.8s linear infinite;
}

@keyframes loading-spin {
  to {
    transform: rotate(360deg);
  }
}

.detail-sheet {
  max-height: 72vh;
  padding: 26rpx;
  border-radius: 28rpx 28rpx 0 0;
}

.sheet-title {
  font-size: 34rpx;
}

.detail-body {
  margin-top: 20rpx;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
  padding: 18rpx 0;
  border-bottom: 1rpx solid #edf2f7;
}

.detail-label {
  flex-shrink: 0;
  color: #64748b;
  font-size: 25rpx;
}

.detail-value {
  min-width: 0;
  color: #0f172a;
  font-size: 25rpx;
  text-align: right;
  word-break: break-all;
}

.list-bottom-space {
  height: 40rpx;
}

</style>
