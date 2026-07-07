<template>
  <view class="page">
    <workbench-reminder />
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">{{ activeRoleLabel }} AI 对话</text>
        <text class="chat-subtitle">{{ pageSubtitle }}</text>
      </view>
      <view class="head-actions">
        <button class="icon-btn" @click="startNewChat">
          <uni-icons type="plusempty" size="18" color="#2563eb" />
        </button>
      </view>
    </view>

    <scroll-view
      class="message-scroll"
      scroll-y
      :scroll-into-view="scrollIntoView"
      :scroll-with-animation="true"
    >
      <view class="message-content-inner">
        <view v-if="currentMode === 'notices'" class="warehouse-notice-page">
          <view class="notice-head">
            <view>
              <text class="notice-title">仓库到货提醒</text>
              <text class="notice-subtitle">来自 ERP 消息中心</text>
            </view>
            <button class="notice-refresh" :disabled="warehouseNoticeLoading" @click="loadWarehouseMessageNotices">
              {{ warehouseNoticeLoading ? '刷新中' : '刷新' }}
            </button>
          </view>
          <view v-if="warehouseNoticeLoading && !warehouseArrivalNotices.length" class="notice-loading">
            <text>正在加载到货提醒...</text>
          </view>
          <view v-else-if="warehouseNoticeError" class="notice-error">
            <text>{{ warehouseNoticeError }}</text>
          </view>
          <view v-else-if="!warehouseArrivalNotices.length" class="notice-empty">
            <text>暂无供应商发货提醒</text>
          </view>
          <view v-else class="notice-list">
            <view v-for="notice in warehouseArrivalNotices" :key="arrivalNoticeKey(notice)" class="notice-card">
              <view class="notice-card-main">
                <view class="notice-card-title">
                  <text>{{ arrivalNoticeTitle(notice) }}</text>
                  <text class="notice-status">{{ notice.operationStatusLabel || '待到货确认' }}</text>
                </view>
                <text class="notice-card-desc">{{ arrivalNoticeDesc(notice) }}</text>
                <view class="notice-meta">
                  <text>{{ displayText(notice.deliveryNo || notice.deliveryId, '发货单待同步') }}</text>
                  <text v-if="hasNoticeValue(notice.detailCount)">{{ displayText(notice.detailCount, 0) }} 条明细</text>
                  <text v-if="hasNoticeValue(notice.quantity)">数量 {{ formatQuantity(notice.quantity) }}</text>
                </view>
              </view>
              <view class="notice-actions">
                <button class="notice-primary-btn" @click="openArrivalNotice(notice)">{{ notice.actionLabel || '确认到货' }}</button>
                <button class="notice-secondary-btn" @click="openInboundFromNotice(notice)">入库登记</button>
              </view>
            </view>
          </view>
        </view>

        <template v-else>
        <view v-if="showWorkbenchIntro" class="home-panel">
          <text class="home-badge">{{ roleEntryLabel }}</text>
          <text class="home-title">{{ currentWorkbenchTitle }}</text>
          <text class="home-desc">{{ currentWorkbenchSummary }}</text>
          <view v-if="showRoleSwitcher" class="role-switcher">
            <button
              v-for="role in roleSwitchResidents"
              :key="role.key"
              :class="activeRoleKey === role.key ? 'role-chip active' : 'role-chip'"
              :disabled="loading"
              @click="switchTodoRole(role)"
            >
              {{ role.label }}
            </button>
          </view>
          <view v-if="currentMode === 'chat' && !sessionId" class="role-guidance">
            <view class="role-guidance-icon">
              <uni-icons type="compose" size="17" color="#2563eb" />
            </view>
            <text class="role-guidance-copy">你可以直接输入{{ activeRoleLabel }}相关问题，我会按当前角色职责整理查询、风险和下一步建议。</text>
          </view>
          <text v-if="currentMode === 'chat' && !sessionId" class="ai-disclaimer">AI 可能会犯错，请核实重要信息。</text>
        </view>

        <view v-if="currentMode === 'todo'" class="queue-panel">
          <view class="queue-head">
            <view>
              <text class="queue-title">{{ loading ? '正在读取待办' : roleQueueTitle }}</text>
              <text class="queue-subtitle">{{ activeRoleLabel }}</text>
            </view>
            <button class="queue-refresh" :disabled="loading" @click="loadResidentSession">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>{{ loading ? '刷新中' : '刷新' }}</text>
            </button>
          </view>
          <view v-if="roleQueueItems.length" class="queue-list">
            <view v-for="item in roleQueueItems" :key="item.id || item.title" class="queue-item">
              <text>{{ item.title }}</text>
              <text>{{ item.subtitle || item.kind || '待跟进' }}</text>
            </view>
          </view>
          <view v-else class="queue-empty">
            <text>当前没有待处理事项</text>
            <text>{{ activeRoleLabel }}</text>
          </view>
        </view>

        <view v-if="currentMode === 'todo'" class="workbench-note">
          <text>{{ activeRoleLabel }}工作台</text>
          <text>保留通用对话能力，按当前角色边界组织回复。</text>
        </view>
  
        <view v-if="loading && !messages.length && currentMode === 'chat'" class="empty-state">
          <text>加载{{ activeRoleLabel }} AI 对话中...</text>
        </view>
  
        <view v-for="(message, index) in visibleMessages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
          <view class="avatar">
            <text>{{ message.role === 'user' ? activeRoleLabel.slice(0, 1) : 'AI' }}</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>{{ message.role === 'user' ? activeRoleLabel : `${activeRoleLabel}助手` }}</text>
              <text>{{ formatTime(message.createdAt) }}</text>
            </view>
            <view v-if="message.content" class="bubble">
              <text class="message-content">{{ message.content }}</text>
            </view>

            <view v-if="messageWidgetsToRender(message).length" class="widget-stack">
              <view v-for="(widget, widgetIndex) in messageWidgetsToRender(message)" :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`" :class="['ai-widget-card', widgetTypeClass(widget)]">
                <view class="ai-widget-head">
                  <view class="ai-widget-icon"><uni-icons type="shop" size="16" color="#2563eb" /></view>
                  <view class="ai-widget-title-wrap">
                    <text class="ai-widget-title">{{ widgetTitle(widget) }}</text>
                    <text v-if="widgetSubtitle(widget)" class="ai-widget-subtitle">{{ widgetSubtitle(widget) }}</text>
                  </view>
                  <view v-if="widgetBadges(widget).length" class="ai-widget-badges">
                    <text v-for="(badge, badgeIndex) in widgetBadges(widget)" :key="`${badge}-${badgeIndex}`">{{ badge }}</text>
                  </view>
                </view>

                <view v-if="widgetStats(widget).length" class="ai-widget-stats">
                  <view v-for="(stat, statIndex) in widgetStats(widget)" :key="`${widgetStatLabel(stat)}-${statIndex}`">
                    <text>{{ widgetStatValue(stat) }}</text>
                    <text>{{ widgetStatLabel(stat) }}</text>
                  </view>
                </view>

                <text v-if="widgetMessage(widget)" class="ai-widget-message">{{ widgetMessage(widget) }}</text>

                <view
                  v-for="(section, sectionIndex) in widgetSections(widget)"
                  :key="`${widgetSectionTitle(section)}-${sectionIndex}`"
                  :class="['ai-widget-section', isWarehouseListSection(widget, section) ? 'warehouse-list-section' : '']"
                >
                  <view class="ai-widget-section-head">
                    <text>{{ widgetSectionTitle(section) }}</text>
                    <text v-if="widgetSectionMeta(section)">{{ widgetSectionMeta(section) }}</text>
                  </view>
                  <view v-if="isWarehouseListSection(widget, section) && widgetRows(section).length" class="warehouse-chip-list">
                    <text v-for="(row, rowIndex) in widgetRows(section)" :key="`${cellText(row.warehouseName, 'warehouseName')}-${rowIndex}`">
                      {{ cellText(row.warehouseName, 'warehouseName') }}
                    </text>
                  </view>
                  <scroll-view v-else-if="widgetRows(section).length" class="ai-widget-table-scroll" scroll-x>
                    <view class="ai-widget-table" :style="widgetTableStyle(section, widget)">
                      <view class="ai-widget-row ai-widget-row-head" :style="widgetRowStyle(section, widget)">
                        <text v-for="column in widgetColumns(section, widget)" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view
                        v-for="(rowItem, rowIndex) in widgetDisplayRows(section, widget)"
                        :key="rowItem.key || `widget-row-${rowIndex}`"
                        :class="['ai-widget-row', rowItem.depth ? 'tree-row' : '']"
                        :style="widgetRowStyle(section, widget)"
                      >
                        <text
                          v-for="(column, columnIndex) in widgetColumns(section, widget)"
                          :key="column.key"
                          :style="columnIndex === 0 && rowItem.depth ? { paddingLeft: `${12 + rowItem.depth * 24}rpx` } : {}"
                        >
                          {{ cellText(rowItem.row[column.key], column.key) }}
                        </text>
                      </view>
                    </view>
                  </scroll-view>
                  <text v-else class="ai-widget-empty">{{ widgetEmptyText(section) }}</text>
                </view>
              </view>
            </view>

            <view v-if="getArray(message.uiActions).length" class="ui-action-list">
              <view v-for="(action, actionIndex) in getArray(message.uiActions)" :key="action.id || `${action.actionType || 'action'}-${actionIndex}`" :class="['ui-action-chip', uiActionClass(action), canRunUiAction(action) ? 'clickable' : '']" @click="handleUiAction(action)">
                <view class="ui-action-icon"><uni-icons type="compose" size="15" color="#2563eb" /></view>
                <view class="ui-action-body">
                  <text class="ui-action-title">{{ uiActionLabel(action) }}</text>
                  <text v-if="uiActionDescription(action)" class="ui-action-desc">{{ uiActionDescription(action) }}</text>
                </view>
              </view>
            </view>

            <view v-if="shouldShowInteractionCard(message)" :class="['interaction-card', interactionRiskClass(message.interaction)]">
              <view class="interaction-head">
                <view>
                  <text class="interaction-title">{{ interactionTitle(message.interaction) }}</text>
                  <text v-if="interactionMessage(message.interaction)" class="interaction-message">{{ interactionMessage(message.interaction) }}</text>
                </view>
                <text class="interaction-risk">{{ interactionRiskLabel(message.interaction) }}</text>
              </view>
              <view v-if="interactionSummaryItems(message.interaction).length" class="interaction-summary">
                <view v-for="(item, itemIndex) in interactionSummaryItems(message.interaction)" :key="`${item.label}-${itemIndex}`">
                  <text>{{ item.label }}</text>
                  <text>{{ item.value }}</text>
                </view>
              </view>
              <scroll-view v-if="interactionPreviewRows(message.interaction).length" class="ai-widget-table-scroll interaction-preview-scroll" scroll-x>
                <view class="ai-widget-table" :style="interactionPreviewTableStyle(message.interaction)">
                  <view class="ai-widget-row ai-widget-row-head" :style="interactionPreviewRowStyle(message.interaction)">
                    <text v-for="column in interactionPreviewColumns(message.interaction)" :key="column.key">{{ column.label }}</text>
                  </view>
                  <view v-for="(row, rowIndex) in interactionPreviewRows(message.interaction)" :key="`interaction-row-${rowIndex}`" class="ai-widget-row" :style="interactionPreviewRowStyle(message.interaction)">
                    <text v-for="column in interactionPreviewColumns(message.interaction)" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                  </view>
                </view>
              </scroll-view>
              <view v-if="interactionOptions(message.interaction).length" class="interaction-options">
                <button v-for="(option, optionIndex) in interactionOptions(message.interaction)" :key="`${option.value}-${optionIndex}`" class="interaction-option" :disabled="!canSubmitInteraction(message.interaction)" @click="submitInteraction(message.interaction, option.value)">
                  <text>{{ option.label }}</text>
                  <text v-if="option.description">{{ option.description }}</text>
                </button>
              </view>
              <view v-else-if="canSubmitInteraction(message.interaction)" class="card-actions">
                <button class="primary-action" @click="submitInteraction(message.interaction, true)">{{ interactionSubmitLabel(message.interaction) }}</button>
              </view>
              <text class="interaction-foot">{{ interactionFootText(message.interaction) }}</text>
            </view>
          </view>
        </view>
        <view v-if="isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar">
            <text>AI</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>{{ activeRoleLabel }}助手</text>
              <text>正在回复</text>
            </view>
            <view class="bubble typing-bubble">
              <view class="typing-dots">
                <view class="typing-dot"></view>
                <view class="typing-dot"></view>
                <view class="typing-dot"></view>
              </view>
            </view>
          </view>
        </view>
        <view id="message-bottom" class="bottom-anchor"></view>
        </template>
      </view>
    </scroll-view>

    <view v-if="showInputBar" class="input-bar">
      <view class="textbox">
        <textarea
          v-model="inputText"
          class="message-input"
          auto-height
          :adjust-position="false"
          maxlength="-1"
          :show-confirm-bar="false"
          confirm-type="send"
          :placeholder="activeWorkbench.composerPlaceholder"
          placeholder-class="message-input-placeholder"
        />
      </view>
      <button class="send-btn" :disabled="sending || !inputText.trim()" @click="sendMessage">
        {{ sending ? '发送中' : '发送' }}
      </button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">{{ activeRoleLabel }}AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>

        <view class="drawer-nav">
          <button :class="currentMode === 'todo' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession">
            <uni-icons type="calendar" size="17" color="#334155" />
            <text>{{ activeWorkbench.primaryTaskLabel }}</text>
          </button>
          <button :class="currentMode === 'notices' ? 'drawer-link active' : 'drawer-link'" @click="openWarehouseNotices">
            <uni-icons type="calendar" size="17" color="#334155" />
            <text>仓库到货提醒</text>
            <em v-if="warehouseArrivalNotices.length">{{ warehouseArrivalNotices.length }}</em>
          </button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat">
            <uni-icons type="plusempty" size="17" color="#334155" />
            <text>{{ activeWorkbench.conversationLabel }}</text>
          </button>
        </view>

        <view class="drawer-section">
          <view class="drawer-section-title">
            <uni-icons type="chatbubble" size="17" color="#64748b" />
            <text>历史会话</text>
          </view>
          <view v-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-label">{{ group.label }}</text>
            <view
              v-for="item in group.sessions"
              :key="item.sessionId"
              :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'"
              @click="openHistorySession(item)"
            >
              <view class="session-item-main">
                <text class="session-title">{{ item.title || '仓库人员对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)">
                <uni-icons type="trash" size="16" color="#94a3b8" />
              </button>
            </view>
          </view>
        </view>

        <view class="drawer-foot">
          <uni-icons type="gear" size="17" color="#64748b" />
          <text>设置</text>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { warehouseAiConversationApi } from '../../../api/warehouse/aiConversation'
import { systemMessageApi } from '../../../api/common/systemMessage'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const sessionId = ref('')
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const warehouseNoticeLoading = ref(false)
const warehouseNoticeError = ref('')
const initialized = ref(false)
const scrollIntoView = ref('')
const currentMode = ref('todo')
const localSessions = ref([])
const sessionDrawer = ref(null)
const warehouseArrivalNotices = ref([])
const residentArrivalNotices = ref([])
const messageCenterArrivalNotices = ref([])
const roleQueueSummary = ref(null)
const erpContext = ref(null)
const roleResidents = ref([])
const activeRole = ref(warehouseAiConversationApi.roleContext)
const todoSessionId = ref('')
const todoStatus = ref('')
const sessionState = ref({})
const STORAGE_KEY_WAREHOUSE_AI_SESSIONS = 'warehouse_ai_conversation_sessions'

const roleWorkbenchMap = {
  buyer: {
    summary: '采购任务、询价报价和供应商跟进集中处理。',
    primaryTaskLabel: '打开采购待办',
    conversationLabel: '新建采购对话',
    composerPlaceholder: '可查询采购订单、跟进供应商报价或整理异常...'
  },
  purchase_user: {
    summary: '采购任务、询价报价和供应商跟进集中处理。',
    primaryTaskLabel: '打开采购待办',
    conversationLabel: '新建采购对话',
    composerPlaceholder: '可查询采购订单、跟进供应商报价或整理异常...'
  },
  purchase_manager: {
    summary: '采购任务、询价报价、截单比价和采购审批集中处理。',
    primaryTaskLabel: '打开采购主管待办',
    conversationLabel: '新建采购主管对话',
    composerPlaceholder: '可处理采购审批、查询采购订单、跟进报价或整理异常...'
  },
  outsource_manager: {
    summary: '委外项目决策、加工商匹配、工单和批次跟进集中处理。',
    primaryTaskLabel: '打开委外待办',
    conversationLabel: '新建委外对话',
    composerPlaceholder: '可查询委外项目、工单批次、加工商匹配或交付风险...'
  },
  'outsource-manager': {
    summary: '委外项目决策、加工商匹配、工单和批次跟进集中处理。',
    primaryTaskLabel: '打开委外待办',
    conversationLabel: '新建委外对话',
    composerPlaceholder: '可查询委外项目、工单批次、加工商匹配或交付风险...'
  },
  outsource_supervisor: {
    summary: '委外项目决策、加工商匹配、工单和批次跟进集中处理。',
    primaryTaskLabel: '打开委外待办',
    conversationLabel: '新建委外对话',
    composerPlaceholder: '可查询委外项目、工单批次、加工商匹配或交付风险...'
  },
  production_outsource_manager: {
    summary: '委外项目决策、加工商匹配、工单和批次跟进集中处理。',
    primaryTaskLabel: '打开委外待办',
    conversationLabel: '新建委外对话',
    composerPlaceholder: '可查询委外项目、工单批次、加工商匹配或交付风险...'
  },
  warehouse: {
    summary: '库存查询、到货协同和入库异常聚合到仓库视角。',
    primaryTaskLabel: '打开仓库待办',
    conversationLabel: '新建仓库对话',
    composerPlaceholder: '可查询库存、到货状态或收货异常...'
  },
  warehouse_user: {
    summary: '库存查询、到货协同和入库异常聚合到仓库视角。',
    primaryTaskLabel: '打开仓库待办',
    conversationLabel: '新建仓库对话',
    composerPlaceholder: '可查询库存、到货状态或收货异常...'
  },
  production_planner: {
    summary: '交期风险、产能冲突和排产协同按计划视角展示。',
    primaryTaskLabel: '打开排产待办',
    conversationLabel: '新建排产对话',
    composerPlaceholder: '可查询交期影响、产能冲突或生产需求...'
  },
  production_user: {
    summary: '交期风险、产能冲突和排产协同按计划视角展示。',
    primaryTaskLabel: '打开排产待办',
    conversationLabel: '新建排产对话',
    composerPlaceholder: '可查询交期影响、产能冲突或生产需求...'
  },
  design_user: {
    summary: '设计上传、料单解析和设计异常按设计人员视角组织。',
    primaryTaskLabel: '打开设计待办',
    conversationLabel: '新建设计对话',
    composerPlaceholder: '可查询设计任务、料单解析或设计异常...'
  },
  design_manager: {
    summary: '设计审核、设计变更和异常流转按主管视角处理。',
    primaryTaskLabel: '打开设计主管待办',
    conversationLabel: '新建设计主管对话',
    composerPlaceholder: '可处理设计审批、查询设计任务或整理异常...'
  },
  design_approver: {
    summary: '设计审核、设计变更和异常流转按主管视角处理。',
    primaryTaskLabel: '打开设计主管待办',
    conversationLabel: '新建设计主管对话',
    composerPlaceholder: '可处理设计审批、查询设计任务或整理异常...'
  },
  processor: {
    summary: '加工任务、交付进度和外协异常按加工方视角处理。',
    primaryTaskLabel: '打开加工待办',
    conversationLabel: '新建加工对话',
    composerPlaceholder: '可跟进加工任务、交期或异常反馈...'
  },
  quality_user: {
    summary: '质检待办、验收结果和质量异常按品质视角展示。',
    primaryTaskLabel: '打开品质待办',
    conversationLabel: '新建品质对话',
    composerPlaceholder: '可查询质检待办、验收结果或质量异常...'
  },
  quality: {
    summary: '质检待办、验收结果和质量异常按品质视角展示。',
    primaryTaskLabel: '打开品质待办',
    conversationLabel: '新建品质对话',
    composerPlaceholder: '可查询质检待办、验收结果或质量异常...'
  }
}

const busy = computed(() => sending.value || loading.value)
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items))
const roleQueueTitle = computed(() => {
  if (roleQueueSummary.value?.hasPending) return `${roleQueueSummary.value.pendingCount || roleQueueItems.value.length} 项待办`
  return '当前没有待处理事项'
})
const visibleMessages = computed(() => currentMode.value === 'chat' ? messages.value : [])
const showWorkbenchIntro = computed(() => currentMode.value === 'todo' || (currentMode.value === 'chat' && !messages.value.length))
const activeRoleContext = computed(() => warehouseAiConversationApi.normalizeRoleContext(activeRole.value))
const activeRoleKey = computed(() => activeRoleContext.value.key)
const activeRoleLabel = computed(() => activeRoleContext.value.label)
const activeWorkbench = computed(() => roleWorkbenchMap[activeRoleKey.value] || {
  summary: '保留通用对话能力，按当前角色边界组织回复。',
  primaryTaskLabel: '打开待办工作台',
  conversationLabel: `新建${activeRoleLabel.value}对话`,
  composerPlaceholder: '请输入当前角色相关问题...'
})
const roleEntryLabel = computed(() => {
  const dept = getRecord(erpContext.value?.dept) || {}
  const deptName = compactText(dept.deptName || dept.dept_name || dept.name)
  const actor = compactText(erpContext.value?.nickName || erpContext.value?.userName)
  const suffix = [actor, deptName].filter(Boolean).join(' · ')
  return `ERP ${activeRoleLabel.value}入口${suffix ? ` · ${suffix}` : ''}`
})
const currentWorkbenchTitle = computed(() => currentMode.value === 'todo' ? `${activeRoleLabel.value}待办事项` : `${activeRoleLabel.value}工作台`)
const currentWorkbenchSummary = computed(() => activeWorkbench.value.summary)
const roleSwitchResidents = computed(() => roleResidents.value.length ? roleResidents.value : [activeRoleContext.value])
const showRoleSwitcher = computed(() => currentMode.value === 'todo' && roleSwitchResidents.value.length > 1)
const showInputBar = computed(() => currentMode.value === 'chat')
const pageSubtitle = computed(() => {
  if (currentMode.value === 'notices') return '仓库到货提醒 · 来自 ERP 消息中心'
  if (currentMode.value === 'todo') return `${activeRoleLabel.value}待办事项`
  return `新对话 / 历史会话 · ${activeRoleLabel.value}`
})
const groupedLocalSessions = computed(() => {
  const groups = []
  const labels = ['今天', '昨天', '近七天', '更早']
  labels.forEach((label) => {
    const sessions = localSessions.value.filter((item) => dateGroup(item.updatedAt) === label)
    if (sessions.length) groups.push({ label, sessions })
  })
  return groups
})

function displayText(value, fallback = '-') {
  const text = value === undefined || value === null ? '' : String(value).trim()
  return text || fallback
}

function getRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function getArray(value) {
  return Array.isArray(value) ? value : []
}

function text(value, fallback = '') {
  const result = value === undefined || value === null ? '' : String(value).trim()
  return result || fallback
}

function compactText(value) {
  return text(value, '')
}

function normalizeRoleResident(role = {}) {
  const normalized = warehouseAiConversationApi.normalizeRoleContext(role)
  return {
    ...role,
    ...normalized
  }
}

function normalizeRoleKey(value) {
  return compactText(value).toLowerCase().replace(/[^a-z0-9_-]/g, '')
}

function uniqueRoles(rows = []) {
  const seen = new Set()
  return rows
    .map(normalizeRoleResident)
    .filter((role) => {
      const key = normalizeRoleKey(role.key)
      if (!key || seen.has(key)) return false
      seen.add(key)
      role.key = key
      return true
    })
}

function roleFromOptions(options = {}) {
  const query = options || {}
  const key = normalizeRoleKey(query.roleResident || query.aiRole || query.roleKey)
  if (!key) return null
  const label = compactText(query.roleLabel || query.label) || warehouseAiConversationApi.roleLabels[key] || key
  const title = compactText(query.roleTitle || query.title) || `${label}常驻会话`
  return normalizeRoleResident({ key, label, title, isPrimary: true })
}

function selectActiveRoleFromResidents(requestedRole = null) {
  const roles = roleResidents.value
  const requestedKey = normalizeRoleKey(requestedRole?.key)
  const matched = requestedKey ? roles.find((role) => normalizeRoleKey(role.key) === requestedKey) : null
  activeRole.value = matched || requestedRole || roles.find((role) => role.isPrimary) || roles[0] || normalizeRoleResident(warehouseAiConversationApi.roleContext)
}

async function loadErpRoleResidents(requestedRole = null) {
  const fallback = uniqueRoles([requestedRole || warehouseAiConversationApi.roleContext])
  const res = await warehouseAiConversationApi.getErpContext()
  if (res.code !== API_CODE_SUCCESS) {
    roleResidents.value = fallback
    selectActiveRoleFromResidents(requestedRole)
    return
  }
  erpContext.value = res.data || null
  const rows = uniqueRoles(getArray(res.data?.availableRoleResidents || res.data?.available_role_residents))
  roleResidents.value = rows.length ? rows : fallback
  selectActiveRoleFromResidents(requestedRole)
}

function normalizeUiActions(message = {}) {
  return getArray(message.uiActions || message.ui_actions || message.actions)
    .map((action, index) => {
      const record = getRecord(action)
      if (!record) return null
      const payload = getRecord(record.payload) || {}
      return {
        ...record,
        id: compactText(record.id || record.key) || `action-${index}`,
        title: compactText(record.title || record.label || record.name),
        label: compactText(record.label || record.title || record.name),
        description: compactText(record.description || record.desc || record.summary),
        actionType: compactText(record.actionType || record.action_type || record.type),
        prompt: compactText(record.prompt || record.question || record.content || payload.prompt || payload.question || payload.content),
        riskLevel: compactText(record.riskLevel || record.risk_level || 'low'),
        payload
      }
    })
    .filter(Boolean)
}

function normalizeInteraction(message = {}) {
  const raw = getRecord(message.interaction || message.interaction_request)
  if (!raw) return null
  return {
    ...raw,
    actionType: raw.actionType || raw.action_type || raw.type,
    riskLevel: raw.riskLevel || raw.risk_level || 'low',
    submitLabel: raw.submitLabel || raw.submit_label,
    previewRows: getArray(raw.previewRows || raw.preview_rows),
    tableColumns: getArray(raw.tableColumns || raw.table_columns),
    schema: getArray(raw.schema),
    options: getArray(raw.options),
    values: getRecord(raw.values) || getRecord(raw.draftData) || getRecord(raw.draft_data) || {}
  }
}

function normalizeMessageWidgets(message = {}) {
  return getArray(message.widgets || message.messageWidgets || message.message_widgets || message.dataWidgets || message.data_widgets)
    .map(normalizeWidget)
    .filter(Boolean)
}

function normalizeWidget(widget, index = 0) {
  const record = getRecord(widget)
  if (!record) return null
  const rows = getArray(record.rows)
  const sections = getArray(record.sections).length
    ? getArray(record.sections)
    : rows.length
      ? [{ title: record.title || '明细', rows, columns: record.columns, total: rows.length, unit: record.unit || '条' }]
      : []
  return {
    ...record,
    id: compactText(record.id || record.key) || `${record.type || 'widget'}-${index}`,
    type: compactText(record.type || record.widgetType || record.widget_type),
    title: compactText(record.title || record.name),
    subtitle: compactText(record.subtitle || record.description),
    message: compactText(record.message || record.summary),
    badges: getArray(record.badges || record.tags).map((item) => compactText(item)).filter(Boolean),
    stats: getArray(record.stats || record.metrics).map(normalizeWidgetStat).filter(Boolean),
    sections: sections.map(normalizeWidgetSection).filter(Boolean)
  }
}

function normalizeWidgetStat(stat) {
  const record = getRecord(stat)
  if (!record) return null
  return {
    label: compactText(record.label || record.name || record.key),
    value: record.value ?? record.count ?? record.total ?? '-'
  }
}

function normalizeWidgetSection(section, index = 0) {
  const record = getRecord(section)
  if (!record) return null
  const rows = getArray(record.rows || record.items || record.data).map((row) => getRecord(row)).filter(Boolean)
  return {
    ...record,
    title: compactText(record.title || record.name) || `明细 ${index + 1}`,
    rows,
    columns: normalizeWidgetColumns(record.columns || record.tableColumns || record.table_columns, rows),
    total: record.total ?? record.count ?? rows.length,
    truncated: record.truncated === true,
    unit: compactText(record.unit) || '条',
    emptyText: compactText(record.emptyText || record.empty_text) || '暂无数据'
  }
}

function normalizeWidgetColumns(columns, rows = []) {
  const normalizedColumns = getArray(columns).map((column, index) => {
    const record = getRecord(column)
    if (!record) return null
    const key = compactText(record.key || record.prop || record.field || record.name || `column_${index}`)
    return key ? { key, label: compactText(record.label || record.title || record.name) || smartColumnLabel(key) } : null
  }).filter(Boolean)
  if (normalizedColumns.length) return normalizedColumns
  const keys = []
  rows.forEach((row) => Object.keys(row || {}).forEach((key) => {
    if (!keys.includes(key)) keys.push(key)
  }))
  const preferred = [
    'warehouseName',
    'warehouseCode',
    'locationName',
    'locationCode',
    'moldNo',
    'moldCode',
    'partNo',
    'partName',
    'materialNo',
    'materialName',
    'specification',
    'quantity',
    'availableQty',
    'lockedQty',
    'unit',
    'statusLabel',
    'status'
  ]
  return [...preferred.filter((key) => keys.includes(key)), ...keys.filter((key) => !preferred.includes(key))]
    .slice(0, 8)
    .map((key) => ({ key, label: smartColumnLabel(key) }))
}

const MATERIAL_DETAIL_COLUMNS = [
  { key: 'materialNo', label: '编号' },
  { key: 'materialName', label: '名称' },
  { key: 'materialMark', label: '材质' },
  { key: 'specification', label: '规格' },
  { key: 'quantity', label: '数量' }
]

function hasOwnValue(row = {}, key) {
  return Object.prototype.hasOwnProperty.call(row, key) && row[key] !== null && row[key] !== undefined && row[key] !== ''
}

function isScrapInventoryTable(rows = [], columns = []) {
  const firstRow = rows[0] || {}
  const columnKeys = new Set(columns.map((column) => column.key))
  return columnKeys.has('availableQuantity') ||
    columnKeys.has('reservedQuantity') ||
    columnKeys.has('usedQuantity') ||
    hasOwnValue(firstRow, 'availableQuantity') ||
    hasOwnValue(firstRow, 'reservedQuantity') ||
    hasOwnValue(firstRow, 'usedQuantity')
}

function isMaterialDetailSection(rows = [], columns = []) {
  const firstRow = rows[0] || {}
  const columnKeys = new Set(columns.map((column) => column.key))
  const hasMaterialIdentity = hasOwnValue(firstRow, 'materialNo') || hasOwnValue(firstRow, 'materialMark')
  return !isScrapInventoryTable(rows, columns) &&
    hasMaterialIdentity &&
    columnKeys.has('materialName') &&
    columnKeys.has('specification') &&
    columnKeys.has('quantity')
}

function widgetType(widget = {}) {
  return compactText(widget.type || widget.widgetType || widget.widget_type)
}

function isWarehouseInventoryWidget(widget = {}) {
  return widgetType(widget) === 'warehouse.inventory.query'
}

function isWarehouseListSection(widget = {}, section = {}) {
  if (!isWarehouseInventoryWidget(widget)) return false
  const columns = widgetColumns(section, widget)
  return widgetSectionTitle(section) === '仓库列表' && columns.length === 1 && columns[0]?.key === 'warehouseName'
}

function treeChildRows(row = {}) {
  return getArray(row.children).map((item) => getRecord(item)).filter(Boolean)
}

function flattenWidgetRows(rows = [], depth = 0, path = []) {
  const result = []
  rows.forEach((row, index) => {
    const currentPath = [...path, index]
    result.push({ row, depth, key: currentPath.join('.') })
    result.push(...flattenWidgetRows(treeChildRows(row), depth + 1, currentPath))
  })
  return result
}

function smartColumnLabel(key) {
  const labels = {
    warehouseName: '仓库',
    warehouse_name: '仓库',
    warehouseCode: '仓库编码',
    warehouse_code: '仓库编码',
    locationName: '库位',
    location_name: '库位',
    locationCode: '库位编码',
    location_code: '库位编码',
    binCode: '库位编码',
    bin_code: '库位编码',
    moldNo: '模具号',
    mold_no: '模具号',
    moldCode: '模具号',
    mold_code: '模具号',
    partNo: '零件号',
    part_no: '零件号',
    partName: '零件',
    part_name: '零件',
    materialNo: '物料号',
    material_no: '物料号',
    materialName: '物料',
    material_name: '物料',
    specification: '规格',
    spec: '规格',
    quantity: '数量',
    qty: '数量',
    availableQty: '可用量',
    available_qty: '可用量',
    lockedQty: '锁定量',
    locked_qty: '锁定量',
    inboundQty: '入库量',
    inbound_qty: '入库量',
    unit: '单位',
    statusLabel: '状态',
    status_label: '状态',
    status: '状态',
    supplierName: '供应商',
    supplier_name: '供应商',
    deliveryNo: '发货单',
    delivery_no: '发货单',
    arrivalNo: '到货单',
    arrival_no: '到货单',
    inboundNo: '入库单',
    inbound_no: '入库单',
    orderNo: '订单号',
    order_no: '订单号',
    purchaseOrderNo: '采购单',
    purchase_order_no: '采购单',
    batchNo: '批次',
    batch_no: '批次',
    action: '动作',
    success: '结果',
    message: '返回信息',
    value: '内容',
    label: '字段'
  }
  return labels[key] || key
}

function normalizeMessage(message = {}, fallbackRole = 'assistant') {
  return {
    id: message.id || message.message_id || '',
    role: String(message.role || fallbackRole),
    content: text(message.content || message.assistant_message || message.message),
    createdAt: message.createdAt || message.created_at || message.timestamp || '',
    interaction: normalizeInteraction(message),
    uiActions: normalizeUiActions(message),
    widgets: normalizeMessageWidgets(message)
  }
}

function normalizeSessionSummary(session = {}) {
  const roleResidentKey = session.roleResidentKey || session.role_resident_key || session.state?.roleResidentKey || session.state?.role_resident_key || null
  return {
    sessionId: String(session.sessionId || session.session_id || ''),
    title: session.title || `${warehouseAiConversationApi.roleLabels[roleResidentKey] || activeRoleLabel.value || '仓库人员'}对话`,
    updatedAt: session.updatedAt || session.updated_at || new Date().toISOString(),
    roleResidentKey,
    conversationKind: session.conversationKind || 'chat'
  }
}

function loadLocalSessions() {
  const rows = uni.getStorageSync(STORAGE_KEY_WAREHOUSE_AI_SESSIONS)
  localSessions.value = (Array.isArray(rows) ? rows : [])
    .map(normalizeSessionSummary)
    .filter((item) => item.sessionId)
    .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
}

function saveLocalSessions() {
  uni.setStorageSync(STORAGE_KEY_WAREHOUSE_AI_SESSIONS, localSessions.value.slice(0, 50))
}

function upsertLocalSession(session = {}) {
  const normalized = normalizeSessionSummary(session)
  if (!normalized.sessionId) return
  const next = [normalized, ...localSessions.value.filter((item) => item.sessionId !== normalized.sessionId)]
  localSessions.value = next.slice(0, 50)
  saveLocalSessions()
}

function removeLocalSession(sessionIdValue) {
  localSessions.value = localSessions.value.filter((item) => item.sessionId !== sessionIdValue)
  saveLocalSessions()
}

function dateGroup(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '更早'
  const start = (current) => new Date(current.getFullYear(), current.getMonth(), current.getDate()).getTime()
  const diff = Math.floor((start(new Date()) - start(date)) / 86400000)
  if (diff <= 0) return '今天'
  if (diff === 1) return '昨天'
  if (diff < 7) return '近七天'
  return '更早'
}

function formatRelativeTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const diffMinutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000))
  if (diffMinutes < 1) return '刚刚'
  if (diffMinutes < 60) return `${diffMinutes} 分钟`
  if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)} 小时`
  if (diffMinutes < 10080) return `${Math.floor(diffMinutes / 1440)} 天`
  return `${date.getMonth() + 1}/${date.getDate()}`
}

