<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">设计人员 AI 对话</text>
        <text class="chat-subtitle">新对话 / 历史会话 · 图纸上传、设计清单、采购申请跟进</text>
      </view>
      <button class="icon-btn" @click="startNewChat">
        <uni-icons type="plusempty" size="18" color="#2563eb" />
      </button>
    </view>

    <scroll-view
      class="message-scroll"
      scroll-y
      :scroll-into-view="scrollIntoView"
      :scroll-with-animation="true"
    >
      <view class="message-content-inner">
        <view class="intro-panel">
          <text class="entry-badge">{{ roleEntryLabel }}</text>
          <text class="intro-title">{{ currentMode === 'resident' ? '设计人员待办事项' : '设计人员工作台' }}</text>
          <text class="intro-desc">设计侧上传、解析和采购申请确认集中在这里。</text>
          <view v-if="currentMode === 'chat'" class="role-skill-tags">
            <text v-for="label in roleFeatureLabels" :key="label">{{ label }}</text>
          </view>
          <view v-if="currentMode === 'resident'" class="todo-summary-card">
            <view>
              <text class="todo-title">{{ todoSummaryTitle }}</text>
              <text class="todo-subtitle">{{ todoSummarySubtitle }}</text>
            </view>
            <button class="todo-refresh" :disabled="loading" @click="refreshResidentTodo">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>{{ loading ? '刷新中' : '刷新' }}</text>
            </button>
          </view>
          <view v-if="currentMode === 'resident' && roleQueueItems.length" class="todo-items">
            <view v-for="(item, index) in roleQueueItems" :key="`${item.kind || 'todo'}-${item.id || index}`" class="todo-item">
              <text>{{ item.title || '待办事项' }}</text>
              <text>{{ item.subtitle || item.kind || '' }}</text>
            </view>
          </view>
          <view v-if="currentMode === 'resident'" class="workbench-note">
            <text>设计人员工作台</text>
            <text>保留通用对话能力，按当前角色边界组织回复。</text>
          </view>
          <view v-if="currentMode === 'chat'" class="guide-line">
            <view class="guide-card">
              <view class="guide-icon">
                <uni-icons type="compose" size="17" color="#2563eb" />
              </view>
              <text>你可以直接上传五金或钢料料单，也可以先输入设计说明、模号或采购需求。我会帮你整理明细，并在需要时引导你确认后提交 ERP。</text>
            </view>
          </view>
          <text v-if="currentMode === 'chat'" class="ai-disclaimer">AI 可能会犯错，请核实重要信息。</text>
        </view>

        <view v-if="loading && !messages.length && currentMode === 'chat'" class="empty-state">
          <text>加载设计人员 AI 对话中...</text>
        </view>

        <view
          v-for="(message, index) in messages"
          :id="`msg-${index}`"
          :key="messageKey(message, index)"
          :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']"
        >
          <view class="avatar">
            <text>{{ message.role === 'user' ? '设' : 'AI' }}</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>{{ message.role === 'user' ? '设计人员' : '设计助手' }}</text>
              <text>{{ formatTime(message.createdAt) }}</text>
            </view>
            <view v-if="message.content" class="bubble">
              <text class="message-content">{{ message.content }}</text>
            </view>

            <view v-if="shouldShowReasoningPanel(message)" class="reasoning-panel">
              <button class="reasoning-toggle" @click="toggleReasoning(message)">
                <uni-icons :type="message.reasoningOpen ? 'bottom' : 'right'" size="13" color="#64748b" />
                <text>{{ message.streaming ? '执行中' : '执行轨迹' }}</text>
              </button>
              <text v-if="message.reasoningOpen" class="reasoning-content">{{ message.reasoningContent }}</text>
            </view>

            <view v-if="message.designPreview" class="design-preview-card">
              <view class="preview-head">
                <view class="file-icon">
                  <uni-icons type="paperclip" size="16" color="#2f7d68" />
                </view>
                <view class="preview-title-wrap">
                  <text class="preview-title">{{ message.designPreview.fileName }}</text>
                  <text class="preview-meta">{{ previewMeta(message.designPreview) }}</text>
                </view>
                <button class="preview-btn" @click="openPreviewPopup(message.designPreview)">
                  预览文件
                </button>
              </view>

              <view v-if="canSubmitDesignImport(message)" class="preview-actions">
                <button class="confirm-btn" :disabled="workflowSubmitting" @click="submitDesignImport(message, true)">
                  {{ workflowSubmitting ? '提交中...' : '提交申请' }}
                </button>
                <button class="cancel-btn" :disabled="workflowSubmitting" @click="submitDesignImport(message, false)">取消</button>
              </view>
              <text v-else class="preview-status">{{ message.designPreview.statusLabel }}</text>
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
              <text class="interaction-foot">该确认项已单独展示，请在 ERP 管理端完成具体操作。</text>
            </view>

            <view v-if="shouldShowMetricsPanel(message)" class="metrics-panel">
              <view v-for="metric in metricItems(message.metrics)" :key="metric.label" class="metric-item">
                <text>{{ metric.label }}</text>
                <text>{{ metric.value }}</text>
              </view>
            </view>
          </view>
        </view>

        <view v-if="isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar"><text>AI</text></view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>设计助手</text>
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

    <view v-if="showInputBar" class="input-bar">
      <view class="textbox">
        <view class="message-input-scroll">
          <textarea
            v-model="inputText"
            class="message-input"
            auto-height
            :adjust-position="false"
            maxlength="-1"
            :show-confirm-bar="false"
            confirm-type="send"
            placeholder="可上传五金/钢料料单或修模改模图纸，也可以输入设计侧补充说明..."
            placeholder-class="message-input-placeholder"
          />
        </view>
        <view class="composer-tools">
          <view class="design-upload-toggle">
            <button
              v-for="item in designUploadTypes"
              :key="item.value"
              :class="designSheetType === item.value ? 'upload-type active' : 'upload-type'"
              :disabled="busy"
              @click="selectDesignSheetType(item.value)"
            >
              {{ item.label }}
            </button>
          </view>
          <button class="attach-btn" :disabled="busy" @click="chooseDesignUploadFile">
            <uni-icons v-if="!uploadingFile && !choosingFile" type="paperclip" size="18" color="#334155" />
            <uni-icons v-else type="spinner-cycle" size="18" color="#2563eb" />
          </button>
        </view>
      </view>
      <button class="send-btn" :disabled="busy || !inputText.trim()" @click="sendMessage">
        {{ sending ? '发送中' : '发送' }}
      </button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">设计人员AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>

        <view class="drawer-nav">
          <button :class="currentMode === 'resident' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession">
            <uni-icons type="compose" size="17" color="#334155" />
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
            <text>会话</text>
          </view>
          <scroll-view class="drawer-session-scroll" scroll-y :show-scrollbar="true">
            <view class="drawer-session-list">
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
                    <text class="session-title">{{ item.title || '设计人员对话' }}</text>
                    <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
                  </view>
                  <button class="session-delete" @click.stop="deleteHistorySession(item)">
                    <uni-icons type="trash" size="16" color="#94a3b8" />
                  </button>
                </view>
              </view>
            </view>
          </scroll-view>
        </view>

        <view class="drawer-foot">
          <uni-icons type="gear" size="17" color="#64748b" />
          <text>设置</text>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="previewPopup" type="bottom" background-color="#ffffff">
      <view class="preview-popup">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ activePreviewTitle }}</text>
            <text class="popup-subtitle">{{ activePreview ? previewMeta(activePreview) : '' }}</text>
          </view>
          <button class="popup-close" @click="closePreviewPopup">
            <uni-icons type="closeempty" size="20" color="#64748b" />
          </button>
        </view>

        <view v-if="activePreview" class="popup-stats">
          <view>
            <text>{{ activePreview.sheetTypeLabel }}</text>
            <text>料单类型</text>
          </view>
          <view>
            <text>{{ activePreview.rowCount }}</text>
            <text>明细行</text>
          </view>
          <view>
            <text>{{ activePreview.totalQuantityLabel || '-' }}</text>
            <text>合计数量</text>
          </view>
          <view>
            <text>{{ activePreview.statusLabel }}</text>
            <text>当前状态</text>
          </view>
        </view>

        <scroll-view v-if="activePreview" class="popup-body" scroll-y :show-scrollbar="true">
          <view class="popup-body-inner">
            <view v-if="activePreview.techRequirements" class="tech-card">
              <view class="tech-head">
                <text>全局技术要求</text>
                <text>
                  {{ activePreview.techRequirements.requirements.length }} 条要求{{ activePreview.techRequirements.toleranceRows.length ? ` / ${activePreview.techRequirements.toleranceRows.length} 行公差表` : '' }}
                </text>
              </view>
              <view v-if="activePreview.techRequirements.requirements.length" class="tech-list">
                <text v-for="(item, index) in activePreview.techRequirements.requirements" :key="`req-${index}`">{{ item }}</text>
              </view>
              <scroll-view v-if="activePreview.techRequirements.toleranceRows.length" class="preview-table-scroll tech-table-scroll" scroll-x>
                <view class="popup-table" :style="toleranceTableStyle(activePreview.techRequirements)">
                  <view class="preview-row table-head" :style="toleranceRowStyle(activePreview.techRequirements)">
                    <text v-for="column in toleranceColumns(activePreview.techRequirements)" :key="column.key">{{ column.label }}</text>
                  </view>
                  <view
                    v-for="(row, rowIndex) in activePreview.techRequirements.toleranceRows"
                    :key="`tolerance-${rowIndex}`"
                    class="preview-row"
                    :style="toleranceRowStyle(activePreview.techRequirements)"
                  >
                    <text v-for="column in toleranceColumns(activePreview.techRequirements)" :key="column.key">
                      {{ cellText(row[column.key], column.key) }}
                    </text>
                  </view>
                </view>
              </scroll-view>
            </view>

            <scroll-view v-if="activePreview.rows.length" class="preview-table-scroll" scroll-x>
              <view class="popup-table" :style="previewTableStyle(activePreview)">
                <view class="preview-row table-head" :style="previewRowStyle(activePreview)">
                  <text v-for="column in activePreview.columns" :key="column.key">{{ column.label }}</text>
                </view>
                <view
                  v-for="(row, rowIndex) in activePreview.rows"
                  :key="`popup-row-${rowIndex}`"
                  class="preview-row"
                  :style="previewRowStyle(activePreview)"
                >
                  <text v-for="column in activePreview.columns" :key="column.key">
                    {{ cellText(row[column.key], column.key) }}
                  </text>
                </view>
              </view>
            </scroll-view>
            <text v-else class="preview-empty">暂未识别到可预览明细</text>

            <text v-if="activePreview.rows.length" class="preview-more">
              共显示 {{ activePreview.rows.length }} 行 / {{ activePreview.columns.length }} 列
            </text>

            <view v-if="previewIssues(activePreview).length" class="issue-card">
              <text class="issue-title">解析提醒</text>
              <text v-for="(item, index) in previewIssues(activePreview)" :key="`issue-${index}`">{{ item }}</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, STORAGE_KEY_USER_INFO } from '../../../constants/app'
