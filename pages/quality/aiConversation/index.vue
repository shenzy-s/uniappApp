<template>
  <view class="page">
    <workbench-reminder />
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">品质人员 AI 对话</text>
        <text class="chat-subtitle">{{ currentMode === 'todo' ? '品质待办工作台' : '新对话 / 历史会话' }} · 质检待办、验收结果、质量异常</text>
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
        <view class="intro-panel">
          <text class="home-badge">ERP AI 管理入口 · 品质人员</text>
          <text class="home-title">{{ qualityWorkbench.title }}</text>
          <text class="home-desc">{{ qualityWorkbench.summary }}</text>

          <view v-if="currentMode === 'todo'" class="todo-summary-card">
            <view>
              <text class="todo-title">{{ todoSummaryTitle }}</text>
              <text class="todo-subtitle">品质人员</text>
            </view>
            <button class="todo-refresh" :disabled="busy" @click="loadResidentSession">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view class="guide-line">
            <view class="guide-card">
              <view class="guide-icon">
                <uni-icons type="compose" size="17" color="#2563eb" />
              </view>
              <text>你可以直接输入品质人员相关问题，我会按当前角色职责整理查询、风险和下一步建议。</text>
            </view>
          </view>
        </view>

        <view v-if="loading && !messages.length" class="empty-state">
          <text>加载品质人员 AI 对话中...</text>
        </view>

        <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
          <view class="avatar">
            <text>{{ message.role === 'user' ? '质' : 'AI' }}</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>{{ message.role === 'user' ? '品质人员' : '品质助手' }}</text>
              <text>{{ formatTime(message.createdAt) }}</text>
            </view>
            <view v-if="message.content" class="bubble">
              <text class="message-content">{{ message.content }}</text>
            </view>

            <view v-if="messageWidgetsToRender(message).length" class="widget-stack">
              <view
                v-for="(widget, widgetIndex) in messageWidgetsToRender(message)"
                :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`"
                :class="['ai-widget-card', widgetTypeClass(widget)]"
              >
                <view class="ai-widget-head">
                  <view class="ai-widget-icon">
                    <uni-icons type="compose" size="16" color="#2563eb" />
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
                  <view v-for="(stat, statIndex) in widgetStats(widget)" :key="`${widgetStatLabel(stat)}-${statIndex}`">
                    <text>{{ widgetStatValue(stat) }}</text>
                    <text>{{ widgetStatLabel(stat) }}</text>
                  </view>
                </view>

                <text v-if="widgetMessage(widget)" class="ai-widget-message">{{ widgetMessage(widget) }}</text>

                <view
                  v-for="(section, sectionIndex) in widgetSections(widget)"
                  :key="`${widgetSectionTitle(section)}-${sectionIndex}`"
                  class="ai-widget-section"
                >
                  <view class="ai-widget-section-head">
                    <text>{{ widgetSectionTitle(section) }}</text>
                    <text v-if="widgetSectionMeta(section)">{{ widgetSectionMeta(section) }}</text>
                  </view>
                  <scroll-view v-if="widgetRows(section).length" class="ai-widget-table-scroll" scroll-x>
                    <view class="ai-widget-table" :style="widgetTableStyle(section)">
                      <view class="ai-widget-row ai-widget-row-head" :style="widgetRowStyle(section)">
                        <text v-for="column in widgetColumns(section)" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view
                        v-for="(row, rowIndex) in widgetRows(section)"
                        :key="`widget-row-${rowIndex}`"
                        class="ai-widget-row"
                        :style="widgetRowStyle(section)"
                      >
                        <text v-for="column in widgetColumns(section)" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                      </view>
                    </view>
                  </scroll-view>
                  <text v-else class="ai-widget-empty">{{ widgetEmptyText(section) }}</text>
                </view>
              </view>
            </view>

            <view v-if="getArray(message.uiActions).length" class="ui-action-list">
              <view
                v-for="(action, actionIndex) in getArray(message.uiActions)"
                :key="action.id || `${action.actionType || 'action'}-${actionIndex}`"
                :class="['ui-action-chip', uiActionClass(action), canRunUiAction(action) ? 'clickable' : '']"
                @click="handleUiAction(action)"
              >
                <view class="ui-action-icon">
                  <uni-icons type="compose" size="15" color="#2563eb" />
                </view>
                <view class="ui-action-body">
                  <text class="ui-action-title">{{ uiActionLabel(action) }}</text>
                  <text v-if="uiActionDescription(action)" class="ui-action-desc">{{ uiActionDescription(action) }}</text>
                </view>
              </view>
            </view>

            <view
              v-if="shouldShowInteractionCard(message)"
              :class="['interaction-card', interactionRiskClass(message.interaction)]"
            >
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
                  <view
                    v-for="(row, rowIndex) in interactionPreviewRows(message.interaction)"
                    :key="`interaction-row-${rowIndex}`"
                    class="ai-widget-row"
                    :style="interactionPreviewRowStyle(message.interaction)"
                  >
                    <text v-for="column in interactionPreviewColumns(message.interaction)" :key="column.key">
                      {{ cellText(row[column.key], column.key) }}
                    </text>
                  </view>
                </view>
              </scroll-view>
              <view v-if="interactionOptions(message.interaction).length" class="interaction-options">
                <view v-for="(option, optionIndex) in interactionOptions(message.interaction)" :key="`${option.value}-${optionIndex}`">
                  <text>{{ option.label }}</text>
                  <text v-if="option.description">{{ option.description }}</text>
                </view>
              </view>
              <text class="interaction-foot">该确认项已单独展示，请按提示在 ERP 或当前业务页面继续处理。</text>
            </view>
          </view>
        </view>
        <view v-if="isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar">
            <text>AI</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>品质助手</text>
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

    <view class="input-bar">
      <view class="textbox">
        <textarea
          v-model="inputText"
          class="message-input"
          auto-height
          :adjust-position="false"
          maxlength="-1"
          :show-confirm-bar="false"
          confirm-type="send"
          :placeholder="qualityWorkbench.composerPlaceholder"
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
          <text class="drawer-title">品质人员AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>

        <view class="drawer-nav">
          <button :class="currentMode === 'todo' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession">
            <uni-icons type="checkbox" size="17" color="#334155" />
            <text>{{ qualityWorkbench.primaryTaskLabel }}</text>
          </button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat">
            <uni-icons type="plusempty" size="17" color="#334155" />
            <text>{{ qualityWorkbench.conversationLabel }}</text>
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
                <text class="session-title">{{ item.title || '品质人员对话' }}</text>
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
import { qualityAiConversationApi } from '../../../api/quality/aiConversation'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const sessionId = ref('')
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const currentMode = ref('chat')
const localSessions = ref([])
const sessionDrawer = ref(null)
const roleQueueSummary = ref(null)
const sessionState = ref({})
const STORAGE_KEY_QUALITY_AI_SESSIONS = 'quality_ai_conversation_sessions'

const qualityWorkbench = {
  layout: 'quality_inspection',
  title: '品质人员工作台',
  summary: '质检待办、验收结果和质量异常按品质视角展示。',
  lanes: [
    { key: 'inspection', title: '质检待办', summary: '查看待检和验收事项。' },
    { key: 'exception', title: '质量异常', summary: '整理异常、退回和复检。' }
  ],
  featureLabels: ['主动提醒', '质检待办', '验收结果', '质量异常'],
  primaryTaskLabel: '打开品质待办',
  conversationLabel: '新建品质对话',
  composerPlaceholder: '可查询质检待办、验收结果或质量异常...'
}

const busy = computed(() => loading.value || sending.value)
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items || roleQueueSummary.value?.tasks)
  .map((item, index) => getRecord(item) || { title: text(item, `待办 ${index + 1}`) }))
const roleQueueCount = computed(() => {
  const summary = roleQueueSummary.value || {}
  const count = summary.pendingCount ?? summary.pending_count ?? summary.total ?? roleQueueItems.value.length
  return Number(count) || roleQueueItems.value.length
})
const todoSummaryTitle = computed(() => {
  if (loading.value) return '品质待办同步中'
  return roleQueueCount.value ? `${roleQueueCount.value} 项待处理事项` : '暂无待处理事项'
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

function getRecord(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : null }
function getArray(value) { return Array.isArray(value) ? value : [] }
function text(value, fallback = '') {
  const result = value === undefined || value === null ? '' : String(value).trim()
  return result || fallback
}
function compactText(value) { return text(value, '') }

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
    summaryItems: getArray(raw.summaryItems || raw.summary_items || raw.summaryFields || raw.summary_fields),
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
      ? [{ title: record.title || '明细', rows, columns: record.columns, total: rows.length }]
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
  const rows = getArray(record.rows || record.items || record.data)
    .map((row) => getRecord(row))
    .filter(Boolean)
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
  const normalizedColumns = getArray(columns)
    .map((column, index) => {
      const record = getRecord(column)
      if (!record) return null
      const key = compactText(record.key || record.prop || record.field || record.name || `column_${index}`)
      return key ? { key, label: compactText(record.label || record.title || record.name) || smartColumnLabel(key) } : null
    })
    .filter(Boolean)
  if (normalizedColumns.length) return normalizedColumns

  const keys = []
  rows.forEach((row) => {
    Object.keys(row || {}).forEach((key) => {
      if (!keys.includes(key)) keys.push(key)
    })
  })
  const preferred = [
    'inspectionNo', 'inspection_no', 'orderNo', 'workOrderNo', 'work_order_no',
    'projectNo', 'moldNo', 'partNo', 'partName', 'materialNo', 'materialName',
    'processName', 'operationName', 'qualityResult', 'quality_result',
    'defectType', 'exceptionType', 'quantity', 'ngQuantity', 'passQuantity',
    'statusLabel', 'status', 'inspector', 'inspectionDate', 'expectedDate',
    'supplierName', 'purchaseOrderNo', 'requestNo'
  ]
  return [
    ...preferred.filter((key) => keys.includes(key)),
    ...keys.filter((key) => !preferred.includes(key))
  ].slice(0, 8).map((key) => ({ key, label: smartColumnLabel(key) }))
}

function smartColumnLabel(key) {
  const labels = {
    id: 'ID',
    no: '单号',
    orderNo: '订单号',
    order_no: '订单号',
    workOrderNo: '工单号',
    work_order_no: '工单号',
    projectNo: '项目号',
    project_no: '项目号',
    moldNo: '模号',
    mold_no: '模号',
    partNo: '零件号',
    part_no: '零件号',
    partName: '零件名称',
    part_name: '零件名称',
    materialNo: '物料号',
    material_no: '物料号',
    materialName: '物料名称',
    material_name: '物料名称',
    itemCode: '物料号',
    itemName: '名称',
    name: '名称',
    specification: '规格',
    spec: '规格',
    model: '型号',
    processName: '工序',
    process_name: '工序',
    operationName: '工序',
    operation_name: '工序',
    inspectionNo: '检验单',
    inspection_no: '检验单',
    checkItem: '检验项',
    check_item: '检验项',
    qualityResult: '质检结果',
    quality_result: '质检结果',
    qualityDisposition: '处理方式',
    quality_disposition: '处理方式',
    disposition: '处理方式',
    defectType: '缺陷类型',
    defect_type: '缺陷类型',
    exceptionType: '异常类型',
    exception_type: '异常类型',
    reason: '原因',
    quantity: '数量',
    qty: '数量',
    ngQuantity: '不良数',
    ng_quantity: '不良数',
    passQuantity: '合格数',
    pass_quantity: '合格数',
    unit: '单位',
    inspector: '检验员',
    inspectionDate: '检验日期',
    inspection_date: '检验日期',
    expectedDate: '计划日期',
    expected_date: '计划日期',
    supplierName: '供应商',
    supplier_name: '供应商',
    purchaseOrderNo: '采购订单',
    purchase_order_no: '采购订单',
    requestNo: '采购申请',
    request_no: '采购申请',
    statusLabel: '状态',
    status_label: '状态',
    status: '状态',
    message: '返回信息',
    success: '结果',
    action: '动作',
    label: '标签',
    value: '值'
  }
  return labels[key] || key
}

function normalizeMessage(message = {}, fallbackRole = 'assistant') {
  return {
    id: message.id || message.message_id || '',
    role: String(message.role || fallbackRole),
    content: text(message.content || message.assistant_message || message.assistantMessage || message.message),
    createdAt: message.createdAt || message.created_at || message.timestamp || '',
    interaction: normalizeInteraction(message),
    uiActions: normalizeUiActions(message),
    widgets: normalizeMessageWidgets(message)
  }
}

function normalizeSessionSummary(session = {}) {
  return {
    sessionId: String(session.sessionId || session.session_id || ''),
    title: session.title || '品质人员对话',
    updatedAt: session.updatedAt || session.updated_at || new Date().toISOString(),
    roleResidentKey: session.roleResidentKey || session.role_resident_key || null,
    conversationKind: session.conversationKind || 'chat'
  }
}

function loadLocalSessions() {
  const rows = uni.getStorageSync(STORAGE_KEY_QUALITY_AI_SESSIONS)
  localSessions.value = (Array.isArray(rows) ? rows : [])
    .map(normalizeSessionSummary)
    .filter((item) => item.sessionId)
    .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
}

function saveLocalSessions() {
  uni.setStorageSync(STORAGE_KEY_QUALITY_AI_SESSIONS, localSessions.value.slice(0, 50))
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
  sessionState.value = getRecord(state) || {}
  const stateMessages = getArray(sessionState.value.messages)
  messages.value = stateMessages.map((message) => normalizeMessage(message)).filter(messageHasDisplayContent)
  scrollBottom()
}

function applySessionPayload(payload = {}) {
  const data = getRecord(payload.data) || {}
  const state = getRecord(payload.state) || getRecord(data.state) || getRecord(payload) || {}
  sessionState.value = {
    ...state,
    messages: getArray(state.messages).length ? state.messages : getArray(data.messages),
    events: getArray(state.events).length ? state.events : getArray(data.events)
  }
  messages.value = getArray(sessionState.value.messages).map((message) => normalizeMessage(message)).filter(messageHasDisplayContent)
  scrollBottom()
}

function messageHasDisplayContent(message) {
  return Boolean(
    message.content ||
    getArray(message.widgets).length ||
    getArray(message.uiActions).length ||
    message.interaction
  )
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

function startNewChat() {
  currentMode.value = 'chat'
  sessionId.value = ''
  sessionState.value = {}
  roleQueueSummary.value = null
  messages.value = []
  inputText.value = ''
  closeSessionDrawer()
}

async function openHistorySession(item = {}) {
  if (!item.sessionId) return
  currentMode.value = 'chat'
  roleQueueSummary.value = null
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await qualityAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载会话失败')
      removeLocalSession(item.sessionId)
      return
    }
    sessionId.value = res.data?.session_id || item.sessionId
    applySessionPayload(res)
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
  const res = await qualityAiConversationApi.deleteSession(item.sessionId)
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
  return compactText(widget?.title || widget?.name) || '业务卡片'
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
  return ''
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

function canRunUiAction(action) {
  return compactText(action?.actionType || action?.action_type) === 'chat.suggested_question.send' && Boolean(uiActionPrompt(action))
}

function handleUiAction(action) {
  if (!canRunUiAction(action) || busy.value) return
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
  const explicit = getArray(interaction?.summaryItems || interaction?.summary_items)
    .map((item) => getRecord(item))
    .filter(Boolean)
    .map((item, index) => ({
      label: compactText(item.label || item.name || item.key) || `字段 ${index + 1}`,
      value: cellText(item.value ?? item.text, item.key || item.name)
    }))
  if (explicit.length) return explicit.slice(0, 4)

  const values = getRecord(interaction?.values) || {}
  const schema = getArray(interaction?.schema)
  if (schema.length) {
    return schema.slice(0, 4).map((field, index) => {
      const record = getRecord(field) || {}
      const key = compactText(record.name || record.prop || `field_${index}`)
      return {
        label: compactText(record.label || key) || `字段 ${index + 1}`,
        value: cellText(values[key], key)
      }
    })
  }
  return Object.keys(values)
    .slice(0, 4)
    .map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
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
      qualityAiConversationApi.getResidentSession(),
      qualityAiConversationApi.getRoleQueueSummary()
    ])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载品质人员 AI 对话失败')
      return
    }
    roleQueueSummary.value = queueRes.code === API_CODE_SUCCESS ? queueRes.data || null : null
    if (currentMode.value === 'todo') sessionId.value = res.data?.session_id || sessionId.value
    const state = res.state || res.data?.state || {}
    if (currentMode.value === 'todo') applySessionMessages(state)
  } finally {
    loading.value = false
  }
}

async function refreshCurrentSessionMessages() {
  if (!sessionId.value) return false
  const res = await qualityAiConversationApi.getSession(sessionId.value)
  if (res.code !== API_CODE_SUCCESS) return false
  applySessionPayload(res)
  return true
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || busy.value) return
  const shouldCreateNewChat = currentMode.value !== 'todo' && !sessionId.value
  const shouldResetMessages = shouldCreateNewChat
  const optimisticMessage = { role: 'user', content, createdAt: new Date().toISOString() }
  sending.value = true
  messages.value = shouldResetMessages ? [optimisticMessage] : [...messages.value, optimisticMessage]
  inputText.value = ''
  scrollBottom()
  try {
    if (!sessionId.value && currentMode.value === 'todo') {
      const resident = await qualityAiConversationApi.getResidentSession()
      if (resident.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(resident.message || '加载品质人员常驻会话失败')
        return
      }
      sessionId.value = resident.data?.session_id || ''
    }
    if (shouldCreateNewChat) {
      const created = await qualityAiConversationApi.createChatSession(content.slice(0, 30) || '品质人员对话')
      if (created.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(created.message || '创建品质人员 AI 对话失败')
        return
      }
      sessionId.value = created.data?.session_id || ''
      currentMode.value = 'chat'
      roleQueueSummary.value = null
      upsertLocalSession({
        sessionId: sessionId.value,
        title: created.data?.title || content.slice(0, 30) || '品质人员对话',
        updatedAt: new Date().toISOString()
      })
    }
    if (!sessionId.value) {
      toast.showErrorToast('缺少品质人员 AI 会话，无法发送消息')
      return
    }
    const res = await qualityAiConversationApi.sendMessage(sessionId.value, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      return
    }
    const refreshed = await refreshCurrentSessionMessages()
    if (!refreshed) {
      const responseMessages = getArray(res.data?.state?.messages || res.state?.messages)
      if (responseMessages.length) {
        messages.value = responseMessages.map((message) => normalizeMessage(message)).filter(messageHasDisplayContent)
      } else {
        const fallbackMessage = normalizeMessage({
          role: 'assistant',
          content: res.data?.assistant_message || res.data?.assistantMessage || res.data?.message || '',
          widgets: res.data?.widgets || res.data?.messageWidgets || res.data?.message_widgets,
          uiActions: res.data?.uiActions || res.data?.ui_actions,
          interaction: res.data?.interaction || res.data?.interaction_request,
          createdAt: new Date().toISOString()
        })
        if (messageHasDisplayContent(fallbackMessage)) messages.value = [...messages.value, fallbackMessage]
      }
    }
    if (currentMode.value === 'chat') {
      const existing = localSessions.value.find((item) => item.sessionId === sessionId.value)
      upsertLocalSession({
        sessionId: sessionId.value,
        title: existing?.title || content.slice(0, 30) || '品质人员对话',
        updatedAt: new Date().toISOString()
      })
    }
    scrollBottom()
  } finally {
    sending.value = false
  }
}

async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:qualityUser'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  startNewChat()
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') {
    loadResidentSession()
  } else if (sessionId.value) {
    refreshCurrentSessionMessages()
  }
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); min-height:0; background:#eef2f7; display:flex; flex-direction:column; overflow:hidden; }
.chat-head { flex:0 0 auto; gap:12rpx; padding:20rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:flex-start; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:800; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.icon-btn { width:64rpx; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin-left:-6rpx; border-radius:14rpx; background:transparent; }
.menu-btn:active { background:#eef4ff; }
.message-scroll { flex:1 1 0; height:0; min-height:0; box-sizing:border-box; }
.message-content-inner { min-height:100%; padding:26rpx 0 20rpx; box-sizing:border-box; }
.intro-panel { margin:0 32rpx 26rpx; }
.home-badge { display:inline-block; max-width:100%; margin:0 0 10rpx; padding:6rpx 18rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:22rpx; font-weight:800; box-sizing:border-box; }
.home-title { display:block; font-size:46rpx; line-height:1.18; font-weight:900; color:#0f172a; }
.home-desc { display:block; margin-top:10rpx; font-size:26rpx; line-height:1.5; color:#475569; }
.todo-summary-card { margin-top:18rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 22rpx rgba(15,23,42,.04); display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.todo-summary-card > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.todo-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; }
.todo-subtitle { display:block; color:#64748b; font-size:21rpx; line-height:1.35; }
.todo-refresh { flex:0 0 auto; height:56rpx; min-height:56rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:6rpx; }
.todo-refresh text { color:#334155; font-size:22rpx; font-weight:800; }
.todo-refresh[disabled] { opacity:.65; }
.guide-line { margin-top:18rpx; }
.guide-card { min-width:0; padding:18rpx 20rpx; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; display:flex; align-items:flex-start; gap:14rpx; box-sizing:border-box; }
.guide-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#dbeafe; display:flex; align-items:center; justify-content:center; }
.guide-card text { flex:1; min-width:0; color:#1e293b; font-size:24rpx; line-height:1.55; word-break:break-word; }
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
.ai-widget-card.widget-type-procurement-order-list { padding:0; overflow:hidden; }
.ai-widget-card.widget-type-quality-inspection-list,.ai-widget-card.widget-type-quality-exception-list { padding:0; overflow:hidden; }
.ai-widget-head { min-width:0; display:flex; align-items:flex-start; gap:10rpx; }
.widget-type-procurement-order-list .ai-widget-head,.widget-type-quality-inspection-list .ai-widget-head,.widget-type-quality-exception-list .ai-widget-head { padding:14rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; }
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
.widget-type-procurement-order-list .ai-widget-section,.widget-type-quality-inspection-list .ai-widget-section,.widget-type-quality-exception-list .ai-widget-section { gap:0; }
.ai-widget-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.widget-type-procurement-order-list .ai-widget-section-head,.widget-type-quality-inspection-list .ai-widget-section-head,.widget-type-quality-exception-list .ai-widget-section-head { padding:12rpx 14rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; }
.ai-widget-section-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.ai-widget-section-head text:last-child { flex:0 0 auto; color:#64748b; font-size:20rpx; line-height:1.35; }
.ai-widget-table-scroll { width:100%; min-width:0; }
.ai-widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.widget-type-procurement-order-list .ai-widget-table,.widget-type-quality-inspection-list .ai-widget-table,.widget-type-quality-exception-list .ai-widget-table { width:720rpx !important; border:0; border-radius:0; }
.ai-widget-row { display:grid; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.ai-widget-row:last-child { border-bottom:0; }
.ai-widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-row text:last-child { border-right:0; }
.ai-widget-row-head { background:#f8fafc; }
.ai-widget-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.widget-type-procurement-order-list .ai-widget-row text,.widget-type-quality-inspection-list .ai-widget-row text,.widget-type-quality-exception-list .ai-widget-row text { padding:14rpx 12rpx; font-size:22rpx; }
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
.interaction-options view { padding:10rpx 12rpx; border-radius:10rpx; border:1rpx solid #e2e8f0; background:#f8fafc; }
.interaction-options text:first-child { display:block; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-options text:last-child { display:block; margin-top:3rpx; color:#64748b; font-size:20rpx; line-height:1.4; }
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
button::after { border:0; }
</style>