function applySessionMessages(state = {}) {
  const stateMessages = Array.isArray(state.messages) ? state.messages : []
  sessionState.value = { ...state }
  messages.value = stateMessages.map((message) => normalizeMessage(message)).filter(messageHasDisplayContent)
  applyWarehouseArrivalNotices(state)
  scrollBottom()
}

function applyResidentSessionState(state = {}) {
  sessionState.value = { ...state }
  messages.value = []
  applyWarehouseArrivalNotices(state)
}

function messageHasDisplayContent(message = {}) {
  return Boolean(message.content || getArray(message.widgets).length || getArray(message.uiActions).length || message.interaction)
}

function applyWarehouseArrivalNotices(state = {}) {
  const rows = Array.isArray(state.warehouse_arrival_notifications) ? state.warehouse_arrival_notifications : []
  residentArrivalNotices.value = rows.filter((item) => item && typeof item === 'object').map(normalizeResidentArrivalNotice)
  mergeWarehouseArrivalNotices()
}

function normalizeResidentArrivalNotice(notice = {}) {
  return {
    ...notice,
    source: 'resident',
    sourceTime: notice.createdAt || notice.created_at || ''
  }
}

function normalizeMessageCenterNotice(notice = {}) {
  const routeQuery = normalizeRouteQuery(notice.routeQuery || notice.route_query)
  const messageSource = notice.messageSource || notice.message_source || 'notice'
  const messageId = notice.messageId || notice.message_id || notice.id || ''
  return {
    ...notice,
    messageSource,
    messageId,
    source: 'message',
    id: notice.id || `message-${messageSource}-${messageId || notice.businessId || notice.business_id || notice.businessNo || notice.business_no || 'notice'}`,
    deliveryId: routeQuery.deliveryId || notice.businessId || notice.business_id || notice.deliveryId,
    deliveryNo: routeQuery.deliveryNo || notice.businessNo || notice.business_no || notice.deliveryNo,
    purchaseOrderNo: routeQuery.purchaseOrderNo || routeQuery.orderNo || notice.purchaseOrderNo || notice.businessNo || notice.business_no,
    supplierName: notice.supplierName || notice.operatorName || notice.operator_name || '供应商',
    title: notice.title || notice.messageTitle || notice.message_title || notice.businessTitle || notice.business_title || '',
    content: notice.content || notice.messageContent || notice.message_content || '',
    businessNo: notice.businessNo || notice.business_no || '',
    businessId: notice.businessId || notice.business_id || '',
    businessType: notice.businessType || notice.business_type || '',
    detailCount: notice.detailCount || notice.detail_count || '-',
    quantity: notice.quantity || notice.deliveryQty || '-',
    expectedArrivalTime: notice.expectedArrivalTime || notice.createTime || notice.create_time || '',
    receiveSiteName: notice.receiveSiteName || '',
    contentPreview: notice.contentPreview || notice.content_preview || notice.content || '',
    operationStatusLabel: notice.operationStatusLabel || notice.operation_status_label || '待到货确认',
    actionLabel: notice.actionLabel || notice.action_label || '确认到货',
    routePath: notice.routePath || notice.route_path || '',
    routeQuery,
    sourceTime: notice.createTime || notice.create_time || ''
  }
}

