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
      :default-page-size="10"
      :refresher-enabled="true"
      :show-refresher-when-reload="true"
      :empty-view-text="'暂无符合条件的数据'"
      @query="queryOrders"
    >
      <template #top>
        <view class="top-panel">
          <view class="query-toolbar">
            <uni-search-bar
              v-model="queryParams.keyword"
              class="search-bar"
              radius="18"
              placeholder="工单 / 项目 / 模具 / 零件 / 工序"
              cancel-button="none"
              bg-color="#ffffff"
              @confirm="handleSearch"
              @clear="handleSearch"
            />
            <button :class="filterVisible ? 'filter-btn active' : 'filter-btn'" @click="openFilter">
              <uni-icons type="tune" size="18" :color="filterVisible ? '#2f7df6' : '#64748b'" />
              <text>{{ filterButtonText }}</text>
            </button>
            <button class="preschedule-btn" @click="goPreScheduleReport">
              <uni-icons type="plusempty" size="18" color="#ffffff" />
              <text>选图报工</text>
            </button>
          </view>

          <view class="summary-grid">
            <view class="summary-item">
              <text class="summary-value">{{ summary.workOrders }}</text>
              <text class="summary-label">工单</text>
            </view>
            <view class="summary-item">
              <text class="summary-value">{{ summary.operations }}</text>
              <text class="summary-label">工序</text>
            </view>
            <view class="summary-item">
              <text class="summary-value">{{ summary.running }}</text>
              <text class="summary-label">执行中</text>
            </view>
          </view>
        </view>
      </template>

      <view class="card section-card">
        <view class="section-head">
          <view>
            <text class="section-title">工单进度报表</text>
            <text class="section-tip">{{ summary.molds }} 套模具，{{ summary.operations }} 道工序</text>
          </view>
        </view>

        <view class="option-list">
          <view
            v-for="group in displayRows"
            :key="group.key"
            class="mold-group"
          >
            <view class="mold-group-head" @tap="toggleMoldGroup(group.key)">
              <view class="mold-group-main">
                <view class="mold-group-title-row">
                  <uni-icons :type="isMoldGroupCollapsed(group.key) ? 'down' : 'up'" size="16" color="#2563eb" />
                  <text class="mold-group-title">模具号：{{ group.moldCode }}</text>
                </view>
                <text class="mold-group-tip">{{ group.orderCount }} 张工单 · {{ group.rows.length }} 道工序 · 已完工 {{ group.completedCount }}</text>
              </view>
              <view class="mold-group-actions" @tap.stop>
                <text>交期</text>
                <text>{{ formatDateOnly(group.dueTime) }}</text>
                <view class="mold-action-links">
                  <button :disabled="group.isCompleted" @tap.stop="openMoldDueEditor(group)">更改交期</button>
                  <button @tap.stop="openMoldPreview(group)">预览</button>
                  <button v-if="group.hasOverdue" @tap.stop="openMoldOverdue(group.moldCode)">逾期明细</button>
                </view>
              </view>
            </view>
            <template v-if="!isMoldGroupCollapsed(group.key)">
              <view
                v-for="(item, index) in group.rows"
                :key="orderKey(item, index)"
                :class="isOverdue(item) ? 'option-card overdue' : (isPlanDelayed(item) ? 'option-card delayed' : 'option-card')"
                @click="openOrderDetail(item)"
              >
              <view class="option-head">
                <view class="option-title-block">
                  <text class="option-title">{{ item.gongdanId || item.reference || '-' }}</text>
                  <view class="option-subtitle-row"><text>零件：{{ item.partCode || '-' }}</text><text>工序：{{ item.processName || '-' }}</text><text v-if="isOverdue(item)" class="delay-tag overdue-tag">逾期</text><text v-else-if="isPlanDelayed(item)" class="delay-tag delayed-tag">延期{{ formatDelayDuration(item.planDelayHours) }}</text></view>
                </view>
                <view :class="displayStatusClass(item)">
                  <view class="status-dot"></view>
                  <text>{{ displayStatusText(item) }}</text>
                </view>
              </view>
              <view class="option-meta-grid">
                <view class="option-meta-item"><text class="meta-label">项目编号</text><text class="meta-value">{{ item.projectCode || '-' }}</text></view>
                <view class="option-meta-item"><text class="meta-label">零件编号</text><text class="meta-value">{{ item.partCode || '-' }}</text></view>
                <view class="option-meta-item"><text class="meta-label">工序</text><text class="meta-value">{{ item.processName || '-' }}</text></view>
                <view class="option-meta-item"><text class="meta-label">面别明细</text><text class="meta-value">{{ item.faceDetail || '-' }}</text></view>
                <view class="option-meta-item"><text class="meta-label">设备</text><text class="meta-value">{{ formatEquipment(item) }}</text></view>
                <view class="option-meta-item"><text class="meta-label">共料属性</text><text class="meta-value">{{ item.sharedMaterialLabel }}</text></view>
                <view v-if="formatPlanHours(item) !== '-'" class="option-meta-item"><text class="meta-label">计划工时</text><text class="meta-value">{{ formatPlanHours(item) }}</text></view>
                <view class="option-meta-item"><text class="meta-label">是否委外</text><text class="meta-value">{{ item.isOutsourced ? '是' : '否' }}</text></view>
                <view class="option-meta-item"><text class="meta-label">状态</text><text class="meta-value">{{ displayStatusText(item) }}</text></view>
              </view>
              <view v-if="item.isOutsourced" class="outsource-strip">
                <text class="outsource-strip__tag">委外</text>
                <text class="outsource-strip__text">{{ outsourceSummaryText(item) }}</text>
              </view>
              <view class="inline-action-row" @click.stop>
                <button
                  v-for="action in ROW_ACTIONS"
                  :key="action.type"
                  :disabled="isActionLoading(item)"
                  :aria-disabled="!canOperate || !canRowAction(item, action.type)"
                  :class="[
                    'inline-action-button',
                    action.kind,
                    { 'is-disabled': !canOperate || !canRowAction(item, action.type) }
                  ]"
                  @click.stop="handleRowActionClick(item, action.type)"
                >
                  {{ isActionLoading(item, action.type) ? '处理中' : actionLabel(item, action) }}
                </button>
              </view>
              <view class="option-footer"><text class="option-entry">操作：{{ optionEntryText(item) }}</text><uni-icons type="right" size="18" color="#2f7df6" /></view>
              </view>
            </template>
          </view>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff" @change="onFilterPopupChange">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选工序</text>
            <text class="popup-subtitle">按进度状态和交期快速定位</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">状态筛选</text>
          <uni-data-checkbox
            v-model="activeFilter"
            mode="button"
            :localdata="filterOptions"
            selected-color="#2f7df6"
            @change="onFilterChange"
          />
        </view>
        <view class="field-block">
          <text class="label">模具类型</text>
          <uni-data-checkbox
            v-model="moldBusinessType"
            mode="button"
            :localdata="moldBusinessTypeOptions"
            selected-color="#2f7df6"
          />
        </view>

        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置条件</button>
          <button class="primary-btn action-btn" @click="confirmFilter">确认筛选</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="moldDuePopup" type="center" background-color="transparent" :is-mask-click="!moldDueSaving">
      <view class="mold-popup">
        <view class="mold-popup-head">
          <text>更改模具交期</text>
          <button class="popup-close mold-due-close" :disabled="moldDueSaving" @tap="closeMoldDueEditor"><uni-icons type="closeempty" size="24" color="#64748b" /></button>
        </view>
        <view class="mold-popup-body">
          <view class="mold-form-row"><text>模具号</text><view class="mold-readonly-value">{{ moldDueEditor?.moldCode || '-' }}</view></view>
          <view class="mold-form-row required">
            <text>模具交期</text>
            <picker mode="date" :value="moldDueEditor?.dueDate || todayDateText()" :disabled="moldDueSaving" @change="changeMoldDueDate">
              <view class="mold-date-input"><text>{{ moldDueEditor?.dueDate || '请选择模具交期' }}</text><uni-icons type="calendar" size="17" color="#64748b" /></view>
            </picker>
          </view>
          <view class="mold-popup-hint">确认后立即重排：物料齐套从当前确认时间正排，物料未齐套按新交期倒排预测，并将产能缺口生成委外建议。</view>
        </view>
        <view class="mold-popup-foot"><button :disabled="moldDueSaving" @tap="closeMoldDueEditor">取消</button><button class="primary" :disabled="moldDueSaving || !moldDueEditor?.dueDate" @tap="confirmMoldDueEditor">{{ moldDueSaving ? '重排中...' : '确认并重排' }}</button></view>
      </view>
    </uni-popup>

    <uni-popup ref="moldPreviewPopup" type="bottom" background-color="#ffffff" :safe-area="false">
      <view class="preview-sheet">
        <view class="preview-sheet-head"><view><text>模具排程预览</text><text>{{ moldPreviewGroup?.moldCode || '-' }}</text></view><button class="popup-close preview-close-button" @tap="closeMoldPreview"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view>
        <scroll-view v-if="moldPreviewGroup" scroll-y class="preview-sheet-body">
          <view class="preview-summary">
            <view><text>模具号</text><text>{{ moldPreviewGroup.moldCode }}</text></view>
            <view><text>工单数</text><text>{{ moldPreviewGroup.orderCount }}</text></view>
            <view><text>工序数</text><text>{{ moldPreviewGroup.rows.length }}</text></view>
            <view><text>当前交期</text><text>{{ formatDateTime(moldPreviewGroup.dueTime) }}</text></view>
            <view><text>计划开始</text><text>{{ formatDateTime(moldPreviewGroup.planStart) }}</text></view>
            <view><text>计划结束</text><text>{{ formatDateTime(moldPreviewGroup.planEnd) }}</text></view>
            <view><text>已完成工序</text><text>{{ moldPreviewGroup.completedCount }}</text></view>
            <view><text>已排未开工</text><text>{{ moldPreviewGroup.notStartedCount }}</text></view>
          </view>
          <view class="preview-order-list">
            <view v-for="order in moldPreviewGroup.orderSummaries" :key="order.orderNo" class="preview-order-card">
              <view class="preview-order-head"><view><text>{{ order.orderNo }}</text><text>零件：{{ order.partCode || '-' }}</text></view><text>{{ order.operationCount }} 道工序</text></view>
              <view class="preview-order-grid">
                <view><text>计划开始</text><text>{{ formatDateTime(order.planStart) }}</text></view>
                <view><text>计划结束</text><text>{{ formatDateTime(order.planEnd) }}</text></view>
                <view class="wide"><text>设备</text><text>{{ order.resources }}</text></view>
              </view>
            </view>
          </view>
        </scroll-view>
        <view class="preview-sheet-foot"><button class="primary" @tap="closeMoldPreview">关闭</button></view>
      </view>
    </uni-popup>

    <uni-popup ref="orderDetailPopup" type="bottom" background-color="#ffffff" :safe-area="false">
      <view class="order-detail-sheet">
        <view class="order-detail-sheet-head">
          <view>
            <text>工序详情</text>
            <text>{{ detailOrder?.gongdanId || detailOrder?.reference || '-' }}</text>
          </view>
          <button class="popup-close preview-close-button" @tap="closeOrderDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view v-if="detailOrder" scroll-y class="order-detail-sheet-body">
          <view class="detail-status-row">
            <view>
              <text>{{ detailOrder.partCode || '-' }} / {{ detailOrder.processName || '-' }}</text>
              <text v-if="detailOrder.startBlockReason">{{ detailOrder.startBlockReason }}</text>
            </view>
            <view :class="displayStatusClass(detailOrder)"><view class="status-dot"></view><text>{{ displayStatusText(detailOrder) }}</text></view>
          </view>

          <view class="detail-popup-section">
            <text class="detail-popup-section-title">工序信息</text>
            <view class="detail-popup-grid">
              <view><text>工单编号</text><text>{{ detailOrder.gongdanId || detailOrder.reference || '-' }}</text></view>
              <view><text>项目编号</text><text>{{ detailOrder.projectCode || '-' }}</text></view>
              <view><text>模具编号</text><text>{{ detailOrder.moldCode || '-' }}</text></view>
              <view><text>零件编号</text><text>{{ detailOrder.partCode || '-' }}</text></view>
              <view><text>工序</text><text>{{ detailOrder.processName || '-' }}</text></view>
              <view><text>面别明细</text><text>{{ detailOrder.faceDetail || '-' }}</text></view>
              <view><text>设备</text><text>{{ formatEquipment(detailOrder) }}</text></view>
              <view><text>对应人员</text><text>{{ detailOrder.operator || '-' }}</text></view>
              <view><text>单位</text><text>{{ detailOrder.unit || '-' }}</text></view>
              <view><text>计划数</text><text>{{ formatQuantity(detailOrder.quantity) }}</text></view>
              <view><text>共料属性</text><text>{{ detailOrder.sharedMaterialLabel || '-' }}</text></view>
              <view><text>齐套类型</text><text :class="materialSourceTypeClass(detailOrder)">{{ materialSourceTypeLabel(detailOrder) }}</text></view>
              <view><text>是否委外</text><text>{{ detailOrder.isOutsourced ? '是' : '否' }}</text></view>
              <view><text>计划工时</text><text>{{ formatPlanHours(detailOrder) }}</text></view>
              <view v-if="detailOrder.isOutsourced" class="wide"><text>加工商</text><text>{{ detailOrder.outsourceSupplierName || '加工商未定' }}</text></view>
              <view v-if="detailOrder.isOutsourced"><text>是否接单</text><text>{{ formatOutsourceAcceptance(detailOrder) }}</text></view>
              <view v-if="detailOrder.isOutsourced"><text>预计完成</text><text>{{ formatOutsourceDueDate(detailOrder) }}</text></view>
              <view class="wide"><text>状态</text><text>{{ displayStatusText(detailOrder) }}</text></view>
            </view>
          </view>

          <view class="detail-popup-section">
            <text class="detail-popup-section-title">时间信息</text>
            <view class="detail-popup-grid">
              <view><text>计划开始</text><text>{{ formatDateTime(detailOrder.startTime) }}</text></view>
              <view><text>计划结束</text><text>{{ formatDateTime(detailOrder.endTime) }}</text></view>
              <view><text>实际开始</text><text>{{ formatDateTime(detailOrder.actualStart) }}</text></view>
              <view><text>实际结束</text><text>{{ formatDateTime(detailOrder.actualEnd) }}</text></view>
            </view>
          </view>

          <view class="detail-popup-section">
            <text class="detail-popup-section-title">操作</text>
            <view class="detail-popup-actions">
              <button
                v-for="action in ROW_ACTIONS"
                :key="action.type"
                :disabled="isActionLoading(detailOrder)"
                :aria-disabled="!canOperate || !canRowAction(detailOrder, action.type)"
                :class="['inline-action-button', action.kind, { 'is-disabled': !canOperate || !canRowAction(detailOrder, action.type) }]"
                @tap="handleRowActionClick(detailOrder, action.type)"
              >
                {{ isActionLoading(detailOrder, action.type) ? '处理中' : actionLabel(detailOrder, action) }}
              </button>
            </view>
          </view>
        </scroll-view>
        <view class="order-detail-sheet-foot"><button class="primary" @tap="closeOrderDetail">关闭</button></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { API_CODE_SUCCESS } from './constants/app'
