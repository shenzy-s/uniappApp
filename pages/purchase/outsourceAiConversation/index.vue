<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">委外 AI 对话</text>
        <text class="chat-subtitle">AI 管理 · 委外主管常驻会话、待办事项、历史会话</text>
      </view>
      <button class="icon-btn" @click="startNewChat">
        <uni-icons type="plusempty" size="18" color="#2563eb" />
      </button>
      <agent-notification-bell role-resident="outsource_manager" />
    </view>

    <scroll-view
      class="message-scroll"
      scroll-y
      :scroll-into-view="scrollIntoView"
      :scroll-with-animation="true"
    >
      <view class="message-content-inner">
        <view class="hero-panel">
          <view class="hero-topline">
            <text>ERP AI 管理入口</text>
            <text>委外主管</text>
          </view>
          <text class="hero-title">{{ heroTitle }}</text>
          <text class="hero-desc">{{ currentMode === 'resident' ? '委外项目决策、加工商匹配、工单和批次跟进集中处理。' : '委外项目决策、加工商匹配、工单和批次跟进集中处理。' }}</text>

          <view v-if="currentMode === 'chat'" class="chat-guide">
            <view class="chat-guide-icon">
              <uni-icons type="compose" size="16" color="#2563eb" />
            </view>
            <text>你可以直接输入委外主管相关问题，我会按当前角色职责整理查询、风险和下一步建议。</text>
          </view>
        </view>

        <view v-if="currentMode === 'resident'" class="todo-panel">
          <view class="panel-head">
            <view>
              <text class="panel-title">{{ todoSummaryTitle }}</text>
              <text class="panel-subtitle">{{ todoSummarySubtitle }}</text>
            </view>
            <button class="refresh-btn" :disabled="busy" @click="refreshResidentTodo">
              <uni-icons type="refreshempty" size="15" color="#334155" />
            </button>
          </view>
          <view v-if="roleQueueItems.length" class="todo-list">
            <view v-for="item in roleQueueItems" :key="item.id || item.title" class="todo-item">
              <text>{{ item.title || '待办事项' }}</text>
              <text>{{ item.subtitle || item.kind || item.description || '待跟进' }}</text>
            </view>
          </view>
          <view v-else-if="loading" class="empty-box">
            <text>正在读取待办...</text>
          </view>
        </view>

        <view v-if="currentMode === 'resident'" class="workbench-note">
          <text>委外主管工作台</text>
          <text>保留通用对话能力，按当前角色边界组织回复。</text>
        </view>

        <view v-if="currentMode === 'chat' && loading && !messages.length" class="empty-state">
          <text>加载委外 AI 对话中...</text>
        </view>

        <view
          v-if="currentMode === 'chat'"
          v-for="(message, index) in visibleMessages"
          :id="`msg-${index}`"
          :key="messageKey(message, index)"
          :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']"
        >
          <view class="avatar">
            <text>{{ message.role === 'user' ? '委' : 'AI' }}</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>{{ message.role === 'user' ? '委外主管' : '委外助手' }}</text>
              <text>{{ formatTime(message.createdAt) }}</text>
            </view>
            <view v-if="message.content" class="bubble">
              <text class="message-content">{{ message.content }}</text>
            </view>

            <view v-if="messageWidgets(message).length" class="widget-stack">
              <view v-for="(widget, widgetIndex) in messageWidgets(message)" :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`" :class="['ai-widget-card', widgetTypeClass(widget)]">
                <view class="ai-widget-head">
                  <view class="ai-widget-icon">
                    <uni-icons type="shop" size="16" color="#2563eb" />
                  </view>
                  <view class="ai-widget-title-wrap">
                    <text class="ai-widget-title">{{ widgetTitle(widget) }}</text>
                    <text v-if="widgetSubtitle(widget)" class="ai-widget-subtitle">{{ widgetSubtitle(widget) }}</text>
                  </view>
                  <view v-if="widgetBadges(widget).length" class="ai-widget-badges">
                    <text v-for="(badge, badgeIndex) in widgetBadges(widget)" :key="`${badge}-${badgeIndex}`">{{ badge }}</text>
                  </view>
                </view>

                <view v-if="widgetStats(widget).length" class="ai-widget-stats">
                  <view v-for="(stat, statIndex) in widgetStats(widget)" :key="`${stat.label}-${statIndex}`">
                    <text>{{ displayValue(stat.value) }}</text>
                    <text>{{ stat.label }}</text>
                  </view>
                </view>

                <text v-if="widgetMessage(widget)" class="ai-widget-message">{{ widgetMessage(widget) }}</text>

                <view v-for="(section, sectionIndex) in widgetSections(widget)" :key="`${section.title || 'section'}-${sectionIndex}`" class="ai-widget-section">
                  <view class="ai-widget-section-head">
                    <text>{{ section.title || '明细' }}</text>
                    <text v-if="section.total || section.meta">{{ section.meta || `${section.total} 条` }}</text>
                  </view>
                  <scroll-view v-if="sectionRows(section).length" class="ai-widget-table-scroll" scroll-x>
                    <view class="ai-widget-table" :style="tableStyle(section)">
                      <view class="ai-widget-row ai-widget-row-head" :style="rowStyle(section)">
                        <text v-for="column in sectionColumns(section)" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view v-for="(row, rowIndex) in sectionRows(section)" :key="`row-${rowIndex}`" class="ai-widget-row" :style="rowStyle(section)">
                        <text v-for="column in sectionColumns(section)" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                      </view>
                    </view>
                  </scroll-view>
                  <text v-else class="ai-widget-empty">暂无明细</text>
                </view>
              </view>
            </view>

            <view v-if="messageActions(message).length" class="ui-action-list">
              <view
                v-for="(action, actionIndex) in messageActions(message)"
                :key="action.id || `${action.actionType || 'action'}-${actionIndex}`"
                :class="['ui-action-chip', riskClass(action.riskLevel), canRunUiAction(action) ? 'clickable' : '']"
                @click="handleUiAction(action)"
              >
                <view class="ui-action-icon">
                  <uni-icons type="compose" size="15" color="#2563eb" />
                </view>
                <view class="ui-action-body">
                  <text class="ui-action-title">{{ action.title || action.label || '结果操作' }}</text>
                  <text v-if="action.description" class="ui-action-desc">{{ action.description }}</text>
                </view>
              </view>
            </view>

            <view v-if="message.interaction" :class="['interaction-card', riskClass(message.interaction.riskLevel)]">
              <view class="interaction-head">
                <view>
                  <text class="interaction-title">{{ message.interaction.title || '交互确认' }}</text>
                  <text v-if="message.interaction.message" class="interaction-message">{{ message.interaction.message }}</text>
                </view>
                <text class="interaction-risk">{{ riskLabel(message.interaction.riskLevel) }}</text>
              </view>
              <view v-if="interactionSummary(message.interaction).length" class="interaction-summary">
                <view v-for="(item, itemIndex) in interactionSummary(message.interaction)" :key="`${item.label}-${itemIndex}`">
                  <text>{{ item.label }}</text>
                  <text>{{ displayValue(item.value) }}</text>
                </view>
              </view>
              <scroll-view v-if="interactionRows(message.interaction).length" class="ai-widget-table-scroll" scroll-x>
                <view class="ai-widget-table" :style="interactionTableStyle(message.interaction)">
                  <view class="ai-widget-row ai-widget-row-head" :style="interactionRowStyle(message.interaction)">
                    <text v-for="column in interactionColumns(message.interaction)" :key="column.key">{{ column.label }}</text>
                  </view>
                  <view v-for="(row, rowIndex) in interactionRows(message.interaction)" :key="`interaction-row-${rowIndex}`" class="ai-widget-row" :style="interactionRowStyle(message.interaction)">
                    <text v-for="column in interactionColumns(message.interaction)" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                  </view>
                </view>
              </scroll-view>
              <view v-if="interactionOptions(message.interaction).length" class="interaction-options">
                <button
                  v-for="(option, optionIndex) in interactionOptions(message.interaction)"
                  :key="`${option.value}-${optionIndex}`"
                  :disabled="workflowSubmitting || !canSubmitInteraction(message.interaction)"
                  @click="submitInteraction(message.interaction, option.value)"
                >
                  <text>{{ option.label || option.value }}</text>
                  <text v-if="option.description">{{ option.description }}</text>
                </button>
              </view>
              <view v-else-if="canSubmitInteraction(message.interaction)" class="card-actions">
                <button class="primary-action" :disabled="workflowSubmitting" @click="submitInteraction(message.interaction, true)">
                  {{ message.interaction.submitLabel || '确认提交' }}
                </button>
              </view>
              <text class="interaction-foot">确认后提交到 Agent 后端，ERP/排产服务会再次鉴权。</text>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'chat' && isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar"><text>AI</text></view>
          <view class="bubble-wrap">
            <view class="message-meta"><text>委外助手</text><text>正在回复</text></view>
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
          placeholder="可查询委外项目、工单批次、加工商匹配或交付风险..."
          placeholder-class="message-input-placeholder"
        />
      </view>
      <button class="send-btn" :disabled="busy || !inputText.trim()" @click="sendMessage">
        {{ sending ? '发送中' : '发送' }}
      </button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">委外AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="currentMode === 'resident' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession">
            <uni-icons type="calendar" size="17" color="#334155" />
            <text>待办事项</text>
          </button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat">
            <uni-icons type="plusempty" size="17" color="#334155" />
            <text>新对话</text>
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
                <text class="session-title">{{ item.title || '委外主管对话' }}</text>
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
import { outsourceAiConversationApi } from '../../../api/purchase/outsourceAiConversation'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const sessionId = ref('')
const residentSessionId = ref('')
const currentMode = ref('resident')
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const workflowSubmitting = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const localSessions = ref([])
const sessionDrawer = ref(null)
const roleQueueSummary = ref(null)

const STORAGE_KEY = 'outsource_ai_conversation_sessions'
const ROLE_LABEL = '委外主管'
const ROLE_TITLE = '委外主管常驻会话'
const ERP_PAGE_OPEN_ACTION = 'erp.page.open'

const busy = computed(() => loading.value || sending.value || workflowSubmitting.value)
const visibleMessages = computed(() => messages.value)
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items))
const heroTitle = computed(() => currentMode.value === 'resident' ? '委外主管待办事项' : '委外主管工作台')
const todoSummaryTitle = computed(() => {
  const count = roleQueueSummary.value?.pendingCount || roleQueueItems.value.length || 0
  if (loading.value && currentMode.value === 'resident') return '正在读取待办'
  return count > 0 ? `${count} 项待办` : '当前没有待处理事项'
})
const todoSummarySubtitle = computed(() => roleQueueSummary.value?.label || '委外主管')
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const groupedLocalSessions = computed(() => {
  const groups = []
  ;['今天', '昨天', '近七天', '更早'].forEach((label) => {
    const sessions = localSessions.value.filter((item) => dateGroup(item.updatedAt) === label)
    if (sessions.length) groups.push({ label, sessions })
  })
  return groups
})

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

function displayValue(value, fallback = '-') {
  if (value === undefined || value === null || value === '') return fallback
  return String(value)
}

function normalizeMessage(raw = {}) {
  const record = getRecord(raw) || {}
  const role = text(record.role || record.sender || 'assistant')
  const content = text(record.content || record.text || record.message)
  return {
    ...record,
    role: role === 'human' ? 'user' : role,
    content,
    createdAt: record.createdAt || record.created_at || record.time || new Date().toISOString(),
    uiActions: normalizeUiActions(record),
    widgets: normalizeWidgets(record),
    interaction: normalizeInteraction(record)
  }
}

function normalizeUiActions(message = {}) {
  return getArray(message.uiActions || message.ui_actions || message.actions)
    .map((action, index) => {
      const record = getRecord(action)
      if (!record) return null
      const payload = getRecord(record.payload) || {}
      return {
        ...record,
        id: text(record.id || record.key, `action-${index}`),
        title: text(record.title || record.label || record.name),
        label: text(record.label || record.title || record.name),
        description: text(record.description || record.desc || record.summary),
        actionType: text(record.actionType || record.action_type || record.type),
        prompt: text(record.prompt || record.question || record.content || payload.prompt || payload.question || payload.content),
        riskLevel: text(record.riskLevel || record.risk_level || 'low'),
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
    actionType: text(raw.actionType || raw.action_type || raw.type),
    riskLevel: text(raw.riskLevel || raw.risk_level || 'low'),
    submitLabel: raw.submitLabel || raw.submit_label,
    summaryItems: getArray(raw.summaryItems || raw.summary_items),
    previewRows: getArray(raw.previewRows || raw.preview_rows),
    tableColumns: getArray(raw.tableColumns || raw.table_columns),
    options: getArray(raw.options),
    values: getRecord(raw.values) || getRecord(raw.draftData) || getRecord(raw.draft_data) || {}
  }
}

function normalizeWidgets(message = {}) {
  return getArray(message.widgets || message.messageWidgets || message.message_widgets || message.dataWidgets || message.data_widgets)
    .map((widget, index) => {
      const record = getRecord(widget)
      if (!record) return null
      const rows = getArray(record.rows)
      const sections = getArray(record.sections).length
        ? getArray(record.sections)
        : rows.length
          ? [{ title: record.title || '明细', rows, columns: record.columns, total: rows.length }]
          : []
      return {
        ...record,
        id: text(record.id || record.key, `${record.type || 'widget'}-${index}`),
        type: text(record.type || record.widgetType || record.widget_type),
        title: text(record.title || record.name),
        subtitle: text(record.subtitle || record.description),
        message: text(record.message || record.summary),
        badges: getArray(record.badges || record.tags).map((item) => text(item)).filter(Boolean),
        stats: getArray(record.stats || record.metrics)
          .map((stat) => {
            const item = getRecord(stat)
            return item ? { label: text(item.label || item.name || item.key), value: item.value } : null
          })
          .filter(Boolean),
        sections: sections.map(normalizeSection).filter(Boolean)
      }
    })
    .filter(Boolean)
}

function normalizeSection(section = {}) {
  const record = getRecord(section)
  if (!record) return null
  return {
    ...record,
    title: text(record.title || record.name || record.label, '明细'),
    meta: text(record.meta || record.subtitle),
    total: record.total || getArray(record.rows).length,
    rows: getArray(record.rows),
    columns: getArray(record.columns || record.tableColumns || record.table_columns)
  }
}

function applySession(res = {}) {
  const data = res.data || {}
  const state = res.state || data.state || {}
  const rawMessages = getArray(state.messages || data.messages || data.data?.messages)
  messages.value = rawMessages.map(normalizeMessage)
  if (currentMode.value === 'resident') {
    residentSessionId.value = text(data.id || data.sessionId || state.sessionId || residentSessionId.value)
  } else {
    sessionId.value = text(data.id || data.sessionId || state.sessionId || sessionId.value)
  }
  scrollBottom()
}

function messageWidgets(message) {
  return getArray(message.widgets)
}

function messageActions(message) {
  return getArray(message.uiActions)
}

function messageKey(message, index) {
  return message.id || `${message.role}-${message.createdAt || index}-${index}`
}

function widgetTypeClass(widget = {}) {
  return widget.type ? `widget-type-${String(widget.type).replace(/[^a-zA-Z0-9_-]/g, '-')}` : ''
}

function widgetTitle(widget = {}) {
  return widget.title || widget.name || '委外查询结果'
}

function widgetSubtitle(widget = {}) {
  return widget.subtitle || widget.description || ''
}

function widgetBadges(widget = {}) {
  return getArray(widget.badges || widget.tags)
}

function widgetStats(widget = {}) {
  return getArray(widget.stats || widget.metrics)
}

function widgetMessage(widget = {}) {
  return widget.message || widget.summary || ''
}

function widgetSections(widget = {}) {
  return getArray(widget.sections)
}

function sectionRows(section = {}) {
  return getArray(section.rows)
}

function sectionColumns(section = {}) {
  const row = sectionRows(section)[0] || {}
  const explicit = getArray(section.columns)
    .map((column) => normalizeColumn(column))
    .filter(Boolean)
  if (explicit.length) return explicit.slice(0, 8)
  const preferred = ['projectNo', 'moldNo', 'orderNo', 'batchNo', 'partName', 'supplierName', 'statusLabel', 'status', 'outsourceTypeLabel', 'deliveryDate', 'quantity']
  const keys = preferred.filter((key) => Object.prototype.hasOwnProperty.call(row, key))
  Object.keys(row).forEach((key) => {
    if (!keys.includes(key) && keys.length < 8) keys.push(key)
  })
  return keys.map((key) => ({ key, label: columnLabel(key) }))
}

function normalizeColumn(column) {
  const record = getRecord(column)
  if (!record) return null
  const key = text(record.key || record.prop || record.field || record.name)
  if (!key) return null
  return { key, label: text(record.label || record.title || key) }
}

function columnLabel(key) {
  const labels = {
    projectNo: '项目号',
    project_no: '项目号',
    moldNo: '模具号',
    mold_no: '模具号',
    orderNo: '工单号',
    order_no: '工单号',
    batchNo: '批次号',
    batch_no: '批次号',
    partName: '零件',
    part_name: '零件',
    supplierName: '加工商',
    supplier_name: '加工商',
    statusLabel: '状态',
    status: '状态',
    outsourceTypeLabel: '委外类型',
    deliveryDate: '交期',
    quantity: '数量'
  }
  return labels[key] || key
}

function tableStyle(section) {
  return `width:${Math.max(sectionColumns(section).length * 170, 680)}rpx`
}

function rowStyle(section) {
  return `grid-template-columns:repeat(${Math.max(sectionColumns(section).length, 1)}, minmax(150rpx, 1fr))`
}

function cellText(value, key = '') {
  if (Array.isArray(value)) return value.join('、') || '-'
  if (getRecord(value)) return value.label || value.name || JSON.stringify(value)
  if (String(key).toLowerCase().includes('date') && typeof value === 'string') return value.slice(0, 10)
  return displayValue(value)
}

function interactionSummary(interaction = {}) {
  const explicit = getArray(interaction.summaryItems)
  if (explicit.length) return explicit
  const values = getRecord(interaction.values) || {}
  return Object.keys(values).slice(0, 6).map((key) => ({ label: columnLabel(key), value: values[key] }))
}

function interactionRows(interaction = {}) {
  return getArray(interaction.previewRows).slice(0, 5)
}

function interactionColumns(interaction = {}) {
  const fakeSection = {
    rows: interactionRows(interaction),
    columns: getArray(interaction.tableColumns)
  }
  return sectionColumns(fakeSection)
}

function interactionTableStyle(interaction) {
  return `width:${Math.max(interactionColumns(interaction).length * 170, 680)}rpx`
}

function interactionRowStyle(interaction) {
  return `grid-template-columns:repeat(${Math.max(interactionColumns(interaction).length, 1)}, minmax(150rpx, 1fr))`
}

function interactionOptions(interaction = {}) {
  return getArray(interaction.options)
}

function canSubmitInteraction(interaction = {}) {
  const actionType = text(interaction.actionType || interaction.action_type)
  return ['scheduling.outsource.select', 'scheduling.outsource.confirm'].includes(actionType)
}

function riskClass(level = '') {
  const risk = text(level, 'low')
  return risk ? `risk-${risk}` : ''
}

function riskLabel(level = '') {
  if (level === 'high') return '高风险'
  if (level === 'medium') return '需确认'
  return '低风险'
}

function canRunUiAction(action = {}) {
  const actionType = text(action.actionType || action.action_type)
  return actionType === 'chat.suggested_question.send' || actionType === ERP_PAGE_OPEN_ACTION || !!action.prompt
}

function handleUiAction(action = {}) {
  const actionType = text(action.actionType || action.action_type)
  if (actionType === 'chat.suggested_question.send' || action.prompt) {
    fillPrompt(action.prompt || action.title || action.label)
    return
  }
  if (actionType === ERP_PAGE_OPEN_ACTION) {
    const routePath = action.routePath || action.payload?.routePath || ''
    toast.showToast(routePath ? `移动端暂未配置页面：${routePath}` : '移动端暂未配置该 ERP 页面')
  }
}

function fillPrompt(prompt) {
  inputText.value = text(prompt)
  scrollBottom()
}

async function ensureChatSession(title = '委外主管对话') {
  if (currentMode.value === 'chat' && sessionId.value) return sessionId.value
  const res = await outsourceAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '创建委外 AI 对话失败')
    return ''
  }
  const data = res.data || {}
  const id = text(data.id || data.sessionId || res.state?.sessionId)
  currentMode.value = 'chat'
  sessionId.value = id
  return id
}

async function ensureResidentSession() {
  if (residentSessionId.value) return residentSessionId.value
  const res = await loadResidentSession()
  if (res) return residentSessionId.value
  return ''
}

async function loadResidentSession() {
  const res = await outsourceAiConversationApi.getResidentSession()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载委外 AI 对话失败')
    return false
  }
  applySession(res)
  return true
}

async function loadRoleQueueSummary() {
  const res = await outsourceAiConversationApi.getRoleQueueSummary()
  if (res.code === API_CODE_SUCCESS) {
    roleQueueSummary.value = res.data || {}
  }
}

async function refreshResidentTodo() {
  currentMode.value = 'resident'
  closeSessionDrawer()
  loading.value = true
  try {
    await Promise.all([loadResidentSession(), loadRoleQueueSummary()])
  } finally {
    loading.value = false
  }
}

async function loadCurrentSession() {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  const res = await outsourceAiConversationApi.getSession(id)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载会话失败')
    return
  }
  applySession(res)
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || busy.value) return
  const optimisticMessage = normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() })
  const shouldReset = currentMode.value !== 'chat' || !sessionId.value
  sending.value = true
  inputText.value = ''
  messages.value = shouldReset ? [optimisticMessage] : [...messages.value, optimisticMessage]
  scrollBottom()
  try {
    const id = await ensureChatSession(content.slice(0, 30) || '委外主管对话')
    if (!id) return
    const res = await outsourceAiConversationApi.sendMessage(id, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      return
    }
    await loadCurrentSession()
    upsertLocalSession({ sessionId: id, title: content.slice(0, 30) || '委外主管对话', updatedAt: new Date().toISOString() })
  } finally {
    sending.value = false
  }
}

async function submitInteraction(interaction, selectedValue = true) {
  if (!canSubmitInteraction(interaction) || workflowSubmitting.value) return
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  workflowSubmitting.value = true
  try {
    const payload = {
      ...(getRecord(interaction.values) || {}),
      actionType: interaction.actionType,
      selectedValue,
      value: selectedValue,
      confirmed: selectedValue === true || selectedValue === 'confirm' || String(interaction.actionType || '').endsWith('.confirm')
    }
    const res = await outsourceAiConversationApi.submitSchedulingAction(id, payload)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '委外交互提交失败')
      return
    }
    applySession(res)
    toast.showSuccessToast('已提交')
  } finally {
    workflowSubmitting.value = false
  }
}

function openSessionDrawer() {
  loadLocalSessions()
  sessionDrawer.value?.open('left')
}

function closeSessionDrawer() {
  sessionDrawer.value?.close()
}

function startNewChat() {
  currentMode.value = 'chat'
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  roleQueueSummary.value = null
  closeSessionDrawer()
}

async function openResidentSession() {
  await refreshResidentTodo()
}

async function openHistorySession(item) {
  if (!item.sessionId) return
  currentMode.value = 'chat'
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    await loadCurrentSession()
    upsertLocalSession({ ...item, updatedAt: new Date().toISOString() })
  } finally {
    loading.value = false
  }
}

async function deleteHistorySession(item) {
  if (!item.sessionId) return
  const res = await outsourceAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) {
    toast.showErrorToast(res.message || '删除会话失败')
    return
  }
  removeLocalSession(item.sessionId)
  if (currentMode.value === 'chat' && sessionId.value === item.sessionId) startNewChat()
}

function loadLocalSessions() {
  const stored = uni.getStorageSync(STORAGE_KEY)
  localSessions.value = getArray(stored).filter((item) => item?.sessionId)
}

function saveLocalSessions() {
  uni.setStorageSync(STORAGE_KEY, localSessions.value.slice(0, 30))
}

function upsertLocalSession(session) {
  if (!session?.sessionId) return
  localSessions.value = [
    { ...session, roleLabel: ROLE_LABEL, roleTitle: ROLE_TITLE },
    ...localSessions.value.filter((item) => item.sessionId !== session.sessionId)
  ].slice(0, 30)
  saveLocalSessions()
}

function removeLocalSession(id) {
  localSessions.value = localSessions.value.filter((item) => item.sessionId !== id)
  saveLocalSessions()
}

function dateGroup(value) {
  const time = value ? new Date(value).getTime() : 0
  if (!time) return '更早'
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (time >= startToday) return '今天'
  if (time >= startToday - 86400000) return '昨天'
  if (time >= startToday - 7 * 86400000) return '近七天'
  return '更早'
}

function formatRelativeTime(value) {
  const time = value ? new Date(value).getTime() : 0
  if (!time) return '-'
  const diff = Date.now() - time
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  return formatTime(value).slice(0, 10)
}

function formatTime(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  const pad = (num) => String(num).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function scrollBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'message-bottom'
    })
  })
}

async function initPage() {
  const ok = await authGuard([
    'ai:procurementConversation:outsourceManager',
    'entrust:project:list',
    'system:outsourceOrder:list',
    'system:outsourceBatch:list',
    'entrust:inquiry:list'
  ])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await refreshResidentTodo()
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'resident') {
    refreshResidentTodo()
  } else if (sessionId.value) {
    loadCurrentSession()
  }
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top)); min-height:0; background:#eef2f7; display:flex; flex-direction:column; overflow:hidden; }
.chat-head { flex:0 0 auto; gap:12rpx; padding:20rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.icon-btn { width:64rpx; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { width:58rpx; height:58rpx; min-height:58rpx; margin-left:-6rpx; border-radius:14rpx; background:transparent; }
.message-scroll { flex:1 1 0; height:0; min-height:0; box-sizing:border-box; }
.message-content-inner { min-height:100%; padding:28rpx 0 24rpx; box-sizing:border-box; }
.hero-panel,.todo-panel,.workbench-note { margin:0 24rpx 22rpx; padding:20rpx; border:1rpx solid #d9e2ef; border-radius:16rpx; background:#fff; box-shadow:0 10rpx 26rpx rgba(15,23,42,.05); box-sizing:border-box; }
.hero-topline { display:flex; align-items:center; gap:10rpx; flex-wrap:wrap; }
.hero-topline text { padding:5rpx 12rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:20rpx; font-weight:900; }
.hero-title { display:block; margin-top:12rpx; color:#0f172a; font-size:42rpx; line-height:1.22; font-weight:900; }
.hero-desc { display:block; margin-top:10rpx; color:#475569; font-size:24rpx; line-height:1.5; }
.chat-guide { margin-top:22rpx; padding:16rpx 18rpx; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.chat-guide-icon { flex:0 0 42rpx; width:42rpx; height:42rpx; border-radius:10rpx; background:#dbeafe; display:flex; align-items:center; justify-content:center; }
.chat-guide text { flex:1; min-width:0; color:#0f172a; font-size:23rpx; line-height:1.5; }
.panel-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.panel-title { display:block; color:#0f172a; font-size:27rpx; line-height:1.35; font-weight:900; }
.panel-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.link-btn,.refresh-btn { flex:0 0 auto; height:56rpx; min-height:56rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#334155; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.todo-list { display:grid; gap:12rpx; margin-top:14rpx; }
.todo-item { min-width:0; padding:14rpx 16rpx; border:1rpx solid #e2e8f0; border-radius:13rpx; background:#f8fafc; box-sizing:border-box; text-align:left; }
.todo-list text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-list text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.35; }
.empty-box,.empty-state { padding:26rpx 18rpx; color:#94a3b8; font-size:23rpx; text-align:center; }
.empty-box:empty { display:none; }
.workbench-note text:first-child { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; }
.workbench-note text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.message-row { display:flex; align-items:flex-start; margin-bottom:28rpx; padding:0 16rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:64rpx; height:64rpx; margin:0 14rpx; border-radius:50%; background:#94a3b8; display:flex; align-items:center; justify-content:center; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:23rpx; font-weight:900; }
.bubble-wrap { max-width:74%; min-width:0; }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; }
.is-user .message-meta { justify-content:flex-end; }
.message-meta text { font-size:21rpx; color:#64748b; }
.bubble { display:inline-block; max-width:100%; padding:19rpx 23rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.is-user .bubble { background:#2563eb; }
.message-content { display:block; font-size:27rpx; line-height:1.55; color:#334155; white-space:pre-wrap; word-break:break-word; }
.is-user .message-content { color:#fff; }
.widget-stack,.ui-action-list,.interaction-options { width:100%; margin-top:12rpx; display:grid; gap:10rpx; }
.ai-widget-card,.interaction-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-head,.interaction-head { min-width:0; display:flex; align-items:flex-start; justify-content:space-between; gap:10rpx; }
.interaction-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.ai-widget-icon,.ui-action-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.ai-widget-title-wrap,.ui-action-body { flex:1; min-width:0; display:grid; gap:3rpx; }
.ai-widget-title,.ui-action-title,.interaction-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ai-widget-subtitle,.ui-action-desc,.interaction-message { display:block; color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-badges { flex:0 1 auto; min-width:0; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6rpx; }
.ai-widget-badges text { padding:3rpx 10rpx; border-radius:999rpx; background:#eff6ff; border:1rpx solid #bfdbfe; color:#2563eb; font-size:19rpx; font-weight:800; line-height:1.35; }
.ai-widget-stats { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.ai-widget-stats view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; text-align:center; }
.ai-widget-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ai-widget-stats text:first-child { color:#0f172a; font-size:25rpx; line-height:1.25; font-weight:900; }
.ai-widget-stats text:last-child { margin-top:3rpx; color:#64748b; font-size:19rpx; }
.ai-widget-message { display:block; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.ai-widget-section { min-width:0; display:grid; gap:8rpx; }
.ai-widget-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.ai-widget-section-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.ai-widget-section-head text:last-child { flex:0 0 auto; color:#64748b; font-size:20rpx; line-height:1.35; }
.ai-widget-table-scroll { width:100%; min-width:0; }
.ai-widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.ai-widget-row { display:grid; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.ai-widget-row:last-child { border-bottom:0; }
.ai-widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-row text:last-child { border-right:0; }
.ai-widget-row-head { background:#f8fafc; }
.ai-widget-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.ai-widget-empty { display:block; padding:18rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; color:#94a3b8; font-size:22rpx; text-align:center; }
.ui-action-chip { padding:12rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; display:flex; align-items:flex-start; gap:10rpx; box-sizing:border-box; }
.ui-action-chip.clickable { background:#eff6ff; border-color:#bfdbfe; }
.ui-action-chip.risk-medium,.interaction-card.risk-medium { border-color:#fed7aa; background:#fff7ed; }
.ui-action-chip.risk-high,.interaction-card.risk-high { border-color:#fecaca; background:#fef2f2; }
.interaction-risk { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.risk-medium .interaction-risk { background:#ffedd5; color:#c2410c; }
.risk-high .interaction-risk { background:#fee2e2; color:#b91c1c; }
.interaction-summary { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.interaction-summary view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; border:1rpx solid #e2e8f0; }
.interaction-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.interaction-summary text:first-child { color:#64748b; font-size:19rpx; }
.interaction-summary text:last-child { margin-top:3rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-options button { width:100%; margin:0; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-sizing:border-box; text-align:left; }
.interaction-options text:first-child { display:block; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-options text:last-child { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.35; }
.card-actions { display:flex; justify-content:flex-end; gap:10rpx; }
.primary-action { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:0; border-radius:12rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:900; }
.primary-action[disabled],.interaction-options button[disabled] { background:#e5e7eb; color:#94a3b8; border-color:#e5e7eb; opacity:1; }
.interaction-foot { display:block; color:#64748b; font-size:20rpx; line-height:1.4; text-align:right; }
.typing-row { margin-bottom:24rpx; }
.typing-bubble { min-width:104rpx; padding:22rpx 24rpx; }
.typing-dots { height:18rpx; display:flex; align-items:center; gap:8rpx; }
.typing-dot { width:10rpx; height:10rpx; border-radius:50%; background:#94a3b8; animation:typingPulse 1.2s ease-in-out infinite; }
.typing-dot:nth-child(2) { animation-delay:.16s; }
.typing-dot:nth-child(3) { animation-delay:.32s; }
@keyframes typingPulse { 0%,80%,100% { opacity:.35; transform:translateY(0); } 40% { opacity:1; transform:translateY(-5rpx); } }
.bottom-anchor { height:24rpx; }
.input-bar { flex:0 0 auto; display:flex; align-items:flex-end; gap:18rpx; padding:20rpx 26rpx calc(20rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.textbox { flex:1; min-width:0; min-height:40px; max-height:220px; padding:10rpx 16rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; overflow-y:auto; display:flex; flex-direction:column; align-items:stretch; }
.message-input { width:100%; height:24px; min-height:24px; padding:0; border:0; background:transparent; font-size:27rpx; line-height:24px; color:#0f172a; box-sizing:border-box; }
.message-input-placeholder { color:#94a3b8; font-size:27rpx; line-height:24px; }
.send-btn { flex:0 0 auto; width:132rpx; height:40px; min-height:40px; margin:0; padding:0; border:0; border-radius:16rpx; background:#2563eb; color:#fff; font-size:27rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.send-btn[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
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
button::after { border:0; }
</style>