function responseRows(response = {}) {
  if (Array.isArray(response.rows)) return response.rows
  if (Array.isArray(response.data)) return response.data
  if (Array.isArray(response.data?.rows)) return response.data.rows
  return []
}

function normalizeRouteQuery(value) {
  if (!value) return {}
  if (typeof value === 'object') return { ...value }
  if (typeof value !== 'string') return {}
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch (error) {
    return {}
  }
}

function isSupplierDeliveryNotice(notice = {}) {
  return String(notice.businessType || notice.business_type || '') === 'purchase_supplier_delivery'
}

function mergeWarehouseArrivalNotices() {
  const seen = new Set()
  const merged = [...messageCenterArrivalNotices.value, ...residentArrivalNotices.value]
    .filter((item) => item && typeof item === 'object')
    .filter((item) => {
      const key = arrivalNoticeKey(item)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((left, right) => noticeTimeValue(right) - noticeTimeValue(left))
  warehouseArrivalNotices.value = merged.slice(0, 4)
}

function noticeTimeValue(notice = {}) {
  const value = notice.sourceTime || notice.createdAt || notice.created_at || notice.createTime || notice.create_time
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
}

async function loadWarehouseMessageNotices() {
  warehouseNoticeLoading.value = true
  warehouseNoticeError.value = ''
  try {
    const res = await systemMessageApi.listMessages({
      pageNum: 1,
      pageSize: 20,
      readStatus: 'all',
      messageType: 'business'
    })
    if (res.code !== API_CODE_SUCCESS) {
      warehouseNoticeError.value = res.message || '到货提醒加载失败，请稍后刷新'
      messageCenterArrivalNotices.value = []
      mergeWarehouseArrivalNotices()
      return
    }
    messageCenterArrivalNotices.value = responseRows(res)
      .map(normalizeMessageCenterNotice)
      .filter(isSupplierDeliveryNotice)
    mergeWarehouseArrivalNotices()
  } catch (error) {
    warehouseNoticeError.value = '到货提醒加载失败，请稍后刷新'
    messageCenterArrivalNotices.value = []
    mergeWarehouseArrivalNotices()
  } finally {
    warehouseNoticeLoading.value = false
  }
}

function openSessionDrawer() {
  loadLocalSessions()
  loadWarehouseMessageNotices()
  sessionDrawer.value?.open('left')
}

function closeSessionDrawer() {
  sessionDrawer.value?.close()
}

async function openResidentSession() {
  currentMode.value = 'todo'
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  closeSessionDrawer()
  await loadResidentSession()
}

async function openWarehouseNotices() {
  currentMode.value = 'notices'
  inputText.value = ''
  closeSessionDrawer()
  await loadWarehouseMessageNotices()
}

function startNewChat() {
  currentMode.value = 'chat'
  sessionId.value = ''
  roleQueueSummary.value = null
  sessionState.value = {}
  messages.value = []
  inputText.value = ''
  closeSessionDrawer()
}

async function openHistorySession(item = {}) {
  if (!item.sessionId) return
  currentMode.value = 'chat'
  roleQueueSummary.value = null
  sessionState.value = {}
  const historyRole = roleResidents.value.find((role) => normalizeRoleKey(role.key) === normalizeRoleKey(item.roleResidentKey))
  if (historyRole) activeRole.value = historyRole
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await warehouseAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载会话失败')
      removeLocalSession(item.sessionId)
      return
    }
    sessionId.value = res.data?.session_id || item.sessionId
    const state = res.state || res.data?.state || {}
    const stateRoleKey = normalizeRoleKey(state.roleResidentKey || state.role_resident_key || state.roleContextKey || state.role_context_key)
    const stateRole = roleResidents.value.find((role) => normalizeRoleKey(role.key) === stateRoleKey)
    if (stateRole) activeRole.value = stateRole
    applySessionMessages(state)
    upsertLocalSession({
      sessionId: sessionId.value,
      title: res.data?.title || item.title,
      roleResidentKey: stateRoleKey || item.roleResidentKey,
      updatedAt: new Date().toISOString()
    })
  } finally {
    loading.value = false
  }
}

