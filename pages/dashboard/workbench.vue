<template>
  <view :class="props.embedded ? 'page embedded' : 'page'">
    <workbench-reminder v-if="!props.embedded" />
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
      :loading-more-enabled="false"
      :show-loading-more-no-more-view="false"
      empty-view-text="暂无工作台事项"
      @query="queryWorkbench"
    >
      <view class="scroll-content">
        <view class="welcome-card">
          <view class="avatar-box">
            <image v-if="avatarUrl" :src="avatarUrl" mode="aspectFill" />
            <text v-else>{{ displayName.slice(0, 1) }}</text>
          </view>
          <view class="welcome-main">
            <text class="welcome-title">{{ greeting }}，{{ displayName }}</text>
            <text class="welcome-meta">{{ deptName || '当前未绑定部门' }}</text>
            <text class="welcome-focus">{{ todayFocusText }}</text>
          </view>
        </view>

        <view class="top-grid">
          <view class="top-card weather-card">
            <view class="top-card-head">
              <text>天气信息</text>
              <uni-icons type="cloud" size="18" color="#2563eb" />
            </view>
            <text class="weather-main">{{ weatherText }}</text>
            <text class="weather-sub">{{ locationText }}</text>
          </view>
          <view class="top-card clock-card">
            <text class="clock-time">{{ currentTimeText }}</text>
            <text class="clock-date">{{ currentDateText }}</text>
            <text class="clock-week">{{ currentWeekText }}</text>
          </view>
        </view>

        <view class="period-panel">
          <view
            v-for="item in periodOptions"
            :key="item.value"
            :class="['period-item', periodType === item.value ? 'active' : '']"
            @click="setPeriodType(item.value)"
          >
            <text>{{ item.label }}</text>
          </view>
        </view>

        <view class="kpi-grid">
          <view v-for="item in kpiCards" :key="item.key" :class="['kpi-card', 'tone-' + item.tone]">
            <view class="kpi-main">
              <text class="kpi-label">{{ item.label }}</text>
              <text class="kpi-value">{{ item.value }}</text>
              <text class="kpi-foot">{{ item.foot }}</text>
            </view>
            <view class="kpi-side">
              <text>{{ item.sideTop }}</text>
              <text>{{ item.sideValue }}</text>
            </view>
          </view>
        </view>

        <view class="panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">常用工具</text>
              <text class="panel-subtitle">电脑端工作台工具移动化</text>
            </view>
          </view>
          <view class="tool-grid">
            <view v-for="tool in toolEntries" :key="tool.key" class="tool-item" @click="openTool(tool)">
              <uni-icons :type="tool.icon" size="21" color="#2563eb" />
              <text>{{ tool.label }}</text>
            </view>
          </view>
        </view>

        <view class="panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">快捷入口</text>
              <text class="panel-subtitle">高频业务快速进入</text>
            </view>
            <view class="plain-action" @click="openQuickConfig">
              <uni-icons type="gear" size="16" color="#2563eb" />
              <text>自定义</text>
            </view>
          </view>
          <view class="quick-grid">
            <view v-for="entry in quickEntries" :key="entry.key" class="quick-entry" @click="navigate(entry.path)">
              <view class="quick-icon" :style="{ backgroundColor: entry.bg, color: entry.color }">
                <text>{{ entry.icon }}</text>
              </view>
              <text>{{ entry.label }}</text>
            </view>
          </view>
        </view>

        <view class="panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">处理概览</text>
              <text class="panel-subtitle">按当前角色汇总待处理事项</text>
            </view>
          </view>
          <view class="summary-list">
            <view v-for="item in summaryRows" :key="item.key" class="summary-row" @click="selectSummary(item)">
              <text>{{ item.label }}</text>
              <text>{{ item.count }}</text>
            </view>
          </view>
        </view>

        <view class="action-head">
          <view>
            <text class="action-title">事项中心</text>
            <text class="action-subtitle">{{ actionCenterSubtitle }}</text>
          </view>
          <view v-if="relevantTodoCount > 0" class="alert-pill">
            <text>待处理 {{ relevantTodoCount }}</text>
          </view>
        </view>

        <view class="switch-card">
          <uni-segmented-control
            :current="activeModeIndex"
            :values="actionModeLabels"
            style-type="button"
            active-color="#2563eb"
            @clickItem="onModeChange"
          />
        </view>

        <view v-if="activeActionMode === 'todo'" class="tabs-row">
          <view
            v-for="tab in todoTabs"
            :key="tab.key"
            :class="['tab-chip', activeTodoTab === tab.key ? 'active' : '']"
            @click="selectTodoTab(tab.key)"
          >
            <text>{{ tab.label }}</text>
            <text v-if="tab.count"> {{ tab.count }}</text>
          </view>
        </view>
      </view>

      <view class="list-wrap">
        <view
          v-for="item in displayRows"
          :key="item.id"
          class="todo-card"
          @click="openItem(item)"
        >
          <view class="todo-top">
            <view :class="['todo-mark', 'source-' + item.source]">
              <text>{{ item.mark }}</text>
            </view>
            <view class="todo-main">
              <text class="todo-title">{{ item.title }}</text>
              <text class="todo-meta">{{ item.meta }}</text>
              <text v-if="item.activityText" class="todo-activity">{{ item.activityText }}</text>
            </view>
            <view :class="['todo-tag', 'tone-' + item.tone]">
              <text>{{ item.label }}</text>
            </view>
          </view>
          <view v-if="item.remark" class="todo-remark">
            <text>{{ item.remark }}</text>
          </view>
        </view>
      </view>
      <view class="bottom-space"></view>
    </z-paging>

    <uni-popup ref="quickPopup" type="bottom">
      <view class="sheet quick-scroll-sheet">
        <view class="sheet-head">
          <view>
            <text class="sheet-title">自定义快捷入口</text>
            <text class="sheet-subtitle">选择需要在工作台展示的入口</text>
          </view>
          <uni-icons type="closeempty" size="24" color="#64748b" @click="quickPopup?.close()" />
        </view>
        <scroll-view scroll-y class="quick-config-scroll" :show-scrollbar="true">
          <view class="quick-config">
            <view
              v-for="entry in quickSource"
              :key="entry.key"
              :class="['config-row', selectedQuickKeys.includes(entry.key) ? 'checked' : '']"
              @click="toggleQuick(entry.key)"
            >
              <view class="quick-icon" :style="{ backgroundColor: entry.bg, color: entry.color }">
                <text>{{ entry.icon }}</text>
              </view>
              <view class="config-main">
                <text>{{ entry.label }}</text>
                <text>{{ entry.desc }}</text>
              </view>
              <uni-icons :type="selectedQuickKeys.includes(entry.key) ? 'checkbox-filled' : 'circle'" size="22" color="#2563eb" />
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="processPopup" type="bottom">
      <view class="sheet">
        <view class="sheet-head">
          <view>
            <text class="sheet-title">{{ activeTodo?.title || '待办处理' }}</text>
            <text class="sheet-subtitle">{{ activeTodo?.meta || '在工作台内处理当前事项' }}</text>
          </view>
          <uni-icons type="closeempty" size="24" color="#64748b" @click="closeProcess" />
        </view>

        <view v-if="activeTodo" class="process-body">
          <view class="process-summary">
            <text>{{ sourceLabel(activeTodo) }}</text>
            <text>{{ activeTodo.label }}</text>
          </view>
          <template v-if="activeTodo.source === 'workflow'">
            <view class="form-block">
              <text class="form-label">处理动作</text>
              <uni-data-checkbox
                v-model="processForm.action"
                mode="button"
                selected-color="#2563eb"
                :localdata="processActions"
              />
            </view>
            <view class="form-block">
              <text class="form-label">处理意见</text>
              <textarea v-model="processForm.comment" class="textarea" maxlength="200" placeholder="可填写处理意见" />
            </view>
          </template>
          <template v-else>
            <view class="blocked-box">
              <text>该事项需要进入业务页面处理</text>
              <text>{{ processBlockedText(activeTodo) }}</text>
            </view>
          </template>
        </view>

        <view class="sheet-actions">
          <button class="btn ghost" @click="closeProcess">取消</button>
          <button class="btn primary" :disabled="processing" @click="submitProcess">
            {{ activeTodo?.source === 'workflow' ? '提交处理' : '进入页面' }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { onLoad, onReady, onShow, onUnload } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { dashboardWorkbenchApi } from '../../api/dashboard/workbench'
import { designOrderApi } from '../../api/design/order'
import { exceptionApi } from '../../api/quality/exception'
import { authGuard, hasAnyPermission } from '../../router/guard'
import { useToast } from '../../hooks/useToast'
import { useUserStore } from '../../store/user'

const props = defineProps({
  embedded: {
    type: Boolean,
    default: false,
  },
})
const QUICK_STORAGE_KEY = 'dashboard_workbench_quick_keys'

const toast = useToast()
const userStore = useUserStore()
const paging = ref(null)
const quickPopup = ref(null)
const processPopup = ref(null)
const displayRows = ref([])
const allTodoRows = ref([])
const activityRows = ref([])
const dashboardOverview = ref({})
const purchaseSummary = ref({})
const workOrderOverview = ref({})
const bomOverview = ref({})
const pendingSupplierOrderRows = ref([])
const pendingDeliveryPlanRows = ref([])
const purchaseFollowRows = ref([])
const purchaseInboundRows = ref([])
const purchaseShippingRows = ref([])
const purchaseArrivalRows = ref([])
const purchaseExceptionRows = ref([])
const warehouseInboundRows = ref([])
const warehouseAllocationRows = ref([])
const warehouseInventoryRows = ref([])
const warehouseSemiFinishedRows = ref([])
const warehouseFinishedRows = ref([])
const warehouseQualityRows = ref([])
const qualityPendingWorkOrderRows = ref([])
const qualityPendingInventoryRows = ref([])
const qualityExceptionRows = ref([])
const qualityPartCheckRows = ref([])
const qualityMaterialCheckRows = ref([])
const supplierPendingOrderRows = ref([])
const supplierAcceptedOrderRows = ref([])
const supplierDeliveryExceptionRows = ref([])
const purchaseOverviewTotals = ref({ follow: 0, inbound: 0, shipping: 0, arrival: 0, exception: 0 })
const warehouseOverviewTotals = ref({ inbound: 0, allocation: 0, inventory: 0, semiFinished: 0, finished: 0, quality: 0 })
const qualityOverviewTotals = ref({ pendingWorkOrder: 0, pendingInventory: 0, exception: 0, partCheck: 0, materialCheck: 0 })
const supplierOverviewTotals = ref({ pendingOrder: 0, acceptedOrder: 0, pendingDelivery: 0, processConfirm: 0, exception: 0 })
const designOrderRows = ref([])
const designRepairRows = ref([])
const periodType = ref('today')
const activeActionMode = ref('todo')
const activeTodoTab = ref('all')
const initialized = ref(false)
const currentTime = ref(new Date())
const selectedQuickKeys = ref(loadQuickKeys())
const activeTodo = ref(null)
const processing = ref(false)
const loading = ref(false)
const processForm = ref({ action: 'approve', comment: '' })

let clockTimer = null

const periodOptions = [
  { label: '今日', value: 'today' },
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
]

const processActions = [
  { text: '通过', value: 'approve' },
  { text: '驳回', value: 'reject' },
]

const userInfo = computed(() => userStore.userInfo.value || {})
const displayName = computed(() => userInfo.value.nickName || userInfo.value.nickname || userInfo.value.userName || userInfo.value.username || '平台用户')
const deptName = computed(() => userInfo.value.deptName || userInfo.value.dept?.deptName || '')
const avatarUrl = computed(() => userStore.avatar || userInfo.value.avatar || '')
const permissionKeys = computed(() => toArray(userInfo.value.permissions).map((item) => String(item)))
const roleKeys = computed(() => toArray(userInfo.value.roles).map(resolveRoleKey).filter(Boolean))
const supplierPortalPartnerId = computed(() => first(userInfo.value.partnerId, userInfo.value.partner_id, userInfo.value.partner?.id, ''))
const canUseSupplierPortal = computed(() => Boolean(supplierPortalPartnerId.value))
const isAdminRole = computed(() => permissionKeys.value.includes('*:*:*') || roleKeys.value.includes('admin'))
const workbenchIdentityText = computed(() => [
  ...roleKeys.value,
  deptName.value,
  userInfo.value.nickName,
  userInfo.value.nickname,
  userInfo.value.userName,
  userInfo.value.username,
].filter(Boolean).join(' ').toLowerCase())
const hasPurchaseResponsibility = computed(() => hasIdentityKeyword(['purchase', '采购']))
const hasProductionResponsibility = computed(() => hasIdentityKeyword(['production', 'scheduling', '生产', '排产']))
const hasAbnormalResponsibility = computed(() => hasIdentityKeyword(['abnormal', 'exception', '异常']))
const hasQualityResponsibility = computed(() => hasIdentityKeyword(['quality', 'qc', '质检', '质量']))
const hasDesignResponsibility = computed(() => hasIdentityKeyword(['design', '设计']))
const hasDesignManagerResponsibility = computed(() => (
  hasAnyPermission(['design:order:approve', 'design:order:edit']) ||
  (hasDesignResponsibility.value && hasIdentityKeyword(['manager', 'supervisor', 'director', '主管', '经理', '负责人', '总监']))
))
const greeting = computed(() => {
  const hour = currentTime.value.getHours()
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
})
const currentTimeText = computed(() => formatClock(currentTime.value))
const currentDateText = computed(() => formatDate(currentTime.value))
const currentWeekText = computed(() => ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][currentTime.value.getDay()])
const weatherText = computed(() => dashboardOverview.value.weatherText || dashboardOverview.value.weather || '天气同步中')
const locationText = computed(() => dashboardOverview.value.locationText || dashboardOverview.value.location || '跟随电脑端工作台配置')
const canViewPurchaseWorkbench = computed(() => hasAnyPermission(['purchase:workbench:list']) && (isAdminRole.value || hasPurchaseResponsibility.value))
const canViewWorkOrderOverview = computed(() => (
  hasAnyPermission(['production:workOrder:list']) &&
  (isAdminRole.value || hasProductionResponsibility.value || hasAbnormalResponsibility.value || hasQualityResponsibility.value)
))
const showDesignWorkbench = computed(() => !isAdminRole.value && hasDesignResponsibility.value)
const canViewDesignOrder = computed(() => hasAnyPermission(['design:order:list']) && (isAdminRole.value || hasDesignResponsibility.value))
const canViewDesignRepairException = computed(() => (
  hasAnyPermission(['production:exception:list', 'entrust:exception:list', 'entrust:exception:our']) &&
  (isAdminRole.value || hasDesignResponsibility.value)
))
const canViewPurchaseOrder = computed(() => hasAnyPermission(['purchase:order:list']))
const canViewPurchaseSupplierDelivery = computed(() => hasAnyPermission(['purchase:supplierDelivery:list']))
const canViewDeliveryPlan = computed(() => hasAnyPermission(['purchase:deliveryPlan:list']))
const canViewMaterialInbound = computed(() => hasAnyPermission(['material:inbound:list', 'warehouse:materialInbound:list']))
const canViewInboundAllocation = computed(() => hasAnyPermission(['inbound:allocation:list', 'warehouse:inboundAllocation:list']))
const canViewPartInventory = computed(() => hasAnyPermission(['warehouse:partInventory:list']))
const canViewQualityException = computed(() => hasAnyPermission(['production:exception:list', 'entrust:exception:list', 'entrust:exception:our']))
const canViewPartCheck = computed(() => hasAnyPermission(['part:check:list']))
const canViewMaterialCheck = computed(() => hasAnyPermission(['material:check:list']))
const canViewSupplierPurchaseOrder = computed(() => hasAnyPermission(['supplier:purchaseOrder:list']))
const canViewSupplierDeliveryException = computed(() => hasAnyPermission(['supplier:delivery:list']))
const visibleTodoRows = computed(() => allTodoRows.value)
const relevantTodoCount = computed(() => visibleTodoRows.value.length)
const actionCenterSubtitle = computed(() => activeActionMode.value === 'todo' ? '集中处理审批、生产、采购与排产事项' : '查看近期消息和业务动态')
const todayFocusText = computed(() => {
  if (relevantTodoCount.value > 0) return `今日重点：${relevantTodoCount.value} 项待处理`
  return '今日重点：暂无高优先级待办'
})
const activeModeIndex = computed(() => activeActionMode.value === 'todo' ? 0 : 1)
const actionModeLabels = computed(() => [`待办(${visibleTodoRows.value.length})`, `动态(${activityRows.value.length})`])

