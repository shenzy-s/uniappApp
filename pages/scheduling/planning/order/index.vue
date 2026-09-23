<template>
  <view class="page">
    <z-paging
      ref="paging"
      v-model="visibleOperations"
      class="page-paging"
      bg-color="#f4f7fb"
      :fixed="true"
      :auto="false"
      :default-page-size="30"
      :refresher-enabled="true"
      :safe-area-inset-bottom="true"
      :show-refresher-when-reload="true"
      :hide-empty-view="true"
      loading-more-no-more-text="没有更多工序了"
      loading-more-default-text="上拉查看更多"
      @query="queryOperations"
    >
      <view class="top-panel">
        <view class="summary-card">
          <view class="summary-main">
            <text class="breadcrumb">排产管理 / 计划排产</text>
            <text class="page-title">订单排程</text>
            <text class="page-subtitle">同步电脑端订单排程，支持订单、零件、工序三层联动和 APS 排程动作</text>
          </view>
          <view class="summary-badge">
            <text>{{ filteredOrders.length }}</text>
            <text>订单</text>
          </view>
        </view>

        <view v-if="warningCount" class="warning-card">
          <view class="warning-head">
            <uni-icons type="info" size="18" color="#b45309" />
            <text>人员/设备空闲预警 {{ warningCount }} 条</text>
          </view>
          <text class="warning-desc">单机空闲 {{ warningDetail.resourceIdle }} 条，多人多设备冲突 {{ warningDetail.workerConflict }} 条</text>
        </view>

        <view class="selector-card">
          <view class="section-head">
            <view>
              <text class="section-title">订单信息</text>
              <text class="section-tip">搜索订单号、项目号、模具号，选择后联动加载零件</text>
            </view>
            <button class="icon-btn" @click="openFilter">
              <uni-icons type="settings" size="19" color="#2563eb" />
            </button>
          </view>

          <view class="search-row">
            <uni-easyinput v-model="orderSearch" placeholder="搜索订单号 / 项目号 / 模具号" :input-border="false" :styles="inputStyles" @confirm="handleSearchConfirm" />
          <button class="soft-btn refresh-btn app-refresh-button" @click="reloadAll">
            <uni-icons type="refresh" size="17" color="#2563eb" />
            <text>刷新</text>
          </button>
          </view>

          <scroll-view scroll-x class="status-scroll">
            <view class="status-row">
              <button
                v-for="item in orderStatusOptions"
                :key="item.value"
                :class="orderStatus === item.value ? 'status-chip active' : 'status-chip'"
                @click="setOrderStatus(item.value)"
              >
                {{ item.text }}
              </button>
            </view>
          </scroll-view>

          <view v-if="loading" class="empty-mini">
            <text>订单加载中...</text>
          </view>
          <view v-else-if="visibleOrders.length" class="order-list">
            <view
              v-for="item in visibleOrders"
              :key="item.name"
              :class="selectedOrderName === item.name ? 'order-card active' : 'order-card'"
              @click="selectOrder(item.name)"
            >
              <view class="order-head">
                <view class="order-title-wrap">
                  <text class="order-title">{{ displayText(item.gongdan_id || item.name) }}</text>
                  <text class="order-subtitle">{{ displayText(item.project_code, '未关联项目') }} / {{ displayText(item.mold_code, '未关联模具') }}</text>
                </view>
                <view :class="['status-badge', statusClass(item.scheduling_status || item.status)]">
                  <text>{{ orderStatusText(item.scheduling_status || item.status) }}</text>
                </view>
              </view>
              <view class="meta-grid">
                <view :class="['type-card', orderTypeClass(item)]"><text>工单类型</text><text class="type-badge">{{ orderTypeText(item) }}</text></view>
                <view><text>优先级</text><text>{{ displayText(item.priority, '0') }}</text></view>
                <view><text>钢料</text><text>{{ displayText(item.steel_material) }}</text></view>
                <view><text>计划完成</text><text>{{ dateText(item.due || item.due_date || item.planned_completion_time) }}</text></view>
                <view><text>模具号</text><text>{{ displayText(item.mold_code) }}</text></view>
              </view>
            </view>
          </view>

          <button v-if="filteredOrders.length > visibleOrders.length" class="more-btn" @click="showMoreOrders">
            展开更多订单（{{ filteredOrders.length - visibleOrders.length }}）
          </button>
          <view v-if="!loading && ordersLoaded && !filteredOrders.length" class="empty-mini">
            <text>暂无匹配订单</text>
          </view>
        </view>

        <view class="selector-card">
          <view class="section-head">
            <view>
              <text class="section-title">工件清单</text>
              <text class="section-tip">{{ selectedOrderName ? `订单 ${selectedOrderName} 下属工件` : '请先选择一个订单' }}</text>
            </view>
            <view class="switch-wrap">
              <text>同模具</text>
              <switch :checked="expandSameMoldParts" color="#2563eb" :disabled="!selectedOrderName" @change="toggleExpandSameMold" />
            </view>
          </view>

          <picker mode="selector" :range="partCategoryLabels" :value="partCategoryIndex" :disabled="!parts.length" @change="handlePartCategoryChange">
            <view :class="parts.length ? 'picker-field' : 'picker-field disabled'">
              <text>{{ partCategory }}</text>
              <uni-icons type="down" size="15" color="#94a3b8" />
            </view>
          </picker>

          <view v-if="partsLoading" class="empty-mini">
            <text>工件加载中...</text>
          </view>
          <scroll-view v-else-if="filteredParts.length" scroll-x class="part-scroll">
            <view class="part-row">
              <view
                v-for="item in filteredParts"
                :key="item.name"
                :class="selectedPartName === item.name ? 'part-card active' : 'part-card'"
                @click="selectPart(item.name)"
              >
                <view class="part-head">
                  <text>{{ displayText(item.name) }}</text>
                  <view :class="['dot-badge', statusClass(item.scheduling_status || 'pending')]"></view>
                </view>
                <text class="part-desc">{{ displayText(item.description, '暂无描述') }}</text>
                <view class="part-tags">
                  <text>{{ normalizePartCategory(item.subcategory) }}</text>
                  <text>{{ precisionText(item.precision_grade) }}</text>
                </view>
                <view class="part-meta">
                  <text>数量 {{ displayText(item.quantity, '-') }}</text>
                  <text>状态 {{ orderStatusText(item.scheduling_status || 'pending') }}</text>
                  <text>硬度 {{ displayText(item.material_hardness) }}</text>
                  <text>重量 {{ displayText(item.weight) }}</text>
                  <text>{{ dimensionText(item) }}</text>
                </view>
              </view>
            </view>
          </scroll-view>

          <view v-if="selectedOrderName && !parts.length && !partsLoading" class="empty-mini">
            <text>该订单下暂无工件数据</text>
          </view>
          <view v-if="selectedOrderName && parts.length && !filteredParts.length && !partsLoading" class="empty-mini">
            <text>当前分类下暂无工件</text>
          </view>
        </view>

        <view class="action-card">
          <view class="section-head">
            <view>
              <text class="section-title">排程操作</text>
              <text class="section-tip">{{ actionScopeText }}</text>
            </view>
          </view>
          <view class="action-grid">
            <button class="primary-btn" :disabled="actionLoading === 'run'" @click="runSchedule">
              {{ actionLoading === 'run' ? '排程中' : 'APS排程' }}
            </button>
            <button class="soft-btn" :disabled="actionLoading === 'batch-run'" @click="runBatchSchedule">
              {{ actionLoading === 'batch-run' ? '批量中' : '批量排程' }}
            </button>
            <button class="soft-btn" :disabled="actionLoading === 'reschedule'" @click="reschedulePart">
              {{ actionLoading === 'reschedule' ? '重排中' : 'APS重排' }}
            </button>
            <button class="danger-btn" :disabled="actionLoading === 'cancel'" @click="confirmCancelSchedule">
              {{ actionLoading === 'cancel' ? '取消中' : '取消排程' }}
            </button>
          </view>
        </view>

        <view class="result-head-card">
          <view>
            <text class="section-title">工序工时明细</text>
            <text class="section-tip">{{ operationTipText }}</text>
          </view>
          <view v-if="operationMatchSummary.total" class="match-tags">
            <text>首推 {{ operationMatchSummary.matched }}/{{ operationMatchSummary.total }}</text>
            <text>候选 {{ operationMatchSummary.candidateCount }}</text>
            <text>已排 {{ operationMatchSummary.scheduledCount }}</text>
          </view>
        </view>

        <view v-if="otherExceptionalParts.length" class="notice-card">
          <text class="notice-title">同工单仍有 {{ otherExceptionalParts.length }} 个零件存在未排工序</text>
          <text class="notice-desc">{{ otherExceptionalParts.map((item) => `${item.name} ${orderStatusText(item.scheduling_status)}`).join('；') }}</text>
        </view>
      </view>

      <view v-if="operationsLoading" class="state-card empty-card">
        <uni-icons type="spinner-cycle" size="32" color="#94a3b8" />
        <text class="empty-title">工序加载中</text>
        <text class="empty-desc">正在同步电脑端订单排程工序工时明细</text>
      </view>

      <view v-else-if="showSelectPartHint" class="state-card empty-card">
        <uni-icons type="info" size="32" color="#94a3b8" />
        <text class="empty-title">请选择工件</text>
        <text class="empty-desc">选择订单和工件后，会显示工序工时明细列表</text>
      </view>

      <view v-else-if="showEmpty" class="state-card empty-card">
        <uni-icons type="calendar" size="32" color="#94a3b8" />
        <text class="empty-title">{{ emptyTitle }}</text>
        <text class="empty-desc">{{ emptyDesc }}</text>
      </view>

      <view
        v-for="(item, index) in visibleOperations"
        :key="rowKey(item, index)"
        class="operation-card"
        @click="openOperationDetail(item)"
      >
        <view class="operation-head">
          <view class="sequence">{{ item.displaySequence || index + 1 }}</view>
          <view class="operation-main">
            <text class="operation-title">{{ displayText(item.name, '未命名工序') }}</text>
            <text class="operation-subtitle">{{ displayText(item.process_type, '未分类') }} / {{ outsourcedText(item) }}</text>
          </view>
          <view :class="['status-badge', statusClass(item.business_status || item.mo_status)]">
            <text>{{ moStatusText(item.business_status || item.mo_status) }}</text>
          </view>
        </view>
        <view class="operation-grid">
          <view><text>标准工时</text><text>{{ displayText(item.standard_duration_display) }}</text></view>
          <view><text>模拟工时</text><text>{{ displayText(item.simulated_duration_display) }}</text></view>
          <view><text>预留时间</text><text>{{ displayText(item.reserve_hours_display) }}</text></view>
          <view><text>分配机台</text><text>{{ displayText(item.resource) }}</text></view>
          <view><text>对应人员</text><text>{{ formatAssignedWorkerNames(item) }}</text></view>
          <view><text>计划开始</text><text>{{ dateText(item.startdate) }}</text></view>
          <view><text>计划结束</text><text>{{ dateText(item.enddate) }}</text></view>
          <view><text>面别明细</text><text>{{ displayText(item.face_name) }}</text></view>
        </view>
        <view class="machine-line">
          <view>
            <text>首推设备</text>
            <text>{{ displayText(item.recommendedMachine, '暂无匹配') }}</text>
          </view>
          <uni-icons type="right" size="16" color="#cbd5e1" />
        </view>
        <view v-if="item.machineCandidates?.length" class="candidate-row">
          <text v-for="candidate in item.machineCandidates" :key="`${rowKey(item, index)}-${candidate.machine}`" :class="candidate.primary ? 'candidate primary' : 'candidate'">
            {{ candidate.machine }}
          </text>
        </view>
      </view>

      <view class="page-bottom-space"></view>
    </z-paging>

    <uni-popup ref="filterPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">筛选订单</text>
            <text class="popup-subtitle">按电脑端订单排程的订单状态筛选</text>
          </view>
          <button class="popup-close" @click="closeFilter">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="field-block">
          <text class="label">关键字</text>
          <uni-easyinput v-model="draftFilter.search" placeholder="订单号 / 项目号 / 模具号" :input-border="false" :styles="inputStyles" />
        </view>
        <view class="field-block">
          <text class="label">订单状态</text>
          <uni-data-checkbox v-model="draftFilter.status" mode="button" :localdata="orderStatusCheckboxOptions" selected-color="#2563eb" />
        </view>
        <view class="filter-actions">
          <button class="ghost-btn action-btn" @click="resetFilter">重置</button>
          <button class="primary-btn action-btn" @click="applyFilter">应用</button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="popup-panel detail-panel">
        <view class="popup-head">
          <view>
            <text class="popup-title">{{ displayText(detail.name, '工序详情') }}</text>
            <text class="popup-subtitle">{{ displayText(detail.process_type) }} / {{ outsourcedText(detail) }}</text>
          </view>
          <button class="popup-close" @click="closeOperationDetail">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view scroll-y class="detail-scroll">
          <view class="detail-grid">
            <view class="detail-item"><text>序号</text><text>{{ displayText(detail.displaySequence || detail.sequence) }}</text></view>
            <view class="detail-item"><text>类型</text><text>{{ displayText(detail.type) }}</text></view>
            <view class="detail-item"><text>标准工时</text><text>{{ displayText(detail.standard_duration_display) }}</text></view>
            <view class="detail-item"><text>模拟工时</text><text>{{ displayText(detail.simulated_duration_display) }}</text></view>
            <view class="detail-item"><text>预留时间</text><text>{{ displayText(detail.reserve_hours_display) }}</text></view>
            <view class="detail-item"><text>分配机台</text><text>{{ displayText(detail.resource) }}</text></view>
            <view class="detail-item"><text>对应人员</text><text>{{ formatAssignedWorkerNames(detail) }}</text></view>
            <view class="detail-item"><text>首推设备</text><text>{{ displayText(detail.recommendedMachine) }}</text></view>
            <view class="detail-item"><text>面别明细</text><text>{{ displayText(detail.face_name) }}</text></view>
            <view class="detail-item"><text>计划开始</text><text>{{ dateText(detail.startdate) }}</text></view>
            <view class="detail-item"><text>计划结束</text><text>{{ dateText(detail.enddate) }}</text></view>
            <view class="detail-item"><text>排产状态</text><text>{{ moStatusText(detail.business_status || detail.mo_status) }}</text></view>
          </view>
          <view class="field-block">
            <text class="label">候选设备</text>
            <view class="candidate-row detail-candidates">
              <text v-for="candidate in detail.machineCandidates || []" :key="candidate.machine" :class="candidate.primary ? 'candidate primary' : 'candidate'">
                {{ candidate.machine }}
              </text>
              <text v-if="!detail.machineCandidates?.length" class="muted-text">暂无候选设备</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import { orderSchedulingApi } from '../../api/scheduling/orderScheduling'