import { workReportApi } from './api/work/workReport'
import { authGuard, hasAnyPermission } from './router/guard'
import { useToast } from './hooks/useToast'
import { formatDate } from './utils/index'

const filterTabs = [
  { label: '全部', value: 'all' },
  { label: '未开始', value: 'not_started' },
  { label: '未来排产工单', value: 'future_scheduled' },
  { label: '执行中', value: 'running' },
  { label: '3天内到期', value: 'due_3d' },
  { label: '逾期未完成', value: 'overdue' },
  { label: '本月逾期完成', value: 'month_overdue_done' },
  { label: '今日完成', value: 'today_done' },
  { label: '本月完成', value: 'month_done' }
]

const toast = useToast()
const ROW_ACTIONS = [
  { type: 'start', label: '开始', kind: 'primary' },
  { type: 'sendback', label: '派回', kind: 'primary' },
  { type: 'complete', label: '完成', kind: 'success' },
  { type: 'cancel', label: '取消', kind: 'muted' },
  { type: 'pause', label: '暂停', kind: 'warning' }
]
const loading = ref(false)
const loaded = ref(false)
const canOperate = ref(false)
const actionLoading = ref({})
const orderRows = ref([])
const displayRows = ref([])
const activeFilter = ref('all')
const moldBusinessType = ref('')
const filterVisible = ref(false)
const paging = ref(null)
const filterPopup = ref(null)
const moldDuePopup = ref(null)
const moldPreviewPopup = ref(null)
const orderDetailPopup = ref(null)
const moldDueSaving = ref(false)
const moldDueEditor = ref(null)
const moldPreviewGroup = ref(null)
const detailOrder = ref(null)
const collapsedMoldKeys = ref(new Set())

const queryParams = reactive({
  keyword: ''
})

const PAGE_SIZE = 10

const filterOptions = filterTabs.map((item) => ({ text: item.label, value: item.value }))
const moldBusinessTypeOptions = [
  { text: '全部', value: '' },
  { text: '新模', value: 'new_mold' },
  { text: '修模改模', value: 'repair_modify' }
]

const filteredRows = computed(() => {
  const now = new Date()
  const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)
  const keyword = normalizeText(queryParams.keyword).toLowerCase()

  return orderRows.value.filter((item) => {
    const state = statusState(item)
    const endDate = toDate(item.endTime)
    const actualEnd = toDate(item.actualEnd)
    const completed = isCompletedStatus(state)

    if (keyword) {
      const haystack = [
        item.reference,
        item.gongdanId,
        item.projectCode,
        item.moldCode,
        item.partCode,
        item.processName,
        item.faceDetail,
        item.scheduledResource,
        item.resourceName,
        item.operator
      ]
      const matched = haystack.some((value) => normalizeText(value).toLowerCase().includes(keyword))
      if (!matched) return false
    }

    switch (activeFilter.value) {
      case 'not_started':
        return ['pending', 'scheduled', 'approved', 'canceled', 'sendback', 'readiness_incomplete', 'nc_not_ready', 'material_not_arrived', 'material_capacity_pending', 'material_not_picked'].includes(state)
      case 'future_scheduled':
        return state === 'future_scheduled' || item.futureScheduled
      case 'running':
        return ['running', 'paused'].includes(state)
      case 'due_3d':
        return Boolean(!completed && endDate && endDate >= now && endDate <= threeDaysLater)
      case 'overdue':
        return Boolean(!completed && endDate && endDate < now)
      case 'month_overdue_done':
        return Boolean(completed && endDate && actualEnd && actualEnd > endDate && isSameMonth(actualEnd, now))
      case 'today_done':
        return Boolean(completed && actualEnd && isSameDay(actualEnd, now))
      case 'month_done':
        return Boolean(completed && actualEnd && isSameMonth(actualEnd, now))
      default:
        return true
    }
  }).sort((left, right) => String(left.gongdanId || '').localeCompare(
    String(right.gongdanId || ''), 'zh-CN', { numeric: true }
  ))
})

const summary = computed(() => ({
  workOrders: new Set(filteredRows.value.map((item) => item.gongdanId || item.reference).filter(Boolean)).size,
  operations: filteredRows.value.length,
  molds: moldGroups.value.length,
  running: filteredRows.value.filter((item) => ['running', 'paused'].includes(statusState(item))).length,
}))

const activeFilterCount = computed(() => {
  let count = 0
  if (normalizeText(queryParams.keyword)) count += 1
  if (activeFilter.value !== 'all') count += 1
  if (moldBusinessType.value) count += 1
  return count
})

const filterButtonText = computed(() => {
  return activeFilterCount.value > 0 ? `筛选(${activeFilterCount.value})` : '筛选'
})

function openFilter() {
  filterVisible.value = true
  if (filterPopup.value) filterPopup.value.open('bottom')
}

function goPreScheduleReport() {
  // 排产前报工：无工单、选图发起，自动匹配新模/修模改模类型
  uni.navigateTo({ url: '/pages/work-report/quick?mode=preschedule' })
}

function closeFilter() {
  filterVisible.value = false
  if (filterPopup.value) filterPopup.value.close()
}

function onFilterPopupChange(event) {
  filterVisible.value = Boolean(event?.show)
}

function onFilterChange(event) {
  const value = event?.detail?.value || activeFilter.value
  changeFilter(value)
}

function resetFilter() {
  queryParams.keyword = ''
  moldBusinessType.value = ''
  changeFilter('all')
  closeFilter()
  refreshList()
}

