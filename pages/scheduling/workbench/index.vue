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
      @scrollTopChange="handlePagingScroll"
    >
      <view class="top-space">
          <view class="toolbar-card">
            <view class="toolbar-left">
              <view class="title-row">
                <view class="section-title">工序任务</view>
                <view class="outsource-chip" @tap="changeOrderFilter('all')">委外</view>
              </view>
              <view class="section-sub">包含未开始生产任务</view>
            </view>
            <view class="toolbar-actions">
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
              <view class="mini-action" @tap="refreshCurrentList">刷新</view>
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
          <view class="expand-toggle" @tap="toggleProcessCards">
            {{ showAllProcess ? '收起' : '展开更多' }}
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

      <view v-if="!listLoading" class="order-table-card">
        <scroll-view scroll-x class="order-table-scroll" :show-scrollbar="true">
          <view class="order-table">
            <view class="table-row table-head-row">
              <text class="table-cell no">序号</text>
              <text class="table-cell work-order">工单编号</text>
              <text class="table-cell project">项目编号</text>
              <text class="table-cell mold">模具编号</text>
              <text class="table-cell part">零件编号</text>
              <text class="table-cell process">工序</text>
              <text class="table-cell face">面别明细</text>
              <text class="table-cell device">设备</text>
              <text class="table-cell worker">对应人员</text>
              <text class="table-cell time">计划开始</text>
              <text class="table-cell time">计划结束</text>
              <text class="table-cell time">实际开始时间</text>
              <text class="table-cell time">实际结束时间</text>
              <text class="table-cell unit">单位</text>
              <text class="table-cell outsourced">是否委外</text>
              <text class="table-cell status">状态</text>
              <text class="table-cell qty">计划数</text>
              <text class="table-cell action">操作</text>
            </view>
            <view v-for="item in orderList" :key="item.key" class="table-row" @tap="openDetail(item.raw)">
              <text class="table-cell no">{{ item.seq }}</text>
              <view class="table-cell work-order work-order-cell">
                <text class="link-text">{{ item.title }}</text>
                <text v-if="item.referenceMeta" class="reference-meta">{{ item.referenceMeta }}</text>
                <text v-if="item.isOverdue" class="overdue-tag">逾期</text>
              </view>
              <text class="table-cell project">{{ item.project }}</text>
              <text class="table-cell mold">{{ item.mold }}</text>
              <text class="table-cell part">{{ item.part }}</text>
              <text class="table-cell process">{{ item.processLabel }}</text>
              <text class="table-cell face">{{ item.faceDetail }}</text>
              <text class="table-cell device">{{ item.resource }}</text>
              <text class="table-cell worker">{{ item.worker }}</text>
              <text class="table-cell time">{{ item.planStart }}</text>
              <text class="table-cell time">{{ item.planEnd }}</text>
              <text class="table-cell time">{{ item.actualStart }}</text>
              <text class="table-cell time">{{ item.actualEnd }}</text>
              <text class="table-cell unit">{{ item.unit }}</text>
              <text class="table-cell outsourced">{{ item.outsourcedText }}</text>
              <view class="table-cell status"><text :class="['status-pill', item.statusClass]">{{ item.statusText }}</text></view>
              <text class="table-cell qty">{{ item.quantity }}</text>
              <view class="table-cell action action-buttons">
                <button class="table-action-btn info" hover-class="none" @tap.stop.prevent="openDetail(item.raw)">详情</button>
                <button
                  v-for="action in item.actions"
                  :key="action.value"
                  :class="['table-action-btn', action.danger ? 'danger' : '', action.primary ? 'primary' : '']"
                  :disabled="action.disabled || action.loading"
                  hover-class="none"
                  @tap.stop.prevent="handleAction(item.raw, action.value)"
                >
                  {{ action.loading ? '处理中' : action.label }}
                </button>
              </view>
            </view>
          </view>
        </scroll-view>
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
  { label: '3天内到期', value: 'due_3d' },
  { label: '超期未完工', value: 'overdue' },
  { label: '本月超期完成', value: 'month_overdue_done' },
  { label: '今日完成', value: 'today_done' },
  { label: '本月完成', value: 'month_done' },
]

const ACTION_LABELS = {
  start: '开始',
  sendback: '派回',
  finish: '完成',
  cancel: '取消',
  pause: '暂停',
  outsource: '委外',
}