const quickSource = [
  { key: 'designUpload', label: '设计上传', desc: '五金/钢料清单导入', icon: '设', bg: '#eef4ff', color: '#2563eb', path: '/pages/design/upload/index', permissions: ['design:upload:list', 'design:upload:parse', 'design:upload:import', 'design:upload:change'] },
  { key: 'designOrder', label: '设计订单', desc: '设计清单与审批', icon: '订', bg: '#f5f3ff', color: '#7c3aed', path: '/pages/design/order/index', permissions: ['design:order:list'] },
  { key: 'designChange', label: '设变申请', desc: '设计变更处理', icon: '变', bg: '#fff7ed', color: '#ea580c', path: '/pages/exception/design-change/index', permissions: ['designChange:apply:list'] },
  { key: 'dashboard', label: '排产工作台', desc: '查看排产任务', icon: '排', bg: '#eff6ff', color: '#2563eb', path: '/pages/dashboard/workbench', permissions: [] },
  { key: 'procedureReport', label: '工序报工', desc: '移动端快速报工', icon: '序', bg: '#f0fdf4', color: '#16a34a', path: '/pages/work-report/index', permissions: ['production:procedureWorkReport:list'] },
  { key: 'workReport', label: '工单报工', desc: '工单报工记录', icon: '报', bg: '#eef4ff', color: '#3a7afe', path: '/pages/work-order-report/index', permissions: ['production:workReport:list'] },
  { key: 'workOrder', label: '生产工单', desc: '跟踪生产任务', icon: '单', bg: '#fff7ed', color: '#ea580c', path: '/pages/production/workOrder/index', permissions: ['production:workOrder:list'] },
  { key: 'preplan', label: '预排产工单', desc: '查看预排结果', icon: '预', bg: '#f5f3ff', color: '#7c3aed', path: '/pages/production/preplanOrder/index', permissions: ['production:preplanOrder:list'] },
  { key: 'purchaseRequest', label: '采购申请', desc: '处理采购需求', icon: '采', bg: '#ecfeff', color: '#0891b2', path: '/pages/purchase/request/index', permissions: ['purchase:request:list'] },
  { key: 'approval', label: '采购审批', desc: '审批待处理', icon: '审', bg: '#fff1f2', color: '#e11d48', path: '/pages/purchase/approval/index', permissions: ['purchase:approval:list', 'purchase:approval:approve'] },
  { key: 'exception', label: '异常中心', desc: '质量与生产异常', icon: '异', bg: '#fef2f2', color: '#dc2626', path: '/pages/exception/index', permissions: ['production:exception:list', 'exception:list'] },
  { key: 'partStatus', label: '\u96f6\u4ef6\u72b6\u6001\u67e5\u8be2', desc: '\u6309\u6a21\u5177\u53f7\u67e5\u8be2\u96f6\u4ef6\u8fdb\u5ea6', icon: '\u67e5', bg: '#ecfeff', color: '#0891b2', path: '/pages/part-status/query/index', permissions: ['partStatus:query'] },
]

const toolEntries = [
  { key: 'scan', label: '扫码', icon: 'scan', action: 'scan' },
  { key: 'message', label: '消息', icon: 'notification', path: '/pages/exception/index' },
  { key: 'approval', label: '审批', icon: 'checkbox', path: '/pages/purchase/approval/index' },
  { key: 'profile', label: '我的', icon: 'person', path: '/pages/profile/index' },
]

const visibleQuickSource = computed(() => quickSource.filter((item) => hasAnyPermission(item.permissions)))
const quickEntries = computed(() => {
  const selected = selectedQuickKeys.value.filter((key) => visibleQuickSource.value.some((item) => item.key === key))
  const keys = selected.length ? selected : visibleQuickSource.value.slice(0, 6).map((item) => item.key)
  return visibleQuickSource.value.filter((item) => keys.includes(item.key)).slice(0, 8)
})

