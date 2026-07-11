<template>
  <view class="page">
    <workbench-reminder />
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer"><uni-icons type="bars" size="22" color="#334155" /></button>
      <view class="chat-title-wrap">
        <text class="chat-title">排产人员 AI 对话</text>
        <text class="chat-subtitle">新对话 / 历史会话 · 交期影响、产能冲突、生产需求</text>
      </view>
      <button class="icon-btn" @click="startNewChat"><uni-icons type="plusempty" size="18" color="#2563eb" /></button>
      <agent-notification-bell role-resident="production_planner" />
    </view>

    <scroll-view class="message-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="message-content-inner">
        <view class="intro-panel">
          <text class="entry-badge">ERP AI 管理入口 · 排产人员</text>
          <text class="intro-title">{{ currentMode === 'resident' ? '排产人员待办事项' : '排产人员工作台' }}</text>
          <text class="intro-desc">交期风险、产能冲突和排产协同按计划视角展示。</text>
          <view v-if="currentMode === 'resident'" class="todo-summary-card">
            <view>
              <text class="todo-title">{{ todoSummaryTitle }}</text>
              <text class="todo-subtitle">排产人员</text>
            </view>
            <button class="todo-refresh" :disabled="busy" @click="refreshResidentTodo">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>
          <view v-if="currentMode === 'chat'" class="guide-line">
            <view class="guide-card">
              <view class="guide-icon"><uni-icons type="compose" size="17" color="#2563eb" /></view>
              <text>你可以直接上传模具 ZIP 或核算清单，也可以输入排产相关问题。我会按排产职责整理导入、风险和下一步建议。</text>
            </view>
          </view>
        </view>

        <view v-if="roleQueueItems.length" class="queue-panel">
          <view class="queue-head">
            <view>
              <text class="queue-title">{{ roleQueueSummary?.label || '排产待办' }}</text>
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

        <view v-if="currentMode === 'resident'" class="workbench-note">
          <text>排产人员工作台</text>
          <text>保留通用对话能力，按当前角色边界组织回复。</text>
        </view>

        <view v-if="hasMoldZipImportState" class="upload-state-panel">
          <view class="upload-state-head">
            <view>
              <text class="upload-state-title">{{ moldZipImportTitle }}</text>
              <text class="upload-state-subtitle">模具 ZIP 导入状态</text>
            </view>
            <button v-if="moldZipTaskId" class="todo-refresh" :disabled="busy" @click="refreshMoldZipImportTask()">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>
          <view class="upload-state-stats">
            <view v-for="item in moldZipImportStats" :key="item.label">
              <text>{{ item.value }}</text>
              <text>{{ item.label }}</text>
            </view>
          </view>
          <text v-if="moldZipImportMessage" class="upload-state-message">{{ moldZipImportMessage }}</text>
        </view>

        <view v-if="loading && !visibleMessages.length" class="empty-state"><text>加载排产人员 AI 对话中...</text></view>

        <view v-for="(message, index) in visibleMessages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
          <view class="avatar"><text>{{ message.role === 'user' ? '排' : 'AI' }}</text></view>
          <view class="bubble-wrap">
            <view class="message-meta"><text>{{ message.role === 'user' ? '排产人员' : '排产助手' }}</text><text>{{ formatTime(message.createdAt) }}</text></view>
            <view v-if="message.content" class="bubble"><text class="message-content">{{ message.content }}</text></view>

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
                <button v-for="(option, optionIndex) in interactionOptions(message.interaction)" :key="`${option.value}-${optionIndex}`" class="interaction-option" :disabled="workflowSubmitting || !canSubmitInteraction(message.interaction)" @click="submitInteraction(message.interaction, option.value)">
                  <text>{{ option.label }}</text>
                  <text v-if="option.description">{{ option.description }}</text>
                </button>
              </view>
              <view v-else-if="canSubmitInteraction(message.interaction)" class="card-actions">
                <button class="primary-action" :disabled="workflowSubmitting" @click="submitInteraction(message.interaction, true)">{{ interactionSubmitLabel(message.interaction) }}</button>
              </view>
              <text class="interaction-foot">{{ canSubmitInteraction(message.interaction) ? '确认后会提交到 Agent 后端，并由 ERP/排产服务再次鉴权。' : '该确认项已单独展示，请按提示在 ERP 或对应业务页面继续处理。' }}</text>
            </view>
          </view>
        </view>

        <view v-if="isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar"><text>AI</text></view>
          <view class="bubble-wrap">
            <view class="message-meta"><text>排产助手</text><text>正在回复</text></view>
            <view class="bubble typing-bubble">
              <view class="typing-dots"><view class="typing-dot"></view><view class="typing-dot"></view><view class="typing-dot"></view></view>
            </view>
          </view>
        </view>
        <view id="message-bottom" class="bottom-anchor"></view>
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat'" class="input-bar">
      <view class="textbox">
        <textarea v-model="inputText" class="message-input" auto-height :adjust-position="false" maxlength="-1" :show-confirm-bar="false" confirm-type="send" :placeholder="inputPlaceholder" placeholder-class="message-input-placeholder" />
        <view class="composer-tools">
          <view class="upload-mode-toggle">
            <button
              v-for="item in productionUploadModes"
              :key="item.value"
              :class="productionUploadMode === item.value ? 'upload-type active' : 'upload-type'"
              :disabled="busy"
              @click="selectProductionUploadMode(item.value)"
            >
              {{ item.label }}
            </button>
          </view>
          <button class="attach-btn" :disabled="busy" @click="chooseProductionUploadFile">
            <uni-icons v-if="!choosingFile && !uploadingFile" type="paperclip" size="18" color="#334155" />
            <uni-icons v-else type="spinner-cycle" size="18" color="#2563eb" />
          </button>
        </view>
      </view>
      <button class="send-btn" :disabled="busy || !inputText.trim()" @click="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">排产人员AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer"><uni-icons type="closeempty" size="19" color="#64748b" /></button>
        </view>
        <view class="drawer-nav">
          <button :class="currentMode === 'resident' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession"><uni-icons type="calendar" size="17" color="#334155" /><text>待办事项</text></button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat"><uni-icons type="plusempty" size="17" color="#334155" /><text>新对话</text></button>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title"><uni-icons type="chatbubble" size="17" color="#64748b" /><text>会话</text></view>
          <view v-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-label">{{ group.label }}</text>
            <view v-for="item in group.sessions" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
              <view class="session-item-main"><text class="session-title">{{ item.title || '排产人员对话' }}</text><text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text></view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)"><uni-icons type="trash" size="16" color="#94a3b8" /></button>
            </view>
          </view>
        </view>
        <view class="drawer-foot"><uni-icons type="gear" size="17" color="#64748b" /><text>设置</text></view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { productionPlannerAiConversationApi } from '../../../api/production/plannerAiConversation'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const sessionId = ref('')