function confirmFilter() {
  closeFilter()
  refreshList()
}

function normalizeText(value) {
  return String(value ?? '').trim()
}

function normalizeNumber(value, fallback = 0) {
  const numericValue = Number(value)
  return Number.isFinite(numericValue) ? numericValue : fallback
}

function normalizeStatus(value) {
  return normalizeText(value).toLowerCase().replace(/^[|｜\s]+|[|｜\s]+$/g, '').trim()
}

function normalizeProcessName(value) {
  return normalizeText(value).replace(/-U[0-9A-Fa-f]{8}$/, '')
}

function clampProgress(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, normalizeNumber(value, 0)))
}

function safeJsonParse(value) {
  if (typeof value !== 'string') return null
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function resolveFaceDetail(row = {}) {
  const candidates = [
    row.faceDetail,
    row.face_detail,
    row.face,
    row.faceName,
    row.face_name,
    row.faceCode,
    row.face_code,
    row.surface,
    row.surfaceName,
    row.surface_name,
    row.faceDetailName,
    row.face_detail_name
  ]
  const direct = candidates.map((item) => normalizeText(item)).find(Boolean)
  if (direct) return direct

  const planObject =
    row.plan && typeof row.plan === 'object'
      ? row.plan
      : safeJsonParse(row.plan) || safeJsonParse(row.plan_json) || safeJsonParse(row.planJson)
  if (planObject && typeof planObject === 'object') {
    const faceCode = normalizeText(planObject.face_code ?? planObject.faceCode)
    const faceName = normalizeText(planObject.face_name ?? planObject.faceName)
    const merged = [faceCode, faceName].filter(Boolean).join(' ').trim()
    if (merged) return merged
  }
  return ''
}

function statusFromLatestReportType(reportType) {
  const normalized = normalizeStatus(reportType)
  return (
    {
      start: 'running',
      progress: 'running',
      pause: 'paused',
      complete: 'completed',
      quality: 'completed',
      sendback: 'sendback',
      cancel: 'canceled',
      canceled: 'canceled',
      outsource: 'outsourced',
      outsourced: 'outsourced'
    }[normalized] || ''
  )
}

function normalizeOrderRow(row = {}) {
  const latestReportType = normalizeStatus(row.latestReportType ?? row.latest_report_type)
  const outsourceId = normalizeText(row.outsourceId ?? row.outsource_id)
  const rawOperationStatus = normalizeStatus(row.operationStatus ?? row.operation_status ?? row.business_status ?? row.status)
  const rawOutsourceStatus = normalizeStatus(row.outsourceStatus ?? row.outsource_status)
  const isSharedMaterialOrder = Boolean(
    row.isSharedMaterialOrder ?? row.is_shared_material_order ??
    ['shared_board', 'shared_child'].includes(normalizeStatus(row.sharedMaterialType ?? row.shared_material_type))
  )
  const isOutsourced =
    Boolean(row.isOutsourced ?? row.is_outsourced) || Boolean(outsourceId) ||
    ['outsource', 'outsourced'].includes(latestReportType) ||
    ['outsource', 'outsourced', 'outsource_in_progress', 'outsource_completed'].includes(rawOperationStatus) ||
    ['outsource', 'outsourced', 'outsource_in_progress', 'outsource_completed'].includes(rawOutsourceStatus)
  return {
    reference: normalizeText(row.reference ?? row.action_reference),
    gongdanId: normalizeText(row.workOrderNo ?? row.work_order_no ?? row.gongdanId ?? row.gongdan_id),
    projectCode: normalizeText(row.projectCode ?? row.project_code),
    moldCode: normalizeText(row.moldCode ?? row.mold_code),
    partCode: normalizeText(row.partCode ?? row.part_code),
    processName: normalizeProcessName(row.processName ?? row.process_name ?? row.process_label),
    faceDetail: resolveFaceDetail(row),
    unit: normalizeText(row.unit) || '件',
    scheduledResource: normalizeText(row.scheduledResource ?? row.scheduled_resource ?? row.resourceId ?? row.resource_id ?? row.resource),
    resourceName: normalizeText(row.resourceName ?? row.resource_name),
    operator: normalizeText(row.operator ?? row.operatorName ?? row.operator_name),
    operationplanStatus: normalizeStatus(row.operationplanStatus ?? row.operationplan_status ?? row.db_status),
    operationStatus: rawOperationStatus || statusFromLatestReportType(latestReportType),
    latestReportType,
    progress: clampProgress(row.progress, 0, 100),
    quantity: normalizeNumber(row.quantity, 0),
    quantityCompleted: normalizeNumber(row.quantityCompleted ?? row.quantity_completed, 0),
    startTime: row.startTime ?? row.start_time ?? row.startdate ?? null,
    endTime: row.endTime ?? row.end_time ?? row.enddate ?? null,
    dueTime: row.dueTime ?? row.due_time ?? row.workOrderDeadline ?? row.work_order_deadline ?? row.due ?? null,
    actualStart: row.actualStart ?? row.actual_start ?? null,
    actualEnd: row.actualEnd ?? row.actual_end ?? null,
    isOverdue: (row.isOverdue ?? row.is_overdue) === true,
    isDelayed: (row.isDelayed ?? row.is_delayed) === true,
    operationDelayHours: Number(row.operation_delay_hours ?? row.operationDelayHours) || 0,
    // 计划延期时长/计划完成时间：后端 reports_service.get_dashboard_orders 新增字段，
    // 用于在卡片上区分「逾期」（计划起点已超交期）与「延期」（计划完成晚于交期但可抢）。
    planDelayHours: Number.isFinite(Number(row.plan_delay_hours ?? row.planDelayHours)) ? Number(row.plan_delay_hours ?? row.planDelayHours) : 0,
    planDelayDays: Number.isFinite(Number(row.plan_delay_days ?? row.planDelayDays)) ? Number(row.plan_delay_days ?? row.planDelayDays) : 0,
    planEndAt: row.plan_end_at ?? row.planEndAt ?? null,
    futureScheduled: Boolean(row.futureScheduled ?? row.future_scheduled),
    startBlocked: Boolean(row.startBlocked ?? row.start_blocked),
    startBlockReason: normalizeText(row.startBlockReason ?? row.start_block_reason),
    previousOperationCompleted: Boolean(row.previousOperationCompleted ?? row.previous_operation_completed ?? true),
    previousOperationName: normalizeText(row.previousOperationName ?? row.previous_operation_name),
    canStart: Boolean(row.canStart ?? row.can_start ?? true),
    rowType: normalizeText(row.rowType ?? row.row_type),
    materialCapacityState: normalizeStatus(row.materialCapacityState ?? row.material_capacity_state),
    scheduleCapacityState: normalizeStatus(row.scheduleCapacityState ?? row.schedule_capacity_state),
    isSharedMaterialOrder,
    sharedMaterialLabel: normalizeText(row.sharedMaterialLabel ?? row.shared_material_label) || (isSharedMaterialOrder ? '共料板' : '独料板'),
    // 齐套类型：后端 reports_service 输出 material_source_type（scrap=闲置料齐套 / supplier=供应商供料齐套 / ""=不适用）
    materialSourceType: normalizeStatus(row.materialSourceType ?? row.material_source_type),
    isOutsourced,
    outsourceId,
    // 委外三要素（与 Web 端工单进度报表口径一致）：
    // 加工商名称、加工商是否接单、加工商侧预计完成时间
    outsourceSupplierName: normalizeText(
      row.outsourceSupplierName ?? row.outsource_supplier_name ??
      row.outsourceIntentSupplierName ?? row.outsource_intent_supplier_name
    ),
    outsourceAcceptanceStatus: normalizeText(
      row.outsourceAcceptanceStatus ?? row.outsource_acceptance_status
    ),
    outsourcePlanDeliveryDate:
      row.outsourcePlanDeliveryDate ?? row.outsource_plan_delivery_date ??
      row.outsourceOrderRequiredReceiveDate ?? row.outsource_order_required_receive_date ?? null,
    // 本工序计划工时（后端 estimated_hours），卡片上跟进度一起显示
    estimatedHours: Number(row.estimatedHours ?? row.estimated_hours) || 0
  }
}

function orderKey(item, index) {
  return item?.reference || String(index)
}

function toDate(value) {
  if (!value) return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  const text = normalizeText(value).replace(' ', 'T')
  const dateValue = new Date(text)
  return Number.isNaN(dateValue.getTime()) ? null : dateValue
}

function formatDateTime(value) {
  const dateValue = toDate(value)
  return dateValue ? formatDate(dateValue.getTime(), 'YYYY-MM-DD HH:mm:ss') : '-'
}

function formatDateOnly(value) {
  const dateValue = toDate(value)
  return dateValue ? formatDate(dateValue.getTime(), 'YYYY-MM-DD') : '-'
}

function todayDateText() {
  return formatDate(Date.now(), 'YYYY-MM-DD')
}

// 计划延期时长展示：不足 1 天用小时，否则用天，避免「0.3 天」这种不直观的写法
// （对齐 PC 端 DashboardWorkspace.formatDelayDuration 的口径）。
function formatDelayDuration(hours) {
  const hourValue = Number(hours)
  if (!Number.isFinite(hourValue) || hourValue <= 0) return ''
  if (hourValue < 24) {
    const rounded = Math.round(hourValue * 10) / 10
    return `${rounded}h`
  }
  const days = Math.round((hourValue / 24) * 10) / 10
  return `${days}天`
}

function formatPercent(value) {
  return Number.isFinite(Number(value)) ? `${Math.round(Number(value))}%` : '-'
}

function progressWidth(value) {
  return `${clampProgress(value)}%`
}

function formatQuantity(value) {
  return Number.isFinite(Number(value)) ? Number(value) : '-'
}

function formatEquipment(row = {}) {
  return normalizeText(row.scheduledResource || row.resourceName) || '-'
}

// 计划工时：后端 estimated_hours，0/空显示 '-'，避免卡片上一片 0h
function formatPlanHours(row = {}) {
  const hours = Number(row.estimatedHours)
  if (!Number.isFinite(hours) || hours <= 0) return '-'
  return `${hours % 1 === 0 ? hours : hours.toFixed(1)}h`
}

// 加工商是否接单（与 Web 端同一套枚举口径）
function formatOutsourceAcceptance(row = {}) {
  const status = normalizeStatus(row.outsourceAcceptanceStatus)
  const map = {
    not_sent: '未发单',
    pending: '待接单',
    accepted: '已接单',
    canceled: '已取消',
    cancelled: '已取消'
  }
  if (map[status]) return map[status]
  const text = normalizeText(row.outsourceAcceptanceStatus)
  return text || '-'
}

// 加工商侧预计完成时间：只到日期，手机上一行放得下
function formatOutsourceDueDate(row = {}) {
  return formatDateOnly(row.outsourcePlanDeliveryDate) || '-'
}

// 一行式委外摘要：加工商 · 接单状态 · 预计完成
// 窄屏下不放 3 个独立格子（1/3 宽度会被长加工商名挤成竖排），
// 改为整行横条 + 单行省略，点卡片进详情看全称。
function outsourceSummaryText(row = {}) {
  const supplier = normalizeText(row.outsourceSupplierName) || '加工商未定'
  const acceptance = formatOutsourceAcceptance(row)
  const due = formatOutsourceDueDate(row)
  const parts = [supplier]
  // 未派单时接单状态为空，不硬塞一个「-」占位
  if (acceptance && acceptance !== '-') parts.push(acceptance)
  parts.push(due === '-' ? '预计完成待定' : `预计 ${due}`)
  return parts.join(' · ')
}

function isSameDay(left, right) {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  )
}