import { designAiConversationApi } from '../../../api/design/aiConversation'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const sessionId = ref('')
const residentSessionId = ref('')
const currentMode = ref('resident')
const sessionState = ref({})
const roleProfileState = ref({})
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
const previewPopup = ref(null)
const activePreview = ref(null)
const designSheetType = ref('hardware')
const roleQueueSummary = ref(null)
const erpContext = ref(null)
const STORAGE_KEY_DESIGN_AI_SESSIONS = 'design_ai_conversation_sessions'

const designUploadTypes = [
  { value: 'hardware', label: '五金', accept: ['xls', 'xlsx', 'csv'] },
  { value: 'steel', label: '钢料', accept: ['xls', 'xlsx', 'csv'] },
  { value: 'mold_repair', label: '修模改模', accept: ['dxf'] }
]

const busy = computed(() => sending.value || choosingFile.value || uploadingFile.value || workflowSubmitting.value)
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const activePreviewTitle = computed(() => activePreview.value?.fileName || '设计上传文件')
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items))
const roleFeatureLabels = computed(() => {
  const source = Object.keys(sessionState.value || {}).length ? sessionState.value : roleProfileState.value
  const capabilities = getRecord(source?.roleCapabilities) || getRecord(source?.roleProfile?.capabilities) || {}
  const skills = new Set(getArray(source?.allowedSkills || source?.roleProfile?.allowedSkills).map((item) => compactText(item)).filter(Boolean))
  const labels = []
  if (capabilities.designUpload === true || !Object.keys(capabilities).length) labels.push('设计上传')
  if (skills.has('procurement_query')) labels.push('采购查询')
  if (capabilities.proactiveConversation === true || !Object.keys(capabilities).length) labels.push('主动提醒')
  return labels.length ? labels : ['设计上传']
})
const todoSummaryTitle = computed(() => {
  if (loading.value && currentMode.value === 'resident') return '待办读取中'
  if (roleQueueSummary.value?.hasPending) return `${roleQueueSummary.value.pendingCount || roleQueueItems.value.length} 项待处理事项`
  return '当前没有待处理事项'
})
const todoSummarySubtitle = computed(() => roleQueueSummary.value?.label || designAiConversationApi.roleContext.label)
const roleEntryLabel = computed(() => {
  const context = getRecord(erpContext.value) || getRecord(uni.getStorageSync(STORAGE_KEY_USER_INFO)) || {}
  const dept = getRecord(context.dept) || {}
  const actor = compactText(context.nickName || context.nick_name || context.userName || context.username)
  const deptName = compactText(dept.deptName || dept.dept_name || dept.name || context.departmentName || context.department)
  const suffix = [actor, deptName].filter(Boolean).join(' · ')
  return `ERP 设计人员入口${suffix ? ` · ${suffix}` : ''}`
})
const showInputBar = computed(() => currentMode.value === 'chat')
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