const designHardwareRows = computed(() => designOrderRows.value.filter((item) => item.typeLabel === '五金'))
const designSteelRows = computed(() => designOrderRows.value.filter((item) => item.typeLabel === '钢料'))
const designChangeRows = computed(() => designOrderRows.value.filter((item) => !isDesignFirstUploadRow(item)))
const designApprovalRows = computed(() => designOrderRows.value.filter((item) => isDesignApprovalPendingRow(item)))
const designTrackingRows = computed(() => designOrderRows.value.filter((item) => isDesignTrackingRow(item)))
const designKpiCards = computed(() => [
  {
    key: 'design-hardware',
    label: '五金上传清单',
    value: numberText(designHardwareRows.value.length),
    foot: designStatusPreview(designHardwareRows.value, '暂无五金上传清单'),
    sideTop: '物料项数',
    sideValue: numberText(sumDesignItemCount(designHardwareRows.value)),
    tone: 'blue',
  },
  {
    key: 'design-steel',
    label: '钢料上传清单',
    value: numberText(designSteelRows.value.length),
    foot: designStatusPreview(designSteelRows.value, '暂无钢料上传清单'),
    sideTop: '物料项数',
    sideValue: numberText(sumDesignItemCount(designSteelRows.value)),
    tone: 'green',
  },
  {
    key: 'design-change',
    label: '变更/追加清单',
    value: numberText(designChangeRows.value.length),
    foot: designSourcePreview(designChangeRows.value, '暂无变更或追加清单'),
    sideTop: '涉及模具',
    sideValue: numberText(countDistinctDesignMolds(designChangeRows.value)),
    tone: 'warning',
  },
  {
    key: 'design-pending',
    label: hasDesignManagerResponsibility.value ? '设计订单待审批' : '待设计确认',
    value: numberText(designApprovalRows.value.length),
    foot: designStatusPreview(designApprovalRows.value, '暂无待审批设计订单'),
    sideTop: '清单总数',
    sideValue: numberText(designOrderRows.value.length),
    tone: 'purple',
  },
  {
    key: 'design-tracking',
    label: '采购流转中',
    value: numberText(designTrackingRows.value.length),
    foot: designStatusPreview(designTrackingRows.value, '下单、跟单、发货、收货'),
    sideTop: '异常',
    sideValue: numberText(designRepairRows.value.length),
    tone: 'danger',
  },
])

const kpiCards = computed(() => {
  if (showDesignWorkbench.value) return designKpiCards.value
  const workOrderData = workOrderOverview.value?.data || workOrderOverview.value || {}
  const summary = workOrderData.summary || {}
  const execution = workOrderData.execution || {}
  const abnormal = workOrderData.abnormal || {}
  const bom = bomOverview.value?.data || bomOverview.value || {}
  return [
    {
      key: 'total',
      label: '工单总数',
      value: numberText(summary.totalWorkOrders ?? summary.total_work_orders ?? 0),
      foot: `待下工单 ${numberText(summary.pendingScheduleWorkOrders ?? summary.pending_schedule_work_orders ?? 0)} 单`,
      sideTop: '已完成',
      sideValue: `${numberText(summary.completedWorkOrders ?? summary.completed_work_orders ?? 0)} 单`,
      tone: 'blue',
    },
    {
      key: 'progress',
      label: '进行中工单',
      value: numberText(summary.inProgressWorkOrders ?? summary.in_progress_work_orders ?? 0),
      foot: `已下工单 ${numberText(summary.scheduledWorkOrders ?? summary.scheduled_work_orders ?? 0)} 单`,
      sideTop: '开工',
      sideValue: `${numberText(execution.todayStartedWorkOrders ?? execution.today_started_work_orders ?? 0)} 单`,
      tone: 'cyan',
    },
    {
      key: 'rate',
      label: '工单完成率',
      value: `${numberText(summary.completionRate ?? summary.completion_rate ?? 0)}%`,
      foot: `已完成 ${numberText(summary.completedWorkOrders ?? summary.completed_work_orders ?? 0)} 单`,
      sideTop: '已结工单',
      sideValue: `${numberText(summary.completedWorkOrders ?? summary.completed_work_orders ?? 0)} 单`,
      tone: 'green',
    },
    {
      key: 'completed',
      label: '周期完工',
      value: numberText(execution.todayCompletedWorkOrders ?? execution.today_completed_work_orders ?? 0),
      foot: `开工 ${numberText(execution.todayStartedWorkOrders ?? execution.today_started_work_orders ?? 0)} 单`,
      sideTop: '产能达成率',
      sideValue: `${numberText(summary.completionRate ?? summary.completion_rate ?? 0)}%`,
      tone: 'purple',
    },
    {
      key: 'shortage',
      label: '缺料零件',
      value: numberText(bom.shortageParts ?? bom.shortage_parts ?? 0),
      foot: `受阻 ${numberText(bom.blockedParts ?? bom.blocked_parts ?? 0)} 个`,
      sideTop: '齐套率',
      sideValue: `${numberText(bom.completeRate ?? bom.complete_rate ?? 0)}%`,
      tone: 'warning',
    },
    {
      key: 'abnormal',
      label: '异常工单',
      value: numberText(abnormal.abnormalWorkOrders ?? abnormal.abnormal_work_orders ?? 0),
      foot: `待重排 ${numberText(abnormal.pendingRescheduleRequests ?? abnormal.pending_reschedule_requests ?? 0)} 单`,
      sideTop: '未关闭异常',
      sideValue: numberText(abnormal.unclosedExceptions ?? abnormal.unclosed_exceptions ?? abnormal.abnormalWorkOrders ?? 0),
      tone: 'danger',
    },
  ]
})

/*
const legacyKpiCards = computed(() => {
  if (showDesignWorkbench.value) return designKpiCards.value
  const workOrderData = workOrderOverview.value?.data || workOrderOverview.value || {}
  const summary = workOrderData.summary || {}
  const execution = workOrderData.execution || {}
  const abnormal = workOrderData.abnormal || {}
  const bom = bomOverview.value?.data || bomOverview.value || {}
  return [
    {
      key: 'total',
      label: '工单总数',
      value: numberText(summary.totalWorkOrders ?? 0),
      foot: `待下工单 ${numberText(summary.pendingScheduleWorkOrders ?? 0)} 单`,
      sideTop: '已完成',
      sideValue: `${numberText(summary.completedWorkOrders ?? 0)} 单`,
      tone: 'blue',
    },
    {
      key: 'progress',
      label: '进行中工单',
      value: numberText(summary.inProgressWorkOrders ?? 0),
      foot: `已下工单 ${numberText(summary.scheduledWorkOrders ?? 0)} 单`,
      sideTop: '已完成',
      sideValue: `${numberText(summary.completedWorkOrders ?? 0)} 单`,
      tone: 'cyan',
    },
    {
      key: 'rate',
      label: '工单完成率',
      value: `${numberText(summary.completionRate ?? 0)}%`,
      foot: `已完成 ${numberText(summary.completedWorkOrders ?? 0)} 单`,
      sideTop: '已结工单',
      sideValue: `${numberText(summary.completedWorkOrders ?? 0)} 单`,
      tone: 'green',
    },
    {
      key: 'completed',
      label: '周期完工',
      value: numberText(execution.todayCompletedWorkOrders ?? 0),
      foot: `开工 ${numberText(execution.todayStartedWorkOrders ?? 0)} 单`,
      sideTop: '产能达成率',
      sideValue: `${numberText(summary.completionRate ?? 0)}%`,
      tone: 'purple',
    },
    {
      key: 'shortage',
      label: '缺料零件',
      value: numberText(bom.shortageParts ?? 0),
      foot: `受阻 ${numberText(bom.blockedParts ?? 0)} 个`,
      sideTop: '齐套率',
      sideValue: `${numberText(bom.completeRate ?? 0)}%`,
      tone: 'warning',
    },
    {
      key: 'abnormal',
      label: '异常工单',
      value: numberText(abnormal.abnormalWorkOrders ?? 0),
      foot: `待重排 ${numberText(abnormal.pendingRescheduleRequests ?? 0)} 单`,
      sideTop: '未关闭异常',
      sideValue: numberText(abnormal.abnormalWorkOrders ?? 0),
      tone: 'danger',
    },
  ]
  const overview = dashboardOverview.value || {}
  const purchase = purchaseSummary.value || {}
  const workOrder = workOrderOverview.value?.data || workOrderOverview.value || {}
  const purchaseTodo = purchaseTodoCount(purchase)
  return [
    {
      key: 'schedule',
      label: '排产任务',
      value: numberText(overview.totalOrders ?? overview.orderTotal ?? 0),
      foot: periodLabel.value,
      sideTop: '风险',
      sideValue: numberText(overview.riskOrders ?? overview.overdueOrders ?? countByCategory('abnormal')),
      tone: 'blue',
    },
    {
      key: 'workOrder',
      label: '生产工单',
      value: numberText(workOrder.total ?? workOrder.totalCount ?? workOrder.todoCount ?? countByCategory('work_order')),
      foot: '生产待处理',
      sideTop: '待办',
      sideValue: numberText(workOrder.todoCount ?? workOrder.todoTotal ?? 0),
      tone: 'green',
    },
    {
      key: 'purchase',
      label: '采购待办',
      value: numberText(purchaseTodo),
      foot: '采购工作台',
      sideTop: '审批',
      sideValue: numberText(countByCategory('workflow')),
      tone: 'purple',
    },
  ]
})
*/
const periodLabel = computed(() => periodOptions.find((item) => item.value === periodType.value)?.label || '今日')
const todoTabs = computed(() => [
  { key: 'all', label: '全部', count: visibleTodoRows.value.length },
  { key: 'sales', label: '销售', count: countByCategory('sales') },
  { key: 'purchase', label: '采购', count: countByCategory('purchase') },
  { key: 'work_order', label: '工单', count: countByCategory('work_order') },
  { key: 'abnormal', label: '异常', count: countByCategory('abnormal') },
  { key: 'quality', label: '质检', count: countByCategory('quality') },
  { key: 'design', label: '设计', count: countByCategory('design') },
  { key: 'equipment', label: '设备', count: countByCategory('equipment') },
  { key: 'warehouse', label: '仓库', count: countByCategory('warehouse') },
  { key: 'outbound', label: '出库', count: countByCategory('outbound') },
  { key: 'supplier', label: '供应商', count: countByCategory('supplier') },
  { key: 'workflow', label: '流程', count: countByCategory('workflow') },
])