function isSameMonth(left, right) {
  return left.getFullYear() === right.getFullYear() && left.getMonth() === right.getMonth()
}

function statusState(row) {
  const formalStatus = normalizeStatus(row.operationplanStatus)
  const businessStatus = normalizeStatus(row.operationStatus)
  if (normalizeStatus(row.latestReportType) === 'quality' || normalizeStatus(row.latestReportType) === 'complete') {
    return formalStatus === 'closed' ? 'closed' : 'completed'
  }
  if (['outsource_in_progress', 'outsource_completed'].includes(businessStatus)) return businessStatus
  if (formalStatus === 'pending_quality' || businessStatus === 'pending_quality') return 'completed'
  if (['completed', 'closed'].includes(formalStatus)) return formalStatus
  if (['completed', 'closed'].includes(businessStatus)) return businessStatus
  if (formalStatus === 'paused') return 'paused'
  if (row.futureScheduled) return 'future_scheduled'
  if (row.isOutsourced) return 'outsourced'
  if (['readiness_incomplete', 'nc_not_ready', 'material_not_arrived', 'material_capacity_pending', 'material_not_picked'].includes(businessStatus)) return businessStatus
  if (['approved', 'scheduled', 'confirmed', 'running'].includes(formalStatus) && ['', 'pending', 'proposed', 'open'].includes(businessStatus)) {
    return ['confirmed', 'running'].includes(formalStatus) ? 'running' : 'scheduled'
  }
  if (row.operationStatus) return row.operationStatus
  const operationplanStatusMap = {
    proposed: 'pending',
    approved: 'scheduled',
    confirmed: 'running',
    completed: 'completed',
    closed: 'closed'
  }
  return operationplanStatusMap[row.operationplanStatus] || 'pending'
}

function isCompletedStatus(status) {
  return ['completed', 'closed', 'outsource_completed'].includes(status)
}

function isOverdue(row) {
  if (isCompletedStatus(statusState(row))) return false
  if (row.isOverdue) return true
  const endDate = toDate(row.endTime)
  if (!endDate) return false
  return !isCompletedStatus(statusState(row)) && endDate.getTime() < Date.now()
}

// 延期（非逾期）：计划起点未超交期，但排产计划完成时间已晚于交期（还可抢）。
// 后端 is_delayed 字段，或计划延期时长 > 0 都算延期展示。
function isPlanDelayed(row) {
  if (isOverdue(row)) return false
  if (row.isDelayed === true) return true
  return Number(row.planDelayHours) > 0
}

function statusText(status) {
  return (
    {
      outsourced: '委外',
      outsource_in_progress: '委外中',
      outsource_completed: '委外完成',
      pending: '待排',
      future_scheduled: '等待中',
      scheduled: '已排未开工',
      approved: '已批准',
      readiness_incomplete: '未齐套',
      nc_not_ready: 'NC未齐套',
      material_not_arrived: '未到料',
      material_capacity_pending: '已到料待排程/产能不足',
      material_not_picked: '未领料',
      running: '执行中',
      paused: '暂停中',
      pending_quality: '待质检',
      sendback: '已派回',
      completed: '已完成',
      canceled: '已取消',
      closed: '已关闭'
    }[status] || '待排'
  )
}

function statusTagType(status) {
  if (['running', 'completed', 'closed'].includes(status)) return 'success'
  if (['approved', 'paused', 'pending_quality', 'sendback', 'outsourced', 'outsource_in_progress', 'future_scheduled', 'material_capacity_pending', 'material_not_picked'].includes(status)) return 'warning'
  if (status === 'canceled') return 'error'
  return 'default'
}

function displayStatusText(item) {
  const text = statusText(statusState(item))
  return isOverdue(item) ? `逾期 · ${text}` : text
}

function displayStatusType(item) {
  return isOverdue(item) ? 'error' : statusTagType(statusState(item))
}

function displayStatusClass(item) {
  if (isOverdue(item)) return 'status-pill danger'
  const status = statusState(item)
  if (status === 'running') return 'status-pill primary'
  if (['completed', 'closed'].includes(status)) return 'status-pill success'
  if (['pending_quality', 'sendback', 'outsourced', 'outsource_in_progress', 'future_scheduled', 'material_capacity_pending', 'material_not_picked'].includes(status)) return 'status-pill warning'
  if (['readiness_incomplete', 'nc_not_ready', 'material_not_arrived'].includes(status)) return 'status-pill danger'
  if (['approved', 'scheduled'].includes(status)) return 'status-pill info'
  if (status === 'paused') return 'status-pill orange'
  if (status === 'canceled') return 'status-pill muted'
  return 'status-pill info'
}

function materialSourceTypeLabel(item = {}) {
  const sourceType = normalizeStatus(item?.materialSourceType)
  if (sourceType === 'scrap') return '闲置料物料齐套'
  if (sourceType === 'supplier') return '供应商供料齐套'
  return '-'
}

function materialSourceTypeClass(item = {}) {
  const sourceType = normalizeStatus(item?.materialSourceType)
  if (sourceType === 'scrap') return 'material-source-tag scrap'
  if (sourceType === 'supplier') return 'material-source-tag supplier'
  return 'material-source-tag'
}

function optionEntryText(item) {
  if (isOverdue(item)) return '逾期工序，点击处理'
  const status = statusState(item)
  if (item.startBlockReason) return item.startBlockReason
  if (status === 'pending_quality') return '待质检'
  if (['running', 'paused'].includes(status)) return '执行中，点击报工'
  if (['completed', 'closed'].includes(status)) return '已完成，点击查看'
  return '点击查看详情并操作'
}

function canRowAction(row, actionType) {
  const dbStatus = normalizeStatus(row.operationplanStatus)
  const businessStatus = normalizeStatus(row.operationStatus || row.status)
  const outsourceReadyToComplete =
    row.isOutsourced && actionType === 'complete' && businessStatus === 'outsource_completed' && !['completed', 'closed'].includes(dbStatus)
  if (row.isOutsourced && !outsourceReadyToComplete) return false
  if (row.rowType === 'shared_child' && actionType !== 'start') return false
  if (actionType === 'start') {
    if (row.startBlocked || row.canStart === false || row.previousOperationCompleted === false) return false
    return dbStatus === 'approved' || ['paused', 'sendback'].includes(businessStatus)
  }
  if (actionType === 'sendback') {
    return Boolean(row.actualStart) || dbStatus === 'confirmed' || ['running', 'paused'].includes(businessStatus)
  }
  if (actionType === 'complete') {
    return outsourceReadyToComplete || dbStatus === 'confirmed' || ['running', 'paused'].includes(businessStatus)
  }
  if (actionType === 'cancel') {
    return dbStatus === 'approved' && !row.actualStart && !row.actualEnd && Number(row.quantityCompleted || 0) <= 0
  }
  if (actionType === 'pause') return businessStatus === 'running'
  return false
}

function actionDisabledReason(row, actionType) {
  if (!canOperate.value) return '暂无操作权限'

  const dbStatus = normalizeStatus(row.operationplanStatus)
  const businessStatus = normalizeStatus(row.operationStatus || row.status)
  if (actionType === 'start') {
    if (row.startBlockReason) return row.startBlockReason
    if (row.isOutsourced) return '当前工序已委外，不能开始'
    if (dbStatus === 'proposed' || businessStatus === 'pending') return '请先进行 APS 排产'
    if (row.startBlocked || row.canStart === false || row.previousOperationCompleted === false) {
      return row.previousOperationName ? `请先完成上一道工序：${row.previousOperationName}` : '请先完成上一道工序'
    }
    return '当前状态不能开始'
  }

  if (actionType === 'sendback') {
    if (row.isOutsourced) return '当前工序已委外，不能派回'
    if (!row.actualStart && dbStatus !== 'confirmed' && !['running', 'paused'].includes(businessStatus)) {
      return '当前工序未开始，不能派回'
    }
    return '当前状态不能派回'
  }

  if (actionType === 'complete') {
    if (row.isOutsourced) return '当前委外工序尚未完成，不能完成'
    if (dbStatus !== 'confirmed' && !['running', 'paused'].includes(businessStatus)) {
      return '请先开始当前工序，再执行完成操作'
    }
    return '当前状态不能完成'
  }

  if (actionType === 'cancel') {
    if (row.isOutsourced) return '当前工序已委外，不能取消'
    if (row.actualStart || row.actualEnd || Number(row.quantityCompleted || 0) > 0) {
      return '当前工序已有报工记录，不能取消'
    }
    return dbStatus !== 'approved' ? '仅已排未开工的工序可以取消' : '当前状态不能取消'
  }

  if (actionType === 'pause') {
    if (row.isOutsourced) return '当前工序已委外，不能暂停'
    return '仅执行中的工序可以暂停'
  }
  return '当前状态不能操作'
}

function handleRowActionClick(row, actionType) {
  if (isActionLoading(row)) return
  if (!canOperate.value || !canRowAction(row, actionType)) {
    toast.showToast(actionDisabledReason(row, actionType))
    return
  }
  runRowAction(row, actionType)
}

