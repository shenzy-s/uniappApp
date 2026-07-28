<template>
  <view class="page">
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">品质人员AI对话</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <agent-notification-bell ref="notificationBell" role-resident="quality_user" @open="handleNotificationOpen" />
    </view>

    <view class="mode-tabs">
      <button :class="modeClass('todo')" @click="openTodo">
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

    <scroll-view class="content-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="content-inner">
        <view v-if="currentMode === 'todo'" class="todo-page">
          <view class="page-title-row">
            <text class="view-title">品质人员待办事项</text>
            <button class="small-btn" :disabled="todoLoading" @click="loadTodoPage">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view class="quality-dispatch-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">品质分发待办</text>
                <text class="panel-subtitle">{{ qualityDispatchLoading ? '正在读取' : qualityDispatchRows.length > 0 ? `${qualityDispatchRows.length} 条待处理 · 含时间节点` : '暂无品质分发待办' }}</text>
              </view>
              <button class="small-btn" :disabled="qualityDispatchLoading" @click="loadQualityDispatchTodos">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="qualityDispatchError" class="state-card error">{{ qualityDispatchError }}</view>
            <view v-else-if="qualityDispatchRows.length" class="quality-dispatch-list">
              <button v-for="item in qualityDispatchRows" :key="qualityDispatchKey(item)" class="quality-dispatch-card" @click="openQualityDispatchTodo(item)">
                <view class="quality-dispatch-card-head">
                  <view>
                    <text class="quality-dispatch-title">{{ qualityDispatchTitle(item) }}</text>
                    <text class="quality-dispatch-stage">{{ qualityDispatchStageLabel(item) }}</text>
                  </view>
                  <text class="quality-dispatch-status">{{ qualityDispatchActionLabel(item) }}</text>
                </view>
                <text class="quality-dispatch-content">{{ qualityDispatchContent(item) }}</text>
                <view class="quality-dispatch-meta">
                  <view v-for="meta in qualityDispatchMeta(item)" :key="meta.label">
                    <text>{{ meta.label }}</text>
                    <text>{{ meta.value }}</text>
                  </view>
                </view>
                <view class="quality-dispatch-timeline">
                  <view v-for="step in qualityDispatchTimeline(item)" :key="step.key" :class="step.className">
                    <text>{{ step.label }}</text>
                    <text>{{ step.note || ' ' }}</text>
                  </view>
                </view>
              </button>
            </view>
            <view v-else class="state-card">暂无品质分发待办</view>
          </view>

          <view class="todo-summary-card">
            <view class="summary-head">
              <text>当前待办任务</text>
              <text>{{ todoSummary.pending }} 项需要处理</text>
            </view>
            <view class="summary-grid">
              <view>
                <text>待处理</text>
                <text>{{ todoSummary.pending }}</text>
              </view>
              <view>
                <text>处理中</text>
                <text>{{ todoSummary.inProgress }}</text>
              </view>
              <view>
                <text>外部等待</text>
                <text>{{ todoSummary.waitingExternal }}</text>
              </view>
            </view>
          </view>

          <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
          <view v-else-if="roleQueueLoading && !roleQueueItems.length" class="state-card">正在读取待办...</view>
          <view v-else-if="!roleQueueItems.length" class="state-card">暂无待办任务</view>

          <view v-else class="task-list">
            <view v-for="task in roleQueueItems" :key="taskKey(task)" class="task-card">
              <view class="task-card-head">
                <view>
                  <view class="tag-row">
                    <text class="tag warning">{{ taskStageText(task) }}</text>
                    <text class="tag orange">{{ qualityStatusText(task) }}</text>
                  </view>
                  <text class="task-kind">{{ isQualityIssue(task) ? '质量异常' : '品质质检' }}</text>
                  <text class="task-title">{{ taskCardTitle(task) }}</text>
                </view>
                <text class="task-time">{{ formatTime(task.updated_at || task.updatedAt || task.created_at || task.createdAt) }}</text>
              </view>

              <view class="task-meta">
                <view v-for="meta in taskMeta(task)" :key="meta.label">
                  <text>{{ meta.label }}</text>
                  <text>{{ meta.value }}</text>
                </view>
              </view>

              <view v-if="!isQualityIssue(task)" class="quality-fold-row">
                <button class="quality-fold-button" @click="toggleQualityTaskDetails(task)">
                  <uni-icons :type="qualityTaskExpanded(task) ? 'up' : 'down'" size="15" color="#334155" />
                  <text>{{ qualityTaskExpanded(task) ? '收起明细' : `展开明细（${qualityTaskDetails(task).length}）` }}</text>
                </button>
              </view>

              <view v-if="!isQualityIssue(task) && qualityTaskExpanded(task)" class="detail-title">
                <text>质检明细</text>
                <text>{{ qualityTaskDetailSummary(task) }}</text>
              </view>
              <scroll-view v-if="!isQualityIssue(task) && qualityTaskExpanded(task)" class="table-scroll" scroll-x>
                <view class="detail-table">
                  <view class="detail-row detail-head">
                    <text>物料</text>
                    <text>物料编号</text>
                    <text>入库数量</text>
                    <text>单位</text>
                  </view>
                  <view v-if="!qualityTaskDetails(task).length" class="detail-empty">当前质检任务没有返回明细。</view>
                  <view v-for="(row, rowIndex) in qualityTaskDetails(task)" :key="`detail-${rowIndex}`" class="detail-row">
                    <text>{{ detailName(row) }}</text>
                    <text>{{ detailCode(row) }}</text>
                    <text>{{ detailInboundQty(row) }}</text>
                    <text>{{ detailUnit(row) }}</text>
                  </view>
                </view>
              </scroll-view>

              <view v-if="canClaimQualityTask(task)" class="agent-actions">
                <view>
                  <text>Agent 内操作</text>
                  <text>领取后进入质检中</text>
                </view>
                <button class="primary-action" :disabled="workflowSubmitting" @click="claimQualityTask(task)">
                  <uni-icons type="checkbox" size="15" color="#fff" />
                  <text>{{ workflowSubmitting ? '领取中' : '领取质检' }}</text>
                </button>
              </view>
              <view v-else class="agent-actions">
                <view>
                  <text>{{ isQualityIssue(task) ? '异常处理' : '质检处理' }}</text>
                  <text>{{ isQualityIssue(task) ? '进入异常中心查看详情' : '进入质检任务填写结果' }}</text>
                </view>
                <button class="primary-action" @click="openQualityTask(task)">{{ isQualityIssue(task) ? '查看异常' : '填写质检结果' }}</button>
              </view>
            </view>
          </view>
        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="orderTraceQueryDraft" confirm-type="search" placeholder="查询设计单、模号、采购申请、订单、零件、供应商" @confirm="applyOrderTraceQuery" />
            <button class="query-btn" @click="applyOrderTraceQuery">查询</button>
          </view>

          <view class="order-panel">
            <text class="panel-title">当前角色暂未接入流程追踪</text>
            <text class="panel-subtitle">可通过待办事项处理任务，或新建对话查询具体业务单据。</text>
          </view>
        </view>

        <view v-else class="chat-page">
          <view v-if="!messages.length && !loading" class="new-chat-home">
            <view class="new-chat-greeting">
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <view v-for="group in qualityPromptGroups" :key="group.title" class="prompt-group">
                <text class="prompt-group-title">• {{ group.title }}</text>
                <view class="prompt-list">
                  <button v-for="prompt in group.prompts" :key="prompt" class="prompt-chip" :disabled="sending" @click="sendPrompt(prompt)">
                    <text>{{ prompt }}</text>
                  </button>
                </view>
              </view>
            </view>
            <view class="composer-card">
              <textarea v-model="inputText" class="home-input" auto-height maxlength="-1" :show-confirm-bar="false" placeholder="可查询质检待办、验收结果或质量异常..." />
              <button class="round-send" :disabled="sending || !inputText.trim()" @touchend.stop.prevent="sendMessage" @click.stop="sendMessage">
                <uni-icons type="arrow-up" size="20" color="#fff" />
              </button>
            </view>
          </view>

          <view v-if="loading && !messages.length" class="state-card">加载会话中...</view>

          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
            <view class="avatar"><text>{{ message.role === 'user' ? '我' : 'AI' }}</text></view>
            <view class="bubble-wrap">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '品质人员' : '品质助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view v-if="message.content" class="bubble">
                <view class="message-content">
                  <view v-for="(block, blockIndex) in messageContentBlocks(message.content)" :key="`block-${blockIndex}`" :class="['message-block', block.type === 'bullet' ? 'is-bullet' : 'is-paragraph']">
                    <text v-if="block.type === 'bullet'" class="message-bullet-dot">•</text>
                    <view class="message-block-text">
                      <text v-for="(part, partIndex) in block.parts" :key="`part-${partIndex}`" :class="['message-part', part.strong ? 'is-strong' : '']">{{ part.text }}</text>
                    </view>
                  </view>
                </view>
              </view>

              <view v-if="message.widgets.length" class="widget-stack">
                <view v-for="(widget, widgetIndex) in message.widgets" :key="widget.id || `widget-${widgetIndex}`" class="ai-result-card">
                  <view class="ai-result-head">
                    <view>
                      <text class="ai-result-title">{{ widgetTitle(widget) }}</text>
                      <text v-if="widgetSubtitle(widget)" class="ai-result-subtitle">{{ widgetSubtitle(widget) }}</text>
                    </view>
                    <text v-if="widgetBadge(widget)" class="ai-result-badge">{{ widgetBadge(widget) }}</text>
                  </view>
                  <view v-if="widgetStats(widget).length" class="ai-result-stats">
                    <view v-for="(stat, statIndex) in widgetStats(widget)" :key="`stat-${statIndex}`">
                      <text>{{ displayValue(stat.value ?? stat.count ?? stat.total) }}</text>
                      <text>{{ displayValue(stat.label ?? stat.name, '记录') }}</text>
                    </view>
                  </view>
                  <text v-if="widgetMessage(widget)" class="ai-result-message">{{ widgetMessage(widget) }}</text>
                  <view v-for="(section, sectionIndex) in widgetSections(widget)" :key="`section-${sectionIndex}`" class="ai-result-section">
                    <view class="ai-result-section-head">
                      <text>{{ widgetSectionTitle(section) }}</text>
                      <text v-if="widgetRows(section).length">{{ widgetRows(section).length }} 条</text>
                    </view>
                    <view v-if="isChipSection(section)" class="chip-list">
                      <button v-for="(row, rowIndex) in widgetRows(section)" :key="`chip-${rowIndex}`" class="chip-item" @click="sendWidgetChipQuery(row)">
                        {{ widgetRowLabel(row) }}
                      </button>
                    </view>
                    <scroll-view v-else-if="widgetRows(section).length" class="widget-table-scroll" scroll-x>
                      <view class="widget-table" :style="widgetTableStyle(section)">
                        <view class="widget-row widget-head" :style="widgetRowStyle(section)">
                          <text v-for="column in widgetColumns(section)" :key="column.key">{{ column.label }}</text>
                        </view>
                        <view v-for="(row, rowIndex) in widgetRows(section)" :key="`row-${rowIndex}`" class="widget-row" :style="widgetRowStyle(section)">
                          <text v-for="column in widgetColumns(section)" :key="column.key">{{ cellText(row[column.key]) }}</text>
                        </view>
                      </view>
                    </scroll-view>
                  </view>
                </view>
              </view>
              <ai-ui-action-list :items="message.uiActions" :busy="sending" @action="handleUiAction" />
              <ai-interaction-card v-if="message.interaction" :interaction="message.interaction" :busy="workflowSubmitting" @submit="submitMessageInteraction" />
            </view>
          </view>

          <view v-if="isAwaitingAiReply" class="message-row is-assistant">
            <view class="avatar"><text>AI</text></view>
            <view class="bubble-wrap">
              <view class="bubble typing-bubble">
                <view class="typing-dots"><view></view><view></view><view></view></view>
              </view>
            </view>
          </view>
          <view id="message-bottom" class="bottom-anchor"></view>
        </view>
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat' && messages.length" class="input-bar">
      <view class="textbox">
        <textarea v-model="inputText" class="message-input" auto-height :adjust-position="false" maxlength="-1" :show-confirm-bar="false" confirm-type="send" placeholder="输入品质人员相关问题..." placeholder-class="message-input-placeholder" />
      </view>
      <button class="send-btn" :disabled="sending || !inputText.trim()" @touchend.stop.prevent="sendMessage" @click.stop="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">品质人员</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="modeClass('todo', 'drawer-link')" @click="openTodo">
            <uni-icons type="checkbox" size="17" color="#334155" />
            <text>待办事项</text>
          </button>
          <button :class="modeClass('orderCenter', 'drawer-link')" @click="openOrderCenter">
            <uni-icons type="list" size="17" color="#334155" />
            <text>订单中心</text>
          </button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat">
            <uni-icons type="plusempty" size="17" color="#334155" />
            <text>新对话</text>
          </button>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title">
            <uni-icons type="chatbubble" size="17" color="#64748b" />
            <text>历史记录</text>
          </view>
          <view v-if="!visibleLocalSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-label">{{ group.label }}</text>
            <view v-for="item in group.sessions" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
              <view class="session-item-main">
                <text class="session-title">{{ item.title || '品质人员对话' }}</text>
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
        </view>
      </view>
    </uni-popup>

  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { qualityAiConversationApi } from '../../../api/quality/aiConversation'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'