function displayText(value, fallback = '') {
  const text = value === undefined || value === null ? '' : String(value).trim()
  return text || fallback
}

function compactText(value) {
  return displayText(value, '')
}

function firstText(records, keys) {
  for (const record of records) {
    const source = getRecord(record)
    if (!source) continue
    for (const key of keys) {
      const text = compactText(source[key])
      if (text) return text
    }
  }
  return ''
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

function numberLike(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number : null
}

function normalizeMetrics(message = {}) {
  const source = getRecord(message.metrics) || message
  const metrics = {
    model: compactText(source.model || source.modelVersion || source.model_version),
    latencyMs: numberLike(source.latencyMs ?? source.latency_ms),
    promptTokens: numberLike(source.promptTokens ?? source.prompt_tokens),
    completionTokens: numberLike(source.completionTokens ?? source.completion_tokens),
    totalTokens: numberLike(source.totalTokens ?? source.total_tokens),
    finishReason: compactText(source.finishReason || source.finish_reason),
    errorClass: compactText(source.errorClass || source.error_class)
  }
  return Object.values(metrics).some((value) => value !== null && value !== '') ? metrics : null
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
    'orderNo',
    'status',
    'supplier',
    'requestNo',
    'name',
    'materialName',
    'materialMark',
    'specification',
    'quantity',
    'materialNo',
    'moldNo',
    'moldCode',
    'partNo',
    'partName',
    'changeType',
    'summary'
  ]
  return [
    ...preferred.filter((key) => keys.includes(key)),
    ...keys.filter((key) => !preferred.includes(key))
  ].slice(0, 8).map((key) => ({ key, label: smartColumnLabel(key) }))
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
    order: '工单号',
    orderNo: '订单号',
    order_no: '订单号',
    purchaseOrderNo: '采购订单',
    workOrderNo: '工单号',
    status: '状态',
    statusLabel: '状态',
    status_label: '状态',
    supplier: '供应商',
    supplierName: '供应商',
    partnerName: '供应商',
    requestNo: '采购申请',
    request_no: '采购申请',
    detailCount: '明细',
    delivery: '送货',
    arrival: '到货',
    inbound: '入库',
    no: '单号',
    name: '名称',
    materialName: '名称',
    material_name: '名称',
    materialNo: '物料号',
    material_no: '物料号',
    materialMark: '材质',
    material_mark: '材质',
    moldNo: '模具号',
    mold_no: '模具号',
    moldCode: '模具号',
    mold_code: '模具号',
    partNo: '零件号',
    part_no: '零件号',
    partName: '零件',
    part_name: '零件',
    changeType: '类型',
    material: '材质',
    specification: '规格',
    spec: '规格',
    quantity: '数量',
    unit: '单位',
    summary: '说明',
    message: '返回信息',
    success: '结果',
    action: '动作',
    created: '新增',
    updated: '更新',
    reused: '沿用'
  }
  return labels[key] || key
}

function normalizeMessage(message = {}) {
  const normalized = {
    id: message.id || message.message_id || '',
    role: String(message.role || 'assistant'),
    content: normalizeGeneratedUploadFilenames(displayText(message.content || message.assistant_message || message.message, '')),
    createdAt: message.createdAt || message.created_at || message.timestamp || '',
    reasoningContent: compactText(message.reasoningContent || message.reasoning_content),
    reasoningOpen: message.streaming === true,
    streaming: message.streaming === true,
    metrics: normalizeMetrics(message),
    interaction: normalizeInteraction(message),
    uiActions: normalizeUiActions(message),
    widgets: normalizeMessageWidgets(message),
    previewOpen: false
  }
  normalized.designPreview = designUploadPreviewForMessage(normalized)
  return normalized
}

function normalizeSessionSummary(session = {}) {
  return {
    sessionId: String(session.sessionId || session.session_id || ''),
    title: session.title || '设计人员对话',
    updatedAt: session.updatedAt || session.updated_at || new Date().toISOString(),
    roleResidentKey: session.roleResidentKey || session.role_resident_key || null
  }
}

function loadLocalSessions() {
  const rows = uni.getStorageSync(STORAGE_KEY_DESIGN_AI_SESSIONS)
  localSessions.value = (Array.isArray(rows) ? rows : [])
    .map(normalizeSessionSummary)
    .filter((item) => item.sessionId)
    .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
}

function saveLocalSessions() {
  uni.setStorageSync(STORAGE_KEY_DESIGN_AI_SESSIONS, localSessions.value.slice(0, 50))
}

function upsertLocalSession(session = {}) {
  const normalized = normalizeSessionSummary(session)
  if (!normalized.sessionId) return
  localSessions.value = [normalized, ...localSessions.value.filter((item) => item.sessionId !== normalized.sessionId)].slice(0, 50)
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
  return `${Math.floor(diffMinutes / 1440)} 天`
}

function formatTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16)
  const pad = (current) => String(current).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function applySession(payload = {}) {
  const data = getRecord(payload.data) || {}
  const state = getRecord(payload.state) || getRecord(data.state) || getRecord(payload) || {}
  sessionState.value = {
    ...state,
    messages: getArray(state.messages).length ? state.messages : getArray(data.messages),
    events: getArray(state.events).length ? state.events : getArray(data.events),
    procurement_design_import: state.procurement_design_import || data.procurement_design_import
  }
  syncRoleProfileState(sessionState.value)
  messages.value = getArray(sessionState.value.messages)
    .map(normalizeMessage)
    .filter(messageHasDisplayContent)
  scrollBottom()
}

function applyResidentSessionState(payload = {}) {
  const data = getRecord(payload.data) || {}
  const state = getRecord(payload.state) || getRecord(data.state) || getRecord(payload) || {}
  sessionState.value = {
    ...state,
    messages: getArray(state.messages).length ? state.messages : getArray(data.messages),
    events: getArray(state.events).length ? state.events : getArray(data.events),
    procurement_design_import: state.procurement_design_import || data.procurement_design_import
  }
  syncRoleProfileState(sessionState.value)
  messages.value = []
}

function syncRoleProfileState(state = {}) {
  if (state.roleProfile || state.roleCapabilities || state.allowedSkills) {
    roleProfileState.value = {
      roleProfile: state.roleProfile,
      roleCapabilities: state.roleCapabilities,
      allowedSkills: state.allowedSkills,
      proactiveTopics: state.proactiveTopics
    }
  }
}