function actionLabel(row, action) {
  return action.type === 'start' && statusState(row) === 'paused' ? '继续' : action.label
}

function isActionLoading(row, actionType = null) {
  const current = actionLoading.value[row?.reference]
  return actionType ? current === actionType : Boolean(current)
}

function setActionLoading(reference, actionType) {
  actionLoading.value = { ...actionLoading.value, [reference]: actionType }
}

function clearActionLoading(reference) {
  const next = { ...actionLoading.value }
  delete next[reference]
  actionLoading.value = next
}

function actionPayload(row, actionType) {
  return {
    reference: row.reference,
    action: { start: 'start', sendback: 'sendback', complete: 'finish', cancel: 'cancel', pause: 'pause' }[actionType]
  }
}

async function runRowAction(row, actionType) {
  if (!canOperate.value) {
    toast.showToast('暂无操作权限')
    return
  }
  if (!row?.reference || !canRowAction(row, actionType) || isActionLoading(row)) return
  if (actionType === 'cancel') {
    const result = await new Promise((resolve) => {
      uni.showModal({
        title: '确认取消',
        content: `确认取消工单 ${row.gongdanId || '-'} 的 ${row.processName || '当前工序'} 排产吗？`,
        confirmText: '确认取消',
        cancelText: '返回',
        success: resolve,
        fail: () => resolve({ confirm: false })
      })
    })
    if (!result?.confirm) return
  }
  setActionLoading(row.reference, actionType)
  try {
    const res = await workReportApi.runDashboardOrderAction(actionPayload(row, actionType))
    if (res.code !== API_CODE_SUCCESS || res.data?.success === false) {
      throw new Error(res.message || res.data?.message || `${actionLabel(row, ROW_ACTIONS.find((item) => item.type === actionType) || {})}失败`)
    }
    toast.showSuccessToast(`${actionLabel(row, ROW_ACTIONS.find((item) => item.type === actionType) || {})}成功`)
    refreshList()
  } catch (error) {
    toast.showErrorToast(error?.message || '工序操作失败')
  } finally {
    clearActionLoading(row.reference)
  }
}

function buildMoldGroups(rows = []) {
  const groups = new Map()
  rows.forEach((row) => {
    const moldCode = normalizeText(row.moldCode) || '未识别模具'
    const key = moldCode.toLowerCase()
    const group = groups.get(key) || { key, moldCode, rows: [] }
    group.rows.push(row)
    groups.set(key, group)
  })
  return Array.from(groups.values()).map((group) => {
    const orderMap = new Map()
    group.rows.forEach((row) => {
      const orderNo = row.gongdanId || row.reference || '-'
      const order = orderMap.get(orderNo) || { orderNo, partCode: row.partCode || '-', rows: [] }
      order.rows.push(row)
      orderMap.set(orderNo, order)
    })
    const orderSummaries = Array.from(orderMap.values()).map((order) => ({
      orderNo: order.orderNo,
      partCode: order.partCode,
      operationCount: order.rows.length,
      planStart: order.rows.reduce((value, row) => earliestDateValue(value, row.startTime), null),
      planEnd: order.rows.reduce((value, row) => latestDateValue(value, row.endTime), null),
      resources: Array.from(new Set(order.rows.map((row) => formatEquipment(row)).filter((item) => item !== '-'))).join('、') || '-'
    }))
    const completedCount = group.rows.filter((row) => isCompletedStatus(statusState(row))).length
    return {
      ...group,
      orderCount: orderMap.size,
      hasOverdue: group.rows.some(row => row.operationDelayHours > 0 || isOverdue(row) || isPlanDelayed(row)),
      dueTime: group.rows.reduce((value, row) => earliestDateValue(value, row.dueTime || row.endTime), null),
      planStart: group.rows.reduce((value, row) => earliestDateValue(value, row.startTime), null),
      planEnd: group.rows.reduce((value, row) => latestDateValue(value, row.endTime), null),
      completedCount,
      notStartedCount: group.rows.filter((row) => ['scheduled', 'approved'].includes(statusState(row)) && !row.actualStart).length,
      isCompleted: group.rows.length > 0 && completedCount === group.rows.length,
      orderSummaries
    }
  }).sort((left, right) => {
    const leftTime = left.dueTime ? left.dueTime.getTime() : Number.POSITIVE_INFINITY
    const rightTime = right.dueTime ? right.dueTime.getTime() : Number.POSITIVE_INFINITY
    return leftTime - rightTime || left.moldCode.localeCompare(right.moldCode, 'zh-CN')
  })
}

const moldGroups = computed(() => buildMoldGroups(filteredRows.value))

function openMoldOverdue(moldNo) {
  uni.navigateTo({ url: '/pages/scheduling/planning/mold-overdue/index?moldNo=' + encodeURIComponent(moldNo) })
}

function earliestDateValue(current, candidate) {
  const currentDate = toDate(current)
  const candidateDate = toDate(candidate)
  if (!candidateDate) return current
  return !currentDate || candidateDate < currentDate ? candidate : current
}

function latestDateValue(current, candidate) {
  const currentDate = toDate(current)
  const candidateDate = toDate(candidate)
  if (!candidateDate) return current
  return !currentDate || candidateDate > currentDate ? candidate : current
}

function isMoldGroupCollapsed(key) {
  return collapsedMoldKeys.value.has(key)
}

function toggleMoldGroup(key) {
  const next = new Set(collapsedMoldKeys.value)
  next.has(key) ? next.delete(key) : next.add(key)
  collapsedMoldKeys.value = next
}

function openMoldDueEditor(group) {
  if (group?.isCompleted) {
    toast.showToast('该模具已整体完成，不可再更改交期')
    return
  }
  const dueDate = formatDateOnly(group?.dueTime)
  moldDueEditor.value = {
    moldCode: group?.moldCode || '',
    dueDate: dueDate === '-' ? '' : dueDate
  }
  moldDuePopup.value?.open()
}

function closeMoldDueEditor(force = false) {
  if (moldDueSaving.value && !force) return
  moldDuePopup.value?.close()
  moldDueEditor.value = null
}

function changeMoldDueDate(event) {
  if (!moldDueEditor.value) return
  moldDueEditor.value = { ...moldDueEditor.value, dueDate: normalizeText(event?.detail?.value) }
}

async function confirmMoldDueEditor() {
  const editor = moldDueEditor.value
  if (!editor?.moldCode) return toast.showErrorToast('未找到模具号，无法更改交期')
  if (!editor.dueDate) return toast.showToast('请选择模具交期')
  if (moldDueSaving.value) return
  moldDueSaving.value = true
  try {
    const res = await workReportApi.changeDashboardMoldDueAndReplan({
      moldNo: editor.moldCode,
      plannedDueTime: `${editor.dueDate}T23:59:59`
    })
    if (res.code !== API_CODE_SUCCESS || res.data?.success === false) {
      throw new Error(res.message || res.data?.message || '更改模具交期并重排失败')
    }
    toast.showSuccessToast(res.data?.message || res.message || '模具交期已更新并完成重排')
    closeMoldDueEditor(true)
    refreshList()
  } catch (error) {
    toast.showErrorToast(error?.message || '更改模具交期并重排失败')
  } finally {
    moldDueSaving.value = false
  }
}

function openMoldPreview(group) {
  moldPreviewGroup.value = group
  moldPreviewPopup.value?.open()
}

function closeMoldPreview() {
  moldPreviewPopup.value?.close()
  moldPreviewGroup.value = null
}

function openOrderDetail(item) {
  detailOrder.value = item
  orderDetailPopup.value?.open()
}

function closeOrderDetail() {
  orderDetailPopup.value?.close()
  detailOrder.value = null
}

async function queryOrders(pageNo = 1, pageSize = PAGE_SIZE) {
  loading.value = true
  try {
    const params = {
      filter: activeFilter.value,
      page_size: 1000,
      mold_business_type: moldBusinessType.value
    }
    const keyword = normalizeText(queryParams.keyword)
    if (keyword) params.search = keyword

    const rows = await fetchAllDashboardOrders(params)
    if (Array.isArray(rows)) {
      orderRows.value = rows.map((item) => normalizeOrderRow(item))
      const operationRows = filteredRows.value.slice((pageNo - 1) * pageSize, pageNo * pageSize)
      const pageRows = buildMoldGroups(operationRows)
      completePaging(pageRows, pageNo * pageSize >= filteredRows.value.length)
      return
    }
    orderRows.value = []
    completePagingError('加载失败')
    toast.showErrorToast('加载失败')
  } catch (error) {
    orderRows.value = []
    completePagingError(error?.message || '加载失败')
    toast.showErrorToast(error?.message || '加载失败')
  } finally {
    loading.value = false
  }
}

async function fetchAllDashboardOrders(baseParams = {}) {
  const pageSize = Number(baseParams.page_size || baseParams.pageSize || 1000)
  const maxPages = 20
  const rows = []
  for (let page = 1; page <= maxPages; page += 1) {
    const res = await workReportApi.listDashboardOrders({ ...baseParams, page, page_size: pageSize })
    if (res.code !== API_CODE_SUCCESS || !Array.isArray(res.data?.rows)) {
      throw new Error(res.message || '加载失败')
    }
    rows.push(...res.data.rows)
    const total = Number(res.data.total || rows.length)
    if (res.data.rows.length < pageSize || rows.length >= total) break
  }
  return rows
}

function refreshList() {
  if (loading.value) return
  if (paging.value && typeof paging.value.reload === 'function') {
    paging.value.reload(true)
    return
  }
  queryOrders()
}

function completePaging(list, noMore) {
  if (paging.value && typeof paging.value.completeByNoMore === 'function') {
    paging.value.completeByNoMore(list, noMore)
  } else {
    displayRows.value = list
  }
}

function completePagingError(message) {
  if (paging.value && typeof paging.value.completeByError === 'function') {
    paging.value.completeByError(message)
  }
}

function changeFilter(value) {
  if (activeFilter.value === value) return
  activeFilter.value = value
}

function handleSearch() {
  closeFilter()
  refreshList()
}

onLoad(async () => {
  const ok = await authGuard(['production:procedureWorkReport:list', 'production:workReport:list', 'work:report:list'])
  if (!ok) return
  canOperate.value = hasAnyPermission([
    'production:procedureWorkReport:add',
    'production:workReport:add',
    'work:report:add'
  ])
  await nextTick()
  refreshList()
  loaded.value = true
})