import AiUiActionList from '../../../components/ai-conversation/ai-ui-action-list.vue'
import AiInteractionCard from '../../../components/ai-conversation/ai-interaction-card.vue'
import { normalizeAiMessage, normalizeRoleTask, resolveSessionId, resolveSessionState } from '../../../utils/aiConversationContract'
import { AI_ACTION_FALLBACK_MESSAGE, executeAiAction } from '../../../services/aiActionRouter'
import { openAiNotification } from '../../../services/aiNotificationRouter'
import { useRoleAiConversation } from '../../../hooks/useRoleAiConversation'

const toast = useToast()
const currentMode = ref('todo')
const sessionId = ref('')
const sessionState = ref({})
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const sessionDrawer = ref(null)
const roleQueueSummary = ref(null)
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const qualityDispatchRows = ref([])
const qualityDispatchLoading = ref(false)
const qualityDispatchError = ref('')
const workflowSubmitting = ref(false)
const expandedQualityTasks = ref({})
const orderTraceQueryDraft = ref('')
const notificationBell = ref(null)
let queueTimer = null
let queueRefreshing = false

const qualityPromptGroups = [
  {
    title: '项目对话',
    prompts: ['问一下青岛韩跃 M250238-P4 这单接不接', '订单 PO20260716007 货发了吗？', '订单 PO20260716007 的物流单号是多少？']
  },
  {
    title: '通用对话',
    prompts: ['我要拆单', '说明一下待接单和催单中的区别']
  },
  {
    title: '采购状态查询',
    prompts: ['查一下 M250238-P4 的钢料采购状态', '查看 M250238-P4 的采购订单到货进度', '青岛韩跃当前有哪些未完成订单？', '查看我负责的待接单采购订单', '哪些钢料订单交期临近？']
  }
]

const LOCAL_SESSIONS_KEY = 'quality_ai_conversation_sessions'
const {
  sessions: localSessions,
  readCache: readHistoryCache,
  syncHistory: syncSharedHistory,
  upsertSession: sharedUpsertSession,
  removeSession: sharedRemoveSession,
  togglePinned: sharedTogglePinned
} = useRoleAiConversation({ roleKey: 'quality_user', storageKey: LOCAL_SESSIONS_KEY })

function isQualityResidentSession(item = {}) {
  const text = [
    item.sessionId,
    item.id,
    item.title,
    item.name,
    item.sessionTitle,
    item.conversationTitle,
    item.summary,
    item.displayTitle,
    item.type,
    item.kind,
    item.roleResident,
    item.roleResidentKey
  ].map((value) => String(value ?? '')).join(' ')
  return /(\u54c1\u8d28\u4eba\u5458|\u54c1\u8d28).*(\u5e38\u9a7b\u4f1a\u8bdd|\u5e38\u9a7b\u5bf9\u8bdd|\u5e38\u9a7b)/.test(text) || /quality[_-]?resident/i.test(text)
}

function filterQualityResidentSessions(sessions = []) {
  return (Array.isArray(sessions) ? sessions : []).filter((item) => item && !isQualityResidentSession(item))
}