const residentSessionId = ref('')
const currentMode = ref('resident')
const sessionState = ref({})
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const choosingFile = ref(false)
const uploadingFile = ref(false)
const workflowSubmitting = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const localSessions = ref([])
const sessionDrawer = ref(null)
const roleQueueSummary = ref(null)
const productionUploadMode = ref('mold_zip')
const STORAGE_KEY = 'production_planner_ai_conversation_sessions'

const productionUploadModes = [
  { value: 'mold_zip', label: '模具 ZIP', accept: ['zip'] },
  { value: 'cost_sheet', label: '核算清单', accept: ['xls', 'xlsx'] }
]

const ERP_PAGE_OPEN_ACTION = 'erp.page.open'
const SUGGESTED_QUESTION_ACTION = 'chat.suggested_question.send'

const MOBILE_ERP_ROUTE_MAP = {
  '/production/workOrder': '/pages/work-report/index',
  '/production/workOrder/index': '/pages/work-report/index',
  '/production/workReport': '/pages/work-report/index',
  '/production/procedureWorkReport': '/pages/work-report/index',
  '/scheduling/planning/exception': '/pages/exception/index',
  '/scheduling/planning/exception-center': '/pages/exception/index',
  '/abnormal/report/index': '/pages/exception/index',
  '/quality/exceptionCenter': '/pages/quality/exceptionCenter/index',
  '/equipment': '/pages/equipment/overview',
  '/system/equipment': '/pages/equipment/overview',
  '/scheduling/resource/equipment': '/pages/equipment/overview',
  '/warehouse/inbound': '/pages/material-inbound/index',
  '/warehouse/outbound': '/pages/material-outbound/index',
  '/outsource/order': '/pages/processor/order/index',
  '/outsource/material-ship': '/pages/processor/material-receipt/index',
  '/outsource/product-receipt': '/pages/processor/product-ship/index',
  '/entrust/processor/progress/index': '/pages/processor/progress/index'
}

const busy = computed(() => sending.value || choosingFile.value || uploadingFile.value || workflowSubmitting.value || loading.value)
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items))
const visibleMessages = computed(() => {
  if (currentMode.value !== 'resident') return messages.value
  return messages.value.filter((message) => {
    if (message.role === 'user') return false
    return getArray(message.widgets).length || getArray(message.uiActions).length || message.interaction
  })
})
const inputPlaceholder = computed(() => productionUploadMode.value === 'mold_zip'
  ? '可直接上传模具 ZIP 或核算清单，导入/预览结果会在会话卡片里显示，也可以输入排产侧问题...'
  : '可直接上传模具 ZIP 或核算清单，导入/预览结果会在会话卡片里显示，也可以输入排产侧问题...')
const moldZipImportState = computed(() => getRecord(sessionState.value.production_mold_zip_import) || {})
const hasMoldZipImportState = computed(() => Object.keys(moldZipImportState.value).length > 0)
const moldZipTaskId = computed(() => compactText(moldZipImportState.value.taskId || moldZipImportState.value.task_id || moldZipImportState.value.id))
const moldZipImportTitle = computed(() => {
  const state = moldZipImportState.value
  return compactText(state.moldNo || state.mold_no || state.zipFileName || state.zip_file_name || state.fileName) || '模具 ZIP 导入任务'
})
const moldZipImportMessage = computed(() => {
  const state = moldZipImportState.value
  return compactText(state.message || state.msg || state.error || state.stageMessage || state.stage_message)
})
const moldZipImportStats = computed(() => {
  const state = moldZipImportState.value
  return [
    { label: '状态', value: cellText(state.status || state.currentStage || state.current_stage || state.state, 'status') },
    { label: '零件JSON', value: cellText(state.totalJsonFiles ?? state.total_json_files ?? state.totalParts ?? state.total_parts, 'totalJsonFiles') },
    { label: '已处理', value: cellText(state.processedCount ?? state.processed_count ?? state.finishedCount ?? state.finished_count, 'processedCount') },
    { label: '进度', value: formatPercent(state.progress ?? state.percent ?? state.progressPercent ?? state.progress_percent) }
  ]
})
const todoSummaryTitle = computed(() => {
  if (loading.value && currentMode.value === 'resident') return '排产数据同步中'
  const count = roleQueueSummary.value?.pendingCount || roleQueueItems.value.length || 0
  return count ? `${count} 项待办` : '当前没有待处理事项'
})
const groupedLocalSessions = computed(() => {
  const groups = []
  ;['今天', '昨天', '近七天', '更早'].forEach((label) => {
    const sessions = localSessions.value.filter((item) => dateGroup(item.updatedAt) === label)
    if (sessions.length) groups.push({ label, sessions })
  })
  return groups
})

function getRecord(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : null }
function getArray(value) { return Array.isArray(value) ? value : [] }
function text(value, fallback = '') { const result = value === undefined || value === null ? '' : String(value).trim(); return result || fallback }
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
        routePath: compactText(record.routePath || record.route_path || payload.routePath || payload.route_path),
        routeQuery: getRecord(record.routeQuery || record.route_query || payload.routeQuery || payload.route_query) || {},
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
  const costSheet = normalizeCostSheetWidget(record, index)
  if (costSheet) return costSheet
  const rows = getArray(record.rows)
  const sections = getArray(record.sections).length ? getArray(record.sections) : rows.length ? [{ title: record.title || '明细', rows, columns: record.columns, total: rows.length }] : []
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