onShow(() => {
  if (loaded.value) refreshList()
})
</script>

<style scoped>
.page {
  height: calc(100vh - var(--window-top));
  background: var(--app-bg);
}
.page-paging {
  height: 100%;
}
.top-panel {
  padding: 20rpx 24rpx 16rpx;
  background: var(--app-bg);
}
.query-toolbar,
.section-head,
.option-head,
.option-footer,
.popup-head,
.filter-actions {
  display: flex;
  align-items: center;
}
.query-toolbar {
  gap: 12rpx;
}
.search-bar {
  flex: 1;
  min-width: 0;
  width: 100%;
  box-sizing: border-box;
  padding: 0 !important;
  display: flex;
}
.search-bar :deep(.uni-searchbar) {
  width: 100%;
  box-sizing: border-box;
  padding: 0 !important;
}
.search-bar :deep(.uni-searchbar__box) {
  width: 100%;
  height: 72rpx;
  box-sizing: border-box;
  border: 2rpx solid var(--app-border);
}
.filter-btn,
.popup-close,
.ghost-btn,
.primary-btn {
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 18rpx;
}
.filter-btn {
  flex-shrink: 0;
  min-width: 132rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8rpx;
  border: 2rpx solid var(--app-border);
  background: #fff;
  color: var(--app-text-secondary);
  font-size: 24rpx;
  font-weight: 700;
  line-height: 68rpx;
}
.filter-btn.active {
  border-color: #2f7df6;
  background: #eaf2ff;
  color: #2f7df6;
}
.preschedule-btn {
  flex-shrink: 0;
  min-width: 132rpx;
  height: 72rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6rpx;
  background: #2f7df6;
  color: #fff;
  font-size: 24rpx;
  font-weight: 700;
  line-height: 68rpx;
}
.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12rpx;
  margin-top: 16rpx;
}
.summary-item {
  min-width: 0;
  padding: 16rpx 12rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 18rpx;
  background: #fff;
}
.summary-value,
.summary-label {
  display: block;
  text-align: center;
}
.summary-value {
  font-size: 32rpx;
  font-weight: 800;
  color: var(--app-text);
}
.summary-label {
  margin-top: 4rpx;
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.card {
  margin: 0 24rpx 20rpx;
  background: var(--app-surface);
  border-radius: 24rpx;
  border: 2rpx solid var(--app-border);
  box-shadow: var(--app-shadow);
}
.section-card {
  padding: 24rpx;
}
.section-head {
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 20rpx;
}
.section-title {
  display: block;
  font-size: 31rpx;
  font-weight: 700;
  color: var(--app-text);
}
.section-tip {
  display: block;
  margin-top: 8rpx;
  font-size: 22rpx;
  color: var(--app-text-muted);
}
.ghost-btn,
.primary-btn {
  min-height: 72rpx;
  padding: 0 24rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26rpx;
  font-weight: 700;
  line-height: 72rpx;
}
.ghost-btn {
  border: 2rpx solid var(--app-border);
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
}
.primary-btn {
  background: var(--app-primary);
  color: #fff;
}
.option-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.mold-group {
  overflow: hidden;
  border: 2rpx solid #bfd8ff;
  border-radius: 20rpx;
  background: #f8fbff;
}
.mold-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  padding: 18rpx 20rpx;
  background: #eaf2ff;
  border-bottom: 2rpx solid #bfd8ff;
}
.mold-group-main {
  min-width: 0;
  flex: 1;
}
.mold-group-title-row,
.mold-group-actions,
.mold-action-links,
.mold-popup-head,
.mold-popup-foot,
.mold-date-input {
  display: flex;
  align-items: center;
}
.mold-group-title-row {
  gap: 8rpx;
}
.mold-group-title,
.mold-group-tip,
.mold-group-actions > text {
  display: block;
}
.mold-group-title {
  color: var(--app-text);
  font-size: 27rpx;
  font-weight: 800;
  word-break: break-all;
}
.mold-group-tip,
.mold-group-actions > text:first-child {
  margin-top: 5rpx;
  color: var(--app-text-muted);
  font-size: 20rpx;
}
.mold-group-actions {
  flex: 0 0 auto;
  min-width: 190rpx;
  flex-direction: column;
  align-items: flex-end;
  text-align: right;
}
.mold-group-actions > text:nth-child(2) {
  margin-top: 5rpx;
  color: var(--app-primary);
  font-size: 22rpx;
  font-weight: 700;
}
.mold-action-links {
  justify-content: flex-end;
  gap: 10rpx;
  margin-top: 10rpx;
}
.mold-action-links button {
  min-width: 0;
  height: 42rpx;
  margin: 0;
  padding: 0 10rpx;
  border: 2rpx solid #93c5fd;
  border-radius: 8rpx;
  background: #fff;
  color: var(--app-primary);
  font-size: 20rpx;
  font-weight: 700;
  line-height: 38rpx;
}
.mold-action-links button[disabled] {
  border-color: var(--app-border);
  color: var(--app-text-muted);
}
.mold-group > .option-card {
  margin: 14rpx;
}
.mold-group > .option-card + .option-card {
  margin-top: 0;
}
.option-card {
  position: relative;
  padding: 22rpx 22rpx 18rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 20rpx;
  background: #fff;
  overflow: hidden;
}
.option-card.overdue {
  border-color: #fecaca;
  background: #fff7f7;
}
.option-card.overdue::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 8rpx;
  background: #dc2626;
}
/* 延期（计划完成晚于交期但可抢）：橙色，低于逾期的红色 */
.option-card.delayed {
  border-color: #ffd591;
  background: #fffbf2;
}
.option-card.delayed::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 8rpx;
  background: #fa8c16;
}
.option-head,
.option-footer {
  justify-content: space-between;
  gap: 14rpx;
}
.option-title-block {
  flex: 1;
  min-width: 0;
}
.option-title {
  display: block;
  font-size: 30rpx;
  line-height: 1.25;
  font-weight: 800;
  color: var(--app-text);
  word-break: break-all;
}
.option-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  line-height: 1.4;
  color: var(--app-text-secondary);
  word-break: break-all;
}
.option-subtitle-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8rpx 14rpx;
  margin-top: 8rpx;
}
.option-subtitle-row text {
  color: var(--app-text-secondary);
  font-size: 22rpx;
  line-height: 1.35;
}
.option-subtitle-row .delay-tag {
  padding: 2rpx 8rpx;
  border: 1rpx solid #fca5a5;
  border-radius: 6rpx;
  color: #dc2626;
  font-size: 19rpx;
  font-weight: 700;
  line-height: 1.3;
}
/* 逾期标签：红色；延期标签：橙色，与卡片左右色条口径一致 */
.option-subtitle-row .delay-tag.overdue-tag {
  border-color: #fca5a5;
  color: #dc2626;
}
.option-subtitle-row .delay-tag.delayed-tag {
  border-color: #ffd591;
  color: #d46b08;
}
.status-pill {
  flex-shrink: 0;
  max-width: 220rpx;
  min-height: 42rpx;
  padding: 0 14rpx;
  border-radius: 999rpx;
  display: flex;
  align-items: center;
  gap: 8rpx;
  background: #64748b;
}
.status-pill text {
  min-width: 0;
  font-size: 21rpx;
  line-height: 1;
  color: #fff;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.status-dot {
  width: 9rpx;
  height: 9rpx;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 0 0 4rpx rgba(255, 255, 255, 0.18);
}
.status-pill.primary {
  background: #2f7df6;
}
.status-pill.success {
  background: #16a34a;
}
.status-pill.warning {
  background: #f59e0b;
}
.status-pill.orange {
  background: #ea580c;
}
.status-pill.danger {
  background: #dc2626;
}
.status-pill.info,
.status-pill.muted {
  background: #64748b;
}
.option-meta-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 16rpx;
}
.option-meta-item {
  min-width: 0;
  padding: 12rpx;
  border-radius: 14rpx;
  background: var(--app-surface-soft);
  border: 2rpx solid var(--app-border);
}
.option-meta-item:last-child .meta-value {
  color: var(--app-danger);
}
/* 委外信息整行横条：加工商名可能很长，单行省略，详情弹窗里看全称 */
.outsource-strip {
  display: flex;
  align-items: center;
  margin-top: 10rpx;
  padding: 10rpx 12rpx;
  border: 2rpx solid #ddd6fe;
  border-radius: 14rpx;
  background: #f5f3ff;
}
.outsource-strip__tag {
  flex: none;
  margin-right: 10rpx;
  padding: 2rpx 10rpx;
  border-radius: 8rpx;
  background: #ede9fe;
  color: #6d28d9;
  font-size: 20rpx;
  font-weight: 700;
}
.outsource-strip__text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 22rpx;
  font-weight: 600;
  color: #5b21b6;
}
.inline-action-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 14rpx;
}
.inline-action-button {
  min-width: 0;
  min-height: 58rpx;
  margin: 0;
  padding: 0 8rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 8rpx;
  background: #fff;
  color: var(--app-text-secondary);
  font-size: 22rpx;
  font-weight: 700;
  line-height: 54rpx;
}
.inline-action-button.primary { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.inline-action-button.success { border-color:#86efac; background:#f0fdf4; color:#15803d; }
.inline-action-button.warning { border-color:#fde68a; background:#fffbeb; color:#b45309; }
.inline-action-button.muted { border-color:#cbd5e1; background:#f8fafc; color:#64748b; }
.inline-action-button[disabled],
.inline-action-button.is-disabled { opacity:.46; }
.meta-label,
.meta-value {
  display: block;
  text-align: center;
}
.meta-label {
  font-size: 20rpx;
  color: var(--app-text-muted);
}
.meta-value {
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.25;
  font-weight: 700;
  color: var(--app-text);
  word-break: break-all;
}
.option-progress {
  display: flex;
  justify-content: space-between;
  gap: 16rpx;
  margin-top: 14rpx;
}
.progress-info {
  flex: 1;
  min-width: 0;
}
.progress-info.right {
  flex: 0 0 150rpx;
  text-align: right;
}
.progress-info text {
  display: block;
  font-size: 21rpx;
  line-height: 1.35;
  color: var(--app-text-muted);
}
.progress-info text:last-child {
  margin-top: 4rpx;
  font-size: 23rpx;
  font-weight: 700;
  color: var(--app-text-secondary);
}
.deadline-text.overdue {
  color: #dc2626;
  font-weight: 800;
}
.time-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
  margin-top: 14rpx;
}
.time-item {
  min-width: 0;
  padding: 12rpx;
  border-radius: 14rpx;
  background: #f8fafc;
  border: 2rpx solid #e5eaf2;
}
.time-item.overdue {
  border-color: #fecaca;
  background: #fff7f7;
}
.time-label,
.time-value {
  display: block;
}
.time-label {
  font-size: 20rpx;
  color: var(--app-text-muted);
}
.time-value {
  margin-top: 4rpx;
  font-size: 22rpx;
  line-height: 1.25;
  font-weight: 700;
  color: var(--app-text-secondary);
  word-break: break-all;
}
.time-item.overdue .time-value {
  color: #dc2626;
}
.progress-bar-row {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 14rpx;
}
.progress-track {
  flex: 1;
  height: 14rpx;
  border-radius: 999rpx;
  background: #e5eaf2;
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: 999rpx;
  background: linear-gradient(90deg, #2f7df6, #16a34a);
}
.progress-percent {
  width: 78rpx;
  text-align: right;
  color: var(--app-text-secondary);
  font-size: 22rpx;
  font-weight: 800;
}
.option-footer {
  margin-top: 16rpx;
  padding-top: 14rpx;
  border-top: 2rpx solid var(--app-border);
}
.option-entry {
  flex: 1;
  min-width: 0;
  font-size: 22rpx;
  color: var(--app-primary);
  font-weight: 600;
}
.popup-panel {
  max-height: 82vh;
  box-sizing: border-box;
  padding: 28rpx 24rpx calc(28rpx + env(safe-area-inset-bottom));
  overflow-y: auto;
  border-radius: 28rpx 28rpx 0 0;
  background: var(--app-surface);
}
.popup-head {
  justify-content: space-between;
  gap: 16rpx;
}
.popup-title {
  display: block;
  font-size: 32rpx;
  font-weight: 800;
  color: var(--app-text);
}
.popup-subtitle {
  display: block;
  margin-top: 8rpx;
  font-size: 23rpx;
  color: var(--app-text-muted);
}
.popup-close {
  flex-shrink: 0;
  width: 64rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--app-surface-soft);
}
.field-block {
  margin-top: 24rpx;
}
.label {
  display: block;
  margin-bottom: 14rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: var(--app-text-secondary);
}
.filter-actions {
  gap: 16rpx;
  margin-top: 28rpx;
}
.action-btn {
  flex: 1;
  min-width: 0;
}
.page-bottom-space {
  height: 40rpx;
}
button::after {
  border: none;
}


/* #ifdef APP-PLUS */
.query-toolbar {
  gap: 0;
}

.query-toolbar > * + * {
  margin-left: 12rpx;
}

.filter-btn {
  gap: 0;
}

.filter-btn > * + * {
  margin-left: 8rpx;
}

.preschedule-btn {
  gap: 0;
}

.preschedule-btn > * + * {
  margin-left: 6rpx;
}

.summary-grid {
  gap: 0;
}

.summary-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 12rpx;
}

.summary-grid > *:nth-child(n + 4) {
  margin-top: 12rpx;
}

.section-head {
  gap: 0;
}

.section-head > * + * {
  margin-left: 16rpx;
}

.option-list {
  gap: 0;
}

.option-list > * + * {
  margin-top: 14rpx;
}
.mold-popup {
  width: calc(100vw - 56rpx);
  max-width: 660rpx;
  overflow: hidden;
  border-radius: 20rpx;
  background: var(--app-surface);
}
.mold-popup-head {
  justify-content: space-between;
  gap: 16rpx;
  min-height: 92rpx;
  padding: 18rpx 20rpx;
  border-bottom: 2rpx solid var(--app-border);
}
.mold-popup-head > view {
  min-width: 0;
  flex: 1;
}
.mold-popup-head text,
.mold-popup-code,
.mold-date-field > text,
.preview-order > text,
.preview-order view text {
  display: block;
}
.mold-popup-head text:first-child {
  color: var(--app-text);
  font-size: 30rpx;
  font-weight: 800;
}
.mold-popup-head text:last-child {
  margin-top: 4rpx;
  color: var(--app-text-muted);
  font-size: 21rpx;
}
.mold-popup-head button {
  width: 54rpx;
  height: 54rpx;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: var(--app-surface-soft);
}
.mold-popup-body {
  padding: 24rpx 20rpx;
}
.mold-popup-code {
  color: var(--app-text-secondary);
  font-size: 24rpx;
  font-weight: 700;
}
.mold-date-field {
  margin-top: 22rpx;
}
.mold-date-field > text {
  margin-bottom: 10rpx;
  color: var(--app-text-secondary);
  font-size: 23rpx;
  font-weight: 700;
}
.mold-date-input {
  justify-content: space-between;
  min-height: 72rpx;
  padding: 0 16rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 12rpx;
  background: #fff;
  color: var(--app-text);
  font-size: 25rpx;
}
.mold-popup-hint {
  display: block;
  margin-top: 20rpx;
  padding: 14rpx;
  border: 2rpx solid #fde68a;
  border-radius: 12rpx;
  background: #fffbeb;
  color: #92400e;
  font-size: 21rpx;
  line-height: 1.5;
}
.mold-popup-foot {
  gap: 14rpx;
  padding: 16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom));
  border-top: 2rpx solid var(--app-border);
}
.mold-popup-foot button {
  flex: 1;
  min-width: 0;
  min-height: 70rpx;
  margin: 0;
  padding: 0 16rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 12rpx;
  background: var(--app-surface-soft);
  color: var(--app-text-secondary);
  font-size: 25rpx;
  font-weight: 700;
  line-height: 66rpx;
}
.mold-popup-foot button.primary {
  border-color: var(--app-primary);
  background: var(--app-primary);
  color: #fff;
}
.preview-popup {
  max-height: 80vh;
}
.preview-scroll {
  max-height: 58vh;
  padding: 20rpx;
  box-sizing: border-box;
}
.preview-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10rpx;
}
.preview-summary > view {
  padding: 14rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 12rpx;
  background: var(--app-surface-soft);
}
.preview-summary text {
  display: block;
  color: var(--app-text-muted);
  font-size: 20rpx;
}
.preview-summary text:last-child {
  margin-top: 5rpx;
  color: var(--app-text);
  font-size: 25rpx;
  font-weight: 800;
}
.preview-order {
  margin-top: 14rpx;
  padding: 16rpx;
  border: 2rpx solid var(--app-border);
  border-radius: 12rpx;
}
.preview-order > text:first-child {
  color: var(--app-text);
  font-size: 25rpx;
  font-weight: 800;
  word-break: break-all;
}
.preview-order > text:nth-child(2),
.preview-order view text {
  margin-top: 6rpx;
  color: var(--app-text-secondary);
  font-size: 21rpx;
  line-height: 1.4;
  word-break: break-all;
}