import { useToast } from '../../hooks/useToast'
import { authGuard } from '../../router/guard'

const ALL_PART_CATEGORY = '全部'
const paging = ref(null)
const filterPopup = ref(null)
const detailPopup = ref(null)
const toast = useToast()

const initialized = ref(false)
const loading = ref(false)
const partsLoading = ref(false)
const operationsLoading = ref(false)
const ordersLoaded = ref(false)
const actionLoading = ref('')
const orderSearch = ref('')
const orderStatus = ref('')
const orderVisibleCount = ref(4)
const orders = ref([])
const parts = ref([])
const operations = ref([])
const machineAssignments = ref([])
const schedulingSolver = ref(null)
const selectedOrderName = ref('')
const selectedPartName = ref('')
const partCategory = ref(ALL_PART_CATEGORY)
const expandSameMoldParts = ref(false)
const visibleOperations = ref([])
const schedulingWarnings = ref(createEmptySchedulingWarnings())
const detail = ref({})
const draftFilter = reactive({ search: '', status: '' })

const inputStyles = {
  backgroundColor: '#f8fafc',
  borderColor: '#dbe5f1',
  borderRadius: '18rpx',
  color: '#0f172a',
}

const orderStatusOptions = [
  { value: '', text: '全部' },
  { value: 'pending', text: '待排产' },
  { value: 'partial', text: '部分排产' },
  { value: 'scheduled', text: '已排未开工' },
  { value: 'delayed', text: '延期' },
  { value: 'running', text: '生产中' },
  { value: 'paused', text: '暂停中' },
  { value: 'sendback', text: '已派回' },
  { value: 'completed', text: '已完成' },
  { value: 'canceled', text: '已取消' },
]
const orderStatusCheckboxOptions = orderStatusOptions.map((item) => ({ value: item.value, text: item.text }))