function messageHasDisplayContent(message) {
  return Boolean(
    message.content ||
    message.designPreview ||
    getArray(message.widgets).length ||
    getArray(message.uiActions).length ||
    message.interaction ||
    message.reasoningContent
  )
}

function designImportInteractionKey(interaction) {
  const values = getRecord(interaction?.values) || {}
  return compactText(values.idempotencyKey || values.idempotency_key)
}

function designImportStateKey(state) {
  const record = getRecord(state) || {}
  return compactText(record.idempotencyKey || record.idempotency_key)
}

function designUploadPreviewForMessage(message) {
  if (message.role !== 'assistant' || message.interaction?.actionType !== 'procurement.design_import.confirm') return null
  const key = designImportInteractionKey(message.interaction)
  if (!key) return null
  const previewMap = buildDesignPreviewMap()
  return previewMap[key] || null
}

function buildDesignPreviewMap() {
  const previews = {}
  const addPreview = (value) => {
    const preview = designUploadPreviewFromState(value)
    if (!preview) return
    previews[preview.id] = preview
    if (preview.idempotencyKey) previews[preview.idempotencyKey] = preview
  }
  getArray(sessionState.value.events).forEach((event) => {
    if (event?.type === 'workflow.procurement.design_import_parsed' || event?.type === 'workflow.procurement.design_imported') {
      addPreview(event.payload)
    }
  })
  addPreview(sessionState.value.procurement_design_import)
  return previews
}

function textList(value) {
  return Array.isArray(value) ? value.map((item) => compactText(item) || (typeof item === 'object' ? JSON.stringify(item) : '')).filter(Boolean) : []
}

function designUploadPreviewRowsFromState(state, parseResult) {
  const directRows = getArray(state.previewRows || state.preview_rows)
  if (directRows.length) return directRows
  for (const key of ['previewRows', 'preview_rows', 'rows', 'items', 'details']) {
    const rows = getArray(parseResult[key])
    if (rows.length) return rows
  }
  const data = getRecord(parseResult.data)
  return data ? designUploadPreviewRowsFromState(data, data) : []
}

function designUploadPreviewFromState(value) {
  const state = getRecord(value)
  if (!state) return null
  const parseResult = getRecord(state.parseResult || state.parse_result) || {}
  const rows = designUploadPreviewRowsFromState(state, parseResult)
  const fileName = designUploadDisplayFileName(firstText([state, parseResult], [
    'displayFileName',
    'display_file_name',
    'originalFilename',
    'original_filename',
    'fileName',
    'file_name'
  ]))
  const idempotencyKey = designImportStateKey(state)
  const parseSessionId = firstText([state, parseResult], ['parseSessionId', 'parse_session_id', 'sessionId', 'session_id'])
  const errors = textList(state.errors || parseResult.errors)
  const warnings = textList(state.warnings || parseResult.warnings)
  const missingItems = textList(state.missingItems || state.missing_items || parseResult.missingItems || parseResult.missing_items)
  const techRequirements = designUploadTechRequirementsFromState(state, parseResult, rows)
  return {
    id: idempotencyKey || [fileName, parseSessionId].filter(Boolean).join(':') || fileName,
    idempotencyKey,
    fileName,
    sheetTypeLabel: designUploadSheetTypeDisplay(state.sheetType || state.sheet_type || parseResult.sheetType || parseResult.sheet_type),
    statusLabel: designUploadStatusLabel(state, errors, missingItems),
    moldCode: firstText([state, parseResult], ['moldCode', 'mold_code']),
    rowCount: rows.length,
    totalQuantityLabel: firstText([state, parseResult], ['totalQuantity', 'total_quantity']),
    errorCount: errors.length,
    warningCount: warnings.length,
    missingCount: missingItems.length,
    techRequirements,
    columns: designUploadPreviewColumns(rows),
    rows,
    errors,
    warnings,
    missingItems
  }
}

function designUploadPreviewColumns(rows) {
  const hidden = new Set(['tech_requirements', 'techRequirements', 'technical_requirements', 'technicalRequirements'])
  const labels = {
    materialNo: '料号',
    material_no: '料号',
    materialName: '名称',
    material_name: '名称',
    seq: '序号',
    item_code_full: '料号',
    itemCodeFull: '料号',
    item_code: '编码',
    itemCode: '编码',
    part_no: '零件号',
    partNo: '零件号',
    item_name: '名称',
    itemName: '名称',
    material_name: '材料名称',
    materialName: '材料名称',
    material_mark: '材质',
    materialMark: '材质',
    spec_raw: '规格',
    specRaw: '规格',
    specification: '规格',
    qty: '数量',
    quantity: '数量',
    unit: '单位',
    brand: '品牌',
    drawing_name: '图纸名称',
    drawingName: '图纸名称'
  }
  const preferred = [
    'materialNo',
    'material_no',
    'item_code_full',
    'itemCodeFull',
    'item_code',
    'itemCode',
    'part_no',
    'partNo',
    'materialName',
    'material_name',
    'item_name',
    'itemName',
    'part_name',
    'partName',
    'specification',
    'spec_raw',
    'specRaw',
    'spec',
    'quantity',
    'qty',
    'unit',
    'material_mark',
    'materialMark',
    'brand'
  ]
  const rowKeys = []
  rows.forEach((row) => {
    Object.keys(getRecord(row) || {}).forEach((key) => {
      if (!rowKeys.includes(key) && !hidden.has(key)) rowKeys.push(key)
    })
  })
  const ordered = [
    ...preferred.filter((key) => rowKeys.includes(key)),
    ...rowKeys.filter((key) => !preferred.includes(key))
  ].slice(0, 6)
  return ordered.map((key) => ({ key, label: labels[key] || key }))
}

function designUploadTechRequirementsFromValue(value) {
  if (Array.isArray(value)) {
    const requirements = designUploadRequirementLines(textList(value))
    return requirements.length ? { requirements, toleranceRows: [] } : null
  }
  const record = getRecord(value)
  if (!record) return null
  const requirements = designUploadRequirementLines(textList(
    record.requirements || record.technicalRequirements || record.technical_requirements || record.items
  ))
  const toleranceRows = getArray(record.tolerance_table || record.toleranceTable)
  if (!requirements.length && !toleranceRows.length) return null
  return { requirements, toleranceRows }
}

function designUploadRequirementLines(values) {
  return values.flatMap((value) => String(value || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean))
}

function designUploadTechRequirementsFromState(state, parseResult, rows) {
  const candidates = [
    state.techRequirements,
    state.tech_requirements,
    state.technicalRequirements,
    state.technical_requirements,
    parseResult.techRequirements,
    parseResult.tech_requirements,
    parseResult.technicalRequirements,
    parseResult.technical_requirements,
    rows[0]?.techRequirements,
    rows[0]?.tech_requirements,
    rows[0]?.technicalRequirements,
    rows[0]?.technical_requirements
  ]
  for (const candidate of candidates) {
    const normalized = designUploadTechRequirementsFromValue(candidate)
    if (normalized) return normalized
  }
  return null
}