.mold-group-head {
  gap: 0;
}

.mold-group-head > * + * {
  margin-left: 16rpx;
}

.option-head,
.option-footer,
.status-pill,
.option-progress {
  gap: 0;
}

.option-head > * + *,
.option-footer > * + * {
  margin-left: 14rpx;
}

.status-pill > * + * {
  margin-left: 8rpx;
}

.option-meta-grid {
  gap: 0;
}

.option-meta-grid > *:not(:nth-child(3n + 1)) {
  margin-left: 10rpx;
}

.option-meta-grid > *:nth-child(n + 4) {
  margin-top: 10rpx;
}

.option-progress > * + * {
  margin-left: 16rpx;
}

.time-grid {
  gap: 0;
}

.time-grid > *:not(:nth-child(2n + 1)) {
  margin-left: 10rpx;
}

.time-grid > *:nth-child(n + 3) {
  margin-top: 10rpx;
}

.progress-bar-row {
  gap: 0;
}

.progress-bar-row > * + * {
  margin-left: 14rpx;
}

.popup-head {
  gap: 0;
}

.popup-head > * + * {
  margin-left: 16rpx;
}

.filter-actions {
  gap: 0;
}

.filter-actions > * + * {
  margin-left: 16rpx;
}
/* #endif */

/* #ifdef APP-PLUS */
/* App端弹窗内gap支持不稳定，统一用margin补齐弹窗间距。 */
.popup-panel,.sheet,.selector-sheet,.detail-panel,.form-panel,.filter-panel,.option-panel { box-sizing:border-box; }
.popup-head,.sheet-head,.selector-head,.panel-head,.detail-card-head,.line-head,.line-control,.option-row,.picker-query,.inventory-query,.overview-card { gap:0; }
.popup-head > * + *,.sheet-head > * + *,.selector-head > * + *,.panel-head > * + *,.detail-card-head > * + *,.line-head > * + *,.line-control > * + *,.option-row > * + *,.picker-query > * + *,.inventory-query > * + *,.overview-card > * + * { margin-left:14rpx; }
.popup-head > view,.sheet-head > view,.selector-head > view,.panel-head > view { flex:1; min-width:0; }
.popup-close,.sheet-close { flex-shrink:0; }
.field-grid,.filter-field-grid,.detail-grid,.detail-line-grid,.two-col,.query-grid,.form-grid,.choice-grid,.popup-stats,.preview-detail-grid,.message-notice-grid,.notice-mini-grid { display:flex; flex-wrap:wrap; gap:0; }
.field-grid > view,.filter-field-grid > view,.detail-grid > view,.detail-line-grid > view,.two-col > view,.query-grid > view,.form-grid > view,.choice-grid > view,.popup-stats > view,.preview-detail-grid > view,.message-notice-grid > view,.notice-mini-grid > view { width:48%; margin-right:4%; margin-bottom:14rpx; box-sizing:border-box; }
.field-grid > view:nth-child(2n),.filter-field-grid > view:nth-child(2n),.detail-grid > view:nth-child(2n),.detail-line-grid > view:nth-child(2n),.two-col > view:nth-child(2n),.query-grid > view:nth-child(2n),.form-grid > view:nth-child(2n),.choice-grid > view:nth-child(2n),.popup-stats > view:nth-child(2n),.preview-detail-grid > view:nth-child(2n),.message-notice-grid > view:nth-child(2n),.notice-mini-grid > view:nth-child(2n) { margin-right:0; }
.field-grid > .wide,.filter-field-grid > .wide,.detail-grid > .wide,.detail-line-grid > .wide,.two-col > .wide,.query-grid > .wide,.form-grid > .wide,.choice-grid > .wide,.detail-item.wide,.field-block.wide { width:100%; margin-right:0; }
.field-block,.detail-item,.filter-field,.query-field { min-width:0; }
.filter-actions,.form-actions,.confirm-actions,.popup-actions,.sheet-actions,.bottom-actions,.detail-actions,.notice-actions,.approval-actions { gap:0; }
.filter-actions > * + *,.form-actions > * + *,.confirm-actions > * + *,.popup-actions > * + *,.sheet-actions > * + *,.bottom-actions > * + *,.detail-actions > * + *,.notice-actions > * + *,.approval-actions > * + * { margin-left:14rpx; }
.selector-search,.picker-search { margin-top:16rpx; }
.selector-list > view + view,.picker-list > view + view,.option-list > view + view,.line-list > view + view,.detail-list > view + view,.notice-list > view + view,.chain-list > view + view,.flow-list > view + view { margin-top:12rpx; }
.selector-item,.picker-option,.option-card,.line-item,.detail-line,.notice-card,.chain-node,.chain-ledger,.flow-card { gap:0; }
.selector-item > * + *,.picker-option > * + *,.option-card > * + *,.line-item > * + *,.detail-line > * + *,.notice-card > * + *,.chain-node > * + *,.chain-ledger > * + *,.flow-card > * + * { margin-left:12rpx; }
.tag-row,.material-meta,.message-meta,.notice-meta { gap:0; }
.tag-row > *,.material-meta > *,.message-meta > *,.notice-meta > * { margin-right:10rpx; margin-bottom:10rpx; }
/* #endif */
.mold-popup { width:calc(100vw - 64rpx); max-width:620rpx; overflow:hidden; border-radius:12rpx; background:var(--app-surface); box-shadow:0 24rpx 60rpx rgba(15,23,42,.22); }
.mold-popup-head { display:flex; align-items:center; justify-content:space-between; min-height:92rpx; padding:0 24rpx; border-bottom:2rpx solid var(--app-border); }
.mold-popup-head > text { color:var(--app-text); font-size:30rpx; font-weight:800; }
.mold-popup-head button.mold-due-close { flex:0 0 auto; width:64rpx; height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:var(--app-surface-soft); }
.mold-popup-body { padding:24rpx; }
.mold-form-row { display:flex; align-items:center; min-height:72rpx; }
.mold-form-row + .mold-form-row { margin-top:18rpx; }
.mold-form-row > text { flex:0 0 132rpx; color:var(--app-text-secondary); font-size:24rpx; font-weight:700; }
.mold-form-row.required > text::before { content:'*'; margin-right:6rpx; color:var(--app-danger); }
.mold-readonly-value,.mold-date-input { flex:1; min-width:0; box-sizing:border-box; min-height:64rpx; padding:0 16rpx; border:2rpx solid var(--app-border); border-radius:8rpx; background:var(--app-surface-soft); color:var(--app-text-muted); font-size:24rpx; line-height:60rpx; }
.mold-form-row picker { flex:1; min-width:0; }
.mold-date-input { display:flex; align-items:center; justify-content:space-between; background:#fff; color:var(--app-text); line-height:1; }
.mold-popup-hint { margin-top:22rpx; padding:16rpx; border-radius:8rpx; background:#fff7ed; color:#d97706; font-size:22rpx; font-weight:600; line-height:1.55; }
.mold-popup-foot { display:flex; justify-content:flex-end; gap:14rpx; padding:16rpx 24rpx 22rpx; border-top:2rpx solid var(--app-border); }
.mold-popup-foot button { min-width:132rpx; min-height:64rpx; margin:0; padding:0 18rpx; border:2rpx solid var(--app-border); border-radius:8rpx; background:#fff; color:var(--app-text-secondary); font-size:24rpx; font-weight:700; line-height:60rpx; }
.mold-popup-foot button.primary { border-color:var(--app-primary); background:var(--app-primary); color:#fff; }
.mold-popup-foot button[disabled],.mold-due-close[disabled] { opacity:.55; }
.preview-sheet { width:100vw; height:88vh; max-height:calc(100vh - env(safe-area-inset-top)); display:flex; flex-direction:column; overflow:hidden; background:var(--app-surface); }
.preview-sheet-head,.preview-sheet-foot { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; }
.preview-sheet-head { min-height:96rpx; padding:18rpx 24rpx; border-bottom:2rpx solid var(--app-border); }
.preview-sheet-head > view { min-width:0; flex:1; }
.preview-sheet-head text { display:block; }
.preview-sheet-head text:first-child { color:var(--app-text); font-size:31rpx; font-weight:800; }
.preview-sheet-head text:last-child { margin-top:4rpx; color:var(--app-text-muted); font-size:22rpx; }
.preview-sheet-head button { flex:0 0 auto; width:56rpx; height:56rpx; margin:0; padding:0; border:0; border-radius:50%; background:var(--app-surface-soft); }
.preview-sheet-head button.preview-close-button { width:64rpx; height:64rpx; display:flex; align-items:center; justify-content:center; color:#64748b; line-height:1; }
.preview-sheet-body { flex:1; min-height:0; padding:20rpx 24rpx; box-sizing:border-box; }
.preview-sheet .preview-summary { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.preview-sheet .preview-summary > view { min-width:0; padding:14rpx; border:2rpx solid var(--app-border); border-radius:10rpx; background:var(--app-surface-soft); }
.preview-sheet .preview-summary text { display:block; color:var(--app-text-muted); font-size:20rpx; }
.preview-sheet .preview-summary text:last-child { margin-top:5rpx; color:var(--app-text); font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-order-list { margin-top:18rpx; }
.preview-order-card { padding:16rpx; border:2rpx solid var(--app-border); border-radius:12rpx; background:#fff; }
.preview-order-card + .preview-order-card { margin-top:14rpx; }
.preview-order-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.preview-order-head > view { min-width:0; flex:1; }
.preview-order-head text { display:block; }
.preview-order-head > view text:first-child { color:var(--app-text); font-size:26rpx; font-weight:800; word-break:break-all; }
.preview-order-head > view text:last-child { margin-top:5rpx; color:var(--app-text-muted); font-size:21rpx; }
.preview-order-head > text { flex:0 0 auto; padding:5rpx 10rpx; border-radius:999rpx; background:var(--app-primary-soft); color:var(--app-primary); font-size:20rpx; font-weight:700; }
.preview-order-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10rpx; margin-top:14rpx; }
.preview-order-grid > view { min-width:0; padding:12rpx; border-radius:8rpx; background:var(--app-surface-soft); }
.preview-order-grid > view.wide { grid-column:1 / -1; }
.preview-order-grid text { display:block; }
.preview-order-grid text:first-child { color:var(--app-text-muted); font-size:20rpx; }
.preview-order-grid text:last-child { margin-top:4rpx; color:var(--app-text-secondary); font-size:22rpx; font-weight:700; line-height:1.35; word-break:break-all; }
.preview-sheet-foot { padding:16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); border-top:2rpx solid var(--app-border); }
.preview-sheet-foot button { width:180rpx; min-height:70rpx; margin-left:auto; padding:0 18rpx; border:2rpx solid var(--app-primary); border-radius:10rpx; background:var(--app-primary); color:#fff; font-size:25rpx; font-weight:700; line-height:66rpx; }
.order-detail-sheet { width:100vw; height:88vh; max-height:calc(100vh - env(safe-area-inset-top)); display:flex; flex-direction:column; overflow:hidden; background:var(--app-surface); }
.order-detail-sheet-head,.order-detail-sheet-foot { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; }
.order-detail-sheet-head { min-height:96rpx; padding:18rpx 24rpx; border-bottom:2rpx solid var(--app-border); }
.order-detail-sheet-head > view { flex:1; min-width:0; }
.order-detail-sheet-head text { display:block; }
.order-detail-sheet-head text:first-child { color:var(--app-text); font-size:31rpx; font-weight:800; }
.order-detail-sheet-head text:last-child { margin-top:4rpx; overflow:hidden; color:var(--app-text-muted); font-size:22rpx; text-overflow:ellipsis; white-space:nowrap; }
.order-detail-sheet-body { flex:1; min-height:0; padding:20rpx 24rpx; box-sizing:border-box; }
.detail-status-row { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; padding-bottom:18rpx; border-bottom:2rpx solid var(--app-border); }
.detail-status-row > view:first-child { flex:1; min-width:0; }
.detail-status-row > view:first-child text { display:block; color:var(--app-text-secondary); font-size:23rpx; line-height:1.45; word-break:break-all; }
.detail-status-row > view:first-child text + text { margin-top:6rpx; color:var(--app-danger); font-size:21rpx; }
.detail-status-row .status-pill { flex:0 0 auto; }
.detail-popup-section + .detail-popup-section { margin-top:22rpx; }
.detail-popup-section-title { display:block; margin-bottom:12rpx; color:var(--app-text); font-size:26rpx; font-weight:800; }
.detail-popup-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12rpx; }
.detail-popup-grid > view { min-width:0; padding:14rpx; border:2rpx solid var(--app-border); border-radius:10rpx; background:var(--app-surface-soft); }
.detail-popup-grid > view.wide { grid-column:1 / -1; }
.detail-popup-grid text { display:block; }
.detail-popup-grid text:first-child { color:var(--app-text-muted); font-size:20rpx; }
.detail-popup-grid text:last-child { margin-top:5rpx; color:var(--app-text); font-size:23rpx; font-weight:700; line-height:1.4; word-break:break-all; }
.detail-popup-grid .material-source-tag { margin-top:5rpx; width:fit-content; padding:3rpx 14rpx; border-radius:8rpx; font-size:21rpx; font-weight:700; line-height:1.5; }
.detail-popup-grid .material-source-tag.scrap { color:#d97706; background:rgba(217,119,6,0.12); }
.detail-popup-grid .material-source-tag.supplier { color:#2563eb; background:rgba(37,99,235,0.12); }
.detail-popup-actions { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10rpx; }
.detail-popup-actions .inline-action-button { width:100%; }
.order-detail-sheet-foot { padding:16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); border-top:2rpx solid var(--app-border); }
.order-detail-sheet-foot button { width:180rpx; min-height:70rpx; margin-left:auto; padding:0 18rpx; border:2rpx solid var(--app-primary); border-radius:10rpx; background:var(--app-primary); color:#fff; font-size:25rpx; font-weight:700; line-height:66rpx; }
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