function normalizeCostSheetWidget(record, index = 0) {
  const type = compactText(record.type || record.widgetType || record.widget_type)
  const data = getRecord(record.data) || getRecord(record.preview) || {}
  if (type !== 'production_cost_sheet_preview' && data.type !== 'production_cost_sheet_preview') return null
  const file = getRecord(data.file) || {}
  const sheets = getArray(data.sheets).map((sheet) => getRecord(sheet)).filter(Boolean)
  const totals = getRecord(data.summary?.totals) || {}
  const stats = [
    { label: '工作表', value: data.parsedSheetCount ?? sheets.length },
    { label: '总行数', value: sheets.reduce((total, sheet) => total + Number(sheet.rowCount || 0), 0) },
    { label: '预览行', value: sheets.reduce((total, sheet) => total + Number(sheet.previewCount || getArray(sheet.rows).length || 0), 0) },
    { label: '只读', value: data.readOnly === false ? '否' : '是' }
  ]
  const summaryStats = Object.keys(totals).map((key) => {
    const item = getRecord(totals[key])
    if (!item || !item.count) return null
    return { label: compactText(item.label || key), value: item.sum ?? item.value ?? '-' }
  }).filter(Boolean)
  return {
    ...record,
    id: compactText(record.id || record.key) || `production-cost-sheet-${index}`,
    type: 'production_cost_sheet_preview',
    title: compactText(record.title) || '排产核算清单预览',
    subtitle: compactText(file.originalFilename || file.original_filename || file.name) || '只读预览，未写入 ERP',
    message: compactText(record.message || record.summary),
    badges: ['核算清单', '只读预览'],
    stats: [...stats, ...summaryStats].slice(0, 8),
    sections: sheets.map((sheet, sheetIndex) => {
      const columns = normalizeCostSheetColumns(sheet)
      const rows = getArray(sheet.rows).map((row) => normalizeCostSheetRow(row, columns)).filter(Boolean)
      return {
        title: compactText(sheet.name) || `工作表 ${sheetIndex + 1}`,
        columns,
        rows,
        total: sheet.rowCount ?? rows.length,
        unit: '行',
        truncated: sheet.truncated === true,
        emptyText: '暂无可预览行'
      }
    })
  }
}

function normalizeCostSheetColumns(sheet = {}) {
  const columns = getArray(sheet.columns).slice(0, 8).map((column, index) => {
    const record = getRecord(column) || {}
    const key = compactText(record.key || `col_${index + 1}`)
    return {
      key,
      label: compactText(record.header || record.label || record.rawHeader || key) || `列${index + 1}`
    }
  }).filter((column) => column.key)
  if (columns.length) return columns
  const firstRow = getRecord(getArray(sheet.rows)[0])
  const values = getRecord(firstRow?.values) || getRecord(firstRow?.displayValues) || {}
  return Object.keys(values).slice(0, 8).map((key) => ({ key, label: smartColumnLabel(key) }))
}

function normalizeCostSheetRow(row, columns = []) {
  const record = getRecord(row)
  if (!record) return null
  const values = getRecord(record.values) || {}
  const displayValues = getRecord(record.displayValues) || getRecord(record.display_values) || {}
  const output = { rowIndex: record.rowIndex || record.row_index }
  columns.forEach((column) => {
    output[column.key] = values[column.key] ?? displayValues[column.label] ?? displayValues[column.key] ?? ''
  })
  if (output.rowIndex && !columns.some((column) => column.key === 'rowIndex')) {
    output.rowIndex = record.rowIndex || record.row_index
  }
  return output
}
function normalizeWidgetStat(stat) {
  const record = getRecord(stat)
  if (!record) return null
  return { label: compactText(record.label || record.name || record.key), value: record.value ?? record.count ?? record.total ?? '-' }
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
  rows.forEach((row) => Object.keys(row || {}).forEach((key) => { if (!keys.includes(key)) keys.push(key) }))
  const preferred = ['order', 'orderNo', 'workOrderNo', 'gongdan_id', 'moldNo', 'part', 'partNo', 'partName', 'operation', 'process', 'resource', 'machine', 'startTime', 'endTime', 'plannedStart', 'plannedEnd', 'deliveryDate', 'statusLabel', 'status', 'risk', 'reason']
  return [...preferred.filter((key) => keys.includes(key)), ...keys.filter((key) => !preferred.includes(key))].slice(0, 8).map((key) => ({ key, label: smartColumnLabel(key) }))
}
function smartColumnLabel(key) {
  const labels = {
    order: '工单号',
    orderNo: '订单号',
    workOrderNo: '工单号',
    gongdan_id: '工单号',
    mo_ref: '工单号',
    projectNo: '项目号',
    batchNo: '批次号',
    moldNo: '模号',
    part: '零件',
    partNo: '零件号',
    item: '零件',
    item_id: '零件号',
    partName: '零件',
    operation: '工序',
    operationName: '工序',
    operation_name: '工序',
    process: '工序',
    resource: '设备',
    machine: '机台',
    machineName: '机台',
    workcenter: '工作中心',
    workCenter: '工作中心',
    start: '开始',
    end: '结束',
    startTime: '开始时间',
    endTime: '结束时间',
    plannedStart: '计划开始',
    plannedEnd: '计划结束',
    duration: '工时',
    deliveryDate: '交期',
    dueDate: '交期',
    expectedFinish: '预计完成',
    priority: '优先级',
    progress: '进度',
    delayDays: '延期天数',
    risk: '风险',
    riskLevel: '风险等级',
    exceptionType: '异常类型',
    targetResource: '目标设备',
    preplanSessionId: '预排会话',
    sessionId: '会话',
    moldNo: '模号',
    supplier: '供应商',
    supplierName: '供应商',
    supplier_name: '供应商',
    statusLabel: '状态',
    status: '状态',
    itemCount: '明细数',
    total: '总数',
    name: '名称',
    outsourceTypeLabel: '委外类型',
    moldNos: '模号',
    group: '分组',
    score: '评分',
    inquiry_status: '询价状态',
    impact: '影响',
    reason: '原因',
    action: '动作',
    success: '结果',
    message: '返回信息',
    value: '内容',
    label: '字段'
  }
  return labels[key] || key
}
function normalizeMessage(message = {}) {
  return {
    id: message.id || message.message_id || '',
    role: String(message.role || 'assistant'),
    content: text(message.content || message.assistant_message || message.message),
    createdAt: message.createdAt || message.created_at || message.timestamp || '',
    interaction: normalizeInteraction(message),
    uiActions: normalizeUiActions(message),
    widgets: normalizeMessageWidgets(message)
  }
}
function applySession(payload = {}) {
  const data = getRecord(payload.data) || {}
  const state = getRecord(payload.state) || getRecord(data.state) || getRecord(payload) || {}
  sessionState.value = {
    ...state,
    messages: getArray(state.messages).length ? state.messages : getArray(data.messages),
    events: getArray(state.events).length ? state.events : getArray(data.events)
  }
  messages.value = getArray(sessionState.value.messages).map(normalizeMessage).filter(messageHasDisplayContent)
  scrollBottom()
}
function messageHasDisplayContent(message) {
  return Boolean(message.content || getArray(message.widgets).length || getArray(message.uiActions).length || message.interaction)
}