const summaryRows = computed(() => [
  { key: 'all', label: '全部待处理', count: visibleTodoRows.value.length, mode: 'todo', tab: 'all' },
  { key: 'purchase', label: '采购待办', count: countByCategory('purchase'), mode: 'todo', tab: 'purchase' },
  { key: 'quality', label: '品质待检', count: countByCategory('quality'), mode: 'todo', tab: 'quality' },
  { key: 'work_order', label: '工单排产', count: countByCategory('work_order'), mode: 'todo', tab: 'work_order' },
  { key: 'abnormal', label: '异常处理', count: countByCategory('abnormal'), mode: 'todo', tab: 'abnormal' },
  { key: 'warehouse', label: '仓库待办', count: countByCategory('warehouse'), mode: 'todo', tab: 'warehouse' },
  { key: 'supplier', label: '供应商待办', count: countByCategory('supplier'), mode: 'todo', tab: 'supplier' },
  { key: 'activity', label: '近期动态', count: activityRows.value.length, mode: 'activity', tab: 'all' },
].filter((item) => item.count > 0 || ['all', 'activity'].includes(item.key)))

/*
const legacyTodoTabs = computed(() => [
  { key: 'all', label: '全部', count: visibleTodoRows.value.length },
  { key: 'sales', label: '销售', count: countByCategory('sales') },
  { key: 'purchase', label: '采购', count: countByCategory('purchase') },
  { key: 'work_order', label: '工单', count: countByCategory('work_order') },
  { key: 'abnormal', label: '异常', count: countByCategory('abnormal') },
  { key: 'quality', label: '质检', count: countByCategory('quality') },
  { key: 'design', label: '设计', count: countByCategory('design') },
  { key: 'equipment', label: '设备', count: countByCategory('equipment') },
  { key: 'warehouse', label: '仓库', count: countByCategory('warehouse') },
  { key: 'outbound', label: '出库', count: countByCategory('outbound') },
  { key: 'supplier', label: '供应商', count: countByCategory('supplier') },
  { key: 'workflow', label: '流程', count: countByCategory('workflow') },
])
const summaryRows = computed(() => [
  { key: 'all', label: '全部待处理', count: visibleTodoRows.value.length, mode: 'todo', tab: 'all' },
  { key: 'work_order', label: '工单排产', count: countByCategory('work_order'), mode: 'todo', tab: 'work_order' },
  { key: 'abnormal', label: '异常处理', count: countByCategory('abnormal'), mode: 'todo', tab: 'abnormal' },
  { key: 'activity', label: '近期动态', count: activityRows.value.length, mode: 'activity', tab: 'all' },
].filter((item) => item.count > 0 || ['all', 'activity'].includes(item.key)))

*/
onLoad(() => {
  authGuard()
  startClock()
})

onReady(() => {
  if (props.embedded) return
  nextTick(requestWorkbench)
})

onShow(() => {
  if (props.embedded) return
  if (!initialized.value) {
    initialized.value = true
    nextTick(requestWorkbench)
  }
})

onMounted(() => {
  if (!props.embedded) return
  authGuard()
  startClock()
  if (!initialized.value) {
    initialized.value = true
    nextTick(requestWorkbench)
  }
})

onUnload(() => {
  if (clockTimer) {
    clearInterval(clockTimer)
    clockTimer = null
  }
})

function startClock() {
  if (clockTimer) return
  clockTimer = setInterval(() => {
    currentTime.value = new Date()
  }, 30000)
}

function reload() {
  requestWorkbench()
}

function requestWorkbench() {
  if (loading.value) return
  if (paging.value?.reload) {
    paging.value.reload(true)
    return
  }
  queryWorkbench(1, 20)
}

async function queryWorkbench(pageNo = 1, pageSize = 20) {
  if (loading.value) return
  loading.value = true
  console.log('[dashboard-workbench] query start', { pageNo, pageSize })
  try {
    const responses = await Promise.all([
      dashboardWorkbenchApi.workflowTodos({ pageNum: 1, pageSize: 80 }),
      canViewPurchaseWorkbench.value ? dashboardWorkbenchApi.purchaseSummary() : Promise.resolve(null),
      canViewWorkOrderOverview.value ? dashboardWorkbenchApi.workOrderOverview({ period_type: periodType.value }) : Promise.resolve(null),
      canViewWorkOrderOverview.value ? dashboardWorkbenchApi.workOrderBomOverview() : Promise.resolve(null),
      dashboardWorkbenchApi.systemMessages({ pageNum: 1, pageSize: 20 }),
      showDesignWorkbench.value && canViewDesignOrder.value ? designOrderApi.list({ pageNum: 1, pageSize: 80 }) : Promise.resolve(null),
      showDesignWorkbench.value && canViewDesignRepairException.value
        ? exceptionApi.list({ type: 'mold_repair_modify', sourceType: 'design', activeOnly: 1, limit: 80 }).catch((error) => ({ code: 500, message: error?.message, rows: [] }))
        : Promise.resolve(null),
      canViewPurchaseOrder.value ? dashboardWorkbenchApi.purchaseOrderList({ pageNum: 1, pageSize: 10, supplierConfirmStatus: 0, status: 0 }) : Promise.resolve(null),
      canViewDeliveryPlan.value ? dashboardWorkbenchApi.purchaseDeliveryPlanList({ pageNum: 1, pageSize: 10, page_num: 1, page_size: 10, status: 'pending_ship' }) : Promise.resolve(null),
      canViewPurchaseOrder.value ? dashboardWorkbenchApi.purchaseOrderList({ pageNum: 1, pageSize: 10, supplierConfirmStatus: 1 }) : Promise.resolve(null),
      canViewPurchaseOrder.value ? dashboardWorkbenchApi.purchaseOrderList({ pageNum: 1, pageSize: 10, status: 3 }) : Promise.resolve(null),
      canViewPurchaseSupplierDelivery.value ? dashboardWorkbenchApi.purchaseSupplierDeliveryList({ pageNum: 1, pageSize: 10, status: 'shipping' }) : Promise.resolve(null),
      canViewPurchaseSupplierDelivery.value ? dashboardWorkbenchApi.purchaseArrivalConfirmList({ pageNum: 1, pageSize: 10, arrivalStatus: 'pending_arrival_confirm' }) : Promise.resolve(null),
      canViewPurchaseSupplierDelivery.value ? dashboardWorkbenchApi.purchaseSupplierDeliveryExceptionList({ pageNum: 1, pageSize: 10, processStatus: 'processing' }) : Promise.resolve(null),
      canViewMaterialInbound.value ? dashboardWorkbenchApi.materialInboundList({ pageNum: 1, pageSize: 10 }) : Promise.resolve(null),
      canViewInboundAllocation.value ? dashboardWorkbenchApi.inboundAllocationList({ pageNum: 1, pageSize: 10, status: 0 }) : Promise.resolve(null),
      canViewPartInventory.value ? dashboardWorkbenchApi.partInventoryList({ pageNum: 1, pageSize: 10 }) : Promise.resolve(null),
      canViewPartInventory.value ? dashboardWorkbenchApi.partInventoryList({ pageNum: 1, pageSize: 10, inventoryType: 'semi_finished' }) : Promise.resolve(null),
      canViewPartInventory.value ? dashboardWorkbenchApi.partInventoryList({ pageNum: 1, pageSize: 10, inventoryType: 'finished' }) : Promise.resolve(null),
      canViewPartInventory.value ? dashboardWorkbenchApi.partInventoryList({ pageNum: 1, pageSize: 10, status: 'pending_quality' }) : Promise.resolve(null),
      canViewWorkOrderOverview.value ? dashboardWorkbenchApi.workOrderList({ pageNum: 1, pageSize: 20, status: 5 }) : Promise.resolve(null),
      canViewQualityException.value ? dashboardWorkbenchApi.productionExceptionList({ activeOnly: 1, limit: 80 }) : Promise.resolve(null),
      canViewPartCheck.value ? dashboardWorkbenchApi.partCheckList({ pageNum: 1, pageSize: 20 }) : Promise.resolve(null),
      canViewMaterialCheck.value ? dashboardWorkbenchApi.materialCheckList({ pageNum: 1, pageSize: 20 }) : Promise.resolve(null),
      canUseSupplierPortal.value && canViewSupplierPurchaseOrder.value ? dashboardWorkbenchApi.supplierPurchaseOrderList({ pageNum: 1, pageSize: 20, supplierConfirmStatus: 0 }) : Promise.resolve(null),
      canUseSupplierPortal.value && canViewSupplierPurchaseOrder.value ? dashboardWorkbenchApi.supplierPurchaseOrderList({ pageNum: 1, pageSize: 20, supplierConfirmStatus: 1 }) : Promise.resolve(null),
      canUseSupplierPortal.value && canViewSupplierDeliveryException.value ? dashboardWorkbenchApi.supplierDeliveryExceptionList({ pageNum: 1, pageSize: 20 }) : Promise.resolve(null),
    ])

    const [
      workflowRes,
      purchaseRes,
      workOrderRes,
      bomRes,
      messageRes,
      designOrderRes,
      designRepairRes,
      pendingSupplierOrderRes,
      pendingDeliveryPlanRes,
      purchaseFollowRes,
      purchaseInboundRes,
      purchaseShippingRes,
      purchaseArrivalRes,
      purchaseExceptionRes,
      warehouseInboundRes,
      warehouseAllocationRes,
      warehouseInventoryRes,
      warehouseSemiFinishedRes,
      warehouseFinishedRes,
      warehouseQualityRes,
      qualityWorkOrderRes,
      qualityExceptionRes,
      qualityPartCheckRes,
      qualityMaterialCheckRes,
      supplierPendingOrderRes,
      supplierAcceptedOrderRes,
      supplierDeliveryExceptionRes,
    ] = responses

    purchaseSummary.value = purchaseRes ? unwrapData(purchaseRes) : {}
    workOrderOverview.value = workOrderRes ? unwrapData(workOrderRes) : {}
    bomOverview.value = bomRes ? unwrapData(bomRes) : {}
    designOrderRows.value = designOrderRes ? extractRows(designOrderRes).map(normalizeDesignOrderRow) : []
    designRepairRows.value = designRepairRes ? extractRows(designRepairRes).map(normalizeDesignRepairRow) : []
    dashboardOverview.value = buildOverviewFromWorkOrder(workOrderOverview.value)

    pendingSupplierOrderRows.value = extractRows(pendingSupplierOrderRes)
    pendingDeliveryPlanRows.value = extractRows(pendingDeliveryPlanRes)
    purchaseFollowRows.value = extractRows(purchaseFollowRes)
    purchaseInboundRows.value = extractRows(purchaseInboundRes)
    purchaseShippingRows.value = extractRows(purchaseShippingRes)
    purchaseArrivalRows.value = extractRows(purchaseArrivalRes)
    purchaseExceptionRows.value = extractRows(purchaseExceptionRes)
    warehouseInboundRows.value = extractRows(warehouseInboundRes)
    warehouseAllocationRows.value = extractRows(warehouseAllocationRes)
    warehouseInventoryRows.value = extractRows(warehouseInventoryRes)
    warehouseSemiFinishedRows.value = extractRows(warehouseSemiFinishedRes)
    warehouseFinishedRows.value = extractRows(warehouseFinishedRes)
    warehouseQualityRows.value = extractRows(warehouseQualityRes)
    qualityPendingWorkOrderRows.value = extractRows(qualityWorkOrderRes)
    qualityPendingInventoryRows.value = extractRows(warehouseQualityRes)
    qualityExceptionRows.value = extractRows(qualityExceptionRes)
    qualityPartCheckRows.value = extractRows(qualityPartCheckRes)
    qualityMaterialCheckRows.value = extractRows(qualityMaterialCheckRes)
    supplierPendingOrderRows.value = extractRows(supplierPendingOrderRes)
    supplierAcceptedOrderRows.value = extractRows(supplierAcceptedOrderRes)
    supplierDeliveryExceptionRows.value = extractRows(supplierDeliveryExceptionRes)

    purchaseOverviewTotals.value = {
      follow: resolveTotal(purchaseFollowRes),
      inbound: resolveTotal(purchaseInboundRes),
      shipping: resolveTotal(purchaseShippingRes),
      arrival: resolveTotal(purchaseArrivalRes),
      exception: resolveTotal(purchaseExceptionRes),
    }
    warehouseOverviewTotals.value = {
      inbound: resolveTotal(warehouseInboundRes),
      allocation: resolveTotal(warehouseAllocationRes),
      inventory: resolveTotal(warehouseInventoryRes),
      semiFinished: resolveTotal(warehouseSemiFinishedRes),
      finished: resolveTotal(warehouseFinishedRes),
      quality: resolveTotal(warehouseQualityRes),
    }
    qualityOverviewTotals.value = {
      pendingWorkOrder: resolveTotal(qualityWorkOrderRes),
      pendingInventory: resolveTotal(warehouseQualityRes),
      exception: resolveTotal(qualityExceptionRes),
      partCheck: resolveTotal(qualityPartCheckRes),
      materialCheck: resolveTotal(qualityMaterialCheckRes),
    }
    supplierOverviewTotals.value = {
      pendingOrder: resolveTotal(supplierPendingOrderRes),
      acceptedOrder: resolveTotal(supplierAcceptedOrderRes),
      pendingDelivery: getSupplierPendingDeliveryRows().length,
      processConfirm: getSupplierProcessConfirmRows().length,
      exception: resolveTotal(supplierDeliveryExceptionRes),
    }

    const workflowRows = extractRows(workflowRes)
    const workOrderRows = workOrderRes ? extractWorkOrderTodos(workOrderRes) : []
    const purchaseRows = purchaseRes ? buildPurchaseTodos(purchaseSummary.value) : []
    const rows = [
      ...workflowRows.map(normalizeWorkflowTodo),
      ...workOrderRows.map(normalizeWorkOrderTodo),
      ...purchaseRows,
      ...buildPurchaseOrderTodos(),
      ...buildWarehouseTodos(),
      ...buildQualityTodos(),
      ...buildSupplierTodos(),
      ...buildDesignTodos(),
    ].filter(Boolean)

    allTodoRows.value = rows
    activityRows.value = extractRows(messageRes).map(normalizeActivityRow)
    console.log('[dashboard-workbench] rows', {
      workflow: workflowRows.length,
      workOrder: workOrderRows.length,
      purchase: countByCategory('purchase'),
      warehouse: countByCategory('warehouse'),
      quality: countByCategory('quality'),
      supplier: countByCategory('supplier'),
      visible: rows.length,
      activity: activityRows.value.length,
    })
    updateDisplayRows()

    const failed = responses.filter((res) => res?.code && res.code !== 200)
    if (failed.length) {
      console.warn('[dashboard-workbench] partial failed', failed.map((item) => ({
        code: item.code,
        message: sanitizeErrorMessage(item.message || item.msg),
      })))
      toast.showErrorToast('工作台部分数据加载失败')
    }
  } catch (error) {
    console.error('[dashboard-workbench] query failed', error)
    toast.showErrorToast(error?.message || '工作台接口请求失败')
    updateDisplayRows()
  } finally {
    loading.value = false
  }
}

