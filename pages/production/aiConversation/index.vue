<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">排产人员AI对话</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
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

    <scroll-view class="content-scroll" scroll-y :show-scrollbar="false" :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="content-inner">
        <view v-if="currentMode === 'todo'" class="todo-page">
          <view class="page-title-row">
            <text class="view-title">排产人员待办事项</text>
            <button class="small-btn" :disabled="roleQueueLoading" @click="loadRoleQueue">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view class="agent-task-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">当前待办任务</text>
                <text class="panel-subtitle">{{ roleQueueItems.length ? `${roleQueueItems.length} 项需要处理` : '没有需要处理的任务卡' }}</text>
              </view>
              <button class="small-btn" :disabled="roleQueueLoading" @click="loadRoleQueue">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
            <view v-else-if="roleQueueLoading && !roleQueueItems.length" class="state-card">正在读取待办...</view>
            <view v-else-if="!roleQueueItems.length" class="agent-empty-card">
              <uni-icons type="list" size="19" color="#64748b" />
              <view>
                <text>暂无待办任务</text>
                <text>当前没有需要处理的排产任务，排产提醒请查看右上角铃铛。</text>
              </view>
            </view>

            <view v-else class="task-list">
              <view v-for="task in roleQueueItems" :key="taskKey(task)" class="task-card">
                <view class="task-card-head">
                  <view>
                    <view class="tag-row">
                      <text class="tag warning">{{ taskStageText(task) }}</text>
                      <text class="tag blue">排产任务</text>
                    </view>
                    <text class="task-kind">{{ firstText(task.typeName, task.type_name, task.kind, '排产任务') }}</text>
                    <text class="task-title">{{ taskTitle(task) }}</text>
                  </view>
                  <text class="task-time">{{ formatTime(firstText(task.updatedAt, task.updated_at, task.createdAt, task.created_at)) }}</text>
                </view>
                <view class="task-meta">
                  <view v-for="meta in taskMeta(task)" :key="meta.label">
                    <text>{{ meta.label }}</text>
                    <text>{{ meta.value }}</text>
                  </view>
                </view>
                <view class="task-note">
                  <text>{{ firstText(task.summary, task.description, task.note, '等待排产人员处理。') }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="orderQueryDraft" confirm-type="search" placeholder="查询工单、模号、零件、工序、设备" @confirm="applyOrderQuery" />
            <button class="query-btn" :disabled="orderLoading" @click="applyOrderQuery">查询</button>
          </view>

          <view class="order-panel">
            <view class="order-panel-head">
              <view>
                <text class="panel-title">排产工单中心</text>
                <text class="panel-subtitle">按排产人员身份读取 ERP 已排产工单和工序明细。</text>
              </view>
              <button class="icon-refresh" :disabled="orderLoading" @click="loadProductionOrders">
                <uni-icons type="refreshempty" size="15" color="#334155" />
              </button>
            </view>

            <view class="metrics-grid">
              <view><text>排产明细</text><text>{{ orderMetrics.details }}</text></view>
              <view><text>工单数</text><text>{{ orderMetrics.workOrders }}</text></view>
              <view><text>工序明细</text><text>{{ orderMetrics.operations }}</text></view>
              <view><text>设备数</text><text>{{ orderMetrics.devices }}</text></view>
              <view><text>可撤销</text><text>{{ orderMetrics.cancelable }}</text></view>
            </view>

            <view v-if="orderError" class="state-card error">{{ orderError }}</view>
            <view v-else-if="orderLoading && !orderRows.length" class="state-card">正在加载排产工单...</view>
            <scroll-view v-else class="table-scroll" scroll-x>
              <view class="schedule-table">
                <view class="schedule-row schedule-head">
                  <text>工单</text>
                  <text>模号 / 零件</text>
                  <text>工序</text>
                  <text>设备</text>
                  <text>计划时间</text>
                  <text>状态</text>
                </view>
                <view v-if="!orderRows.length" class="schedule-empty">暂无已排产工单。</view>
                <view v-for="row in orderRows" :key="orderRowKey(row)" class="schedule-row">
                  <text>{{ displayValue(firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order)) }}</text>
                  <text>{{ displayValue(firstText(row.moldNo, row.mold_no, row.mold, row.partName, row.part_name, row.item)) }}</text>
                  <text>{{ displayValue(firstText(row.operationName, row.operation_name, row.processName, row.process_name, row.operation)) }}</text>
                  <text>{{ displayValue(firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)) }}</text>
                  <text>{{ displayValue(firstText(row.planTime, row.plan_time, row.startTime, row.start_time, row.scheduleTime, row.schedule_time)) }}</text>
                  <text>{{ displayValue(firstText(row.statusLabel, row.status_label, row.status, row.schedulingStatus, row.scheduling_status)) }}</text>
                </view>
              </view>
            </scroll-view>
          </view>
        </view>

        <view v-else class="chat-page">
          <view v-if="!messages.length && !loading" class="new-chat-home">
            <view class="new-chat-title-wrap">
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <view class="suggestion-row">
                <button v-for="item in suggestions" :key="item" class="suggestion-chip" @click="useSuggestion(item)">{{ item }}</button>
              </view>
            </view>
            <view class="composer-card">
              <view class="quick-action-row">
                <button class="quick-action-btn" @click="goPage('/pages/scheduling/planning/order/index')">
                  <uni-icons type="search" size="15" color="#334155" />
                  <text>选择工单/设备</text>
                </button>
                <button class="quick-action-btn" @click="goPage('/pages/scheduling/planning/gantt/index')">
                  <uni-icons type="list" size="15" color="#334155" />
                  <text>查看甘特图</text>
                </button>
                <button class="quick-action-btn" @click="goPage('/pages/scheduling/planning/machine/index')">
                  <uni-icons type="monitor" size="15" color="#334155" />
                  <text>查看机台排程</text>
                </button>
                <button class="quick-action-btn" @click="goPage('/pages/scheduling/planning/preplan/index')">
                  <uni-icons type="more-filled" size="15" color="#334155" />
                  <text>排产工具</text>
                </button>
              </view>
              <textarea v-model="inputText" class="home-input" auto-height placeholder="可直接上传模具 ZIP 或核算清单，导入/预览结果会在会话卡片里显示，也可以输入排产侧问题..." />
              <view v-if="selectedFile" class="file-chip">
                <uni-icons type="paperclip" size="16" color="#64748b" />
                <text>{{ selectedFile.name }}</text>
                <button @click="selectedFile = null"><uni-icons type="closeempty" size="16" color="#64748b" /></button>
              </view>
              <view class="composer-footer">
                <view class="sheet-toggle">
                  <button :class="uploadType === 'moldZip' ? 'active' : ''" @click="uploadType = 'moldZip'">模具 ZIP</button>
                  <button :class="uploadType === 'costSheet' ? 'active' : ''" @click="uploadType = 'costSheet'">核算清单</button>
                </view>
                <button class="attach-btn" @click="chooseFile"><uni-icons type="paperclip" size="19" color="#334155" /></button>
                <button class="round-send" :disabled="!canSend" @click="sendMessage">
                  <uni-icons type="arrow-up" size="19" color="#ffffff" />
                </button>
              </view>
            </view>
            <text class="hint-text">AI 可能会出错，请核实重要信息。</text>
          </view>

          <view v-if="loading && !messages.length" class="state-card">加载会话中...</view>
          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
            <view class="avatar"><text>{{ message.role === 'user' ? '我' : 'AI' }}</text></view>
            <view class="bubble-wrap">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '排产人员' : '排产助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view class="bubble">
                <text v-if="message.content" class="message-content">{{ message.content }}</text>
                <view v-if="message.costSheetPreplanResult" class="cost-sheet-preplan-card">
                  <view class="cost-sheet-preplan-head">
                    <view class="cost-sheet-preplan-icon">
                      <uni-icons type="list" size="17" color="#2f7a68" />
                    </view>
                    <view>
                      <text>{{ costSheetPreplanFileName(message.costSheetPreplanResult) }}</text>
                      <text>核算清单自动预排产结果</text>
                    </view>
                  </view>
                  <view class="cost-sheet-stat-grid">
                    <view v-for="stat in costSheetPreplanStats(message.costSheetPreplanResult)" :key="stat.label">
                      <text>{{ stat.value }}</text>
                      <text>{{ stat.label }}</text>
                    </view>
                  </view>
                  <view class="cost-sheet-section-list">
                    <view v-for="section in costSheetPreplanSections(message.costSheetPreplanResult)" :key="section.title" class="cost-sheet-section">
                      <view class="cost-sheet-section-head">
                        <text>{{ section.title }}</text>
                        <view>
                          <text>{{ section.count }} 个</text>
                          <text v-if="section.hint">{{ section.hint }}</text>
                        </view>
                      </view>
                      <view v-if="section.rows.length" class="cost-sheet-row-list">
                        <view v-for="(row, rowIndex) in section.rows.slice(0, 3)" :key="`${section.title}-${rowIndex}`" class="cost-sheet-row">
                          <text>{{ costSheetPreplanRowTitle(row) }}</text>
                          <text>{{ costSheetPreplanRowDesc(row, section.variant) }}</text>
                        </view>
                      </view>
                    </view>
                  </view>
                </view>
                <view v-if="message.widgets.length" class="widget-stack">
                  <view v-for="(widget, widgetIndex) in message.widgets" :key="`${messageKey(message, index)}-${widgetIndex}`" class="ai-result-card">
                    <view class="ai-result-head">
                      <view>
                        <text class="ai-result-title">{{ widgetTitle(widget) }}</text>
                        <text v-if="widgetSubtitle(widget)" class="ai-result-subtitle">{{ widgetSubtitle(widget) }}</text>
                      </view>
                      <text v-if="widgetBadge(widget)" class="ai-result-badge">{{ widgetBadge(widget) }}</text>
                    </view>
                    <text v-if="widgetMessage(widget)" class="ai-result-message">{{ widgetMessage(widget) }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
          <view v-if="sending && messages.length" class="message-row is-assistant">
            <view class="avatar"><text>AI</text></view>
            <view class="bubble-wrap">
              <view class="message-meta"><text>排产助手</text><text>正在思考</text></view>
              <view class="bubble typing-bubble"><view class="typing-dots"><view /><view /><view /></view></view>
            </view>
          </view>
          <view id="message-bottom" class="bottom-anchor" />
        </view>
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat' && messages.length" class="input-bar">
      <view class="textbox">
        <textarea v-model="inputText" class="message-input" auto-height placeholder="输入排产人员相关问题..." />
      </view>
      <button class="send-btn" :disabled="!canSend" @click="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">排产人员</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="modeClass('todo', 'drawer-link')" @click="openTodo"><uni-icons type="checkbox" size="17" color="#334155" /><text>待办事项</text></button>
          <button :class="modeClass('orderCenter', 'drawer-link')" @click="openOrderCenter"><uni-icons type="list" size="17" color="#334155" /><text>订单中心</text></button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat"><uni-icons type="plusempty" size="17" color="#334155" /><text>新对话</text></button>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title"><uni-icons type="chatbubble" size="17" color="#64748b" /><text>历史记录</text></view>
          <view v-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-title">{{ group.label }}</text>
            <view v-for="item in group.items" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
              <view class="session-item-main">
                <text class="session-title">{{ item.title || '排产人员对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)"><uni-icons type="trash" size="16" color="#94a3b8" /></button>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { productionPlannerAiConversationApi } from '../../../api/production/plannerAiConversation'
import { orderSchedulingApi } from '../../../api/scheduling/orderScheduling'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const currentMode = ref('todo')
const sessionId = ref('')
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const sessionDrawer = ref(null)
const localSessions = ref([])
const roleQueueSummary = ref(null)
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const orderRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderQueryDraft = ref('')
const orderQuery = ref('')
const selectedFile = ref(null)
const uploadType = ref('moldZip')
const LOCAL_SESSIONS_KEY = 'production_planner_ai_sessions'

const suggestions = [
  '查看今天需要排产的急单',
  '给 WO202607080001 做预排产',
  '查询 M250238-P4 的工序进度',
  '查看成品未发货项目',
  '生成可排产工单建议',
  '打开产能占位分析'
]

const canSend = computed(() => Boolean(inputText.value.trim() || selectedFile.value) && !sending.value)
const roleQueueItems = computed(() => normalizeList(roleQueueSummary.value?.items || roleQueueSummary.value?.tasks || roleQueueSummary.value?.queue || roleQueueSummary.value))
const groupedLocalSessions = computed(() => {
  const groups = []
  localSessions.value.forEach((item) => {
    const label = sessionGroupLabel(item.updatedAt)
    let group = groups.find((entry) => entry.label === label)
    if (!group) {
      group = { label, items: [] }
      groups.push(group)
    }
    group.items.push(item)
  })
  return groups
})
const orderMetrics = computed(() => {
  const operations = orderRows.value.reduce((sum, row) => sum + normalizeList(row.operations || row.operationList || row.operation_list).length, 0)
  const devices = new Set(orderRows.value.map((row) => firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)).filter(Boolean)).size
  const cancelable = orderRows.value.filter((row) => ['scheduled', '已排产', '可撤销'].includes(firstText(row.status, row.statusLabel, row.status_label))).length
  return {
    details: orderRows.value.length,
    workOrders: new Set(orderRows.value.map((row) => firstText(row.workOrder, row.work_order, row.orderNo, row.order_no, row.order)).filter(Boolean)).size || orderRows.value.length,
    operations,
    devices,
    cancelable
  }
})

function modeClass(mode, base = 'mode-tab') {
  return currentMode.value === mode ? `${base} active` : base
}
function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  if (Array.isArray(value?.orders)) return value.orders
  if (Array.isArray(value?.operations)) return value.operations
  return []
}
function firstText(...values) {
  for (const value of values) {
    if (value === undefined || value === null) continue
    const text = String(value).trim()
    if (text) return text
  }
  return ''
}
function displayValue(value, fallback = '-') {
  const text = firstText(value)
  return text || fallback
}
function numberValue(value, fallback = 0) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}
function extractState(response = {}) {
  return response.state || response.data?.state || response.data || {}
}
function normalizeMessage(raw = {}) {
  const role = raw.role || raw.sender || raw.messageRole || 'assistant'
  const sourceWidgets = normalizeList(raw.widgets || raw.messageWidgets || raw.message_widgets || raw.dataWidgets || raw.data_widgets)
  const costSheetPreplanResult = sourceWidgets.map(costSheetPreplanResultDataFromWidget).find(Boolean) || null
  const costSheetPreplanProgress = sourceWidgets.map(costSheetPreplanProgressDataFromWidget).find(Boolean) || null
  const widgets = sourceWidgets.filter((widget) => !costSheetPreplanResultDataFromWidget(widget) && !costSheetPreplanProgressDataFromWidget(widget))
  return {
    ...raw,
    role,
    content: firstText(raw.content, raw.text, raw.displayContent),
    createdAt: raw.createdAt || raw.created_at || raw.timestamp || new Date().toISOString(),
    widgets,
    costSheetPreplanResult,
    costSheetPreplanProgress
  }
}
function messageHasDisplayContent(message) {
  return Boolean(message.content || message.widgets.length || message.costSheetPreplanResult || message.costSheetPreplanProgress)
}
function applySessionState(state = {}) {
  messages.value = normalizeList(state.messages).map(normalizeMessage).filter(messageHasDisplayContent)
  sessionId.value = firstText(state.id, state.sessionId, state.session_id, sessionId.value)
  saveLocalSession({
    sessionId: sessionId.value,
    title: firstText(state.title, messages.value[0]?.content, '排产人员对话'),
    updatedAt: firstText(state.updatedAt, state.updated_at, new Date().toISOString())
  })
  scrollToBottom()
}
async function ensureSession(title = '排产人员对话') {
  if (sessionId.value) return sessionId.value
  const res = await productionPlannerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '创建对话失败')
  const state = extractState(res)
  sessionId.value = firstText(state.id, state.sessionId, state.session_id, res.data?.id, res.data?.sessionId, res.data?.session_id)
  if (!sessionId.value) throw new Error('创建对话失败')
  saveLocalSession({ sessionId: sessionId.value, title, updatedAt: new Date().toISOString() })
  return sessionId.value
}
async function sendMessage() {
  const content = inputText.value.trim()
  const file = selectedFile.value
  if ((!content && !file) || sending.value) return
  inputText.value = ''
  selectedFile.value = null
  currentMode.value = 'chat'
  const userText = file ? `${uploadType.value === 'moldZip' ? '模具 ZIP' : '核算清单'}：${file.name}${content ? `\n${content}` : ''}` : content
  messages.value = [...messages.value, normalizeMessage({ role: 'user', content: userText, createdAt: new Date().toISOString() })]
  const assistantCountBefore = messages.value.filter((message) => message.role === 'assistant').length
  sending.value = true
  scrollToBottom()
  try {
    await ensureSession(content.slice(0, 30) || userText.slice(0, 30) || '排产人员对话')
    if (file && uploadType.value === 'moldZip') {
      const uploadRes = await productionPlannerAiConversationApi.importMoldZip(sessionId.value, file.path || file.tempFilePath)
      if (uploadRes.code !== API_CODE_SUCCESS) throw new Error(uploadRes.message || '模具 ZIP 上传失败')
    } else if (file) {
      const uploadRes = await productionPlannerAiConversationApi.previewCostSheet(sessionId.value, file.path || file.tempFilePath)
      if (uploadRes.code !== API_CODE_SUCCESS) throw new Error(uploadRes.message || '核算清单上传失败')
    }
    if (content) {
      const res = await productionPlannerAiConversationApi.sendMessage(sessionId.value, content)
      if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '发送失败')
    }
    const refreshed = await refreshCurrentSessionMessages(assistantCountBefore)
    if (!refreshed && file) {
      messages.value = [...messages.value, normalizeMessage({ role: 'assistant', content: '文件已上传，正在导入/预览排产结果；请稍后在会话卡片中查看。', createdAt: new Date().toISOString() })]
    }
    syncSidebarSummaries()
  } catch (error) {
    toast.error(error?.message || '发送失败')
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
    const res = await productionPlannerAiConversationApi.getSession(sessionId.value)
    if (res.code !== API_CODE_SUCCESS) continue
    const state = extractState(res)
    if (!normalizeList(state.messages).length) continue
    applySessionState(state)
    if (messages.value.filter((message) => message.role === 'assistant').length > minAssistantCount) return true
  }
  return false
}
function useSuggestion(text) {
  inputText.value = text
  sendMessage()
}
function chooseFile() {
  const choose = uni.chooseMessageFile || uni.chooseFile
  if (!choose) {
    toast.error('当前端不支持选择文件')
    return
  }
  choose({ count: 1, type: 'file', success: (res) => { selectedFile.value = res.tempFiles?.[0] || null } })
}
function goPage(url) {
  uni.navigateTo({ url })
}
async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const [summaryRes, taskRes] = await Promise.all([
      productionPlannerAiConversationApi.getRoleQueueSummary(),
      productionPlannerAiConversationApi.listAgentTasks({ roleContextKey: 'production_planner', role_context_key: 'production_planner' })
    ])
    if (summaryRes.code === API_CODE_SUCCESS && normalizeList(summaryRes.data).length) {
      roleQueueSummary.value = summaryRes.data
    } else if (taskRes.code === API_CODE_SUCCESS) {
      roleQueueSummary.value = taskRes.data
    } else {
      roleQueueSummary.value = []
    }
  } catch (error) {
    roleQueueError.value = error?.message || '排产待办读取失败'
  } finally {
    roleQueueLoading.value = false
  }
}
async function loadProductionOrders() {
  orderLoading.value = true
  orderError.value = ''
  try {
    const aiRes = await productionPlannerAiConversationApi.listProductionOrders({ keyword: orderQuery.value || null })
    let rows = aiRes.code === API_CODE_SUCCESS ? normalizeList(aiRes.data) : []
    if (!rows.length) {
      const fallback = await orderSchedulingApi.orders({ search: orderQuery.value || null, keyword: orderQuery.value || null })
      if (fallback.code === API_CODE_SUCCESS) {
        const data = fallback.data || {}
        rows = normalizeList(data.orders || data.rows || data.items || data)
      }
    }
    orderRows.value = rows
  } catch (error) {
    orderError.value = error?.message || '排产工单中心读取失败'
  } finally {
    orderLoading.value = false
  }
}
function applyOrderQuery() {
  orderQuery.value = orderQueryDraft.value.trim()
  loadProductionOrders()
}
async function openTodo() {
  currentMode.value = 'todo'
  closeSessionDrawer()
  await loadRoleQueue()
}
async function openOrderCenter() {
  currentMode.value = 'orderCenter'
  closeSessionDrawer()
  await loadProductionOrders()
}
function startNewChat() {
  currentMode.value = 'chat'
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  selectedFile.value = null
  closeSessionDrawer()
}
async function openHistorySession(item) {
  currentMode.value = 'chat'
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await productionPlannerAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载会话失败')
    applySessionState(extractState(res))
  } catch (error) {
    toast.error(error?.message || '加载会话失败')
  } finally {
    loading.value = false
  }
}
async function deleteHistorySession(item) {
  const res = await productionPlannerAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS) return toast.error(res.message || '删除失败')
  localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function openSessionDrawer() {
  sessionDrawer.value?.open?.()
}
function closeSessionDrawer() {
  sessionDrawer.value?.close?.()
}
function loadLocalSessions() {
  const stored = uni.getStorageSync(LOCAL_SESSIONS_KEY)
  localSessions.value = Array.isArray(stored) ? stored.map(normalizeSessionSummary).filter((item) => item.sessionId && !isResidentSessionSummary(item)) : []
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
  syncSidebarSummaries()
}
async function syncSidebarSummaries() {
  const res = await productionPlannerAiConversationApi.listSidebarSummaries()
  if (res.code !== API_CODE_SUCCESS) return
  const remote = normalizeList(res.data).map(normalizeSessionSummary).filter((item) => item.sessionId && !isResidentSessionSummary(item))
  localSessions.value = remote.length ? remote : []
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function saveLocalSession(item) {
  const normalized = normalizeSessionSummary(item)
  if (!normalized.sessionId || isResidentSessionSummary(normalized)) return
  localSessions.value = [normalized, ...localSessions.value.filter((session) => session.sessionId !== normalized.sessionId && !isResidentSessionSummary(session))].slice(0, 30)
  uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value)
}
function normalizeSessionSummary(item = {}) {
  const title = firstText(item.title, item.summary, item.preview, item.lastMessage, item.last_message, item.name, '排产人员对话')
  return {
    sessionId: firstText(item.sessionId, item.session_id, item.id, item.conversationId, item.conversation_id),
    title: title.length > 18 ? `${title.slice(0, 18)}...` : title,
    updatedAt: firstText(item.updatedAt, item.updated_at, item.lastMessageAt, item.last_message_at, item.createdAt, item.created_at, new Date().toISOString()),
    roleContextKey: firstText(item.roleContextKey, item.role_context_key, item.roleResident, item.role_resident)
  }
}
function isResidentSessionSummary(item = {}) {
  const title = firstText(item.title, item.name)
  const roleKey = firstText(item.roleContextKey, item.role_context_key, item.roleResident, item.role_resident)
  return title.includes('常驻会话') || roleKey === 'production_planner_resident'
}
function taskKey(task) {
  return firstText(task.id, task.taskId, task.task_id, task.businessId, task.business_id, JSON.stringify(task))
}
function taskTitle(task) {
  return displayValue(firstText(task.title, task.name, task.businessNo, task.business_no, task.workOrder, task.work_order, task.moldNo, task.mold_no), '排产待办')
}
function taskStageText(task) {
  return displayValue(firstText(task.statusLabel, task.status_label, task.stageName, task.stage_name, task.status), '待处理')
}
function taskMeta(task) {
  return [
    { label: '工单', value: displayValue(firstText(task.workOrder, task.work_order, task.orderNo, task.order_no)) },
    { label: '模号/零件', value: displayValue(firstText(task.moldNo, task.mold_no, task.partName, task.part_name, task.item)) },
    { label: '工序/设备', value: displayValue(firstText(task.operationName, task.operation_name, task.processName, task.process_name, task.machineName, task.machine_name)) }
  ]
}
function orderRowKey(row) {
  return firstText(row.id, row.workOrder, row.work_order, row.orderNo, row.order_no, row.item, JSON.stringify(row))
}
function messageKey(message, index) {
  return firstText(message.id, message.messageId, `${message.role}-${index}`)
}
function widgetTitle(widget) {
  return displayValue(firstText(widget.title, widget.name, widget.label), '排产结果')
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
function record(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null
}
function costSheetPreplanResultDataFromWidget(widget) {
  const source = record(widget)
  if (!source || firstText(source.type) !== 'production_cost_sheet_preplan_result') return null
  return record(source.data) || source
}
function costSheetPreplanProgressDataFromWidget(widget) {
  const source = record(widget)
  if (!source || firstText(source.type) !== 'production_cost_sheet_preplan_progress') return null
  return record(source.data) || source
}
function costSheetPreplanSummary(result = {}) {
  return record(result.summary) || {}
}
function costSheetCount(summary, ...keys) {
  for (const key of keys) {
    const number = numberValue(summary?.[key], NaN)
    if (Number.isFinite(number)) return number
  }
  return 0
}
function costSheetPreplanFileName(result = {}) {
  return displayValue(firstText(result.fileName, result.file_name, result.name), '核算清单')
}
function costSheetPreplanStats(result = {}) {
  const summary = costSheetPreplanSummary(result)
  const generated = normalizeList(result.generatedPreplans || result.generated_preplans)
  const formalResult = record(result.formalResult || result.formal_result) || {}
  const retained = normalizeList(result.retainedPreplans || result.retained_preplans).length
    ? normalizeList(result.retainedPreplans || result.retained_preplans)
    : normalizeList(formalResult.retainedDetails || formalResult.retained_details)
  const approvalRows = costSheetApprovalRows(result)
  const suggestedApprovalRows = approvalRows.filter((row) => normalizeList(row.outsourceItems || row.outsource_items).length > 0)
  return [
    { label: '识别', value: costSheetCount(summary, 'totalRows', 'total_rows') },
    { label: '命中', value: costSheetCount(summary, 'matchedPartCount', 'matched_part_count') },
    { label: '预排产', value: costSheetCount(summary, 'generatedPreplanCount', 'generated_preplan_count') || generated.length },
    { label: '正式排程', value: costSheetCount(summary, 'formalScheduleCount', 'formal_schedule_count') },
    { label: '保留预排', value: costSheetCount(summary, 'retainedPreplanCount', 'retained_preplan_count') || retained.length },
    { label: '待确认', value: costSheetCount(summary, 'outsourceApprovalCount', 'outsource_approval_count') || approvalRows.length },
    { label: '委外建议', value: suggestedApprovalRows.length },
    { label: '跳过', value: costSheetCount(summary, 'skippedCount', 'skipped_count') || normalizeList(result.skippedDetails || result.skipped_details).length }
  ]
}
function costSheetApprovalRows(result = {}) {
  const generated = normalizeList(result.generatedPreplans || result.generated_preplans)
  const formalResult = record(result.formalResult || result.formal_result) || {}
  const retained = normalizeList(result.retainedPreplans || result.retained_preplans).length
    ? normalizeList(result.retainedPreplans || result.retained_preplans)
    : normalizeList(formalResult.retainedDetails || formalResult.retained_details)
  const approvals = normalizeList(result.outsourceApprovals || result.outsource_approvals)
  if (approvals.length) return approvals
  if (retained.length) return retained
  return generated
}
function costSheetPreplanSections(result = {}) {
  const formalResult = record(result.formalResult || result.formal_result) || {}
  const generated = normalizeList(result.generatedPreplans || result.generated_preplans)
  const retained = normalizeList(result.retainedPreplans || result.retained_preplans).length
    ? normalizeList(result.retainedPreplans || result.retained_preplans)
    : normalizeList(formalResult.retainedDetails || formalResult.retained_details)
  const approvals = costSheetApprovalRows(result)
  const skipped = normalizeList(result.skippedDetails || result.skipped_details)
  const suggested = approvals.filter((row) => normalizeList(row.outsourceItems || row.outsource_items).length > 0).length
  return [
    { title: '预排产明细', rows: generated, count: generated.length, hint: '打开弹窗', variant: 'preplan' },
    { title: '保留预排产', rows: retained, count: retained.length, hint: '打开弹窗', variant: 'retained' },
    { title: '委外审批', rows: approvals, count: approvals.length, hint: suggested ? `${suggested} 个委外建议` : '', variant: 'approval' },
    { title: '跳过原因', rows: skipped, count: skipped.length, hint: '打开弹窗', variant: 'skipped' }
  ]
}
function costSheetPreplanRowTitle(row = {}) {
  return [firstText(row.moldNo, row.mold_no), firstText(row.partNo, row.part_no), firstText(row.partName, row.part_name), firstText(row.preplanNo, row.preplan_no, row.orderNo, row.order_no, row.workOrderNo, row.work_order_no)]
    .filter(Boolean)
    .join(' / ') || displayValue(firstText(row.title, row.name), '-')
}
function costSheetPreplanRowDesc(row = {}, variant = '') {
  if (variant === 'skipped') return displayValue(firstText(row.reason, row.skipReason, row.skip_reason, row.message), '暂无原因')
  const process = firstText(row.processName, row.process_name, row.operationName, row.operation_name, row.process)
  const device = firstText(row.machineName, row.machine_name, row.deviceName, row.device_name, row.resource)
  const status = firstText(row.statusLabel, row.status_label, row.status)
  return [process, device, status].filter(Boolean).join(' · ') || displayValue(firstText(row.description, row.summary, row.note), '暂无明细')
}
function formatTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16)
  return `${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}
function sessionGroupLabel(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '正在对话中的会话'
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const startOfDate = new Date(date)
  startOfDate.setHours(0, 0, 0, 0)
  const diffDays = Math.floor((startOfToday.getTime() - startOfDate.getTime()) / 86400000)
  if (diffDays <= 0) return '正在对话中的会话 · 今天'
  if (diffDays === 1) return '正在对话中的会话 · 昨天'
  if (diffDays < 7) return '正在对话中的会话 · 近七天'
  return '正在对话中的会话 · 更早'
}
function formatRelativeTime(value) {
  const diff = Date.now() - new Date(value).getTime()
  if (!Number.isFinite(diff)) return ''
  const minute = Math.max(Math.floor(diff / 60000), 0)
  if (minute < 1) return '刚刚'
  if (minute < 60) return `${minute} 分钟`
  const hour = Math.floor(minute / 60)
  return hour < 24 ? `${hour} 小时` : `${Math.floor(hour / 24)} 天`
}
function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => { scrollIntoView.value = 'message-bottom' })
  })
}
async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:productionPlanner', 'scheduling:smart:list'], ['production_planner'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await openTodo()
}
onLoad(initPage)
onShow(() => {
  if (initialized.value && currentMode.value === 'todo') loadRoleQueue()
})
</script>

<style scoped>
.page { width:100vw; height:100vh; min-height:0; background:#f4f7fb; overflow:hidden; color:#0f172a; box-sizing:border-box; }
:global(html),:global(body),:global(uni-page-body),:global(uni-page-wrapper),:global(uni-page) { width:100%; height:100%; overflow:hidden !important; }
:global(::-webkit-scrollbar) { width:0 !important; height:0 !important; display:none !important; }
.chat-head { position:fixed; left:0; right:0; top:44px; z-index:80; min-height:108rpx; padding:18rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; gap:14rpx; box-sizing:border-box; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:4rpx; font-size:22rpx; color:#64748b; }
.icon-btn { width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:14rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { background:transparent; }
.mode-tabs { position:fixed; left:0; right:0; top:calc(44px + 108rpx); z-index:79; height:99rpx; padding:14rpx 20rpx; background:#eef3f9; border-bottom:1rpx solid #dbe4ef; display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; box-sizing:border-box; }
.mode-tab { min-width:0; height:70rpx; min-height:70rpx; margin:0; padding:0 8rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.mode-tab text { color:#334155; font-size:24rpx; font-weight:800; }
.mode-tab.active { background:#dde7f3; }
.content-scroll { position:fixed; left:0; right:0; top:calc(44px + 207rpx); bottom:0; z-index:1; height:auto; min-height:0; margin-top:0; box-sizing:border-box; overflow:hidden; scrollbar-width:none; -ms-overflow-style:none; }
.content-scroll::-webkit-scrollbar { width:0; height:0; display:none; }
.content-inner { width:100%; min-height:100%; padding:20rpx; box-sizing:border-box; overflow-x:hidden; }
.page-title-row,.task-card-head,.order-panel-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; min-width:0; }
.view-title { display:block; font-size:38rpx; line-height:1.25; font-weight:900; }
.small-btn,.query-btn,.icon-refresh { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#334155; font-size:22rpx; font-weight:800; }
.icon-refresh { width:58rpx; padding:0; }
.agent-task-panel { margin-top:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; overflow:hidden; }
.panel-head { padding:18rpx 22rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.panel-head > view { flex:1; min-width:0; }
.panel-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; }
.panel-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.state-card { margin-top:18rpx; padding:24rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; color:#64748b; font-size:23rpx; }
.agent-task-panel .state-card { margin:14rpx; }
.state-card.error { border-color:#fecaca; background:#fef2f2; color:#b91c1c; }
.agent-empty-card { margin:18rpx 22rpx; padding:18rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:14rpx; }
.agent-empty-card view { flex:1; min-width:0; display:grid; gap:5rpx; }
.agent-empty-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.agent-empty-card text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; }
.task-list { margin:18rpx 22rpx; display:grid; gap:18rpx; }
.task-card,.order-panel,.composer-card { width:100%; max-width:100%; min-width:0; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 10rpx 28rpx rgba(15,23,42,.05); box-sizing:border-box; overflow:hidden; }
.task-card { padding:20rpx; }
.task-card-head { align-items:flex-start; }
.task-card-head > view { flex:1; min-width:0; }
.tag-row { display:flex; gap:8rpx; margin-bottom:10rpx; flex-wrap:wrap; }
.tag { padding:4rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.tag.warning { border:1rpx solid #fed7aa; color:#c2410c; background:#fff7ed; }
.tag.blue { border:1rpx solid #bfdbfe; color:#1d4ed8; background:#eff6ff; }
.task-title { display:block; color:#0f172a; font-size:27rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.task-kind,.task-time { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; }
.task-time { flex:0 1 150rpx; max-width:150rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:right; }
.task-meta { margin-top:18rpx; display:grid; grid-template-columns:1fr; border-left:1rpx solid #e2e8f0; }
.task-meta view { min-width:0; padding:8rpx 16rpx; border-bottom:1rpx solid #e2e8f0; }
.task-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.task-meta text:first-child { color:#64748b; font-size:20rpx; }
.task-meta text:last-child { margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.task-note { margin-top:16rpx; padding:14rpx; border-radius:12rpx; background:#f8fafc; color:#64748b; font-size:22rpx; line-height:1.45; }
.order-search { height:68rpx; min-height:68rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.order-search input { flex:1; min-width:0; height:64rpx; color:#0f172a; font-size:23rpx; }
.query-btn { background:#eff6ff; border-color:#bfdbfe; color:#1d4ed8; }
.order-panel { margin-top:14rpx; padding:20rpx; }
.metrics-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:10rpx; }
.metrics-grid view { min-width:0; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; }
.metrics-grid text { display:block; color:#64748b; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.metrics-grid text:last-child { margin-top:5rpx; color:#0f172a; font-size:30rpx; font-weight:900; }
.table-scroll { width:100%; max-width:100%; margin-top:16rpx; overflow:hidden; }
.schedule-table { min-width:980rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.schedule-row { min-height:62rpx; display:grid; grid-template-columns:1.25fr 1.35fr 1fr 1fr 1.2fr 1fr; border-bottom:1rpx solid #e2e8f0; }
.schedule-row text { min-width:0; padding:14rpx 12rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.35; word-break:break-word; overflow-wrap:anywhere; }
.schedule-head { background:#f8fafc; }
.schedule-head text { color:#64748b; font-weight:900; }
.schedule-empty { padding:22rpx; color:#0f172a; font-size:23rpx; font-weight:800; }
.new-chat-home { max-width:960rpx; margin:24rpx auto 0; }
.new-chat-title-wrap { padding-top:120rpx; text-align:center; }
.new-chat-title { display:block; font-size:46rpx; line-height:1.25; font-weight:900; }
.suggestion-row { margin-top:42rpx; display:flex; align-items:center; justify-content:center; gap:18rpx; flex-wrap:wrap; }
.suggestion-chip { width:auto; height:58rpx; min-height:58rpx; margin:0; padding:0 24rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; color:#0f172a; font-size:22rpx; }
.composer-card { margin-top:270rpx; padding:18rpx 22rpx; min-height:210rpx; border-radius:28rpx; display:grid; gap:14rpx; }
.quick-action-row { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; }
.quick-action-btn { width:auto; height:58rpx; min-height:58rpx; margin:0; padding:0 20rpx; border:1rpx solid #d6e2f0; border-radius:999rpx; background:linear-gradient(180deg,#ffffff 0%,#f7faff 100%); color:#334155; font-size:22rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; gap:8rpx; box-shadow:0 6rpx 14rpx rgba(15,23,42,.05); }
.quick-action-btn text { white-space:nowrap; }
.home-input { width:100%; min-height:108rpx; padding-top:0; color:#334155; font-size:28rpx; line-height:1.45; }
.composer-footer { display:flex; align-items:center; gap:12rpx; flex-wrap:wrap; justify-content:flex-start; }
.sheet-toggle { flex:0 0 auto; min-width:0; height:58rpx; padding:5rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#eef3f9; display:flex; gap:4rpx; box-sizing:border-box; }
.sheet-toggle button { width:auto; height:46rpx; min-height:46rpx; margin:0; padding:0 18rpx; border:0; border-radius:999rpx; background:transparent; color:#64748b; font-size:21rpx; font-weight:900; line-height:1; display:flex; align-items:center; justify-content:center; white-space:nowrap; }
.sheet-toggle button.active { background:#fff; color:#1d4ed8; box-shadow:0 5rpx 12rpx rgba(15,23,42,.08); }
.attach-btn,.round-send { flex:0 0 auto; width:60rpx; height:60rpx; min-height:60rpx; margin:0; padding:0; border:0; border-radius:50%; display:flex; align-items:center; justify-content:center; }
.attach-btn { margin-left:auto; background:#eff6ff; }
.round-send { background:#111827; }
.round-send[disabled] { background:#e5e7eb; opacity:1; }
.file-chip { display:flex; align-items:center; gap:8rpx; padding:10rpx 12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; }
.file-chip text { flex:1; min-width:0; color:#334155; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.file-chip button { width:42rpx; height:42rpx; min-height:42rpx; margin:0; padding:0; border:0; background:transparent; }
.hint-text { display:block; margin-top:18rpx; color:#64748b; font-size:21rpx; }
.chat-page { padding-bottom:calc(104rpx + env(safe-area-inset-bottom)); box-sizing:border-box; }
.message-row { display:flex; align-items:flex-start; margin-bottom:26rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:62rpx; height:62rpx; margin:0 12rpx; border-radius:50%; background:#3f7568; display:flex; align-items:center; justify-content:center; flex:0 0 auto; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:22rpx; font-weight:900; }
.bubble-wrap { max-width:74%; min-width:0; }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; color:#64748b; font-size:20rpx; }
.bubble { display:inline-block; max-width:100%; padding:18rpx 22rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.is-user .bubble { background:#2563eb; }
.message-content { display:block; color:#334155; font-size:26rpx; line-height:1.55; white-space:pre-wrap; word-break:break-word; }
.is-user .message-content { color:#fff; }
.widget-stack { margin-top:12rpx; display:grid; gap:10rpx; }
.ai-result-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-sizing:border-box; box-shadow:0 8rpx 18rpx rgba(15,23,42,.04); }
.ai-result-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.ai-result-head > view { flex:1; min-width:0; }
.ai-result-title { display:block; color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ai-result-subtitle,.ai-result-message { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.4; word-break:break-word; }
.ai-result-badge { flex:0 0 auto; padding:4rpx 12rpx; border-radius:999rpx; border:1rpx solid #bfdbfe; background:#eff6ff; color:#1d4ed8; font-size:19rpx; font-weight:900; }
.cost-sheet-preplan-card { margin-top:14rpx; padding:16rpx; border:1rpx solid #d8e2ee; border-radius:14rpx; background:#f0f5fa; box-sizing:border-box; box-shadow:0 8rpx 18rpx rgba(15,23,42,.04); }
.cost-sheet-preplan-head { display:flex; align-items:center; gap:12rpx; min-width:0; }
.cost-sheet-preplan-icon { flex:0 0 auto; width:52rpx; height:52rpx; border-radius:13rpx; background:#dcefe8; display:flex; align-items:center; justify-content:center; }
.cost-sheet-preplan-head > view:nth-child(2) { flex:1; min-width:0; display:grid; gap:4rpx; }
.cost-sheet-preplan-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-preplan-head text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; }
.cost-sheet-stat-grid { margin-top:16rpx; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.cost-sheet-stat-grid view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; box-sizing:border-box; }
.cost-sheet-stat-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-stat-grid text:first-child { color:#64748b; font-size:25rpx; line-height:1.1; font-weight:900; }
.cost-sheet-stat-grid text:last-child { margin-top:4rpx; color:#64748b; font-size:18rpx; line-height:1.2; }
.cost-sheet-section-list { margin-top:14rpx; display:grid; gap:10rpx; }
.cost-sheet-section { border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
.cost-sheet-section-head { min-height:64rpx; padding:0 16rpx; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.cost-sheet-section-head > text { flex:1; min-width:0; color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cost-sheet-section-head > view { flex:0 0 auto; display:flex; align-items:center; gap:12rpx; }
.cost-sheet-section-head > view text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.cost-sheet-section-head > view text:last-child { color:#64748b; font-size:20rpx; }
.cost-sheet-row-list { padding:0 16rpx 14rpx; display:grid; gap:8rpx; }
.cost-sheet-row { padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; display:grid; gap:4rpx; }
.cost-sheet-row text:first-child { color:#0f172a; font-size:21rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.cost-sheet-row text:last-child { color:#64748b; font-size:19rpx; line-height:1.35; word-break:break-word; }
.typing-bubble { min-width:104rpx; }
.typing-dots { height:18rpx; display:flex; align-items:center; gap:8rpx; }
.typing-dots view { width:10rpx; height:10rpx; border-radius:50%; background:#94a3b8; animation:typingPulse 1.2s ease-in-out infinite; }
.typing-dots view:nth-child(2) { animation-delay:.16s; }
.typing-dots view:nth-child(3) { animation-delay:.32s; }
@keyframes typingPulse { 0%,80%,100% { opacity:.35; transform:translateY(0); } 40% { opacity:1; transform:translateY(-5rpx); } }
.bottom-anchor { height:24rpx; }
.input-bar { position:fixed; left:0; right:0; bottom:0; z-index:40; display:flex; align-items:flex-end; gap:18rpx; padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; box-shadow:0 -8rpx 24rpx rgba(15,23,42,.06); }
.textbox { flex:1; min-width:0; min-height:40px; max-height:220px; padding:10rpx 16rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; overflow-y:auto; }
.message-input { width:100%; height:24px; min-height:24px; padding:0; border:0; background:transparent; font-size:27rpx; line-height:24px; color:#0f172a; }
.send-btn { flex:0 0 auto; width:132rpx; height:40px; min-height:40px; margin:0; padding:0; border:0; border-radius:16rpx; background:#2563eb; color:#fff; font-size:27rpx; font-weight:900; }
.send-btn[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
.session-drawer { width:560rpx; max-width:82vw; height:100vh; padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { font-size:30rpx; font-weight:900; color:#0f172a; }
.drawer-nav { flex:0 0 auto; padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; min-height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; }
.drawer-link.active { background:#dde7f3; }
.drawer-link text { margin-left:12rpx; font-size:25rpx; font-weight:800; color:#334155; }
.drawer-section { flex:1; min-height:0; padding-top:18rpx; overflow:auto; }
.drawer-section-title { display:flex; align-items:center; padding:0 14rpx 12rpx; }
.drawer-section-title text { margin-left:10rpx; color:#64748b; font-size:24rpx; font-weight:900; }
.session-empty { padding:24rpx 14rpx; color:#94a3b8; font-size:23rpx; }
.session-group { margin-bottom:18rpx; }
.session-group-title { display:block; padding:8rpx 14rpx 10rpx; color:#94a3b8; font-size:21rpx; line-height:1.35; }
.session-item { min-height:72rpx; padding:12rpx 10rpx 12rpx 18rpx; border-radius:14rpx; display:flex; align-items:center; background:transparent; }
.session-item.active { background:#eaf2ff; }
.session-item-main { flex:1; min-width:0; }
.session-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-time { display:block; margin-top:4rpx; color:#94a3b8; font-size:21rpx; }
.session-delete { flex:0 0 auto; width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
button::after { border:0; }
@media screen and (max-width: 430px) {
  .metrics-grid { grid-template-columns:1fr; }
  .cost-sheet-stat-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); }
  .cost-sheet-section-head { align-items:flex-start; padding:14rpx 16rpx; }
  .cost-sheet-section-head > view { display:grid; justify-items:end; gap:4rpx; }
  .new-chat-title-wrap { padding-top:60rpx; }
  .new-chat-title { font-size:42rpx; }
  .composer-card { margin-top:220rpx; }
}
</style>