const filteredOrders = computed(() => {
  let list = orders.value
  const keyword = trimText(orderSearch.value).toLowerCase()
  if (keyword) {
    list = list.filter((item) => [
      item.gongdan_id,
      item.project_code,
      item.mold_code,
      item.name,
    ].some((value) => trimText(value).toLowerCase().includes(keyword)))
  }
  if (orderStatus.value) {
    list = list.filter((item) => trimText(item.scheduling_status || item.status) === orderStatus.value)
  }
  return list
})
const visibleOrders = computed(() => filteredOrders.value.slice(0, orderVisibleCount.value))
const filteredOrderNames = computed(() => filteredOrders.value.map((item) => trimText(item.name)).filter(Boolean))
const selectedOrderRecord = computed(() => orders.value.find((item) => item.name === selectedOrderName.value) || null)
const partCategoryOptions = computed(() => [ALL_PART_CATEGORY, ...new Set(parts.value.map((item) => normalizePartCategory(item.subcategory)))])
const partCategoryLabels = computed(() => partCategoryOptions.value)
const partCategoryIndex = computed(() => Math.max(0, partCategoryOptions.value.findIndex((item) => item === partCategory.value)))
const filteredParts = computed(() => {
  if (partCategory.value === ALL_PART_CATEGORY) return parts.value
  return parts.value.filter((item) => normalizePartCategory(item.subcategory) === partCategory.value)
})
const selectedPartRecord = computed(() => parts.value.find((item) => item.name === selectedPartName.value) || null)
const operationAssignmentMap = computed(() => {
  const map = new Map()
  machineAssignments.value.forEach((item) => {
    const key = trimText(item.operation_key) || trimText(item.operation)
    if (key) map.set(key, item)
  })
  return map
})
const operationsWithAssignments = computed(() => operations.value.map((operation, index) => {
  const assignment = operationAssignmentMap.value.get(operation.operation_key) || operationAssignmentMap.value.get(operation.name) || {}
  const allCandidates = Array.isArray(assignment.candidates) ? assignment.candidates.slice() : []
  return {
    ...operation,
    standard_duration_display: operation.standard_duration_display || operation.duration_display || operation.duration || '',
    simulated_duration_display: operation.simulated_duration_display || operation.simulated_duration || '',
    reserve_hours_display: operation.reserve_hours_display || operation.reserve_hours || '',
    assigned_worker_display: operation.assigned_worker_display || assignment.assigned_worker_display || '',
    assigned_worker_names: operation.assigned_worker_names || assignment.assigned_worker_names || [],
    displaySequence: index + 1,
    machineCandidates: allCandidates.slice(0, 6),
    recommendedMachine: operation.recommended_machine || operation.recommendedMachine || allCandidates[0]?.machine || '',
    recommendedMachineReason: allCandidates[0]?.reason || '',
    formalResourceBlocked: Boolean(assignment.formal_resource_blocked),
  }
}))
const operationMatchSummary = computed(() => {
  const total = operationsWithAssignments.value.length
  return {
    total,
    matched: operationsWithAssignments.value.filter((item) => item.recommendedMachine).length,
    candidateCount: operationsWithAssignments.value.reduce((sum, item) => sum + (item.machineCandidates?.length || 0), 0),
    scheduledCount: Number(schedulingSolver.value?.scheduled_count || 0),
  }
})
const warningCount = computed(() => Number(schedulingWarnings.value?.warning_count || 0))
const warningDetail = computed(() => ({
  resourceIdle: toArray(schedulingWarnings.value?.resource_idle_violations).length,
  workerConflict: toArray(schedulingWarnings.value?.worker_conflicts).length,
}))
const otherExceptionalParts = computed(() => parts.value.filter((item) => {
  if (item.name === selectedPartName.value) return false
  const status = trimText(item.scheduling_status || item.status)
  return ['pending', 'partial', 'delayed'].includes(status) || Number(item.unscheduled_count || 0) > 0
}))
const actionScopeText = computed(() => {
  if (!selectedOrderName.value) return '请选择订单和工件后执行单件排程'
  if (!selectedPartName.value) return `已选订单 ${selectedOrderName.value}，请选择工件`
  return `订单 ${selectedOrderName.value} / 工件 ${selectedPartName.value}`
})
const operationTipText = computed(() => {
  if (!selectedPartName.value) return '请选择工件后查看工艺路线'
  return `工件 ${selectedPartName.value} 的工艺路线、工时和设备匹配`
})
const showSelectPartHint = computed(() => initialized.value && !operationsLoading.value && selectedOrderName.value && !selectedPartName.value)
const showEmpty = computed(() => initialized.value && !operationsLoading.value && selectedPartName.value && visibleOperations.value.length === 0)
const emptyTitle = computed(() => selectedPartName.value ? '暂无工序数据' : '请先选择工件')
const emptyDesc = computed(() => selectedPartName.value ? '该工件下暂无可展示的工艺路线' : '订单、工件选择后会显示工序工时明细')