/*
async function legacyQueryWorkbench(pageNo = 1, pageSize = 20) {
  if (loading.value) return
  loading.value = true
  console.log('[dashboard-workbench] query start', { pageNo, pageSize })
  try {
    const [workflowRes, purchaseRes, workOrderRes, messageRes, designOrderRes, designRepairRes] = await Promise.all([
      dashboardWorkbenchApi.workflowTodos({ pageNum: 1, pageSize: 50 }),
      canViewPurchaseWorkbench.value ? dashboardWorkbenchApi.purchaseSummary() : Promise.resolve(null),
      canViewWorkOrderOverview.value ? dashboardWorkbenchApi.workOrderOverview({ period_type: periodType.value }) : Promise.resolve(null),
      dashboardWorkbenchApi.systemMessages({ pageNum: 1, pageSize: 20 }),
      showDesignWorkbench.value && canViewDesignOrder.value ? designOrderApi.list({ pageNum: 1, pageSize: 80 }) : Promise.resolve(null),
      showDesignWorkbench.value && canViewDesignRepairException.value
        ? exceptionApi.list({ type: 'mold_repair_modify', sourceType: 'design', activeOnly: 1, limit: 80 }).catch((error) => ({ code: 500, message: error?.message, rows: [] }))
        : Promise.resolve(null),
    ])

    purchaseSummary.value = purchaseRes ? unwrapData(purchaseRes) : {}
    workOrderOverview.value = workOrderRes ? unwrapData(workOrderRes) : {}
    designOrderRows.value = designOrderRes ? extractRows(designOrderRes).map(normalizeDesignOrderRow) : []
    designRepairRows.value = designRepairRes ? extractRows(designRepairRes).map(normalizeDesignRepairRow) : []
    dashboardOverview.value = buildOverviewFromWorkOrder(workOrderOverview.value)

    const workflowRows = extractRows(workflowRes)
    const workOrderRows = workOrderRes ? extractWorkOrderTodos(workOrderRes) : []
    const purchaseRows = purchaseRes ? buildPurchaseTodos(purchaseSummary.value) : []
    const designRows = buildDesignTodos()
    const rows = [
      ...workflowRows.map(normalizeWorkflowTodo),
      ...workOrderRows.map(normalizeWorkOrderTodo),
      ...purchaseRows,
      ...designRows,
    ].filter(Boolean)

    allTodoRows.value = rows
    activityRows.value = extractRows(messageRes).map(normalizeActivityRow)
    console.log('[dashboard-workbench] rows', {
      workflow: workflowRows.length,
      workOrder: workOrderRows.length,
      visible: rows.length,
      activity: activityRows.value.length,
    })
    updateDisplayRows()

    const failed = [workflowRes, purchaseRes, workOrderRes, messageRes, designOrderRes, designRepairRes].filter((res) => res?.code && res.code !== 200)
    if (failed.length) {
      toast.showErrorToast(failed[0].message || '工作台部分数据加载失败')
    }
  } catch (error) {
    console.error('[dashboard-workbench] query failed', error)
    toast.showErrorToast(error?.message || '工作台接口请求失败')
    updateDisplayRows()
  } finally {
    loading.value = false
  }
}

function updateDisplayRows() {
  const rows = activeActionMode.value === 'todo'
    ? visibleTodoRows.value.filter((item) => activeTodoTab.value === 'all' || item.category === activeTodoTab.value)
    : activityRows.value
  displayRows.value = rows
  nextTick(() => {
    paging.value?.complete?.(rows)
  })
}

*/
function updateDisplayRows() {
  const rows = activeActionMode.value === 'todo'
    ? visibleTodoRows.value.filter((item) => activeTodoTab.value === 'all' || item.category === activeTodoTab.value)
    : activityRows.value
  displayRows.value = rows
  nextTick(() => {
    paging.value?.complete?.(rows)
  })
}

function unwrapData(response = {}) {
  if (!response) return {}
  if (response.data && typeof response.data === 'object') return response.data
  return response
}

function resolveTotal(response = {}) {
  if (!response) return 0
  const data = unwrapData(response)
  const total = response.total ?? data.total ?? data.count ?? data.totalCount ?? data.total_count
  if (total !== undefined && total !== null && String(total).trim() !== '') return Number(total) || 0
  return extractRows(response).length
}

function buildOverviewFromWorkOrder(source = {}) {
  if (!source) return {}
  const data = source.data && typeof source.data === 'object' ? source.data : source
  const summary = data.summary || {}
  const abnormal = data.abnormal || {}
  const todoItems = toArray(data.todoItems || data.todos || data.rows)
  return {
    totalOrders: summary.total ?? data.total ?? data.totalCount ?? todoItems.length,
    riskOrders: abnormal.total ?? abnormal.count ?? data.riskOrders ?? data.overdueOrders ?? countByCategory('abnormal'),
    weatherText: '天气同步中',
    locationText: '跟随电脑端工作台配置',
  }
}

function extractRows(response = {}) {
  if (!response) return []
  const data = unwrapData(response)
  if (Array.isArray(data)) return data
  if (Array.isArray(data.rows)) return data.rows
  if (Array.isArray(data.results)) return data.results
  if (Array.isArray(data.data)) return data.data
  if (data.data && typeof data.data === 'object') return extractRows(data.data)
  if (data.result && typeof data.result === 'object') return extractRows(data.result)
  return []
}

function extractWorkOrderTodos(response = {}) {
  if (!response) return []
  const data = unwrapData(response)
  if (Array.isArray(data.todoItems) || Array.isArray(data.todos) || Array.isArray(data.rows)) {
    return toArray(data.todoItems || data.todos || data.rows)
  }
  if (data.data && typeof data.data === 'object') return extractWorkOrderTodos(data.data)
  if (data.result && typeof data.result === 'object') return extractWorkOrderTodos(data.result)
  return []
}