function normalizeSessionSummary(session = {}) {
  return { sessionId: String(session.sessionId || session.session_id || ''), title: session.title || '排产人员对话', updatedAt: session.updatedAt || session.updated_at || new Date().toISOString(), roleResidentKey: session.roleResidentKey || session.role_resident_key || null, conversationKind: session.conversationKind || 'chat' }
}
function loadLocalSessions() { const rows = uni.getStorageSync(STORAGE_KEY); localSessions.value = (Array.isArray(rows) ? rows : []).map(normalizeSessionSummary).filter((item) => item.sessionId).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()) }
function saveLocalSessions() { uni.setStorageSync(STORAGE_KEY, localSessions.value.slice(0, 50)) }
function upsertLocalSession(session = {}) { const item = normalizeSessionSummary(session); if (!item.sessionId) return; localSessions.value = [item, ...localSessions.value.filter((row) => row.sessionId !== item.sessionId)].slice(0, 50); saveLocalSessions() }
function removeLocalSession(value) { localSessions.value = localSessions.value.filter((item) => item.sessionId !== value); saveLocalSessions() }
function dateGroup(value) { const date = new Date(value); if (Number.isNaN(date.getTime())) return '更早'; const start = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime(); const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(); const diff = Math.floor((start - target) / 86400000); return diff <= 0 ? '今天' : diff === 1 ? '昨天' : diff <= 7 ? '近七天' : '更早' }
function formatRelativeTime(value) { const date = new Date(value); if (Number.isNaN(date.getTime())) return ''; const diff = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000)); return diff < 1 ? '刚刚' : diff < 60 ? `${diff} 分钟` : diff < 1440 ? `${Math.floor(diff / 60)} 小时` : `${Math.floor(diff / 1440)} 天` }
function formatTime(value) { if (!value) return '-'; const date = new Date(value); if (Number.isNaN(date.getTime())) return String(value).slice(0, 16); const pad = (n) => String(n).padStart(2, '0'); return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}` }

function cellText(value, key) {
  if (value === null || value === undefined || value === '') return '-'
  if (key === 'success' && typeof value === 'boolean') return value ? '成功' : '失败'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.length ? value.map((item) => compactText(item) || JSON.stringify(item)).join('；') : '-'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
function formatPercent(value) {
  if (value === null || value === undefined || value === '') return '-'
  const number = Number(value)
  if (!Number.isFinite(number)) return String(value)
  if (number <= 1 && number >= 0) return `${Math.round(number * 100)}%`
  return `${Math.round(number)}%`
}
function messageWidgetsToRender(message) { return getArray(message.widgets).filter(Boolean) }
function widgetTypeClass(widget) { const type = compactText(widget?.type).replace(/[^A-Za-z0-9_-]+/g, '-'); return type ? `widget-type-${type}` : 'widget-type-default' }
function widgetTitle(widget) { return compactText(widget?.title || widget?.name) || '业务卡片' }
function widgetSubtitle(widget) { return compactText(widget?.subtitle || widget?.description) }
function widgetMessage(widget) { return compactText(widget?.message || widget?.summary) }
function widgetBadges(widget) { return getArray(widget?.badges).map((item) => compactText(item)).filter(Boolean) }
function widgetStats(widget) { return getArray(widget?.stats).filter((stat) => getRecord(stat)) }
function widgetStatLabel(stat) { return compactText(stat?.label || stat?.name || stat?.key) }
function widgetStatValue(stat) { const value = stat?.value ?? stat?.count ?? stat?.total; return value === null || value === undefined || value === '' ? '-' : String(value) }
function widgetSections(widget) { return getArray(widget?.sections).filter((section) => getRecord(section)) }
function widgetRows(section) { return getArray(section?.rows).map((row) => getRecord(row)).filter(Boolean) }
function widgetColumns(section) { const rows = widgetRows(section); return normalizeWidgetColumns(section?.columns, rows) }
function widgetSectionTitle(section) { return compactText(section?.title || section?.name) || '明细' }
function widgetSectionMeta(section) { const rows = widgetRows(section); const total = section?.total ?? rows.length; const unit = compactText(section?.unit) || '项'; if (section?.truncated) return `显示前 ${rows.length} / ${total} ${unit}`; if (Number(total) > rows.length) return `共 ${total} ${unit}`; return '' }
function widgetEmptyText(section) { return compactText(section?.emptyText || section?.empty_text) || '暂无数据' }
function widgetTableStyle(section) { return { width: `${Math.max(widgetColumns(section).length, 4) * 176}rpx` } }
function widgetRowStyle(section) { return { gridTemplateColumns: `repeat(${Math.max(widgetColumns(section).length || 1, 1)}, minmax(0, 1fr))` } }

function uiActionLabel(action) { return compactText(action?.title || action?.label || action?.actionType || action?.action_type) || '待处理动作' }
function uiActionDescription(action) { return compactText(action?.description || action?.desc || action?.prompt) }
function uiActionClass(action) { const risk = compactText(action?.riskLevel || action?.risk_level || 'low').toLowerCase(); if (risk === 'high') return 'risk-high'; if (risk === 'medium') return 'risk-medium'; return 'risk-low' }
function uiActionPrompt(action) { const payload = getRecord(action?.payload) || {}; return compactText(action?.prompt || action?.question || payload.prompt || payload.question || action?.title || action?.label) }
function uiActionType(action) { return compactText(action?.actionType || action?.action_type) }
function canRunUiAction(action) {
  const actionType = uiActionType(action)
  if (actionType === SUGGESTED_QUESTION_ACTION) return Boolean(uiActionPrompt(action))
  if (actionType === ERP_PAGE_OPEN_ACTION) return Boolean(resolveMobileErpUrl(action))
  return Boolean(uiActionPrompt(action))
}
function normalizeRoutePath(path = '') {
  const raw = compactText(path).split('?')[0].replace(/\/+$/, '')
  if (!raw) return ''
  return raw.startsWith('/') ? raw : `/${raw}`
}
function normalizeRouteQuery(value) {
  if (!value) return {}
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value)
      return getRecord(parsed) || {}
    } catch (error) {
      return {}
    }
  }
  return getRecord(value) ? { ...value } : {}
}
function routeQueryString(query = {}) {
  const entries = Object.keys(query)
    .filter((key) => query[key] !== undefined && query[key] !== null && query[key] !== '')
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(String(query[key]))}`)
  return entries.join('&')
}
function resolveMobileErpUrl(action = {}) {
  const payload = getRecord(action.payload) || {}
  const routePath = normalizeRoutePath(action.routePath || action.route_path || payload.routePath || payload.route_path)
  if (!routePath) return ''
  const mobilePath = MOBILE_ERP_ROUTE_MAP[routePath] || MOBILE_ERP_ROUTE_MAP[routePath.replace(/^\/entrust\//, '/outsource/')]
  if (!mobilePath) return ''
  const routeQuery = normalizeRouteQuery(action.routeQuery || action.route_query || payload.routeQuery || payload.route_query)
  const query = routeQueryString({ ...routeQuery, from: routeQuery.from || 'agent', t: Date.now() })
  return `${mobilePath}${query ? `?${query}` : ''}`
}
function handleUiAction(action) {
  if (!canRunUiAction(action) || busy.value) {
    if (uiActionType(action) === ERP_PAGE_OPEN_ACTION) {
      const routePath = action?.routePath || action?.route_path || action?.payload?.routePath || action?.payload?.route_path
      toast.showToast(routePath ? `移动端暂未配置页面：${routePath}` : '移动端暂未配置该 ERP 页面')
    }
    return
  }
  if (uiActionType(action) === ERP_PAGE_OPEN_ACTION) {
    uni.navigateTo({ url: resolveMobileErpUrl(action) })
    return
  }
  inputText.value = uiActionPrompt(action)
  scrollBottom()
}

function shouldShowInteractionCard(message) { return Boolean(message?.interaction) }
function interactionTitle(interaction) { return compactText(interaction?.title || interaction?.name) || '需要确认' }
function interactionMessage(interaction) { return compactText(interaction?.message || interaction?.description) }
function interactionRisk(interaction) { return compactText(interaction?.riskLevel || interaction?.risk_level || 'low').toLowerCase() }
function interactionRiskClass(interaction) { const risk = interactionRisk(interaction); if (risk === 'high') return 'risk-high'; if (risk === 'medium') return 'risk-medium'; return 'risk-low' }
function interactionRiskLabel(interaction) { const risk = interactionRisk(interaction); if (risk === 'high') return '高风险'; if (risk === 'medium') return '需确认'; return '低风险' }
function interactionOptions(interaction) {
  return getArray(interaction?.options).map((option, index) => {
    const record = getRecord(option) || {}
    return { label: compactText(record.label || record.title || record.name || record.value) || `选项 ${index + 1}`, value: record.value ?? record.key ?? index, description: compactText(record.description || record.desc) }
  })
}
function interactionPreviewRows(interaction) { return getArray(interaction?.previewRows || interaction?.preview_rows).map((row) => getRecord(row)).filter(Boolean).slice(0, 6) }
function interactionPreviewColumns(interaction) { const rows = interactionPreviewRows(interaction); return normalizeWidgetColumns(interaction?.tableColumns || interaction?.table_columns, rows).slice(0, 6) }
function interactionPreviewTableStyle(interaction) { return { width: `${Math.max(interactionPreviewColumns(interaction).length, 4) * 176}rpx` } }
function interactionPreviewRowStyle(interaction) { return { gridTemplateColumns: `repeat(${Math.max(interactionPreviewColumns(interaction).length || 1, 1)}, minmax(0, 1fr))` } }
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
  return Object.keys(values).filter((key) => !['idempotencyKey', 'idempotency_key'].includes(key)).slice(0, 4).map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
}
function canSubmitInteraction(interaction) {
  const actionType = compactText(interaction?.actionType || interaction?.action_type)
  return [
    'scheduling.preplan.preview',
    'scheduling.preplan.select',
    'scheduling.outsource.select',
    'scheduling.outsource.confirm',
    'scheduling.formal_schedule.confirm',
    'scheduling.batch_schedule.confirm',
    'scheduling.urgent.schedule.confirm',
    'scheduling.exception.create.confirm',
    'scheduling.route_adjustment.apply',
    'scheduling.gantt.move.confirm',
    'scheduling.action.formal_schedule_part',
    'scheduling.action.formal_schedule_batch',
    'scheduling.action.outsource_operation',
    'scheduling.action.schedule_urgent_order',
    'scheduling.action.create_exception',
    'scheduling.action.apply_route_adjustment',
    'scheduling.action.move_gantt_item'
  ].includes(actionType)
}
function interactionSubmitLabel(interaction) { return compactText(interaction?.submitLabel || interaction?.submit_label) || '提交' }

function normalizeSchedulingActionType(actionType = '') {
  const map = {
    'scheduling.action.formal_schedule_part': 'scheduling.formal_schedule.confirm',
    'scheduling.action.formal_schedule_batch': 'scheduling.batch_schedule.confirm',
    'scheduling.action.outsource_operation': 'scheduling.outsource.confirm',
    'scheduling.action.schedule_urgent_order': 'scheduling.urgent.schedule.confirm',
    'scheduling.action.create_exception': 'scheduling.exception.create.confirm',
    'scheduling.action.apply_route_adjustment': 'scheduling.route_adjustment.apply',
    'scheduling.action.move_gantt_item': 'scheduling.gantt.move.confirm'
  }
  return map[actionType] || actionType
}

function selectProductionUploadMode(value) {
  productionUploadMode.value = value || 'mold_zip'
}

function uploadModeConfig(value = productionUploadMode.value) {
  return productionUploadModes.find((item) => item.value === value) || productionUploadModes[0]
}

function fileExtension(value) {
  const raw = compactText(value).split('?')[0].replace(/\\/g, '/')
  const name = raw.split('/').pop() || raw
  const index = name.lastIndexOf('.')
  return index >= 0 ? name.slice(index + 1).toLowerCase() : ''
}

function productionUploadModeByFileName(fileName) {
  const extension = fileExtension(fileName)
  if (extension === 'zip') return 'mold_zip'
  if (['xls', 'xlsx'].includes(extension)) return 'cost_sheet'
  return productionUploadMode.value
}

function validateProductionUploadFile(file) {
  const extension = fileExtension(file?.name || file?.path)
  const mode = productionUploadModeByFileName(file?.name || file?.path)
  const allowed = uploadModeConfig(mode).accept || []
  if (!extension || !allowed.includes(extension)) {
    toast.showErrorToast('请选择 zip、xls 或 xlsx 格式文件')
    return false
  }
  productionUploadMode.value = mode
  return true
}

function isAndroidApp() {
  const info = uni.getSystemInfoSync?.() || {}
  return info.platform === 'android' && typeof plus !== 'undefined'
}

function chooseErrorMessage(error) {
  const message = compactText(error?.errMsg || error?.message || error)
  if (!message) return '无法打开文件选择器'
  if (/cancel/i.test(message) || message.includes('取消')) return ''
  return message
}

function chooseFileCompat() {
  const mode = uploadModeConfig()
  return new Promise((resolve, reject) => {
    if (isAndroidApp()) {
      chooseAndroidFile().then(resolve).catch(reject)
      return
    }
    const options = {
      count: 1,
      type: 'all',
      extension: mode.accept,
      success: resolve,
      fail: reject
    }
    if (typeof uni.chooseFile === 'function') {
      uni.chooseFile({
        ...options,
        fail: (error) => {
          if (isAndroidApp()) {
            chooseAndroidFile().then(resolve).catch(reject)
            return
          }
          reject(error)
        }
      })
      return
    }
    if (typeof uni.chooseMessageFile === 'function') {
      uni.chooseMessageFile({
        ...options,
        type: 'file',
        fail: (error) => {
          if (isAndroidApp()) {
            chooseAndroidFile().then(resolve).catch(reject)
            return
          }
          reject(error)
        }
      })
      return
    }
    reject(new Error('当前平台不支持选择文件'))
  })
}

function chooseAndroidFile() {
  return new Promise((resolve, reject) => {
    try {
      const main = plus.android.runtimeMainActivity()
      const Intent = plus.android.importClass('android.content.Intent')
      const intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
      intent.addCategory(Intent.CATEGORY_OPENABLE)
      intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      intent.setType('*/*')
      main.onActivityResult = (requestCode, resultCode, data) => {
        if (requestCode !== 8148) return
        try {
          if (resultCode !== -1 || !data) {
            reject(new Error('已取消选择文件'))
            return
          }
          plus.android.importClass(data)
          const uri = data.getData()
          if (!uri) {
            reject(new Error('未获取到文件路径'))
            return
          }
          resolveAndroidUri(uri).then(resolve).catch(reject)
        } catch (error) {
          reject(error)
        }
      }
      main.startActivityForResult(intent, 8148)
    } catch (error) {
      reject(error)
    }
  })
}

function androidUriDisplayName(uri) {
  try {
    const main = plus.android.runtimeMainActivity()
    const resolver = main.getContentResolver()
    plus.android.importClass(resolver)
    const OpenableColumns = plus.android.importClass('android.provider.OpenableColumns')
    const cursor = resolver.query(uri, null, null, null, null)
    if (!cursor) return ''
    plus.android.importClass(cursor)
    try {
      const index = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
      if (index >= 0 && cursor.moveToFirst()) return compactText(cursor.getString(index))
    } finally {
      cursor.close()
    }
  } catch (error) {
    return ''
  }
  return ''
}

function normalizeAndroidFileName(uri) {
  const displayName = androidUriDisplayName(uri)
  if (displayName) return displayName
  const raw = compactText(uri?.getLastPathSegment?.() || uri)
  const decoded = decodeURIComponent(raw.split('/').pop() || raw)
  return decoded || '排产上传文件'
}

function sanitizeCacheFileName(fileName) {
  return compactText(fileName || `production-upload-${Date.now()}`).replace(/[\\/:*?"<>|]+/g, '_') || `production-upload-${Date.now()}`
}

function copyAndroidUriToCache(uri, fileName) {
  return new Promise((resolve, reject) => {
    let inputStream
    let outputStream
    let inputChannel
    let outputChannel
    try {
      const main = plus.android.runtimeMainActivity()
      const resolver = main.getContentResolver()
      plus.android.importClass(resolver)
      inputStream = resolver.openInputStream(uri)
      if (!inputStream) {
        reject(new Error('无法读取所选文件'))
        return
      }
      const File = plus.android.importClass('java.io.File')
      const FileOutputStream = plus.android.importClass('java.io.FileOutputStream')
      const cacheDir = main.getCacheDir()
      const outFile = new File(cacheDir, `${Date.now()}_${sanitizeCacheFileName(fileName)}`)
      outputStream = new FileOutputStream(outFile)
      try {
        const Channels = plus.android.importClass('java.nio.channels.Channels')
        inputChannel = Channels.newChannel(inputStream)
        outputChannel = outputStream.getChannel()
        let position = 0
        let copied = outputChannel.transferFrom(inputChannel, position, 1024 * 1024)
        while (copied > 0) {
          position += copied
          copied = outputChannel.transferFrom(inputChannel, position, 1024 * 1024)
        }
      } catch (channelError) {
        let value = inputStream.read()
        while (value !== -1) {
          outputStream.write(value)
          value = inputStream.read()
        }
      }
      outputStream.flush()
      resolve(outFile.getAbsolutePath())
    } catch (error) {
      reject(error)
    } finally {
      try { inputChannel?.close?.() } catch (error) {}
      try { outputChannel?.close?.() } catch (error) {}
      try { inputStream?.close?.() } catch (error) {}
      try { outputStream?.close?.() } catch (error) {}
    }
  })
}

async function resolveAndroidUri(uri) {
  const fileName = normalizeAndroidFileName(uri)
  const scheme = compactText(uri?.getScheme?.()).toLowerCase()
  if (scheme === 'file') {
    return { tempFiles: [{ path: uri.getPath(), name: fileName }] }
  }
  const cachedPath = await copyAndroidUriToCache(uri, fileName)
  return { tempFiles: [{ path: cachedPath, name: fileName }] }
}

function normalizeChosenFile(result = {}) {
  const file = result.tempFiles?.[0] || result.tempFilePaths?.[0]
  if (typeof file === 'string') return { path: file, name: file.split(/[\\/]/).pop() || '排产上传文件' }
  return {
    path: file?.path || file?.tempFilePath || '',
    name: file?.name || file?.path?.split(/[\\/]/).pop() || file?.tempFilePath?.split(/[\\/]/).pop() || '排产上传文件'
  }
}

async function ensureCurrentSession(title = '排产人员对话', options = {}) {
  const applyCreatedSession = options.applyCreatedSession !== false
  if (currentMode.value === 'chat' && sessionId.value) return sessionId.value
  const res = await productionPlannerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '创建排产人员 AI 对话失败'); return '' }
  sessionId.value = res.data?.session_id || ''
  currentMode.value = 'chat'
  roleQueueSummary.value = null
  upsertLocalSession({ sessionId: sessionId.value, title: res.data?.title || title, updatedAt: new Date().toISOString() })
  if (applyCreatedSession) applySession(res)
  return sessionId.value
}
async function ensureResidentSession() {
  const res = await productionPlannerAiConversationApi.getResidentSession()
  if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '加载排产人员 AI 对话失败'); return '' }
  residentSessionId.value = res.data?.session_id || residentSessionId.value
  sessionId.value = ''
  currentMode.value = 'resident'
  applySession(res)
  return residentSessionId.value
}
async function loadRoleQueueSummary() {
  const res = await productionPlannerAiConversationApi.getRoleQueueSummary()
  roleQueueSummary.value = res.code === API_CODE_SUCCESS ? res.data : null
}
async function refreshResidentTodo() {
  loading.value = true
  try {
    await Promise.all([ensureResidentSession(), loadRoleQueueSummary()])
  } finally {
    loading.value = false
  }
}
async function loadCurrentSession() {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  const res = await productionPlannerAiConversationApi.getSession(id)
  if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '加载会话失败'); return }
  applySession(res)
}
async function chooseProductionUploadFile() {
  if (busy.value) return
  let chosen
  choosingFile.value = true
  try {
    chosen = normalizeChosenFile(await chooseFileCompat())
  } catch (error) {
    const message = chooseErrorMessage(error)
    if (message) toast.showErrorToast(`选择文件失败：${message}`)
    return
  } finally {
    choosingFile.value = false
  }
  if (!chosen.path) {
    toast.showErrorToast('未选择文件')
    return
  }
  if (!validateProductionUploadFile(chosen)) return
  await uploadProductionFile(chosen)
}