function createEmptySchedulingWarnings() {
  return { resource_idle_violations: [], worker_conflicts: [], warning_count: 0 }
}
function toArray(value) { return Array.isArray(value) ? value : [] }
function pickList(source, keys = []) {
  if (Array.isArray(source)) return source
  if (!source || typeof source !== 'object') return []
  for (const key of keys) {
    if (Array.isArray(source[key])) return source[key]
  }
  const data = source.data
  if (Array.isArray(data)) return data
  if (data && typeof data === 'object') {
    for (const key of keys) {
      if (Array.isArray(data[key])) return data[key]
    }
    if (Array.isArray(data.rows)) return data.rows
    if (Array.isArray(data.list)) return data.list
    if (Array.isArray(data.results)) return data.results
  }
  if (Array.isArray(source.rows)) return source.rows
  if (Array.isArray(source.list)) return source.list
  if (Array.isArray(source.results)) return source.results
  return []
}
function trimText(value) { return value == null ? '' : String(value).trim() }
function displayText(value, fallback = '-') {
  const text = trimText(value)
  return text || fallback
}
function dateText(value) {
  const text = trimText(value)
  if (!text) return '-'
  return text.replace('T', ' ').slice(0, 16)
}
function normalizePartCategory(value) {
  return trimText(value) || '未分类'
}
function precisionText(value) {
  return trimText(value) === 'high' ? '高精度' : '标准'
}
function dimensionText(item = {}) {
  const values = [item.dimension_x, item.dimension_y, item.dimension_z].map(displayText)
  if (values.every((value) => value === '-')) return '尺寸 -'
  return values.join('x')
}
function orderStatusText(value) {
  return {
    pending: '待排产',
    partial: '部分排产',
    scheduled: '已排未开工',
    delayed: '延期',
    running: '生产中',
    paused: '暂停中',
    completed: '已完成',
    sendback: '已派回',
    inquiry: '询单',
    quote: '待报价',
    open: '待排产',
    closed: '已关闭',
    canceled: '已取消',
  }[trimText(value)] || '待排产'
}
function orderTypeKey(record = {}) {
  const source = trimText(record.source || record.source_type).toLowerCase()
  const rawType = trimText(
    record.work_order_type ||
    record.workOrderType ||
    record.gongdan_type ||
    record.gongdanType ||
    record.order_type ||
    record.orderType ||
    record.type
  )
  const type = rawType.toLowerCase()
  if (source === 'urgent_order' || type === 'urgent' || type === 'urgent_preplan' || type === 'urgent_preplan_order') return 'urgent'
  if (source === 'erp_preplan' || type === 'preplan' || type === 'external_preplan') return 'preplan'
  if (type === 'formal' || type === 'work_order' || type === 'production_order' || type === 'mo' || type === 'normal') return 'formal'
  if (type === 'trial') return 'trial'
  if (type === 'repair' || type === 'rework') return 'repair'
  return rawType ? 'custom' : 'formal'
}
function orderTypeText(record = {}) {
  const rawType = trimText(record.work_order_type || record.workOrderType || record.gongdan_type || record.gongdanType || record.order_type || record.orderType || record.type)
  const key = orderTypeKey(record)
  if (key === 'urgent') return '紧急预排工单'
  if (key === 'preplan') return '外部预排产工单'
  if (key === 'formal') return '正式工单'
  if (key === 'trial') return '试模工单'
  if (key === 'repair') return '返修工单'
  return displayText(rawType, '正式工单')
}
function orderTypeClass(record = {}) {
  return `type-${orderTypeKey(record)}`
}
function moStatusText(value) {
  return {
    proposed: '已排产',
    approved: '已批准',
    confirmed: '已确认',
    scheduled: '已排未开工',
    running: '生产中',
    paused: '暂停中',
    outsourced: '委外',
    sendback: '已派回',
    canceled: '已取消',
    completed: '已完成',
    closed: '已关闭',
  }[trimText(value)] || '待排'
}
function statusClass(value) {
  const status = trimText(value)
  if (['completed', 'confirmed'].includes(status)) return 'success'
  if (['scheduled', 'running', 'proposed'].includes(status)) return 'processing'
  if (['partial', 'paused', 'approved', 'outsourced'].includes(status)) return 'warning'
  if (['delayed', 'canceled'].includes(status)) return 'danger'
  return 'default'
}
function outsourcedText(item = {}) {
  if (!item?.is_outsourced) return '自制'
  return item.outsource_label || (item.outsource_mode === 'part' ? '零件委外' : '工序委外')
}
function formatAssignedWorkerNames(record = {}) {
  const names = Array.isArray(record.assigned_worker_names) ? record.assigned_worker_names.map(trimText).filter(Boolean) : []
  return names.length ? names.join(' / ') : displayText(record.assigned_worker_display)
}
function rowKey(item, index) {
  return item.operation_key || item.name || `${selectedPartName.value}-${index}`
}
function completePaging(list, pageNo, pageSize) {
  const pageRows = list.slice((pageNo - 1) * pageSize, pageNo * pageSize)
  if (paging.value?.completeByTotal) {
    paging.value.completeByTotal(pageRows, list.length)
    return
  }
  paging.value?.complete?.(pageRows)
}
function completePagingError(message) {
  paging.value?.complete?.(false)
  if (message) toast.showErrorToast(message)
}

