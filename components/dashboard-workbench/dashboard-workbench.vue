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
              <text v-if="item.sideBottom" class="kpi-side-detail">{{ item.sideBottom }}</text>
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
            <text class="sheet-subtitle">请选择要添加到快捷入口的菜单项</text>
          </view>
          <uni-icons type="closeempty" size="24" color="#64748b" @click="cancelQuickConfig" />
        </view>
        <view class="quick-config-hint">
          <text>只能选择当前账号有权限且支持移动端打开的入口</text>
          <text>{{ draftQuickKeys.length }} 项已选</text>
        </view>
        <scroll-view scroll-y class="quick-config-scroll" :show-scrollbar="true">
          <view class="quick-config">
            <view v-for="group in quickConfigGroups" :key="group.key" class="config-group">
              <view class="config-group-head" @click="toggleQuickGroup(group)">
                <view class="config-group-title">
                  <uni-icons type="bottom" size="14" color="#94a3b8" />
                  <uni-icons :type="quickGroupCheckIcon(group)" size="18" color="#2563eb" />
                  <text>{{ group.label }}</text>
                </view>
                <text>{{ selectedQuickCount(group) }}/{{ group.entries.length }}</text>
              </view>
              <template v-for="node in group.children" :key="node.key">
                <view
                  v-if="node.children?.length"
                  class="config-branch-row level-1"
                  @click="toggleQuickGroup(node)"
                >
                  <view class="config-group-title">
                    <uni-icons type="bottom" size="13" color="#94a3b8" />
                    <uni-icons :type="quickGroupCheckIcon(node)" size="17" color="#2563eb" />
                    <text>{{ node.label }}</text>
                  </view>
                  <text>{{ selectedQuickCount(node) }}/{{ node.entries.length }}</text>
                </view>
                <view
                  v-else
                  :class="['config-row', 'config-leaf-row', 'level-1', draftQuickKeys.includes(node.key) ? 'checked' : '', node.disabled ? 'disabled' : '']"
                  @click="!node.disabled && toggleDraftQuick(node.key)"
                >
                  <view class="quick-icon" :style="{ backgroundColor: node.bg, color: node.color }">
                    <text>{{ node.icon }}</text>
                  </view>
                  <view class="config-main">
                    <text>{{ node.label }}</text>
                    <text>{{ node.desc }}</text>
                  </view>
                  <uni-icons :type="draftQuickKeys.includes(node.key) ? 'checkbox-filled' : 'circle'" size="22" :color="node.disabled ? '#cbd5e1' : '#2563eb'" />
                </view>
                <template v-for="child in node.children || []" :key="child.key">
                  <view
                    v-if="child.children?.length"
                    class="config-branch-row level-2"
                    @click="toggleQuickGroup(child)"
                  >
                    <view class="config-group-title">
                      <uni-icons type="bottom" size="13" color="#94a3b8" />
                      <uni-icons :type="quickGroupCheckIcon(child)" size="17" color="#2563eb" />
                      <text>{{ child.label }}</text>
                    </view>
                    <text>{{ selectedQuickCount(child) }}/{{ child.entries.length }}</text>
                  </view>
                  <view
                    v-else
                    :class="['config-row', 'config-leaf-row', 'level-2', draftQuickKeys.includes(child.key) ? 'checked' : '', child.disabled ? 'disabled' : '']"
                    @click="!child.disabled && toggleDraftQuick(child.key)"
                  >
                    <view class="quick-icon" :style="{ backgroundColor: child.bg, color: child.color }">
                      <text>{{ child.icon }}</text>
                    </view>
                    <view class="config-main">
                      <text>{{ child.label }}</text>
                      <text>{{ child.desc }}</text>
                    </view>
                    <uni-icons :type="draftQuickKeys.includes(child.key) ? 'checkbox-filled' : 'circle'" size="22" :color="child.disabled ? '#cbd5e1' : '#2563eb'" />
                  </view>
                  <view
                    v-for="leaf in child.children || []"
                    :key="leaf.key"
                    :class="['config-row', 'config-leaf-row', 'level-3', draftQuickKeys.includes(leaf.key) ? 'checked' : '', leaf.disabled ? 'disabled' : '']"
                    @click="!leaf.disabled && toggleDraftQuick(leaf.key)"
                  >
                    <view class="quick-icon" :style="{ backgroundColor: leaf.bg, color: leaf.color }">
                      <text>{{ leaf.icon }}</text>
                    </view>
                    <view class="config-main">
                      <text>{{ leaf.label }}</text>
                      <text>{{ leaf.desc }}</text>
                    </view>
                    <uni-icons :type="draftQuickKeys.includes(leaf.key) ? 'checkbox-filled' : 'circle'" size="22" :color="leaf.disabled ? '#cbd5e1' : '#2563eb'" />
                  </view>
                </template>
              </template>
            </view>
          </view>
        </scroll-view>
        <view class="quick-config-actions">
          <button class="btn ghost" @click="cancelQuickConfig">取消</button>
          <button class="btn primary" @click="saveQuickConfig">保存</button>
        </view>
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
import { onReady, onShow, onUnload } from '@dcloudio/uni-app'
import ZPaging from '../../uni_modules/z-paging/components/z-paging/z-paging.vue'
import { dashboardWorkbenchApi } from './api/dashboard/workbench'
import { designOrderApi } from './api/design/order'
import { exceptionApi } from './api/quality/exception'
import { userApi } from '../../api/system/user'
import { authGuard, hasAnyPermission, hasAnyRole } from '../../router/guard'
import { useToast } from '../../hooks/useToast'
import { useUserStore } from '../../store/user'
import { BASE_URL } from '../../constants/app'
import { resolveUserPermissionKeys, resolveUserRoleKeys } from '../../utils/userRole'
import { buildScanReportUrl, parseDrawingQr } from '../../utils/drawingQr'
import {
  navigateToWithSubpackagePreload,
  preloadSubpackageForPath,
} from '../../utils/subpackageNavigation'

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
const designOrderRows = ref([])
const designRepairRows = ref([])
const sidebarQuickTree = ref([])
const periodType = ref('today')
const activeActionMode = ref('todo')
const activeTodoTab = ref('all')
const initialized = ref(false)
const currentTime = ref(new Date())
const selectedQuickKeys = ref(loadQuickKeys())
const draftQuickKeys = ref([])
const activeTodo = ref(null)
const processing = ref(false)
const loading = ref(false)
const processForm = ref({ action: 'approve', comment: '' })

let clockTimer = null

const periodOptions = [
  { label: '今天', value: 'today' },
  { label: '昨天', value: 'yesterday' },
  { label: '本周', value: 'week' },
  { label: '本月', value: 'month' },
  { label: '近7天', value: '7days' },
  { label: '近30天', value: '30days' },
]