async function uploadProductionFile(file) {
  uploadingFile.value = true
  const mode = productionUploadModeByFileName(file.name || file.path)
  productionUploadMode.value = mode
  const title = mode === 'mold_zip' ? '上传模具 ZIP' : '上传核算清单'
  try {
    const id = await ensureCurrentSession(title)
    if (!id) return
    const res = mode === 'mold_zip'
      ? await productionPlannerAiConversationApi.importMoldZip(id, file.path)
      : await productionPlannerAiConversationApi.previewCostSheet(id, file.path, { sheetScope: 'first', previewLimit: 200 })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || `${title}失败`)
      return
    }
    await loadCurrentSession()
    if (mode === 'mold_zip') {
      const taskId = compactText(res.data?.taskId || res.data?.task_id || res.data?.id)
      toast.showSuccessToast('模具 ZIP 导入任务已创建')
      if (taskId) await refreshMoldZipImportTask(taskId)
      return
    }
    toast.showSuccessToast('核算清单已读取')
  } finally {
    uploadingFile.value = false
  }
}

async function refreshMoldZipImportTask(taskId = moldZipTaskId.value) {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  const currentTaskId = compactText(taskId)
  if (!id || !currentTaskId) return
  const res = await productionPlannerAiConversationApi.getMoldZipImportTask(id, currentTaskId)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '查询模具 ZIP 导入进度失败')
    return
  }
  await loadCurrentSession()
}