async function deleteHistorySession(item = {}) {
  if (!item.sessionId) return
  const res = await warehouseAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) {
    toast.showErrorToast(res.message || '删除会话失败')
    return
  }
  removeLocalSession(item.sessionId)
  if (sessionId.value === item.sessionId) startNewChat()
}

function messageKey(message = {}, index) {
  return message.id || `${message.role}-${message.createdAt || index}-${index}`
}

function formatTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16)
  const pad = (current) => String(current).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function switchTodoRole(role = {}) {
  const nextRole = normalizeRoleResident(role)
  if (normalizeRoleKey(nextRole.key) === activeRoleKey.value && currentMode.value === 'todo') return
  activeRole.value = nextRole
  currentMode.value = 'todo'
  sessionId.value = ''
  todoSessionId.value = ''
  messages.value = []
  inputText.value = ''
  roleQueueSummary.value = null
  sessionState.value = {}
  closeSessionDrawer()
  await loadResidentSession()
}

function cellText(value, key) {
  if (value === null || value === undefined || value === '') return '-'
  if (key === 'success' && typeof value === 'boolean') return value ? '成功' : '失败'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.length ? value.map((item) => compactText(item) || JSON.stringify(item)).join('；') : '-'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}

function messageWidgetsToRender(message) {
  return getArray(message.widgets).filter(Boolean)
}