async function loadOrders() {
  loading.value = true
  try {
    const previousOrder = selectedOrderName.value
    const response = await orderSchedulingApi.orders()
    orders.value = pickList(response?.data ?? response, ['orders']).map((item) => ({
      ...item,
      name: trimText(item.name || item.gongdan_id),
      gongdan_id: trimText(item.gongdan_id || item.name),
      project_code: trimText(item.project_code),
      mold_code: trimText(item.mold_code),
      work_order_type: trimText(item.work_order_type || item.workOrderType || item.gongdan_type || item.gongdanType || item.order_type || item.orderType || item.type),
      source_type: trimText(item.source_type || item.source),
    })).filter((item) => item.name)
    ordersLoaded.value = true
    if (previousOrder && orders.value.some((item) => item.name === previousOrder)) {
      selectedOrderName.value = previousOrder
    } else if (!selectedOrderName.value && filteredOrders.value.length) {
      await selectOrder(filteredOrders.value[0].name, { silent: true })
    }
  } catch (error) {
    toast.showErrorToast(error?.message || '加载订单失败')
  } finally {
    loading.value = false
  }
}
async function loadParts(orderName = selectedOrderName.value) {
  if (!orderName) {
    parts.value = []
    return
  }
  partsLoading.value = true
  try {
    const response = await orderSchedulingApi.parts(orderName, expandSameMoldParts.value)
    parts.value = pickList(response?.data ?? response, ['parts'])
    partCategory.value = ALL_PART_CATEGORY
    const preferred = pickPreferredPart(parts.value)
    if (preferred) await selectPart(preferred, { silent: true })
    else {
      selectedPartName.value = ''
      operations.value = []
      reloadPaging()
    }
  } catch (error) {
    parts.value = []
    selectedPartName.value = ''
    operations.value = []
    reloadPaging()
    toast.showErrorToast(error?.message || '加载零件失败')
  } finally {
    partsLoading.value = false
  }
}
async function loadOperations(partName = selectedPartName.value, orderName = selectedOrderName.value) {
  if (!partName) {
    operations.value = []
    machineAssignments.value = []
    schedulingSolver.value = null
    reloadPaging()
    return
  }
  operationsLoading.value = true
  try {
    const response = await orderSchedulingApi.operations(partName, orderName)
    const payload = response?.data ?? response ?? {}
    operations.value = pickList(payload, ['operations'])
    machineAssignments.value = pickList(payload, ['machine_assignments', 'machineAssignments'])
    schedulingSolver.value = response?.data?.solver || null
  } catch (error) {
    operations.value = []
    machineAssignments.value = []
    schedulingSolver.value = null
    toast.showErrorToast(error?.message || '加载工序失败')
  } finally {
    operationsLoading.value = false
    reloadPaging()
  }
}
function pickPreferredPart(list = []) {
  const exceptional = list.find((item) => ['pending', 'partial', 'delayed'].includes(trimText(item.scheduling_status || item.status)) || Number(item.unscheduled_count || 0) > 0)
  return trimText((exceptional || list[0] || {}).name)
}
async function refreshCurrentSelection() {
  const currentOrder = selectedOrderName.value
  const currentPart = selectedPartName.value
  await loadOrders()
  if (currentOrder && orders.value.some((item) => item.name === currentOrder)) {
    selectedOrderName.value = currentOrder
    await loadParts(currentOrder)
    if (currentPart && parts.value.some((item) => item.name === currentPart)) {
      selectedPartName.value = currentPart
      await loadOperations(currentPart, currentOrder)
    }
  }
}
async function reloadAll() {
  schedulingWarnings.value = createEmptySchedulingWarnings()
  await refreshCurrentSelection()
}
function reloadPaging() {
  nextTick(() => paging.value?.reload?.())
}
function queryOperations(pageNo, pageSize) {
  try {
    completePaging(operationsWithAssignments.value, pageNo, pageSize)
  } catch (error) {
    completePagingError(error?.message || '加载工序失败')
  }
}
async function selectOrder(name, options = {}) {
  if (!name) return
  if (selectedOrderName.value === name) {
    if (!parts.value.length) await loadParts(name)
    return
  }
  selectedOrderName.value = name
  selectedPartName.value = ''
  operations.value = []
  machineAssignments.value = []
  schedulingSolver.value = null
  schedulingWarnings.value = createEmptySchedulingWarnings()
  reloadPaging()
  await loadParts(name)
  if (!options.silent) toast.showToast('已切换订单')
}
async function selectPart(name, options = {}) {
  if (!name) return
  selectedPartName.value = name
  schedulingWarnings.value = createEmptySchedulingWarnings()
  await loadOperations(name, selectedOrderName.value)
  if (!options.silent) toast.showToast('已切换零件')
}
function handleSearchConfirm() {
  orderVisibleCount.value = 4
  const first = filteredOrders.value[0]
  if (first) selectOrder(first.name)
}
function setOrderStatus(value) {
  orderStatus.value = value
  orderVisibleCount.value = 4
}
function showMoreOrders() {
  orderVisibleCount.value += 4
}
async function toggleExpandSameMold(event) {
  expandSameMoldParts.value = Boolean(event.detail.value)
  await loadParts(selectedOrderName.value)
}
function handlePartCategoryChange(event) {
  const value = partCategoryOptions.value[Number(event.detail.value)] || ALL_PART_CATEGORY
  partCategory.value = value
  if (selectedPartName.value && !filteredParts.value.some((item) => item.name === selectedPartName.value)) {
    selectedPartName.value = ''
    operations.value = []
    reloadPaging()
  }
}
function openFilter() {
  draftFilter.search = orderSearch.value
  draftFilter.status = orderStatus.value
  filterPopup.value?.open?.('bottom')
}
function closeFilter() {
  filterPopup.value?.close?.()
}
function resetFilter() {
  draftFilter.search = ''
  draftFilter.status = ''
}
function applyFilter() {
  orderSearch.value = draftFilter.search
  orderStatus.value = draftFilter.status
  orderVisibleCount.value = 4
  closeFilter()
}
function validateSelection() {
  if (!selectedOrderName.value) {
    toast.showToast('请先选择订单')
    return false
  }
  if (!selectedPartName.value) {
    toast.showToast('请先选择零件')
    return false
  }
  return true
}
function handleActionResult(response, fallback) {
  const data = response?.data || {}
  if (data.success) {
    toast.showSuccessToast(data.message || fallback)
    return
  }
  toast.showToast(data.message || data.error || response?.msg || fallback)
}
async function runAction(action, loadingKey, fallback) {
  if (!validateSelection()) return
  actionLoading.value = loadingKey
  try {
    const response = await orderSchedulingApi.action(selectedOrderName.value, selectedPartName.value, action)
    schedulingWarnings.value = response?.data?.worker_warning_summary || createEmptySchedulingWarnings()
    handleActionResult(response, fallback)
    await refreshCurrentSelection()
  } catch (error) {
    toast.showErrorToast(error?.message || '排程操作失败')
  } finally {
    actionLoading.value = ''
  }
}
function runSchedule() {
  runAction('run', 'run', 'APS排程已完成')
}
async function runBatchSchedule() {
  if (!filteredOrderNames.value.length) {
    toast.showToast('当前没有可批量排程的订单')
    return
  }
  actionLoading.value = 'batch-run'
  try {
    const response = await orderSchedulingApi.batchAction(filteredOrderNames.value, 'run')
    schedulingWarnings.value = createEmptySchedulingWarnings()
    handleActionResult(response, '批量排程已完成')
    await refreshCurrentSelection()
  } catch (error) {
    toast.showErrorToast(error?.message || '批量排程失败')
  } finally {
    actionLoading.value = ''
  }
}
function reschedulePart() {
  runAction('reschedule', 'reschedule', 'APS重排已完成')
}
function confirmCancelSchedule() {
  if (!validateSelection()) return
  uni.showModal({
    title: '取消排程',
    content: `确认取消 ${selectedPartName.value} 的当前排程？`,
    confirmColor: '#ef4444',
    success: (res) => {
      if (res.confirm) runAction('cancel', 'cancel', '取消排程已完成')
    },
  })
}
function openOperationDetail(item) {
  detail.value = item || {}
  detailPopup.value?.open?.('bottom')
}
function closeOperationDetail() {
  detailPopup.value?.close?.()
}

