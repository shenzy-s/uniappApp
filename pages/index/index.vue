<template>
  <view class="index-layout">
    <workbench-reminder v-if="!isPressCollectionHome" />
    <view class="top-bar" :style="topBarStyle">
      <button v-if="!isPressCollectionHome" class="menu-trigger" @click="openMenuDrawer">
        <uni-icons type="list" size="28" color="#111827" />
      </button>
      <view v-else class="top-spacer"></view>
      <view class="top-title">
        <text>首页</text>
        <text>{{ roleLabel }}</text>
      </view>
      <view class="top-spacer"></view>
    </view>
    <view :class="['index-page', { 'press-index-page': isPressCollectionHome }]" :style="indexPageStyle">
      <press-collection-home v-if="isPressCollectionHome && pressCollectionMode === 'mold'" />
      <press-collection-alarm v-else-if="isPressCollectionHome" />
      <dashboard-workbench v-else embedded />
    </view>

    <view v-if="drawerVisible && !isPressCollectionHome" class="drawer-mask" @click="closeMenuDrawer"></view>
    <view v-if="!isPressCollectionHome" :class="drawerVisible ? 'side-drawer open' : 'side-drawer'" :style="sideDrawerStyle">
      <view class="drawer-head">
        <view class="drawer-brand">
          <view class="drawer-logo">
            <image src="/static/logo2.png" mode="aspectFit" />
          </view>
          <view class="drawer-brand-text">
            <text class="drawer-title">Mold RY</text>
            <text class="drawer-subtitle">菜单导航</text>
          </view>
        </view>
        <button class="drawer-close" @click="closeMenuDrawer">
          <uni-icons type="closeempty" size="24" color="#64748b" />
        </button>
      </view>
      <scroll-view scroll-y class="drawer-scroll">
        <view v-if="menuLoading" class="drawer-state loading">
          <view class="drawer-loading-icon"></view>
          <text>正在加载菜单</text>
        </view>
        <view v-else-if="menuError" class="drawer-state error">
          <view class="drawer-error-icon">
            <uni-icons type="info" size="20" color="#ef4444" />
          </view>
          <text>{{ menuError }}</text>
          <button :disabled="menuLoading" @click="reloadMenuDrawer">重新加载</button>
        </view>
        <view v-else-if="groupedMenus.length === 0" class="drawer-empty">
          <text>暂无可用入口</text>
        </view>
        <template v-else>
        <view v-for="group in groupedMenus" :key="group.key" :class="isMenuGroupExpanded(group.key) ? 'drawer-group expanded' : 'drawer-group'">
          <view v-if="group.standalone" class="drawer-standalone-item" @click="navigateFromDrawer(group.items[0].path)">
            <view class="drawer-standalone-icon" :style="{ background: group.items[0].iconBg, color: group.items[0].iconColor }">
              <text>{{ group.items[0].icon }}</text>
            </view>
            <text class="drawer-standalone-name">{{ group.items[0].name }}</text>
            <uni-icons type="right" size="15" color="#cbd5e1" />
          </view>
          <template v-else>
          <view class="drawer-group-head" @click="toggleMenuGroup(group.key)">
            <view class="drawer-group-icon">
              <text>{{ group.title.slice(0, 1) }}</text>
            </view>
            <view class="drawer-group-title">
              <text>{{ group.title }}</text>
              <text v-if="group.badgeText" class="count-badge">{{ group.badgeText }}</text>
            </view>
            <view :class="isMenuGroupExpanded(group.key) ? 'drawer-group-meta expanded' : 'drawer-group-meta'">
              <text>{{ group.items.length }} 项</text>
              <uni-icons :type="isMenuGroupExpanded(group.key) ? 'up' : 'down'" size="15" color="#94a3b8" />
            </view>
          </view>
          <view :class="isMenuGroupExpanded(group.key) ? 'drawer-group-body expanded' : 'drawer-group-body'">
            <template v-for="item in group.displayItems" :key="item.displayKey">
              <view
                v-if="item.type === 'parent'"
                :class="['drawer-parent-item', { disabled: item.disabled }]"
                @click="toggleMenuParent(item.key)"
              >
                <view class="drawer-parent-icon">
                  <text>{{ item.name.slice(0, 1) }}</text>
                </view>
                <view
                  class="drawer-item-main"
                  @click.stop="item.path ? navigateFromDrawerItem(item) : toggleMenuParent(item.key)"
                >
                  <text class="drawer-item-name">{{ item.name }}</text>
                  <text v-if="item.badgeText" class="drawer-item-badge">{{ item.badgeText }}</text>
                </view>
                <uni-icons :type="isMenuParentExpanded(item.key) ? 'up' : 'down'" size="15" color="#94a3b8" />
              </view>
              <view
                v-else-if="!item.parentName || isMenuParentExpanded(item.parentKey)"
                :class="[item.parentName ? 'drawer-item nested' : 'drawer-item', { disabled: item.disabled }]"
                @click="navigateFromDrawerItem(item)"
              >
                <view class="drawer-item-icon" :style="{ background: item.iconBg, color: item.iconColor }">
                  <text>{{ item.icon }}</text>
                </view>
                <view class="drawer-item-main">
                  <text class="drawer-item-name">{{ item.name }}</text>
                  <text v-if="item.badgeText" class="drawer-item-badge">{{ item.badgeText }}</text>
                </view>
                <uni-icons type="right" size="15" color="#cbd5e1" />
              </view>
            </template>
          </view>
          </template>
        </view>
        </template>
      </scroll-view>
    </view>

    <bottom-nav current="home" />
  </view>
</template>

<script>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { onShow } from '@dcloudio/uni-app'
import BottomNav from '../../components/bottom-nav/bottom-nav.vue'
import DashboardWorkbench from '../../components/dashboard-workbench/dashboard-workbench.vue'
import PressCollectionAlarm from '../../components/press-collection/alarm.vue'
import PressCollectionHome from '../../components/press-collection/index.vue'
import { userApi } from '../../api/system/user'
import { menuApi } from '../../api/system/menu'
import { navigationCatalogItems } from '../../api/system/menuNavigationProjection'
import {
  REPAIR_ENTRY_TYPE,
  appendRepairRouteQuery,
  resolveRepairEntryType,
  resolveRepairMobilePath,
} from '../../utils/repairNavigation'
import { messageApi } from '../../api/system/message'
import { workflowApplicationApi } from '../../api/workflow/application'
import { workflowTodoApi } from '../../api/workflow/todo'
import { useUserStore } from '../../store/user'
import { setWarehouseInventoryRoutes } from '../../store/warehouseInventory'
import { useToast } from '../../hooks/useToast'
import { authGuard, hasAnyPermission, hasAnyRole } from '../../router/guard'
import { isPressCollectionUser } from '../../utils/roleHome'
import { PROCEDURE_WORK_REPORT_ACCESS_PERMISSIONS, WORK_ORDER_REPORT_ACCESS_PERMISSIONS } from '../../constants/workReport'
import { hideNativeTabBarSafely } from '../../utils/tabBar'
import { AI_LANDING_STACK_TARGET_KEY, isAiLandingPage } from '../../utils/aiLandingPage'
import { chairmanDisplayText, workbenchTitleForPath } from '../../utils/aiWorkbenchDisplay'
import {
  RECONCILE_PROCESSOR_ROLE_KEYS,
  RECONCILE_SUPPLIER_ROLE_KEYS,
  resolveReconcileActorType,
} from '../../utils/reconcileRole'
import { resolveUserPermissionKeys, resolveUserRoleKeys } from '../../utils/userRole'
import {
  navigateToWithSubpackagePreload,
  preloadSubpackageForPath,
} from '../../utils/subpackageNavigation'
import pagesConfig from '../../pages.json'

function toArray(value) {
  return Array.isArray(value) ? value : []
}

const ADMIN_ROLE_KEY = 'admin'
const SUPPLIER_ROLE_KEY = 'supplier'
const PROCESSOR_ROLE_KEY = 'processor'
const ALL_PERMISSION_KEY = '*:*:*'

function normalizeText(value) {
  return value == null ? '' : String(value).trim()
}

function getRouteTitle(route = {}) {
  return normalizeText(route.meta?.title || route.menuName || route.name)
}

function normalizeMenuGroupTitle(title, route = {}) {
  const routeName = normalizeText(route.name || route.routeName)
  const routePath = normalizeRoutePath(route.path)
  const normalizedTitle = normalizeText(title)
  if (
    routePath === 'visualScreen'
    || routePath === 'production/visualScreen'
    || routeName === 'VisualScreenRoot'
    || normalizedTitle === '工单运营看板'
  ) {
    return '仪表盘'
  }
  if (
    routeName === 'Workflow'
    || routePath === 'workflow'
    || normalizedTitle === '审批管理'
    || normalizedTitle === '审批中心'
    || normalizedTitle === '消息管理'
    || normalizedTitle === '工作流设置'
  ) {
    return '工作流设置'
  }
  if (normalizedTitle === 'AI 管理') {
    return 'AI工作台'
  }
  return normalizedTitle
}

function normalizeRoutePath(value) {
  return normalizeText(value).replace(/^\/+/, '').replace(/\/index$/, '')
}

function normalizePagePath(value) {
  const text = normalizeText(value).replace(/^\/+/, '')
  return text ? `/${text}` : ''
}

function normalizeComponentPath(value) {
  return normalizeRoutePath(value).replace(/\/index$/, '')
}

function getRouteComponent(route = {}) {
  return normalizeComponentPath(route.component)
}