function widgetTypeClass(widget) {
  const type = compactText(widget?.type).replace(/[^A-Za-z0-9_-]+/g, '-')
  return type ? `widget-type-${type}` : 'widget-type-default'
}

function widgetTitle(widget) {
  return compactText(widget?.title || widget?.name) || '仓库业务卡片'
}

function widgetSubtitle(widget) {
  return compactText(widget?.subtitle || widget?.description)
}

function widgetMessage(widget) {
  return compactText(widget?.message || widget?.summary)
}

function widgetBadges(widget) {
  return getArray(widget?.badges).map((item) => compactText(item)).filter(Boolean)
}

function widgetStats(widget) {
  return getArray(widget?.stats).filter((stat) => getRecord(stat))
}

function widgetStatLabel(stat) {
  return compactText(stat?.label || stat?.name || stat?.key)
}

function widgetStatValue(stat) {
  const value = stat?.value ?? stat?.count ?? stat?.total
  return value === null || value === undefined || value === '' ? '-' : String(value)
}

function widgetSections(widget) {
  return getArray(widget?.sections).filter((section) => getRecord(section))
}

function widgetRows(section) {
  return getArray(section?.rows).map((row) => getRecord(row)).filter(Boolean)
}

function widgetColumns(section, widget = {}) {
  const rows = widgetRows(section)
  const baseColumns = normalizeWidgetColumns(section?.columns, rows)
  const columns = isWarehouseInventoryWidget(widget)
    ? baseColumns.filter((column) => column.key !== 'children')
    : baseColumns
  return isMaterialDetailSection(rows, columns) ? MATERIAL_DETAIL_COLUMNS : columns
}

function widgetDisplayRows(section, widget = {}) {
  const rows = widgetRows(section)
  return isWarehouseInventoryWidget(widget) && rows.some((row) => treeChildRows(row).length)
    ? flattenWidgetRows(rows)
    : rows.map((row, index) => ({ row, depth: 0, key: String(index) }))
}

function widgetSectionTitle(section) {
  return compactText(section?.title || section?.name) || '明细'
}