const roleQueueItems = computed(() => normalizeList(roleQueueSummary.value).map(normalizeRoleTask))
const todoLoading = computed(() => roleQueueLoading.value || qualityDispatchLoading.value)
const todoSummary = computed(() => {
  const summary = roleQueueSummary.value || {}
  const items = roleQueueItems.value
  const pending = numberValue(summary.pending ?? summary.pendingCount ?? summary.todoCount, items.filter((item) => item.status !== 'in_progress' && item.status !== 'waiting_external').length)
  return {
    pending,
    inProgress: numberValue(summary.inProgress ?? summary.in_progress ?? summary.processingCount, items.filter((item) => item.status === 'in_progress').length),
    waitingExternal: numberValue(summary.waitingExternal ?? summary.waiting_external ?? summary.externalWaitingCount, items.filter((item) => item.status === 'waiting_external').length)
  }
})

const visibleLocalSessions = computed(() => filterQualityResidentSessions(localSessions.value))

const groupedLocalSessions = computed(() => {
  const groups = []
  const today = []
  const earlier = []
  visibleLocalSessions.value.forEach((item) => (isToday(item.updatedAt) ? today : earlier).push(item))
  if (today.length) groups.push({ label: '正在对话中的会话 · 今天', sessions: today })
  if (earlier.length) groups.push({ label: '更早', sessions: earlier })
  return groups
})

const isAwaitingAiReply = computed(() => sending.value && messages.value.length > 0)

function modeClass(mode, base = 'mode-tab') {
  return currentMode.value === mode ? `${base} active` : base
}

function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.list)) return value.list
  if (Array.isArray(value?.activeTasks)) return value.activeTasks
  if (Array.isArray(value?.active_tasks)) return value.active_tasks
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.data?.items)) return value.data.items
  if (Array.isArray(value?.data?.tasks)) return value.data.tasks
  if (Array.isArray(value?.data?.rows)) return value.data.rows
  if (Array.isArray(value?.data?.list)) return value.data.list
  return []
}

function numberValue(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function firstText(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim()
  }
  return ''
}

function displayValue(value, fallback = '-') {
  const text = firstText(value)
  return text || fallback
}

function inlineMessageParts(text) {
  const value = String(text ?? '')
  const parts = []
  const pattern = /\*\*([^*]+)\*\*/g
  let lastIndex = 0
  let match
  while ((match = pattern.exec(value))) {
    if (match.index > lastIndex) parts.push({ text: value.slice(lastIndex, match.index), strong: false })
    parts.push({ text: match[1], strong: true })
    lastIndex = match.index + match[0].length
  }
  if (lastIndex < value.length) parts.push({ text: value.slice(lastIndex), strong: false })
  return parts.length ? parts : [{ text: value, strong: false }]
}

function messageContentBlocks(content) {
  const text = String(content ?? '').replace(/\r\n/g, '\n')
  const blocks = []
  let paragraph = []

  const pushParagraph = () => {
    if (!paragraph.length) return
    blocks.push({
      type: 'paragraph',
      parts: inlineMessageParts(paragraph.join('\n'))
    })
    paragraph = []
  }

  text.split('\n').forEach((rawLine) => {
    const line = rawLine.trim()
    if (!line) {
      pushParagraph()
      return
    }
    const bulletMatch = line.match(/^[-*•]\s+(.+)$/)
    if (bulletMatch) {
      pushParagraph()
      blocks.push({
        type: 'bullet',
        parts: inlineMessageParts(bulletMatch[1])
      })
      return
    }
    paragraph.push(rawLine)
  })

  pushParagraph()
  return blocks.length ? blocks : [{ type: 'paragraph', parts: inlineMessageParts(text) }]
}

function compactNumber(value) {
  const number = Number(value)
  return Number.isFinite(number) ? String(number) : displayValue(value)
}

function qualityPayload(task) {
  const payload = record(task?.payload)
  const nested = record(payload.quality)
  return Object.keys(nested).length ? nested : payload
}

function qualityTaskDetails(task) {
  const payload = qualityPayload(task)
  return normalizeList(payload.details).length ? normalizeList(payload.details) : normalizeList(payload.detailList)
}

function qualityTaskTitle(task) {
  const payload = qualityPayload(task)
  const bizNo = firstText(payload.inspectionNo, payload.inspection_no, payload.qualityNo, payload.qcNo, payload.inboundNo, task?.source_biz_id, task?.sourceBizId)
  return bizNo ? `质检任务：${bizNo}` : displayValue(task?.title, '质检任务')
}

function taskType(task) {
  return firstText(task?.taskType, task?.task_type, task?.kind, task?.payload?.todoType)
}

function isQualityIssue(task) { return taskType(task) === 'quality_issue' }

function taskCardTitle(task) {
  if (!isQualityIssue(task)) return qualityTaskTitle(task)
  const payload = qualityPayload(task)
  return firstText(payload.exceptionNo, payload.exception_no, task.title, '质量异常')
}

function qualityIssueMeta(task) {
  const payload = qualityPayload(task)
  return [
    { label: '异常单号', value: displayValue(firstText(payload.exceptionNo, payload.exception_no, task.sourceBizId)) },
    { label: '对象 / 零件', value: displayValue(firstText(payload.objectName, payload.materialName, payload.partName, payload.partNo)) },
    { label: '异常类型', value: displayValue(firstText(payload.exceptionType, payload.exception_type, payload.type)) },
    { label: '异常数量', value: displayValue(firstText(payload.quantity, payload.qty)) },
    { label: '责任方', value: displayValue(firstText(payload.responsibleParty, payload.responsible_party, payload.supplierName)) },
    { label: '截止时间', value: displayValue(firstText(payload.deadline, payload.dueAt, payload.due_at)) },
    { label: '原因', value: displayValue(firstText(payload.reason, payload.description)) }
  ]
}

function taskMeta(task) { return isQualityIssue(task) ? qualityIssueMeta(task) : qualityTaskMeta(task) }

function qualityTaskMeta(task) {
  const payload = qualityPayload(task)
  return [
    { label: '模具号', value: displayValue(qualityTaskMoldNos(task)) },
    { label: '入库单号', value: displayValue(firstText(payload.inboundNo, payload.inbound_no, payload.inboundId)) },
    { label: '供应商/加工方', value: displayValue(firstText(payload.partnerName, payload.supplierName, payload.processorName, payload.companyName, payload.partnerId)) },
    { label: '仓库', value: displayValue(normalizedWarehouseName(payload.warehouse, payload.warehouseName, payload.warehouse_name, payload.targetWarehouse, payload.target_warehouse)) },
    { label: '数量', value: compactNumber(qualityTaskTotalQty(task)) }
  ]
}

function qualityTaskMoldNos(task) {
  const payload = qualityPayload(task)
  const values = [
    firstText(payload.moldNo, payload.mold_no),
    ...qualityTaskDetails(task).map((row) => firstText(row.moldNo, row.mold_no))
  ].filter(Boolean)
  return [...new Set(values)].join('、')
}

function qualityTaskTotalQty(task) {
  return qualityTaskDetails(task).reduce(
    (sum, row) => sum + numberValue(row.inboundQty ?? row.inbound_qty ?? row.quantity ?? row.qty, 0),
    0
  )
}

function normalizedWarehouseName(...values) {
  const raw = firstText(...values)
  if (!raw) return ''
  const compact = raw.replace(/\s+/g, '')
  const lower = compact.toLowerCase()
  if (compact.includes('半成品') || lower.includes('semi')) return '半成品库'
  if (compact.includes('成品') || lower.includes('finished')) return '成品库'
  if (compact.includes('物料') || compact.includes('材料') || compact.includes('原料') || lower.includes('material') || lower.includes('raw')) return '物料库'
  return raw
}

function qualityTaskDetailSummary(task) {
  const rows = qualityTaskDetails(task)
  const total = rows.reduce((sum, row) => sum + numberValue(row.inboundQty ?? row.inbound_qty ?? row.quantity ?? row.qty, 0), 0)
  return total > 0 ? `${rows.length} 条 / ${compactNumber(total)}` : `${rows.length} 条`
}

function detailName(row) {
  return displayValue(firstText(row.materialName, row.material_name, row.partName, row.part_name, row.name))
}

function detailCode(row) {
  return displayValue(firstText(row.boardPartCode, row.board_part_code, row.partNo, row.part_no, row.materialNo, row.material_no, row.materialCode, row.material_code, row.code))
}

function qualityTaskExpanded(task) {
  return Boolean(expandedQualityTasks.value[taskKey(task)])
}

function toggleQualityTaskDetails(task) {
  const key = taskKey(task)
  expandedQualityTasks.value = {
    ...expandedQualityTasks.value,
    [key]: !expandedQualityTasks.value[key]
  }
}