function normalizeWorkflowTodo(row = {}, index = 0) {
  const taskId = row.taskId ?? row.task_id ?? row.id
  const businessNo = row.businessNo ?? row.business_no ?? row.processInstanceId ?? row.instanceId
  return {
    id: `workflow-${taskId || businessNo || index}`,
    source: 'workflow',
    mark: '审',
    title: row.title || businessNo || '审批待办',
    meta: [row.processName || row.processDefinitionName || '流程审批', row.nodeName || row.node_name || '当前节点'].filter(Boolean).join(' · '),
    label: '审批',
    tone: 'warning',
    category: workflowTodoCategory(row),
    activityText: formatTime(row.createTime || row.createdAt || row.created_at),
    remark: row.businessName || row.summary || '',
    raw: { ...row, taskId, businessNo },
    path: '/pages/purchase/approval/index',
  }
}

function normalizeScheduleTodo(row = {}, index = 0) {
  const title = first(row.reference, row.gongdanId, row.orderNo, row.workOrderNo, '排产任务')
  const risk = isRisk(row)
  return {
    id: `schedule-${row.id || row.pk || title || index}`,
    source: 'schedule',
    mark: '排',
    title,
    meta: [first(row.processName, row.operationName, row.currentProcess, '工序'), first(row.partCode, row.materialName, row.projectCode, '')].filter(Boolean).join(' · '),
    label: first(row.statusLabel, row.statusText, row.status, risk ? '风险' : '待处理'),
    tone: risk ? 'danger' : 'primary',
    category: risk ? 'abnormal' : 'work_order',
    activityText: first(row.endTime, row.deadline, row.planEndTime, ''),
    remark: first(row.faceDetail, row.remark, row.processRoute, ''),
    raw: row,
    path: '/pages/work-report/index',
  }
}

function normalizeWorkOrderTodo(row = {}, index = 0) {
  const id = row.id ?? row.orderId ?? row.order_id ?? row.workOrderId
  return {
    id: `work-order-${id || index}`,
    source: 'work_order',
    mark: '工',
    title: first(row.orderNo, row.order_no, row.partName, '生产工单待办'),
    meta: [first(row.moldNo, row.mold_no, ''), first(row.partName, row.partNo, row.part_no, '')].filter(Boolean).join(' · '),
    label: workOrderLabel(row),
    tone: workOrderTone(row),
    category: workOrderCategory(row),
    activityText: first(row.expectedDate, row.planEndTime, row.updateTime, ''),
    remark: workOrderActivity(row),
    raw: row,
    path: id ? `/pages/work-order-report/detail?id=${encodeURIComponent(id)}` : '/pages/work-order-report/index',
  }
}

function normalizeDesignOrderRow(source = {}) {
  const orderNo = first(source.orderNo, source.order_no, source.requestNo, source.request_no, '')
  const moldNo = first(source.moldNo, source.mold_no, '')
  const typeLabel = first(source.typeLabel, source.type_label, '')
  const sourceLabel = first(source.sourceLabel, source.source_label, source.sourceType, source.source_type, '')
  const statusLabel = first(source.statusLabel, source.status_label, '')
  return {
    id: source.requestId ?? source.request_id ?? source.id ?? orderNo,
    title: orderNo || moldNo || '设计清单',
    orderNo,
    moldNo,
    typeLabel,
    sourceLabel,
    statusLabel,
    itemCount: Number(source.itemCount ?? source.item_count ?? 0),
    createdAt: source.createdAt ?? source.created_at ?? '',
    raw: source,
  }
}

function normalizeDesignRepairRow(source = {}) {
  const relatedDocNo = first(source.relatedDocNo, source.related_doc_no, '')
  const moldNo = first(source.moldNo, source.mold_no, '')
  const partNo = first(source.partNo, source.part_no, source.partId, source.part_id, '')
  return {
    id: source.id ?? `${relatedDocNo}-${partNo}`,
    title: relatedDocNo || moldNo || '修模改模异常',
    moldNo,
    partNo,
    status: source.status ?? '',
    description: first(source.description, source.remark, ''),
    raw: source,
  }
}

function buildDesignTodos() {
  if (!showDesignWorkbench.value) return []
  const approvalRows = hasDesignManagerResponsibility.value ? designApprovalRows.value : []
  const repairRows = designRepairRows.value
  return [
    ...approvalRows.map((row, index) => ({
      id: `design-order-${row.id || index}`,
      source: 'design_order',
      mark: '设',
      title: row.title || '设计订单待审批',
      meta: [row.typeLabel || '设计清单', row.moldNo, row.sourceLabel].filter(Boolean).join(' · '),
      label: hasDesignManagerResponsibility.value ? '审批' : '确认',
      tone: 'warning',
      category: 'design',
      activityText: row.createdAt ? formatTime(row.createdAt) : '',
      remark: row.statusLabel || '',
      raw: row.raw || row,
      path: '/pages/design/order/index',
    })),
    ...repairRows.slice(0, 10).map((row, index) => ({
      id: `design-repair-${row.id || index}`,
      source: 'design_repair',
      mark: '修',
      title: row.title || '修模改模异常',
      meta: [row.moldNo, row.partNo].filter(Boolean).join(' · '),
      label: '异常',
      tone: 'danger',
      category: 'design',
      activityText: '',
      remark: row.description || '',
      raw: row.raw || row,
      path: '/pages/exception/index',
    })),
  ]
}

function buildPurchaseTodos(summary = {}) {
  const groups = [
    { key: 'splitItems', label: '待拆单', mark: '拆', path: '/pages/purchase/splitGroup/index', tone: 'primary' },
    { key: 'decisionItems', label: '待决策', mark: '供', path: '/pages/purchase/request/index', tone: 'primary' },
    { key: 'pricingItems', label: '待报价', mark: '价', path: '/pages/purchase/request/index', tone: 'warning' },
    { key: 'arrivalItems', label: '待入库', mark: '到', path: '/pages/purchase/supplierInbound/index', tone: 'success' },
    { key: 'exceptionItems', label: '异常', mark: '异', path: '/pages/exception/index', tone: 'danger' },
    { key: 'enhancementItems', label: '流程增强', mark: '补', path: '/pages/purchase/request/index', tone: 'warning' },
  ]
  return groups.flatMap((group) => toArray(summary[group.key]).map((row, index) => ({
    id: `purchase-${group.key}-${row.id || row.pk || index}`,
    source: 'purchase',
    mark: group.mark,
    title: first(row.title, row.requestNo, row.orderNo, row.materialName, group.label),
    meta: first(row.supplierName, row.projectName, row.categoryName, '采购工作台'),
    label: group.label,
    tone: group.tone,
    category: 'purchase',
    activityText: first(row.deadline, row.planDate, row.createdTime, ''),
    remark: first(row.remark, row.reason, row.description, ''),
    raw: row,
    path: group.path,
  })))
}

function buildPurchaseOrderTodos() {
  return [
    ...pendingSupplierOrderRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'purchase_order',
      mark: '采',
      label: '待供应商接单',
      category: 'purchase',
      tone: 'warning',
      path: '/pages/purchase/order/index',
    })),
    ...pendingDeliveryPlanRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'purchase_delivery_plan',
      mark: '发',
      label: '待发货',
      category: 'purchase',
      tone: 'primary',
      path: '/pages/purchase/supplierDelivery/index',
    })),
    ...purchaseFollowRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'purchase_follow',
      mark: '跟',
      label: '采购跟单',
      category: 'purchase',
      tone: 'primary',
      path: '/pages/purchase/order/index',
    })),
    ...purchaseInboundRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'purchase_inbound',
      mark: '入',
      label: '待入库',
      category: 'purchase',
      tone: 'success',
      path: '/pages/purchase/supplierInbound/index',
    })),
    ...purchaseShippingRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'purchase_shipping',
      mark: '物',
      label: '发货物流',
      category: 'purchase',
      tone: 'primary',
      path: '/pages/purchase/supplierDelivery/index',
    })),
    ...purchaseArrivalRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'purchase_arrival',
      mark: '到',
      label: '到货确认',
      category: 'purchase',
      tone: 'success',
      path: '/pages/purchase/receiveSite/index',
    })),
    ...purchaseExceptionRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'purchase_exception',
      mark: '异',
      label: '采购异常',
      category: 'abnormal',
      tone: 'danger',
      path: '/pages/purchase/supplierDeliveryException/index',
    })),
  ]
}

function buildWarehouseTodos() {
  return [
    ...warehouseInboundRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'warehouse_inbound',
      mark: '入',
      label: '入库确认',
      category: 'warehouse',
      tone: 'success',
      path: '/pages/warehouse/material/index',
    })),
    ...warehouseAllocationRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'warehouse_allocation',
      mark: '分',
      label: '入库分配',
      category: 'warehouse',
      tone: 'primary',
      path: '/pages/warehouse/inboundAllocation/index',
    })),
    ...warehouseQualityRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'warehouse_quality',
      mark: '检',
      label: '库存待检',
      category: 'warehouse',
      tone: 'warning',
      path: '/pages/warehouse/finishedInventory/index',
    })),
  ]
}

function buildQualityTodos() {
  return [
    ...qualityPendingWorkOrderRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'quality_work_order',
      mark: '质',
      label: '工单待检',
      category: 'quality',
      tone: 'warning',
      path: '/pages/production/workOrder/index',
    })),
    ...qualityPendingInventoryRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'quality_inventory',
      mark: '库',
      label: '库存待检',
      category: 'quality',
      tone: 'warning',
      path: '/pages/warehouse/finishedInventory/index',
    })),
    ...qualityExceptionRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'quality_exception',
      mark: '异',
      label: '异常处理',
      category: 'abnormal',
      tone: 'danger',
      path: '/pages/exception/index',
    })),
    ...qualityPartCheckRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'quality_part_check',
      mark: '齐',
      label: '零件齐套',
      category: 'quality',
      tone: 'primary',
      path: '/pages/part-status/query/index',
    })),
    ...qualityMaterialCheckRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'quality_material_check',
      mark: '料',
      label: '物料齐套',
      category: 'quality',
      tone: 'primary',
      path: '/pages/warehouse/materialCheck/index',
    })),
  ]
}

function buildSupplierTodos() {
  return [
    ...supplierPendingOrderRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'supplier_pending_order',
      mark: '接',
      label: '待接单',
      category: 'supplier',
      tone: 'warning',
      path: '/pages/purchase/supplierOrder/index',
    })),
    ...getSupplierPendingDeliveryRows().map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'supplier_pending_delivery',
      mark: '发',
      label: '待发货',
      category: 'supplier',
      tone: 'primary',
      path: '/pages/purchase/supplierDelivery/index',
    })),
    ...getSupplierProcessConfirmRows().map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'supplier_process_confirm',
      mark: '工',
      label: '工艺变更确认',
      category: 'supplier',
      tone: 'warning',
      path: '/pages/purchase/supplierOrder/index',
    })),
    ...supplierDeliveryExceptionRows.value.map((row, index) => normalizeBusinessTodo(row, index, {
      source: 'supplier_delivery_exception',
      mark: '异',
      label: '发货异常',
      category: 'abnormal',
      tone: 'danger',
      path: '/pages/purchase/supplierDeliveryException/index',
    })),
  ]
}

