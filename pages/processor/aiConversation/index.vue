<template>
  <view class="page">
    <workbench-reminder />
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">加工商 AI 对话</text>
        <text class="chat-subtitle">{{ currentMode === 'todo' ? '加工商常驻会话' : '新对话 / 历史会话' }} · 加工任务、进度反馈、异常协同</text>
      </view>
      <view class="head-actions">
        <button class="icon-btn" @click="startNewChat">
          <uni-icons type="plusempty" size="18" color="#2563eb" />
        </button>
        <agent-notification-bell ref="notificationBell" role-resident="processor" @open="handleNotificationOpen" />
      </view>
    </view>

    <view class="mode-tabs">
      <button :class="modeClass('todo')" @click="openResidentSession">
        <uni-icons type="checkbox" size="16" color="#334155" />
        <text>待办事项</text>
      </button>
      <button :class="modeClass('orderCenter')" @click="openOrderCenter">
        <uni-icons type="list" size="16" color="#334155" />
        <text>订单中心</text>
      </button>
      <button :class="modeClass('chat')" @click="startNewChat">
        <uni-icons type="plusempty" size="16" color="#334155" />
        <text>新对话</text>
      </button>
    </view>

    <scroll-view
      class="message-scroll"
      scroll-y
      :scroll-into-view="scrollIntoView"
      :scroll-with-animation="true"
    >
      <view class="message-content-inner">
        <template v-if="currentMode === 'todo'">
        <view class="home-panel">
          <view class="role-mark">
            <uni-icons type="compose" size="24" color="#2f7df6" />
          </view>
          <text class="home-badge">ERP AI 管理入口 · 加工商</text>
          <text class="home-title">加工商工作台</text>
          <text class="home-desc">输入一句话，跟进加工任务、交期进度、异常反馈或外协协同确认。</text>

          <view class="lane-grid">
            <view class="lane-card">
              <text class="lane-title">加工任务</text>
              <text class="lane-desc">查看当前加工任务、图纸要求和交付节点。</text>
            </view>
            <view class="lane-card">
              <text class="lane-title">进度反馈</text>
              <text class="lane-desc">更新交付进度和加工异常。</text>
            </view>
          </view>

          <view class="feature-row">
            <text>加工订单</text>
            <text>加工进度</text>
            <text>主动提醒</text>
          </view>
        </view>

        <view class="workflow-panel">
          <view class="workflow-head">
            <view>
              <text class="workflow-title">加工商待办工作台</text>
              <text class="workflow-subtitle">同步 ERP AI 管理“加工商 AI 对话”，角色参数为 processor。</text>
            </view>
          </view>

          <view class="workflow-section">
            <view class="section-title">
              <text>常用事项</text>
              <text>对应 AI 管理中的加工商角色入口。</text>
            </view>
            <view class="task-tabs">
              <button v-for="item in actionCards" :key="item.key" class="task-tab" :disabled="busy" @click="handleAction(item)">
                <text>{{ item.title }}</text>
                <text>{{ item.desc }}</text>
              </button>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'todo' && roleQueueItems.length" class="queue-panel">
          <view class="queue-head">
            <view>
              <text class="queue-title">{{ roleQueueSummary?.label || '加工商待办' }}</text>
              <text class="queue-subtitle">待处理 {{ roleQueueSummary?.pendingCount || roleQueueItems.length }} 项</text>
            </view>
          </view>
          <view class="queue-list">
            <view v-for="item in roleQueueItems" :key="item.id || item.title" class="queue-item">
              <text>{{ item.title }}</text>
              <text>{{ item.subtitle || item.kind || '待跟进' }}</text>
            </view>
          </view>
        </view>

        </template>

        <view v-else-if="currentMode === 'orderCenter'" class="processor-order-page">
          <view class="processor-order-head">
            <view>
              <text class="processor-order-title">加工商订单中心</text>
              <text class="processor-order-subtitle">查看加工订单、进度、报价、收货和发货业务。</text>
            </view>
            <button class="small-action" @click="openOrderCenter">刷新</button>
          </view>
          <view class="processor-order-list">
            <button v-for="item in processorOrderEntries" :key="item.path" class="processor-order-card" @click="openOrderCenterEntry(item)">
              <view>
                <text>{{ item.label }}</text>
                <text>{{ processorOrderDescription(item) }}</text>
              </view>
              <uni-icons type="right" size="16" color="#64748b" />
            </button>
          </view>
        </view>

        <view v-else-if="currentMode === 'chat' && !messages.length" class="processor-chat-home">
          <view class="processor-chat-title-wrap">
            <text class="processor-chat-title">有什么我能帮你的吗？</text>
            <text class="processor-chat-subtitle">AI 可能会犯错，请核实重要信息。</text>
          </view>
          <view class="processor-prompt-groups">
            <view v-for="group in processorPromptGroups" :key="group.title" class="processor-prompt-group">
              <text class="processor-prompt-title">{{ group.title }}</text>
              <view class="processor-prompt-list">
                <button v-for="prompt in group.items" :key="prompt" @click="sendPrompt(prompt)">{{ prompt }}</button>
              </view>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'chat' && loading && !messages.length" class="empty-state">
          <text>加载加工商 AI 对话中...</text>
        </view>

        <view v-if="currentMode === 'chat'" v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
          <view class="avatar">
            <text>{{ message.role === 'user' ? '加' : 'AI' }}</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>{{ message.role === 'user' ? '加工商' : '加工助手' }}</text>
              <text>{{ formatTime(message.createdAt) }}</text>
            </view>
            <view v-if="message.content" class="bubble">
              <text class="message-content">{{ message.content }}</text>
            </view>

            <view v-if="messageWidgetsToRender(message).length" class="widget-stack">
              <view v-for="(widget, widgetIndex) in messageWidgetsToRender(message)" :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`" :class="['ai-widget-card', widgetTypeClass(widget)]">
                <view class="ai-widget-head">
                  <view class="ai-widget-icon"><uni-icons type="compose" size="16" color="#2563eb" /></view>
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

                <view v-for="(section, sectionIndex) in widgetSections(widget)" :key="`${widgetSectionTitle(section)}-${sectionIndex}`" class="ai-widget-section">
                  <view class="ai-widget-section-head">
                    <text>{{ widgetSectionTitle(section) }}</text>
                    <text v-if="widgetSectionMeta(section)">{{ widgetSectionMeta(section) }}</text>
                  </view>
                  <scroll-view v-if="widgetRows(section).length" class="ai-widget-table-scroll" scroll-x>
                    <view class="ai-widget-table" :style="widgetTableStyle(section)">
                      <view class="ai-widget-row ai-widget-row-head" :style="widgetRowStyle(section)">
                        <text v-for="column in widgetColumns(section)" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view v-for="(row, rowIndex) in widgetRows(section)" :key="`widget-row-${rowIndex}`" class="ai-widget-row" :style="widgetRowStyle(section)">
                        <text v-for="column in widgetColumns(section)" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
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
              <text class="interaction-foot">该确认项已单独展示，请按提示在 ERP 或对应业务页面继续处理。</text>
            </view>
          </view>
        </view>
        <view v-if="currentMode === 'chat' && isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar">
            <text>AI</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>加工助手</text>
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
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat'" class="input-bar">
      <view class="textbox">
        <textarea
          v-model="inputText"
          class="message-input"
          auto-height
          :adjust-position="false"
          maxlength="-1"
          :show-confirm-bar="false"
          confirm-type="send"
          placeholder="可跟进加工任务、交期或异常反馈..."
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
          <text class="drawer-title">加工商 AI 对话</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>

        <view class="drawer-nav">
          <button :class="currentMode === 'todo' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession">
            <uni-icons type="compose" size="17" color="#334155" />
            <text>常驻会话</text>
          </button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat">
            <uni-icons type="plusempty" size="17" color="#334155" />
            <text>新对话</text>
          </button>
          <button class="drawer-link" @click="orderCenterVisible = !orderCenterVisible">
            <uni-icons type="list" size="17" color="#334155" />
            <text>订单中心</text>
          </button>
          <button v-for="item in actionCards" :key="`drawer-${item.key}`" class="drawer-link" @click="handleAction(item)">
            <uni-icons :type="item.icon || 'list'" size="17" color="#334155" />
            <text>{{ item.title }}</text>
          </button>
        </view>
        <view v-if="orderCenterVisible" class="drawer-section order-center">
          <input v-model="orderCenterKeyword" placeholder="搜索订单、项目或模号" />
          <button v-for="item in processorOrderEntries" :key="item.path" class="drawer-link" @click="openOrderCenterEntry(item)">{{ item.label }}</button>
        </view>

        <scroll-view class="drawer-section session-scroll" scroll-y :show-scrollbar="true">
          <view class="drawer-section-title">
            <uni-icons type="chatbubble" size="17" color="#64748b" />
            <text>会话</text>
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
                <text class="session-title">{{ item.title || '加工商对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <button class="session-delete" @click.stop="togglePinnedSession(item)">
                <uni-icons :type="item.pinned ? 'star-filled' : 'star'" size="16" color="#94a3b8" />
              </button>
              <button class="session-delete" @click.stop="archiveHistorySession(item)">
                <uni-icons :type="item.archived ? 'undo' : 'folder-add'" size="16" color="#94a3b8" />
              </button>
              <button class="session-delete" @click.stop="deleteHistorySession(item)">
                <uni-icons type="trash" size="16" color="#94a3b8" />
              </button>
            </view>
          </view>
        </scroll-view>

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
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { processorAiConversationApi } from '../../../api/processor/aiConversation'
import { processorApi } from '../../../api/processor/processor'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'
import { normalizeAiMessage as contractNormalizeMessage, normalizeRoleTask, resolveSessionId, resolveSessionState } from '../../../utils/aiConversationContract'
import { AI_ACTION_FALLBACK_MESSAGE, executeAiAction, navigateAiRoute } from '../../../services/aiActionRouter'
import { openAiNotification } from '../../../services/aiNotificationRouter'
import { useRoleAiConversation } from '../../../hooks/useRoleAiConversation'

const toast = useToast()
const sessionId = ref('')
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const currentMode = ref('todo')
const sessionDrawer = ref(null)
const roleQueueSummary = ref(null)
const sessionState = ref({})
const notificationBell = ref(null)
const orderCenterVisible = ref(false)
const orderCenterKeyword = ref('')
let queueTimer = null
let queueRefreshing = false
const STORAGE_KEY_PROCESSOR_AI_SESSIONS = 'processor_ai_conversation_sessions'
const {
  sessions: localSessions,
  readCache: readHistoryCache,
  syncHistory: syncSharedHistory,
  upsertSession: sharedUpsertSession,
  removeSession: sharedRemoveSession,
  togglePinned: sharedTogglePinned
} = useRoleAiConversation({ roleKey: 'processor', storageKey: STORAGE_KEY_PROCESSOR_AI_SESSIONS })

const actionCards = [
  { key: 'processor-order', title: '加工订单', desc: '查看当前加工任务和加工要求。', path: '/pages/processor/order/index', icon: 'list' },
  { key: 'processor-progress', title: '加工进度', desc: '更新交付进度和反馈加工异常。', path: '/pages/processor/progress/index', icon: 'paperplane' },
  { key: 'processor-inquiry', title: '询价报价', desc: '处理待报价询价。', path: '/pages/processor/inquiry/index', icon: 'compose' },
  { key: 'processor-receipt', title: '原料收货', desc: '确认委外发料到货。', path: '/pages/processor/material-receipt/index', icon: 'shop' }
]
const processorOrderEntries = [
  { label: '我的加工订单', path: '/pages/processor/order/index' },
  { label: '加工进度', path: '/pages/processor/progress/index' },
  { label: '询价报价', path: '/pages/processor/inquiry/index' },
  { label: '图纸', path: '/pages/processor/drawing/index' },
  { label: '成品发货', path: '/pages/processor/product-ship/index' }
]
const processorPromptGroups = [
  { title: '加工任务', items: ['查看我的加工订单', '查询当前加工任务和交付节点', '查看需要报价的加工询价'] },
  { title: '进度反馈', items: ['更新加工进度', '反馈当前订单存在交付风险', '说明预计交期变化'] },
  { title: '通用查询', items: ['查看原料收货状态', '查看成品待发货订单', '查询最近的加工异常'] }
]

const busy = computed(() => sending.value || loading.value)
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items).map(normalizeRoleTask))
const groupedLocalSessions = computed(() => {
  const groups = []
  const labels = ['今天', '昨天', '近七天', '更早']
  labels.forEach((label) => {
    const sessions = localSessions.value.filter((item) => dateGroup(item.updatedAt) === label)
    if (sessions.length) groups.push({ label, sessions })
  })
  return groups
})

function modeClass(mode) {
  return currentMode.value === mode ? 'mode-tab active' : 'mode-tab'
}

function processorOrderDescription(item = {}) {
  return {
    '/pages/processor/order/index': '查看当前加工订单和加工要求。',
    '/pages/processor/progress/index': '更新交付进度并反馈加工异常。',
    '/pages/processor/inquiry/index': '处理待报价的加工询价。',
    '/pages/processor/material-receipt/index': '确认委外发料到货情况。',
    '/pages/processor/drawing/index': '查看加工图纸和技术要求。',
    '/pages/processor/product-ship/index': '登记成品发货和物流信息。'
  }[item.path] || '打开加工方业务页面。'
}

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
    summaryItems: getArray(raw.summaryItems || raw.summary_items),
    summaryFields: getArray(raw.summaryFields || raw.summary_fields),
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
      ? [{ title: record.title || '明细', rows, columns: record.columns, total: rows.length, unit: record.unit || '项' }]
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
    unit: compactText(record.unit) || '项',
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
    'orderNo',
    'outsourceOrderNo',
    'batchNo',
    'projectNo',
    'moldNo',
    'partNo',
    'partName',
    'operationName',
    'processName',
    'progress',
    'quantity',
    'finishedQuantity',
    'deliveryDate',
    'expectedDate',
    'statusLabel',
    'status'
  ]
  return [...preferred.filter((key) => keys.includes(key)), ...keys.filter((key) => !preferred.includes(key))]
    .slice(0, 8)
    .map((key) => ({ key, label: smartColumnLabel(key) }))
}

function smartColumnLabel(key) {
  const labels = {
    orderNo: '订单号',
    order_no: '订单号',
    outsourceOrderNo: '委外单号',
    outsource_order_no: '委外单号',
    batchNo: '批次号',
    batch_no: '批次号',
    projectNo: '项目号',
    project_no: '项目号',
    moldNo: '模具号',
    mold_no: '模具号',
    partNo: '零件号',
    part_no: '零件号',
    partName: '零件',
    part_name: '零件',
    operationName: '工序',
    operation_name: '工序',
    processName: '工序',
    process_name: '工序',
    materialNo: '物料号',
    material_no: '物料号',
    materialName: '物料',
    material_name: '物料',
    specification: '规格',
    spec: '规格',
    quantity: '数量',
    qty: '数量',
    finishedQuantity: '完成数',
    finished_qty: '完成数',
    progress: '进度',
    progressPercent: '进度',
    progress_percent: '进度',
    deliveryDate: '交期',
    delivery_date: '交期',
    expectedDate: '预计交期',
    expected_date: '预计交期',
    exceptionType: '异常类型',
    exception_type: '异常类型',
    followupStatus: '跟进状态',
    followup_status: '跟进状态',
    statusLabel: '状态',
    status_label: '状态',
    status: '状态',
    action: '动作',
    success: '结果',
    message: '返回信息',
    value: '内容',
    label: '字段'
  }
  return labels[key] || key
}

function normalizeMessage(message = {}, fallbackRole = 'assistant') {
  const normalized = contractNormalizeMessage({ role: fallbackRole, ...message })
  return { ...normalized, interaction: normalizeInteraction(normalized), uiActions: normalizeUiActions(normalized), widgets: normalizeMessageWidgets(normalized) }
}

function loadLocalSessions() {
  readHistoryCache()
}

function upsertLocalSession(session = {}) {
  sharedUpsertSession(session)
}

function removeLocalSession(sessionIdValue) {
  sharedRemoveSession(sessionIdValue)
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
  scrollBottom()
}

function messageHasDisplayContent(message = {}) {
  return Boolean(message.content || getArray(message.widgets).length || getArray(message.uiActions).length || message.interaction)
}

function openSessionDrawer() {
  loadLocalSessions()
  sessionDrawer.value?.open('left')
}

function closeSessionDrawer() {
  sessionDrawer.value?.close()
}

async function openResidentSession() {
  currentMode.value = 'todo'
  closeSessionDrawer()
  await loadResidentSession()
}

async function openOrderCenter() {
  currentMode.value = 'orderCenter'
  sessionId.value = ''
  roleQueueSummary.value = null
  messages.value = []
  closeSessionDrawer()
  await syncSidebarSummaries()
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

async function sendPrompt(prompt) {
  inputText.value = prompt
  await sendMessage()
}

function handleAction(item = {}) {
  closeSessionDrawer()
  if (item.path) {
    uni.navigateTo({ url: item.path })
  }
}

async function openHistorySession(item = {}) {
  if (!item.sessionId) return
  currentMode.value = 'chat'
  roleQueueSummary.value = null
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await processorAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载会话失败')
      if (res.code === 404 || String(res.message || '').includes('SESSION_NOT_FOUND')) removeLocalSession(item.sessionId)
      return
    }
    sessionId.value = resolveSessionId(res) || item.sessionId
    applySessionMessages(resolveSessionState(res))
    await processorAiConversationApi.markSessionRead(item.sessionId)
    upsertLocalSession({
      sessionId: sessionId.value,
      title: res.data?.title || item.title,
      updatedAt: new Date().toISOString()
    })
  } finally {
    loading.value = false
  }
}

async function deleteHistorySession(item = {}) {
  if (!item.sessionId) return
  const res = await processorAiConversationApi.deleteSession(item.sessionId)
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
  return compactText(widget?.title || widget?.name) || '加工商业务卡片'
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

function widgetColumns(section) {
  const rows = widgetRows(section)
  return normalizeWidgetColumns(section?.columns, rows)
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

function widgetTableStyle(section) {
  return { width: `${Math.max(widgetColumns(section).length, 4) * 176}rpx` }
}

function widgetRowStyle(section) {
  return { gridTemplateColumns: `repeat(${Math.max(widgetColumns(section).length || 1, 1)}, minmax(0, 1fr))` }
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

function canRunUiAction() { return true }

async function handleUiAction(action) {
  if (busy.value) return
  const result = await executeAiAction({
    roleKey: 'processor', sessionId: sessionId.value, action,
    sendPrompt: async (prompt) => { inputText.value = prompt; if (currentMode.value !== 'chat') startNewChat(); inputText.value = prompt; await sendMessage() },
    handlers: {
      'processor.followup_response.open': handleFollowupResponse,
      'processor.quote_time.open': handleQuoteTime,
      'processor.order.accept': handleAcceptOrder,
      'processor.order.reject': handleRejectOrder,
      'processor.order_response.submit': handleOrderResponse,
      'processor.followup_response.submit': handleFollowupResponse,
      'processor.quote_time.submit': handleQuoteTime
    }
  })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
  if (result.handled) await refreshAfterAction()
}

async function archiveHistorySession(item = {}) {
  const response = await processorAiConversationApi.archiveSession(item.sessionId, !item.archived)
  if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '归档会话失败'); return }
  await syncSidebarSummaries()
}
function togglePinnedSession(item) { sharedTogglePinned(item.sessionId) }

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
  const summaryItems = getArray(interaction?.summaryItems || interaction?.summary_items)
    .map((item) => getRecord(item))
    .filter(Boolean)
    .map((item, index) => ({
      label: compactText(item.label || item.name || item.key) || `字段 ${index + 1}`,
      value: cellText(item.value, item.key)
    }))
    .filter((item) => item.value !== '-')
  if (summaryItems.length) return summaryItems.slice(0, 6)
  const summaryFields = getArray(interaction?.summaryFields || interaction?.summary_fields).map((item) => compactText(item)).filter(Boolean)
  if (summaryFields.length) {
    return summaryFields
      .slice(0, 6)
      .map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
      .filter((item) => item.value !== '-')
  }
  const schema = getArray(interaction?.schema)
  if (schema.length) {
    return schema.slice(0, 6).map((field, index) => {
      const record = getRecord(field) || {}
      const key = compactText(record.name || record.prop || `field_${index}`)
      return { label: compactText(record.label || key) || `字段 ${index + 1}`, value: cellText(values[key], key) }
    }).filter((item) => item.value !== '-')
  }
  return Object.keys(values)
    .filter((key) => !['idempotencyKey', 'idempotency_key'].includes(key))
    .slice(0, 6)
    .map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
}

function canSubmitInteraction() { return true }

function interactionSubmitLabel(interaction) {
  return compactText(interaction?.submitLabel || interaction?.submit_label) || '提交'
}

async function submitInteraction(interaction, value) { await handleUiAction({ ...interaction, selectedValue: value }) }

function promptModal(title, placeholder) {
  return new Promise((resolve) => uni.showModal({ title, editable: true, placeholderText: placeholder, success: (result) => resolve(result.confirm ? String(result.content || '').trim() : '') }))
}

function chooseDeliveryImpact() {
  return new Promise((resolve) => uni.showActionSheet({ itemList: ['不影响交期', '影响交期'], success: (result) => resolve(result.tapIndex === 1), fail: () => resolve(null) }))
}

function confirmModal(title, content) {
  return new Promise((resolve) => uni.showModal({ title, content, success: (result) => resolve(Boolean(result.confirm)), fail: () => resolve(false) }))
}

async function handleFollowupResponse({ action }) {
  const values = getRecord(action.values) || {}
  const todoId = compactText(action.payload?.todoId || action.payload?.todo_id || values.todoId || values.todo_id)
  if (!todoId) throw new Error('催单任务缺少 todoId')
  const affectsDelivery = await chooseDeliveryImpact()
  if (affectsDelivery === null) return { handled: true, cancelled: true }
  const newDeliveryDate = affectsDelivery ? await promptModal('新的预计交期', '例如：2026-07-30') : ''
  if (affectsDelivery && !newDeliveryDate) return { handled: true, cancelled: true }
  const remark = await promptModal('催单回复', '填写补充说明；无说明可输入“无”')
  if (!remark) return { handled: true, cancelled: true }
  const response = await processorApi.respondFollowup(todoId, { affects_delivery: affectsDelivery, new_delivery_date: newDeliveryDate || null, remark: remark === '无' ? null : remark })
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '催单回复失败')
  toast.showSuccessToast('催单回复已提交')
  return { refreshConversation: true, refreshNotifications: true }
}

async function handleQuoteTime({ action }) {
  const values = getRecord(action.values) || {}
  const invitationId = compactText(action.payload?.invitationId || action.payload?.invitation_id || action.payload?.id || values.invitationId || values.invitation_id)
  if (!invitationId) throw new Error('报价任务缺少 invitationId')
  const value = await promptModal('报价时限', '输入 1～1440 分钟')
  if (!value) return { handled: true, cancelled: true }
  const minutes = Number(value)
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) throw new Error('报价时限必须为 1～1440 分钟')
  const response = await processorApi.commitQuoteTime(invitationId, { minutes })
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '报价时限提交失败')
  toast.showSuccessToast('报价时限已提交')
  return { refreshConversation: true, refreshNotifications: true }
}

async function handleAcceptOrder({ action }) {
  const values = getRecord(action.values) || {}
  const orderId = compactText(action.payload?.orderId || action.payload?.order_id || values.orderId || values.order_id)
  if (!orderId) throw new Error('订单缺少 orderId')
  const confirmed = await confirmModal('确认接单', `确认接受订单 ${compactText(action.payload?.orderNo || values.orderNo) || orderId}？`)
  if (!confirmed) return { handled: true, cancelled: true }
  const response = await processorApi.acceptOrder(orderId)
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '接单失败')
  toast.showSuccessToast('接单成功')
  return { refreshTasks: true, refreshNotifications: true }
}

async function handleRejectOrder({ action }) {
  const values = getRecord(action.values) || {}
  const orderId = compactText(action.payload?.orderId || action.payload?.order_id || values.orderId || values.order_id)
  if (!orderId) throw new Error('订单缺少 orderId')
  const reason = await promptModal('拒绝订单', '请填写拒单原因')
  if (!reason) return { handled: true, cancelled: true }
  const response = await processorApi.rejectOrder(orderId, reason)
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '拒单失败')
  toast.showSuccessToast('已拒绝订单')
  return { refreshTasks: true, refreshNotifications: true }
}

async function handleOrderResponse({ action }) {
  const value = compactText(action.selectedValue || action.value).toLowerCase()
  const values = getRecord(action.values) || {}
  const enriched = { ...action, payload: { ...values, ...getRecord(action.payload) } }
  if (['reject', 'rejected', 'decline', 'false', '0'].includes(value)) return handleRejectOrder({ action: enriched })
  return handleAcceptOrder({ action: enriched })
}

async function refreshAfterAction() {
  await Promise.all([sessionId.value ? refreshCurrentSessionMessages() : Promise.resolve(), loadRoleQueueSummary(), notificationBell.value?.refresh?.()])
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
  try {
    const [res, queueRes] = await Promise.all([
      processorAiConversationApi.getResidentSession(),
      processorAiConversationApi.getRoleQueueSummary()
    ])
    roleQueueSummary.value = queueRes.code === API_CODE_SUCCESS ? queueRes.data : null
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载加工商 AI 对话失败')
      return
    }
    if (currentMode.value === 'todo') sessionId.value = resolveSessionId(res) || sessionId.value
    const state = resolveSessionState(res)
    if (currentMode.value === 'todo') applySessionMessages(state)
  } finally {
    loading.value = false
  }
}

async function loadRoleQueueSummary() {
  const response = await processorAiConversationApi.getRoleQueueSummary()
  if (response.code === API_CODE_SUCCESS) roleQueueSummary.value = response.data || {}
}

async function refreshCurrentSessionMessages() {
  if (!sessionId.value) return false
  const res = await processorAiConversationApi.getSession(sessionId.value)
  if (res.code !== API_CODE_SUCCESS) return false
  applySessionMessages(resolveSessionState(res))
  return true
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  sending.value = true
  messages.value = [...messages.value, { role: 'user', content, createdAt: new Date().toISOString() }]
  inputText.value = ''
  scrollBottom()
  try {
    if (!sessionId.value || currentMode.value !== 'todo') {
      if (!sessionId.value) {
        const created = await processorAiConversationApi.createChatSession(content.slice(0, 30) || '加工商对话')
        if (created.code !== API_CODE_SUCCESS) {
          toast.showErrorToast(created.message || '创建加工商 AI 对话失败')
          inputText.value = content
          return
        }
        sessionId.value = resolveSessionId(created)
        if (!sessionId.value) throw new Error('创建会话成功，但响应缺少 session_id')
        currentMode.value = 'chat'
        upsertLocalSession({
          sessionId: sessionId.value,
          title: created.data?.title || content.slice(0, 30) || '加工商对话',
          updatedAt: new Date().toISOString()
        })
      }
    }
    const res = await processorAiConversationApi.sendMessage(sessionId.value, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      inputText.value = content
      return
    }
    if (currentMode.value === 'chat') {
      const existing = localSessions.value.find((item) => item.sessionId === sessionId.value)
      upsertLocalSession({
        sessionId: sessionId.value,
        title: existing?.title || content.slice(0, 30) || '加工商对话',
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
  } catch (error) {
    inputText.value = content
    toast.showErrorToast(error?.message || '发送加工商 AI 消息失败')
  } finally {
    sending.value = false
  }
}

async function syncSidebarSummaries() {
  await syncSharedHistory()
}

async function handleNotificationOpen(notification, complete) {
  const result = await openAiNotification(notification, { roleKey: 'processor' })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
  await complete?.(result.handled)
}

async function openOrderCenterEntry(item) {
  const result = await navigateAiRoute(item.path, { keyword: orderCenterKeyword.value })
  if (!result.handled) toast.showToast('未能打开业务页面')
}

function startPolling() {
  stopPolling()
  if (currentMode.value === 'todo') queueTimer = setInterval(async () => {
    if (queueRefreshing) return
    queueRefreshing = true
    try { await loadRoleQueueSummary() } finally { queueRefreshing = false }
  }, 15000)
}

function stopPolling() {
  if (queueTimer) clearInterval(queueTimer)
  queueTimer = null
}

async function initPage() {
  const ok = await authGuard([
    'ai:procurementConversation:processor',
    'entrust:processor:view',
    'entrust:processor:order',
    'entrust:progress:list'
  ], ['processor'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await processorApi.syncMaterialNotifications()
  await loadResidentSession()
  await syncSidebarSummaries()
  startPolling()
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') loadResidentSession()
  else if (sessionId.value) refreshCurrentSessionMessages()
  syncSidebarSummaries()
  notificationBell.value?.refresh?.()
  startPolling()
})
onHide(stopPolling)
onUnload(stopPolling)
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); min-height:0; background:#eef2f7; display:flex; flex-direction:column; overflow:hidden; }
.chat-head { flex:0 0 auto; gap:12rpx; padding:20rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:flex-start; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:800; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mode-tabs { flex:0 0 auto; padding:14rpx 20rpx; background:#eef3f9; border-bottom:1rpx solid #dbe4ef; display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; }
.mode-tab { min-width:0; height:70rpx; min-height:70rpx; margin:0; padding:0 8rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.mode-tab text { color:#334155; font-size:24rpx; font-weight:800; }
.mode-tab.active { background:#dde7f3; }
.icon-btn { width:64rpx; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin-left:-6rpx; border-radius:14rpx; background:transparent; }
.menu-btn:active { background:#eef4ff; }
.message-scroll { flex:1 1 0; height:0; min-height:0; box-sizing:border-box; }
.message-content-inner { min-height:100%; padding:26rpx 0 20rpx; box-sizing:border-box; }
.home-panel,.workflow-panel { margin:0 24rpx 20rpx; padding:24rpx; border:1rpx solid #d9e2ef; border-radius:16rpx; background:#fff; box-shadow:0 12rpx 30rpx rgba(15,23,42,.06); }
.role-mark { width:72rpx; height:72rpx; margin:0 auto 12rpx; border-radius:20rpx; border:1rpx solid #d9e2ef; display:flex; align-items:center; justify-content:center; }
.home-badge { display:block; align-self:center; max-width:100%; margin:0 auto 10rpx; padding:6rpx 18rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:22rpx; font-weight:800; text-align:center; box-sizing:border-box; }
.home-title { display:block; text-align:center; font-size:42rpx; line-height:1.25; font-weight:900; color:#0f172a; }
.home-desc { display:block; margin-top:10rpx; text-align:center; font-size:24rpx; line-height:1.5; color:#64748b; }
.lane-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; margin-top:24rpx; }
.lane-card { min-width:0; padding:18rpx; border-radius:12rpx; border:1rpx solid #dbe4ef; }
.lane-title { display:block; font-size:25rpx; font-weight:800; color:#0f172a; }
.lane-desc { display:block; margin-top:6rpx; font-size:21rpx; line-height:1.4; color:#64748b; }
.feature-row { display:flex; gap:10rpx; flex-wrap:wrap; margin-top:14rpx; }
.feature-row text { padding:7rpx 14rpx; border-radius:999rpx; border:1rpx solid #dbe4ef; color:#64748b; font-size:21rpx; }
.workflow-head { display:flex; justify-content:space-between; align-items:center; }
.workflow-title { display:block; font-size:29rpx; font-weight:900; color:#0f172a; }
.workflow-subtitle { display:block; margin-top:6rpx; font-size:22rpx; color:#64748b; }
.workflow-section { margin-top:22rpx; }
.section-title { display:flex; justify-content:space-between; align-items:flex-end; gap:16rpx; }
.section-title text:first-child { font-size:26rpx; font-weight:900; color:#0f172a; }
.section-title text:last-child { flex:1; min-width:0; text-align:right; font-size:21rpx; color:#94a3b8; }
.task-tabs { display:grid; gap:12rpx; margin-top:14rpx; }
.task-tab { width:100%; margin:0; padding:18rpx; border:0; border-radius:14rpx; background:#f8fafc; text-align:left; box-sizing:border-box; }
.task-tab[disabled] { opacity:.72; }
.task-tab text { display:block; color:#64748b; font-size:22rpx; line-height:1.35; }
.task-tab text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; }
.queue-panel { margin:0 24rpx 22rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; }
.queue-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.queue-title { display:block; color:#0f172a; font-size:26rpx; line-height:1.35; font-weight:900; }
.queue-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.queue-list { margin-top:14rpx; display:grid; gap:10rpx; }
.queue-item { min-width:0; padding:13rpx 14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; box-sizing:border-box; }
.queue-item text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.queue-item text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.queue-item text:last-child { margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.35; }
.processor-order-page { margin:0 24rpx; }
.processor-order-head { display:flex; align-items:center; justify-content:space-between; gap:14rpx; padding:8rpx 0 18rpx; }
.processor-order-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; }
.processor-order-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.small-action { width:auto; height:56rpx; min-height:56rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#334155; font-size:22rpx; }
.processor-order-list { display:grid; gap:12rpx; }
.processor-order-card { width:100%; min-height:86rpx; margin:0; padding:16rpx 18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; text-align:left; box-sizing:border-box; }
.processor-order-card view { min-width:0; flex:1; }
.processor-order-card text { display:block; }
.processor-order-card text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.processor-order-card text:last-child { margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.35; }
.processor-chat-home { min-height:calc(100vh - 300rpx); margin:0 24rpx; display:flex; flex-direction:column; justify-content:center; }
.processor-chat-title-wrap { padding:32rpx 0 22rpx; text-align:center; }
.processor-chat-title { display:block; color:#0f172a; font-size:42rpx; line-height:1.25; font-weight:900; }
.processor-chat-subtitle { display:block; margin-top:8rpx; color:#94a3b8; font-size:20rpx; }
.processor-prompt-groups { display:grid; gap:14rpx; }
.processor-prompt-group { display:grid; grid-template-columns:150rpx minmax(0,1fr); gap:12rpx; padding:12rpx 0; border-bottom:1rpx solid #e2e8f0; align-items:start; }
.processor-prompt-title { padding-top:12rpx; color:#2563eb; font-size:22rpx; font-weight:900; }
.processor-prompt-list { display:flex; flex-wrap:wrap; gap:10rpx; }
.processor-prompt-list button { width:auto; max-width:100%; min-height:52rpx; margin:0; padding:10rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#334155; font-size:21rpx; line-height:1.3; text-align:left; }
.card-actions { margin-top:14rpx; display:flex; justify-content:flex-end; gap:10rpx; }
.primary-action { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:0; border-radius:12rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:900; }
.primary-action[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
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
.widget-stack { width:100%; margin-top:12rpx; display:grid; gap:12rpx; }
.ai-widget-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-card.widget-type-procurement-order-list,
.ai-widget-card.widget-type-outsource-order-list,
.ai-widget-card.widget-type-processor-task-board,
.ai-widget-card.widget-type-followup-status-result { padding:0; overflow:hidden; }
.ai-widget-head { min-width:0; display:flex; align-items:flex-start; gap:10rpx; }
.widget-type-procurement-order-list .ai-widget-head,
.widget-type-outsource-order-list .ai-widget-head,
.widget-type-processor-task-board .ai-widget-head,
.widget-type-followup-status-result .ai-widget-head { padding:14rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; }
.ai-widget-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.ai-widget-title-wrap { flex:1; min-width:0; display:grid; gap:3rpx; }
.ai-widget-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ai-widget-subtitle { display:block; color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-badges { flex:0 1 auto; min-width:0; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6rpx; }
.ai-widget-badges text { padding:3rpx 10rpx; border-radius:999rpx; background:#eff6ff; border:1rpx solid #bfdbfe; color:#2563eb; font-size:19rpx; font-weight:800; line-height:1.35; }
.ai-widget-stats { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.ai-widget-stats view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; text-align:center; }
.ai-widget-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ai-widget-stats text:first-child { color:#0f172a; font-size:25rpx; line-height:1.25; font-weight:900; }
.ai-widget-stats text:last-child { margin-top:3rpx; color:#64748b; font-size:19rpx; }
.ai-widget-message { display:block; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.ai-widget-section { min-width:0; display:grid; gap:8rpx; }
.widget-type-procurement-order-list .ai-widget-section,
.widget-type-outsource-order-list .ai-widget-section,
.widget-type-processor-task-board .ai-widget-section,
.widget-type-followup-status-result .ai-widget-section { gap:0; }
.ai-widget-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.widget-type-procurement-order-list .ai-widget-section-head,
.widget-type-outsource-order-list .ai-widget-section-head,
.widget-type-processor-task-board .ai-widget-section-head,
.widget-type-followup-status-result .ai-widget-section-head { padding:12rpx 14rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; }
.ai-widget-section-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.ai-widget-section-head text:last-child { flex:0 0 auto; color:#64748b; font-size:20rpx; line-height:1.35; }
.ai-widget-table-scroll { width:100%; min-width:0; }
.ai-widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.widget-type-procurement-order-list .ai-widget-table,
.widget-type-outsource-order-list .ai-widget-table,
.widget-type-processor-task-board .ai-widget-table,
.widget-type-followup-status-result .ai-widget-table { width:720rpx !important; border:0; border-radius:0; }
.ai-widget-row { display:grid; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.ai-widget-row:last-child { border-bottom:0; }
.ai-widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-row text:last-child { border-right:0; }
.ai-widget-row-head { background:#f8fafc; }
.ai-widget-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.widget-type-procurement-order-list .ai-widget-row text,
.widget-type-outsource-order-list .ai-widget-row text,
.widget-type-processor-task-board .ai-widget-row text,
.widget-type-followup-status-result .ai-widget-row text { padding:14rpx 12rpx; font-size:22rpx; }
.ai-widget-empty { display:block; padding:18rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; color:#94a3b8; font-size:22rpx; text-align:center; }
.ui-action-list { width:100%; margin-top:12rpx; display:grid; gap:10rpx; }
.ui-action-chip { padding:12rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; display:flex; align-items:flex-start; gap:10rpx; box-sizing:border-box; }
.ui-action-chip.clickable { background:#eff6ff; border-color:#bfdbfe; }
.ui-action-chip.risk-medium { border-color:#fed7aa; background:#fff7ed; }
.ui-action-chip.risk-high { border-color:#fecaca; background:#fef2f2; }
.ui-action-icon { flex:0 0 auto; width:36rpx; height:36rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.ui-action-body { flex:1; min-width:0; display:grid; gap:3rpx; }
.ui-action-title { color:#0f172a; font-size:22rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ui-action-desc { color:#64748b; font-size:20rpx; line-height:1.4; word-break:break-word; }
.interaction-card { width:100%; margin-top:12rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.interaction-card.risk-medium { border-color:#fed7aa; background:#fffaf3; }
.interaction-card.risk-high { border-color:#fecaca; background:#fff7f7; }
.interaction-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.interaction-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.interaction-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.interaction-message { display:block; color:#64748b; font-size:21rpx; line-height:1.45; word-break:break-word; }
.interaction-risk { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.risk-medium .interaction-risk { background:#ffedd5; color:#c2410c; }
.risk-high .interaction-risk { background:#fee2e2; color:#b91c1c; }
.interaction-summary { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.interaction-summary view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; border:1rpx solid #e2e8f0; }
.interaction-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.interaction-summary text:first-child { color:#64748b; font-size:19rpx; }
.interaction-summary text:last-child { margin-top:3rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-preview-scroll { margin-top:0; }
.interaction-options { display:grid; gap:8rpx; }
.interaction-option { width:100%; min-height:64rpx; margin:0; padding:10rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; text-align:left; box-sizing:border-box; }
.interaction-option[disabled] { opacity:.72; }
.interaction-option text:first-child { display:block; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-option text:last-child { display:block; margin-top:3rpx; color:#64748b; font-size:20rpx; line-height:1.4; }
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
.order-center input { height:66rpx; margin-bottom:12rpx; padding:0 16rpx; border:2rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; font-size:23rpx; }
button::after { border:0; }
</style>