function detailInboundQty(row) {
  return compactNumber(firstText(row.inboundQty, row.inbound_qty, row.quantity, row.qty))
}

function detailUnit(row) {
  return displayValue(firstText(row.unit, row.unitName, row.unit_name))
}

function taskStageText(task) {
  const status = firstText(task?.status)
  if (status === 'in_progress') return '处理中'
  if (status === 'waiting_external') return '外部等待'
  if (status === 'done' || status === 'completed') return '已完成'
  return '待处理'
}

function qualityStatusText(task) {
  const status = firstText(qualityPayload(task).status, qualityPayload(task).inspectionStatus)
  const labels = { pending: '待检', inspecting: '质检中', completed: '已完成', partial: '部分合格', reject_return: '拒收退货' }
  return labels[status] || displayValue(status, '待检')
}

function taskIdValue(task) {
  const payload = qualityPayload(task)
  return firstText(payload.taskId, payload.task_id, payload.id, task?.source_biz_id, task?.id)
}

function canClaimQualityTask(task) {
  if (isQualityIssue(task)) return false
  const status = firstText(task?.status)
  const inspectionStatus = firstText(qualityPayload(task).status, qualityPayload(task).inspectionStatus)
  return status !== 'done' && status !== 'completed' && status !== 'in_progress' && inspectionStatus !== 'inspecting'
}

function openQualityTask(task) {
  const payload = qualityPayload(task)
  if (isQualityIssue(task)) {
    const exceptionId = firstText(payload.exceptionId, payload.exception_id, task.sourceBizId, task.id)
    uni.navigateTo({ url: `/pages/quality/exceptionCenter/index?exceptionId=${encodeURIComponent(exceptionId)}&keyword=${encodeURIComponent(firstText(payload.exceptionNo, payload.exception_no))}&autoOpen=1` })
    return
  }
  const taskId = taskIdValue(task)
  const inspectionNo = firstText(payload.inspectionNo, payload.inspection_no)
  uni.navigateTo({ url: `/pages/quality/inspectionTask/index?taskId=${encodeURIComponent(taskId)}&inspectionNo=${encodeURIComponent(inspectionNo)}&autoOpen=1` })
}

async function claimQualityTask(task) {
  const taskId = taskIdValue(task)
  if (!taskId) {
    toast.showErrorToast('质检任务缺少 ERP 任务 ID，不能领取')
    return
  }
  workflowSubmitting.value = true
  try {
    const response = await qualityAiConversationApi.claimQualityInspection({ taskId })
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '领取质检失败')
    toast.showSuccessToast(response.data?.message || response.message || '质检任务已领取')
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '领取质检失败')
  } finally {
    workflowSubmitting.value = false
  }
}

function taskKey(task) {
  return firstText(task?.id, task?.task_id, task?.source_biz_id, task?.title, Math.random())
}

function qualityDispatchKey(item = {}) {
  return firstText(item.repairOrderId, item.repair_order_id, item.repairNo, item.repair_no, item.requestNo, item.request_no, item.exceptionId, item.exception_id, item.id, JSON.stringify(item).slice(0, 80))
}

function qualityDispatchTitle(item = {}) {
  return displayValue(firstText(item.repairNo, item.repair_no, item.requestNo, item.request_no, item.exceptionNo, item.exception_no), '品质分发单')
}

function qualityDispatchStage(item = {}) {
  return firstText(item.stage, item.currentNode, item.current_node, item.status)
}

function qualityDispatchStageLabel(item = {}) {
  const stage = qualityDispatchStage(item)
  const map = {
    pending_quality_dispatch: '待品质分发',
    pending_solution: '待填解决方法',
    pending_reporter_confirm: '待上报方确认',
    pending_quality_archive: '待品质归档',
    closed: '已关闭',
    archived: '已归档'
  }
  return map[stage] || displayValue(stage, '品质处理')
}

function qualityDispatchActionLabel(item = {}) {
  const stage = qualityDispatchStage(item)
  const map = {
    pending_quality_dispatch: '分发异常',
    pending_solution: '填写方案',
    pending_reporter_confirm: '确认方案',
    pending_quality_archive: '品质归档'
  }
  return map[stage] || '分发异常'
}

function qualityDispatchContent(item = {}) {
  return displayValue(firstText(
    item.abnormalDesc,
    item.abnormal_desc,
    item.abnormalReason,
    item.abnormal_reason,
    item.description,
    item.remark
  ), '品质分发待处理')
}

function qualityDispatchMeta(item = {}) {
  const rows = [
    { label: '上报方', value: [firstText(item.reporterDeptName, item.reporter_dept_name, item.reporterDept), firstText(item.reporterUserName, item.reporter_user_name, item.reporterName)].filter(Boolean).join(' / ') },
    { label: '关联单号', value: firstText(item.relatedNo, item.related_no, item.orderNo, item.order_no, item.sourceBizNo, item.source_biz_no) },
    { label: '异常类型', value: firstText(item.exceptionType, item.exception_type, item.abnormalType, item.abnormal_type) },
    { label: '来源模块', value: firstText(item.sourceModule, item.source_module, item.sourceType, item.source_type) },
    { label: '项目号', value: firstText(item.projectNo, item.project_no, item.projectCode, item.project_code) },
    { label: '模具/零件', value: [firstText(item.moldNo, item.mold_no), firstText(item.partNo, item.part_no, item.partName, item.part_name)].filter(Boolean).join(' / ') },
    { label: '严重程度', value: firstText(item.severityLabel, item.severity_label, item.severity) },
    { label: '异常编号', value: firstText(item.exceptionId, item.exception_id, item.exceptionNo, item.exception_no) }
  ]
  return rows.filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayValue(entry.value) }))
}

function qualityDispatchTimeline(item = {}) {
  const stage = qualityDispatchStage(item) || 'pending_quality_dispatch'
  const steps = [
    { key: 'pending_quality_dispatch', label: '待品质分发' },
    { key: 'pending_solution', label: '待填解决方法' },
    { key: 'pending_reporter_confirm', label: '待上报方确认' },
    { key: 'pending_quality_archive', label: '待品质归档' }
  ]
  const stageIndex = steps.findIndex((step) => step.key === stage)
  const activeIndex = stageIndex >= 0 ? stageIndex : 0
  const timeText = formatTime(firstText(item.updatedAt, item.updated_at, item.createdAt, item.created_at))
  return steps.map((step, index) => ({
    ...step,
    className: index < activeIndex ? 'done' : index === activeIndex ? 'active' : '',
    note: index === activeIndex && timeText !== '-' ? `到达 ${timeText}` : ''
  }))
}

function openQualityDispatchTodo(item) {
  currentMode.value = 'chat'
  inputText.value = `${qualityDispatchTitle(item)}：${qualityDispatchContent(item)}。请协助处理品质分发待办。`
  closeSessionDrawer()
}

function normalizeMessage(raw = {}) {
  const message = normalizeAiMessage(raw)
  return { ...message, createdAt: message.createdAt || new Date().toISOString() }
}

function messageHasDisplayContent(message) {
  return Boolean(message.content || message.widgets.length || message.uiActions.length || message.interaction)
}

function extractState(response = {}) { return resolveSessionState(response) }

function applySessionState(state = {}) {
  sessionState.value = state || {}
  const stateMessages = normalizeList(state.messages)
  messages.value = stateMessages.map(normalizeMessage).filter(messageHasDisplayContent)
  sessionId.value = resolveSessionId(state) || sessionId.value
  saveLocalSession({
    sessionId: sessionId.value,
    title: firstText(state.title, messages.value[0]?.content, '品质人员对话'),
    updatedAt: firstText(state.updatedAt, state.updated_at, new Date().toISOString())
  })
  scrollToBottom()
}