function normalizeBusinessTodo(row = {}, index = 0, options = {}) {
  const title = first(
    row.title,
    row.orderNo,
    row.order_no,
    row.deliveryNo,
    row.delivery_no,
    row.workOrderNo,
    row.work_order_no,
    row.businessNo,
    row.business_no,
    row.materialName,
    row.material_name,
    row.partName,
    row.part_name,
    options.label,
  )
  return {
    id: `${options.source || 'business'}-${first(row.id, row.pk, row.orderId, row.order_id, title, index)}`,
    source: options.source || 'business',
    mark: options.mark || '办',
    title,
    meta: [
      first(row.supplierName, row.supplier_name, row.customerName, row.customer_name, row.projectName, row.project_name, ''),
      first(row.moldNo, row.mold_no, row.partNo, row.part_no, row.materialNo, row.material_no, ''),
    ].filter(Boolean).join(' · '),
    label: first(row.statusLabel, row.status_label, options.label),
    tone: options.tone || 'primary',
    category: options.category || 'workflow',
    activityText: formatTime(first(row.updateTime, row.update_time, row.createTime, row.create_time, row.createdAt, row.created_at, '')),
    remark: first(row.remark, row.reason, row.description, row.exceptionReason, row.exception_reason, ''),
    raw: row,
    path: options.path || '',
  }
}

function getSupplierPendingDeliveryRows() {
  return supplierAcceptedOrderRows.value.filter((item) => (
    Number(first(item.pendingDeliveryQuantity, item.pending_delivery_quantity, item.pendingShipQuantity, item.pending_ship_quantity, 0)) > 0 ||
    ['pending_delivery', '待发货'].includes(first(item.deliveryStatus, item.delivery_status, item.statusLabel, item.status_label, ''))
  ))
}

function getSupplierProcessConfirmRows() {
  return [...supplierPendingOrderRows.value, ...supplierAcceptedOrderRows.value].filter((item) => (
    Number(first(item.pendingProcessRequestStatus, item.pending_process_request_status, 0)) === 1 ||
    Boolean(first(item.pendingProcessRequestReason, item.pending_process_request_reason, item.processChangeReason, item.process_change_reason, ''))
  ))
}

function normalizeActivityRow(row = {}, index = 0) {
  return {
    id: `activity-${row.id || row.messageId || index}`,
    source: 'activity',
    mark: '动',
    title: first(row.title, row.messageTitle, row.content, '近期动态'),
    meta: [first(row.operatorName, row.createBy, '系统'), first(row.objectName, row.businessNo, row.messageTypeLabel, '')].filter(Boolean).join(' · '),
    label: first(row.action, row.messageTypeLabel, '消息'),
    tone: row.readStatus === 0 || row.read === false ? 'warning' : 'muted',
    activityText: formatTime(row.createTime || row.createdAt || row.time),
    remark: first(row.messageContent, row.content, row.summary, ''),
    raw: row,
    path: '',
  }
}

function countByCategory(category) {
  return visibleTodoRows.value.filter((item) => item.category === category).length
}

function setPeriodType(value) {
  if (periodType.value === value) return
  periodType.value = value
  reload()
}

function onModeChange(event) {
  activeActionMode.value = event.currentIndex === 0 ? 'todo' : 'activity'
  updateDisplayRows()
}

function selectTodoTab(key) {
  activeTodoTab.value = key
  updateDisplayRows()
}

function selectSummary(item) {
  activeActionMode.value = item.mode || 'todo'
  activeTodoTab.value = item.tab || 'all'
  updateDisplayRows()
}

function openItem(item) {
  if (activeActionMode.value === 'activity') {
    if (item.path) navigate(item.path)
    return
  }
  activeTodo.value = item
  processForm.value = { action: 'approve', comment: '' }
  processPopup.value?.open('bottom')
}

function closeProcess() {
  processPopup.value?.close()
  activeTodo.value = null
}

async function submitProcess() {
  const todo = activeTodo.value
  if (!todo) return
  if (todo.source !== 'workflow') {
    closeProcess()
    navigate(todo.path)
    return
  }
  processing.value = true
  const payload = {
    taskId: todo.raw.taskId,
    processInstanceId: todo.raw.processInstanceId || todo.raw.instanceId,
    action: processForm.value.action,
    comment: processForm.value.comment,
    approved: processForm.value.action === 'approve',
  }
  const response = await dashboardWorkbenchApi.approveWorkflow(payload)
  processing.value = false
  if (response.code === 200) {
    toast.showSuccessToast('处理成功')
    closeProcess()
    reload()
    return
  }
  toast.showErrorToast(response.message || '处理失败')
}

function openQuickConfig() {
  quickPopup.value?.open('bottom')
}

function toggleQuick(key) {
  const set = new Set(selectedQuickKeys.value)
  if (set.has(key)) set.delete(key)
  else set.add(key)
  selectedQuickKeys.value = Array.from(set)
  uni.setStorageSync(QUICK_STORAGE_KEY, JSON.stringify(selectedQuickKeys.value))
}

function openTool(tool) {
  if (tool.action === 'scan') {
    uni.scanCode({
      success: (res) => {
        const value = res.result || ''
        if (value) {
          uni.showModal({ title: '扫码结果', content: value, showCancel: false })
        }
      },
      fail: () => toast.showErrorToast('扫码失败'),
    })
    return
  }
  navigate(tool.path)
}

function navigate(path) {
  if (!path) return
  uni.navigateTo({
    url: path,
    fail: () => uni.switchTab({ url: path }),
  })
}

function loadQuickKeys() {
  try {
    const value = JSON.parse(uni.getStorageSync(QUICK_STORAGE_KEY) || '[]')
    return Array.isArray(value) ? value : []
  } catch (error) {
    return []
  }
}

function purchaseTodoCount(summary = {}) {
  return ['splitItems', 'decisionItems', 'pricingItems', 'arrivalItems', 'exceptionItems', 'enhancementItems']
    .reduce((total, key) => total + toArray(summary[key]).length, 0)
}

function isDesignFirstUploadRow(row = {}) {
  return String(row.sourceLabel || '').trim() === '首批'
}

function isDesignApprovalPendingRow(row = {}) {
  const status = String(row.statusLabel || '').trim()
  return ['待下单', '上传导入', '待确认', '待设计确认'].some((label) => status.includes(label))
}

function isDesignTrackingRow(row = {}) {
  const status = String(row.statusLabel || '').trim()
  return ['拆单分组', '供应商决策', '已下单', '跟单中', '发货物流', '收货验收'].some((label) => status.includes(label))
}

function sumDesignItemCount(rows = []) {
  return rows.reduce((total, item) => total + Number(item.itemCount || 0), 0)
}

function countDistinctDesignMolds(rows = []) {
  return new Set(rows.map((item) => item.moldNo).filter(Boolean)).size
}

function designStatusPreview(rows = [], fallback = '按设计清单流转') {
  const statuses = [...new Set(rows.map((item) => item.statusLabel).filter(Boolean))]
  return statuses.length ? statuses.slice(0, 2).join('、') : fallback
}

function designSourcePreview(rows = [], fallback = '按设计来源跟进') {
  const sources = [...new Set(rows.map((item) => item.sourceLabel).filter(Boolean))]
  return sources.length ? sources.slice(0, 2).join('、') : fallback
}

function sourceLabel(item) {
  return {
    workflow: '审批流程',
    schedule: '排产工作台',
    work_order: '生产工单',
    purchase: '采购工作台',
  }[item.source] || '工作台事项'
}

function processBlockedText(item) {
  if (item.source === 'schedule') return '排产任务需要进入工序报工或排产页面继续处理。'
  if (item.source === 'work_order') return '生产工单需要进入工单页面处理质检、异常或排产事项。'
  if (item.source === 'purchase') return '采购待办需要进入对应采购页面处理。'
  return '该事项暂不支持在工作台直接处理。'
}

function workOrderLabel(row = {}) {
  if (Number(row.rescheduleRequestStatus ?? row.reschedule_request_status) === 1) return '待重排'
  if ([1, 2, 3, 4].includes(Number(row.abnormalStatus ?? row.abnormal_status))) return '异常'
  if (Number(row.scheduleStatus ?? row.schedule_status) === 0) return '待排产'
  if (Number(row.status) === 5) return '待质检'
  return '工单'
}

function workOrderTone(row = {}) {
  return workOrderLabel(row) === '异常' ? 'danger' : 'primary'
}

function workOrderCategory(row = {}) {
  if (workOrderLabel(row) === '异常') return 'abnormal'
  return 'work_order'
}

function workflowTodoCategory(item = {}) {
  const businessType = String(item.businessType || item.business_type || '')
  if (businessType.includes('purchase')) return 'purchase'
  if (businessType.includes('material_inbound') || businessType.includes('bom_pending_purchase')) return 'purchase'
  if (businessType.includes('repair') || businessType.includes('abnormal') || businessType.includes('exception')) return 'abnormal'
  if (businessType.includes('work_order') || businessType.includes('production') || businessType.includes('trial_mold') || businessType.includes('assembly')) return 'work_order'
  if (businessType.includes('delivery')) return 'sales'
  if (businessType.includes('quality')) return 'quality'
  if (businessType.includes('design')) return 'design'
  if (businessType.includes('equipment')) return 'equipment'
  if (businessType.includes('warehouse')) return 'warehouse'
  if (businessType.includes('outbound')) return 'outbound'
  if (businessType.includes('supplier')) return 'supplier'
  return 'workflow'
}

function workOrderActivity(row = {}) {
  if (workOrderLabel(row) === '待重排') return '等待排产调整'
  if (workOrderLabel(row) === '异常') return '异常待处理'
  if (workOrderLabel(row) === '待排产') return '等待排产'
  if (workOrderLabel(row) === '待质检') return '等待质检'
  return '进入工单页面继续处理'
}

function isRisk(row = {}) {
  const text = `${row.status || ''}${row.statusText || ''}${row.statusLabel || ''}${row.warning || ''}${row.risk || ''}`
  return /超期|延期|逾期|异常|风险|overdue|risk/i.test(text)
}