async function submitInteraction(interaction, selectedValue = true) {
  const actionType = normalizeSchedulingActionType(compactText(interaction?.actionType || interaction?.action_type))
  if (!canSubmitInteraction(interaction) || workflowSubmitting.value) {
    if (!canSubmitInteraction(interaction)) toast.showErrorToast('该操作请在 ERP 或对应业务页面处理')
    return
  }
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  workflowSubmitting.value = true
  try {
    const values = getRecord(interaction.values) || {}
    const nestedValues = getRecord(values.values) || {}
    const payload = {
      ...values,
      ...nestedValues,
      actionType,
      selectedValue,
      value: selectedValue,
      confirmed: selectedValue === true || selectedValue === 'confirm' || actionType.endsWith('.confirm')
    }
    const res = await productionPlannerAiConversationApi.submitSchedulingAction(id, payload)
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '排产交互提交失败'); return }
    applySession(res)
    toast.showSuccessToast('已提交')
  } finally {
    workflowSubmitting.value = false
  }
}
async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || busy.value) return
  const shouldResetMessages = currentMode.value !== 'chat' || !sessionId.value
  const optimisticMessage = { role: 'user', content, createdAt: new Date().toISOString() }
  sending.value = true
  inputText.value = ''
  messages.value = shouldResetMessages ? [optimisticMessage] : [...messages.value, optimisticMessage]
  scrollBottom()
  try {
    const id = await ensureCurrentSession(content.slice(0, 30) || '排产人员对话', { applyCreatedSession: false })
    if (!id) return
    const res = await productionPlannerAiConversationApi.sendMessage(id, content, [])
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || 'AI 回复失败'); return }
    await loadCurrentSession()
    if (currentMode.value === 'chat') upsertLocalSession({ sessionId: sessionId.value, title: content.slice(0, 30) || '排产人员对话', updatedAt: new Date().toISOString() })
  } finally {
    sending.value = false
  }
}
function openSessionDrawer() { loadLocalSessions(); sessionDrawer.value?.open('left') }
function closeSessionDrawer() { sessionDrawer.value?.close() }
async function openResidentSession() { closeSessionDrawer(); await refreshResidentTodo() }
function startNewChat() { currentMode.value = 'chat'; sessionId.value = ''; roleQueueSummary.value = null; sessionState.value = {}; messages.value = []; inputText.value = ''; closeSessionDrawer() }
async function openHistorySession(item) { if (!item.sessionId) return; currentMode.value = 'chat'; sessionId.value = item.sessionId; closeSessionDrawer(); loading.value = true; try { await loadCurrentSession(); upsertLocalSession({ ...item, updatedAt: new Date().toISOString() }) } finally { loading.value = false } }
async function deleteHistorySession(item) { if (!item.sessionId) return; const res = await productionPlannerAiConversationApi.deleteSession(item.sessionId); if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) { toast.showErrorToast(res.message || '删除会话失败'); return } removeLocalSession(item.sessionId); if (currentMode.value === 'chat' && sessionId.value === item.sessionId) startNewChat() }
function messageKey(message, index) { return message.id || `${message.role}-${message.createdAt || index}-${index}` }
function scrollBottom() { nextTick(() => { scrollIntoView.value = ''; nextTick(() => { scrollIntoView.value = 'message-bottom' }) }) }
async function initPage() {
  const ok = await authGuard([
    'ai:procurementConversation:productionPlanner',
    'scheduling:smart:list',
    'scheduling:gantt:list',
    'scheduling:preplan:preview',
    'scheduling:preplan:query',
    'scheduling:order:list',
    'scheduling:write',
    'system:mold:add',
    'system:mold:query',
    'production:workOrder:list',
    'production:workReport:list',
    'production:procedureWorkReport:list'
  ])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await refreshResidentTodo()
}
onLoad(initPage)
onShow(() => { if (initialized.value) { if (currentMode.value === 'resident') refreshResidentTodo(); else if (sessionId.value) loadCurrentSession() } })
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
.message-content-inner { min-height:100%; padding:30rpx 0 22rpx; box-sizing:border-box; }
.intro-panel,.queue-panel,.upload-state-panel { margin:0 32rpx 24rpx; }
.entry-badge { display:block; width:max-content; max-width:100%; margin-bottom:8rpx; padding:5rpx 16rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:21rpx; font-weight:800; box-sizing:border-box; }
.intro-title { display:block; font-size:42rpx; line-height:1.22; font-weight:900; color:#0f172a; }
.intro-desc { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.45; color:#475569; }
.todo-summary-card { margin-top:18rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); }
.todo-summary-card > view { flex:1; min-width:0; }
.todo-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.todo-refresh { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.todo-refresh text { color:#334155; font-size:22rpx; }
.guide-line { margin-top:18rpx; }
.guide-card { display:flex; align-items:flex-start; gap:12rpx; padding:16rpx 18rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eef6ff; box-sizing:border-box; }
.guide-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#dbeafe; display:flex; align-items:center; justify-content:center; }
.guide-card text { flex:1; min-width:0; color:#0f172a; font-size:24rpx; line-height:1.55; }
.queue-panel { padding:18rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.queue-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.queue-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.queue-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.queue-list { margin-top:14rpx; display:grid; gap:12rpx; }
.queue-item { padding:14rpx 16rpx; border:1rpx solid #e2e8f0; border-radius:13rpx; background:#f8fafc; }
.queue-item text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.queue-item text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; }
.workbench-note { margin:0 32rpx 24rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.workbench-note text:first-child { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; }
.workbench-note text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.upload-state-panel { padding:18rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.upload-state-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.upload-state-head > view { flex:1; min-width:0; }
.upload-state-title { display:block; color:#0f172a; font-size:26rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.upload-state-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.upload-state-stats { margin-top:14rpx; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.upload-state-stats view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; text-align:center; }
.upload-state-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.upload-state-stats text:first-child { color:#0f172a; font-size:24rpx; line-height:1.25; font-weight:900; }
.upload-state-stats text:last-child { margin-top:3rpx; color:#64748b; font-size:19rpx; }
.upload-state-message { display:block; margin-top:12rpx; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.empty-state { min-height:140rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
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
.ai-widget-card,.interaction-card { width:100%; margin-top:12rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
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
@keyframes typingPulse { 0%,80%,100% { opacity:.35; transform:translateY(0); } 40% { opacity:1; transform:translateY(-5rpx); } }
.bottom-anchor { height:24rpx; }
.input-bar { flex:0 0 auto; display:flex; align-items:flex-end; gap:18rpx; padding:20rpx 26rpx calc(20rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.textbox { flex:1; min-width:0; min-height:40px; max-height:220px; padding:10rpx 16rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; overflow-y:auto; display:flex; flex-direction:column; align-items:stretch; }
.message-input { width:100%; height:24px; min-height:24px; padding:0; border:0; background:transparent; font-size:27rpx; line-height:24px; color:#0f172a; box-sizing:border-box; }
.message-input-placeholder { color:#94a3b8; font-size:27rpx; line-height:24px; }
.composer-tools { margin-top:10rpx; display:flex; align-items:center; gap:10rpx; }
.upload-mode-toggle { flex:1; min-width:0; padding:5rpx; border:1rpx solid #e2e8f0; border-radius:999rpx; background:#f1f5f9; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:4rpx; }
.upload-type { min-width:0; height:50rpx; min-height:50rpx; margin:0; padding:0 10rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.upload-type.active { background:#fff; color:#0f172a; box-shadow:0 5rpx 12rpx rgba(15,23,42,.08); }
.attach-btn { flex:0 0 auto; width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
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

/* #ifdef APP-PLUS */
/* App端WebView对gap支持不稳定，AI对话布局统一用margin补齐间距。 */
.chat-head,.todo-summary-card,.todo-refresh,.guide-card,.queue-head,.upload-state-head,.message-meta,.ai-widget-head,.interaction-head,.ai-widget-section-head,.ui-action-chip,.input-bar,.composer-tools,.popup-head,.tech-head,.approval-head,.diagnostic-head,.card-actions,.approval-actions,.head-actions { gap:0; }
.chat-head > view + view,.chat-head > text + text,.todo-summary-card > view + view,.guide-card > view + view,.queue-head > view + view,.upload-state-head > view + view,.ai-widget-head > view + view,.interaction-head > view + view,.ai-widget-section-head > view + view,.ui-action-chip > view + view,.input-bar > view + view,.composer-tools > view + view,.popup-head > view + view,.tech-head > view + view,.approval-head > view + view,.diagnostic-head > view + view,.head-actions > view + view { margin-left:12rpx; }
.todo-refresh > text + text,.todo-refresh > view + view,.message-meta > text + text,.message-meta > view + view,.card-actions > button + button,.approval-actions > button + button { margin-left:10rpx; }
.role-skill-tags,.todo-summary-items,.approval-list,.approval-list,.message-meta,.ai-widget-badges,.approval-list,.tag-row { gap:0; }
.role-skill-tags > view,.role-skill-tags > text,.todo-summary-items > view,.approval-list > view,.approval-list > button,.ai-widget-badges > view,.ai-widget-badges > text,.tag-row > view,.tag-row > text { margin-right:8rpx; margin-bottom:8rpx; }
.todo-items,.queue-list,.widget-stack,.ui-action-list,.interaction-options,.tech-list { gap:0; }
.todo-items > view + view,.queue-list > view + view,.widget-stack > view + view,.ui-action-list > view + view,.interaction-options > view + view,.tech-list > view + view { margin-top:12rpx; }
.ai-widget-card,.interaction-card,.issue-card { gap:0; }
.ai-widget-card > view + view,.interaction-card > view + view,.issue-card > view + view { margin-top:12rpx; }
.ai-widget-title-wrap,.ui-action-body,.interaction-head > view { gap:0; }
.ai-widget-title-wrap > text + text,.ui-action-body > text + text,.interaction-head > view > text + text { margin-top:4rpx; }
.ai-widget-stats,.interaction-summary,.metrics-panel,.popup-stats,.upload-state-stats,.diagnostic-metrics,.people-filter-row { gap:0; }
.ai-widget-stats > view,.interaction-summary > view,.metrics-panel > view,.popup-stats > view,.upload-state-stats > view,.diagnostic-metrics > view,.people-filter-row > view { margin:0 4rpx 8rpx; }
.preview-row,.detail-row { gap:0; }
.preview-row > view + view,.detail-row > view + view { margin-top:8rpx; }
.typing-dots { gap:0; justify-content:space-between; }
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
/* #endif */</style>