const processActions = [
  { text: '通过', value: 'approve' },
  { text: '驳回', value: 'reject' },
]

function resolveAssetUrl(value) {
  const path = String(value || '').trim()
  if (!path || /^(?:https?:|data:|blob:|wxfile:)/i.test(path)) return path
  return `${String(BASE_URL || '').replace(/\/$/, '')}/${path.replace(/^\/+/, '')}`
}

const userInfo = computed(() => userStore.userInfo.value || {})
const displayName = computed(() => userInfo.value.nickName || userInfo.value.nickname || userInfo.value.userName || userInfo.value.username || '平台用户')
const deptName = computed(() => userInfo.value.deptName || userInfo.value.dept?.deptName || '')
const avatarUrl = computed(() => resolveAssetUrl(userInfo.value.avatar))
const permissionKeys = computed(() => resolveUserPermissionKeys(userInfo.value))
const roleKeys = computed(() => resolveUserRoleKeys(userInfo.value))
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
const visibleTodoRows = computed(() => allTodoRows.value)
const relevantTodoCount = computed(() => visibleTodoRows.value.length)
const actionCenterSubtitle = computed(() => activeActionMode.value === 'todo' ? '集中处理审批、生产、采购与排产事项' : '查看近期消息和业务动态')
const todayFocusText = computed(() => {
  if (relevantTodoCount.value > 0) return `今日重点：${relevantTodoCount.value} 项待处理`
  return '今日重点：暂无高优先级待办'
})
const activeModeIndex = computed(() => activeActionMode.value === 'todo' ? 0 : 1)
const actionModeLabels = computed(() => [`待办(${visibleTodoRows.value.length})`, `动态(${activityRows.value.length})`])