function getRouteKey(route = {}) {
  const title = getRouteTitle(route)
  const component = getRouteComponent(route)
  const path = normalizeRoutePath(route.path)
  const routeName = normalizeText(route.routeName || route.name)
  const query = typeof route.query === 'string' ? route.query : JSON.stringify(route.query || {})

  const isAiConversation = component === 'ai/procurementConversation'
    || path.includes('procurement-conversation')
    || path.includes('role-conversation')
  if (isAiConversation && /(?:roleResident|roleResidentKey|roleKey|aiRole)[\"'=\s:]+mold_manager/i.test(query)) return 'ai:moldManager'
  if (isAiConversation && query.includes('design_user')) return 'ai:designUser'
  if (isAiConversation && query.includes('design_manager')) return 'ai:designManager'
  if (isAiConversation && query.includes('purchase_user')) return 'ai:purchaseUser'
  if (isAiConversation && query.includes('purchase_manager')) return 'ai:purchaseManager'
  if (isAiConversation && query.includes('outsource_manager')) return 'ai:outsourceManager'
  if (isAiConversation && query.includes('general_manager')) return 'ai:generalManager'
  if (isAiConversation && query.includes('warehouse_user')) return 'ai:warehouseUser'
  if (isAiConversation && query.includes('material_user')) return 'ai:materialUser'
  if (isAiConversation && query.includes('production_leader')) return 'ai:productionLeader'
  if (isAiConversation && query.includes('production_planner')) return 'ai:productionPlanner'
  if (isAiConversation && query.includes('supplier')) return 'ai:supplier'
  if (isAiConversation && query.includes('processor')) return 'ai:processor'
  if (isAiConversation && query.includes('finance_user')) return 'ai:financeUser'
  if (
    path === 'inspection-record' ||
    routeName === 'QualityInspectionRecord' ||
    title === '质检记录'
  ) return 'quality:inspectionRecord'

  return [
    component,
    path,
    routeName,
    title,
  ].filter(Boolean).join('|')
}

function getRouteKeyCandidates(route = {}) {
  const title = getRouteTitle(route)
  const component = getRouteComponent(route)
  const path = normalizeRoutePath(route.path)
  const routeName = normalizeText(route.routeName || route.name)
  return [
    getRouteKey(route),
    [component, path, routeName].filter(Boolean).join('|'),
    [component, path].filter(Boolean).join('|'),
    [path, routeName].filter(Boolean).join('|'),
    component,
    path,
    routeName,
    title,
  ].filter(Boolean)
}

export default {
  components: {
    BottomNav,
    DashboardWorkbench,
    PressCollectionAlarm,
    PressCollectionHome,
  },
  setup() {
    const userStore = useUserStore()
    const toast = useToast()
    const routerMenus = ref([])
    const routerMenusLoaded = ref(false)
    const menuLoading = ref(false)
    const menuError = ref('')
    const menuLoadedSuccessfully = ref(false)
    const navigationCatalog = ref([])
    const navigationCatalogLoaded = ref(false)
    const todoPendingCount = ref(0)
    const unreadMessageCount = ref(0)
    const applicationCount = ref(0)
    const drawerVisible = ref(false)
    const expandedMenuGroups = ref([])
    const expandedMenuParents = ref([])
    const pressCollectionMode = ref('mold')
    let homeBadgeCountPromise = null
    let pendingAiLandingOpening = false
    const statusBarHeight = ref(0)

    const userInfo = computed(() => userStore.userInfo.value || {})
    const roleKeys = computed(() => resolveUserRoleKeys(userInfo.value))
    const permissionKeys = computed(() => resolveUserPermissionKeys(userInfo.value))
    const isAdmin = computed(() => roleKeys.value.includes(ADMIN_ROLE_KEY) || permissionKeys.value.includes(ALL_PERMISSION_KEY))
    const isSupplier = computed(() => roleKeys.value.some((role) => RECONCILE_SUPPLIER_ROLE_KEYS.includes(role)))
    const isProcessor = computed(() => roleKeys.value.some((role) => RECONCILE_PROCESSOR_ROLE_KEYS.includes(role)))
    const isPressCollectionHome = computed(() => isPressCollectionUser(userInfo.value))
    const roleLabel = computed(() => {
      if (isAdmin.value) return '管理员'
      if (isProcessor.value) return '加工方'
      if (isSupplier.value) return '供应商'
      return '平台用户'
    })
    const topBarStyle = computed(() => ({
      paddingTop: `${statusBarHeight.value}px`
    }))
    const indexPageStyle = computed(() => ({
      top: `${statusBarHeight.value + 44}px`
    }))
    const sideDrawerStyle = computed(() => ({
      paddingTop: `${statusBarHeight.value}px`
    }))
    const menuGroups = [
      {
        key: 'dashboard',
        title: '仪表盘',
        items: [
          {
            name: '工单运营看板',
            icon: '板',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/production/visualScreen/index',
            alwaysShowInHome: true,
            forceStaticGroup: true,
            keepName: true,
            permissions: ['production:visualScreen:list'],
            routeKeys: ['production/visualScreen|production/visual-screen|visualScreen|工单运营看板|运营看板'],
          },
          {
            name: '排产运营看板',
            icon: '排',
            iconBg: '#f5f3ff',
            iconColor: '#7c3aed',
            path: '/pages/scheduling/monitor/index',
            alwaysShowInHome: true,
            forceStaticGroup: true,
            permissions: [],
            routeKeys: ['scheduling/cockpit/monitor|SchedulingProductionMonitor|排产运营看板', 'scheduling/production/monitor|排产运营看板', '排产运营看板'],
          },
        ],
      },
      {
        key: 'scheduling',
        title: '排产管理',
        items: [
          {
            name: '排产工作台',
            icon: '排',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/scheduling/workbench/index',
            alwaysShowInHome: true,
            forceStaticGroup: true,
            permissions: [],
            routeKeys: [
              'scheduling/dashboard/Dashboard|scheduling/dashboard|排产工作台',
              'scheduling/dashboard/Dashboard|Dashboard|排产工作台',
              'scheduling/dashboard|排产工作台',
              'scheduling/dashboard/dashboard|排产工作台',
              'scheduling/dashboard/Dashboard|scheduling/cockpit/dashboard|工作台',
              'scheduling/dashboard/Dashboard|cockpit/dashboard|工作台',
              'scheduling/dashboard/Dashboard|dashboard|工作台',
              'scheduling/cockpit/dashboard|工作台',
              'scheduling/dashboard|dashboard|工作台',
              'scheduling/dashboard/dashboard',
              'scheduling/dashboard|排产管理工作台',
              '排产工作台',
              '排产管理工作台',
            ],
          },
          {
            name: '预排产',
            icon: '预',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/scheduling/planning/preplan/index',
            permissions: ['scheduling:preplan:query', 'scheduling:preplan:preview', 'scheduling:smart:list'],
            parentName: '计划排产',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/SmartScheduling|SmartScheduling|预排产',
              'scheduling/planning/preplan|preplan|Preplan|预排产',
              'scheduling/preplan|preplan|预排产',
              'scheduling/smart|SmartScheduling|预排产',
              'scheduling/planning/smart|SmartScheduling|预排产',
              '计划排产|预排产',
              '预排产',
            ],
          },
          {
            name: '订单排程',
            icon: '排',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/scheduling/planning/order/index',
            permissions: ['scheduling:order:list', 'scheduling:order:query', 'scheduling:smart:list', 'scheduling:preplan:query'],
            parentName: '计划排产',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/OrderScheduling|OrderScheduling|订单排程',
              'scheduling/order|OrderScheduling|订单排程',
              'scheduling/planning/order|OrderScheduling|订单排程',
              'scheduling/planning/order-scheduling|OrderScheduling|订单排程',
              '计划排产|订单排程',
              '订单排程',
            ],
          },
          {
            name: '甘特计划',
            icon: '甘',
            iconBg: '#fff7ed',
            iconColor: '#ea580c',
            path: '/pages/scheduling/planning/gantt/index',
            permissions: ['scheduling:machine:list', 'scheduling:smart:list', 'scheduling:preplan:query'],
            parentName: '计划排产',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/GanttChart|GanttChart|甘特计划',
              'scheduling/gantt|GanttChart|甘特计划',
              'scheduling/planning/gantt|GanttChart|甘特计划',
              '计划排产|甘特计划',
              '甘特计划',
            ],
          },
          {
            name: '机台排程',
            icon: '机',
            iconBg: '#f0f9ff',
            iconColor: '#0284c7',
            path: '/pages/scheduling/planning/machine/index',
            permissions: ['scheduling:machine:list', 'scheduling:smart:list', 'scheduling:preplan:query'],
            parentName: '计划排产',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/MachineSchedule|MachineSchedule|机台排程',
              'scheduling/machine-schedule|MachineSchedule|机台排程',
              'scheduling/planning/machine-schedule|MachineSchedule|机台排程',
              'scheduling/planning/machine|MachineSchedule|机台排程',
              '计划排产|机台排程',
              '机台排程',
            ],
          },
          {
            name: '同类设备任务互换',
            icon: '同',
            iconBg: '#fff1f2',
            iconColor: '#e11d48',
            path: '/pages/scheduling/planning/machine-task-swap/index',
            permissions: ['scheduling:machine:list', 'scheduling:smart:list', 'scheduling:preplan:query'],
            parentName: '计划排产',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/MachineTaskSwap|MachineTaskSwap|同类设备任务互换',
              'scheduling/planning/machine-task-swap|MachineTaskSwap|同类设备任务互换',
              'scheduling/planning/machine-task-swap|同类设备任务互换',
              'scheduling/machine-task-swap|同类设备任务互换',
              '计划排产|同类设备任务互换',
              '同类设备任务互换',
            ],
          },
          {
            name: '工艺调整',
            icon: '艺',
            iconBg: '#f5f3ff',
            iconColor: '#7c3aed',
            path: '/pages/scheduling/planning/route/index',
            permissions: ['scheduling:routeAdjustment:list', 'scheduling:smart:list', 'scheduling:preplan:query'],
            parentName: '计划排产',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/RouteAdjustment|RouteAdjustment|工艺调整',
              'scheduling/route-adjustment|RouteAdjustment|工艺调整',
              'scheduling/planning/route-adjustment|RouteAdjustment|工艺调整',
              'scheduling/planning/route|RouteAdjustment|工艺调整',
              '计划排产|工艺调整',
              '工艺调整',
            ],
          },
          {
            name: '排产异常管理',
            icon: '异',
            iconBg: '#fff1f2',
            iconColor: '#e11d48',
            path: '/pages/scheduling/planning/exception/index',
            permissions: ['scheduling:exception:list', 'scheduling:smart:list', 'scheduling:preplan:query'],
            parentName: '计划排产',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/ExceptionMgmt|ExceptionMgmt|排产异常管理',
              'scheduling/center/ExceptionMgmt|ExceptionMgmt|异常管理',
              'scheduling/center/Exception|ExceptionMgmt|排产异常管理',
              'scheduling/exception|ExceptionMgmt|异常管理',
              'scheduling/planning/exception|ExceptionMgmt|异常管理',
              'scheduling/planning/exception-management|ExceptionMgmt|异常管理',
              '计划排产|排产异常管理',
              '计划排产|异常管理',
              '排产异常管理',
            ],
          },
          {
            name: '紧急插单',
            icon: '急',
            iconBg: '#fff7ed',
            iconColor: '#ea580c',
            path: '/pages/scheduling/planning/urgent/index',
            permissions: ['scheduling:urgentOrder:list', 'scheduling:smart:list', 'scheduling:preplan:query'],
            parentName: '计划排产',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/UrgentOrder|UrgentOrder|紧急插单',
              'scheduling/business/urgent-order|UrgentOrder|紧急插单',
              'scheduling/urgent-order|UrgentOrder|紧急插单',
              'scheduling/planning/urgent|UrgentOrder|紧急插单',
              '计划排产|紧急插单',
            ],
          },
          {
            name: '设备状态',
            icon: '设',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/scheduling/production/device-status/index',
            permissions: ['scheduling:deviceRuntime:list', 'scheduling:deviceStatus:list', 'scheduling:machine:list'],
            parentName: '生产现场',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/DeviceRuntimeStatus|DeviceRuntimeStatus|设备状态',
              'scheduling/device-runtime-status|DeviceRuntimeStatus|设备状态',
              'scheduling/device-runtime-status|deviceruntimestatus|设备状态',
              'scheduling/production/device-status|DeviceRuntimeStatus|设备状态',
              '生产现场|设备状态',
              '设备状态',
            ],
          },
          {
            name: '设备报工',
            icon: '报',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/scheduling/production/device-work-report/index',
            permissions: ['scheduling:deviceWorkReport:list', 'scheduling:workReport:list', 'scheduling:machine:list'],
            parentName: '生产现场',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/DeviceWorkReport|DeviceWorkReport|设备报工',
              'scheduling/device-work-report|DeviceWorkReport|设备报工',
              'scheduling/device-work-report|deviceworkreport|设备报工',
              'scheduling/production/device-work-report|DeviceWorkReport|设备报工',
              '生产现场|设备报工',
              '设备报工',
            ],
          },
          {
            name: '排班配置',
            icon: '班',
            iconBg: '#fff7ed',
            iconColor: '#ea580c',
            path: '/pages/scheduling/resource/worker-coverage/index',
            permissions: ['scheduling:workerCoverage:list', 'scheduling:workerConfig:list', 'scheduling:machine:list'],
            parentName: '资源配置',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/center/WorkerCoverageConfig|WorkerCoverageConfig|排班配置',
              'scheduling/worker-coverage-config|WorkerCoverageConfig|排班配置',
              'scheduling/worker-coverage-config|workercoverageconfig|排班配置',
              'scheduling/resource/worker-coverage|WorkerCoverageConfig|排班配置',
              '资源配置|排班配置',
              '排班配置',
            ],
          },
          {
            name: '设备管理',
            icon: '设',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/scheduling/resource/equipment/index',
            permissions: ['scheduling:equipment:list', 'scheduling:machine:list'],
            parentName: '资源配置',
            alwaysShowInHome: true,
            routeKeys: [
              'assets/equipment|EquipmentMgmt|设备管理',
              'scheduling/assets/equipment|EquipmentMgmt|设备管理',
              'scheduling/resource/equipment|EquipmentMgmt|设备管理',
              'scheduling/center/EquipmentMgmt|EquipmentMgmt|设备管理',
              '资源配置|设备管理',
            ],
          },
          {
            name: '刀具中心',
            icon: '刀',
            iconBg: '#fff7ed',
            iconColor: '#ea580c',
            path: '/pages/scheduling/resource/tooling/index',
            permissions: ['scheduling:tooling:list', 'scheduling:machine:list'],
            parentName: '资源配置',
            alwaysShowInHome: true,
            routeKeys: [
              'scheduling/assets/ToolingCenter|assets/tooling|刀具中心',
              'assets/tooling|ToolingCenter|刀具中心',
              'scheduling/assets/tooling|ToolingCenter|刀具中心',
              'scheduling/resource/tooling|ToolingCenter|刀具中心',
              'scheduling/center/ToolingCenter|ToolingCenter|刀具中心',
              '资源配置|刀具中心',
              '刀具中心',
            ],
          },
        ],
      },
      {
        key: 'production',
        title: '生产管理',
        items: [
          {
            name: '生产工单',
            icon: '令',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/production/workOrder/index',
            permissions: ['production:workOrder:list'],
            routeKeys: ['production/workOrder|workOrder|WorkOrder|生产工单|工单管理'],
          },
          {
            name: '预排产工单',
            icon: '预',
            iconBg: '#fff7ed',
            iconColor: '#f97316',
            path: '/pages/production/preplanOrder/index',
            permissions: ['production:preplanOrder:list'],
            routeKeys: ['production/preplanOrder|preplanOrder|PreplanOrder|预排产工单'],
          },
          {
            name: '组装校验',
            icon: '验',
            iconBg: '#ecfdf5',
            iconColor: '#16a34a',
            path: '/pages/production/assembly/index',
            permissions: ['system:assembly:list'],
            routeKeys: ['system/assembly|production/assembly|Assembly|组装校验'],
          },
          {
            name: '零件齐套检查',
            icon: '齐',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/production/partCheck/index',
            permissions: ['part:check:list'],
            routeKeys: ['production/partCheck|part/check|零件齐套检查'],
          },
          {
            name: '工单报工',
            icon: '单',
            iconBg: '#eef4ff',
            iconColor: '#3a7afe',
            path: '/pages/work-order-report/index',
            permissions: WORK_ORDER_REPORT_ACCESS_PERMISSIONS,
            routeKeys: ['production/workReport|workReport|工单报工'],
          },
          {
            name: '工序报工',
            icon: '工',
            iconBg: '#e9f7ef',
            iconColor: '#18a058',
            path: '/pages/work-report/quick',
            permissions: PROCEDURE_WORK_REPORT_ACCESS_PERMISSIONS,
            routeKeys: ['production/procedureWorkReport|procedureWorkReport|ProcedureWorkReport|工序报工'],
          },
        ],
      },
      {
        key: 'design',
        title: '设计管理',
        items: [
          {
            name: '设计上传',
            icon: '传',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/design/upload/index',
            routeKeys: ['design/upload|upload|DesignUpload|设计上传'],
            permissions: [
              'design:upload:list',
              'design:upload:parse',
              'design:upload:import',
              'design:upload:change',
              'ai:procurementConversation:designUser',
              'ai:procurementConversation:designManager',
            ],
          },
          {
            name: '设计订单',
            icon: '单',
            iconBg: '#f0f7ff',
            iconColor: '#1677ff',
            path: '/pages/design/order/index',
            routeKeys: ['design/order|order|DesignOrder|设计订单'],
            permissions: [
              'design:order:list',
              'design:order:approve',
              'design:order:edit',
              'ai:procurementConversation:designUser',
              'ai:procurementConversation:designManager',
            ],
          },
          {
            name: '图纸版本',
            icon: '版',
            iconBg: '#f5f3ff',
            iconColor: '#7c3aed',
            path: '/pages/design/drawingVersion/index',
            routeKeys: ['design/drawingVersion|drawingVersion|DesignDrawingVersion|图纸版本'],
            permissions: [
              'design:drawingVersion:list',
              'design:drawingVersion:query',
              'design:drawingVersion:preview',
              'design:drawingVersion:download',
            ],
          },
          {
            name: '材质密度',
            icon: '密',
            iconBg: '#ecfdf5',
            iconColor: '#16a34a',
            path: '/pages/design/density/index',
            routeKeys: ['design/density|density|DesignDensity|材质密度'],
            permissions: [
              'design:density:list',
              'design:density:add',
              'design:density:edit',
              'design:density:remove',
              'ai:procurementConversation:designUser',
              'ai:procurementConversation:designManager',
            ],
          },
          {
            name: '厂内标准件',
            icon: '标',
            iconBg: '#fff7ed',
            iconColor: '#ea580c',
            path: '/pages/design/standardHardware/index',
            routeKeys: ['design/standardHardware|standardHardware|DesignStandardHardware|厂内标准件维护|厂内标准件'],
            permissions: [
              'design:standardHardware:list',
              'design:standardHardware:upload',
              'design:standardHardware:edit',
              'design:standardHardware:remove',
            ],
          },
        ],
      },
      {
        key: 'exception',
        title: '异常管理',
        items: [
          {
            name: '异常上报',
            icon: '异',
            iconBg: '#fff1f0',
            iconColor: '#ef5350',
            path: '/pages/exception/index',
            permissions: ['production:exception:list', 'exception:list'],
            routeKeys: ['abnormal/report|report|AbnormalReport|异常上报'],
          },
          {
            name: '整修单管理',
            icon: '修',
            iconBg: '#f5f3ff',
            iconColor: '#7c3aed',
            path: '/pages/exception/repair-order/index',
            permissions: ['system:repair:list'],
            routeKeys: ['abnormal/repair|system/repair|repair|Repair|整修单管理|整修单'],
            hideFromHome: true,
          },
          {
            name: '设变申请',
            icon: '变',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/exception/design-change/index',
            permissions: ['designChange:apply:list'],
            routeKeys: ['designChange/apply|design-change|DesignChangeApply|设变申请|设计变更'],
          },
        ],
      },
      {
        key: 'quality',
        title: '品质管理',
        items: [
          {
            name: '异常中心',
            icon: '异',
            iconBg: '#fff1f0',
            iconColor: '#ef5350',
            path: '/pages/exception/center/index',
            permissions: ['production:exception:list', 'production:exception:query', 'ai:procurementConversation:qualityUser'],
            routeKeys: ['production/exceptionCenter|exception-center|ProductionExceptionCenter|异常中心'],
          },
          {
            name: '品质异常处理',
            icon: '品',
            iconBg: '#ecfdf5',
            iconColor: '#059669',
            path: '/pages/exception/quality-repair/index',
            permissions: ['system:repair:list', 'production:exception:list', 'ai:procurementConversation:qualityUser'],
            routeKeys: ['quality:dispatch'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
        ],
      },
      {
        key: 'warehouse',
        title: '仓库管理',
        items: [
          {
            name: '物料管理',
            icon: '料',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/warehouse/material/index',
            permissions: ['system:material:list'],
            routeKeys: ['master/material|system/material|warehouse/material|物料管理'],
          },
          {
            name: '物料批次',
            icon: '批',
            iconBg: '#fff7ed',
            iconColor: '#f97316',
            path: '/pages/warehouse/batch/index',
            permissions: ['material:batch:list'],
            routeKeys: ['warehouse/batch|material/batch|物料批次'],
          },
          {
            name: '半成品出库单',
            icon: '出',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/warehouse/semiFinishedOutbound/index',
            permissions: ['warehouse:partInventoryOutbound:list'],
            routeKeys: ['partInventoryOutbound|semiFinishedOutbound|半成品出库单'],
          },
          {
            name: '委外发货',
            icon: '委',
            iconBg: '#f0f7ff',
            iconColor: '#1677ff',
            path: '/pages/warehouse/outsourceDelivery/index',
            permissions: ['warehouse:outsourceDelivery:list'],
            routeKeys: ['warehouse/outsourceDelivery|outsourceDelivery|委外发货'],
          },
          {
            name: '模具流水台账',
            icon: '账',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/warehouse/moldLedger/index',
            permissions: ['warehouse:moldLedger:list'],
            routeKeys: ['warehouse/moldLedger|moldLedger|模具流水台账'],
          },
          {
            name: '齐套检查',
            icon: '齐',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/warehouse/materialCheck/index',
            permissions: ['material:check:list'],
            routeKeys: ['warehouse/materialCheck|material/check|齐套检查'],
          },
          {
            name: '仓库库存',
            icon: '仓',
            iconBg: '#eefaf4',
            iconColor: '#16a34a',
            path: '/pages/warehouse/inventory/index',
            permissions: [
              'warehouse:partInventory:list',
              'material:scrap:list',
              'warehouse:workshopVirtual:list',
            ],
            routeKeys: [
              'warehouse/inventory|WarehouseInventory|仓库库存',
              'warehouse/partInventory|partInventory|finishedInventory|semiFinishedInventory|成品库存|半成品库存',
              'warehouse/scrapInventory|scrapInventory|闲置库存',
              'warehouse/workshopVirtual|workshopVirtual|车间临时库',
            ],
            keepName: true,
          },
          {
            name: '仓库管理',
            icon: '仓',
            iconBg: '#eefaf4',
            iconColor: '#16a34a',
            path: '/pages/warehouse/warehouse/index',
            permissions: ['system:warehouse:list'],
            routeKeys: ['master/warehouse|system/warehouse|warehouse/warehouse|仓库管理'],
          },
          {
            name: '入库确认',
            icon: '入',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/material-inbound/recent',
            permissions: ['material:inbound:list'],
            routeKeys: ['warehouse/inbound|material/inbound|materialInboundConfirm|入库确认'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '入库分配',
            icon: '分',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/warehouse/inboundAllocation/index',
            permissions: ['inbound:allocation:list'],
            routeKeys: ['warehouse/inboundAllocation|inbound/allocation|inboundAllocation|入库分配'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '物料入库',
            icon: '入',
            iconBg: '#e8f7ff',
            iconColor: '#2f7df6',
            path: '/pages/material-inbound/index',
            permissions: ['material:inbound:add', 'material:inbound:list'],
            routeKeys: ['warehouse/materialInbound|materialInbound|物料入库'],
          },
          {
            name: '物料出库',
            hidden: true,
            icon: '出',
            iconBg: '#fff4e8',
            iconColor: '#ff8f1f',
            path: '/pages/material-outbound/index',
            permissions: ['material:outbound:add', 'material:outbound:list'],
            routeKeys: ['warehouse/materialOutbound|materialOutbound|物料出库'],
          },
        ],
      },
      {
        key: 'device',
        title: '设备管理',
        items: [
          {
            name: '主资源管理',
            icon: '资',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/equipment/overview',
            permissions: ['system:equipment:list'],
            routeKeys: ['device/equipment|system/equipment|equipment|Equipment|主资源管理|设备管理'],
          },
          {
            name: '辅资源管理',
            icon: '辅',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/equipment/auxiliary/index',
            permissions: ['system:auxiliary:list'],
            routeKeys: ['device/auxiliary|device/auxiliaryResource|system/auxiliary-resource|auxiliaryResource|AuxiliaryResource|辅资源管理'],
          },
          {
            name: '工序管理',
            icon: '艺',
            iconBg: '#fff7ed',
            iconColor: '#f97316',
            path: '/pages/equipment/operation/index',
            permissions: ['system:operation:list'],
            routeKeys: ['device/operation|system/operation|operation|Operation|工序管理'],
          },
          {
            name: '工艺管理',
            icon: '序',
            iconBg: '#f5f0ff',
            iconColor: '#7c3aed',
            path: '/pages/equipment/process/index',
            permissions: ['system:process:list'],
            routeKeys: ['device/process|system/process|process|Process|工艺管理|工艺路线'],
          },
        ],
      },
      {
        key: 'masterData',
        title: '主数据',
        items: [
          {
            name: '钢料价格',
            icon: '价',
            iconBg: '#fff7ed',
            iconColor: '#d97706',
            path: '/pages/purchase/steelPrice/index',
            routeKeys: ['master/price/steel|steelPrice|MasterSteelPrice|钢料价格'],
            permissions: [
              'master:steelPrice:list',
              'ai:procurementConversation:purchaseUser',
              'ai:procurementConversation:purchaseManager',
            ],
          },
          {
            name: '五金价格',
            icon: '五',
            iconBg: '#eefaf4',
            iconColor: '#16a34a',
            path: '/pages/purchase/hardwarePrice/index',
            routeKeys: ['master/price/hardware|hardwarePrice|MasterHardwarePrice|五金价格'],
            permissions: [
              'master:hardwarePrice:list',
              'ai:procurementConversation:purchaseUser',
              'ai:procurementConversation:purchaseManager',
            ],
          },
          {
            name: '供应商管理',
            icon: '商',
            iconBg: '#ecfeff',
            iconColor: '#0891b2',
            path: '/pages/master/supplier/index',
            routeKeys: ['master/supplier|supplier|MasterSupplier|供应商管理'],
            permissions: ['master:supplier:list'],
          },
          {
            name: '拆单规则',
            icon: '拆',
            iconBg: '#fff7ed',
            iconColor: '#ea580c',
            path: '/pages/master/splitRule/index',
            routeKeys: ['master/splitRule|splitRule|MasterSplitRule|拆单规则'],
            permissions: ['master:splitRule:list'],
          },
          {
            name: '长条费规则',
            icon: '长',
            iconBg: '#fef2f2',
            iconColor: '#dc2626',
            path: '/pages/master/steelLongFee/index',
            routeKeys: ['master/price/steelLongFee|steelLongFee|MasterSteelLongFee|长条费规则'],
            permissions: ['master:steelLongFee:list'],
          },
          {
            name: '供应商分组配置',
            icon: '组',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/master/supplierSplitCategoryConfig/index',
            routeKeys: ['master/supplierSplitCategoryConfig|supplierSplitCategoryConfig|供应商分组配置'],
            permissions: ['master:supplierSplitCategoryConfig:list'],
          },
          {
            name: '价格审批', icon: '审', iconBg: '#fff7ed', iconColor: '#d97706',
            path: '/pages/master/reconcilePrice/index?type=approval', permissions: ['purchase:priceApproval:list'],
            routeKeys: ['master/priceApproval|priceApproval|价格审批'], alwaysShowInHome: true, forceStaticGroup: true,
          },
          {
            name: '供应商对账配置', icon: '对', iconBg: '#eff6ff', iconColor: '#2563eb',
            path: '/pages/master/reconcilePrice/index?type=config', permissions: ['master:supplierReconciliationConfig:list'],
            routeKeys: ['master/supplierReconciliationConfig|supplierReconciliationConfig|供应商对账配置'], alwaysShowInHome: true, forceStaticGroup: true,
          },
          {
            name: '委外价格本', icon: '价', iconBg: '#f0fdf4', iconColor: '#16a34a',
            path: '/pages/master/reconcilePrice/index?type=outsource', permissions: ['master:outsourcePrice:list'],
            routeKeys: ['master/price/outsource|outsourcePrice|委外价格本'], alwaysShowInHome: true, forceStaticGroup: true,
          },
        ],
      },
      {
        key: 'system',
        title: '系统管理',
        items: [
          {
            name: '用户管理',
            icon: '用',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/system/user/index',
            permissions: ['system:user:list'],
            routeKeys: ['system/user|user|User|用户管理'],
          },
          {
            name: '角色管理',
            icon: '角',
            iconBg: '#f5f0ff',
            iconColor: '#7c3aed',
            path: '/pages/system/role/index',
            permissions: ['system:role:list'],
            routeKeys: ['system/role|role|Role|角色管理'],
          },
          {
            name: '菜单管理',
            icon: '菜',
            iconBg: '#ecfeff',
            iconColor: '#0891b2',
            path: '/pages/system/menu/index',
            permissions: ['system:menu:list'],
            routeKeys: ['system/menu|menu|Menu|菜单管理'],
          },
          {
            name: '部门管理',
            icon: '部',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/system/dept/index',
            permissions: ['system:dept:list'],
            routeKeys: ['system/dept|dept|Dept|部门管理'],
          },
        ],
      },
      {
        key: 'workflowSettings',
        title: '工作流设置',
        items: [
          {
            name: '运维调度',
            icon: '调',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            permissions: ['workflow:list'],
            routeKeys: ['workflow/opsSchedule|opsSchedule|运维调度'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
            disabled: true,
            badgeText: '建设中',
          },
          {
            name: '归档任务',
            icon: '档',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            permissions: ['workflow:list'],
            routeKeys: ['workflow/archiveTask|archiveTask|归档任务'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
            disabled: true,
            badgeText: '建设中',
          },
          {
            name: '我的待办',
            icon: '办',
            iconBg: '#fff7ed',
            iconColor: '#ea580c',
            path: '/pages/workflow/todo/index',
            permissions: ['workflow:todo:list', 'workflow:myTodo:list', 'workflow:list', 'workflow:process:query'],
            routeKeys: ['workflow/myTodo|myTodo|MyTodo|我的待办|待办'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '审批消息',
            icon: '审',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/message/index',
            permissions: ['system:message:list', 'system:message:query', 'system:notice:list', 'workflow:list'],
            routeKeys: ['workflow/approvalMessage|approvalMessage|message|MessageCenter|system/message|审批消息|消息中心'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
        ],
      },
      {
        key: 'erpNewMenu',
        title: 'ERP新增菜单',
        items: [
          {
            name: '长条费规则',
            icon: '长',
            iconBg: '#fef3c7',
            iconColor: '#d97706',
            path: '/pages/master/steelLongFee/index',
            permissions: ['master:steelLongFee:list'],
            routeKeys: [
              'erpNewMenu|ERP新增菜单|长条费规则',
              'erp/newMenu|erpNewMenu|长条费规则',
              'master/steelLongFee|steelLongFee|长条费规则',
              'master/price/steelLongFee|steelLongFee|MasterSteelLongFee|长条费规则',
              'ERP新增菜单',
              '长条费规则',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
        ],
      },
      {
        key: 'supplyChainCollaboration',
        title: '供应链协同管理',
        items: [
          {
            name: '供应商注册',
            icon: '注',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            routeKeys: ['supplier/register|供应商注册'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
            disabled: true,
            badgeText: '建设中',
          },
          {
            name: '菜单管理',
            icon: '菜',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            routeKeys: ['supplier/menu|供应商菜单管理|菜单管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
            disabled: true,
            badgeText: '建设中',
          },
          {
            name: '原料信息维护',
            parentName: '供应商协同',
            icon: '原',
            iconBg: '#fff7ed',
            iconColor: '#d97706',
            path: '/pages/purchase/steelPrice/index',
            permissions: ['master:steelPrice:list'],
            routeKeys: ['master/steelPrice|steelPrice|MasterSteelPrice|原料信息维护'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '五金信息维护',
            parentName: '供应商协同',
            icon: '五',
            iconBg: '#f0f9ff',
            iconColor: '#0284c7',
            path: '/pages/purchase/hardwarePrice/index',
            permissions: ['master:hardwarePrice:list'],
            routeKeys: ['master/hardwarePrice|hardwarePrice|MasterHardwarePrice|五金信息维护', 'supply-chain.supplier.hardware'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '拒单原因维护',
            parentName: '供应商协同',
            icon: '拒',
            iconBg: '#fff1f0',
            iconColor: '#ef4444',
            path: '/pages/purchase/supplierRejectReason/index',
            permissions: ['supplyChain:supplierRejectReason:list'],
            routeKeys: ['purchase/supplierRejectReason|supplierRejectReason|拒单原因维护', 'supply-chain.supplier.reject-reason'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '催报价时长维护',
            parentName: '供应商协同',
            icon: '催',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/purchase/supplierQuoteReminder/index',
            permissions: ['supplyChain:supplierQuoteReminder:list'],
            routeKeys: ['purchase/supplierQuoteReminder|supplierQuoteReminder|催报价时长维护', 'supply-chain.supplier.quote-reminder'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '供应商订单',
            parentName: '供应商协同',
            icon: '单',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/supplier/order/index',
            permissions: ['supplier:purchaseOrder:list'],
            accessRoles: [SUPPLIER_ROLE_KEY],
            routeKeys: ['supplier/order|SupplierOrder|供应商订单|供应商采购订单'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '供应商工作台',
            parentName: '供应商协同',
            icon: 'AI',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/supplier/residentAiConversation/index?entry=supply-chain-ai',
            permissions: ['ai:procurementConversation:supplier'],
            accessRoles: [SUPPLIER_ROLE_KEY],
            exactRoles: [SUPPLIER_ROLE_KEY],
            routeKeys: ['ai:supplier'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '采购报价任务',
            parentName: '供应商协同',
            icon: '报',
            iconBg: '#fff7ed',
            iconColor: '#d97706',
            path: '/pages/entrust/quotation/index',
            permissions: ['supplier:quote:list', 'entrust:quotation:list', 'entrust:processor:inquiry'],
            routeKeys: ['supplier/quote|SupplierQuote|采购报价任务'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '委外加工询价',
            parentName: '供应商协同',
            icon: '询',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/inquiry/index',
            permissions: ['entrust:inquiry:list', 'entrust:quotation:list'],
            routeKeys: ['supplier/outsourceQuote|supplier/outsourcingInquiry|entrust/inquiry|委外加工询价'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '供应商发货',
            parentName: '供应商协同',
            icon: '发',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/supplier/delivery/index',
            permissions: ['supplier:delivery:list', 'purchase:supplierDelivery:list'],
            routeKeys: ['supplier/delivery|SupplierDelivery|供应商发货'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '入库结果',
            parentName: '供应商协同',
            icon: '入',
            iconBg: '#ecfdf5',
            iconColor: '#059669',
            path: '/pages/supplier/inbound/index',
            permissions: ['supplier:inbound:list'],
            routeKeys: ['supplier/inbound|SupplierInbound|入库结果'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '发货异常',
            parentName: '供应商协同',
            icon: '异',
            iconBg: '#fff1f0',
            iconColor: '#ef4444',
            path: '/pages/supplier/deliveryException/index',
            permissions: ['supplier:deliveryException:list', 'purchase:supplierDeliveryException:list', 'purchase:supplierDeliveryException:handle'],
            routeKeys: ['supplier/deliveryException|SupplierDeliveryException|发货异常'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '供应商对账',
            parentName: '供应商协同',
            icon: '账',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/reconcile/statement/index?entry=supplier',
            permissions: ['supplier:reconcile:page', 'supplier:reconcile:list'],
            exactRoles: RECONCILE_SUPPLIER_ROLE_KEYS,
            routeKeys: ['supplier/reconcile|supplierReconcile|供应商对账'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '加工状态确认',
            parentName: '供应商协同',
            icon: '确',
            iconBg: '#f5f3ff',
            iconColor: '#7c3aed',
            path: '/pages/supplier/processConfirm/index',
            permissions: ['supplier:processConfirm:list', 'supplier:processConfirm:confirm'],
            routeKeys: ['supplier/processConfirm|SupplierProcessConfirm|加工状态确认'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '拒单原因维护',
            parentName: '加工商协同',
            icon: '拒',
            iconBg: '#fff1f0',
            iconColor: '#ef4444',
            path: '/pages/supplyChain/processorRejectReason/index',
            permissions: ['supplyChain:processorRejectReason:list'],
            routeKeys: [
              'outsource/processorRejectReason|processorRejectReason|拒单原因维护',
              'supplyChain:processorRejectReason',
              'supply-chain.processor.reject-reason',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '加工方工作台',
            parentName: '加工商协同',
            icon: '台',
            iconBg: '#eef4ff',
            iconColor: '#3a7afe',
            path: '/pages/processor/workbench/index',
            permissions: ['entrust:processor:view'],
            accessRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['entrust/processor|processor|outsource/processor|加工方工作台'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '待办事项',
            parentName: '加工商协同',
            icon: '办',
            iconBg: '#fff7ed',
            iconColor: '#d97706',
            path: '/pages/processor/todo/index',
            permissions: ['entrust:todo:list', 'entrust:processor:view'],
            accessRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['processor/todo|加工方待办|待办事项'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '报价管理',
            parentName: '加工商协同',
            icon: '价',
            iconBg: '#fff3e8',
            iconColor: '#ff8f1f',
            path: '/pages/entrust/quotation/index',
            permissions: ['entrust:quotation:list', 'entrust:processor:inquiry'],
            routeKeys: ['entrust/quotation|entrust/processor/inquiry|processor-inquiry|报价管理|我的询价'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '我的工单',
            parentName: '加工商协同',
            icon: '单',
            iconBg: '#eaf7ef',
            iconColor: '#18a058',
            path: '/pages/processor/order/index',
            permissions: ['entrust:processor:order', 'entrust:order:list'],
            accessRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['entrust/processor/order|processor/order|我的工单'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '原料收货',
            parentName: '加工商协同',
            icon: '收',
            iconBg: '#f0f7ff',
            iconColor: '#1677ff',
            path: '/pages/processor/material-receipt/index',
            permissions: ['entrust:fulfillment:material:receipt'],
            accessRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['entrust/materialReceipt|outsource/materialReceipt|原料收货'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '进度上报',
            parentName: '加工商协同',
            icon: '进',
            iconBg: '#f1f8e9',
            iconColor: '#4caf50',
            path: '/pages/processor/progress/index',
            permissions: ['entrust:progress:list'],
            accessRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['entrust/progress|outsource/progress|进度上报'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '成品发货',
            parentName: '加工商协同',
            icon: '发',
            iconBg: '#fff1f0',
            iconColor: '#ef5350',
            path: '/pages/processor/product-ship/index',
            permissions: ['entrust:fulfillment:product:ship'],
            accessRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['entrust/productShip|outsource/productShip|成品发货'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
        ],
      },
      {
        key: 'projectOrder',
        title: '项目订单',
        items: [
          {
            name: '合同管理',
            icon: '合',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/system/contract/index',
            permissions: ['system:contract:list'],
            routeKeys: ['system/contract|contract|Contract|合同管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '项目管理',
            icon: '项',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/system/project/index',
            permissions: ['system:project:list'],
            routeKeys: ['system/project|SystemProject|基础项目管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '模具管理',
            icon: '模',
            iconBg: '#fff7ed',
            iconColor: '#ea580c',
            path: '/pages/system/mold/index',
            permissions: ['system:mold:list'],
            routeKeys: ['system/mold|mold|Mold|模具管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '零件管理',
            icon: '零',
            iconBg: '#eef2ff',
            iconColor: '#4f46e5',
            path: '/pages/system/part/index',
            permissions: ['system:part:list'],
            routeKeys: ['system/part|part|Part|零件管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
        ],
      },
      {
        key: 'aiManagement',
        title: 'AI工作台',
        items: [
          {
            name: '设计员工作台',
            icon: '设',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/design/aiConversation/index',
            permissions: ['ai:procurementConversation:designUser'],
            accessRoles: ['design_user'],
            exactRoles: ['design_user'],
            routeKeys: ['ai:designUser'],
          },
          {
            name: '设计主管工作台',
            icon: '管',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/design/managerAiConversation/index',
            permissions: ['ai:procurementConversation:designManager'],
            accessRoles: ['design_manager'],
            exactRoles: ['design_manager'],
            routeKeys: ['ai:designManager'],
          },
          {
            name: '模具总经理工作台',
            icon: '模',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/design/moldManagerAiConversation/index',
            permissions: [],
            accessRoles: ['mold_manager'],
            exactRoles: ['mold_manager'],
            routeKeys: ['ai:moldManager'],
            alwaysShowInHome: true,
          },
          {
            name: '采购人员工作台',
            icon: 'AI',
            iconBg: '#eefaf4',
            iconColor: '#16a34a',
            path: '/pages/purchase/aiConversation/index',
            permissions: ['ai:procurementConversation:purchaseUser'],
            accessRoles: ['purchase_user'],
            exactRoles: ['purchase_user'],
            routeKeys: [
              'ai:purchaseUser',
              'ai:purchase_user',
              'ai/procurementConversation|procurementConversation|采购工作台',
            ],
            keepName: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '采购主管工作台',
            icon: '管',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/purchase/managerAiConversation/index',
            permissions: ['ai:procurementConversation:purchaseManager'],
            accessRoles: ['purchase_manager'],
            exactRoles: ['purchase_manager'],
            routeKeys: ['ai:purchaseManager'],
            keepName: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '仓库人员工作台',
            icon: '仓',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/warehouse/aiConversation/index',
            permissions: ['ai:procurementConversation:warehouseUser'],
            accessRoles: ['warehouse_user'],
            exactRoles: ['warehouse_user'],
            routeKeys: ['ai:warehouseUser'],
          },
          {
            name: '物料人员工作台',
            icon: '物',
            iconBg: '#eefaf4',
            iconColor: '#16a34a',
            path: '/pages/material/aiConversation/index',
            permissions: ['ai:procurementConversation:materialUser'],
            accessRoles: ['material_user'],
            exactRoles: ['material_user'],
            routeKeys: ['ai:materialUser'],
          },
          {
            name: '班组长工作台',
            icon: '班',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/production/teamLeaderAiConversation/index',
            routeKeys: ['ai:productionLeader'],
            permissions: ['ai:procurementConversation:productionLeader'],
            accessRoles: ['production_leader'],
            exactRoles: ['production_leader'],
          },
          {
            name: '排产人员工作台',
            icon: '排',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/production/aiConversation/index',
            routeKeys: ['ai:productionPlanner'],
            permissions: ['ai:procurementConversation:productionPlanner'],
            accessRoles: ['production_planner'],
            exactRoles: ['production_planner'],
          },
          {
            name: '供应商工作台',
            icon: '供',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/supplier/residentAiConversation/index',
            routeKeys: ['ai:supplier'],
            permissions: ['ai:procurementConversation:supplier'],
            accessRoles: [SUPPLIER_ROLE_KEY],
            exactRoles: [SUPPLIER_ROLE_KEY],
          },
          {
            name: '加工方工作台',
            icon: '加',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/processor/aiConversation/index',
            routeKeys: ['ai:processor'],
            permissions: ['ai:procurementConversation:processor'],
            accessRoles: [PROCESSOR_ROLE_KEY],
            exactRoles: [PROCESSOR_ROLE_KEY],
          },
          {
            name: '财务人员工作台',
            icon: '财',
            iconBg: '#ecfdf5',
            iconColor: '#047857',
            path: '/pages/finance/aiConversation/index',
            permissions: ['ai:procurementConversation:financeUser'],
            accessRoles: ['finance_user'],
            exactRoles: ['finance_user'],
            routeKeys: ['ai:financeUser'],
          },
          {
            name: '董事长工作台',
            icon: '总',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/generalManager/aiConversation/index',
            permissions: ['ai:procurementConversation:generalManager'],
            accessRoles: ['general_manager'],
            exactRoles: ['general_manager'],
            routeKeys: ['ai:generalManager'],
          },
        ],
      },
      {
        key: 'traceCenter',
        title: '追溯中心',
        items: [
          {
            name: '多模具协同看板',
            icon: '追',
            iconBg: '#e7f9ff',
            iconColor: '#0891b2',
            path: '/pages/part-status/query/index',
            alwaysShowInHome: true,
            forceStaticGroup: true,
            permissions: ['partStatus:query'],
            routeKeys: [
              'partStatus/query|part-status/query|PartStatusQuery|多模具协同看板',
              'partStatus/query|part-status/query',
              'part-status/query|PartStatusQuery|多模具协同看板',
              'partStatus/query|PartStatusQuery|多模具协同看板',
              '多模具协同看板',
            ],
          },
          {
            name: '项目进度追溯',
            icon: '进',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/scheduling/planning/project/index',
            alwaysShowInHome: true,
            forceStaticGroup: true,
            permissions: ['scheduling:projectTrace:list', 'scheduling:smart:list', 'scheduling:preplan:query'],
            routeKeys: [
              'project/trace|ProjectTrace|项目进度',
              'scheduling/project-trace|ProjectTrace|项目进度',
              'scheduling/project/ProjectTrace|ProjectTrace|项目进度',
              'scheduling/planning/project|ProjectTrace|项目进度',
              '项目进度追溯',
              '项目进度',
            ],
          },
          {
            name: '工序流转追溯',
            icon: '流',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            permissions: ['scheduling:projectTrace:list', 'scheduling:smart:list', 'scheduling:preplan:query', 'partStatus:query'],
            routeKeys: ['工序流转追溯', '工序流转'],
          },
        ],
      },
      {
        key: 'basicData',
        title: '基础资料',
        items: [
          {
            name: '物料管理',
            icon: '物',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/warehouse/material/index',
            alwaysShowInHome: true,
            forceStaticGroup: true,
            permissions: ['system:material:list'],
            routeKeys: ['master/material|system/material|warehouse/material|物料管理', '物料管理'],
          },
          {
            name: '客户',
            icon: '客',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            permissions: ['master:supplier:list'],
            routeKeys: ['客户', '客户管理'],
          },
          {
            name: '供应商',
            icon: '供',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/master/supplier/index',
            alwaysShowInHome: true,
            forceStaticGroup: true,
            permissions: ['master:supplier:list'],
            routeKeys: ['master/supplier|supplier|MasterSupplier|供应商管理', '供应商', '供应商管理'],
          },
          {
            name: '存储地点',
            icon: '存',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            permissions: ['system:warehouse:list'],
            routeKeys: ['存储地点', '存储地点管理'],
          },
        ],
      },
      {
        key: 'supplier',
        title: '采购管理',
        items: [
          {
            name: '拆单规则',
            parentName: '基础设置',
            icon: '拆',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/master/splitRule/index',
            permissions: ['master:splitRule:list'],
            routeKeys: ['master/splitRule|splitRule|MasterSplitRule|拆单规则'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '供应商分组配置',
            parentName: '基础设置',
            icon: '分',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/master/supplierSplitCategoryConfig/index',
            permissions: ['master:supplierSplitCategoryConfig:list'],
            routeKeys: ['master/supplierSplitCategoryConfig|supplierSplitCategoryConfig|供应商分组配置'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '收货点',
            parentName: '基础设置',
            icon: '点',
            iconBg: '#ecfdf5',
            iconColor: '#16a34a',
            path: '/pages/purchase/receiveSite/index',
            routeKeys: ['purchase/receiveSite|receiveSite|PurchaseReceiveSite|收货点'],
            permissions: ['purchase:receiveSite:list'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '收货供应商',
            parentName: '基础设置',
            icon: '供',
            iconBg: '#f0f7ff',
            iconColor: '#1677ff',
            path: '/pages/purchase/receiveSitePriority/index',
            routeKeys: ['purchase/receiveSitePriority|receiveSitePriority|PurchaseReceiveSitePriority|收货供应商'],
            permissions: ['purchase:receiveSitePriority:list'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '价目表类型',
            parentName: '价目表',
            icon: '价',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            routeKeys: ['价目表类型'],
          },
          {
            name: '原材价目表',
            parentName: '价目表',
            icon: '原',
            iconBg: '#fff7ed',
            iconColor: '#d97706',
            path: '/pages/purchase/steelPrice/index',
            permissions: ['purchase:steelPrice:list', 'master:steelPrice:list'],
            routeKeys: ['purchase/steelPrice|steelPrice|钢料价格|原材价目表'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '五金价目表',
            parentName: '价目表',
            icon: '五',
            iconBg: '#f0f9ff',
            iconColor: '#0284c7',
            path: '/pages/purchase/hardwarePrice/index',
            permissions: ['purchase:hardwarePrice:list', 'master:hardwarePrice:list'],
            routeKeys: ['purchase/hardwarePrice|hardwarePrice|五金价格|五金价目表'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '额外加工费',
            parentName: '价目表',
            icon: '加',
            iconBg: '#fff7ed',
            iconColor: '#c2410c',
            path: '/pages/purchase/additionalProcessingFee/index',
            permissions: ['purchase:additionalProcessingFee:list'],
            routeKeys: ['purchase/additionalProcessingFee|additionalProcessingFee|额外加工费'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '工序价目表',
            parentName: '价目表',
            icon: '序',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            routeKeys: ['工序价目表'],
          },
          {
            name: '通用价目表',
            parentName: '价目表',
            icon: '通',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            routeKeys: ['通用价目表'],
          },
          {
            name: '委外价目表',
            parentName: '价目表',
            icon: '委',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/master/reconcilePrice/index?type=outsource',
            permissions: ['master:outsourcePrice:list'],
            routeKeys: ['master/price/outsource|outsourcePrice|委外价格本|委外价目表'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '长条费规则',
            parentName: '价目表',
            icon: '长',
            iconBg: '#fef3c7',
            iconColor: '#d97706',
            path: '/pages/master/steelLongFee/index',
            permissions: ['master:steelLongFee:list'],
            routeKeys: ['master/steelLongFee|steelLongFee|长条费规则'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '拆单分组',
            parentName: '钢料采购',
            icon: '组',
            iconBg: '#fff7ed',
            iconColor: '#d97706',
            path: '/pages/purchase/splitGroup/index',
            routeKeys: ['purchase/splitWorkbench|splitWorkbench|PurchaseSplitWorkbench|拆单分组'],
            permissions: [
              'purchase:workbench:list',
              'purchase:request:list',
              'ai:procurementConversation:purchaseUser',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '下单规则',
            parentName: '钢料采购',
            icon: '规',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            routeKeys: ['钢料采购下单规则'],
          },
          {
            name: '采购申请',
            parentName: '钢料采购',
            icon: '申',
            iconBg: '#f0f7ff',
            iconColor: '#1677ff',
            path: '/pages/purchase/request/index',
            routeKeys: ['purchase/request|request|采购申请'],
            permissions: [
              'purchase:request:list',
              'purchase:request:query',
              'purchase:request:detail:list',
              'ai:procurementConversation:purchaseUser',
              'ai:procurementConversation:purchaseManager',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '关键词',
            parentName: '五金采购',
            icon: '词',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/design/keywordList/index',
            permissions: ['master:splitRule:list'],
            routeKeys: ['design/keywordList|keywordList|关键词列表|关键词'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '分组列表',
            parentName: '五金采购',
            icon: '组',
            iconBg: '#f0fdf4',
            iconColor: '#16a34a',
            path: '/pages/design/groupList/index',
            permissions: ['master:splitRule:list'],
            routeKeys: ['design/groupList|groupList|分组列表'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '下单规则',
            parentName: '五金采购',
            icon: '规',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            routeKeys: ['五金采购下单规则'],
          },
          {
            name: '采购审批',
            parentName: '采购执行',
            icon: '审',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/purchase/approval/index',
            routeKeys: ['purchase/approval|approval|PurchaseApproval|采购审批'],
            permissions: [
              'purchase:approval:list',
              'purchase:approval:approve',
              'ai:procurementConversation:purchaseUser',
              'ai:procurementConversation:purchaseManager',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '采购决策',
            parentName: '采购执行',
            icon: '决',
            iconBg: '#fef3c7',
            iconColor: '#d97706',
            path: '/pages/purchase/decision/index',
            routeKeys: ['purchase/decision|decision|PurchaseDecision|采购决策'],
            permissions: [
              'purchase:workbench:list',
              'ai:procurementConversation:purchaseUser',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '采购订单',
            parentName: '采购执行',
            icon: '订',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/purchase/order/index',
            routeKeys: ['purchase/order|order|PurchaseOrder|采购订单'],
            permissions: ['purchase:order:list'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '价格审批',
            parentName: '采购执行',
            icon: '价',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/master/reconcilePrice/index?type=approval',
            permissions: ['purchase:priceApproval:list'],
            routeKeys: ['master/reconcilePriceApproval|reconcilePriceApproval|价格审批'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '委外工作台',
            parentName: '委外采购',
            icon: '台',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/workbench/index',
            permissions: ['entrust:dashboard:view'],
            routeKeys: ['entrust/workbench|outsource/workbench|委外工作台'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '委外项目',
            parentName: '委外采购',
            icon: '项',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/project/index',
            permissions: ['entrust:project:list'],
            routeKeys: ['entrust/project|outsource/project|委外项目管理|委外项目'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '委外工单',
            parentName: '委外采购',
            icon: '单',
            iconBg: '#eaf7ef',
            iconColor: '#18a058',
            path: '/pages/entrust/myOrder/index',
            permissions: ['entrust:order:list'],
            routeKeys: ['entrust/order|outsource/order|entrust/my-order|委外工单'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '询价管理',
            parentName: '委外采购',
            icon: '询',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/inquiry/index',
            permissions: ['entrust:inquiry:list', 'entrust:quotation:list'],
            routeKeys: ['entrust/inquiry|outsource/inquiry|委外询价|询价管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '加工方管理',
            parentName: '委外采购',
            icon: '加',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/supplier/index',
            permissions: ['entrust:supplier:list'],
            routeKeys: ['entrust/supplier|outsource/supplier|processor/supplier|加工方管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '分类映射',
            parentName: '委外采购',
            icon: '类',
            iconBg: '#f3efff',
            iconColor: '#7c3aed',
            path: '/pages/entrust/categoryMapping/index',
            permissions: ['entrust:category:mapping', 'entrust:category:mapping:query'],
            routeKeys: ['entrust/supplier/mapping|supplier-mapping|CategoryMapping|分类映射'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '图纸查看',
            parentName: '委外采购',
            icon: '图',
            iconBg: '#f5f0ff',
            iconColor: '#7c3aed',
            path: '/pages/processor/drawing/index',
            permissions: ['entrust:drawing:query', 'entrust:processor:view'],
            routeKeys: [
              'entrust/drawing|outsource/drawing|图纸查看',
              'entrust/processor-drawing|outsource/processor-drawing|ProcessorDrawing|图纸查看',
              'entrust/processor/drawing|processor/drawing|图纸查看',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '生产进度',
            parentName: '委外采购',
            icon: '进',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/production/index',
            permissions: ['entrust:production:our'],
            routeKeys: ['entrust/production|production-progress|生产进度'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '委外异常',
            parentName: '委外采购',
            icon: '异',
            iconBg: '#fff1f0',
            iconColor: '#dc2626',
            path: '/pages/entrust/exception/index',
            permissions: ['production:exception:list', 'entrust:exception:list', 'entrust:exception:our'],
            routeKeys: ['entrust/exception|entrust/our-exception|outsource/exception|异常管理|委外异常'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '操作日志',
            parentName: '委外采购',
            icon: '志',
            iconBg: '#f8fafc',
            iconColor: '#475569',
            path: '/pages/entrust/operationLog/index',
            permissions: ['entrust:log:list'],
            routeKeys: ['entrust/log|entrust/operation-log|operation-log|操作日志'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '合同采购',
            parentName: '合同采购',
            icon: '合',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            routeKeys: ['合同采购'],
          },
          {
            name: '委外到货确认',
            parentName: '收货单',
            icon: '到',
            iconBg: '#ecfdf5',
            iconColor: '#16a34a',
            path: '/pages/entrust/arrivalConfirm/index',
            permissions: ['entrust:arrivalConfirm:list'],
            routeKeys: ['entrust/arrivalConfirm|arrivalConfirm|product-receipt|entrust/fulfillment/product-receipt|到货确认|成品确认收货|委外到货确认'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '收货异常处理',
            parentName: '收货单',
            icon: '异',
            iconBg: '#fff1f0',
            iconColor: '#ef4444',
            path: '/pages/purchase/supplierDeliveryException/index',
            permissions: ['purchase:supplierDeliveryException:list', 'purchase:supplierDeliveryException:handle'],
            routeKeys: [
              'purchase/supplierDeliveryException|supplierDeliveryException|PurchaseSupplierDeliveryException|异常处理',
              'purchase/supplier-delivery-exception|PurchaseSupplierDeliveryException|收货异常处理',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '退货单',
            parentName: '退货单',
            icon: '退',
            iconBg: '#f8fafc',
            iconColor: '#94a3b8',
            path: '',
            badgeText: '建设中',
            disabled: true,
            alwaysShowInHome: true,
            forceStaticGroup: true,
            routeKeys: ['退货单'],
          },
          {
            name: '供应商对账配置',
            parentName: '对账规则',
            icon: '对',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/master/reconcilePrice/index?type=config',
            permissions: ['master:supplierReconciliationConfig:list'],
            routeKeys: ['master/supplierReconciliationConfig|supplierReconciliationConfig|供应商对账配置'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
        ],
      },
      {
        key: 'processor',
        title: '委外管理',
        items: [
          {
            name: '委外工作台',
            icon: '台',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/workbench/index',
            permissions: ['entrust:dashboard:view'],
            routeKeys: ['entrust/workbench|outsource/workbench|委外工作台'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '项目管理',
            icon: '项',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/project/index',
            permissions: ['entrust:project:list'],
            routeKeys: ['entrust/project|outsource/project|委外项目管理|项目管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '加工方管理',
            icon: '加',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/supplier/index',
            permissions: ['entrust:supplier:list'],
            routeKeys: ['entrust/supplier|outsource/supplier|processor/supplier|加工方管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '询价管理',
            icon: '询',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/inquiry/index',
            permissions: ['entrust:inquiry:list', 'entrust:quotation:list'],
            routeKeys: ['entrust/inquiry|outsource/inquiry|委外询价|询价管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '分类映射',
            icon: '类',
            iconBg: '#f3efff',
            iconColor: '#7c3aed',
            path: '/pages/entrust/categoryMapping/index',
            permissions: ['entrust:category:mapping', 'entrust:category:mapping:query'],
            routeKeys: ['entrust/supplier/mapping|supplier-mapping|CategoryMapping|分类映射'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '加工方工作台',
            icon: '台',
            iconBg: '#eef4ff',
            iconColor: '#3a7afe',
            path: '/pages/processor/workbench/index',
            permissions: ['entrust:processor:view'],
            exactRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['entrust/processor|processor|outsource/processor|加工方工作台'],
          },
          {
            name: '加工方工作台',
            icon: 'AI',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/processor/aiConversation/index?entry=outsourcing-ai',
            permissions: ['ai:procurementConversation:processor'],
            exactRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['ai:processor'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '图纸查看',
            icon: '图',
            iconBg: '#f5f0ff',
            iconColor: '#7c3aed',
            path: '/pages/processor/drawing/index',
            permissions: ['entrust:drawing:query', 'entrust:processor:view'],
            accessRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: [
              'entrust/drawing|outsource/drawing|图纸查看',
              'entrust/processor-drawing|outsource/processor-drawing|ProcessorDrawing|图纸查看',
              'entrust/processor/drawing|processor/drawing|图纸查看',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '报价管理',
            icon: '价',
            iconBg: '#fff3e8',
            iconColor: '#ff8f1f',
            path: '/pages/entrust/quotation/index',
            permissions: ['entrust:quotation:list', 'entrust:processor:inquiry'],
            routeKeys: ['entrust/quotation|entrust/processor/inquiry|processor-inquiry|报价管理|我的询价'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '委外工单',
            icon: '单',
            iconBg: '#eaf7ef',
            iconColor: '#18a058',
            path: '/pages/entrust/myOrder/index',
            permissions: ['entrust:order:list'],
            routeKeys: ['entrust/order|outsource/order|entrust/my-order|委外工单'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '加工方对账',
            icon: '账',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            path: '/pages/reconcile/statement/index?entry=processor',
            permissions: ['supplier:reconcile:page', 'supplier:reconcile:list'],
            exactRoles: RECONCILE_PROCESSOR_ROLE_KEYS,
            routeKeys: [
              'reconcile/statement|processorReconcile|ProcessorReconcileStatement|加工方对账',
              'reconcile/statement|processorReconcile|ProcessorReconcileStatement|加工方对账单',
              'processor/reconcile|processorReconcile|加工方对账',
              'entrust/processor/reconcile|加工方对账',
              '加工方对账',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '到货确认',
            icon: '到',
            iconBg: '#ecfdf5',
            iconColor: '#16a34a',
            path: '/pages/entrust/arrivalConfirm/index',
            permissions: ['entrust:arrivalConfirm:list'],
            routeKeys: ['entrust/arrivalConfirm|arrivalConfirm|product-receipt|entrust/fulfillment/product-receipt|到货确认|成品确认收货'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '生产进度',
            icon: '进',
            iconBg: '#eef4ff',
            iconColor: '#2563eb',
            path: '/pages/entrust/production/index',
            permissions: ['entrust:production:our'],
            routeKeys: ['entrust/production|production-progress|生产进度'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '异常上报',
            icon: '报',
            iconBg: '#fff7ed',
            iconColor: '#d97706',
            path: '/pages/entrust/exceptionReport/index',
            permissions: ['production:exception:add', 'production:exception:list', 'entrust:exception:list', 'entrust:exception:our'],
            routeKeys: ['entrust/processor/exception|processor-exception|entrust/exception/report|outsource/exception-report|异常上报'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '异常管理',
            icon: '异',
            iconBg: '#fff1f0',
            iconColor: '#dc2626',
            path: '/pages/entrust/exception/index',
            permissions: ['production:exception:list', 'entrust:exception:list', 'entrust:exception:our'],
            routeKeys: ['entrust/exception|entrust/our-exception|outsource/exception|异常管理'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '操作日志',
            icon: '志',
            iconBg: '#f8fafc',
            iconColor: '#475569',
            path: '/pages/entrust/operationLog/index',
            permissions: ['entrust:log:list'],
            routeKeys: ['entrust/log|entrust/operation-log|operation-log|操作日志'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '原料收货',
            icon: '收',
            iconBg: '#f0f7ff',
            iconColor: '#1677ff',
            path: '/pages/processor/material-receipt/index',
            permissions: ['entrust:fulfillment:material:receipt'],
            exactRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['entrust/materialReceipt|outsource/materialReceipt|原料收货'],
          },
          {
            name: '进度上报',
            icon: '进',
            iconBg: '#f1f8e9',
            iconColor: '#4caf50',
            path: '/pages/processor/progress/index',
            permissions: ['entrust:progress:list'],
            exactRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['entrust/progress|outsource/progress|进度上报'],
          },
          {
            name: '成品发货',
            icon: '发',
            iconBg: '#fff1f0',
            iconColor: '#ef5350',
            path: '/pages/processor/product-ship/index',
            permissions: ['entrust:fulfillment:product:ship'],
            exactRoles: [PROCESSOR_ROLE_KEY],
            routeKeys: ['entrust/productShip|outsource/productShip|成品发货'],
          },
        ],
      },
      {
        key: 'reconcile',
        title: '对账管理',
        items: [
          {
            name: '对账单管理',
            icon: '账',
            iconBg: '#eff6ff',
            iconColor: '#2563eb',
            // Keep this distinct from the processor reconciliation shortcut so drawer de-duplication retains this final group.
            path: '/pages/reconcile/statement/index?entry=internal',
            permissions: [
              'reconcile:statement:list',
              'reconcile:statement:query',
              'reconcile:statement:detail',
            ],
            exactRoles: ['purchase_manager', 'finance_user', 'general_manager', 'warehouse_user', 'quality_user'],
            routeKeys: [
              'reconcile/statement|statement|ReconcileStatement|对账单管理',
              'reconcile/statement|reconcile/statement|ReconcileStatement|对账单管理',
            ],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
          {
            name: '财务人员工作台',
            icon: '财',
            iconBg: '#ecfdf5',
            iconColor: '#047857',
            path: '/pages/finance/aiConversation/index',
            permissions: ['ai:procurementConversation:financeUser'],
            accessRoles: ['finance_user'],
            exactRoles: ['finance_user'],
            routeKeys: ['ai:financeUser'],
            alwaysShowInHome: true,
            forceStaticGroup: true,
          },
        ],
      },
    ]

    // Static definitions are metadata only; visible menu order always comes from the API.
    function getMenuGroupDisplayOrder(group = {}, fallbackIndex = 0) {
      return fallbackIndex
    }

    function applyMenuGroupDisplayOrder(group = {}, fallbackIndex = 0) {
      const displayOrder = getMenuGroupDisplayOrder(group, fallbackIndex)
      return {
        ...group,
        order: displayOrder,
        orderPath: [displayOrder, fallbackIndex],
      }
    }

    function hasExactRole(requiredRoles = []) {
      if (isAdmin.value) return true
      const required = toArray(requiredRoles).filter(Boolean)
      if (!required.length) {
        return true
      }
      return required.some((role) => roleKeys.value.includes(role))
    }

    const menuItemByRouteKey = computed(() => {
      const map = new Map()
      menuGroups.forEach((group) => {
        group.items.forEach((item) => {
          const keys = [...(item.routeKeys || []), item.name].filter(Boolean)
          keys.forEach((key) => {
            map.set(key, { ...item, sourceGroupKey: group.key, sourceGroupTitle: group.title })
            const parts = String(key).split('|').filter(Boolean)
            if (parts.length > 1) {
              parts
                .filter((part) => normalizeRoutePath(part).includes('/') || /[A-Z]/.test(part))
                .forEach((part) => map.set(part, { ...item, sourceGroupKey: group.key, sourceGroupTitle: group.title }))
              map.set(parts.slice(0, 2).join('|'), { ...item, sourceGroupKey: group.key, sourceGroupTitle: group.title })
              map.set(parts.slice(0, 3).join('|'), { ...item, sourceGroupKey: group.key, sourceGroupTitle: group.title })
            }
          })
        })
      })
      return map
    })

    const registeredPagePaths = new Set([
      ...toArray(pagesConfig.pages)
        .map((page) => normalizePagePath(page.path)),
      ...toArray(pagesConfig.subPackages || pagesConfig.subpackages)
        .flatMap((subpackage) => {
          const root = normalizePagePath(subpackage.root)
          return toArray(subpackage.pages)
            .map((page) => normalizePagePath([root, page.path].filter(Boolean).join('/')))
        }),
    ].filter(Boolean))

    const appPathAliases = new Map([
      ['outsource/processorInfo', '/pages/supplyChain/processorInfo/index'],
      ['outsource/processorMaterialReceiptExceptionReason', '/pages/supplyChain/processorMaterialReceiptExceptionReason/index'],
      ['outsource/processorRejectReason', '/pages/supplyChain/processorRejectReason/index'],
      ['outsource/processorInquiryTiming', '/pages/supplyChain/processorInquiryTiming/index'],
      ['supplyChain:processorInfo', '/pages/supplyChain/processorInfo/index'],
      ['supplyChain:processorRejectReason', '/pages/supplyChain/processorRejectReason/index'],
      ['supplyChain:processorMaterialReceiptExceptionReason', '/pages/supplyChain/processorMaterialReceiptExceptionReason/index'],
      ['supplyChain:processorInquiryTiming', '/pages/supplyChain/processorInquiryTiming/index'],
      ['index', '/pages/dashboard/workbench'],
      ['dashboard', '/pages/dashboard/workbench'],
      ['dashboard/workbench', '/pages/dashboard/workbench'],
      ['scheduling/dashboard', '/pages/scheduling/workbench/index'],
      ['scheduling/dashboard/dashboard', '/pages/scheduling/workbench/index'],
      ['scheduling/cockpit/dashboard', '/pages/scheduling/workbench/index'],
      ['scheduling/cockpit/monitor', '/pages/scheduling/monitor/index'],
      ['scheduling/cockpit/SchedulingProductionMonitor', '/pages/scheduling/monitor/index'],
      ['scheduling/production/monitor', '/pages/scheduling/monitor/index'],
      ['execution/monitor', '/pages/scheduling/monitor/index'],
      ['scheduling/center/SmartScheduling', '/pages/scheduling/planning/preplan/index'],
      ['scheduling/center/OrderScheduling', '/pages/scheduling/planning/order/index'],
      ['scheduling/center/GanttChart', '/pages/scheduling/planning/gantt/index'],
      ['scheduling/center/MachineSchedule', '/pages/scheduling/planning/machine/index'],
      ['scheduling/center/MachineTaskSwap', '/pages/scheduling/planning/machine-task-swap/index'],
      ['scheduling/machine-task-swap', '/pages/scheduling/planning/machine-task-swap/index'],
      ['scheduling/planning/machine-task-swap', '/pages/scheduling/planning/machine-task-swap/index'],
      ['scheduling/project/ProjectTrace', '/pages/scheduling/planning/project/index'],
      ['scheduling/center/RouteAdjustment', '/pages/scheduling/planning/route/index'],
      ['scheduling/center/ExceptionMgmt', '/pages/scheduling/planning/exception/index'],
      ['scheduling/center/Exception', '/pages/scheduling/planning/exception/index'],
      ['scheduling/center/UrgentOrder', '/pages/scheduling/planning/urgent/index'],
      ['scheduling/center/DeviceRuntimeStatus', '/pages/scheduling/production/device-status/index'],
      ['scheduling/device-runtime-status', '/pages/scheduling/production/device-status/index'],
      ['scheduling/production/device-status', '/pages/scheduling/production/device-status/index'],
      ['scheduling/center/DeviceWorkReport', '/pages/scheduling/production/device-work-report/index'],
      ['scheduling/device-work-report', '/pages/scheduling/production/device-work-report/index'],
      ['scheduling/production/device-work-report', '/pages/scheduling/production/device-work-report/index'],
      ['scheduling/center/WorkerCoverageConfig', '/pages/scheduling/resource/worker-coverage/index'],
      ['scheduling/worker-coverage-config', '/pages/scheduling/resource/worker-coverage/index'],
      ['scheduling/resource/worker-coverage', '/pages/scheduling/resource/worker-coverage/index'],
      ['assets/equipment', '/pages/scheduling/resource/equipment/index'],
      ['scheduling/assets/equipment', '/pages/scheduling/resource/equipment/index'],
      ['scheduling/resource/equipment', '/pages/scheduling/resource/equipment/index'],
      ['scheduling/center/EquipmentMgmt', '/pages/scheduling/resource/equipment/index'],
      ['assets/tooling', '/pages/scheduling/resource/tooling/index'],
      ['scheduling/assets/ToolingCenter', '/pages/scheduling/resource/tooling/index'],
      ['scheduling/assets/tooling', '/pages/scheduling/resource/tooling/index'],
      ['scheduling/resource/tooling', '/pages/scheduling/resource/tooling/index'],
      ['scheduling/center/ToolingCenter', '/pages/scheduling/resource/tooling/index'],
      ['scheduling/route-adjustment', '/pages/scheduling/planning/route/index'],
      ['scheduling/planning/route-adjustment', '/pages/scheduling/planning/route/index'],
      ['scheduling/planning/route', '/pages/scheduling/planning/route/index'],
      ['scheduling/exception', '/pages/scheduling/planning/exception/index'],
      ['scheduling/planning/exception', '/pages/scheduling/planning/exception/index'],
      ['scheduling/planning/exception-management', '/pages/scheduling/planning/exception/index'],
      ['scheduling/business/urgent-order', '/pages/scheduling/planning/urgent/index'],
      ['scheduling/urgent-order', '/pages/scheduling/planning/urgent/index'],
      ['scheduling/planning/urgent', '/pages/scheduling/planning/urgent/index'],
      ['visualScreen', '/pages/production/visualScreen/index'],
      ['production/visualScreen', '/pages/production/visualScreen/index'],
      ['workflow/myTodo', '/pages/workflow/todo/index'],
      ['workflow/todo', '/pages/workflow/todo/index'],
      ['workflow/myApplication', '/pages/workflow/application/index'],
      ['workflow/application', '/pages/workflow/application/index'],
      ['workflow/approvalMessage', '/pages/message/index'],
      ['workflow/processDefinition', '/pages/workflow/process-definition/index'],
      ['workflow/process-definition', '/pages/workflow/process-definition/index'],
      ['message/index', '/pages/message/index'],
      ['master/material', '/pages/warehouse/material/index'],
      ['master/warehouse', '/pages/warehouse/warehouse/index'],
      ['master/supplier', '/pages/master/supplier/index'],
      ['master/splitRule', '/pages/master/splitRule/index'],
      ['master/price/steel', '/pages/purchase/steelPrice/index'],
      ['master/price/steel/index', '/pages/purchase/steelPrice/index'],
      ['master/price/hardware', '/pages/purchase/hardwarePrice/index'],
      ['master/price/hardware/index', '/pages/purchase/hardwarePrice/index'],
      ['master/price/steelLongFee', '/pages/master/steelLongFee/index'],
      ['master/price/outsource/index', '/pages/master/reconcilePrice/index?type=outsource'],
      ['master/steelPrice', '/pages/purchase/steelPrice/index'],
      ['master/hardwarePrice', '/pages/purchase/hardwarePrice/index'],
      ['purchase/additionalProcessingFee', '/pages/purchase/additionalProcessingFee/index'],
      ['purchase/supplierInfo', '/pages/purchase/supplierInfo/index'],
      ['purchase/supplierRejectReason', '/pages/purchase/supplierRejectReason/index'],
      ['purchase/supplierQuoteReminder', '/pages/purchase/supplierQuoteReminder/index'],
      ['master/supplierReconciliationConfig/index', '/pages/master/reconcilePrice/index?type=config'],
      ['system/project', '/pages/system/project/index'],
      ['system/mold', '/pages/system/mold/index'],
      ['system/part', '/pages/system/part/index'],
      ['system/bom', '/pages/system/bom/index'],
      ['system/contract', '/pages/system/contract/index'],
      ['device/equipment', '/pages/equipment/overview'],
      ['device/equipmentType', '/pages/equipment/overview'],
      ['device/auxiliary', '/pages/equipment/auxiliary/index'],
      ['device/operation', '/pages/equipment/operation/index'],
      ['device/process', '/pages/equipment/process/index'],
      ['abnormal/report', '/pages/exception/index'],
      ['abnormal/repair', '/pages/exception/repair-order/index'],
      ['designChange/apply', '/pages/exception/design-change/index'],
      ['production/exceptionCenter', '/pages/exception/center/index'],
      ['production/exceptionCenter/index', '/pages/exception/center/index'],
      ['production/workReport', '/pages/work-order-report/index'],
      ['production/procedureWorkReport', '/pages/work-report/quick'],
      ['production/workReportWorkbench', '/pages/work-report/quick'],
      ['purchase/plate', '/pages/purchase/request/index'],
      ['purchase/overview', '/pages/purchase/request/index'],
      ['purchase/priceCompare', '/pages/purchase/splitGroup/index'],
      ['purchase/splitWorkbench/index', '/pages/purchase/splitGroup/index'],
      ['purchase/directDelivery', '/pages/purchase/supplierDelivery/index'],
      ['purchase/deliveryPlan', '/pages/purchase/supplierDelivery/index'],
      ['purchase/supplierDeliveryException', '/pages/purchase/supplierDeliveryException/index'],
      ['purchase/supplier-delivery-exception', '/pages/purchase/supplierDeliveryException/index'],
      ['purchase/arrivalConfirm', '/pages/purchase/arrivalConfirm/index'],
      ['purchase/arrivalConfirm/index', '/pages/purchase/arrivalConfirm/index'],
      ['entrust/chat', '/pages/entrust/chat/index'],
      ['supplier/order', '/pages/supplier/order/index'],
      ['supplier/delivery', '/pages/supplier/delivery/index'],
      ['supplier/inbound', '/pages/supplier/inbound/index'],
      ['supplier/deliveryException', '/pages/supplier/deliveryException/index'],
      ['supplier/delivery-exception', '/pages/supplier/deliveryException/index'],
      ['supplier/reconcile', '/pages/reconcile/statement/index?entry=supplier'],
      ['supplier/query', '/pages/supplier/order/index'],
      ['supplier/quote', '/pages/entrust/quotation/index'],
      ['supplier/processConfirm', '/pages/supplier/processConfirm/index'],
      ['entrust/processor/workbench', '/pages/processor/workbench/index'],
      ['entrust/processor/todo/index', '/pages/processor/todo/index'],
      ['entrust/processor/inquiry/index', '/pages/processor/inquiry/index'],
      ['entrust/processor/inquiry', '/pages/processor/inquiry/index'],
      ['entrust/processor/order/index', '/pages/processor/order/index'],
      ['entrust/processor/order', '/pages/processor/order/index'],
      ['entrust/processor/material-receipt', '/pages/processor/material-receipt/index'],
      ['entrust/processor/materialReceipt', '/pages/processor/material-receipt/index'],
      ['entrust/processor/progress/index', '/pages/processor/progress/index'],
      ['entrust/processor/progress', '/pages/processor/progress/index'],
      ['processor/todo', '/pages/processor/todo/index'],
      ['entrust/processor/product-ship', '/pages/processor/product-ship/index'],
      ['entrust/processor/productShip', '/pages/processor/product-ship/index'],
      ['entrust/processor/drawing', '/pages/processor/drawing/index'],
      ['entrust/processor-drawing', '/pages/processor/drawing/index'],
      ['outsource/processor-drawing', '/pages/processor/drawing/index'],
      ['entrust/drawing', '/pages/processor/drawing/index'],
      ['outsource/drawing', '/pages/processor/drawing/index'],
      ['entrust/supplier', '/pages/entrust/supplier/index'],
      ['entrust/supplier/mapping', '/pages/entrust/categoryMapping/index'],
      ['outsource/supplier', '/pages/entrust/supplier/index'],
      ['processor/supplier', '/pages/entrust/supplier/index'],
      ['entrust/project', '/pages/entrust/project/index'],
      ['entrust/project/index', '/pages/entrust/project/index'],
      ['outsource/project', '/pages/entrust/project/index'],
      ['outsource/project/index', '/pages/entrust/project/index'],
      ['entrust/inquiry', '/pages/entrust/inquiry/index'],
      ['entrust/order/index', '/pages/entrust/myOrder/index'],
      ['entrust/processor/exception/index', '/pages/entrust/exceptionReport/index'],
      ['outsource/inquiry', '/pages/entrust/inquiry/index'],
      ['Inquiry', '/pages/entrust/inquiry/index'],
      ['entrust/log', '/pages/entrust/operationLog/index'],
      ['entrust/log/index', '/pages/entrust/operationLog/index'],
      ['entrust/operationLog', '/pages/entrust/operationLog/index'],
      ['reconcile/statement', '/pages/reconcile/statement/index'],
      ['processorReconcile', '/pages/reconcile/statement/index?entry=processor'],
      ['supplierReconcile', '/pages/reconcile/statement/index?entry=supplier'],
      ['ai/procurementConversation', '/pages/purchase/aiConversation/index'],
      ['warehouse/inbound/index', '/pages/material-inbound/index'],
      ['warehouse/partInventoryOutbound/index', '/pages/warehouse/semiFinishedOutbound/index'],
      ['designChange/apply/index', '/pages/exception/design-change/index'],
    ])

    const aiRolePageMap = new Map([
      ['design_user', '/pages/design/aiConversation/index'],
      ['design_manager', '/pages/design/managerAiConversation/index'],
      ['mold_manager', '/pages/design/moldManagerAiConversation/index'],
      ['purchase_user', '/pages/purchase/aiConversation/index'],
      ['purchase_manager', '/pages/purchase/managerAiConversation/index'],
      ['finance_user', '/pages/finance/aiConversation/index'],
      ['general_manager', '/pages/generalManager/aiConversation/index'],
      ['warehouse_user', '/pages/warehouse/aiConversation/index'],
      ['material_user', '/pages/material/aiConversation/index'],
      ['production_leader', '/pages/production/teamLeaderAiConversation/index'],
      ['production_planner', '/pages/production/aiConversation/index'],
      ['supplier', '/pages/supplier/residentAiConversation/index'],
      ['processor', '/pages/processor/aiConversation/index'],
    ])

    const iconPalette = [
      ['#eff6ff', '#2563eb'],
      ['#f0fdf4', '#16a34a'],
      ['#fff7ed', '#f97316'],
      ['#f5f3ff', '#7c3aed'],
      ['#fff1f0', '#ef5350'],
      ['#ecfdf5', '#059669'],
    ]

    function getRouteQuery(route = {}) {
      if (typeof route.query === 'string') {
        return route.query
      }
      return JSON.stringify(route.query || {})
    }

    function resolveAiConversationPath(route = {}) {
      const component = getRouteComponent(route)
      const path = normalizeRoutePath(route.path)
      const query = getRouteQuery(route)
      if (
        component !== 'ai/procurementConversation'
        && !path.includes('procurement-conversation')
        && !path.includes('role-conversation')
      ) {
        return ''
      }
      const roleResident = normalizeText(
        query.match(/(?:roleResident|roleResidentKey|roleKey|aiRole)["'=\s:]+([a-zA-Z0-9_-]+)/i)?.[1]
        || path.match(/(?:procurement|role)-conversation\/([^/?#]+)/)?.[1]?.replace(/-/g, '_')
      )
      return aiRolePageMap.get(roleResident) || '/pages/purchase/aiConversation/index'
    }

    function getRoutePathCandidates(route = {}) {
      const component = getRouteComponent(route)
      const path = normalizeRoutePath(route.path)
      const routeName = normalizeText(route.routeName || route.name)
      const title = getRouteTitle(route)
      return [
        component,
        path,
        `${component}/index`,
        `${path}/index`,
        routeName,
        title,
      ].filter(Boolean)
    }

    function ensureRegisteredPath(path) {
      const [rawPath, rawQuery = ''] = normalizeText(path).split('?')
      const normalized = normalizePagePath(rawPath)
      if (!registeredPagePaths.has(normalized)) return ''
      return rawQuery ? `${normalized}?${rawQuery}` : normalized
    }

    function ensureRoleScopedReconcilePath(path) {
      const resolved = ensureRegisteredPath(path)
      if (!resolved) return ''
      const [rawPath, rawQuery = ''] = resolved.split('?')
      if (rawPath !== '/pages/reconcile/statement/index' || isAdmin.value) {
        return resolved
      }
      const actorType = resolveReconcileActorType(roleKeys.value)
      if (!actorType) return resolved
      const nextQuery = rawQuery
        .split('&')
        .filter((item) => item && !item.startsWith('entry='))
      nextQuery.push(`entry=${actorType}`)
      return `${rawPath}?${nextQuery.join('&')}`
    }

    function resolveAppPath(route = {}, mappedItem = null) {
      const aiPath = resolveAiConversationPath(route)
      if (aiPath) return ensureRegisteredPath(aiPath)
      const repairCandidates = getRoutePathCandidates(route)
      const repairQuery = route.query ?? route.meta?.query ?? {}
      const hasRepairMarker = repairCandidates.some((candidate) => normalizeRoutePath(candidate) === 'abnormal/repair')
        || [repairQuery.flowType, repairQuery.flow_type, repairQuery.businessType, repairQuery.business_type]
          .some((value) => [REPAIR_ENTRY_TYPE.QUALITY, REPAIR_ENTRY_TYPE.STANDARD].includes(normalizeText(value)))
      if (hasRepairMarker) {
        const target = resolveRepairMobilePath({ path: route.path || route.component, query: repairQuery })
        return ensureRegisteredPath(target.url)
      }
      if (mappedItem?.path) return ensureRoleScopedReconcilePath(mappedItem.path)

      const candidates = getRoutePathCandidates(route)
      for (const candidate of candidates) {
        const aliasPath = appPathAliases.get(candidate)
        if (aliasPath && ensureRegisteredPath(aliasPath)) {
          return ensureRoleScopedReconcilePath(aliasPath)
        }
      }

      for (const candidate of candidates) {
        const normalized = normalizeComponentPath(candidate)
        const directPath = ensureRegisteredPath(`/pages/${normalized}/index`) || ensureRegisteredPath(`/pages/${normalized}`)
        if (directPath) {
          return ensureRoleScopedReconcilePath(directPath)
        }
      }
      return ''
    }

    function getRouteIcon(route = {}, fallback = {}) {
      const title = getRouteTitle(route)
      const iconText = normalizeText(fallback.icon || title.slice(0, 1) || '菜')
      return iconText.slice(0, 1)
    }

    function getPaletteForOrder(orderPath = []) {
      const index = Math.abs(orderPath.reduce((sum, value) => sum + (Number(value) || 0), 0)) % iconPalette.length
      const [iconBg, iconColor] = iconPalette[index]
      return { iconBg, iconColor }
    }

    function createMenuItemFromRoute(route = {}, orderPath = [], parentTitle = '', parentOrderPath = []) {
      const mappedItem = resolveMappedItem(route)
      const appPath = resolveAppPath(route, mappedItem)
      if (!appPath) {
        return null
      }
      const routePerms = getRoutePerms(route)
      const mappedPerms = toArray(mappedItem?.permissions).filter(Boolean)
      const palette = getPaletteForOrder(orderPath)
      return {
        ...(mappedItem || {}),
        ...palette,
        iconBg: mappedItem?.iconBg || palette.iconBg,
        iconColor: mappedItem?.iconColor || palette.iconColor,
        icon: getRouteIcon(route, mappedItem || {}),
        name: mappedItem?.keepName
          ? chairmanDisplayText(mappedItem.name)
          : workbenchTitleForPath(appPath, getRouteTitle(route) || mappedItem?.name || '未命名菜单'),
        path: appPath,
        permissions: Array.from(new Set([...routePerms, ...mappedPerms])),
        parentName: mappedItem?.parentName || parentTitle || '',
        parentOrderPath: mappedItem?.parentName ? (parentOrderPath.length ? parentOrderPath : orderPath) : [],
        sourceRoutePath: route.path,
        orderPath,
      }
    }

    function getRoutePerms(route = {}) {
      const perms = normalizeText(route.perms || route.meta?.perms || route.meta?.permission)
      return perms ? [perms] : []
    }

    function isMenuRoute(route = {}) {
      const type = route.menuType || route.menu_type
      const path = normalizeRoutePath(route.path)
      const component = getRouteComponent(route)
      if (type === 'F') return false
      if (route.hidden === true) return false
      if (route.hidden === 'true') return false
      if (route.visible === '1') return false
      if (route.visible === 1) return false
      if (
        path === 'scheduling/planning/exception-center'
        || component === 'scheduling/planning/exception-center'
      ) return false
      return true
    }

    function toOrderNumber(route = {}, index = 0) {
      const value = route.orderNum ?? route.order_num ?? route.sort ?? route.meta?.orderNum
      const parsed = Number(value)
      return Number.isFinite(parsed) ? parsed : index
    }

    function getRouteOrderPath(route = {}, index = 0, parentPath = []) {
      return [...parentPath, toOrderNumber(route, index), index]
    }

    function compareOrderPath(left = [], right = []) {
      const maxLength = Math.max(left.length, right.length)
      for (let index = 0; index < maxLength; index += 1) {
        const leftValue = left[index] ?? Number.MAX_SAFE_INTEGER
        const rightValue = right[index] ?? Number.MAX_SAFE_INTEGER
        if (leftValue !== rightValue) return leftValue - rightValue
      }
      return 0
    }

    function createStaticOrderPath(groupIndex = 0, itemIndex = 0) {
      return [Number.MAX_SAFE_INTEGER, groupIndex, itemIndex]
    }

    function normalizeSchedulingParentTitle(route = {}, fallback = '') {
      const title = getRouteTitle(route)
      const path = normalizeRoutePath(route.path)
      const component = getRouteComponent(route)
      const routeName = normalizeText(route.routeName || route.name)
      const text = normalizeText(title || fallback)
      const candidates = [path, component, routeName, text].map(normalizeText)
      if (candidates.some((value) => /(^|\/)cockpit$|dashboard|SchedulingCockpit/i.test(value))) return '排产工作台'
      if (candidates.some((value) => /(^|\/)planning$|SchedulingPlanning/i.test(value))) return '计划排产'
      if (candidates.some((value) => /(^|\/)production$|SchedulingProduction/i.test(value))) return '生产现场'
      if (candidates.some((value) => /(^|\/)resource$|assets|SchedulingResource/i.test(value))) return '资源配置'
      if (text === '仪表盘' || text === '工作台') return '排产工作台'
      return text
    }

    function resolveMappedItem(route = {}) {
      const repairCandidates = getRoutePathCandidates(route)
      const hasRepairPath = repairCandidates.some((candidate) => normalizeRoutePath(candidate) === 'abnormal/repair')
      if (hasRepairPath && resolveRepairEntryType({ path: route.path || route.component, query: route.query ?? route.meta?.query ?? {} }) === REPAIR_ENTRY_TYPE.QUALITY) {
        const qualityItem = menuItemByRouteKey.value.get('quality:dispatch')
        if (qualityItem) return qualityItem
      }
      const matchedKey = getRouteKeyCandidates(route).find((key) => menuItemByRouteKey.value.has(key))
      if (matchedKey) return menuItemByRouteKey.value.get(matchedKey)
      return null
    }

    function getMenuItemIdentity(item = {}) {
      return item.path || `${item.sourceGroupKey || ''}:${item.parentName || ''}:${item.name || ''}`
    }

    function pushUniqueItem(items, seenKeys, item) {
      const key = getMenuItemIdentity(item)
      if (seenKeys.has(key)) {
        return
      }
      seenKeys.add(key)
      items.push(item)
    }

    function buildBackendOrderIndex() {
      const itemOrderMap = new Map()
      const groupOrderMap = new Map()
      const parentOrderMap = new Map()

      function setMinOrder(map, key, orderPath) {
        if (!key) return
        const current = map.get(key)
        if (!current || compareOrderPath(orderPath, current) < 0) {
          map.set(key, orderPath)
        }
      }

      function walk(routes = [], parentPath = [], parentOrderPath = []) {
        toArray(routes)
          .filter(isMenuRoute)
          .map((route, index) => ({ route, index, orderPath: getRouteOrderPath(route, index, parentPath) }))
          .sort((a, b) => compareOrderPath(a.orderPath, b.orderPath))
          .forEach(({ route, orderPath }) => {
            const mappedItem = resolveMappedItem(route)
            if (mappedItem) {
              setMinOrder(itemOrderMap, getMenuItemIdentity(mappedItem), orderPath)
              setMinOrder(groupOrderMap, mappedItem.sourceGroupKey, orderPath)
              if (mappedItem.parentName) {
                const normalizedParentName = normalizeText(mappedItem.parentName)
                setMinOrder(
                  parentOrderMap,
                  `${mappedItem.sourceGroupKey}:${normalizedParentName}`,
                  parentOrderPath.length ? parentOrderPath : orderPath
                )
              }
            }
            walk(route.children, orderPath, orderPath)
          })
      }

      walk(routerMenus.value)
      return { itemOrderMap, groupOrderMap, parentOrderMap }
    }

    function buildDynamicGroup(route = {}, groupIndex = 0, routeOrderPath = getRouteOrderPath(route, groupIndex), parentTitle = '', parentOrderPath = []) {
      const title = normalizeMenuGroupTitle(getRouteTitle(route), route)
      const children = toArray(route.children)
        .filter(isMenuRoute)
        .map((child, index) => ({ route: child, index, orderPath: getRouteOrderPath(child, index, routeOrderPath) }))
        .sort((a, b) => compareOrderPath(a.orderPath, b.orderPath))

      const items = []
      const seenKeys = new Set()
      const parentOrderMap = new Map()
      children.forEach(({ route: child, orderPath }) => {
        const childParentTitle = normalizeSchedulingParentTitle(child, parentTitle)
        if (childParentTitle) {
          parentOrderMap.set(childParentTitle, orderPath)
        }
        const routeItem = createMenuItemFromRoute(child, orderPath, parentTitle, parentOrderPath)
        if (routeItem) {
          pushUniqueItem(items, seenKeys, routeItem)
          return
        }

        const childGroup = buildDynamicGroup(child, 0, orderPath, childParentTitle || parentTitle, orderPath)
        childGroup.items.forEach((item) => pushUniqueItem(items, seenKeys, item))
      })

      return {
        key: normalizeRoutePath(route.path) || title || `group-${groupIndex}`,
        title,
        order: toOrderNumber(route, groupIndex),
        orderPath: routeOrderPath,
        parentOrderMap,
        items,
      }
    }

    function buildBackendGroups() {
      return toArray(routerMenus.value)
        .filter(isMenuRoute)
        .map((route, index) => ({ route, index, orderPath: getRouteOrderPath(route, index) }))
        .sort((a, b) => compareOrderPath(a.orderPath, b.orderPath))
        .map(({ route, index, orderPath }) => buildDynamicGroup(route, index, orderPath))
        .filter((group) => group.title && group.items.length > 0)
        .sort((a, b) => compareOrderPath(a.orderPath, b.orderPath))
    }

    function catalogNodeOrder(node = {}, index = 0) {
      const value = Number(node.order)
      return Number.isFinite(value) ? value : index
    }

    function catalogSourceMenuId(node = {}) {
      const value = Number(
        node.sourceMenuId
        ?? node.source_menu_id
        ?? node.primaryRoute?.sourceMenuId
        ?? node.primaryRoute?.source_menu_id
        ?? node.primary_route?.sourceMenuId
        ?? node.primary_route?.source_menu_id
      )
      return Number.isFinite(value) && value > 0 ? value : null
    }

    function catalogCanonicalPath(node = {}) {
      const primaryRoute = node.primaryRoute ?? node.primary_route ?? {}
      return normalizeText(
        node.canonicalPath
        ?? node.canonical_path
        ?? primaryRoute.canonicalPath
        ?? primaryRoute.canonical_path
      )
    }

    function catalogRouteName(node = {}) {
      const primaryRoute = node.primaryRoute ?? node.primary_route ?? {}
      return normalizeText(
        node.routeName
        ?? node.route_name
        ?? primaryRoute.routeName
        ?? primaryRoute.route_name
      )
    }

    function catalogQuery(node = {}) {
      const primaryRoute = node.primaryRoute ?? node.primary_route ?? {}
      return node.query ?? primaryRoute.query ?? {}
    }

    function routeMenuId(route = {}) {
      const value = Number(route.menuId ?? route.menu_id ?? route.id ?? route.meta?.menuId ?? route.meta?.menu_id)
      return Number.isFinite(value) && value > 0 ? value : null
    }

    function buildRouterMenuIndex() {
      const byId = new Map()
      const byPath = new Map()
      const byName = new Map()

      function indexPath(value, route) {
        const path = normalizeRoutePath(value).split(/[?#]/, 1)[0]
        if (path && !byPath.has(path)) byPath.set(path, route)
      }

      function walk(routes = [], parentPath = '') {
        toArray(routes).forEach((route) => {
          const rawRoutePath = normalizeText(route.path)
          const routePath = normalizeRoutePath(rawRoutePath).split(/[?#]/, 1)[0]
          const fullPath = rawRoutePath.startsWith('/')
            ? routePath
            : [parentPath, routePath].filter(Boolean).join('/')
          const indexedRoute = fullPath && fullPath !== routePath ? { ...route, path: fullPath } : route
          const menuId = routeMenuId(route)
          if (menuId && !byId.has(menuId)) byId.set(menuId, indexedRoute)
          indexPath(routePath, indexedRoute)
          indexPath(fullPath, indexedRoute)
          indexPath(route.component, indexedRoute)
          const routeName = normalizeText(route.routeName || route.name)
          if (routeName && !byName.has(routeName)) byName.set(routeName, indexedRoute)
          walk(route.children, fullPath)
        })
      }

      walk(routerMenus.value)
      return { byId, byPath, byName }
    }

    function findCatalogRouterMenu(node = {}, routerIndex) {
      const menuId = catalogSourceMenuId(node)
      if (menuId && routerIndex.byId.has(menuId)) return routerIndex.byId.get(menuId)
      const path = normalizeRoutePath(catalogCanonicalPath(node)).split(/[?#]/, 1)[0]
      if (path && routerIndex.byPath.has(path)) return routerIndex.byPath.get(path)
      const routeName = catalogRouteName(node)
      if (routeName && routerIndex.byName.has(routeName)) return routerIndex.byName.get(routeName)
      return null
    }

    function createCatalogRoute(node = {}, routerIndex) {
      const matchedRoute = findCatalogRouterMenu(node, routerIndex) || {}
      const canonicalPath = catalogCanonicalPath(node)
      const title = normalizeText(node.title) || getRouteTitle(matchedRoute)
      return {
        ...matchedRoute,
        menuId: catalogSourceMenuId(node) ?? routeMenuId(matchedRoute),
        path: canonicalPath || matchedRoute.path || '',
        routeName: catalogRouteName(node) || matchedRoute.routeName || matchedRoute.name,
        query: catalogQuery(node),
        orderNum: catalogNodeOrder(node),
        icon: node.icon || matchedRoute.icon,
        meta: {
          ...(matchedRoute.meta || {}),
          title,
          orderNum: catalogNodeOrder(node),
        },
      }
    }

    function appendCatalogQuery(path, query = {}) {
      return appendRepairRouteQuery(path, query)
    }

    function catalogUnavailableBadge(node = {}) {
      const badge = normalizeText(node.badge)
      if (badge) return badge
      const kind = normalizeText(node.kind).toLowerCase()
      const status = normalizeText(node.status).toLowerCase()
      if (kind === 'planned' || status === 'planned') return '建设中'
      if (kind === 'disabled' || status === 'disabled') return '暂不开放'
      return '移动端待适配'
    }

    function createCatalogMenuItem(node = {}, orderPath = [], parent = {}, routerIndex) {
      const route = createCatalogRoute(node, routerIndex)
      const routeItem = createMenuItemFromRoute(route, orderPath, parent.name || '', parent.orderPath || [])
      const palette = getPaletteForOrder(orderPath)
      const navKey = normalizeText(node.navKey ?? node.nav_key)
      const catalogTitle = normalizeText(node.title) || getRouteTitle(route) || '未命名菜单'
      const roleResident = normalizeText(catalogQuery(node).roleResident).toLowerCase()
      // The navigation catalog owns drawer labels except for these two approved sidebar aliases.
      const title = roleResident === 'mold_manager'
        ? '模具总经理工作台'
        : navKey === 'ai.general-manager'
          ? '董事长工作台'
          : catalogTitle
      // 后端「导航目录」驱动的菜单项，当其 sourceMenuId/canonicalPath/routeName
      // 匹配不到 /getRouters 返回的路由时，这里按 navKey 兜底指定本地页面路径。
      const localPathFallbacks = {
        'production.aps.machine-task-swap': '/pages/scheduling/planning/machine-task-swap/index',
      }
      // 后端目录标识对不上时，按中文标题兜底映射到本地已有页面，避免入口被
      // 误判为「移动端待适配」或缺失。仅覆盖本地已实现页面的功能。
      const titlePathFallbacks = {
        '工序管理': '/pages/equipment/operation/index',
        '工艺管理': '/pages/equipment/process/index',
        '人员加工任务': '/pages/production/workerTasks/index',
        '报工工作台': '/pages/work-report/quick',
        '报工一览': '/pages/work-report/recent',
        'BOM管理': '/pages/system/bom/index',
        '刀具中心': '/pages/scheduling/resource/tooling/index',
        '设备状态': '/pages/scheduling/production/device-status/index',
        '排班配置': '/pages/scheduling/resource/worker-coverage/index',
        '排产工作台': '/pages/scheduling/workbench/index',
        '紧急插单': '/pages/scheduling/planning/urgent/index',
        '工单进度': '/pages/scheduling/planning/project/index',
        '工单维护与执行': '/pages/production/workOrder/index',
        '排产运营看板': '/pages/scheduling/monitor/index',
        // 仓储管理（ERP 5000）：菜单名与移动端页面名不一致，逐条对齐
        '仓库管理': '/pages/warehouse/warehouse/index',
        '物料管理': '/pages/warehouse/material/index',
        '入库确认': '/pages/material-inbound/recent',
        '物料批次': '/pages/warehouse/batch/index',
        '齐套检查': '/pages/warehouse/materialCheck/index',
        '入库分配': '/pages/warehouse/inboundAllocation/index',
        '物料出库': '/pages/material-outbound/index',
        '零件库存': '/pages/warehouse/partInventory/index',
        '车间临时库': '/pages/warehouse/workshopVirtual/index',
        '半成品出库单': '/pages/warehouse/semiFinishedOutbound/index',
        '成品库存': '/pages/warehouse/finishedInventory/index',
        '半成品库存': '/pages/warehouse/semiFinishedInventory/index',
        '闲置库存': '/pages/warehouse/scrapInventory/index',
        '委外发货': '/pages/warehouse/outsourceDelivery/index',
        '模具流水台账': '/pages/warehouse/moldLedger/index',
        // 角色工作台（ERP AI 管理下的角色会话）
        '仓库人员AI对话': '/pages/warehouse/aiConversation/index',
        '物料人员AI对话': '/pages/material/aiConversation/index',
        '仓库人员工作台': '/pages/warehouse/aiConversation/index',
        '物料人员工作台': '/pages/material/aiConversation/index',
      }
      const localPath = localPathFallbacks[navKey] || titlePathFallbacks[title] || ''
      const fallbackItem = localPath
        ? {
            ...palette,
            icon: normalizeText(node.icon || title.slice(0, 1) || '菜').slice(0, 1),
            path: localPath,
            permissions: [],
            orderPath,
          }
        : null
      const baseItem = routeItem || fallbackItem || {
        ...palette,
        icon: normalizeText(node.icon || title.slice(0, 1) || '菜').slice(0, 1),
        path: '',
        permissions: [],
        orderPath,
      }
      const unavailable = (!localPath && ['planned', 'disabled'].includes(normalizeText(node.kind).toLowerCase()))
        || (!localPath && ['planned', 'disabled'].includes(normalizeText(node.status).toLowerCase()))
        || (!routeItem && !localPath)
      return {
        ...baseItem,
        name: title,
        path: unavailable ? '' : appendCatalogQuery(baseItem.path, catalogQuery(node)),
        parentName: parent.name || '',
        parentOrderPath: parent.orderPath || [],
        parentPath: normalizeText(parent.path),
        parentDisabled: parent.disabled === true,
        parentBadgeText: normalizeText(parent.badgeText),
        disabled: unavailable,
        badgeText: unavailable ? catalogUnavailableBadge(node) : normalizeText(node.badge || baseItem.badgeText),
        catalogDriven: true,
        navKey,
        sourceMenuId: catalogSourceMenuId(node),
      }
    }

    function catalogPrimaryRouteTitle(node = {}, primaryRoute = {}) {
      return normalizeText(
        primaryRoute.title
        ?? primaryRoute.menuName
        ?? primaryRoute.menu_name
        ?? primaryRoute.name
      ) || normalizeText(node.title)
    }

    function catalogPrimaryNode(node = {}) {
      const primaryRoute = node.primaryRoute ?? node.primary_route
      if (!primaryRoute) return null
      return {
        ...primaryRoute,
        navKey: `${normalizeText(node.navKey ?? node.nav_key)}#primary`,
        title: catalogPrimaryRouteTitle(node, primaryRoute),
        kind: 'route',
        status: 'enabled',
        order: catalogNodeOrder(node),
        icon: node.icon,
      }
    }

    function collectCatalogItems(nodes = [], rootOrderPath = [], routerIndex, parent = {}) {
      const items = []
      const seenKeys = new Set()
      toArray(nodes)
        .map((node, index) => ({ node, index, orderPath: [...rootOrderPath, catalogNodeOrder(node, index), index] }))
        .sort((left, right) => compareOrderPath(left.orderPath, right.orderPath))
        .forEach(({ node, orderPath }) => {
          const children = toArray(node.children)
          if (normalizeText(node.kind).toLowerCase() === 'group' && children.length > 0) {
            const groupName = normalizeText(node.title)
            const primaryNode = catalogPrimaryNode(node)
            const primaryItem = primaryNode
              ? createCatalogMenuItem(primaryNode, [...orderPath, -1, -1], { name: groupName, orderPath }, routerIndex)
              : null
            if (primaryItem) {
              pushUniqueItem(items, seenKeys, {
                ...primaryItem,
                parentName: groupName,
                parentOrderPath: orderPath,
                parentPath: '',
                parentDisabled: false,
                parentBadgeText: '',
              })
            }
            collectCatalogItems(children, orderPath, routerIndex, {
              name: groupName,
              orderPath,
            }).forEach((item) => pushUniqueItem(items, seenKeys, item))
            return
          }
          pushUniqueItem(items, seenKeys, createCatalogMenuItem(node, orderPath, parent, routerIndex))
        })
      return items
    }

    function buildCatalogGroups() {
      const routerIndex = buildRouterMenuIndex()
      return toArray(navigationCatalog.value)
        .map((node, index) => {
          const orderPath = [catalogNodeOrder(node, index), index]
          return {
            key: normalizeText(node.navKey ?? node.nav_key) || `catalog-${index}`,
            title: normalizeText(node.title),
            order: catalogNodeOrder(node, index),
            orderPath,
            catalogDriven: true,
            items: collectCatalogItems(node.children, orderPath, routerIndex),
          }
        })
        .filter((group) => group.title && group.items.length > 0)
        .sort((left, right) => compareOrderPath(left.orderPath, right.orderPath))
    }

    function createDisplayItems(group = {}) {
      const entries = []
      const parentMap = new Map()
      group.items.forEach((item) => {
        const parentName = normalizeText(item.parentName)
        if (parentName) {
          const parentKey = `${group.key}:${parentName}`
          if (!parentMap.has(parentKey)) {
            const parent = {
              type: 'parent',
              key: parentKey,
              displayKey: `parent:${parentKey}`,
              name: parentName,
              path: item.parentPath || '',
              disabled: item.parentDisabled || false,
              badgeText: item.parentBadgeText || '',
              catalogDriven: item.catalogDriven || false,
              orderPath: group.parentOrderMap?.get(parentName) || (item.parentOrderPath?.length ? item.parentOrderPath : item.orderPath),
              children: [],
            }
            parentMap.set(parentKey, parent)
            entries.push(parent)
          }
          const parent = parentMap.get(parentKey)
          if (compareOrderPath(item.orderPath, parent.orderPath) < 0 && !item.parentOrderPath?.length) {
            parent.orderPath = item.orderPath
          }
          parent.children.push({
            ...item,
            parentKey,
            displayKey: `item:${parentKey}:${item.path}:${item.name}`,
          })
          return
        }
        entries.push({
          ...item,
          displayKey: `item:${group.key}:${item.path}:${item.name}`,
        })
      })

      const displayItems = []
      entries
        .sort((a, b) => compareOrderPath(a.orderPath, b.orderPath))
        .forEach((entry) => {
          if (entry.type !== 'parent') {
            displayItems.push(entry)
            return
          }
          const children = entry.children
          const parentDisplay = Object.assign({}, entry)
          delete parentDisplay.children
          displayItems.push(parentDisplay)
          children
            .sort((a, b) => compareOrderPath(a.orderPath, b.orderPath))
            .forEach((item) => displayItems.push(item))
        })
      return displayItems
    }

    function isHiddenInDrawer(item = {}) {
      return false
    }

    function hasMenuItemAccess(item = {}) {
      if (item.disabled && item.alwaysShowInHome) {
        return true
      }
      const permissions = toArray(item.permissions)
      const accessRoles = toArray(item.accessRoles)
      if (!permissions.length && !accessRoles.length) {
        return true
      }
      // Role-specific AI entries require both the canonical permission and
      // the matching role; a business permission cannot substitute for AI access.
      if (item.exactRoles?.length && permissions.length > 0 && accessRoles.length > 0) {
        return (permissions.length > 0 && hasAnyPermission(permissions))
          && (accessRoles.length > 0 && hasAnyRole(accessRoles))
      }
      return (permissions.length > 0 && hasAnyPermission(permissions))
        || (accessRoles.length > 0 && hasAnyRole(accessRoles))
    }

    function canDisplayMenuItem(item = {}) {
      if (item.hideFromHome) return false
      if (item.catalogDriven) {
        return !item.hidden
      }
      return !item.hidden
        && !isHiddenInDrawer(item)
        && hasMenuItemAccess(item)
        && hasExactRole(item.exactRoles || [])
    }

    function filterVisibleItems(group) {
      const items = group.items
        .filter(canDisplayMenuItem)
        .sort((a, b) => compareOrderPath(a.orderPath, b.orderPath))
      const nextGroup = {
        ...group,
        items,
      }
      return {
        ...nextGroup,
        displayItems: createDisplayItems(nextGroup),
      }
    }

    function formatBadgeCount(value) {
      const count = Number(value) || 0
      if (count <= 0) return ''
      return count > 99 ? '99+' : String(count)
    }

    function withMenuBadges(group) {
      const todoBadge = formatBadgeCount(todoPendingCount.value)
      const messageBadge = formatBadgeCount(unreadMessageCount.value)
      const applicationBadge = formatBadgeCount(applicationCount.value)
      const groupBadge = formatBadgeCount(todoPendingCount.value + unreadMessageCount.value)
      const normalizedGroupTitle = normalizeMenuGroupTitle(group.title, { path: group.key, name: group.key })
      const isMessageGroup = group.key === 'message'
        || group.key === 'workflowSettings'
        || group.sourceGroupKey === 'message'
        || group.sourceGroupKey === 'workflowSettings'
        || normalizedGroupTitle === '工作流设置'
        || normalizedGroupTitle === '消息管理'
        || normalizeRoutePath(group.key) === 'workflow'
      if (!isMessageGroup) {
        return group
      }
      return {
        ...group,
        title: normalizedGroupTitle,
        badgeText: groupBadge,
        items: group.items.map((item) => {
          if (item.path === '/pages/workflow/todo/index') return { ...item, badgeText: todoBadge }
          if (item.path === '/pages/message/index') return { ...item, badgeText: messageBadge }
          if (item.path === '/pages/workflow/application/index') return { ...item, badgeText: applicationBadge }
          return item
        }),
      }
    }

    function dedupeGroupsByPath(groups = []) {
      const seenKeys = new Set()
      return groups
        .map((group) => {
          const items = group.items.filter((item) => {
            const key = getMenuItemIdentity(item)
            if (seenKeys.has(key)) return false
            seenKeys.add(key)
            return true
          })
          return { ...group, items }
        })
        .filter((group) => group.items.length > 0)
    }

    function reorderManagementGroups(groups = []) {
      const deviceIndex = groups.findIndex((group) => normalizeText(group.title) === '设备管理')
      if (deviceIndex < 0) return groups
      const orderedTitles = ['生产管理', '委外管理', '排产管理']
      const picked = []
      const rest = []
      groups.forEach((group, index) => {
        const title = normalizeText(group.title)
        if (index !== deviceIndex && orderedTitles.includes(title)) {
          picked.push(group)
          return
        }
        rest.push(group)
      })
      const orderedPicked = orderedTitles
        .map((title) => picked.find((group) => normalizeText(group.title) === title))
        .filter(Boolean)
      const nextDeviceIndex = rest.findIndex((group) => normalizeText(group.title) === '设备管理')
      if (!orderedPicked.length || nextDeviceIndex < 0) return rest
      return [
        ...rest.slice(0, nextDeviceIndex + 1),
        ...orderedPicked,
        ...rest.slice(nextDeviceIndex + 1),
      ]
    }

    function moveReconcileGroupToEnd(groups = []) {
      const reconcileGroups = groups.filter((group) => group.key === 'reconcile' || normalizeText(group.title) === '对账管理')
      if (!reconcileGroups.length) return groups
      const otherGroups = groups.filter((group) => group.key !== 'reconcile' && normalizeText(group.title) !== '对账管理')
      return [...otherGroups, ...reconcileGroups]
    }

    function placeTraceCenterBetweenAiAndData(groups = []) {
      const traceCenterGroup = groups.find((group) => group.key === 'traceCenter')
      const basicDataGroup = groups.find((group) => group.key === 'basicData')
      if (!traceCenterGroup && !basicDataGroup) return groups
      const pickedGroups = [traceCenterGroup, basicDataGroup].filter(Boolean)
      const others = groups.filter((group) => group.key !== 'traceCenter' && group.key !== 'basicData')
      const aiIndex = others.findIndex((group) => group.key === 'aiManagement' || ['AI 管理', 'AI智能对话', 'AI工作台'].includes(normalizeText(group.title)))
      const dataIndex = others.findIndex((group) => normalizeText(group.title) === '数据管理')
      const insertIndex = aiIndex >= 0 ? aiIndex + 1 : (dataIndex >= 0 ? dataIndex : others.length)
      return [...others.slice(0, insertIndex), ...pickedGroups, ...others.slice(insertIndex)]
    }

    function ensureFixedStaticGroup(groups = [], groupKey = '') {
      const source = menuGroups.find((group) => group.key === groupKey)
      if (!source?.items?.length) return groups
      const sourceItemKeys = new Set(source.items.map(getMenuItemIdentity))
      const withoutTraceDuplicates = groups.map((group) => {
        if (group.key === groupKey) return { ...group, items: [] }
        return {
          ...group,
          items: group.items.filter((item) => !sourceItemKeys.has(getMenuItemIdentity(item))),
        }
      }).filter((group) => group.key === groupKey || group.items.length > 0)
      const existing = withoutTraceDuplicates.find((group) => group.key === groupKey)
      const staticGroupIndex = getMenuGroupDisplayOrder(source, menuGroups.findIndex((group) => group.key === groupKey))
      const traceGroup = existing || {
        ...source,
        order: staticGroupIndex,
        orderPath: createStaticOrderPath(staticGroupIndex),
        items: [],
      }
      const items = source.items.map((item, itemIndex) => ({
        ...item,
        sourceGroupKey: source.key,
        sourceGroupTitle: source.title,
        orderPath: createStaticOrderPath(staticGroupIndex, itemIndex),
        parentOrderPath: [],
      }))
      const normalizedTraceGroup = {
        ...traceGroup,
        key: source.key,
        title: source.title,
        items: items.sort((a, b) => compareOrderPath(a.orderPath, b.orderPath)),
      }
      if (!existing) {
        return [...withoutTraceDuplicates, { ...normalizedTraceGroup, displayItems: createDisplayItems(normalizedTraceGroup) }]
      }
      return withoutTraceDuplicates.map((group) => (
        group.key === groupKey
          ? { ...normalizedTraceGroup, displayItems: createDisplayItems(normalizedTraceGroup) }
          : group
      ))
    }

    function ensureTraceCenterGroup(groups = []) {
      return ensureFixedStaticGroup(groups, 'traceCenter')
    }

    function ensureBasicDataGroup(groups = []) {
      return ensureFixedStaticGroup(groups, 'basicData')
    }

    function ensureProjectOrderGroup(groups = []) {
      return ensureFixedStaticGroup(groups, 'projectOrder')
    }

    function ensurePurchaseManagementGroup(groups = []) {
      return ensureFixedStaticGroup(groups, 'supplier')
    }

    function ensureWorkflowSettingsGroup(groups = []) {
      const source = menuGroups.find((group) => group.key === 'workflowSettings')
      if (!source?.items?.length) return groups
      const sourceIndex = menuGroups.findIndex((group) => group.key === 'workflowSettings')
      const groupOrder = getMenuGroupDisplayOrder(source, sourceIndex)
      const items = source.items.map((item, itemIndex) => ({
        ...item,
        sourceGroupKey: source.key,
        sourceGroupTitle: source.title,
        orderPath: createStaticOrderPath(groupOrder, itemIndex),
        parentOrderPath: [],
      }))
      const workflowGroup = {
        ...source,
        order: groupOrder,
        orderPath: createStaticOrderPath(groupOrder),
        items,
      }
      const withoutWorkflow = groups.filter((group) => {
        const key = normalizeText(group.key)
        const title = normalizeMenuGroupTitle(group.title, { path: group.key, name: group.key })
        return key !== 'message' && key !== 'workflow' && key !== 'workflowSettings' && title !== '工作流设置' && title !== '消息管理'
      })
      return [...withoutWorkflow, { ...workflowGroup, displayItems: createDisplayItems(workflowGroup) }]
    }

    function ensureErpNewMenuGroup(groups = []) {
      return ensureFixedStaticGroup(groups, 'erpNewMenu')
    }

    function ensureSupplyChainCollaborationGroup(groups = []) {
      return ensureFixedStaticGroup(groups, 'supplyChainCollaboration')
    }

    function ensureProcessorRejectReasonItem(groups = []) {
      const sourceGroup = menuGroups.find((group) => group.key === 'supplyChainCollaboration')
      const sourceItemIndex = sourceGroup?.items?.findIndex(
        (item) => item.path === '/pages/supplyChain/processorRejectReason/index'
      ) ?? -1
      if (!sourceGroup || sourceItemIndex < 0) return groups

      const sourceItem = sourceGroup.items[sourceItemIndex]
      const itemIdentity = getMenuItemIdentity(sourceItem)
      if (groups.some((group) => group.items.some((item) => getMenuItemIdentity(item) === itemIdentity))) {
        return groups
      }

      const sourceGroupIndex = menuGroups.findIndex((group) => group.key === sourceGroup.key)
      const groupOrder = getMenuGroupDisplayOrder(sourceGroup, sourceGroupIndex)
      const fallbackItem = {
        ...sourceItem,
        sourceGroupKey: sourceGroup.key,
        sourceGroupTitle: sourceGroup.title,
        orderPath: createStaticOrderPath(groupOrder, sourceItemIndex),
        parentOrderPath: createStaticOrderPath(groupOrder, sourceItemIndex),
      }
      const targetIndex = groups.findIndex((group) => (
        group.key === sourceGroup.key || normalizeText(group.title) === normalizeText(sourceGroup.title)
      ))
      if (targetIndex < 0) {
        return [...groups, {
          ...sourceGroup,
          order: groupOrder,
          orderPath: createStaticOrderPath(groupOrder),
          items: [fallbackItem],
        }]
      }
      return groups.map((group, index) => (
        index === targetIndex
          ? { ...group, items: [...group.items, fallbackItem] }
          : group
      ))
    }

    function ensureProcessorAiShortcut(groups = []) {
      const source = menuGroups.find((group) => group.key === 'processor')
      const sourceItem = source?.items?.find((item) => normalizeText(item.name) === '加工方工作台')
      if (!sourceItem || !hasMenuItemAccess(sourceItem) || !hasExactRole(sourceItem.exactRoles || [])) return groups
      const sourceIndex = menuGroups.findIndex((group) => group.key === 'processor')
      const groupOrder = getMenuGroupDisplayOrder(source, sourceIndex)
      const itemIndex = source.items.findIndex((item) => normalizeText(item.name) === '加工方工作台')
      const targetIndex = groups.findIndex((group) => group.key === 'processor' || normalizeText(group.title) === '委外管理')
      const targetGroup = targetIndex >= 0
        ? groups[targetIndex]
        : {
            key: source.key,
            title: source.title,
            order: groupOrder,
            orderPath: createStaticOrderPath(groupOrder),
            items: [],
          }
      if (targetGroup.items.some((item) => normalizeText(item.name) === '加工方工作台')) return groups
      const nextItem = {
        ...sourceItem,
        sourceGroupKey: source.key,
        sourceGroupTitle: source.title,
        orderPath: createStaticOrderPath(groupOrder, itemIndex >= 0 ? itemIndex : targetGroup.items.length),
        parentOrderPath: [],
      }
      const nextGroup = {
        ...targetGroup,
        items: [...targetGroup.items, nextItem].sort((a, b) => compareOrderPath(a.orderPath, b.orderPath)),
      }
      nextGroup.displayItems = createDisplayItems(nextGroup)
      if (targetIndex < 0) return [...groups, nextGroup]
      return groups.map((group, index) => (index === targetIndex ? nextGroup : group))
    }

    function ensureReconcileGroup(groups = []) {
      const source = menuGroups.find((group) => group.key === 'reconcile')
      if (!source?.items?.length) return groups
      const withoutReconcile = groups.filter((group) => group.key !== 'reconcile' && normalizeText(group.title) !== '对账管理')
      const staticGroupIndex = getMenuGroupDisplayOrder(source, menuGroups.findIndex((group) => group.key === 'reconcile'))
      const group = {
        ...source,
        order: Number.MAX_SAFE_INTEGER,
        orderPath: createStaticOrderPath(Number.MAX_SAFE_INTEGER),
        items: source.items.map((item, itemIndex) => ({
          ...item,
          sourceGroupKey: source.key,
          sourceGroupTitle: source.title,
          orderPath: createStaticOrderPath(staticGroupIndex, itemIndex),
          parentOrderPath: [],
        })),
      }
      return [...withoutReconcile, {
        ...group,
        displayItems: createDisplayItems(group),
      }]
    }

    const groupedMenus = computed(() => {
      roleKeys.value
      permissionKeys.value
      routerMenusLoaded.value
      navigationCatalogLoaded.value
      menuLoadedSuccessfully.value
      todoPendingCount.value
      unreadMessageCount.value
      applicationCount.value
      if (!menuLoadedSuccessfully.value) return []
      if (navigationCatalogLoaded.value && navigationCatalog.value.length > 0) {
        return ensureProcessorRejectReasonItem(buildCatalogGroups())
          .map(filterVisibleItems)
          .map(withMenuBadges)
          .map((group) => ({ ...group, displayItems: createDisplayItems(group) }))
          .filter((group) => group.items.length > 0)
      }
      if (!toArray(routerMenus.value).length) return []
      const groups = ensureProcessorRejectReasonItem(buildBackendGroups())
        .map(filterVisibleItems)
        .map(withMenuBadges)
        .filter((group) => group.items.length > 0)
      return groups
    })

    const visibleGroupKeys = computed(() => groupedMenus.value.map((group) => group.key))

    async function checkAuth() {
      const canAccess = await authGuard()
      if (!canAccess) return
    }

    function handlePressCollectionModeChange(mode) {
      pressCollectionMode.value = mode === 'alarm' ? 'alarm' : 'mold'
    }

    async function loadRouterMenus() {
      menuLoading.value = true
      menuError.value = ''
      menuLoadedSuccessfully.value = false
      try {
        const [routerResult, catalogResult] = await Promise.allSettled([
          userApi.getRouters(),
          menuApi.navigationCatalog(),
        ])
        const routerSucceeded = routerResult.status === 'fulfilled'
        const catalogSucceeded = catalogResult.status === 'fulfilled' && Number(catalogResult.value?.code ?? 200) === 200
        if (routerResult.status === 'fulfilled') {
          routerMenus.value = toArray(routerResult.value?.data)
          setWarehouseInventoryRoutes(routerMenus.value)
        } else {
          console.error('Load router menus failed:', routerResult.reason)
          routerMenus.value = []
          setWarehouseInventoryRoutes([])
        }
        if (catalogResult.status === 'fulfilled' && Number(catalogResult.value?.code ?? 200) === 200) {
          navigationCatalog.value = navigationCatalogItems(catalogResult.value)
        } else {
          console.error('Load navigation catalog failed:', catalogResult.reason || catalogResult.value?.message)
          navigationCatalog.value = []
        }
        if (!routerSucceeded && !catalogSucceeded) {
          throw new Error('网络请求失败')
        }
        menuLoadedSuccessfully.value = true
      } catch (error) {
        console.error('Load navigation menus failed:', error)
        routerMenus.value = []
        navigationCatalog.value = []
        menuLoadedSuccessfully.value = false
        menuError.value = '网络请求失败'
        setWarehouseInventoryRoutes([])
      } finally {
        menuLoading.value = false
        routerMenusLoaded.value = true
        navigationCatalogLoaded.value = true
        syncExpandedMenuGroups()
      }
    }

    async function loadTodoPendingCount() {
      if (!hasAnyPermission(['workflow:todo:list', 'workflow:myTodo:list', 'workflow:list', 'workflow:process:query'])) {
        todoPendingCount.value = 0
        return
      }
      try {
        const response = await workflowTodoApi.list({ pageNum: 1, pageSize: 1 })
        const rows = toArray(response?.rows || response?.data?.rows || response?.data?.list || response?.data)
        todoPendingCount.value = Number(response?.total ?? response?.data?.total ?? response?.data?.count ?? rows.length) || 0
      } catch (error) {
        todoPendingCount.value = 0
      }
    }

    async function loadUnreadMessageCount() {
      if (!hasAnyPermission(['system:message:list', 'system:message:query', 'system:notice:list', 'workflow:list'])) {
        unreadMessageCount.value = 0
        return
      }
      try {
        const response = await messageApi.list({ pageNum: 1, pageSize: 1, readStatus: 'unread' })
        const rows = toArray(response?.rows || response?.data?.rows || response?.data?.list || response?.data)
        unreadMessageCount.value = Number(response?.total ?? response?.data?.total ?? response?.data?.count ?? rows.length) || 0
      } catch (error) {
        unreadMessageCount.value = 0
      }
    }

    async function loadApplicationCount() {
      if (!hasAnyPermission(['workflow:application:list', 'workflow:myApplication:list', 'workflow:list', 'workflow:process:query'])) {
        applicationCount.value = 0
        return
      }
      try {
        const response = await workflowApplicationApi.list({ pageNum: 1, pageSize: 1, status: 'pending' })
        const rows = toArray(response?.rows || response?.data?.rows || response?.data?.list || response?.data)
        applicationCount.value = Number(response?.total ?? response?.data?.total ?? response?.data?.count ?? rows.length) || 0
      } catch (error) {
        applicationCount.value = 0
      }
    }

    function loadHomeBadgeCounts() {
      if (homeBadgeCountPromise) return homeBadgeCountPromise
      homeBadgeCountPromise = Promise.allSettled([
        loadTodoPendingCount(),
        loadUnreadMessageCount(),
        loadApplicationCount(),
      ]).finally(() => {
        homeBadgeCountPromise = null
      })
      return homeBadgeCountPromise
    }

    function navigateTo(path) {
      const target = ensureRoleScopedReconcilePath(path)
      if (!target) {
        toast.warning('该菜单暂未适配移动端页面')
        return
      }
      navigateToWithSubpackagePreload(target)
    }

    function consumePendingAiLandingTarget() {
      if (pendingAiLandingOpening) return
      let pendingTarget = ''
      try {
        pendingTarget = normalizeText(uni.getStorageSync(AI_LANDING_STACK_TARGET_KEY))
      } catch (error) {
        pendingTarget = ''
      }
      if (!pendingTarget) return

      const target = ensureRegisteredPath(pendingTarget)
      if (!target || !isAiLandingPage(target)) {
        try {
          uni.removeStorageSync(AI_LANDING_STACK_TARGET_KEY)
        } catch (error) {}
        return
      }

      pendingAiLandingOpening = true
      try {
        uni.removeStorageSync(AI_LANDING_STACK_TARGET_KEY)
      } catch (error) {}
      setTimeout(() => {
        navigateToWithSubpackagePreload(target, {
          complete: () => {
            pendingAiLandingOpening = false
          },
        })
      }, 0)
    }

    function openMenuDrawer() {
      syncExpandedMenuGroups()
      drawerVisible.value = true
    }

    function reloadMenuDrawer() {
      loadRouterMenus()
    }

    function closeMenuDrawer() {
      drawerVisible.value = false
    }

    function navigateFromDrawer(path) {
      closeMenuDrawer()
      navigateTo(path)
    }

    function navigateFromDrawerItem(item = {}) {
      if (item.disabled) {
        toast.warning(item.badgeText || '该功能建设中')
        return
      }
      const itemRoleSource = normalizeText(JSON.stringify(item))
      const isMoldManagerConversation = itemRoleSource.includes('mold_manager')
        || itemRoleSource.includes('模具董事长')
        || normalizeText(item.name).includes('模具董事长')
        || normalizeText(item.sourceRoutePath).includes('mold_manager')
        || normalizeText(item.path).includes('roleResident=mold_manager')
      const path = isMoldManagerConversation
        && !normalizeText(item.path).includes('/pages/design/moldManagerAiConversation/index')
        ? '/pages/design/moldManagerAiConversation/index'
        : item.path
      if (normalizeText(path).includes('/pages/design/moldManagerAiConversation/index')) {
        uni.setStorageSync('manager_ai_role_resident', 'mold_manager')
      } else if (normalizeText(path).includes('/pages/design/managerAiConversation/index')) {
        uni.setStorageSync(
          'manager_ai_role_resident',
          'design_manager'
        )
      }
      navigateFromDrawer(path)
    }

    function isMenuGroupExpanded(groupKey) {
      return expandedMenuGroups.value.includes(groupKey)
    }

    function isMenuParentExpanded(parentKey) {
      return expandedMenuParents.value.includes(parentKey)
    }

    function toggleMenuGroup(groupKey) {
      if (isMenuGroupExpanded(groupKey)) {
        expandedMenuGroups.value = []
        return
      }
      expandedMenuGroups.value = [groupKey]
    }

    function toggleMenuParent(parentKey) {
      if (isMenuParentExpanded(parentKey)) {
        expandedMenuParents.value = expandedMenuParents.value.filter((key) => key !== parentKey)
        return
      }
      expandedMenuParents.value = [...expandedMenuParents.value, parentKey]
    }

    function syncExpandedMenuGroups() {
      const keys = visibleGroupKeys.value
      const current = expandedMenuGroups.value.filter((key) => keys.includes(key))
      expandedMenuGroups.value = current.length ? [current[0]] : keys.slice(0, 1)
      const parentKeys = groupedMenus.value.flatMap((group) => (group.displayItems || [])
        .filter((item) => item.type === 'parent')
        .map((item) => item.key))
      expandedMenuParents.value = expandedMenuParents.value.filter((key) => parentKeys.includes(key))
    }

    function updateStatusBarHeight() {
      try {
        const info = uni.getSystemInfoSync()
        statusBarHeight.value = Number(info.statusBarHeight || 0)
      } catch (error) {
        statusBarHeight.value = 0
      }
    }

    onMounted(() => {
      uni.$on('pressCollectionModeChange', handlePressCollectionModeChange)
      updateStatusBarHeight()
      checkAuth()
      loadRouterMenus()
      loadHomeBadgeCounts()
      preloadSubpackageForPath('/pages/purchase/managerAiConversation/index')
      consumePendingAiLandingTarget()
    })

    onUnmounted(() => {
      uni.$off('pressCollectionModeChange', handlePressCollectionModeChange)
    })

    onShow(() => {
      updateStatusBarHeight()
      hideNativeTabBarSafely()
      loadHomeBadgeCounts()
      consumePendingAiLandingTarget()
    })

    return {
      groupedMenus,
      menuLoading,
      menuError,
      reloadMenuDrawer,
      navigateTo,
      navigateFromDrawer,
      navigateFromDrawerItem,
      openMenuDrawer,
      closeMenuDrawer,
      isMenuGroupExpanded,
      isMenuParentExpanded,
      toggleMenuGroup,
      toggleMenuParent,
      drawerVisible,
      isPressCollectionHome,
      pressCollectionMode,
      roleLabel,
      topBarStyle,
      indexPageStyle,
      sideDrawerStyle,
    }
  },
}
</script>

<style scoped>
.index-layout { min-height: 100vh; background:#f4f7fb; }
.top-bar { position:fixed; left:0; right:0; top:0; z-index:40; height:44px; padding:0 8px; padding-top:env(safe-area-inset-top); background:#f8f8f8; border-bottom:0; display:flex; align-items:center; box-sizing:content-box; }
.menu-trigger { width:44px; height:44px; margin:0; padding:0; border:0; border-radius:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.drawer-close { width:36px; height:36px; margin:0; padding:0; border:0; border-radius:10px; background:#f8fafc; display:flex; align-items:center; justify-content:center; }
.top-title { flex:1; min-width:0; display:flex; flex-direction:column; align-items:center; justify-content:center; }
.top-title text:first-child { color:#000; font-size:18px; font-weight:600; line-height:44px; }
.top-title text:last-child { display:none; }
.top-spacer { width:44px; height:44px; }
.index-page { position:fixed; left:0; right:0; top:calc(44px + env(safe-area-inset-top)); bottom:calc(118rpx + env(safe-area-inset-bottom)); width:100%; box-sizing:border-box; background:#f4f7fb; overflow:hidden; }
.press-index-page { overflow-y:auto; -webkit-overflow-scrolling:touch; background:#f4f7fb; }
.index-page :deep(.page.embedded) { height:100%; min-height:0; }
.index-page :deep(.page.embedded .bottom-space) { height:24rpx; }
.count-badge { flex-shrink:0; min-width:38rpx; height:30rpx; margin-left:10rpx; padding:0 10rpx; border-radius:999rpx; background:#2f7df6; color:#fff; font-size:19rpx; line-height:30rpx; font-weight:900; text-align:center; box-sizing:border-box; }
.drawer-mask { position:fixed; left:0; right:0; top:0; bottom:0; z-index:990; background:rgba(15,23,42,.5); }
.side-drawer { position:fixed; left:0; top:0; bottom:0; z-index:1000; width:650rpx; max-width:88vw; padding-top:env(safe-area-inset-top); background:#ffffff; box-shadow:none; transform:translateX(-110%); transition:transform .22s ease, box-shadow .22s ease; display:flex; flex-direction:column; box-sizing:border-box; }
.side-drawer.open { transform:translateX(0); box-shadow:28rpx 0 56rpx rgba(15,23,42,.22); }
.drawer-head { padding:28rpx 22rpx 24rpx; border-bottom:2rpx solid #eef2f7; background:#fff; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.drawer-brand { flex:1; min-width:0; display:flex; align-items:center; }
.drawer-logo { width:68rpx; height:68rpx; margin-right:16rpx; border-radius:18rpx; background:#fff; display:flex; align-items:center; justify-content:center; box-shadow:0 10rpx 22rpx rgba(15,23,42,.1); flex-shrink:0; overflow:hidden; }
.drawer-logo image { width:100%; height:100%; display:block; }
.drawer-brand-text { min-width:0; }
.drawer-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.25; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawer-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawer-scroll { flex:1; min-height:0; padding:16rpx 14rpx 28rpx; background:#f8fafc; box-sizing:border-box; }
.drawer-state { min-height:46vh; padding:32rpx 24rpx; color:#64748b; font-size:24rpx; line-height:1.4; text-align:center; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18rpx; box-sizing:border-box; }
.drawer-state.error { color:#ef4444; }
.drawer-state button { height:60rpx; min-height:60rpx; margin:2rpx 0 0; padding:0 32rpx; border:2rpx solid #bfdbfe; border-radius:14rpx; background:#eff6ff; color:#2563eb; font-size:24rpx; font-weight:900; line-height:56rpx; }
.drawer-error-icon { width:50rpx; height:50rpx; border-radius:50%; background:#fef2f2; display:flex; align-items:center; justify-content:center; }
.drawer-loading-icon { width:42rpx; height:42rpx; border:5rpx solid #dbeafe; border-top-color:#2563eb; border-radius:50%; animation:drawerSpin .85s linear infinite; box-sizing:border-box; }
@keyframes drawerSpin { to { transform:rotate(360deg); } }
.drawer-empty { margin-top:18rpx; padding:54rpx 24rpx; border:2rpx dashed #cbd5e1; border-radius:18rpx; background:#fff; color:#64748b; font-size:25rpx; text-align:center; }
.drawer-group { margin-bottom:10rpx; overflow:hidden; border-radius:18rpx; background:#fff; border:2rpx solid transparent; }
.drawer-standalone-item { min-height:84rpx; margin-bottom:10rpx; padding:0 24rpx 0 14rpx; border-radius:18rpx; background:#fff; display:flex; align-items:center; box-sizing:border-box; }
.drawer-standalone-item:active { background:#f1f7ff; }
.drawer-standalone-icon { width:48rpx; height:48rpx; margin-right:14rpx; border-radius:14rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.drawer-standalone-icon text { font-size:23rpx; font-weight:900; }
.drawer-standalone-name { flex:1; min-width:0; color:#1e293b; font-size:26rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawer-group.expanded { border-color:#dbeafe; box-shadow:0 10rpx 22rpx rgba(37,99,235,.06); }
.drawer-group-head { min-height:84rpx; padding:0 14rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.drawer-group.expanded .drawer-group-head { background:#f8fbff; }
.drawer-group-head:active { background:#f1f7ff; }
.drawer-group-icon { width:48rpx; height:48rpx; margin-right:14rpx; border-radius:14rpx; background:#f1f5f9; color:#64748b; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.drawer-group.expanded .drawer-group-icon { background:#2563eb; color:#fff; }
.drawer-group-icon text { font-size:23rpx; font-weight:900; }
.drawer-group-title { flex:1; min-width:0; display:flex; align-items:center; }
.drawer-group-title text:first-child { color:#1e293b; font-size:26rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawer-group-meta { margin-left:12rpx; display:flex; align-items:center; flex-shrink:0; }
.drawer-group-meta text { height:34rpx; margin-right:8rpx; padding:0 12rpx; border-radius:999rpx; background:#f1f5f9; color:#64748b; font-size:19rpx; line-height:34rpx; font-weight:900; }
.drawer-group-body { max-height:0; opacity:0; overflow:hidden; padding:0 10rpx 0 78rpx; background:#fff; transform:translateY(-6rpx); transition:max-height .26s ease, opacity .18s ease, padding-top .2s ease, padding-bottom .2s ease, transform .24s ease; position:relative; }
.drawer-group-body::before { content:''; position:absolute; left:48rpx; top:8rpx; bottom:14rpx; width:2rpx; background:#dbeafe; }
.drawer-group-body.expanded { max-height:4200rpx; opacity:1; padding-top:4rpx; padding-bottom:12rpx; transform:translateY(0); }
.drawer-item { min-height:68rpx; padding:8rpx 10rpx; border-radius:14rpx; display:flex; align-items:center; box-sizing:border-box; position:relative; }
.drawer-item + .drawer-item { margin-top:2rpx; }
.drawer-item:active { background:#f1f7ff; }
.drawer-item.disabled { opacity:.68; }
.drawer-item.disabled:active { background:transparent; }
.drawer-item.nested { margin-left:28rpx; padding-left:10rpx; }
.drawer-parent-item { min-height:68rpx; padding:8rpx 10rpx; border-radius:14rpx; display:flex; align-items:center; box-sizing:border-box; position:relative; }
.drawer-parent-item.disabled { opacity:.68; }
.drawer-parent-item:active { background:#f1f7ff; }
.drawer-parent-icon { width:44rpx; height:44rpx; margin-right:12rpx; border-radius:12rpx; background:#f1f7ff; color:#2563eb; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.drawer-parent-icon text { font-size:21rpx; font-weight:900; }
.drawer-item-icon { position:relative; width:44rpx; height:44rpx; margin-right:12rpx; border-radius:12rpx; display:flex; align-items:center; justify-content:center; flex-shrink:0; }
.drawer-item-icon text:first-child { font-size:21rpx; font-weight:900; }
.drawer-item-main { flex:1; min-width:0; display:flex; align-items:center; }
.drawer-item-name { min-width:0; color:#334155; font-size:24rpx; font-weight:800; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.drawer-item-badge { flex-shrink:0; min-width:36rpx; height:28rpx; margin-left:10rpx; padding:0 8rpx; border-radius:999rpx; background:#ff4d4f; color:#fff; font-size:18rpx; line-height:28rpx; font-weight:900; text-align:center; box-sizing:border-box; }
button::after { border:none; }

</style>