function designUploadSheetTypeDisplay(value) {
  const raw = compactText(value)
  const lower = raw.toLowerCase()
  if (lower.includes('steel') || raw.includes('钢')) return '钢料'
  if (lower.includes('hardware') || raw.includes('五金')) return '五金'
  if (lower.includes('mold_repair') || raw.includes('修模')) return '修模改模'
  return raw || '设计料单'
}

function designUploadStatusLabel(state, errors, missingItems) {
  const status = compactText(state.importStatus || state.import_status || state.status).toLowerCase()
  if (status === 'imported') return '已提交'
  if (status === 'cancelled') return '已取消'
  if (errors.length || missingItems.length || status === 'needs_fix') return '需修正'
  if (state.canImport === true || state.can_import === true) return '可提交'
  return '已解析'
}

function stripGeneratedUploadPrefix(fileName) {
  return String(fileName || '').replace(/^(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})_/i, '')
}

function normalizeGeneratedUploadFilenames(content) {
  return String(content || '').replace(/\b(?:[0-9a-f]{32}|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})_([^\s，。]+?\.(?:xlsx|xls|csv|dxf))\b/gi, '$1')
}

function designUploadDisplayFileName(fileName) {
  return stripGeneratedUploadPrefix(fileName || '设计上传文件') || '设计上传文件'
}

function previewMeta(preview) {
  return [
    preview.sheetTypeLabel,
    preview.rowCount ? `${preview.rowCount} 条明细` : '',
    preview.totalQuantityLabel ? `数量 ${preview.totalQuantityLabel}` : '',
    preview.moldCode ? `模号 ${preview.moldCode}` : '',
    preview.statusLabel
  ].filter(Boolean).join(' · ')
}

function previewTableStyle(preview) {
  return { width: `${Math.max(preview?.columns?.length || 0, 4) * 180}rpx` }
}

function previewRowStyle(preview) {
  return { gridTemplateColumns: `repeat(${Math.max(preview?.columns?.length || 1, 1)}, minmax(0, 1fr))` }
}

function toleranceColumns(requirements) {
  return designUploadPreviewColumns(requirements?.toleranceRows || [])
}

function toleranceTableStyle(requirements) {
  const columns = toleranceColumns(requirements)
  return { width: `${Math.max(columns.length, 4) * 180}rpx` }
}

function toleranceRowStyle(requirements) {
  const columns = toleranceColumns(requirements)
  return { gridTemplateColumns: `repeat(${Math.max(columns.length || 1, 1)}, minmax(0, 1fr))` }
}

function previewIssues(preview) {
  return [
    ...(preview?.errors || []),
    ...(preview?.missingItems || []),
    ...(preview?.warnings || [])
  ].slice(0, 3)
}

function cellText(value, key) {
  if (value === null || value === undefined || value === '') return '-'
  if (typeof value === 'boolean') return value ? '是' : '否'
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (Array.isArray(value)) return value.length ? value.map((item) => compactText(item) || JSON.stringify(item)).join('；') : '-'
  if (typeof value === 'object') {
    if (['tech_requirements', 'techRequirements'].includes(key)) return '技术要求'
    return JSON.stringify(value)
  }
  return String(value)
}

function isNormalFinishReason(value) {
  const normalized = compactText(value).toLowerCase()
  return !normalized || ['stop', 'completed', 'complete', 'success', 'done'].includes(normalized)
}

function hasMetricWarning(metrics) {
  return Boolean(metrics && (metrics.errorClass || !isNormalFinishReason(metrics.finishReason)))
}

function shouldShowReasoningPanel(message) {
  return Boolean(message?.reasoningContent && (message.streaming || hasMetricWarning(message.metrics) || getArray(message.widgets).length || getArray(message.uiActions).length || message.interaction))
}

function toggleReasoning(message) {
  message.reasoningOpen = !message.reasoningOpen
}

function shouldShowMetricsPanel(message) {
  return hasMetricWarning(message?.metrics)
}

function metricItems(metrics = {}) {
  const items = [
    { label: '模型', value: metrics.model },
    { label: '耗时', value: metrics.latencyMs ? `${metrics.latencyMs} ms` : '' },
    { label: '输入', value: metrics.promptTokens },
    { label: '输出', value: metrics.completionTokens },
    { label: '合计', value: metrics.totalTokens },
    { label: '结束', value: metrics.finishReason },
    { label: '错误', value: metrics.errorClass }
  ]
  return items.filter((item) => item.value !== null && item.value !== undefined && item.value !== '')
}

function messageWidgetsToRender(message) {
  return getArray(message.widgets).filter((widget) => {
    if (!widget) return false
    if (message.designPreview && widget.type === 'procurement.design_import.parse') return false
    return true
  })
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
  return ''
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
  if (currentMode.value === 'resident') {
    toast.showErrorToast('待办事项页不支持输入消息，请先新建对话')
    return
  }
  inputText.value = uiActionPrompt(action)
  scrollBottom()
}

function shouldShowInteractionCard(message) {
  if (!message?.interaction || message.designPreview) return false
  return true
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
      return {
        label: compactText(record.label || key) || `字段 ${index + 1}`,
        value: cellText(values[key], key)
      }
    })
  }
  return Object.keys(values)
    .filter((key) => !['idempotencyKey', 'idempotency_key'].includes(key))
    .slice(0, 4)
    .map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
}

function canSubmitDesignImport(message) {
  const preview = message.designPreview
  if (!preview || message.interaction?.actionType !== 'procurement.design_import.confirm') return false
  return !['已提交', '已取消', '需修正'].includes(preview.statusLabel)
}

function openPreviewPopup(preview) {
  activePreview.value = preview
  previewPopup.value?.open('bottom')
}

function closePreviewPopup() {
  previewPopup.value?.close()
}

function selectDesignSheetType(value) {
  designSheetType.value = value || 'hardware'
}

function uploadTypeByFileName(fileName) {
  return designUploadTypeByExtension(fileExtension(fileName))
}

function uploadTypeLabel(value) {
  return designUploadTypes.find((item) => item.value === value)?.label || '五金'
}

function uploadFileKind(value) {
  return value === 'mold_repair' ? '图纸' : '料单'
}

function fileExtension(value) {
  const text = compactText(value).split('?')[0].replace(/\\/g, '/')
  const name = text.split('/').pop() || text
  const index = name.lastIndexOf('.')
  return index >= 0 ? name.slice(index + 1).toLowerCase() : ''
}

function designUploadTypeByExtension(extension) {
  if (extension === 'dxf') return 'mold_repair'
  if (['xls', 'xlsx', 'csv'].includes(extension)) {
    return designSheetType.value === 'steel' ? 'steel' : 'hardware'
  }
  return designSheetType.value
}