const defaultQuickSource = [
  { key: 'workOrder', group: 'production', label: '工单管理', desc: '生产工单任务', icon: '单', bg: '#eef4ff', color: '#2563eb', path: '/pages/production/workOrder/index', permissions: ['production:workOrder:list'] },
  { key: 'visualScreen', group: 'production', label: '运营看板', desc: '工单运营数据', icon: '看', bg: '#ecfeff', color: '#0891b2', path: '/pages/production/visualScreen/index', permissions: ['production:visualScreen:list'] },
  { key: 'preplan', group: 'production', label: '预排产工单', desc: '查看预排结果', icon: '预', bg: '#f5f3ff', color: '#7c3aed', path: '/pages/production/preplanOrder/index', permissions: ['production:preplanOrder:list'] },
  { key: 'procedureReport', group: 'production', label: '报工工作台', desc: '报工工作台', icon: '序', bg: '#f0fdf4', color: '#16a34a', path: '/pages/work-report/quick', permissions: ['production:procedureWorkReport:list'] },
  { key: 'workReport', group: 'production', label: '工单报工', desc: '工单报工记录', icon: '报', bg: '#eef4ff', color: '#3a7afe', path: '/pages/work-order-report/index', permissions: ['production:workReport:list'] },
  { key: 'partStatus', group: 'production', label: '零件状态', desc: '多模具协同状态', icon: '追', bg: '#ecfeff', color: '#0891b2', path: '/pages/part-status/query/index', permissions: ['partStatus:query'] },
  { key: 'teamLeaderAiConversation', group: 'ai', label: '班组长工作台', desc: '班组长工作台', icon: '班', bg: '#fff7ed', color: '#ea580c', path: '/pages/production/teamLeaderAiConversation/index', permissions: ['ai:procurementConversation:productionLeader'], exactRoles: ['production_leader'] },
  { key: 'productionAiConversation', group: 'ai', label: '排产人员工作台', desc: '排产人员工作台', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/production/aiConversation/index', permissions: ['ai:procurementConversation:productionPlanner'], exactRoles: ['production_planner'] },
  { key: 'procurementAiConversation', group: 'ai', label: '采购人员工作台', desc: '采购人员工作台', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/purchase/aiConversation/index', permissions: ['ai:procurementConversation:purchaseUser'], exactRoles: ['purchase_user'] },
  { key: 'procurementManagerAiConversation', group: 'ai', label: '采购主管工作台', desc: '采购主管工作台', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/purchase/managerAiConversation/index', permissions: ['ai:procurementConversation:purchaseManager'], exactRoles: ['purchase_manager'] },
  { key: 'designAiConversation', group: 'ai', label: '设计员工作台', desc: '设计角色会话', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/design/aiConversation/index', permissions: ['ai:procurementConversation:designUser'], exactRoles: ['design_user'] },
  { key: 'designManagerAiConversation', group: 'ai', label: '设计主管工作台', desc: '设计主管角色会话', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/design/managerAiConversation/index', permissions: ['ai:procurementConversation:designManager'], exactRoles: ['design_manager'] },
  { key: 'warehouseAiConversation', group: 'ai', label: '仓库人员工作台', desc: '仓库人员工作台', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/warehouse/aiConversation/index', permissions: ['ai:procurementConversation:warehouseUser'], exactRoles: ['warehouse_user'] },
  { key: 'materialAiConversation', group: 'ai', label: '物料人员工作台', desc: '物料人员工作台', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/material/aiConversation/index', permissions: ['ai:procurementConversation:materialUser'], exactRoles: ['material_user'] },
  { key: 'financeAiConversation', group: 'ai', label: '财务人员工作台', desc: '财务人员工作台', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/finance/aiConversation/index', permissions: ['ai:procurementConversation:financeUser'], exactRoles: ['finance_user'] },
  { key: 'generalManagerAiConversation', group: 'ai', label: '董事长工作台', desc: '董事长工作台', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/generalManager/aiConversation/index', permissions: ['ai:procurementConversation:generalManager'], exactRoles: ['general_manager'] },
  { key: 'supplierAiConversation', group: 'ai', label: '供应商工作台', desc: '供应商工作台', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/supplier/residentAiConversation/index', permissions: ['ai:procurementConversation:supplier'], exactRoles: ['supplier'] },
  { key: 'processorAiConversation', group: 'ai', label: '加工方工作台', desc: '加工方工作台', icon: 'AI', bg: '#fff7ed', color: '#ea580c', path: '/pages/processor/aiConversation/index', permissions: ['ai:procurementConversation:processor'], exactRoles: ['processor'] },
  { key: 'message', group: 'workflow', label: '消息中心', desc: '审批和系统消息', icon: '消', bg: '#f5f3ff', color: '#7c3aed', path: '/pages/message/index', permissions: ['system:message:list'] },
  { key: 'application', group: 'workflow', label: '我的申请', desc: '流程申请记录', icon: '申', bg: '#f0fdf4', color: '#16a34a', path: '/pages/workflow/application/index', permissions: ['workflow:application:list'] },
  { key: 'todo', group: 'workflow', label: '我的待办', desc: '流程待办处理', icon: '待', bg: '#fff1f2', color: '#e11d48', path: '/pages/workflow/todo/index', permissions: ['workflow:todo:list'] },
  { key: 'purchaseRequest', group: 'purchase', label: '物料采购', desc: '采购申请处理', icon: '采', bg: '#fff7ed', color: '#ea580c', path: '/pages/purchase/request/index', permissions: ['purchase:request:list'] },
  { key: 'purchaseOrder', group: 'purchase', label: '采购订单', desc: '采购订单跟踪', icon: '订', bg: '#eef4ff', color: '#2563eb', path: '/pages/purchase/order/index', permissions: ['purchase:order:list'] },
  { key: 'approval', group: 'purchase', label: '采购审批', desc: '采购审批待处理', icon: '审', bg: '#fff1f2', color: '#e11d48', path: '/pages/purchase/approval/index', permissions: ['purchase:approval:list', 'purchase:approval:approve'] },
  { key: 'supplierDelivery', group: 'purchase', label: '供应商发货', desc: '发货与到货跟踪', icon: '发', bg: '#f0fdf4', color: '#16a34a', path: '/pages/purchase/supplierDelivery/index', permissions: ['purchase:supplierDelivery:list'] },
  { key: 'qualityInventory', group: 'quality', label: '库存质检', desc: '库存品质放行', icon: '库', bg: '#ecfeff', color: '#0891b2', path: '/pages/warehouse/inventory/index', permissions: ['warehouse:partInventory:list'] },
  { key: 'qualityExceptionCenter', group: 'quality', label: '异常中心', desc: '质量与生产异常', icon: '异', bg: '#fef2f2', color: '#dc2626', path: '/pages/exception/center/index', permissions: ['production:exception:list', 'entrust:exception:list', 'entrust:exception:our', 'exception:list'] },
  { key: 'qualityPartCheck', group: 'quality', label: '零件齐套', desc: '零件齐套检查', icon: '齐', bg: '#f5f3ff', color: '#7c3aed', path: '/pages/production/partCheck/index', permissions: ['part:check:list', 'production:partCheck:list'] },
  { key: 'qualityMaterialCheck', group: 'quality', label: '物料齐套', desc: '物料齐套检查', icon: '套', bg: '#f0fdf4', color: '#16a34a', path: '/pages/warehouse/materialCheck/index', permissions: ['material:check:list', 'warehouse:materialCheck:list'] },
  { key: 'designUploadHardware', group: 'design', label: '上传五金清单', desc: '五金清单导入', icon: '金', bg: '#eef4ff', color: '#2563eb', path: '/pages/design/upload/index?sheetType=hardware', permissions: ['design:upload:list', 'design:upload:parse', 'design:upload:import', 'design:upload:change'] },
  { key: 'designUploadSteel', group: 'design', label: '上传钢料清单', desc: '钢料清单导入', icon: '钢', bg: '#ecfeff', color: '#0891b2', path: '/pages/design/upload/index?sheetType=steel', permissions: ['design:upload:list', 'design:upload:parse', 'design:upload:import', 'design:upload:change'] },
  { key: 'designOrder', group: 'design', label: '设计订单', desc: '设计清单与审批', icon: '设', bg: '#f0fdf4', color: '#16a34a', path: '/pages/design/order/index', permissions: ['design:order:list'] },
  { key: 'designChange', group: 'design', label: '设变申请', desc: '设计变更处理', icon: '变', bg: '#ecfeff', color: '#0891b2', path: '/pages/exception/design-change/index', permissions: ['designChange:apply:list'] },
  { key: 'supplierOrder', group: 'supplier', label: '供应商订单', desc: '供应商接单处理', icon: '单', bg: '#eef4ff', color: '#2563eb', path: '/pages/supplier/order/index', permissions: ['supplier:purchaseOrder:list', 'supplier:order:list'] },
  { key: 'supplierDeliveryManage', group: 'supplier', label: '发货管理', desc: '供应商发货管理', icon: '发', bg: '#f0fdf4', color: '#16a34a', path: '/pages/supplier/delivery/index', permissions: ['supplier:delivery:list'] },
  { key: 'supplierDeliveryException', group: 'supplier', label: '发货异常', desc: '供应商异常处理', icon: '异', bg: '#fff1f2', color: '#e11d48', path: '/pages/supplier/deliveryException/index', permissions: ['supplier:delivery:list'] },
]

const quickConfigGroupMeta = [
  { key: 'production', label: '生产制造' },
  { key: 'ai', label: 'AI 管理' },
  { key: 'workflow', label: '流程消息' },
  { key: 'purchase', label: '采购管理' },
  { key: 'quality', label: '质量管理' },
  { key: 'design', label: '设计管理' },
  { key: 'supplier', label: '供应商协同' },
  { key: 'other', label: '其他入口' },
]

const quickRouteMappings = [
  routeMapping(['production/workorder', '/production/workorder', '生产工单'], '/pages/production/workOrder/index', '生产工单任务', ['production:workOrder:list'], '#eef4ff', '#2563eb'),
  routeMapping(['visualscreen', '运营看板'], '/pages/production/visualScreen/index', '工单运营数据', ['production:visualScreen:list'], '#ecfeff', '#0891b2'),
  routeMapping(['preplanorder', '预排产工单'], '/pages/production/preplanOrder/index', '查看预排结果', ['production:preplanOrder:list'], '#f5f3ff', '#7c3aed'),
  routeMapping(['procedureworkreport', 'workreportworkbench', '工序报工', '报工工作台'], '/pages/work-report/quick', '报工工作台', ['production:procedureWorkReport:list'], '#f0fdf4', '#16a34a'),
  routeMapping(['workorderreport', '工单报工'], '/pages/work-order-report/index', '工单报工记录', ['production:workReport:list'], '#eef4ff', '#3a7afe'),
  routeMapping(['part-status', 'partstatus', '零件状态', '多模具'], '/pages/part-status/query/index', '多模具协同状态', ['partStatus:query'], '#ecfeff', '#0891b2'),
  routeMapping(['workflow/todo', 'mytodo', '我的待办'], '/pages/workflow/todo/index', '流程待办处理', ['workflow:todo:list'], '#fff1f2', '#e11d48'),
  routeMapping(['workflow/application', 'myapplication', '我的申请'], '/pages/workflow/application/index', '流程申请记录', ['workflow:application:list'], '#f0fdf4', '#16a34a'),
  routeMapping(['message', 'approvalmessage', '消息中心'], '/pages/message/index', '审批和系统消息', ['system:message:list'], '#f5f3ff', '#7c3aed'),
  routeMapping(['purchase/request', '采购申请', '物料采购'], '/pages/purchase/request/index', '采购申请处理', ['purchase:request:list'], '#fff7ed', '#ea580c'),
  routeMapping(['purchase/order', '采购订单'], '/pages/purchase/order/index', '采购订单跟踪', ['purchase:order:list'], '#eef4ff', '#2563eb'),
  routeMapping(['purchase/approval', '采购审批'], '/pages/purchase/approval/index', '采购审批待处理', ['purchase:approval:list', 'purchase:approval:approve'], '#fff1f2', '#e11d48'),
  routeMapping(['purchase/supplierdelivery', '供应商发货'], '/pages/purchase/supplierDelivery/index', '发货与到货跟踪', ['purchase:supplierDelivery:list'], '#f0fdf4', '#16a34a'),
  routeMapping(['design/upload', '上传五金', '上传钢料', '设计上传'], '/pages/design/upload/index', '清单导入', ['design:upload:list', 'design:upload:parse', 'design:upload:import', 'design:upload:change'], '#eef4ff', '#2563eb'),
  routeMapping(['design/order', '设计订单'], '/pages/design/order/index', '设计清单与审批', ['design:order:list'], '#f0fdf4', '#16a34a'),
  routeMapping(['designchange', 'design-change', '设变申请'], '/pages/exception/design-change/index', '设计变更处理', ['designChange:apply:list'], '#ecfeff', '#0891b2'),
  routeMapping(['warehouse/partinventory', 'warehouse/inventory', '库存质检'], '/pages/warehouse/inventory/index', '库存品质放行', ['warehouse:partInventory:list'], '#ecfeff', '#0891b2'),
  routeMapping(['exception/center', 'exception-center', '异常中心'], '/pages/exception/center/index', '质量与生产异常', ['production:exception:list', 'entrust:exception:list', 'entrust:exception:our', 'exception:list'], '#fef2f2', '#dc2626'),
  routeMapping(['partcheck', '零件齐套'], '/pages/production/partCheck/index', '零件齐套检查', ['part:check:list', 'production:partCheck:list'], '#f5f3ff', '#7c3aed'),
  routeMapping(['materialcheck', '物料齐套'], '/pages/warehouse/materialCheck/index', '物料齐套检查', ['material:check:list', 'warehouse:materialCheck:list'], '#f0fdf4', '#16a34a'),
  routeMapping(['supplier/order', '供应商订单'], '/pages/supplier/order/index', '供应商接单处理', ['supplier:purchaseOrder:list', 'supplier:order:list'], '#eef4ff', '#2563eb'),
  routeMapping(['supplier/deliveryexception', '发货异常'], '/pages/supplier/deliveryException/index', '供应商异常处理', ['supplier:delivery:list'], '#fff1f2', '#e11d48'),
  routeMapping(['supplier/delivery', '发货管理'], '/pages/supplier/delivery/index', '供应商发货管理', ['supplier:delivery:list'], '#f0fdf4', '#16a34a'),
  routeMapping(['production-leader/aiconversation', 'productionleader', '班组长ai', '班组长对话'], '/pages/production/teamLeaderAiConversation/index', '班组长常驻助手', ['ai:procurementConversation:productionLeader'], '#fff7ed', '#ea580c', ['production_leader']),
  routeMapping(['production/aiconversation', '排产人员ai'], '/pages/production/aiConversation/index', '排产业务助手', ['ai:procurementConversation:productionPlanner'], '#fff7ed', '#ea580c', ['production_planner']),
  routeMapping(['purchase/manageraiconversation', '采购主管ai'], '/pages/purchase/managerAiConversation/index', '采购主管角色会话', ['ai:procurementConversation:purchaseManager'], '#fff7ed', '#ea580c', ['purchase_manager']),
  routeMapping(['purchase/aiconversation', '采购人员ai'], '/pages/purchase/aiConversation/index', '采购角色会话', ['ai:procurementConversation:purchaseUser'], '#fff7ed', '#ea580c', ['purchase_user']),
  routeMapping(['design/manageraiconversation', '设计主管ai'], '/pages/design/managerAiConversation/index', '设计主管角色会话', ['ai:procurementConversation:designManager'], '#fff7ed', '#ea580c', ['design_manager']),
  routeMapping(['design/aiconversation', '设计人员ai'], '/pages/design/aiConversation/index', '设计角色会话', ['ai:procurementConversation:designUser'], '#fff7ed', '#ea580c', ['design_user']),
  routeMapping(['material/aiconversation', '物料人员ai'], '/pages/material/aiConversation/index', '物料业务助手', ['ai:procurementConversation:materialUser'], '#fff7ed', '#ea580c', ['material_user']),
  routeMapping(['warehouse/aiconversation', '仓库人员ai'], '/pages/warehouse/aiConversation/index', '仓库角色会话', ['ai:procurementConversation:warehouseUser'], '#fff7ed', '#ea580c', ['warehouse_user']),
  routeMapping(['finance/aiconversation', '财务人员ai'], '/pages/finance/aiConversation/index', '财务角色会话', ['ai:procurementConversation:financeUser'], '#fff7ed', '#ea580c', ['finance_user']),
  routeMapping(['generalmanager/aiconversation', '总经理ai', '董事长ai'], '/pages/generalManager/aiConversation/index', '董事长工作台', ['ai:procurementConversation:generalManager'], '#fff7ed', '#2563eb', ['general_manager']),
  routeMapping(['supplier/residentaiconversation', '供应商ai'], '/pages/supplier/residentAiConversation/index', '供应商驻场助手', ['ai:procurementConversation:supplier'], '#fff7ed', '#ea580c', ['supplier']),
  routeMapping(['processor/aiconversation', '加工方ai', '加工商ai'], '/pages/processor/aiConversation/index', '加工方角色会话', ['ai:procurementConversation:processor'], '#fff7ed', '#ea580c', ['processor']),
]

const toolEntries = [
  { key: 'photo', label: '拍照', icon: 'camera', action: 'photo' },
  { key: 'contactSheet', label: '工程联络单', icon: 'compose', action: 'contactSheet' },
  { key: 'scan', label: '扫码', icon: 'scan', action: 'scan' },
  { key: 'message', label: '消息', icon: 'notification', path: '/pages/exception/index' },
  { key: 'approval', label: '审批', icon: 'checkbox', path: '/pages/purchase/approval/index' },
  { key: 'contactApproval', label: '联络单审批', icon: 'checkmarkempty', path: '/pages/exception/contact-approval/index' },
  { key: 'partStatus', label: '零件状态', icon: 'search', path: '/pages/part-status/query/index' },
  { key: 'preplan', label: '重置计算', icon: 'refresh', path: '/pages/scheduling/planning/preplan/index' },
  { key: 'calendar', label: '生产日历', icon: 'calendar', path: '/pages/scheduling/planning/gantt/index' },
  { key: 'profile', label: '我的', icon: 'person', path: '/pages/profile/index' },
]

const quickSource = computed(() => sidebarQuickLeaves.value.length ? sidebarQuickLeaves.value : defaultQuickSource)
function hasQuickItemAccess(item = {}) {
  if (!item.path || !hasAnyPermission(item.permissions || [])) return false
  const requiredRoles = toArray(item.exactRoles?.length ? item.exactRoles : item.accessRoles)
  return !requiredRoles.length || hasAnyRole(requiredRoles)
}

const visibleQuickSource = computed(() => quickSource.value.filter(hasQuickItemAccess))
const quickEntries = computed(() => {
  const selected = selectedQuickKeys.value.filter((key) => visibleQuickSource.value.some((item) => item.key === key))
  const keys = selected.length ? selected : visibleQuickSource.value.slice(0, 12).map((item) => item.key)
  return visibleQuickSource.value.filter((item) => keys.includes(item.key)).slice(0, 12)
})
const quickConfigGroups = computed(() => {
  if (sidebarQuickTree.value.length) return sidebarQuickTree.value
  const groupMap = new Map(quickConfigGroupMeta.map((group) => [group.key, { ...group, entries: [], children: [] }]))
  visibleQuickSource.value.forEach((entry) => {
    const groupKey = entry.group || 'other'
    const group = groupMap.get(groupKey) || groupMap.get('other')
    group.entries.push(entry)
    group.children.push(entry)
  })
  return Array.from(groupMap.values()).filter((group) => group.children.length > 0)
})
const sidebarQuickLeaves = computed(() => {
  const entries = []
  sidebarQuickTree.value.forEach((node) => collectQuickNodeEntries(node, entries))
  return entries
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
  const overview = dashboardOverview.value || {}
  const purchase = purchaseSummary.value || {}
  const workOrder = workOrderOverview.value?.data || workOrderOverview.value || {}
  const purchaseTodo = purchaseTodoCount(purchase)
  const totalOrders = firstNumber(overview.totalOrders, overview.orderTotal, workOrder.total, workOrder.totalCount, workOrder.orderTotal, visibleTodoRows.value.length)
  const finishedOrders = firstNumber(workOrder.finished, workOrder.finishedCount, workOrder.completed, workOrder.completedCount, workOrder.doneCount, 0)
  const runningOrders = firstNumber(workOrder.running, workOrder.runningCount, workOrder.processing, workOrder.processingCount, workOrder.inProgressCount, countByCategory('work_order'))
  const openedOrders = firstNumber(workOrder.started, workOrder.opened, workOrder.openCount, workOrder.startCount, 0)
  const closedOrders = firstNumber(workOrder.closed, workOrder.closedCount, workOrder.settledCount, 0)
  const riskCount = firstNumber(overview.riskOrders, overview.overdueOrders, workOrder.riskOrders, workOrder.overdueOrders, countByCategory('abnormal'))
  return [
    {
      key: 'schedule',
      label: '工单总数',
      value: numberText(totalOrders),
      foot: `待下工单 ${numberText(firstNumber(workOrder.pending, workOrder.pendingCount, workOrder.waitingCount, 0))} 单`,
      sideTop: '已完成',
      sideValue: `${numberText(finishedOrders)} 单`,
      sideBottom: `进行中 ${numberText(runningOrders)} 单`,
      tone: 'blue',
    },
    {
      key: 'workOrder',
      label: '进行中工单',
      value: numberText(runningOrders),
      foot: `已下工单 ${numberText(openedOrders)} 单`,
      sideTop: '已完成',
      sideValue: `${numberText(finishedOrders)} 单`,
      sideBottom: periodLabel.value,
      tone: 'green',
    },
    {
      key: 'completion',
      label: '工单完成率',
      value: percentText(firstNumber(workOrder.completionRate, workOrder.finishRate, workOrder.completedRate, 0)),
      foot: `已完成 ${numberText(finishedOrders)} 单`,
      sideTop: '已结工单',
      sideValue: `${numberText(closedOrders)} 单`,
      sideBottom: `工单总数 ${numberText(totalOrders)} 单`,
      tone: 'purple',
    },
    {
      key: 'cycle',
      label: '周期完工',
      value: numberText(firstNumber(workOrder.cycleFinished, workOrder.periodFinished, workOrder.periodDoneCount, 0)),
      foot: `开工 ${numberText(openedOrders)} 单`,
      sideTop: '产能达成率',
      sideValue: percentText(firstNumber(workOrder.capacityRate, workOrder.capacityAchieveRate, 0)),
      sideBottom: `已结工单 ${numberText(closedOrders)} 单`,
      tone: 'warning',
    },
    {
      key: 'material',
      label: '缺料零件',
      value: numberText(firstNumber(workOrder.shortageParts, workOrder.shortagePartCount, workOrder.materialShortageCount, purchase.shortageCount, purchaseTodo)),
      foot: `受阻 ${numberText(firstNumber(workOrder.blockedCount, workOrder.blockedOrders, purchaseTodo, 0))} 个`,
      sideTop: '齐套率',
      sideValue: percentText(firstNumber(workOrder.kitRate, workOrder.readyRate, workOrder.materialReadyRate, purchase.kitRate, 0)),
      sideBottom: `齐套零件 ${numberText(firstNumber(workOrder.readyParts, workOrder.kitPartCount, purchase.readyCount, 0))} 个`,
      tone: 'warning',
    },
    {
      key: 'exception',
      label: '异常工单',
      value: numberText(riskCount),
      foot: `待重排 ${numberText(firstNumber(workOrder.rescheduleCount, workOrder.replanCount, countByCategory('work_order'), 0))} 单`,
      sideTop: '未关闭异常',
      sideValue: numberText(firstNumber(workOrder.unclosedExceptionCount, workOrder.openExceptionCount, riskCount, 0)),
      sideBottom: `累计异常 ${numberText(firstNumber(workOrder.exceptionTotal, workOrder.abnormalTotal, riskCount, 0))} 单`,
      tone: 'danger',
    },
  ]
})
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
  { key: 'design', label: '设计审批', count: countByCategory('design'), mode: 'todo', tab: 'design' },
  { key: 'quality', label: '品质待检', count: countByCategory('quality'), mode: 'todo', tab: 'quality' },
  { key: 'supplier', label: '供应商待办', count: countByCategory('supplier'), mode: 'todo', tab: 'supplier' },
  { key: 'work_order', label: '工单排产', count: countByCategory('work_order'), mode: 'todo', tab: 'work_order' },
  { key: 'abnormal', label: '异常处理', count: countByCategory('abnormal'), mode: 'todo', tab: 'abnormal' },
  { key: 'activity', label: '近期动态', count: activityRows.value.length, mode: 'activity', tab: 'all' },
].filter((item) => item.count > 0 || ['all', 'activity'].includes(item.key)))

function initializeWorkbench() {
  authGuard()
  startClock()
  if (!initialized.value) {
    initialized.value = true
    nextTick(requestWorkbench)
  }
}

onReady(() => {
  if (props.embedded) return
  initializeWorkbench()
})

onShow(() => {
  if (props.embedded) return
  initializeWorkbench()
})

onMounted(() => {
  preloadSubpackageForPath('/pages/purchase/managerAiConversation/index')
  initializeWorkbench()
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
    const [workflowRes, purchaseRes, purchaseSplitRes, workOrderRes, messageRes, designOrderRes, designRepairRes, routerRes] = await Promise.all([
      dashboardWorkbenchApi.workflowTodos({ pageNum: 1, pageSize: 50 }),
      canViewPurchaseWorkbench.value ? dashboardWorkbenchApi.purchaseSummary() : Promise.resolve(null),
      canViewPurchaseWorkbench.value ? dashboardWorkbenchApi.purchaseSplitRows() : Promise.resolve(null),
      canViewWorkOrderOverview.value ? dashboardWorkbenchApi.workOrderOverview({ period_type: periodType.value }) : Promise.resolve(null),
      dashboardWorkbenchApi.systemMessages({ pageNum: 1, pageSize: 20 }),
      showDesignWorkbench.value && canViewDesignOrder.value ? designOrderApi.list({ pageNum: 1, pageSize: 80 }) : Promise.resolve(null),
      showDesignWorkbench.value && canViewDesignRepairException.value
        ? exceptionApi.list({ type: 'mold_repair_modify', sourceType: 'design', activeOnly: 1, limit: 80 }).catch((error) => ({ code: 500, message: error?.message, rows: [] }))
        : Promise.resolve(null),
      sidebarQuickTree.value.length ? Promise.resolve(null) : userApi.getRouters().catch(() => null),
    ])

    purchaseSummary.value = purchaseRes ? unwrapData(purchaseRes) : {}
    workOrderOverview.value = workOrderRes ? unwrapData(workOrderRes) : {}
    designOrderRows.value = designOrderRes ? extractRows(designOrderRes).map(normalizeDesignOrderRow) : []
    designRepairRows.value = designRepairRes ? extractRows(designRepairRes).map(normalizeDesignRepairRow) : []
    dashboardOverview.value = buildOverviewFromWorkOrder(workOrderOverview.value)
    if (routerRes) {
      sidebarQuickTree.value = buildQuickMenuTree(extractRouterRows(routerRes))
    }

    const workflowRows = extractRows(workflowRes)
    const purchaseSplitRows = purchaseSplitRes ? extractRows(purchaseSplitRes) : []
    const workOrderRows = workOrderRes ? extractWorkOrderTodos(workOrderRes) : []
    const splitPurchaseRows = buildPurchaseSplitTodos(purchaseSplitRows)
    const purchaseRows = [
      ...splitPurchaseRows,
      ...(purchaseRes
        ? buildPurchaseTodos(purchaseSummary.value).filter((row) => (
          !['splitItems', 'decisionItems', 'pricingItems'].includes(row.purchaseGroup)
        ))
        : []),
    ]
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

  } catch (error) {
    updateDisplayRows()
    return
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

function unwrapData(response = {}) {
  if (response.data && typeof response.data === 'object') return response.data
  return response
}

function buildOverviewFromWorkOrder(source = {}) {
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
  const data = unwrapData(response)
  if (Array.isArray(data)) return data
  if (Array.isArray(data.rows)) return data.rows
  if (Array.isArray(data.results)) return data.results
  if (Array.isArray(data.data)) return data.data
  if (data.data && typeof data.data === 'object') return extractRows(data.data)
  if (data.result && typeof data.result === 'object') return extractRows(data.result)
  return []
}

function extractRouterRows(response = {}) {
  if (Array.isArray(response)) return response
  if (Array.isArray(response.data)) return response.data
  if (Array.isArray(response.rows)) return response.rows
  if (Array.isArray(response.routers)) return response.routers
  if (Array.isArray(response.data?.routers)) return response.data.routers
  if (Array.isArray(response.data?.rows)) return response.data.rows
  if (Array.isArray(response.data?.data)) return response.data.data
  return []
}

function extractWorkOrderTodos(response = {}) {
  const data = unwrapData(response)
  if (Array.isArray(data.todoItems) || Array.isArray(data.todos) || Array.isArray(data.rows)) {
    return toArray(data.todoItems || data.todos || data.rows)
  }
  if (data.data && typeof data.data === 'object') return extractWorkOrderTodos(data.data)
  if (data.result && typeof data.result === 'object') return extractWorkOrderTodos(data.result)
  return []
}

function buildQuickMenuTree(routes = [], parentPath = '') {
  return toArray(routes)
    .filter((route) => !route.hidden && (route.meta?.title || route.name))
    .map((route, index) => normalizeQuickMenuNode(route, parentPath, index))
    .filter(Boolean)
}

function routeMapping(keywords, path, desc, permissions, bg, color, exactRoles = []) {
  const words = toArray(keywords).map((item) => String(item).toLowerCase())
  return {
    path,
    desc,
    permissions,
    exactRoles,
    bg,
    color,
    match: (text) => words.some((keyword) => text.includes(keyword)),
  }
}

function normalizeQuickMenuNode(route = {}, parentPath = '', index = 0) {
  const webPath = joinRoutePath(parentPath, route.path)
  const children = buildQuickMenuTree(route.children || [], webPath)
  const title = route.meta?.title || route.name || route.path || '未命名菜单'
  const mobileTarget = resolveMobileQuickTarget(route, webPath)
  const leafEntries = []
  const childNodes = children.filter(Boolean)
  const selectable = Boolean(mobileTarget.path && !childNodes.length)
  const node = {
    key: selectable ? mobileTarget.path : `menu-${webPath || title}-${index}`,
    label: title,
    desc: selectable ? mobileTarget.desc : '侧边栏菜单分组',
    icon: resolveQuickMenuIcon(route.meta?.icon, title),
    bg: mobileTarget.bg || '#f8fafc',
    color: mobileTarget.color || '#64748b',
    path: mobileTarget.path,
    permissions: mobileTarget.permissions || [],
    exactRoles: mobileTarget.exactRoles || [],
    disabled: !selectable,
    children: childNodes,
    entries: leafEntries,
  }
  collectQuickNodeEntries(node, leafEntries)
  if (!node.entries.length && node.disabled) return null
  return node
}

function collectQuickNodeEntries(node = {}, entries = []) {
  if (!node.disabled && node.path) {
    entries.push(node)
  }
  toArray(node.children).forEach((child) => collectQuickNodeEntries(child, entries))
  return entries
}

function joinRoutePath(parentPath = '', routePath = '') {
  const routeText = String(routePath || '')
  if (!routeText) return parentPath || ''
  if (/^(https?:|\/)/.test(routeText)) return routeText.replace(/\/+/g, '/').replace(/^http:\//, 'http://').replace(/^https:\//, 'https://')
  const base = String(parentPath || '').replace(/\/+$/, '')
  return `${base}/${routeText}`.replace(/\/+/g, '/')
}

function resolveMobileQuickTarget(route = {}, webPath = '') {
  const text = [
    webPath,
    route.name,
    route.meta?.title,
    route.component,
  ].filter(Boolean).join(' ').toLowerCase()
  const permission = route.meta?.perms || route.meta?.permission || route.permission
  const permissions = Array.isArray(permission) ? permission : (permission ? [permission] : [])
  const matched = quickRouteMappings.find((item) => item.match(text, route, webPath))
  if (!matched) return { path: '', permissions }
  return {
    path: matched.path,
    desc: matched.desc || route.meta?.title || '',
    bg: matched.bg,
    color: matched.color,
    permissions: matched.permissions || permissions,
    exactRoles: matched.exactRoles || [],
  }
}

function resolveQuickMenuIcon(icon = '', title = '') {
  const text = `${icon} ${title}`.toLowerCase()
  if (text.includes('ai')) return 'AI'
  if (text.includes('purchase') || title.includes('采购')) return '采'
  if (text.includes('design') || title.includes('设计')) return '设'
  if (text.includes('quality') || title.includes('质')) return '质'
  if (text.includes('warehouse') || title.includes('仓') || title.includes('库')) return '库'
  if (text.includes('supplier') || title.includes('供应')) return '供'
  if (text.includes('workflow') || title.includes('流程') || title.includes('待办')) return '流'
  if (title.includes('工单')) return '单'
  if (title.includes('异常')) return '异'
  return String(title || '菜').slice(0, 1)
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
    path: '/pages/work-report/quick',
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
    title: relatedDocNo || moldNo || '修图改图异常',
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
      title: row.title || '修图改图异常',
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
    { key: 'arrivalItems', label: '到货通知', mark: '到', path: '/pages/purchase/arrivalConfirm/index', tone: 'success' },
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
    purchaseGroup: group.key,
    path: group.path,
  })))
}

function buildPurchaseSplitTodos(rows = []) {
  return toArray(rows)
    .filter((row) => isTruthy(row.canClaim) || isTruthy(row.canProcess))
    .map((row, index) => {
      const canClaim = isTruthy(row.canClaim)
      const requestId = row.requestId ?? row.request_id ?? row.id ?? index
      const requestNo = first(row.requestNo, row.request_no, `采购申请#${requestId}`)
      const detailCount = Number(row.pendingDetailCount ?? row.pending_detail_count ?? 0)
      const statusLabel = first(
        canClaim ? '待领取' : '',
        row.splitStatusLabel,
        row.split_status_label,
        row.actionLabel,
        '待处理'
      )
      return {
        id: `purchase-split-${requestId}`,
        source: 'purchase',
        mark: '拆',
        title: requestNo,
        meta: [
          first(row.moldNo, row.mold_no, ''),
          detailCount > 0 ? `${detailCount}条明细` : '',
        ].filter(Boolean).join(' · '),
        label: statusLabel,
        tone: canClaim ? 'primary' : 'warning',
        category: 'purchase',
        activityText: first(row.expectedDate, row.expected_date, ''),
        remark: first(row.processSummary, row.process_summary, row.priceSummary, row.price_summary, ''),
        raw: row,
        purchaseGroup: 'splitRows',
        path: '/pages/purchase/splitGroup/index',
      }
    })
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
  draftQuickKeys.value = selectedQuickKeys.value.filter((key) => visibleQuickSource.value.some((item) => item.key === key))
  quickPopup.value?.open('bottom')
}

function cancelQuickConfig() {
  draftQuickKeys.value = []
  quickPopup.value?.close()
}

function toggleDraftQuick(key) {
  const set = new Set(draftQuickKeys.value)
  if (set.has(key)) set.delete(key)
  else set.add(key)
  draftQuickKeys.value = Array.from(set)
}

function selectedQuickCount(group = {}) {
  const keys = new Set(draftQuickKeys.value)
  return toArray(group.entries).filter((entry) => keys.has(entry.key)).length
}

function quickGroupCheckIcon(group = {}) {
  const selectedCount = selectedQuickCount(group)
  if (!selectedCount) return 'circle'
  return selectedCount === toArray(group.entries).length ? 'checkbox-filled' : 'circle-filled'
}

function toggleQuickGroup(group = {}) {
  const entries = toArray(group.entries)
  if (!entries.length) return
  const set = new Set(draftQuickKeys.value)
  const allSelected = entries.every((entry) => set.has(entry.key))
  entries.forEach((entry) => {
    if (allSelected) set.delete(entry.key)
    else set.add(entry.key)
  })
  draftQuickKeys.value = Array.from(set)
}

function saveQuickConfig() {
  const allowedKeys = new Set(visibleQuickSource.value.map((item) => item.key))
  selectedQuickKeys.value = draftQuickKeys.value.filter((key) => allowedKeys.has(key))
  uni.setStorageSync(QUICK_STORAGE_KEY, JSON.stringify(selectedQuickKeys.value))
  quickPopup.value?.close()
  toast.showSuccessToast('快捷入口已保存')
}

function openTool(tool) {
  if (tool.action === 'photo') {
    // 工程联络单拍照对所有账号开放：只拍照，压缩与识别在结果页完成，
    // 避免工作台承担长任务与上传进度。
    uni.chooseImage({
      count: 1,
      sizeType: ['original', 'compressed'],
      sourceType: ['camera'],
      success: (res) => {
        const tempFilePath = res?.tempFilePaths?.[0]
        if (!tempFilePath) {
          toast.showErrorToast('未获取到照片')
          return
        }
        uni.navigateTo({
          url: `/pages/exception/contact-capture/index?src=${encodeURIComponent(tempFilePath)}`,
          fail: () => toast.showErrorToast('打开拍照识别页失败'),
        })
      },
      fail: (error) => {
        if (String(error?.errMsg || '').includes('cancel')) return
        toast.showErrorToast('拍照失败')
      },
    })
    return
  }
  if (tool.action === 'contactSheet') {
    // 手动填写工程联络单：直接进入空表格，不拍照、不识别，保存与提交审批复用拍照链路。
    uni.navigateTo({
      url: '/pages/exception/contact-sheet/index',
      fail: () => toast.showErrorToast('打开工程联络单失败'),
    })
    return
  }
  if (tool.action === 'scan') {
    uni.scanCode({
      scanType: ['qrCode'],
      success: (res) => {
        const value = String(res.result || '').trim()
        if (!value) {
          toast.showErrorToast('未读到二维码内容')
          return
        }
        const qr = parseDrawingQr(value)
        if (!qr.ok) {
          uni.showModal({
            title: '二维码未识别',
            content: `未读出模具号/零件号，请确认扫的是零件图纸二维码。\n\n原始内容：${value.slice(0, 80)}`,
            showCancel: false,
          })
          return
        }
        const url = buildScanReportUrl(qr)
        uni.navigateTo({
          url,
          success: () => {
            const scope = [qr.moldNo, qr.partNo].filter(Boolean).join(' / ')
            toast.showSuccessToast(`已带入 ${scope}${qr.route ? ` · ${qr.route}` : ''}`)
          },
          fail: () => toast.showErrorToast('打开报工工作台失败'),
        })
      },
      fail: () => toast.showErrorToast('扫码失败'),
    })
    return
  }
  navigate(tool.path)
}

function navigate(path) {
  if (!path) return
  navigateToWithSubpackagePreload(path, {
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

function isTruthy(value) {
  return value === true || value === 1 || value === '1' || String(value || '').toLowerCase() === 'true'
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

function firstNumber(...values) {
  for (const value of values) {
    if (value === undefined || value === null || value === '') continue
    const number = Number(value)
    if (Number.isFinite(number)) return number
  }
  return 0
}

function percentText(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return '0%'
  const normalized = number > 0 && number <= 1 ? number * 100 : number
  return `${Number.isInteger(normalized) ? normalized : normalized.toFixed(2)}%`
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
.page { height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); background:#f4f7fb; box-sizing:border-box; overflow:hidden; }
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
.period-panel { margin:20rpx 24rpx 0; padding:8rpx; border-radius:26rpx; background:#e2e8f0; display:flex; flex-wrap:wrap; }
.period-item { width:33.333%; height:58rpx; border-radius:999rpx; display:flex; align-items:center; justify-content:center; color:#475569; font-size:25rpx; font-weight:800; }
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
.kpi-side { min-width:150rpx; max-width:210rpx; padding:18rpx; border-radius:16rpx; background:rgba(255,255,255,.7); text-align:center; }
.kpi-side text:nth-child(2) { display:block; margin-top:6rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.kpi-side-detail { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; line-height:1.3; font-weight:700; }
.panel { padding:24rpx; }
.plain-action { flex:0 0 auto; display:flex; align-items:center; padding:10rpx 14rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:23rpx; font-weight:800; }
.plain-action text { margin-left:6rpx; }
.tool-grid,.quick-grid { display:flex; flex-wrap:wrap; margin-top:20rpx; }
.tool-item { width:25%; min-height:96rpx; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#334155; font-size:23rpx; text-align:center; }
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
.quick-scroll-sheet { height:78vh; display:flex; flex-direction:column; overflow:hidden; padding-bottom:calc(140rpx + env(safe-area-inset-bottom)); }
.quick-config-hint { margin-top:14rpx; padding:14rpx 0; border-top:1rpx solid #e2e8f0; color:#64748b; font-size:23rpx; line-height:1.45; display:flex; justify-content:space-between; gap:16rpx; }
.quick-config-hint text:first-child { flex:1; min-width:0; }
.quick-config-hint text:last-child { flex:0 0 auto; color:#2563eb; font-weight:900; }
.quick-config-scroll { flex:1; min-height:0; margin-top:8rpx; }
.quick-config { padding-bottom:16rpx; }
.config-group { border-bottom:1rpx solid #e2e8f0; padding-bottom:8rpx; }
.config-group + .config-group { margin-top:8rpx; }
.config-group-head { min-height:66rpx; padding:0 8rpx; display:flex; align-items:center; justify-content:space-between; color:#334155; font-size:25rpx; font-weight:900; }
.config-group-title { flex:1; min-width:0; display:flex; align-items:center; }
.config-group-title text { margin-left:10rpx; }
.config-group-title .uni-icons + .uni-icons { margin-left:8rpx; }
.config-group-head > text { min-width:58rpx; height:38rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:21rpx; }
.config-branch-row { min-height:62rpx; padding:0 8rpx 0 42rpx; display:flex; align-items:center; justify-content:space-between; color:#334155; font-size:24rpx; font-weight:800; position:relative; }
.config-branch-row::before { content:''; position:absolute; left:22rpx; top:0; bottom:0; width:1rpx; background:#e2e8f0; }
.config-branch-row::after { content:''; position:absolute; left:22rpx; top:31rpx; width:16rpx; height:1rpx; background:#e2e8f0; }
.config-branch-row > text { min-width:58rpx; height:36rpx; border-radius:999rpx; background:#f8fafc; color:#2563eb; display:flex; align-items:center; justify-content:center; font-size:20rpx; }
.config-row { min-height:86rpx; padding:14rpx 8rpx 14rpx 54rpx; border:0; border-radius:0; background:#fff; position:relative; }
.config-row::before { content:''; position:absolute; left:28rpx; top:0; bottom:0; width:1rpx; background:#e2e8f0; }
.config-row::after { content:''; position:absolute; left:28rpx; top:42rpx; width:18rpx; height:1rpx; background:#e2e8f0; }
.config-row.level-2 { padding-left:84rpx; }
.config-row.level-2::before { left:58rpx; }
.config-row.level-2::after { left:58rpx; }
.config-row.level-3 { padding-left:112rpx; }
.config-row.level-3::before { left:86rpx; }
.config-row.level-3::after { left:86rpx; }
.config-branch-row.level-2 { padding-left:72rpx; }
.config-branch-row.level-2::before { left:52rpx; }
.config-branch-row.level-2::after { left:52rpx; }
.config-row + .config-row { margin-top:12rpx; }
.config-row.checked { background:#f8fbff; }
.config-row.disabled { opacity:.58; }
.config-main { flex:1; min-width:0; margin-left:16rpx; }
.config-main text:first-child { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.config-main text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.quick-config-actions { position:absolute; left:24rpx; right:24rpx; bottom:calc(24rpx + env(safe-area-inset-bottom)); display:flex; padding-top:18rpx; background:#fff; border-top:1rpx solid #e2e8f0; }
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