function widgetSectionMeta(section) {
  const rows = widgetRows(section)
  const total = section?.total ?? rows.length
  const unit = compactText(section?.unit) || '项'
  if (section?.truncated) return `显示前 ${rows.length} / ${total} ${unit}`
  if (Number(total) > rows.length) return `共 ${total} ${unit}`
  return `${rows.length} ${unit}`
}

function widgetEmptyText(section) {
  return compactText(section?.emptyText || section?.empty_text) || '暂无数据'
}

function widgetTableStyle(section, widget = {}) {
  return { width: `${Math.max(widgetColumns(section, widget).length, 4) * 176}rpx` }
}

function widgetRowStyle(section, widget = {}) {
  return { gridTemplateColumns: `repeat(${Math.max(widgetColumns(section, widget).length || 1, 1)}, minmax(0, 1fr))` }
}

function uiActionLabel(action) {
  return compactText(action?.title || action?.label || action?.actionType || action?.action_type) || '待处理动作'
}

function uiActionDescription(action) {
  return compactText(action?.description || action?.desc || action?.prompt)
}

function uiActionClass(action) {
  const risk = compactText(action?.riskLevel || action?.risk_level || 'low').toLowerCase()
  if (risk === 'high') return 'risk-high'
  if (risk === 'medium') return 'risk-medium'
  return 'risk-low'
}

function uiActionPrompt(action) {
  const payload = getRecord(action?.payload) || {}
  return compactText(action?.prompt || action?.question || payload.prompt || payload.question || action?.title || action?.label)
}

function canRunUiAction(action) {
  return compactText(action?.actionType || action?.action_type) === 'chat.suggested_question.send' && Boolean(uiActionPrompt(action))
}

function handleUiAction(action) {
  if (!canRunUiAction(action) || busy.value) return
  if (currentMode.value === 'todo') {
    toast.showErrorToast('待办事项页不支持输入消息，请先新建对话')
    return
  }
  inputText.value = uiActionPrompt(action)
  scrollBottom()
}

function shouldShowInteractionCard(message) {
  return Boolean(message?.interaction)
}

function interactionTitle(interaction) {
  return compactText(interaction?.title || interaction?.name) || '需要确认'
}

function interactionMessage(interaction) {
  return compactText(interaction?.message || interaction?.description)
}

function interactionRisk(interaction) {
  return compactText(interaction?.riskLevel || interaction?.risk_level || 'low').toLowerCase()
}

function interactionRiskClass(interaction) {
  const risk = interactionRisk(interaction)
  if (risk === 'high') return 'risk-high'
  if (risk === 'medium') return 'risk-medium'
  return 'risk-low'
}

function interactionRiskLabel(interaction) {
  const risk = interactionRisk(interaction)
  if (risk === 'high') return '高风险'
  if (risk === 'medium') return '需确认'
  return '低风险'
}

function interactionOptions(interaction) {
  return getArray(interaction?.options).map((option, index) => {
    const record = getRecord(option) || {}
    return {
      label: compactText(record.label || record.title || record.name || record.value) || `选项 ${index + 1}`,
      value: record.value ?? record.key ?? index,
      description: compactText(record.description || record.desc)
    }
  })
}

function interactionPreviewRows(interaction) {
  return getArray(interaction?.previewRows || interaction?.preview_rows).map((row) => getRecord(row)).filter(Boolean).slice(0, 6)
}

function interactionPreviewColumns(interaction) {
  const rows = interactionPreviewRows(interaction)
  return normalizeWidgetColumns(interaction?.tableColumns || interaction?.table_columns, rows).slice(0, 6)
}

function interactionPreviewTableStyle(interaction) {
  return { width: `${Math.max(interactionPreviewColumns(interaction).length, 4) * 176}rpx` }
}

function interactionPreviewRowStyle(interaction) {
  return { gridTemplateColumns: `repeat(${Math.max(interactionPreviewColumns(interaction).length || 1, 1)}, minmax(0, 1fr))` }
}

function interactionSummaryItems(interaction) {
  const values = getRecord(interaction?.values) || {}
  const schema = getArray(interaction?.schema)
  if (schema.length) {
    return schema.slice(0, 4).map((field, index) => {
      const record = getRecord(field) || {}
      const key = compactText(record.name || record.prop || `field_${index}`)
      return { label: compactText(record.label || key) || `字段 ${index + 1}`, value: cellText(values[key], key) }
    })
  }
  return Object.keys(values)
    .filter((key) => !['idempotencyKey', 'idempotency_key'].includes(key))
    .slice(0, 4)
    .map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
}

function interactionActionType(interaction = {}) {
  return compactText(interaction.actionType || interaction.action_type || interaction.type)
}

function canSubmitInteraction(interaction = {}) {
  return interactionActionType(interaction) === 'warehouse.query.select_warehouse'
}

function interactionSubmitLabel(interaction) {
  return compactText(interaction?.submitLabel || interaction?.submit_label) || '提交'
}

function interactionFootText(interaction = {}) {
  if (interactionActionType(interaction) === 'warehouse.query.select_warehouse') {
    return '选择仓库后将生成下一条零件明细查询。'
  }
  return '该确认项已单独展示，请按提示在 ERP 或对应业务页面继续处理。'
}

function warehouseSelectionPrompt(interaction = {}, selectedValue) {
  const values = getRecord(interaction.values) || {}
  const moldNo = compactText(values.moldNo || values.mold_no)
  const warehouseName = compactText(selectedValue)
  if (!warehouseName || !moldNo) return ''
  return `查看 ${warehouseName} ${moldNo} 零件明细`
}

function submitInteraction(interaction = {}, selectedValue) {
  if (interactionActionType(interaction) !== 'warehouse.query.select_warehouse') {
    toast.showErrorToast('该操作请在 ERP 或对应业务页面处理')
    return
  }
  const prompt = warehouseSelectionPrompt(interaction, selectedValue)
  if (!prompt) {
    toast.showErrorToast('缺少仓库或模具号，无法继续查询')
    return
  }
  if (currentMode.value === 'todo') {
    toast.showErrorToast('待办事项页不支持输入消息，请先新建对话')
    return
  }
  inputText.value = prompt
  scrollBottom()
}

function arrivalNoticeKey(notice = {}) {
  if (notice.messageSource && notice.messageId) return `${notice.messageSource}-${notice.messageId}`
  return notice.id || `${notice.purchaseOrderNo || 'order'}-${notice.deliveryNo || notice.deliveryId || notice.createdAt || 'notice'}`
}

function arrivalNoticeTitle(notice = {}) {
  return displayText(notice.title || notice.messageTitle || notice.message_title, displayText(notice.businessNo || notice.deliveryNo, '供应商发货提醒'))
}

function arrivalNoticeDesc(notice = {}) {
  if (notice.contentPreview || notice.content) return notice.contentPreview || notice.content
  if (notice.businessNo || notice.deliveryNo) return notice.businessNo || notice.deliveryNo
  const site = displayText(notice.receiveSiteName || notice.receiverAddress, '未返回收货点')
  const logistics = notice.logisticsNo ? `，物流/车牌 ${notice.logisticsNo}` : ''
  const expected = notice.expectedArrivalTime ? `，预计到货 ${formatNoticeTime(notice.expectedArrivalTime)}` : ''
  return `收货点 ${site}${logistics}${expected}`
}

function formatQuantity(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return displayText(value, '0')
  return String(Number(number.toFixed(3))).replace(/\.0+$/, '')
}

function hasNoticeValue(value) {
  return value !== undefined && value !== null && String(value).trim() !== '' && String(value).trim() !== '-'
}

function formatNoticeTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16)
  const pad = (current) => String(current).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function noticeQuery(notice = {}) {
  const routeQuery = normalizeRouteQuery(notice.routeQuery || notice.route_query)
  const deliveryId = routeQuery.deliveryId || notice.deliveryId || notice.delivery_id || notice.businessId || notice.business_id || ''
  const deliveryNo = routeQuery.deliveryNo || notice.deliveryNo || notice.delivery_no || notice.businessNo || notice.business_no || ''
  const query = {
    ...routeQuery,
    from: routeQuery.from || 'message',
    t: String(Date.now())
  }
  if (deliveryId) {
    query.deliveryId = String(deliveryId)
    query.autoOpen = query.autoOpen || '1'
  }
  if (deliveryNo) query.deliveryNo = String(deliveryNo)
  if (notice.purchaseOrderNo && !query.purchaseOrderNo) query.purchaseOrderNo = String(notice.purchaseOrderNo)
  return stringifyQuery(query)
}