function validateDesignUploadFile(file) {
  const extension = fileExtension(file?.name || file?.path)
  const type = designUploadTypeByExtension(extension)
  const allowed = designUploadTypes.find((item) => item.value === type)?.accept || []
  if (!extension || !allowed.includes(extension)) {
    const allowedText = Array.from(new Set(designUploadTypes.flatMap((item) => item.accept))).join('、')
    toast.showErrorToast(`请选择 ${allowedText} 格式文件`)
    return false
  }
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
  const type = designUploadTypes.find((item) => item.value === designSheetType.value)
  return new Promise((resolve, reject) => {
    if (isAndroidApp()) {
      chooseAndroidFile().then(resolve).catch(reject)
      return
    }
    const options = {
      count: 1,
      type: 'all',
      extension: type?.accept || ['xls', 'xlsx', 'csv'],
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
    if (isAndroidApp()) {
      chooseAndroidFile().then(resolve).catch(reject)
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
        if (requestCode !== 8137) return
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
      main.startActivityForResult(intent, 8137)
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
  return decoded || '设计上传文件'
}

function sanitizeCacheFileName(fileName) {
  const normalized = stripGeneratedUploadPrefix(fileName || 'design-upload')
  return normalized.replace(/[\\/:*?"<>|]+/g, '_') || `design-upload-${Date.now()}`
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
      const safeName = `${Date.now()}_${sanitizeCacheFileName(fileName)}`
      const outFile = new File(cacheDir, safeName)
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
  if (typeof file === 'string') return { path: file, name: file.split(/[\\/]/).pop() || '设计上传文件' }
  return {
    path: file?.path || file?.tempFilePath || '',
    name: file?.name || file?.path?.split(/[\\/]/).pop() || file?.tempFilePath?.split(/[\\/]/).pop() || '设计上传文件'
  }
}

async function ensureCurrentSession(title = '设计人员对话', options = {}) {
  const applyCreatedSession = options.applyCreatedSession !== false
  if (currentMode.value === 'chat' && sessionId.value) return sessionId.value
  const res = await designAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '创建设计人员 AI 对话失败')
    return ''
  }
  sessionId.value = res.data?.session_id || ''
  currentMode.value = 'chat'
  roleQueueSummary.value = null
  upsertLocalSession({
    sessionId: sessionId.value,
    title: res.data?.title || title,
    updatedAt: new Date().toISOString()
  })
  if (applyCreatedSession) applySession(res)
  return sessionId.value
}

async function ensureResidentSession() {
  const res = await designAiConversationApi.getResidentSession()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载设计人员 AI 对话失败')
    return ''
  }
  residentSessionId.value = res.data?.session_id || residentSessionId.value
  sessionId.value = ''
  currentMode.value = 'resident'
  applyResidentSessionState(res)
  return residentSessionId.value
}

async function loadRoleQueueSummary() {
  const res = await designAiConversationApi.getRoleQueueSummary()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载设计人员待办失败')
    roleQueueSummary.value = null
    return
  }
  roleQueueSummary.value = res.data || null
}

async function loadErpContext() {
  const res = await designAiConversationApi.getErpContext()
  if (res.code === API_CODE_SUCCESS) {
    erpContext.value = res.data || null
  }
}

async function refreshResidentTodo() {
  loading.value = true
  try {
    await Promise.all([ensureResidentSession(), loadRoleQueueSummary(), loadErpContext()])
  } finally {
    loading.value = false
  }
}

async function loadCurrentSession() {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  const res = await designAiConversationApi.getSession(id)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载会话失败')
    return
  }
  if (currentMode.value === 'resident') {
    applyResidentSessionState(res)
  } else {
    applySession(res)
  }
}

async function chooseDesignUploadFile() {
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
  if (!validateDesignUploadFile(chosen)) return
  await uploadDesignFile(chosen)
}

async function uploadDesignFile(file) {
  uploadingFile.value = true
  const type = uploadTypeByFileName(file.name)
  designSheetType.value = type
  const title = `上传${uploadTypeLabel(type)}${uploadFileKind(type)}`
  try {
    const id = await ensureCurrentSession(title)
    if (!id) return
    const res = await designAiConversationApi.parseDesignUpload(id, file.path, type)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '设计上传失败')
      return
    }
    await loadCurrentSession()
    toast.showSuccessToast(`${uploadTypeLabel(type)}${uploadFileKind(type)}已上传`)
  } finally {
    uploadingFile.value = false
  }
}

async function submitDesignImport(message, accepted) {
  if (!canSubmitDesignImport(message) || workflowSubmitting.value) return
  workflowSubmitting.value = true
  try {
    const id = sessionId.value
    if (!id) {
      toast.showErrorToast('当前会话不存在，请刷新后重试')
      return
    }
    const payload = {
      ...(getRecord(message.interaction?.values) || {}),
      accepted
    }
    const res = await designAiConversationApi.confirmDesignImport(id, cleanPayload(payload))
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '设计采购申请提交失败')
      return
    }
    await loadCurrentSession()
    toast.showSuccessToast(accepted ? '已提交采购申请' : '已取消')
  } finally {
    workflowSubmitting.value = false
  }
}

function cleanPayload(payload = {}) {
  return Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== undefined && value !== null))
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || busy.value) return
  if (currentMode.value !== 'chat') {
    toast.showErrorToast('待办事项页不支持输入消息，请先新建对话')
    return
  }
  const shouldResetMessages = currentMode.value !== 'chat' || !sessionId.value
  const optimisticMessage = { role: 'user', content, createdAt: new Date().toISOString() }
  sending.value = true
  inputText.value = ''
  messages.value = shouldResetMessages ? [optimisticMessage] : [...messages.value, optimisticMessage]
  scrollBottom()
  try {
    const id = await ensureCurrentSession(content.slice(0, 30) || '设计人员对话', { applyCreatedSession: false })
    if (!id) return
    const res = await designAiConversationApi.sendMessage(id, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      return
    }
    await loadCurrentSession()
    if (currentMode.value === 'chat') {
      upsertLocalSession({
        sessionId: sessionId.value,
        title: content.slice(0, 30) || '设计人员对话',
        updatedAt: new Date().toISOString()
      })
    }
  } finally {
    sending.value = false
  }
}

function openSessionDrawer() {
  loadLocalSessions()
  sessionDrawer.value?.open('left')
}

function closeSessionDrawer() {
  sessionDrawer.value?.close()
}

async function openResidentSession() {
  closeSessionDrawer()
  await refreshResidentTodo()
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

async function openHistorySession(item) {
  if (!item.sessionId) return
  currentMode.value = 'chat'
  roleQueueSummary.value = null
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
  const res = await designAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) {
    toast.showErrorToast(res.message || '删除会话失败')
    return
  }
  removeLocalSession(item.sessionId)
  if (currentMode.value === 'chat' && sessionId.value === item.sessionId) startNewChat()
}