async function ensureSession() {
  if (sessionId.value) return sessionId.value
  const response = await qualityAiConversationApi.createChatSession('品质人员对话')
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '创建对话失败')
  sessionId.value = resolveSessionId(response)
  if (!sessionId.value) throw new Error('创建会话成功，但响应缺少 session_id')
  saveLocalSession({
    sessionId: sessionId.value,
    title: '品质人员对话',
    updatedAt: new Date().toISOString()
  })
  return sessionId.value
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  inputText.value = ''
  currentMode.value = 'chat'
  const optimisticMessage = normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() })
  messages.value = [...messages.value, optimisticMessage]
  const assistantCountBefore = messages.value.filter((message) => message.role === 'assistant').length
  scrollToBottom()
  sending.value = true
  try {
    await ensureSession()
    const response = await qualityAiConversationApi.sendMessage(sessionId.value, content)
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '发送失败')
    const refreshed = await refreshCurrentSessionMessages(assistantCountBefore)
    if (!refreshed) {
      const fallback = normalizeMessage({
        role: 'assistant',
        content: firstText(response.data?.assistant_message, response.data?.assistantMessage, response.data?.message),
        createdAt: new Date().toISOString(),
        widgets: response.data?.widgets || response.data?.messageWidgets || response.data?.message_widgets || [],
        uiActions: response.data?.ui_actions || response.data?.uiActions || [],
        interaction: response.data?.interaction || response.data?.interaction_request || null
      })
      if (messageHasDisplayContent(fallback)) messages.value = [...messages.value, fallback]
    }
    saveLocalSession({
      sessionId: sessionId.value,
      title: localSessions.value.find((item) => item.sessionId === sessionId.value)?.title || content.slice(0, 30) || '品质人员对话',
      updatedAt: new Date().toISOString()
    })
    syncSidebarSummaries()
  } catch (error) {
    inputText.value = content
    toast.showErrorToast(error?.message || '发送失败')
  } finally {
    sending.value = false
    scrollToBottom()
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function refreshCurrentSessionMessages(minAssistantCount = 0) {
  if (!sessionId.value) return false
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (attempt > 0) await wait(700)
    const response = await qualityAiConversationApi.getSession(sessionId.value)
    if (response.code !== API_CODE_SUCCESS) continue
    const state = extractState(response)
    const stateMessages = normalizeList(state.messages)
    if (!stateMessages.length) continue
    applySessionState(state)
    const assistantCount = messages.value.filter((message) => message.role === 'assistant').length
    if (assistantCount > minAssistantCount) return true
  }
  return false
}

async function openTodo() {
  currentMode.value = 'todo'
  closeSessionDrawer()
  await loadTodoPage()
}

function openOrderCenter() {
  currentMode.value = 'orderCenter'
  closeSessionDrawer()
}

function startNewChat() {
  currentMode.value = 'chat'
  sessionId.value = ''
  sessionState.value = {}
  messages.value = []
  inputText.value = ''
  closeSessionDrawer()
}

async function openHistorySession(item) {
  currentMode.value = 'chat'
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    const response = await qualityAiConversationApi.getSession(item.sessionId)
    if (response.code !== API_CODE_SUCCESS) {
      if (response.code === 404 || String(response.message || '').includes('SESSION_NOT_FOUND')) sharedRemoveSession(item.sessionId)
      throw new Error(response.message || '加载会话失败')
    }
    applySessionState(response.state || response.data?.state || response.data || {})
    await qualityAiConversationApi.markSessionRead(item.sessionId)
  } catch (error) {
    if (String(error?.message || '').includes('SESSION_NOT_FOUND')) sharedRemoveSession(item.sessionId)
    toast.showErrorToast(error?.message || '加载会话失败')
  } finally {
    loading.value = false
  }
}

async function handleUiAction(action) {
  const result = await executeAiAction({ roleKey: 'quality_user', sessionId: sessionId.value, action, sendPrompt: async (prompt) => { inputText.value = prompt; await sendMessage() } })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
}

async function submitMessageInteraction(interaction, value) {
  const result = await executeAiAction({ roleKey: 'quality_user', sessionId: sessionId.value, interaction, action: interaction, selectedValue: value })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
}

async function handleNotificationOpen(notification, complete) {
  const result = await openAiNotification(notification, { roleKey: 'quality_user' })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
  await complete?.(result.handled)
}

async function refreshAfterInspection() {
  await Promise.all([loadTodoPage(), sessionId.value ? refreshCurrentSessionMessages() : Promise.resolve(), notificationBell.value?.refresh?.()])
}

function startPolling() {
  stopPolling()
  if (currentMode.value === 'todo') queueTimer = setInterval(async () => {
    if (queueRefreshing) return
    queueRefreshing = true
    try { await loadTodoPage() } finally { queueRefreshing = false }
  }, 15000)
}

function stopPolling() {
  if (queueTimer) clearInterval(queueTimer)
  queueTimer = null
}

async function deleteHistorySession(item) {
  const response = await qualityAiConversationApi.deleteSession(item.sessionId)
  if (response.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(response.message || '删除失败')
    return
  }
  sharedRemoveSession(item.sessionId)
}

async function archiveHistorySession(item) {
  const response = await qualityAiConversationApi.archiveSession(item.sessionId, !item.archived)
  if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '归档会话失败'); return }
  await syncSidebarSummaries()
}
function togglePinnedSession(item) { sharedTogglePinned(item.sessionId) }

async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const response = await qualityAiConversationApi.getRoleQueueSummary()
    if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '加载品质人员待办失败')
    roleQueueSummary.value = response.data || {}
  } catch (error) {
    roleQueueError.value = error?.message || '加载品质人员待办失败'
  } finally {
    roleQueueLoading.value = false
  }
}

async function loadQualityDispatchTodos() {
  qualityDispatchLoading.value = true
  qualityDispatchError.value = ''
  try {
    const response = await qualityAiConversationApi.listPendingQualityDispatch(50)
    if (response.code !== API_CODE_SUCCESS) {
      qualityDispatchRows.value = []
      qualityDispatchError.value = response.message || '品质分发待办读取失败'
      return
    }
    qualityDispatchRows.value = normalizeList(response.data)
  } catch (error) {
    qualityDispatchRows.value = []
    qualityDispatchError.value = error?.message || '品质分发待办读取失败'
  } finally {
    qualityDispatchLoading.value = false
  }
}

async function loadTodoPage() {
  await Promise.all([loadQualityDispatchTodos(), loadRoleQueue()])
}

async function sendPrompt(prompt) {
  inputText.value = prompt
  await sendMessage()
}

function applyOrderTraceQuery() {
  toast.showToast('当前角色暂未接入流程追踪')
}

function openSessionDrawer() {
  sessionDrawer.value?.open?.()
}

function closeSessionDrawer() {
  sessionDrawer.value?.close?.()
}

function loadLocalSessions() {
  readHistoryCache()
  syncSidebarSummaries()
}

async function syncSidebarSummaries() {
  await syncSharedHistory()
}

function saveLocalSession(item) {
  if (!item.sessionId || isQualityResidentSession(item)) return
  sharedUpsertSession(item)
}

function messageKey(message, index) {
  return firstText(message.id, message.messageId, `${message.role}-${index}`)
}

function widgetTitle(widget) {
  return displayValue(firstText(widget.title, widget.name, widget.label), '查询结果')
}

function widgetSubtitle(widget) {
  return firstText(widget.subtitle, widget.description, widget.summary)
}

function widgetBadge(widget) {
  return firstText(widget.badge, widget.status, widget.mode)
}

function widgetMessage(widget) {
  return firstText(widget.message, widget.content, widget.note)
}

function widgetStats(widget) {
  return normalizeList(widget.stats || widget.metrics)
}

function widgetSections(widget) {
  const sections = normalizeList(widget.sections)
  if (sections.length) return sections
  const rows = normalizeList(widget.rows || widget.items || widget.data)
  return rows.length ? [{ title: firstText(widget.tableTitle, '明细'), rows, columns: widget.columns }] : []
}

function widgetSectionTitle(section) {
  return displayValue(firstText(section.title, section.label, section.name), '明细')
}

function widgetRows(section) {
  return normalizeList(section.rows || section.items || section.data)
}

function widgetColumns(section) {
  const explicit = normalizeList(section.columns).map((column) => ({
    key: firstText(column.key, column.dataIndex, column.field, column.name),
    label: firstText(column.label, column.title, column.name)
  })).filter((column) => column.key)
  if (explicit.length) return explicit
  const sample = widgetRows(section)[0] || {}
  return Object.keys(sample).slice(0, 4).map((key) => ({ key, label: key }))
}

function widgetTableStyle(section) {
  const count = Math.max(widgetColumns(section).length, 1)
  return `min-width:${Math.max(count * 150, 520)}rpx;`
}

function widgetRowStyle(section) {
  return `grid-template-columns: repeat(${Math.max(widgetColumns(section).length, 1)}, minmax(130rpx, 1fr));`
}

function isChipSection(section) {
  return firstText(section.type, section.variant) === 'chips'
}