watch([orderSearch, orderStatus], () => {
  if (filteredOrders.value.length && !filteredOrders.value.some((item) => item.name === selectedOrderName.value)) {
    selectOrder(filteredOrders.value[0].name, { silent: true })
  }
})

onMounted(async () => {
  initialized.value = await authGuard(['scheduling:order:list', 'scheduling:order:query', 'scheduling:smart:list', 'scheduling:preplan:query'])
  if (initialized.value) await loadOrders()
})
onShow(() => {
  if (initialized.value && !orders.value.length) loadOrders()
})
</script>

<style scoped>
.page { min-height:100vh; background:#f4f7fb; box-sizing:border-box; }
.page-paging { background:#f4f7fb; }
.top-panel { padding:20rpx 24rpx 10rpx; }
.summary-card,.selector-card,.action-card,.result-head-card,.operation-card,.state-card,.notice-card,.warning-card { background:#fff; border:2rpx solid #dbe5f1; border-radius:20rpx; box-shadow:0 10rpx 28rpx rgba(15,23,42,.04); }
.summary-card { padding:24rpx; display:flex; align-items:center; justify-content:space-between; gap:18rpx; }
.summary-main { flex:1; min-width:0; }
.breadcrumb { display:block; color:#2563eb; font-size:22rpx; font-weight:900; }
.page-title { display:block; margin-top:8rpx; color:#020617; font-size:38rpx; line-height:1.16; font-weight:900; }
.page-subtitle { display:block; margin-top:10rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.summary-badge { width:104rpx; height:104rpx; border-radius:24rpx; background:#eff6ff; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#2563eb; flex-shrink:0; }
.summary-badge text:first-child { font-size:34rpx; line-height:1; font-weight:900; }
.summary-badge text:last-child { margin-top:4rpx; font-size:21rpx; font-weight:800; }
.selector-card,.action-card,.result-head-card,.operation-card,.state-card,.notice-card,.warning-card { margin-top:18rpx; padding:22rpx; }
.section-head,.search-row,.order-head,.part-head,.operation-head,.machine-line,.filter-actions,.popup-head,.switch-wrap,.warning-head { display:flex; }
.section-head { align-items:flex-start; justify-content:space-between; gap:16rpx; }
.section-title { display:block; font-size:31rpx; line-height:1.3; font-weight:900; color:#0f172a; }
.section-tip,.empty-desc,.popup-subtitle { display:block; margin-top:8rpx; font-size:23rpx; line-height:1.45; color:#64748b; }
button::after { border:0; }
.icon-btn,.soft-btn,.primary-btn,.danger-btn,.ghost-btn,.popup-close,.status-chip,.more-btn { margin:0; padding:0; border:0; }
.icon-btn { width:64rpx; height:64rpx; border-radius:18rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.search-row { margin-top:18rpx; gap:12rpx; align-items:center; }
.search-row :deep(.uni-easyinput) { flex:1; min-width:0; }
.refresh-btn { width:74rpx; padding:0; flex-shrink:0; }
.soft-btn,.primary-btn,.danger-btn,.ghost-btn { height:66rpx; padding:0 24rpx; border-radius:16rpx; font-size:24rpx; font-weight:900; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.soft-btn { background:#eff6ff; color:#2563eb; border:2rpx solid #bfdbfe; }
.primary-btn { background:#2563eb; color:#fff; }
.danger-btn { background:#fff1f2; color:#e11d48; border:2rpx solid #fecdd3; }
.ghost-btn { background:#f8fafc; color:#475569; border:2rpx solid #dbe5f1; }
button[disabled] { opacity:.56; }
.status-scroll { margin-top:16rpx; white-space:nowrap; }
.status-row,.part-row,.candidate-row,.match-tags,.part-tags,.part-meta { display:flex; }
.status-row { gap:12rpx; }
.status-chip { flex-shrink:0; height:56rpx; padding:0 22rpx; border-radius:999rpx; background:#fff; border:2rpx solid #dbe5f1; color:#475569; font-size:22rpx; font-weight:900; }
.status-chip.active { background:#eff6ff; border-color:#93c5fd; color:#2563eb; }
.order-list { margin-top:16rpx; }
.order-card { padding:18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #e2e8f0; }
.order-card + .order-card { margin-top:14rpx; }
.order-card.active { background:#eff6ff; border-color:#60a5fa; box-shadow:0 10rpx 20rpx rgba(37,99,235,.08); }
.order-title-wrap,.operation-main { flex:1; min-width:0; }
.order-title,.operation-title { display:block; color:#0f172a; font-size:27rpx; line-height:1.32; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-subtitle,.operation-subtitle,.part-desc { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-badge { flex-shrink:0; min-width:94rpx; height:42rpx; padding:0 12rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.status-badge text { font-size:20rpx; font-weight:900; }
.status-badge.default { background:#f1f5f9; color:#64748b; }
.status-badge.processing { background:#eff6ff; color:#2563eb; }
.status-badge.warning { background:#fffbeb; color:#b45309; }
.status-badge.success { background:#ecfdf5; color:#16a34a; }
.status-badge.danger { background:#fff1f2; color:#e11d48; }
.meta-grid,.operation-grid,.detail-grid { display:grid; grid-template-columns:1fr 1fr; gap:12rpx; margin-top:16rpx; }
.meta-grid view,.operation-grid view,.detail-item { min-width:0; padding:14rpx; border-radius:14rpx; background:#fff; border:2rpx solid #eef2f7; }
.meta-grid text:first-child,.operation-grid text:first-child,.detail-item text:first-child { display:block; color:#64748b; font-size:20rpx; font-weight:800; }
.meta-grid text:last-child,.operation-grid text:last-child,.detail-item text:last-child { display:block; margin-top:7rpx; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.meta-grid .type-card { position:relative; overflow:hidden; }
.meta-grid .type-card::before { content:''; position:absolute; left:0; top:0; bottom:0; width:6rpx; border-radius:14rpx 0 0 14rpx; }
.meta-grid .type-badge { display:inline-flex; max-width:100%; min-height:36rpx; padding:0 14rpx; border-radius:10rpx; align-items:center; box-sizing:border-box; font-size:21rpx; line-height:34rpx; font-weight:900; }
.type-card.type-formal { background:#f8fbff; border-color:#cfe2ff; }
.type-card.type-formal::before,.type-card.type-formal .type-badge { background:#dbeafe; color:#1d4ed8; }
.type-card.type-urgent { background:#fffaf2; border-color:#fed7aa; }
.type-card.type-urgent::before,.type-card.type-urgent .type-badge { background:#ffedd5; color:#c2410c; }
.type-card.type-preplan { background:#fbfaff; border-color:#ddd6fe; }
.type-card.type-preplan::before,.type-card.type-preplan .type-badge { background:#ede9fe; color:#6d28d9; }
.type-card.type-trial { background:#f5fff9; border-color:#bbf7d0; }
.type-card.type-trial::before,.type-card.type-trial .type-badge { background:#dcfce7; color:#15803d; }
.type-card.type-repair { background:#fff7f8; border-color:#fecdd3; }
.type-card.type-repair::before,.type-card.type-repair .type-badge { background:#ffe4e6; color:#be123c; }
.type-card.type-custom { background:#f8fafc; border-color:#cbd5e1; }
.type-card.type-custom::before,.type-card.type-custom .type-badge { background:#e2e8f0; color:#475569; }
.more-btn { width:100%; height:64rpx; margin-top:14rpx; border-radius:16rpx; background:#f8fafc; border:2rpx dashed #bfdbfe; color:#2563eb; font-size:23rpx; font-weight:900; }
.empty-mini { margin-top:18rpx; padding:28rpx; border-radius:18rpx; background:#f8fafc; color:#64748b; font-size:24rpx; text-align:center; }
.switch-wrap { align-items:center; gap:8rpx; color:#475569; font-size:22rpx; font-weight:900; flex-shrink:0; }
.picker-field { width:100%; min-height:74rpx; margin-top:18rpx; padding:0 18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #dbe5f1; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.picker-field.disabled { opacity:.62; background:#f1f5f9; }
.picker-field > text { flex:1; min-width:0; color:#0f172a; font-size:25rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.picker-field :deep(.uni-icons) { flex:0 0 auto; margin-left:auto; }
.part-scroll { margin-top:16rpx; }
.part-row { width:100%; flex-direction:column; gap:14rpx; }
.part-card { width:100%; flex-shrink:0; padding:18rpx; border-radius:18rpx; background:#f8fafc; border:2rpx solid #e2e8f0; box-sizing:border-box; overflow:hidden; }
.part-card.active { background:#eff6ff; border-color:#60a5fa; }
.part-head { align-items:center; justify-content:space-between; gap:10rpx; }
.part-head text { flex:1; min-width:0; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.dot-badge { width:18rpx; height:18rpx; border-radius:50%; background:#94a3b8; flex-shrink:0; }
.dot-badge.processing { background:#2563eb; }
.dot-badge.warning { background:#f59e0b; }
.dot-badge.success { background:#16a34a; }
.dot-badge.danger { background:#e11d48; }
.part-tags { margin-top:12rpx; gap:8rpx; flex-wrap:wrap; min-width:0; }
.part-tags text,.part-meta text,.candidate,.match-tags text { max-width:100%; min-width:0; height:38rpx; padding:0 12rpx; border-radius:999rpx; background:#fff; border:2rpx solid #e2e8f0; color:#475569; font-size:20rpx; line-height:38rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.part-tags text,.part-meta text { flex:0 1 auto; }
.part-meta { margin-top:12rpx; gap:8rpx; flex-wrap:wrap; min-width:0; }
.part-meta text:last-child { flex-basis:100%; }
.action-card { border-color:#bfdbfe; background:#fbfdff; }
.action-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; margin-top:18rpx; }
.result-head-card { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.match-tags { flex-wrap:wrap; justify-content:flex-end; gap:8rpx; max-width:330rpx; }
.match-tags text { background:#eff6ff; border-color:#bfdbfe; color:#2563eb; }
.notice-card { background:#f8fbff; border-color:#bfdbfe; }
.notice-title { display:block; color:#2563eb; font-size:24rpx; font-weight:900; }
.notice-desc { display:block; margin-top:8rpx; color:#475569; font-size:22rpx; line-height:1.4; }
.warning-card { background:#fffbeb; border-color:#fde68a; }
.warning-head { align-items:center; gap:8rpx; color:#b45309; font-size:24rpx; font-weight:900; }
.warning-desc { display:block; margin-top:8rpx; color:#92400e; font-size:22rpx; line-height:1.4; }
.operation-card { margin:16rpx 24rpx 0; }
.sequence { width:50rpx; height:50rpx; margin-right:14rpx; border-radius:14rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:22rpx; font-weight:900; flex-shrink:0; }
.machine-line { margin-top:14rpx; padding:14rpx 16rpx; border-radius:14rpx; background:#f8fafc; border:2rpx solid #eef2f7; align-items:center; justify-content:space-between; gap:12rpx; }
.machine-line view { flex:1; min-width:0; }
.machine-line text:first-child { display:block; color:#64748b; font-size:20rpx; font-weight:800; }
.machine-line text:last-child { display:block; margin-top:6rpx; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.candidate-row { flex-wrap:wrap; gap:8rpx; margin-top:14rpx; }
.candidate.primary { background:#ecfdf5; border-color:#bbf7d0; color:#15803d; }
.state-card { margin:16rpx 24rpx 0; min-height:260rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
.empty-title { display:block; margin-top:16rpx; color:#0f172a; font-size:29rpx; font-weight:900; }
.page-bottom-space { height:42rpx; }
.popup-panel { max-height:88vh; padding:26rpx 24rpx calc(30rpx + env(safe-area-inset-bottom)); border-radius:28rpx 28rpx 0 0; box-sizing:border-box; }
.popup-head { align-items:flex-start; justify-content:space-between; gap:16rpx; margin-bottom:22rpx; }
.popup-title { display:block; color:#0f172a; font-size:32rpx; font-weight:900; line-height:1.25; }
.popup-close { width:56rpx; height:56rpx; border-radius:50%; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.field-block { margin-top:18rpx; }
.label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.filter-actions { gap:14rpx; margin-top:24rpx; }
.action-btn { flex:1; }
.detail-panel { min-height:62vh; }
.detail-scroll { max-height:54vh; }
.detail-candidates { margin-top:0; }
.muted-text { color:#94a3b8; font-size:23rpx; }

.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; }
.page-paging { height:100%; min-height:0; }
</style>