function stringifyQuery(query = {}) {
  return Object.keys(query)
    .filter((key) => query[key] !== undefined && query[key] !== null && String(query[key]).trim() !== '')
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(query[key])}`)
    .join('&')
}

function openArrivalNotice(notice = {}) {
  markArrivalNoticeRead(notice)
  const query = noticeQuery(notice)
  uni.navigateTo({
    url: `/pages/quality/exceptionCenter/index?sourceType=warehouse&scene=arrival_confirm${query ? `&${query}` : ''}`
  })
}

function openInboundFromNotice(notice = {}) {
  markArrivalNoticeRead(notice)
  const routeQuery = normalizeRouteQuery(notice.routeQuery || notice.route_query)
  const deliveryId = routeQuery.deliveryId || notice.deliveryId || notice.delivery_id || notice.businessId || notice.business_id || ''
  const deliveryNo = routeQuery.deliveryNo || notice.deliveryNo || notice.delivery_no || notice.businessNo || notice.business_no || ''
  const query = {
    ...routeQuery,
    supplierEntry: '1',
    from: routeQuery.from || 'message',
    t: String(Date.now())
  }
  delete query.autoOpen
  if (deliveryId) query.deliveryId = String(deliveryId)
  if (deliveryNo) query.deliveryNo = String(deliveryNo)
  if (notice.purchaseOrderNo && !query.purchaseOrderNo) query.purchaseOrderNo = String(notice.purchaseOrderNo)
  const queryString = stringifyQuery(query)
  uni.navigateTo({ url: `/pages/material-inbound/index${queryString ? `?${queryString}` : ''}` })
}

async function markArrivalNoticeRead(notice = {}) {
  if (!notice.messageId || notice.readFlag || notice.supportsRead === false) return
  try {
    await systemMessageApi.markRead({
      messageSource: notice.messageSource || 'notice',
      messageId: notice.messageId
    })
    notice.readFlag = true
  } catch (error) {
    // 业务跳转优先，已读失败不阻断仓库处理。
  }
}

function scrollBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'message-bottom'
    })
  })
}

async function loadResidentSession() {
  loading.value = true
  todoStatus.value = ''
  const role = activeRoleContext.value
  try {
    const [res, queueRes] = await Promise.all([
      warehouseAiConversationApi.getResidentSession(role),
      warehouseAiConversationApi.getRoleQueueSummary(role),
      loadWarehouseMessageNotices()
    ])
    roleQueueSummary.value = queueRes.code === API_CODE_SUCCESS ? queueRes.data : null
    if (res.code !== API_CODE_SUCCESS) {
      todoStatus.value = res.message || `加载${role.label}待办失败`
      toast.showErrorToast(todoStatus.value)
      return
    }
    if (currentMode.value === 'todo') todoSessionId.value = res.data?.session_id || todoSessionId.value
    const state = res.state || res.data?.state || {}
    if (currentMode.value === 'todo') applyResidentSessionState(state)
  } finally {
    loading.value = false
  }
}

async function refreshCurrentSessionMessages() {
  if (!sessionId.value) return false
  const res = await warehouseAiConversationApi.getSession(sessionId.value)
  if (res.code !== API_CODE_SUCCESS) return false
  applySessionMessages(res.state || res.data?.state || {})
  return true
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || busy.value) return
  if (currentMode.value !== 'chat') {
    toast.showErrorToast('待办事项页不支持输入消息，请先新建对话')
    return
  }
  const role = activeRoleContext.value
  const shouldCreateNewChat = !sessionId.value
  const shouldResetMessages = shouldCreateNewChat
  sending.value = true
  messages.value = shouldResetMessages ? [{ role: 'user', content, createdAt: new Date().toISOString() }] : [...messages.value, { role: 'user', content, createdAt: new Date().toISOString() }]
  inputText.value = ''
  scrollBottom()
  try {
    if (shouldCreateNewChat) {
      const created = await warehouseAiConversationApi.createChatSession(content.slice(0, 30) || `${role.label}对话`, role)
      if (created.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(created.message || `创建${role.label} AI 对话失败`)
        return
      }
      sessionId.value = created.data?.session_id || ''
      currentMode.value = 'chat'
      roleQueueSummary.value = null
      upsertLocalSession({
        sessionId: sessionId.value,
        title: created.data?.title || content.slice(0, 30) || `${role.label}对话`,
        roleResidentKey: role.key,
        updatedAt: new Date().toISOString()
      })
    }
    if (!sessionId.value) {
      toast.showErrorToast(`缺少${role.label} AI 会话，无法发送消息`)
      return
    }
    const res = await warehouseAiConversationApi.sendMessage(sessionId.value, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      return
    }
    if (currentMode.value === 'chat') {
      const existing = localSessions.value.find((item) => item.sessionId === sessionId.value)
      upsertLocalSession({
        sessionId: sessionId.value,
        title: existing?.title || content.slice(0, 30) || `${role.label}对话`,
        roleResidentKey: role.key,
        updatedAt: new Date().toISOString()
      })
    }
    const refreshed = await refreshCurrentSessionMessages()
    if (!refreshed) {
      const assistantText = res.data?.assistant_message || res.data?.assistantMessage || res.data?.message || ''
      const fallbackMessage = normalizeMessage({
        role: 'assistant',
        content: assistantText,
        createdAt: new Date().toISOString(),
        widgets: res.data?.widgets || [],
        uiActions: res.data?.ui_actions || res.data?.uiActions || [],
        interaction: res.data?.interaction || null
      })
      if (messageHasDisplayContent(fallbackMessage)) messages.value = [...messages.value, fallbackMessage]
    }
    scrollBottom()
  } finally {
    sending.value = false
  }
}

async function initPage() {
  const ok = await authGuard([
    'ai:procurementConversation:warehouseUser',
    'purchase:arrivalConfirm:list',
    'warehouse:inbound:list',
    'warehouse:inboundAllocation:list',
    'warehouse:inventory:list',
    'warehouse:stock:list',
    'system:warehouse:list'
  ])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  const pages = getCurrentPages()
  const currentPage = pages[pages.length - 1] || {}
  const requestedRole = roleFromOptions(currentPage.options || currentPage.$page?.options || null)
  await loadErpRoleResidents(requestedRole)
  await loadResidentSession()
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'notices') {
    loadWarehouseMessageNotices()
  } else if (currentMode.value === 'todo') {
    loadResidentSession()
  } else if (sessionId.value) {
    refreshCurrentSessionMessages()
  } else {
    loadWarehouseMessageNotices()
  }
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); background:#eef2f7; display:flex; flex-direction:column; }
.chat-head { flex:0 0 auto; gap:12rpx; padding:20rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:flex-start; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:800; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.icon-btn { width:64rpx; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin-left:-6rpx; border-radius:14rpx; background:transparent; }
.menu-btn:active { background:#eef4ff; }
.message-scroll { flex:1; min-height:0; box-sizing:border-box; }
.message-content-inner { min-height:100%; padding:26rpx 0 20rpx; box-sizing:border-box; }
.home-panel { margin:0 24rpx 20rpx; padding:24rpx; border:1rpx solid #d9e2ef; border-radius:16rpx; background:#fff; box-shadow:0 12rpx 30rpx rgba(15,23,42,.05); }
.home-badge { display:block; align-self:center; max-width:100%; margin:0 auto 10rpx; padding:6rpx 18rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:22rpx; font-weight:800; text-align:center; box-sizing:border-box; }
.home-title { display:block; text-align:center; font-size:42rpx; line-height:1.25; font-weight:900; color:#0f172a; }
.home-desc { display:block; margin-top:10rpx; text-align:center; font-size:24rpx; line-height:1.5; color:#64748b; }
.role-switcher { display:flex; flex-wrap:wrap; justify-content:center; gap:12rpx; margin-top:22rpx; }
.role-chip { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 24rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#334155; font-size:23rpx; font-weight:800; display:flex; align-items:center; justify-content:center; }
.role-chip.active { border-color:#86b7ff; background:#eaf2ff; color:#1d4ed8; }
.role-chip[disabled] { opacity:.65; }
.role-guidance { margin-top:22rpx; padding:16rpx 18rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; display:flex; align-items:flex-start; gap:12rpx; }
.role-guidance-icon { flex:0 0 40rpx; width:40rpx; height:40rpx; border-radius:10rpx; background:#dbeafe; display:flex; align-items:center; justify-content:center; box-sizing:border-box; }
.role-guidance-copy { flex:1; min-width:0; display:block; color:#334155; font-size:22rpx; line-height:1.45; }
.ai-disclaimer { display:block; margin-top:14rpx; color:#94a3b8; font-size:20rpx; line-height:1.35; }
.warehouse-notice-page { margin:0 24rpx 20rpx; padding:20rpx; border:1rpx solid #d9e2ef; border-radius:16rpx; background:#fff; box-shadow:0 12rpx 30rpx rgba(15,23,42,.05); }
.notice-head { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.notice-title { display:block; font-size:27rpx; font-weight:900; color:#0f172a; }
.notice-subtitle { display:block; margin-top:5rpx; font-size:21rpx; color:#64748b; }
.notice-refresh { flex:0 0 auto; height:52rpx; min-height:52rpx; margin:0; padding:0 18rpx; border:0; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.notice-refresh[disabled] { color:#94a3b8; background:#f8fafc; opacity:1; }
.notice-list { display:grid; gap:12rpx; margin-top:14rpx; }
.notice-card { padding:16rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-sizing:border-box; }
.notice-card-main { min-width:0; }
.notice-card-title { display:flex; align-items:center; gap:10rpx; min-width:0; }
.notice-card-title text:first-child { flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:24rpx; font-weight:900; color:#0f172a; }
.notice-status { flex:0 0 auto; padding:5rpx 10rpx; border-radius:999rpx; background:#fff7ed; color:#c2410c; font-size:19rpx; font-weight:900; }
.notice-card-desc { display:block; margin-top:8rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.notice-meta { display:flex; gap:8rpx; flex-wrap:wrap; margin-top:10rpx; }
.notice-meta text { padding:5rpx 10rpx; border-radius:999rpx; background:#f8fafc; color:#64748b; font-size:20rpx; }
.notice-actions { display:flex; gap:10rpx; margin-top:14rpx; }
.notice-primary-btn,.notice-secondary-btn { flex:1; height:58rpx; min-height:58rpx; margin:0; padding:0 12rpx; border:0; border-radius:12rpx; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.notice-primary-btn { background:#2563eb; color:#fff; }
.notice-secondary-btn { background:#fff; color:#334155; border:1rpx solid #dbe4ef; }
.notice-loading,.notice-error,.notice-empty { margin-top:16rpx; padding:28rpx 18rpx; border-radius:12rpx; background:#f8fafc; text-align:center; }
.notice-loading text,.notice-empty text { color:#94a3b8; font-size:23rpx; line-height:1.45; }
.notice-error text { color:#c2410c; font-size:23rpx; line-height:1.45; }
.queue-panel { margin:0 24rpx 20rpx; padding:20rpx; border:1rpx solid #d9e2ef; border-radius:16rpx; background:#fff; box-shadow:0 12rpx 30rpx rgba(15,23,42,.05); }
.queue-head { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.queue-title { display:block; color:#0f172a; font-size:27rpx; line-height:1.35; font-weight:900; }
.queue-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.queue-refresh { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#334155; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.queue-refresh[disabled] { background:#f8fafc; color:#94a3b8; opacity:1; }
.queue-list { display:grid; gap:10rpx; margin-top:14rpx; }
.queue-item { min-width:0; padding:14rpx 16rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; }
.queue-item text:first-child { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.queue-item text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.35; }
.queue-empty { margin-top:14rpx; padding:16rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; }
.queue-empty text:first-child { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; }
.queue-empty text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.35; }
.workbench-note { margin:0 24rpx 20rpx; padding:20rpx; border:1rpx solid #d9e2ef; border-radius:14rpx; background:#fff; box-shadow:0 12rpx 30rpx rgba(15,23,42,.04); }
.workbench-note text:first-child { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; }
.workbench-note text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.empty-state { min-height:140rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.message-row,.input-bar { display:flex; align-items:center; }
.message-row { align-items:flex-start; margin-bottom:28rpx; padding:0 16rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:64rpx; height:64rpx; margin:0 14rpx; border-radius:50%; background:#94a3b8; display:flex; align-items:center; justify-content:center; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:23rpx; font-weight:900; }
.bubble-wrap { max-width:72%; min-width:0; }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; }
.is-user .message-meta { justify-content:flex-end; }
.message-meta text { font-size:21rpx; color:#64748b; }
.bubble { display:inline-block; max-width:100%; padding:19rpx 23rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.is-user .bubble { background:#2563eb; }
.message-content { display:block; font-size:27rpx; line-height:1.55; color:#334155; white-space:pre-wrap; word-break:break-word; }
.is-user .message-content { color:#fff; }
.ai-widget-card,.interaction-card { width:100%; margin-top:12rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-card.widget-type-warehouse-inventory-query { gap:14rpx; }
.ai-widget-head,.interaction-head { min-width:0; display:flex; align-items:flex-start; justify-content:space-between; gap:10rpx; }
.interaction-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.ai-widget-icon,.ui-action-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.ai-widget-title-wrap,.ui-action-body { flex:1; min-width:0; display:grid; gap:3rpx; }
.ai-widget-title,.ui-action-title,.interaction-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ai-widget-subtitle,.ui-action-desc,.interaction-message { display:block; color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.interaction-risk { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.ai-widget-badges { flex:0 1 auto; min-width:0; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6rpx; }
.ai-widget-badges text { padding:3rpx 10rpx; border-radius:999rpx; background:#eff6ff; border:1rpx solid #bfdbfe; color:#2563eb; font-size:19rpx; font-weight:800; line-height:1.35; }
.ai-widget-stats { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.ai-widget-stats view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; text-align:center; }
.ai-widget-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ai-widget-stats text:first-child { color:#0f172a; font-size:25rpx; line-height:1.25; font-weight:900; }
.ai-widget-stats text:last-child { margin-top:3rpx; color:#64748b; font-size:19rpx; }
.ai-widget-message { display:block; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.widget-stack,.ui-action-list,.interaction-options { width:100%; margin-top:12rpx; display:grid; gap:10rpx; }
.ai-widget-section { min-width:0; display:grid; gap:8rpx; }
.ai-widget-section.warehouse-list-section { gap:10rpx; }
.ai-widget-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.ai-widget-section-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.ai-widget-section-head text:last-child { flex:0 0 auto; color:#64748b; font-size:20rpx; line-height:1.35; }
.ai-widget-table-scroll { width:100%; min-width:0; }
.ai-widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.ai-widget-row { display:grid; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.ai-widget-row:last-child { border-bottom:0; }
.ai-widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-row text:last-child { border-right:0; }
.ai-widget-row.tree-row { background:#fbfdff; }
.ai-widget-row.tree-row text:first-child { color:#475569; }
.ai-widget-row-head { background:#f8fafc; }
.ai-widget-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.ai-widget-empty { display:block; padding:18rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; color:#94a3b8; font-size:22rpx; text-align:center; }
.warehouse-chip-list { display:flex; flex-wrap:wrap; gap:10rpx; }
.warehouse-chip-list text { padding:12rpx 18rpx; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#fff; color:#0f172a; font-size:23rpx; line-height:1.25; box-shadow:0 2rpx 6rpx rgba(15,23,42,.04); }
.ui-action-chip { padding:12rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; display:flex; align-items:flex-start; gap:10rpx; box-sizing:border-box; }
.ui-action-chip.clickable { background:#eff6ff; border-color:#bfdbfe; }
.ui-action-chip.risk-medium,.interaction-card.risk-medium { border-color:#fed7aa; background:#fff7ed; }
.ui-action-chip.risk-high,.interaction-card.risk-high { border-color:#fecaca; background:#fef2f2; }
.risk-medium .interaction-risk { background:#ffedd5; color:#c2410c; }
.risk-high .interaction-risk { background:#fee2e2; color:#b91c1c; }
.interaction-summary { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.interaction-summary view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; border:1rpx solid #e2e8f0; }
.interaction-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.interaction-summary text:first-child { color:#64748b; font-size:19rpx; }
.interaction-summary text:last-child { margin-top:3rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-option { width:100%; margin:0; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-sizing:border-box; text-align:left; }
.interaction-option text:first-child { display:block; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-option text:last-child { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.35; }
.card-actions { margin-top:14rpx; display:flex; justify-content:flex-end; gap:10rpx; }
.primary-action { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:0; border-radius:12rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:900; }
.primary-action[disabled],.interaction-option[disabled] { background:#e5e7eb; color:#94a3b8; border-color:#e5e7eb; opacity:1; }
.interaction-foot { display:block; color:#64748b; font-size:20rpx; line-height:1.4; text-align:right; }
.typing-row { margin-bottom:24rpx; }
.typing-bubble { min-width:104rpx; padding:22rpx 24rpx; }
.typing-dots { height:18rpx; display:flex; align-items:center; gap:8rpx; }
.typing-dot { width:10rpx; height:10rpx; border-radius:50%; background:#94a3b8; animation:typingPulse 1.2s ease-in-out infinite; }
.typing-dot:nth-child(2) { animation-delay:.16s; }
.typing-dot:nth-child(3) { animation-delay:.32s; }
@keyframes typingPulse {
  0%,80%,100% { opacity:.35; transform:translateY(0); }
  40% { opacity:1; transform:translateY(-5rpx); }
}
.bottom-anchor { height:24rpx; }
.input-bar { flex:0 0 auto; align-items:flex-end; gap:18rpx; padding:20rpx 26rpx calc(20rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.textbox { flex:1; min-width:0; min-height:40px; max-height:220px; padding:10rpx 16rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; overflow-y:auto; display:flex; flex-direction:column; align-items:stretch; }
.message-input { width:100%; height:24px; min-height:24px; padding:0; border:0; background:transparent; font-size:27rpx; line-height:24px; color:#0f172a; box-sizing:border-box; }
.message-input-placeholder { color:#94a3b8; font-size:27rpx; line-height:24px; }
.send-btn { flex:0 0 auto; width:132rpx; height:40px; min-height:40px; margin:0; padding:0; border:0; border-radius:16rpx; background:#2563eb; color:#fff; font-size:27rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.send-btn[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
.head-actions { display:flex; align-items:center; gap:10rpx; }
.session-drawer { width:560rpx; max-width:82vw; height:100vh; padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { font-size:30rpx; font-weight:900; color:#0f172a; }
.drawer-nav { flex:0 0 auto; padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; min-height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; }
.drawer-link.active { background:#e8eef6; }
.drawer-link text { margin-left:12rpx; font-size:25rpx; font-weight:800; color:#334155; }
.drawer-link em { margin-left:auto; min-width:34rpx; height:34rpx; padding:0 8rpx; border-radius:999rpx; background:#2563eb; color:#fff; font-size:20rpx; line-height:34rpx; font-style:normal; font-weight:900; text-align:center; box-sizing:border-box; }
.drawer-section { flex:1; min-height:0; padding-top:18rpx; overflow:hidden; }
.drawer-section-title { display:flex; align-items:center; padding:0 14rpx 12rpx; }
.drawer-section-title text { margin-left:10rpx; color:#64748b; font-size:24rpx; font-weight:900; }
.session-empty { padding:24rpx 14rpx; color:#94a3b8; font-size:23rpx; }
.session-group { margin-bottom:18rpx; }
.session-group-label { display:block; padding:8rpx 14rpx; color:#94a3b8; font-size:21rpx; }
.session-item { min-height:72rpx; padding:12rpx 10rpx 12rpx 18rpx; border-radius:14rpx; display:flex; align-items:center; background:transparent; }
.session-item.active { background:#eaf2ff; }
.session-item-main { flex:1; min-width:0; }
.session-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-time { display:block; margin-top:4rpx; color:#94a3b8; font-size:21rpx; }
.session-delete { flex:0 0 auto; width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
.drawer-foot { flex:0 0 auto; height:70rpx; padding:0 14rpx; border-top:1rpx solid #e2e8f0; display:flex; align-items:center; color:#64748b; }
.drawer-foot text { margin-left:12rpx; font-size:25rpx; font-weight:800; }
button::after { border:0; }
</style>