function widgetRowLabel(row) {
  return displayValue(firstText(row.label, row.name, row.title, row.value))
}

function sendWidgetChipQuery(row) {
  const label = widgetRowLabel(row)
  if (!label || label === '-') return
  inputText.value = label
  sendMessage()
}

function cellText(value) {
  if (value === undefined || value === null || value === '') return '-'
  if (typeof value === 'object') return firstText(value.label, value.name, value.title, JSON.stringify(value))
  return String(value)
}

function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${month}/${day} ${hour}:${minute}`
}

function formatRelativeTime(value) {
  if (!value) return ''
  const diff = Date.now() - new Date(value).getTime()
  if (!Number.isFinite(diff)) return ''
  const minute = Math.max(Math.floor(diff / 60000), 0)
  if (minute < 1) return '刚刚'
  if (minute < 60) return `${minute} 分钟`
  const hour = Math.floor(minute / 60)
  if (hour < 24) return `${hour} 小时`
  return `${Math.floor(hour / 24)} 天`
}

function isToday(value) {
  const date = new Date(value)
  const today = new Date()
  return date.getFullYear() === today.getFullYear() && date.getMonth() === today.getMonth() && date.getDate() === today.getDate()
}

function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'message-bottom'
    })
  })
}

async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:qualityUser'], ['quality_user'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  uni.$on('quality-inspection-updated', refreshAfterInspection)
  await openTodo()
  startPolling()
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') loadTodoPage()
  if (currentMode.value === 'chat' && sessionId.value) refreshCurrentSessionMessages()
  syncSidebarSummaries()
  notificationBell.value?.refresh?.()
  startPolling()
})
onHide(stopPolling)
onUnload(() => { stopPolling(); uni.$off('quality-inspection-updated', refreshAfterInspection) })
</script>

<style scoped>
.page { width: 100vw; height: calc(100vh - var(--window-top, 44px) - var(--window-bottom, 0px)); max-height: calc(100vh - var(--window-top, 44px) - var(--window-bottom, 0px)); min-height: 0; background: #f4f7fb; display: flex; flex-direction: column; overflow: hidden; color: #0f172a; }
.chat-head { position: relative; z-index: 30; flex: 0 0 auto; padding: 18rpx 24rpx; background: #fff; border-bottom: 1rpx solid #dbe4ef; display: flex; align-items: center; gap: 14rpx; box-shadow: 0 2rpx 8rpx rgba(15,23,42,.04); }
.chat-title-wrap { flex: 1; min-width: 0; }
.chat-title { display: block; font-size: 31rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chat-subtitle { display: block; margin-top: 4rpx; font-size: 22rpx; color: #64748b; }
.quality-reminder-trigger { position: relative; flex: 0 0 auto; width: 66rpx; height: 66rpx; min-height: 66rpx; margin: 0; padding: 0; border: 1rpx solid #bbf7d0; border-radius: 50%; background: #ecfdf5; display: flex; align-items: center; justify-content: center; overflow: visible; box-shadow: 0 8rpx 20rpx rgba(40,114,95,.12); }
.quality-reminder-trigger::after,.quality-reminder-clear::after,.quality-reminder-action::after { border: 0; }
.quality-reminder-badge { position: absolute; top: -10rpx; right: -10rpx; z-index: 2; min-width: 34rpx; height: 34rpx; padding: 0 8rpx; border: 3rpx solid #fff; border-radius: 999rpx; background: #dc2626; color: #fff; font-size: 18rpx; line-height: 28rpx; font-weight: 900; text-align: center; box-sizing: border-box; display: flex; align-items: center; justify-content: center; }
.quality-reminder-panel { width: 660rpx; max-width: calc(100vw - 32rpx); max-height: 78vh; border: 1rpx solid #dbe4ef; border-radius: 18rpx; background: #fff; overflow: hidden; box-shadow: 0 28rpx 70rpx rgba(15,23,42,.22); }
.quality-reminder-head { padding: 20rpx 22rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.quality-reminder-title { display: block; color: #0f172a; font-size: 28rpx; line-height: 1.25; font-weight: 900; }
.quality-reminder-count { display: block; margin-top: 4rpx; color: #64748b; font-size: 21rpx; }
.quality-reminder-clear { width: 58rpx; height: 58rpx; min-height: 58rpx; margin: 0; padding: 0; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #f8fafc; display: flex; align-items: center; justify-content: center; }
.quality-reminder-list { height: 62vh; max-height: 680rpx; padding: 0 22rpx; box-sizing: border-box; }
.quality-reminder-empty { margin: 32rpx 0; padding: 36rpx 20rpx; border: 1rpx dashed #cbd5e1; border-radius: 14rpx; color: #64748b; font-size: 23rpx; text-align: center; }
.quality-reminder-item { padding: 20rpx 0; border-bottom: 1rpx solid #e2e8f0; }
.quality-reminder-item:last-child { border-bottom: 0; }
.quality-reminder-item-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.quality-reminder-item-title { flex: 1; min-width: 0; color: #0f172a; font-size: 25rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.quality-reminder-time { flex: 0 0 auto; color: #64748b; font-size: 20rpx; line-height: 1.35; }
.quality-reminder-tag { display: inline-flex; max-width: 100%; margin-top: 10rpx; padding: 4rpx 12rpx; border: 1rpx solid #bbf7d0; border-radius: 999rpx; background: #f0fdf4; color: #28725f; font-size: 20rpx; line-height: 1.35; font-weight: 700; box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-reminder-desc { display: block; margin-top: 10rpx; color: #334155; font-size: 22rpx; line-height: 1.55; word-break: break-word; }
.quality-reminder-actions { margin-top: 14rpx; display: flex; flex-wrap: wrap; gap: 10rpx; }
.quality-reminder-action { min-height: 56rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #bfdbfe; border-radius: 10rpx; background: #eff6ff; color: #1d4ed8; font-size: 22rpx; line-height: 56rpx; font-weight: 800; }
.quality-reminder-action.warning { border-color: #fed7aa; background: #fff7ed; color: #c2410c; }
.icon-btn { width: 60rpx; height: 60rpx; min-height: 60rpx; margin: 0; padding: 0; border: 0; border-radius: 14rpx; background: #eff6ff; display: flex; align-items: center; justify-content: center; }
.menu-btn { background: transparent; }
.mode-tabs { position: relative; z-index: 29; flex: 0 0 auto; padding: 14rpx 20rpx; background: #eef3f9; border-bottom: 1rpx solid #dbe4ef; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10rpx; }
.mode-tab { min-width: 0; height: 70rpx; min-height: 70rpx; margin: 0; padding: 0 8rpx; border: 0; border-radius: 14rpx; background: transparent; display: flex; align-items: center; justify-content: center; gap: 8rpx; }
.mode-tab text { color: #334155; font-size: 24rpx; font-weight: 800; }
.mode-tab.active { background: #dde7f3; }
.content-scroll { flex: 1 1 0; height: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch; }
.content-inner { width: 100%; min-height: 100%; padding: 20rpx; box-sizing: border-box; overflow-x: hidden; }
.page-title-row,.task-card-head,.agent-actions { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; min-width: 0; }
.view-title { display: block; font-size: 38rpx; line-height: 1.25; font-weight: 900; }
.small-btn,.query-btn { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; display: flex; align-items: center; justify-content: center; gap: 8rpx; color: #334155; font-size: 22rpx; font-weight: 800; }
.todo-summary-card { margin-top: 18rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; overflow: hidden; }
.summary-head { padding: 18rpx 22rpx; border-bottom: 1rpx solid #e2e8f0; }
.summary-head text { display: block; color: #0f172a; font-size: 25rpx; font-weight: 900; }
.summary-head text:last-child { margin-top: 3rpx; color: #64748b; font-size: 21rpx; font-weight: 500; }
.summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); }
.summary-grid view { min-width: 0; padding: 22rpx; border-right: 1rpx solid #e2e8f0; }
.summary-grid view:last-child { border-right: 0; }
.summary-grid text { display: block; color: #64748b; font-size: 21rpx; }
.summary-grid text:last-child { margin-top: 6rpx; color: #0f172a; font-size: 34rpx; font-weight: 900; }
.state-card { margin-top: 18rpx; padding: 24rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; color: #64748b; font-size: 23rpx; }
.state-card.error { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.task-list { margin-top: 18rpx; display: grid; gap: 18rpx; }
.task-card,.order-panel,.composer-card { width: 100%; max-width: 100%; min-width: 0; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.05); box-sizing: border-box; overflow: hidden; }
.task-card { padding: 20rpx; }
.task-card-head { align-items: flex-start; }
.task-card-head > view { flex: 1 1 auto; min-width: 0; }
.tag-row { display: flex; gap: 8rpx; margin-bottom: 10rpx; flex-wrap: wrap; }
.tag { padding: 4rpx 12rpx; border-radius: 999rpx; font-size: 20rpx; font-weight: 900; }
.tag.warning,.tag.orange { border: 1rpx solid #fed7aa; color: #c2410c; background: #fff7ed; }
.task-title { display: block; max-width: 100%; color: #0f172a; font-size: 27rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.task-kind,.task-time { display: block; margin-top: 6rpx; color: #64748b; font-size: 21rpx; }
.task-time { flex: 0 1 150rpx; max-width: 150rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: right; }
.task-meta { margin-top: 18rpx; display: grid; grid-template-columns: 1fr; border-left: 1rpx solid #e2e8f0; }
.task-meta view { min-width: 0; padding: 8rpx 16rpx; border-bottom: 1rpx solid #e2e8f0; }
.task-meta view:last-child { border-bottom: 0; }
.task-meta text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.task-meta text:first-child { color: #64748b; font-size: 20rpx; }
.task-meta text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 22rpx; font-weight: 900; }
.quality-fold-row { margin-top: 18rpx; display: flex; justify-content: flex-end; }
.quality-fold-button { min-height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; color: #334155; display: flex; align-items: center; justify-content: center; gap: 8rpx; font-size: 22rpx; font-weight: 800; }
.detail-title { margin-top: 18rpx; display: flex; align-items: center; justify-content: space-between; color: #0f172a; font-size: 23rpx; font-weight: 900; }
.table-scroll { display: block; margin-top: 10rpx; width: 100%; max-width: 100%; overflow: hidden; }
.detail-table { width: 100%; max-width: 100%; min-width: 0; border: 1rpx solid #dbe4ef; border-radius: 12rpx; overflow: hidden; background: #fff; box-sizing: border-box; }
.detail-row { min-height: 58rpx; display: grid; grid-template-columns: 1.25fr 1.2fr .8fr .7fr; border-bottom: 1rpx solid #e2e8f0; }
.detail-row:last-child { border-bottom: 0; }
.detail-row text { min-width: 0; padding: 12rpx 10rpx; border-right: 1rpx solid #e2e8f0; color: #334155; font-size: 20rpx; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.detail-row text:last-child { border-right: 0; }
.detail-head { background: #f8fafc; }
.detail-head text { color: #64748b; font-weight: 900; }
.detail-empty { padding: 18rpx; color: #64748b; font-size: 22rpx; }
.agent-actions { margin-top: 18rpx; flex-wrap: wrap; }
.agent-actions > view { min-width: 0; }
.agent-actions text { display: block; }
.agent-actions view text:first-child { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.agent-actions view text:last-child { margin-top: 4rpx; color: #64748b; font-size: 20rpx; }
.primary-action { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 20rpx; border: 0; border-radius: 12rpx; background: #3f7568; color: #fff; display: flex; align-items: center; justify-content: center; gap: 8rpx; font-size: 23rpx; font-weight: 900; }
.primary-action[disabled] { opacity: .65; }
.order-search { height: 68rpx; min-height: 68rpx; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; display: flex; align-items: center; gap: 12rpx; box-sizing: border-box; }
.order-search input { flex: 1; min-width: 0; height: 64rpx; color: #0f172a; font-size: 23rpx; }
.query-btn { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }
.order-panel { margin-top: 14rpx; padding: 24rpx; }
.panel-title { display: block; color: #0f172a; font-size: 28rpx; font-weight: 900; }
.panel-subtitle { display: block; margin-top: 8rpx; color: #64748b; font-size: 22rpx; line-height: 1.45; }
.new-chat-home { max-width: 960rpx; margin: 36rpx auto 0; }
.new-chat-greeting { padding: 8rpx 0 6rpx; }
.new-chat-title { display: block; margin: 18rpx 0 34rpx; color: #0f172a; font-size: 42rpx; line-height: 1.25; font-weight: 900; text-align: center; }
.prompt-group { padding: 20rpx 0; border-bottom: 1rpx solid #e2e8f0; }
.prompt-group-title { display: block; color: #3b6ea8; font-size: 23rpx; line-height: 1.4; font-weight: 800; }
.prompt-list { margin-top: 14rpx; display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 12rpx; }
.prompt-chip { width: auto; max-width: 100%; min-height: 54rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #dbe4ef; border-radius: 999rpx; background: #f8fafc; color: #0f172a; font-size: 22rpx; line-height: 54rpx; font-weight: 500; box-sizing: border-box; }
.prompt-chip text { display: block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-dispatch-panel { margin-top: 18rpx; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; overflow: hidden; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.05); }
.panel-head { padding: 18rpx 22rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: flex-start; justify-content: space-between; gap: 16rpx; }
.panel-head > view { flex: 1; min-width: 0; }
.quality-dispatch-list { display: grid; gap: 16rpx; padding: 18rpx; background: #f8fafc; }
.quality-dispatch-card { width: 100%; margin: 0; padding: 18rpx; border: 1rpx solid #dbe4ef; border-left: 6rpx solid #0f172a; border-radius: 14rpx; background: #fff; text-align: left; box-sizing: border-box; }
.quality-dispatch-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; min-width: 0; }
.quality-dispatch-card-head > view { flex: 1; min-width: 0; }
.quality-dispatch-title { display: block; color: #0f172a; font-size: 28rpx; line-height: 1.35; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-dispatch-stage,.quality-dispatch-status { display: inline-flex; width: fit-content; max-width: 100%; margin-top: 6rpx; padding: 4rpx 12rpx; border-radius: 999rpx; background: #eef4ff; color: #1d4ed8; font-size: 20rpx; font-weight: 800; }
.quality-dispatch-status { flex: 0 0 auto; margin-top: 0; background: #0f172a; color: #fff; }
.quality-dispatch-content { display: block; margin-top: 14rpx; color: #0f172a; font-size: 23rpx; line-height: 1.55; word-break: break-word; }
.quality-dispatch-meta { margin-top: 16rpx; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10rpx; }
.quality-dispatch-meta view { min-width: 0; padding: 12rpx; border-radius: 10rpx; background: #f8fafc; }
.quality-dispatch-meta text { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quality-dispatch-meta text:first-child { color: #64748b; font-size: 20rpx; }
.quality-dispatch-meta text:last-child { margin-top: 6rpx; color: #0f172a; font-size: 22rpx; font-weight: 900; }
.quality-dispatch-timeline { margin-top: 16rpx; display: grid; grid-template-columns: 1fr; gap: 8rpx; }
.quality-dispatch-timeline view { min-width: 0; padding: 10rpx 12rpx; border-left: 6rpx solid #e2e8f0; background: #f8fafc; }
.quality-dispatch-timeline view.done { border-left-color: #16a34a; background: #f0fdf4; }
.quality-dispatch-timeline view.active { border-left-color: #2563eb; background: #eff6ff; }
.quality-dispatch-timeline text { display: block; color: #0f172a; font-size: 21rpx; font-weight: 800; }
.quality-dispatch-timeline text:last-child { margin-top: 2rpx; color: #64748b; font-size: 19rpx; font-weight: 500; }
.guide-card { margin-top: 18rpx; padding: 18rpx; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; display: flex; gap: 12rpx; color: #0f172a; font-size: 23rpx; line-height: 1.45; }
.composer-card { margin-top: 24rpx; padding: 18rpx 22rpx; min-height: 210rpx; border-radius: 28rpx; display: flex; align-items: flex-start; gap: 18rpx; }
.home-input { flex: 1; width: auto; min-width: 0; min-height: 102rpx; padding-top: 0; color: #334155; font-size: 28rpx; line-height: 1.45; }
.composer-card .round-send { align-self: flex-end; }
.round-send { flex: 0 0 auto; width: 64rpx; height: 64rpx; min-height: 64rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #111827; display: flex; align-items: center; justify-content: center; }
.hint-text { display: block; margin-top: 18rpx; color: #64748b; font-size: 21rpx; }
.message-row { display: flex; align-items: flex-start; margin-bottom: 26rpx; }
.message-row.is-user { flex-direction: row-reverse; }
.avatar { width: 62rpx; height: 62rpx; margin: 0 12rpx; border-radius: 50%; background: #3f7568; display: flex; align-items: center; justify-content: center; flex: 0 0 auto; }
.is-user .avatar { background: #2563eb; }
.avatar text { color: #fff; font-size: 22rpx; font-weight: 900; }
.bubble-wrap { max-width: 74%; min-width: 0; }
.is-user .bubble-wrap { display: flex; flex-direction: column; align-items: flex-end; }
.message-meta { display: flex; gap: 10rpx; margin-bottom: 8rpx; color: #64748b; font-size: 20rpx; }
.bubble { display: inline-block; max-width: 100%; padding: 18rpx 22rpx; border-radius: 18rpx; background: #fff; box-sizing: border-box; }
.is-user .bubble { background: #2563eb; }
.message-content { display: block; color: #334155; font-size: 26rpx; line-height: 1.6; word-break: break-word; }
.message-block { display: flex; align-items: flex-start; margin-top: 14rpx; }
.message-block:first-child { margin-top: 0; }
.message-block.is-paragraph { display: block; white-space: pre-wrap; }
.message-block.is-bullet { gap: 12rpx; }
.message-bullet-dot { flex: 0 0 auto; color: #0f172a; font-size: 25rpx; line-height: 1.6; font-weight: 800; }
.message-block-text { flex: 1; min-width: 0; white-space: pre-wrap; }
.message-part { color: #334155; font-size: 26rpx; line-height: 1.6; word-break: break-word; }
.message-part.is-strong { color: #0f172a; font-weight: 900; }
.is-user .message-content,
.is-user .message-part,
.is-user .message-part.is-strong,
.is-user .message-bullet-dot { color: #fff; }
.widget-stack { margin-top: 12rpx; display: grid; gap: 10rpx; }
.ai-result-card { width: 100%; min-width: 0; padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; box-sizing: border-box; box-shadow: 0 8rpx 18rpx rgba(15,23,42,.04); }
.ai-result-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.ai-result-head > view { flex: 1; min-width: 0; }
.ai-result-title { display: block; color: #0f172a; font-size: 23rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.ai-result-subtitle,.ai-result-message { display: block; margin-top: 4rpx; color: #64748b; font-size: 20rpx; line-height: 1.4; word-break: break-word; }
.ai-result-badge { flex: 0 0 auto; padding: 4rpx 12rpx; border-radius: 999rpx; border: 1rpx solid #bfdbfe; background: #eff6ff; color: #1d4ed8; font-size: 19rpx; font-weight: 900; }
.ai-result-stats { margin-top: 12rpx; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8rpx; }
.ai-result-stats view { min-width: 0; padding: 12rpx; border: 1rpx solid #e2e8f0; border-radius: 10rpx; background: #f8fafc; }
.ai-result-stats text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ai-result-stats text:first-child { color: #0f172a; font-size: 27rpx; font-weight: 900; }
.ai-result-stats text:last-child { margin-top: 3rpx; color: #64748b; font-size: 19rpx; }
.ai-result-section { margin-top: 12rpx; }
.ai-result-section-head { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; margin-bottom: 8rpx; }
.ai-result-section-head text:first-child { color: #0f172a; font-size: 22rpx; font-weight: 900; }
.ai-result-section-head text:last-child { color: #64748b; font-size: 20rpx; }
.chip-list { display: flex; flex-wrap: wrap; gap: 10rpx; }
.chip-item { width: auto; min-height: 54rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; color: #1d4ed8; font-size: 21rpx; font-weight: 800; }
.widget-table-scroll { width: 100%; max-width: 100%; overflow: hidden; }
.widget-table { min-width: 100%; border: 1rpx solid #e2e8f0; border-radius: 10rpx; overflow: hidden; background: #fff; box-sizing: border-box; }
.widget-row { display: grid; min-height: 56rpx; border-bottom: 1rpx solid #e2e8f0; }
.widget-row:last-child { border-bottom: 0; }
.widget-row text { min-width: 0; padding: 11rpx 10rpx; border-right: 1rpx solid #e2e8f0; color: #334155; font-size: 20rpx; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.widget-row text:last-child { border-right: 0; }
.widget-head { background: #f8fafc; }
.widget-head text { color: #64748b; font-weight: 900; }
.typing-bubble { min-width: 104rpx; }
.typing-dots { height: 18rpx; display: flex; align-items: center; gap: 8rpx; }
.typing-dots view { width: 10rpx; height: 10rpx; border-radius: 50%; background: #94a3b8; animation: typingPulse 1.2s ease-in-out infinite; }
.typing-dots view:nth-child(2) { animation-delay: .16s; }
.typing-dots view:nth-child(3) { animation-delay: .32s; }
@keyframes typingPulse { 0%,80%,100% { opacity: .35; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-5rpx); } }
.chat-page { padding-bottom: calc(104rpx + env(safe-area-inset-bottom)); box-sizing: border-box; }
.bottom-anchor { height: 24rpx; }
.input-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 40; display: flex; align-items: flex-end; gap: 18rpx; padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #f8fafc; box-sizing: border-box; box-shadow: 0 -8rpx 24rpx rgba(15,23,42,.06); }
.textbox { flex: 1; min-width: 0; min-height: 40px; max-height: 220px; padding: 10rpx 16rpx; border-radius: 18rpx; background: #fff; box-sizing: border-box; overflow-y: auto; }
.message-input { width: 100%; height: 24px; min-height: 24px; padding: 0; border: 0; background: transparent; font-size: 27rpx; line-height: 24px; color: #0f172a; }
.message-input-placeholder { color: #94a3b8; font-size: 27rpx; }
.send-btn { flex: 0 0 auto; width: 132rpx; height: 40px; min-height: 40px; margin: 0; padding: 0; border: 0; border-radius: 16rpx; background: #2563eb; color: #fff; font-size: 27rpx; font-weight: 900; }
.send-btn[disabled],.round-send[disabled] { background: #e5e7eb; color: #94a3b8; opacity: 1; }
.session-drawer { width: 560rpx; max-width: 82vw; height: 100vh; padding: 24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background: #f8fafc; box-sizing: border-box; display: flex; flex-direction: column; }
.drawer-head { flex: 0 0 auto; display: flex; align-items: center; justify-content: space-between; padding-bottom: 18rpx; border-bottom: 1rpx solid #e2e8f0; }
.drawer-title { font-size: 30rpx; font-weight: 900; color: #0f172a; }
.drawer-nav { flex: 0 0 auto; padding: 18rpx 0; border-bottom: 1rpx solid #e2e8f0; }
.drawer-link { width: 100%; height: 72rpx; min-height: 72rpx; margin: 0 0 10rpx; padding: 0 18rpx; border: 0; border-radius: 14rpx; background: transparent; display: flex; align-items: center; justify-content: flex-start; }
.drawer-link.active { background: #dde7f3; }
.drawer-link text { margin-left: 12rpx; font-size: 25rpx; font-weight: 800; color: #334155; }
.drawer-section { flex: 1; min-height: 0; padding-top: 18rpx; overflow: auto; }
.drawer-section-title { display: flex; align-items: center; padding: 0 14rpx 12rpx; }
.drawer-section-title text { margin-left: 10rpx; color: #64748b; font-size: 24rpx; font-weight: 900; }
.session-empty { padding: 24rpx 14rpx; color: #94a3b8; font-size: 23rpx; }
.session-group { margin-bottom: 18rpx; }
.session-group-label { display: block; padding: 8rpx 14rpx; color: #94a3b8; font-size: 21rpx; }
.session-item { min-height: 72rpx; padding: 12rpx 10rpx 12rpx 18rpx; border-radius: 14rpx; display: flex; align-items: center; background: transparent; }
.session-item.active { background: #eaf2ff; }
.session-item-main { flex: 1; min-width: 0; }
.session-title { display: block; color: #0f172a; font-size: 25rpx; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.session-time { display: block; margin-top: 4rpx; color: #94a3b8; font-size: 21rpx; }
.session-delete { flex: 0 0 auto; width: 54rpx; height: 54rpx; min-height: 54rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; display: flex; align-items: center; justify-content: center; }
button::after { border: 0; }
@media screen and (max-width: 480px) {
  .summary-grid { grid-template-columns: 1fr; }
  .summary-grid view { border-right: 0; border-bottom: 1rpx solid #e2e8f0; }
  .summary-grid view:last-child { border-bottom: 0; }
  .bubble-wrap { max-width: calc(100% - 88rpx); }
}
</style>