function first(...values) {
  const value = values.find((item) => item !== undefined && item !== null && String(item).trim() !== '')
  return value == null ? '' : String(value)
}

function toArray(value) {
  return Array.isArray(value) ? value : []
}

function resolveRoleKey(role) {
  if (role == null) return ''
  if (typeof role === 'string') return role.toLowerCase()
  return String(role.roleKey || role.role_key || role.key || role.name || '').toLowerCase()
}

function hasIdentityKeyword(keywords = []) {
  return keywords.some((keyword) => workbenchIdentityText.value.includes(keyword))
}

function numberText(value) {
  const number = Number(value)
  return Number.isFinite(number) ? String(number) : '0'
}

function sanitizeErrorMessage(value) {
  const text = first(value, '')
  if (!text) return '接口失败'
  if (/sqlalchemy|asyncpg|traceback|programmingerror|undefinedcolumn|undefinedtable/i.test(text)) {
    return '后端数据结构未同步'
  }
  return text.length > 120 ? `${text.slice(0, 120)}...` : text
}

function formatClock(date) {
  const pad = (value) => String(value).padStart(2, '0')
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function formatDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function formatTime(value) {
  if (!value) return ''
  return String(value).replace('T', ' ').slice(0, 16)
}
</script>

<style lang="scss" scoped>
.page { height:calc(100vh - var(--window-top)); background:#f4f7fb; box-sizing:border-box; overflow:hidden; }
.page-paging { height:100%; }
.scroll-content { padding-top:1rpx; }
.welcome-card,.top-card,.panel,.todo-card { margin:24rpx 24rpx 0; border:2rpx solid #dbe5f1; border-radius:20rpx; background:#fff; box-shadow:0 10rpx 28rpx rgba(15,23,42,.05); }
.welcome-card { padding:26rpx; display:flex; align-items:center; }
.avatar-box { width:92rpx; height:92rpx; border-radius:24rpx; overflow:hidden; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:36rpx; font-weight:900; }
.avatar-box image { width:100%; height:100%; }
.welcome-main { flex:1; min-width:0; margin-left:20rpx; }
.welcome-title,.panel-title,.action-title,.sheet-title { display:block; color:#0f172a; font-size:32rpx; line-height:1.35; font-weight:900; }
.welcome-meta,.welcome-focus,.panel-subtitle,.action-subtitle,.sheet-subtitle { display:block; margin-top:8rpx; color:#64748b; font-size:24rpx; line-height:1.45; }
.top-grid { display:flex; margin:20rpx 24rpx 0; }
.top-card { flex:1; min-width:0; margin:0; padding:22rpx; }
.top-card + .top-card { margin-left:16rpx; }
.top-card-head,.panel-head,.action-head,.todo-top,.sheet-head,.process-summary,.summary-row,.config-row { display:flex; align-items:center; }
.top-card-head,.panel-head,.action-head,.sheet-head,.summary-row { justify-content:space-between; }
.top-card-head text { color:#475569; font-size:24rpx; font-weight:800; }
.weather-main,.clock-time { display:block; margin-top:18rpx; color:#0f172a; font-size:34rpx; font-weight:900; }
.weather-sub,.clock-date,.clock-week { display:block; margin-top:8rpx; color:#64748b; font-size:23rpx; }
.period-panel { margin:20rpx 24rpx 0; padding:8rpx; border-radius:999rpx; background:#e2e8f0; display:flex; }
.period-item { flex:1; height:58rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; color:#475569; font-size:25rpx; font-weight:800; }
.period-item.active { background:#fff; color:#2563eb; box-shadow:0 8rpx 18rpx rgba(37,99,235,.14); }
.kpi-grid { margin:20rpx 24rpx 0; }
.kpi-card { padding:22rpx; border-radius:18rpx; border:2rpx solid #dbe5f1; background:#fff; display:flex; justify-content:space-between; align-items:center; }
.kpi-card + .kpi-card { margin-top:16rpx; }
.kpi-card.tone-blue { background:#eff6ff; border-color:#bfdbfe; }
.kpi-card.tone-green { background:#f0fdf4; border-color:#bbf7d0; }
.kpi-card.tone-purple { background:#f5f3ff; border-color:#ddd6fe; }
.kpi-card.tone-warning { background:#fff7ed; border-color:#fed7aa; }
.kpi-card.tone-danger { background:#fff1f2; border-color:#fecdd3; }
.kpi-label,.kpi-foot,.kpi-side text:first-child { display:block; color:#64748b; font-size:23rpx; }
.kpi-value { display:block; margin-top:8rpx; color:#0f172a; font-size:38rpx; font-weight:900; }
.kpi-side { min-width:130rpx; padding:18rpx; border-radius:16rpx; background:rgba(255,255,255,.7); text-align:center; }
.kpi-side text:last-child { display:block; margin-top:6rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.panel { padding:24rpx; }
.plain-action { flex:0 0 auto; display:flex; align-items:center; padding:10rpx 14rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:23rpx; font-weight:800; }
.plain-action text { margin-left:6rpx; }
.tool-grid,.quick-grid { display:flex; flex-wrap:wrap; margin-top:20rpx; }
.tool-item { width:25%; min-height:96rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#334155; font-size:23rpx; }
.tool-item text { margin-top:8rpx; }
.quick-entry { width:25%; min-height:118rpx; display:flex; flex-direction:column; align-items:center; justify-content:flex-start; color:#334155; font-size:23rpx; text-align:center; }
.quick-icon { width:68rpx; height:68rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; font-size:28rpx; font-weight:900; }
.quick-entry > text { margin-top:10rpx; line-height:1.25; }
.summary-list { margin-top:16rpx; border-radius:16rpx; overflow:hidden; border:1rpx solid #e2e8f0; }
.summary-row { min-height:72rpx; padding:0 18rpx; background:#fff; color:#334155; font-size:25rpx; }
.summary-row + .summary-row { border-top:1rpx solid #e2e8f0; }
.summary-row text:last-child { color:#0f172a; font-weight:900; }
.action-head { margin:28rpx 24rpx 0; align-items:flex-start; }
.alert-pill { margin-left:16rpx; padding:8rpx 14rpx; border-radius:999rpx; background:#fff1f2; color:#e11d48; font-size:22rpx; font-weight:900; }
.switch-card { margin:18rpx 24rpx 0; padding:10rpx; border-radius:18rpx; background:#fff; border:1rpx solid #dbe5f1; }
.tabs-row { margin:16rpx 24rpx 0; display:flex; flex-wrap:wrap; }
.tab-chip { margin-right:12rpx; margin-bottom:12rpx; padding:12rpx 18rpx; border-radius:999rpx; border:1rpx solid #dbe5f1; background:#fff; color:#475569; font-size:23rpx; font-weight:800; }
.tab-chip.active { border-color:#93c5fd; background:#eff6ff; color:#2563eb; }
.todo-card { padding:22rpx; }
.todo-mark { width:70rpx; height:70rpx; border-radius:18rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; font-size:28rpx; font-weight:900; }
.source-workflow { background:#fff7ed; color:#ea580c; }
.source-schedule { background:#eff6ff; color:#2563eb; }
.source-work_order { background:#f0fdf4; color:#16a34a; }
.source-purchase { background:#f5f3ff; color:#7c3aed; }
.source-activity { background:#f8fafc; color:#475569; }
.todo-main { flex:1; min-width:0; margin-left:18rpx; }
.todo-title { display:block; color:#0f172a; font-size:29rpx; line-height:1.35; font-weight:900; word-break:break-all; }
.todo-meta,.todo-activity { display:block; margin-top:7rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.todo-tag { flex:0 0 auto; margin-left:12rpx; padding:8rpx 12rpx; border-radius:999rpx; font-size:21rpx; font-weight:900; }
.tone-primary,.tone-blue { background:#eff6ff; color:#2563eb; }
.tone-success,.tone-green { background:#f0fdf4; color:#16a34a; }
.tone-warning { background:#fff7ed; color:#ea580c; }
.tone-danger { background:#fff1f2; color:#e11d48; }
.tone-muted { background:#f8fafc; color:#64748b; }
.todo-remark { margin-top:16rpx; padding:14rpx 16rpx; border-radius:14rpx; background:#f8fafc; color:#64748b; font-size:23rpx; line-height:1.5; }
.bottom-space { height:calc(72rpx + env(safe-area-inset-bottom)); }
.sheet { max-height:82vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; overflow:auto; }
.embedded .sheet { transform:translateY(calc(-118rpx - env(safe-area-inset-bottom))); }
.quick-scroll-sheet { overflow:hidden; }
.quick-config-scroll { max-height:60vh; margin-top:20rpx; }
.quick-config { margin-top:20rpx; }
.quick-config-scroll .quick-config { margin-top:0; padding-bottom:12rpx; }
.config-row { min-height:92rpx; padding:16rpx; border:1rpx solid #e2e8f0; border-radius:16rpx; background:#fff; }
.config-row + .config-row { margin-top:12rpx; }
.config-row.checked { border-color:#93c5fd; background:#eff6ff; }
.config-main { flex:1; min-width:0; margin-left:16rpx; }
.config-main text:first-child { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.config-main text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.process-body { margin-top:20rpx; }
.process-summary { padding:18rpx; border-radius:16rpx; background:#f8fafc; color:#334155; font-size:24rpx; }
.process-summary text:last-child { color:#2563eb; font-weight:900; }
.form-block { margin-top:18rpx; }
.form-label { display:block; margin-bottom:10rpx; color:#334155; font-size:24rpx; font-weight:900; }
.textarea { width:100%; min-height:150rpx; padding:18rpx; border-radius:16rpx; border:1rpx solid #dbe5f1; background:#f8fafc; box-sizing:border-box; font-size:25rpx; }
.blocked-box { margin-top:18rpx; padding:18rpx; border-radius:16rpx; background:#fff7ed; }
.blocked-box text { display:block; color:#92400e; font-size:24rpx; line-height:1.5; }
.blocked-box text:first-child { font-weight:900; }
.sheet-actions { margin-top:24rpx; display:flex; }
.btn { flex:1; height:78rpx; border-radius:16rpx; font-size:27rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.btn + .btn { margin-left:16rpx; }
.btn.ghost { background:#f8fafc; color:#334155; border:1rpx solid #dbe5f1; }
.btn.primary { background:#2563eb; color:#fff; }
</style>