function messageKey(message, index) {
  return message.id || `${message.role}-${message.createdAt || index}-${index}`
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
  const ok = await authGuard(['ai:procurementConversation:designUser'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await refreshResidentTodo()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value) {
    if (currentMode.value === 'resident') {
      refreshResidentTodo()
    } else if (sessionId.value) {
      loadCurrentSession()
    }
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
.message-content-inner { min-height:100%; padding:30rpx 0 22rpx; box-sizing:border-box; }
.intro-panel { margin:0 32rpx 24rpx; }
.entry-badge { display:block; width:max-content; max-width:100%; margin-bottom:8rpx; padding:5rpx 16rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:21rpx; font-weight:800; box-sizing:border-box; }
.intro-title { display:block; font-size:42rpx; line-height:1.22; font-weight:900; color:#0f172a; }
.intro-desc { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.45; color:#475569; }
.role-skill-tags { display:flex; flex-wrap:wrap; gap:8rpx; margin-top:14rpx; }
.role-skill-tags text { padding:5rpx 12rpx; border-radius:999rpx; background:#f8fafc; border:1rpx solid #dbe4ef; color:#334155; font-size:21rpx; font-weight:800; }
.todo-summary-card { margin-top:18rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); }
.todo-summary-card > view { flex:1; min-width:0; }
.todo-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.todo-refresh { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.todo-refresh text { color:#334155; font-size:22rpx; }
.todo-items { margin-top:12rpx; display:grid; gap:10rpx; }
.todo-item { padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; }
.todo-item text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-item text:last-child { display:block; margin-top:4rpx; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.workbench-note { margin-top:12rpx; padding:16rpx; border:1rpx solid #d9e2ef; border-radius:12rpx; background:#fff; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); }
.workbench-note text:first-child { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; }
.workbench-note text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.45; }
.guide-line { margin-top:18rpx; }
.guide-card { display:flex; align-items:flex-start; gap:12rpx; padding:16rpx 18rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eef6ff; box-sizing:border-box; }
.guide-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#dbeafe; display:flex; align-items:center; justify-content:center; }
.guide-card text { flex:1; min-width:0; color:#0f172a; font-size:24rpx; line-height:1.55; }
.ai-disclaimer { display:block; margin-top:12rpx; color:#64748b; font-size:22rpx; line-height:1.4; text-align:center; }
.empty-state { min-height:140rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.message-row { display:flex; align-items:flex-start; margin-bottom:28rpx; padding:0 16rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:64rpx; height:64rpx; margin:0 14rpx; border-radius:50%; background:#94a3b8; display:flex; align-items:center; justify-content:center; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:23rpx; font-weight:900; }
.bubble-wrap { max-width:74%; min-width:0; }
.is-assistant .bubble-wrap { max-width:84%; }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; }
.is-user .message-meta { justify-content:flex-end; }
.message-meta text { font-size:21rpx; color:#64748b; }
.bubble { display:inline-block; max-width:100%; padding:19rpx 23rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.is-user .bubble { background:#2563eb; }
.message-content { display:block; font-size:27rpx; line-height:1.55; color:#334155; white-space:pre-wrap; word-break:break-word; }
.is-user .message-content { color:#fff; }
.reasoning-panel { width:100%; margin-top:12rpx; padding:10rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; box-sizing:border-box; }
.reasoning-toggle { height:42rpx; min-height:42rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:flex-start; gap:8rpx; }
.reasoning-toggle text { color:#64748b; font-size:21rpx; font-weight:900; }
.reasoning-content { display:block; margin-top:8rpx; color:#475569; font-size:21rpx; line-height:1.5; white-space:pre-wrap; word-break:break-word; }
.design-preview-card { margin-top:12rpx; padding:14rpx; border-radius:16rpx; background:#fff; border:1rpx solid #dbe4ef; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.preview-head { display:flex; align-items:center; gap:12rpx; padding:12rpx; border-radius:12rpx; background:#f8fafc; }
.file-icon { flex:0 0 auto; width:44rpx; height:44rpx; border-radius:12rpx; background:#e9f7f0; display:flex; align-items:center; justify-content:center; }
.preview-title-wrap { flex:1; min-width:0; }
.preview-title { display:block; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-meta { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-btn { flex:0 0 auto; height:48rpx; min-height:48rpx; margin:0; padding:0 14rpx; border:1rpx solid #93c5fd; border-radius:10rpx; background:#eff6ff; color:#2563eb; font-size:21rpx; font-weight:800; }
.alert-list { padding:10rpx 12rpx; border-radius:10rpx; margin-bottom:10rpx; }
.alert-list text { display:block; font-size:21rpx; line-height:1.45; }
.alert-list.danger { background:#fef2f2; color:#b91c1c; }
.alert-list.warning { background:#fff7ed; color:#b45309; }
.preview-table-scroll { width:100%; }
.tech-table-scroll { margin-top:12rpx; }
.popup-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; box-sizing:border-box; }
.preview-row { display:grid; gap:8rpx; padding:12rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; }
.preview-row:last-child { border-bottom:0; }
.preview-row text { min-width:0; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.preview-row.table-head { background:#f8fafc; }
.preview-row.table-head text { color:#64748b; font-weight:900; }
.preview-actions { display:flex; justify-content:flex-end; gap:10rpx; margin-top:12rpx; }
.confirm-btn,.cancel-btn { height:60rpx; min-height:60rpx; margin:0; padding:0 20rpx; border-radius:12rpx; font-size:23rpx; font-weight:900; }
.confirm-btn { border:0; background:#2f7d68; color:#fff; }
.cancel-btn { border:1rpx solid #cbd5e1; background:#fff; color:#0f172a; }
.preview-status { display:block; margin-top:10rpx; color:#64748b; font-size:22rpx; text-align:right; }
.widget-stack { width:100%; margin-top:12rpx; display:grid; gap:12rpx; }
.ai-widget-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-card.widget-type-procurement-order-list { padding:0; overflow:hidden; }
.ai-widget-card.widget-type-procurement-design_mold_repair-report .ai-widget-table { width:760rpx !important; }
.ai-widget-head { min-width:0; display:flex; align-items:flex-start; gap:10rpx; }
.widget-type-procurement-order-list .ai-widget-head { padding:14rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; }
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
.widget-type-procurement-order-list .ai-widget-section { gap:0; }
.ai-widget-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.widget-type-procurement-order-list .ai-widget-section-head { padding:12rpx 14rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; }
.ai-widget-section-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.ai-widget-section-head text:last-child { flex:0 0 auto; color:#64748b; font-size:20rpx; line-height:1.35; }
.ai-widget-table-scroll { width:100%; min-width:0; }
.ai-widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.widget-type-procurement-order-list .ai-widget-table { width:720rpx !important; border:0; border-radius:0; }
.ai-widget-row { display:grid; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.ai-widget-row:last-child { border-bottom:0; }
.ai-widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-row text:last-child { border-right:0; }
.ai-widget-row.tree-row { background:#fbfdff; }
.ai-widget-row.tree-row text:first-child { color:#475569; }
.ai-widget-row-head { background:#f8fafc; }
.ai-widget-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.widget-type-procurement-order-list .ai-widget-row text { padding:14rpx 12rpx; font-size:22rpx; }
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
.metrics-panel { width:100%; margin-top:12rpx; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; box-sizing:border-box; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.metric-item { min-width:0; padding:8rpx 10rpx; border-radius:10rpx; background:#f8fafc; }
.metric-item text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metric-item text:first-child { color:#64748b; font-size:19rpx; }
.metric-item text:last-child { margin-top:3rpx; color:#0f172a; font-size:21rpx; font-weight:900; }
.typing-row { margin-bottom:24rpx; align-items:flex-start; }
.typing-row .bubble-wrap { min-width:190rpx; }
.typing-row .message-meta { min-height:30rpx; align-items:center; flex-wrap:nowrap; }
.typing-row .message-meta text { flex:0 0 auto; line-height:30rpx; white-space:nowrap; }
.typing-bubble { width:112rpx; min-width:112rpx; height:64rpx; min-height:64rpx; padding:0; display:flex; align-items:center; justify-content:center; }
.typing-dots { width:54rpx; height:18rpx; display:flex; align-items:center; justify-content:space-between; gap:0; flex:0 0 auto; }
.typing-dot { flex:0 0 10rpx; width:10rpx; height:10rpx; border-radius:50%; background:#94a3b8; animation:typingPulse 1.2s ease-in-out infinite; }
.typing-dot:nth-child(2) { animation-delay:.16s; }
.typing-dot:nth-child(3) { animation-delay:.32s; }
@keyframes typingPulse {
  0%,80%,100% { opacity:.35; transform:translateY(0); }
  40% { opacity:1; transform:translateY(-5rpx); }
}
.bottom-anchor { height:24rpx; }
.input-bar { flex:0 0 auto; display:flex; align-items:flex-end; gap:18rpx; padding:20rpx 26rpx calc(20rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.textbox { flex:1; min-width:0; min-height:40px; max-height:220px; padding:10rpx 16rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; overflow:hidden; display:flex; flex-direction:column; align-items:stretch; }
.message-input-scroll { flex:1; min-height:24px; max-height:150px; overflow-y:auto; }
.message-input { width:100%; height:24px; min-height:24px; padding:0; border:0; background:transparent; font-size:27rpx; line-height:24px; color:#0f172a; box-sizing:border-box; }
.message-input-placeholder { color:#94a3b8; font-size:27rpx; line-height:24px; }
.composer-tools { display:flex; align-items:center; justify-content:space-between; gap:14rpx; margin-top:12rpx; }
.design-upload-toggle { flex:1; min-width:0; display:flex; align-items:center; gap:6rpx; padding:4rpx; border-radius:999rpx; background:#eef4f8; border:1rpx solid #dbe5f1; }
.upload-type { flex:1; min-width:0; height:46rpx; min-height:46rpx; margin:0; padding:0 10rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:21rpx; font-weight:800; display:flex; align-items:center; justify-content:center; white-space:nowrap; }
.upload-type.active { background:#fff; color:#0f172a; box-shadow:0 3rpx 10rpx rgba(15,23,42,.08); }
.upload-type[disabled] { opacity:.6; }
.attach-btn { flex:0 0 auto; width:56rpx; height:56rpx; min-height:56rpx; margin:0; padding:0; border:0; border-radius:50%; background:#fff; display:flex; align-items:center; justify-content:center; }
.send-btn { flex:0 0 auto; width:132rpx; height:40px; min-height:40px; margin:0; padding:0; border:0; border-radius:16rpx; background:#2563eb; color:#fff; font-size:27rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.send-btn[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
.session-drawer { width:560rpx; max-width:82vw; height:100vh; padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { font-size:30rpx; font-weight:900; color:#0f172a; }
.drawer-nav { flex:0 0 auto; padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; min-height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; }
.drawer-link.active { background:#e8eef6; }
.drawer-link text { margin-left:12rpx; font-size:25rpx; font-weight:800; color:#334155; }
.drawer-section { flex:1 1 0; min-height:0; padding-top:18rpx; overflow:hidden; display:flex; flex-direction:column; }
.drawer-section-title { flex:0 0 auto; display:flex; align-items:center; padding:0 14rpx 12rpx; }
.drawer-section-title text { margin-left:10rpx; color:#64748b; font-size:24rpx; font-weight:900; }
.drawer-session-scroll { flex:1 1 0; height:0; min-height:0; overflow:hidden; }
.drawer-session-list { min-height:100%; padding-bottom:16rpx; box-sizing:border-box; }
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
.preview-popup { height:78vh; max-height:78vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.popup-head { flex:0 0 auto; display:flex; align-items:flex-start; gap:16rpx; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.popup-title-wrap { flex:1; min-width:0; }
.popup-title { display:block; color:#0f172a; font-size:29rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.popup-close { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:0; border-radius:50%; background:#f1f5f9; display:flex; align-items:center; justify-content:center; }
.popup-stats { flex:0 0 auto; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:10rpx; padding:18rpx 0; }
.popup-stats view { min-width:0; padding:12rpx 8rpx; border-radius:12rpx; background:#f8fafc; text-align:center; }
.popup-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.popup-stats text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.popup-stats text:last-child { margin-top:4rpx; color:#64748b; font-size:19rpx; }
.popup-body { flex:1; min-height:0; height:0; overflow:hidden; }
.popup-body-inner { padding-bottom:24rpx; }
.tech-card { margin-bottom:16rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#f8fafc; }
.tech-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.tech-head text:first-child { flex:0 0 auto; color:#0f172a; font-size:24rpx; font-weight:900; }
.tech-head text:last-child { flex:1; min-width:0; color:#64748b; font-size:21rpx; text-align:right; }
.tech-list { margin-top:12rpx; display:grid; gap:8rpx; }
.tech-list text { display:block; padding:10rpx 12rpx; border-radius:10rpx; background:#fff; color:#334155; font-size:22rpx; line-height:1.45; }
.preview-more { display:block; margin-top:12rpx; color:#64748b; font-size:21rpx; text-align:right; }
.issue-card { margin-top:16rpx; padding:16rpx; border-radius:14rpx; background:#fff7ed; border:1rpx solid #fed7aa; display:grid; gap:8rpx; }
.issue-card text { color:#9a3412; font-size:22rpx; line-height:1.45; }
.issue-title { color:#7c2d12 !important; font-weight:900; }
.preview-empty { display:block; padding:30rpx 0; color:#94a3b8; font-size:24rpx; text-align:center; }
button::after { border:0; }
</style>