const ORDER_ACTIONS = ['start', 'sendback', 'finish', 'cancel', 'pause', 'outsource']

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
  const outsourceIntentStatus = normalizeStatus(record?.outsource_intent_status || record?.outsourceIntentStatus)
  const requiresOutsource = Boolean(
    record?.is_outsourced
    || record?.isOutsourced
    || record?.requires_outsource
    || record?.requiresOutsource
    || ['pending', 'ready', 'triggering', 'triggered'].includes(outsourceIntentStatus)
  )
  if (businessStatus === 'completed' || businessStatus === 'closed') {
    return { dbStatus, businessStatus, displayStatus: businessStatus }
  }
  if (!businessStatus && (dbStatus === 'completed' || dbStatus === 'closed')) {
    return { dbStatus, businessStatus, displayStatus: dbStatus }
  }
  if (dbStatus === 'paused') {
    return { dbStatus, businessStatus: 'paused', displayStatus: 'paused' }
  }
  if (requiresOutsource) {
    if (record?.outsource_started || record?.outsourceStarted || outsourceIntentStatus === 'triggered') {
      return { dbStatus, businessStatus, displayStatus: businessStatus === 'outsource_completed' ? businessStatus : 'outsource_in_progress' }
    }
    return { dbStatus, businessStatus, displayStatus: 'outsource_pending' }
  }
  return { dbStatus, businessStatus, displayStatus: businessStatus || dbStatus || 'pending' }
}

function isOrderDone(record) {
  const { dbStatus, businessStatus, displayStatus } = getOrderStatusState(record)
  return [dbStatus, businessStatus, displayStatus].some((status) => ['completed', 'closed'].includes(status))
}

function canOrderAction(record, action) {
  if (record?.read_only || record?.readOnly || record?.is_history || record?.isHistory) return false
  if (action === 'outsource') return canOutsourceAction(record)
  const { dbStatus, businessStatus } = getOrderStatusState(record)
  if (isOrderDone(record)) return false
  if (record?.is_outsourced || record?.isOutsourced || record?.requires_outsource || record?.requiresOutsource) return false
  if (record?.start_blocked && action === 'start') return false
  if (action === 'start') {
    return ['proposed', 'pending', 'open', 'approved', 'scheduled'].includes(dbStatus)
      || (dbStatus === 'confirmed' && businessStatus === 'scheduled')
      || dbStatus === 'paused'
      || ['paused', 'sendback'].includes(businessStatus)
  }
  if (action === 'sendback') return ['approved', 'confirmed'].includes(dbStatus) || ['running', 'paused'].includes(businessStatus)
  if (action === 'finish') return ['running', 'paused'].includes(businessStatus)
  if (action === 'cancel') {
    return !record?.cancel_blocked_by_started_face
      && !record?.cancelBlockedByStartedFace
      && record?.actual_start == null
      && record?.actualStart == null
      && record?.actual_end == null
      && record?.actualEnd == null
      && Number(record?.quantity_completed || record?.quantityCompleted || 0) <= 0
      && ['approved', 'scheduled'].includes(dbStatus)
  }
  if (action === 'pause') return businessStatus === 'running'
  return false
}

function canOutsourceAction(record) {
  if (isOrderDone(record)) return false
  return Boolean(record?.reference || record?.gongdan_id || record?.order_no)
    && !record?.part_outsource_active
    && !record?.partOutsourceActive
    && !record?.outsource_blocked_by_started_face
    && !record?.outsourceBlockedByStartedFace
    && !record?.is_outsourced
    && !record?.isOutsourced
    && !record?.requires_outsource
    && !record?.requiresOutsource
}

function getStartActionText(record) {
  const { dbStatus, businessStatus, displayStatus } = getOrderStatusState(record)
  return [dbStatus, businessStatus, displayStatus].includes('paused') ? '继续' : '开始'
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
    outsource_pending: '待委外',
    outsource_in_progress: '委外中',
    outsource_completed: '委外完成',
    outsource_failed: '委外失败',
    pending: '待处理',
  }
  return map[status] || formatText(status)
}

function statusClass(record) {
  const status = getOrderStatusState(record).displayStatus
  if (['completed', 'closed'].includes(status)) return 'success'
  if (['running'].includes(status)) return 'primary'
  if (['outsourced', 'outsource_pending', 'outsource_in_progress', 'paused', 'sendback'].includes(status)) return 'warning'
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
    const pagingScrollTop = ref(0)
    const pageSize = 10
    let initialized = false

    const rangeOptions = [
      { label: '今天', value: 'today' },
      { label: '昨天', value: 'yesterday' },
      { label: '本月', value: 'month' },
    ]

    const orderTabs = ORDER_TABS

    const processCards = computed(() => {
      const source = overview.value?.process_cards
        || overview.value?.processCards
        || overview.value?.data?.process_cards
        || overview.value?.data?.processCards
        || {}
      const cards = PROCESS_DEFS.map((item) => {
        const data = source[item.code] || {}
        const taskCount = Number(data.taskCount || data.task_count || data.count || 0)
        const planCount = Number(data.planCount || data.plan_count || data.plan || 0)
        const percent = Number(data.percent || data.progress || 0)
        return { ...item, taskCount, planCount, percent: Math.max(0, Math.min(100, percent)) }
      })
      const visibleCards = cards.filter((item) => item.code !== 'QC')
      const active = visibleCards.filter((item) => item.taskCount > 0)
      const inactive = visibleCards.filter((item) => item.taskCount <= 0)
      return [...active, ...inactive]
    })

    const visibleProcessCards = computed(() => (
      showAllProcess.value ? processCards.value : processCards.value.slice(0, 10)
    ))

    const detailRows = computed(() => {
      const row = detailRecord.value || {}
      return [
        { label: '工单编号', value: formatText(pick(row, ['gongdan_id', 'reference', 'order_no'])) },
        { label: '工序任务编号', value: formatText(pick(row, ['reference', 'action_reference'])) },
        { label: '项目编号', value: formatText(pick(row, ['project_code', 'project_no'])) },
        { label: '模具编号', value: formatText(pick(row, ['mold_code', 'mold_no'])) },
        { label: '零件编号', value: formatText(pick(row, ['part_code', 'item', 'item_code'])) },
        { label: '工序', value: formatText(pick(row, ['process_label', 'operation', 'process'])) },
        { label: '工序顺序', value: formatText(pick(row, ['process_sequence'])) },
        { label: '面别明细', value: formatText(pick(row, ['face_detail', 'face_name'])) },
        { label: '设备', value: formatText(pick(row, ['resource_id', 'resource', 'machine'])) },
        { label: '人员', value: formatText(pick(row, ['assigned_worker_display', 'worker', 'operator'])) },
        { label: '人员数量', value: formatText(pick(row, ['assigned_worker_count'], 0)) },
        { label: '单位', value: formatText(pick(row, ['unit'], '件')) },
        { label: '计划数', value: formatText(pick(row, ['quantity', 'qty'], 0)) },
        { label: '是否委外', value: row.is_outsourced ? '是' : '否' },
        { label: '委外类型', value: formatText(pick(row, ['outsource_label', 'outsource_mode'])) },
        { label: '委外单号', value: formatText(pick(row, ['outsource_id'])) },
        { label: '状态', value: statusText(row) },
        { label: '业务状态', value: formatText(pick(row, ['business_status'])) },
        { label: '数据库状态', value: formatText(pick(row, ['db_status'])) },
        { label: '是否逾期', value: row.is_overdue ? '是' : '否' },
        { label: '订单到达时间', value: formatTime(pick(row, ['order_arrival_time'], '')) },
        { label: '计划开始', value: formatTime(pick(row, ['startdate', 'plan_start', 'planned_start'], '')) },
        { label: '计划结束', value: formatTime(pick(row, ['enddate', 'plan_end', 'planned_end'], '')) },
        { label: '实际开始', value: formatTime(pick(row, ['actual_start'], '')) },
        { label: '实际结束', value: formatTime(pick(row, ['actual_end'], '')) },
        { label: '质检状态', value: formatText(pick(row, ['quality_status'])) },
        { label: '质检结果', value: formatText(pick(row, ['quality_result_text'])) },
        { label: '质检备注', value: formatText(pick(row, ['quality_remark'])) },
        { label: '开始限制', value: row.start_blocked ? formatText(row.start_block_reason, '是') : '否' },
      ]
    })

    function normalizeOrder(row, index) {
      const reference = pick(row, ['reference', 'gongdan_id', 'order_no', 'id'], index)
      const processLabel = formatText(pick(row, ['process_label', 'operation', 'process']))
      const rowLoading = actionLoading.value[reference]
      const actions = ORDER_ACTIONS.map((action) => ({
        value: action,
        label: action === 'start' ? getStartActionText(row) : ACTION_LABELS[action],
        loading: rowLoading === action,
        disabled: Boolean(rowLoading) || !canOrderAction(row, action),
        primary: action === 'start',
        danger: action === 'outsource',
      }))

      return {
        key: `${reference}-${index}`,
        seq: Number(row.seq || index + 1),
        raw: row,
        title: formatText(pick(row, ['gongdan_id', 'reference', 'order_no'])),
        referenceMeta: row.reference && row.reference !== row.gongdan_id ? formatText(row.reference) : '',
        isOverdue: Boolean(row.is_overdue),
        subtitle: `${formatText(pick(row, ['project_code', 'project_no']))} · ${formatText(pick(row, ['mold_code', 'mold_no']))}`,
        processShort: processLabel.slice(0, 1) || '工',
        processLabel,
        faceDetail: formatText(pick(row, ['face_detail', 'faceDetail', 'face', 'face_name', 'faceName'])),
        resource: formatText(pick(row, ['resource_id', 'resource', 'machine', 'scheduled_resource', 'scheduledResource'])),
        worker: formatText(pick(row, ['assigned_worker_display', 'worker', 'operator', 'operator_name', 'operatorName'])),
        project: formatText(pick(row, ['project_code', 'project_no'])),
        mold: formatText(pick(row, ['mold_code', 'mold_no'])),
        part: formatText(pick(row, ['part_code', 'item', 'item_code'])),
        quantity: formatText(pick(row, ['quantity', 'qty'], 0)),
        unit: formatText(pick(row, ['unit'], '件')),
        outsourcedText: row?.is_outsourced || row?.isOutsourced ? '是' : '否',
        planStart: formatTime(pick(row, ['startdate', 'startTime', 'start_time', 'plan_start', 'planned_start'], '')),
        planEnd: formatTime(pick(row, ['enddate', 'endTime', 'end_time', 'plan_end', 'planned_end'], '')),
        actualStart: formatTime(pick(row, ['actual_start', 'actualStart'], '')),
        actualEnd: formatTime(pick(row, ['actual_end', 'actualEnd'], '')),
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
      if (pageNo === 1) listLoading.value = true
      try {
        await loadOverview()
        const res = await schedulingWorkbenchApi.orders({
          filter: orderFilter.value,
          period_type: timeRange.value,
          page: pageNo,
          page_size: pageSizeValue || pageSize,
        })
        if (res.code !== API_CODE_SUCCESS) {
          toast.showErrorToast(res.msg || '加载排产工单失败')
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
      } finally {
        listLoading.value = false
      }
    }

    function reload() {
      nextTick(() => pagingRef.value?.reload())
    }

    function handlePagingScroll(scrollTop) {
      pagingScrollTop.value = Number(scrollTop || 0)
    }

    function restorePagingScroll(scrollTop) {
      const top = Number(scrollTop || 0)
      nextTick(() => {
        setTimeout(() => {
          if (pagingRef.value?.scrollToY) {
            pagingRef.value.scrollToY(top, 0, false)
            return
          }
          if (pagingRef.value?.updateScrollViewScrollTop) {
            pagingRef.value.updateScrollViewScrollTop(top, false)
            return
          }
          uni.pageScrollTo({ scrollTop: top, duration: 0 })
        }, 80)
      })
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
          toast.showErrorToast(res.msg || '加载排产工单失败')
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
      reload()
    }

    function changeOrderFilter(value) {
      if (orderFilter.value === value) return
      orderFilter.value = value
      reload()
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
      if (action === 'outsource') {
        toast.showToast('请在排产人员AI对话中使用“批量委外”处理工序委外')
        return
      }
      const currentScrollTop = pagingScrollTop.value
      actionLoading.value = { ...actionLoading.value, [reference]: action }
      const res = await schedulingWorkbenchApi.orderAction({ reference, action })
      actionLoading.value = { ...actionLoading.value, [reference]: '' }
      if (res.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(res.msg || '工单操作失败')
        return
      }
      toast.showSuccessToast(res.data?.message || `${ACTION_LABELS[action]}成功`)
      await refreshCurrentList()
      restorePagingScroll(currentScrollTop)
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
      handlePagingScroll,
      handleAction,
      refreshCurrentList,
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
.toolbar-card,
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

.toolbar-card {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18rpx;
  padding: 24rpx;
}

.toolbar-left {
  min-width: 0;
  flex: 1;
}

.title-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.outsource-chip {
  flex-shrink: 0;
  height: 44rpx;
  padding: 0 18rpx;
  border: 1rpx solid #2563eb;
  border-radius: 8rpx;
  background: #eff6ff;
  color: #2563eb;
  font-size: 24rpx;
  font-weight: 800;
  line-height: 42rpx;
}

.toolbar-actions {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12rpx;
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
  padding: 8rpx;
  border-radius: 999rpx;
  background: #e2e8f0;
}

.range-tab {
  flex-shrink: 0;
  height: 56rpx;
  min-width: 82rpx;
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

.expand-toggle {
  padding: 20rpx 0 4rpx;
  color: #334155;
  font-size: 24rpx;
  text-align: center;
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

.order-table-card {
  margin: 16rpx 24rpx;
  overflow: hidden;
  border: 1rpx solid #d9e4f2;
  border-radius: 16rpx;
  background: #fff;
  box-shadow: 0 8rpx 24rpx rgba(15, 23, 42, 0.04);
}

.order-table-scroll {
  width: 100%;
}

.order-table {
  min-width: 3060rpx;
  background: #fff;
}

.table-row {
  display: flex;
  min-height: 76rpx;
  align-items: center;
  border-bottom: 1rpx solid #e5eaf2;
}

.table-row:last-child {
  border-bottom: 0;
}

.table-head-row {
  min-height: 78rpx;
  background: #f8fafc;
}

.table-cell {
  flex-shrink: 0;
  box-sizing: border-box;
  overflow: hidden;
  padding: 0 14rpx;
  color: #334155;
  font-size: 23rpx;
  line-height: 1.35;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.table-head-row .table-cell {
  color: #0f172a;
  font-weight: 900;
}

.table-cell.no {
  width: 78rpx;
  text-align: center;
}

.table-cell.work-order {
  width: 190rpx;
}

.work-order-cell {
  display: flex;
  min-height: 76rpx;
  align-items: flex-start;
  justify-content: center;
  flex-direction: column;
  white-space: normal;
}

.work-order-cell text {
  display: block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.reference-meta {
  margin-top: 4rpx;
  color: #94a3b8;
  font-size: 19rpx;
}

.overdue-tag {
  margin-top: 4rpx;
  padding: 2rpx 8rpx;
  border: 1rpx solid #fecaca;
  border-radius: 6rpx;
  background: #fef2f2;
  color: #dc2626;
  font-size: 18rpx;
  line-height: 1.3;
}

.table-cell.project {
  width: 140rpx;
}

.table-cell.mold {
  width: 150rpx;
}

.table-cell.part {
  width: 180rpx;
}

.table-cell.process {
  width: 130rpx;
}

.table-cell.face {
  width: 140rpx;
}

.table-cell.device {
  width: 130rpx;
}

.table-cell.worker {
  width: 180rpx;
}

.table-cell.time {
  width: 190rpx;
}

.table-cell.unit {
  width: 80rpx;
  text-align: center;
}

.table-cell.outsourced {
  width: 110rpx;
  text-align: center;
}

.table-cell.status {
  width: 130rpx;
}

.table-cell.qty {
  width: 110rpx;
  text-align: center;
}

.table-cell.action {
  width: 520rpx;
}

.link-text {
  color: #2563eb;
  font-weight: 900;
}

.action-buttons {
  display: flex;
  align-items: center;
  gap: 8rpx;
  flex-wrap: nowrap;
}

.table-action-btn {
  height: 44rpx;
  min-height: 44rpx;
  margin: 0;
  padding: 0 12rpx;
  border: 1rpx solid #dbeafe;
  border-radius: 8rpx;
  background: #fff;
  color: #2563eb;
  font-size: 21rpx;
  line-height: 42rpx;
  font-weight: 900;
  box-sizing: border-box;
  white-space: nowrap;
}

.table-action-btn::after {
  border: 0;
}

.table-action-btn.primary {
  border-color: #bfdbfe;
  background: #eff6ff;
}

.table-action-btn.info {
  color: #475569;
  border-color: #e2e8f0;
  background: #f8fafc;
}

.table-action-btn.danger {
  color: #dc2626;
  border-color: #fecaca;
  background: #fff7f7;
}

.table-action-btn[disabled] {
  color: #94a3b8;
  border-color: #e2e8f0;
  background: #f1f5f9;
  opacity: 0.72;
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
