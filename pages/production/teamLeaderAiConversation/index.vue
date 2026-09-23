<template>
  <view class="page">
    <workbench-reminder />
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">班组长工作台</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <view class="head-actions">
        <agent-notification-bell role-resident="production_leader" />
      </view>
    </view>

    <view class="mode-tabs">
      <button :class="modeClass('todo')" @click="openTodo"><uni-icons type="checkbox" size="16" color="#334155" /><text>待办事项</text></button>
      <button :class="modeClass('orderCenter')" @click="openOrderCenter"><uni-icons type="list" size="16" color="#334155" /><text>订单中心</text></button>
      <button :class="modeClass('chat')" @click="startNewChat"><uni-icons type="plusempty" size="16" color="#334155" /><text>新对话</text></button>
    </view>

    <scroll-view :class="['content-scroll', mode === 'chat' && !messages.length && !sending ? 'is-static' : '']" :scroll-y="mode !== 'chat' || messages.length > 0 || sending" :scroll-into-view="scrollIntoView" :show-scrollbar="false">
      <view class="content-inner">
        <view v-if="mode === 'todo'" class="todo-page">
          <view class="agent-task-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">当前待办任务</text>
                <text class="panel-subtitle">{{ queueLoading && taskRows.length ? '正在刷新，当前列表已保留' : todoSubtitle }}</text>
              </view>
            <button class="small-btn app-refresh-button" :disabled="queueLoading" @click="loadRoleQueue">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>{{ queueLoading ? '刷新中' : '刷新' }}</text>
              </button>
            </view>

            <view v-if="queueError && !taskRows.length" class="state-card error">{{ queueError }}</view>
            <view v-else-if="queueLoading && !taskRows.length" class="state-card">正在读取待办...</view>
            <view v-else-if="!taskRows.length" class="agent-empty-card">
              <uni-icons type="list" size="19" color="#64748b" />
              <view>
                <text>暂无待办任务</text>
                <text>当前没有需要及时处理的任务，系统提醒请查看右上角铃铛。</text>
              </view>
            </view>

            <view v-else class="task-list">
              <view v-for="(task, index) in taskRows" :key="taskKey(task, index)" class="task-card">
                <view class="task-card-head">
                  <view>
                    <view class="tag-row">
                      <text class="tag warning">{{ taskStageText(task) }}</text>
                      <text class="tag blue">班组长任务</text>
                    </view>
                    <text class="task-title">{{ taskTitle(task) }}</text>
                    <text class="task-summary">{{ taskSummary(task) }}</text>
                  </view>
                  <text class="task-time">{{ formatTime(task.updatedAt || task.updated_at || task.createdAt || task.created_at) }}</text>
                </view>
                <view class="task-meta">
                  <view v-for="meta in taskMeta(task)" :key="meta.label"><text>{{ meta.label }}</text><text>{{ meta.value }}</text></view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else-if="mode === 'orderCenter'" class="order-page">
          <view class="order-search-card">
            <view class="order-search-box">
              <uni-icons type="search" size="18" color="#2563eb" />
              <input
                v-model="orderSearchText"
                class="order-search-input"
                confirm-type="search"
                placeholder="查询设计单、模号、采购申请、订单、零件、供应商"
                @confirm="submitOrderSearch"
              />
            </view>
            <button class="query-btn" @click="submitOrderSearch">查询</button>
          </view>
          <view class="order-unavailable">
            <text class="order-unavailable-title">当前角色暂未接入流程追踪</text>
            <text class="order-unavailable-copy">可通过待办事项处理任务，或新建对话查询具体业务单据。</text>
          </view>
        </view>

        <view v-else class="chat-panel">
          <view v-if="!messages.length && !sending" class="new-chat-home">
            <view class="new-chat-title-wrap">
              <text class="new-chat-title">有什么我能帮你的吗？</text>
              <view class="conversation-prompt-groups">
                <view v-for="group in promptGroups" :key="group.title" class="conversation-prompt-group">
                  <text class="conversation-prompt-label">{{ group.title }}</text>
                  <view class="conversation-prompt-list">
                    <button v-for="prompt in group.items" :key="prompt" class="conversation-prompt-chip" @click="sendPrompt(prompt)">{{ prompt }}</button>
                  </view>
                </view>
              </view>
            </view>
          </view>
          <view v-for="(message, index) in messages" :id="`message-${index}`" :key="message.id || index" :class="['message', message.role === 'user' ? 'user' : 'assistant']">
            <view class="avatar">{{ message.role === 'user' ? '我' : 'AI' }}</view>
            <view class="bubble"><text class="message-text">{{ message.content }}</text></view>
          </view>
          <view v-if="sending" class="message assistant"><view class="avatar">AI</view><view class="bubble"><text class="muted">正在处理...</text></view></view>
        </view>
      </view>
    </scroll-view>

    <view v-if="mode === 'chat'" class="composer">
      <textarea v-model="inputText" class="input" auto-height :adjust-position="false" maxlength="-1" confirm-type="send" placeholder="输入班组长相关问题..." @confirm="sendMessage" />
      <button class="send" :disabled="sending || !inputText.trim()" @click="sendMessage">
        <uni-icons type="arrow-up" size="18" :color="sending || !inputText.trim() ? '#94a3b8' : '#ffffff'" />
      </button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">班组长</text>
          <button class="icon-btn drawer-session-close" @click="closeSessionDrawer"><uni-icons type="closeempty" size="19" color="#64748b" /></button>
        </view>
        <view class="drawer-nav">
          <button :class="['drawer-link', { active: mode === 'todo' }]" @click="openTodo"><uni-icons type="checkbox" size="17" color="#334155" /><text>待办事项</text></button>
          <button :class="['drawer-link', { active: mode === 'orderCenter' }]" @click="openOrderCenter"><uni-icons type="list" size="17" color="#334155" /><text>订单中心</text></button>
          <button :class="['drawer-link', { active: mode === 'chat' && !sessionId }]" @click="startNewChat"><uni-icons type="plusempty" size="17" color="#334155" /><text>新对话</text></button>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title"><uni-icons type="chatbubble" size="17" color="#64748b" /><text>历史记录</text></view>
          <view v-if="!sessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="session in sessions" :key="session.sessionId" class="session-item" @click="openSession(session)">
            <view class="session-item-main"><text class="session-title">{{ session.title || '班组长对话' }}</text><text class="session-time">{{ session.updatedAt || '' }}</text></view>
            <button class="session-delete" @click.stop="deleteSession(session)"><uni-icons type="trash" size="16" color="#dc2626" /></button>
          </view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { authGuard } from '../../../router/guard'
import { normalizeAiMessage, normalizeRoleTask, normalizeSessionSummary, resolveSessionId } from '../../../utils/aiConversationContract'
import { teamLeaderAiConversationApi } from '../api/production/teamLeaderAiConversation'

const mode = ref('todo')
const queueLoading = ref(false)
const queueError = ref('')
const sending = ref(false)
const inputText = ref('')
const orderSearchText = ref('')
const sessionId = ref('')
const messages = ref([])
const sessions = ref([])
const roleQueueSummary = ref([])
const scrollIntoView = ref('')
const sessionDrawer = ref(null)
const initialized = ref(false)

const promptGroups = [
  { title: '班组任务查询', items: ['查看当前班组待处理工单', '查询今天班组报工进度'] },
  { title: '设备与异常', items: ['查看当前设备运行状态', '查询班组异常工单'] },
  { title: '工单进度', items: ['查询 M250238-P4 当前工序', '查看延期风险工单'] }
]

const normalizeList = value => {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  if (Array.isArray(value?.queue)) return value.queue
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.data?.items)) return value.data.items
  if (Array.isArray(value?.data?.tasks)) return value.data.tasks
  return []
}
const taskRows = computed(() => normalizeList(roleQueueSummary.value).map(normalizeRoleTask))
const todoSubtitle = computed(() => taskRows.value.length ? `${taskRows.value.length} 项需要处理` : '没有需要处理的任务卡')
const modeClass = value => ['mode-tab', { active: mode.value === value }]
const firstText = (...values) => values.find(value => value !== undefined && value !== null && String(value).trim()) ?? ''
const taskKey = (task, index) => String(task.id || task.task_id || task.sourceBizId || task.source_biz_id || index)
const taskTitle = task => firstText(task.title, task.payload?.title, task.typeName, task.type_name, '班组长待办')
const taskSummary = task => firstText(task.summary, task.description, task.payload?.summary, task.payload?.subtitle, '等待班组长处理。')
const taskStageText = task => {
  const status = String(firstText(task.status, task.payload?.status)).toLowerCase()
  if (/done|finish|complete|已处理|完成/.test(status)) return '已处理'
  if (/processing|claim|处理中/.test(status)) return '处理中'
  return '待处理'
}
const taskMeta = task => [
  { label: '业务类型', value: firstText(task.sourceBizType, task.source_biz_type, task.taskType, task.task_type, '-') },
  { label: '业务编号', value: firstText(task.sourceBizId, task.source_biz_id, task.payload?.sourceBizId, '-') },
  { label: '更新时间', value: formatTime(firstText(task.updatedAt, task.updated_at, task.createdAt, task.created_at)) }
]

function formatTime(value) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ')
  const match = text.match(/(\d{4})[-/](\d{2})[-/](\d{2})\s+(\d{2}):(\d{2})/)
  if (match) return `${match[2]}/${match[3]} ${match[4]}:${match[5]}`
  return text.slice(0, 16)
}

function scrollToBottom() {
  setTimeout(() => {
    scrollIntoView.value = messages.value.length ? `message-${messages.value.length - 1}` : ''
  }, 60)
}

async function loadRoleQueue() {
  queueLoading.value = true
  queueError.value = ''
  try {
    const [summaryRes, taskRes] = await Promise.all([
      teamLeaderAiConversationApi.getRoleQueueSummary(),
      teamLeaderAiConversationApi.listAgentTasks({ roleContextKey: 'production_leader', itemLimit: 50 })
    ])
    if (summaryRes.code === 200 && normalizeList(summaryRes.data).length) {
      roleQueueSummary.value = summaryRes.data
    } else if (taskRes.code === 200) {
      roleQueueSummary.value = taskRes.data
    } else {
      roleQueueSummary.value = []
    }
  } catch (error) {
    queueError.value = error?.message || '班组长待办读取失败'
  } finally {
    queueLoading.value = false
  }
}

async function loadSessions() {
  const res = await teamLeaderAiConversationApi.listSidebarSummaries()
  sessions.value = res.code === 200 ? normalizeList(res.data).map(normalizeSessionSummary) : []
}

function openSessionDrawer() {
  loadSessions()
  sessionDrawer.value?.open()
}
function closeSessionDrawer() {
  sessionDrawer.value?.close()
}
function openTodo() {
  mode.value = 'todo'
  closeSessionDrawer()
  loadRoleQueue()
}
function openOrderCenter() {
  mode.value = 'orderCenter'
  closeSessionDrawer()
}
function submitOrderSearch() {
  const keyword = String(orderSearchText.value || '').trim()
  if (!keyword) {
    uni.showToast({ title: '请输入查询内容', icon: 'none' })
    return
  }
  sendPrompt(keyword)
}
function startNewChat() {
  mode.value = 'chat'
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  closeSessionDrawer()
}
function sendPrompt(prompt) {
  mode.value = 'chat'
  inputText.value = prompt
  sendMessage()
}

async function ensureSession() {
  if (sessionId.value) return sessionId.value
  const res = await teamLeaderAiConversationApi.createChatSession('班组长对话')
  if (res.code !== 200) throw new Error(res.message || '创建会话失败')
  sessionId.value = resolveSessionId(res)
  return sessionId.value
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  sending.value = true
  inputText.value = ''
  messages.value.push({ id: `local-${Date.now()}`, role: 'user', content, createdAt: new Date().toISOString() })
  scrollToBottom()
  try {
    const id = await ensureSession()
    const res = await teamLeaderAiConversationApi.sendMessage(id, content)
    if (res.code !== 200) throw new Error(res.message || '发送失败')
    const responseMessages = normalizeList(res.data?.messages || res.data?.newMessages || res.data?.items || res.data)
    const normalized = responseMessages.map(normalizeAiMessage).filter(message => message.content)
    if (normalized.length) {
      messages.value = normalized
    } else {
      const assistantText = firstText(res.data?.assistantMessage, res.data?.assistant_message, res.data?.content, res.message, '已收到，我会继续跟进。')
      messages.value.push({ id: `assistant-${Date.now()}`, role: 'assistant', content: assistantText, createdAt: new Date().toISOString() })
    }
    loadSessions()
  } catch (error) {
    messages.value.push({ id: `error-${Date.now()}`, role: 'assistant', content: error?.message || '班组长 AI 暂时无法响应。', createdAt: new Date().toISOString() })
  } finally {
    sending.value = false
    scrollToBottom()
  }
}

async function openSession(session) {
  if (!session.sessionId) return
  mode.value = 'chat'
  sessionId.value = session.sessionId
  closeSessionDrawer()
  const res = await teamLeaderAiConversationApi.getSession(session.sessionId)
  const rows = normalizeList(res.data?.messages || res.state?.messages || res.data?.items || res.data)
  messages.value = rows.map(normalizeAiMessage)
  scrollToBottom()
}

async function deleteSession(session) {
  if (!session.sessionId) return
  const res = await teamLeaderAiConversationApi.deleteSession(session.sessionId)
  if (res.code === 200) {
    if (sessionId.value === session.sessionId) startNewChat()
    loadSessions()
  }
}

async function initPage() {
  if (initialized.value) return
  const allowed = await authGuard(
    ['ai:procurementConversation:productionLeader'],
    ['production_leader']
  )
  if (!allowed) return
  initialized.value = true
  await Promise.all([loadRoleQueue(), loadSessions()])
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && mode.value === 'todo') loadRoleQueue()
})
</script>

<style scoped>
.page { height: calc(100vh - 44px); min-height: 0; overflow: hidden; background: #f3f7fb; color: #0f172a; box-sizing: border-box; }
.chat-head { position: fixed; left: 0; right: 0; top: 44px; z-index: 80; height: 102rpx; padding: 0 18rpx; display: flex; align-items: center; gap: 18rpx; background: #fff; border-bottom: 1rpx solid #dbe5f0; box-sizing: border-box; }
.head-actions { flex: 0 0 auto; display: flex; align-items: center; gap: 8rpx; margin-left: auto; }
.icon-btn { width: 64rpx; height: 64rpx; padding: 0; border: 0; border-radius: 14rpx; background: #eff6ff; display: flex; align-items: center; justify-content: center; }
.icon-btn::after, .mode-tab::after, .small-btn::after, .query-btn::after, .send::after, .conversation-prompt-chip::after, .drawer-link::after, .session-delete::after { border: 0; }
.menu-btn { background: transparent; }
.chat-title-wrap { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.chat-title { font-size: 34rpx; font-weight: 900; line-height: 1.2; }
.chat-subtitle { margin-top: 6rpx; color: #64748b; font-size: 22rpx; }
.mode-tabs { position: fixed; left: 0; right: 0; top: calc(44px + 102rpx); z-index: 79; height: 110rpx; padding: 18rpx; display: grid; grid-template-columns: repeat(3, 1fr); gap: 14rpx; background: #edf4fb; border-bottom: 1rpx solid #dbe5f0; box-sizing: border-box; }
.mode-tab { min-width: 0; height: 72rpx; margin: 0; padding: 0 12rpx; border: 0; border-radius: 14rpx; background: transparent; color: #0f172a; display: flex; align-items: center; justify-content: center; gap: 8rpx; font-size: 25rpx; font-weight: 900; }
.mode-tab.active { background: #dfeaf6; }
.content-scroll { position: fixed; left: 0; right: 0; top: calc(44px + 212rpx); bottom: 0; z-index: 1; }
.content-scroll.is-static { touch-action: none; overscroll-behavior: none; }
.content-inner { padding: 28rpx 20rpx 34rpx; box-sizing: border-box; }
.agent-task-panel, .order-unavailable { background: #fff; border: 1rpx solid #d7e2ef; border-radius: 16rpx; overflow: hidden; box-shadow: 0 8rpx 20rpx rgba(15, 23, 42, .04); }
.panel-head { padding: 22rpx 24rpx; display: flex; align-items: center; justify-content: space-between; gap: 18rpx; border-bottom: 1rpx solid #e2e8f0; }
.panel-title { display: block; font-size: 30rpx; font-weight: 900; }
.panel-subtitle { display: block; margin-top: 4rpx; color: #64748b; font-size: 22rpx; }
.small-btn, .query-btn { width: auto; height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #d7e2ef; border-radius: 12rpx; background: #fff; color: #334155; display: flex; align-items: center; justify-content: center; gap: 8rpx; font-size: 23rpx; font-weight: 800; }
.state-card, .agent-empty-card { margin: 26rpx; padding: 28rpx; border: 1rpx dashed #cbd5e1; border-radius: 12rpx; background: #f8fafc; color: #475569; font-size: 24rpx; }
.state-card.error { color: #b91c1c; background: #fef2f2; border-color: #fecaca; }
.agent-empty-card { display: flex; align-items: center; gap: 18rpx; }
.agent-empty-card text:first-child { display: block; color: #0f172a; font-size: 27rpx; font-weight: 900; }
.agent-empty-card text:last-child { display: block; margin-top: 6rpx; color: #64748b; font-size: 22rpx; line-height: 1.45; }
.task-list { padding: 20rpx; display: grid; gap: 18rpx; }
.task-card { padding: 20rpx; border: 1rpx solid #d7e2ef; border-radius: 14rpx; background: #fff; }
.task-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 18rpx; }
.tag-row { margin-bottom: 12rpx; display: flex; flex-wrap: wrap; gap: 8rpx; }
.tag { padding: 4rpx 10rpx; border-radius: 999rpx; font-size: 20rpx; font-weight: 900; }
.tag.warning { color: #c2410c; background: #fff7ed; border: 1rpx solid #fed7aa; }
.tag.blue { color: #1d4ed8; background: #eff6ff; border: 1rpx solid #bfdbfe; }
.task-title { display: block; font-size: 29rpx; font-weight: 900; }
.task-summary { display: block; margin-top: 10rpx; color: #475569; font-size: 23rpx; line-height: 1.5; }
.task-time { flex-shrink: 0; color: #94a3b8; font-size: 21rpx; }
.task-meta { margin-top: 18rpx; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10rpx; }
.task-meta view { min-width: 0; padding: 12rpx; border-radius: 10rpx; background: #f8fafc; border: 1rpx solid #e2e8f0; }
.task-meta text:first-child { display: block; color: #64748b; font-size: 20rpx; }
.task-meta text:last-child { display: block; margin-top: 4rpx; color: #0f172a; font-size: 22rpx; font-weight: 800; overflow-wrap: anywhere; }
.order-page { padding-top: 28rpx; display: grid; gap: 18rpx; }
.order-search-card { padding: 16rpx; border: 1rpx solid #d7e2ef; border-radius: 16rpx; background: #fff; display: flex; align-items: center; gap: 14rpx; box-shadow: 0 8rpx 20rpx rgba(15, 23, 42, .04); }
.order-search-box { min-width: 0; flex: 1; height: 64rpx; padding: 0 18rpx; border: 1rpx solid #d7e2ef; border-radius: 12rpx; background: #f8fafc; display: flex; align-items: center; gap: 12rpx; box-sizing: border-box; }
.order-search-input { min-width: 0; flex: 1; height: 60rpx; color: #0f172a; font-size: 24rpx; line-height: 60rpx; }
.order-unavailable { padding: 32rpx 28rpx; display: flex; flex-direction: column; align-items: flex-start; gap: 14rpx; }
.order-unavailable-title { font-size: 32rpx; font-weight: 900; }
.order-unavailable-copy { color: #64748b; font-size: 24rpx; line-height: 1.5; }
.chat-panel { min-height: calc(100vh - 212rpx); display: flex; flex-direction: column; }
.new-chat-home { flex: 1; min-height: calc(100vh - 212rpx - 190rpx); display: flex; align-items: center; justify-content: center; }
.new-chat-title-wrap { width: 100%; text-align: center; }
.new-chat-title { display: block; font-size: 42rpx; line-height: 1.24; font-weight: 900; }
.conversation-prompt-groups { width: 100%; margin: 42rpx auto 0; display: grid; gap: 18rpx; }
.conversation-prompt-group { display: grid; gap: 10rpx; }
.conversation-prompt-label { position: relative; padding-left: 20rpx; color: #475569; font-size: 23rpx; line-height: 1.35; font-weight: 900; text-align: center; }
.conversation-prompt-label::before { content: ''; display: inline-block; width: 7rpx; height: 7rpx; margin-right: 12rpx; margin-bottom: 4rpx; border-radius: 50%; background: #2563eb; }
.conversation-prompt-group + .conversation-prompt-group { padding-top: 14rpx; border-top: 1rpx solid #e2e8f0; }
.conversation-prompt-list { display: flex; align-items: center; justify-content: center; gap: 8rpx; flex-wrap: wrap; }
.conversation-prompt-chip { width: auto; max-width: 100%; min-height: 56rpx; margin: 4rpx; padding: 10rpx 18rpx; border: 1rpx solid #d8e4f2; border-radius: 999rpx; background: #fff; color: #0f172a; font-size: 21rpx; font-weight: 800; line-height: 1.25; box-shadow: 0 8rpx 18rpx rgba(15,23,42,.055); overflow-wrap: anywhere; }
.message { margin: 18rpx 0; display: flex; gap: 14rpx; }
.message.user { flex-direction: row-reverse; }
.avatar { width: 56rpx; height: 56rpx; border-radius: 50%; background: #dbeafe; color: #1d4ed8; display: flex; align-items: center; justify-content: center; font-size: 22rpx; font-weight: 900; }
.message.user .avatar { background: #dcfce7; color: #15803d; }
.bubble { max-width: 76%; padding: 18rpx 20rpx; border-radius: 16rpx; background: #fff; border: 1rpx solid #e2e8f0; }
.message.user .bubble { background: #2563eb; color: #fff; border-color: #2563eb; }
.message-text, .muted { font-size: 25rpx; line-height: 1.55; white-space: pre-wrap; word-break: break-word; }
.muted { color: #64748b; }
.composer { position: fixed; left: 20rpx; right: 20rpx; bottom: calc(18rpx + env(safe-area-inset-bottom)); min-height: 112rpx; padding: 16rpx; border: 1rpx solid #d7e2ef; border-radius: 20rpx; background: #fff; display: flex; align-items: flex-end; gap: 14rpx; box-shadow: 0 12rpx 34rpx rgba(15, 23, 42, .08); box-sizing: border-box; }
.input { flex: 1; min-height: 72rpx; max-height: 180rpx; color: #0f172a; font-size: 25rpx; line-height: 1.5; }
.send { width: 56rpx; height: 56rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #1f2937; display: flex; align-items: center; justify-content: center; }
.send[disabled] { background: #e2e8f0; }
.session-drawer { width: 560rpx; height: 100vh; background: #f8fbff; box-sizing: border-box; display: flex; flex-direction: column; }
.drawer-head { width: 100%; height: 100rpx; padding: 0 22rpx; display: flex; align-items: center; justify-content: space-between; border-bottom: 1rpx solid #e2e8f0; background: #fff; box-sizing: border-box; }
.drawer-title { flex: 1; min-width: 0; font-size: 30rpx; font-weight: 900; }
.drawer-session-close { flex: 0 0 60rpx; margin-left: auto; }
.drawer-nav { padding: 20rpx; display: grid; gap: 12rpx; border-bottom: 1rpx solid #e2e8f0; }
.drawer-link { height: 72rpx; margin: 0; padding: 0 18rpx; border: 0; border-radius: 14rpx; background: transparent; display: flex; align-items: center; justify-content: flex-start; gap: 12rpx; color: #334155; font-size: 25rpx; font-weight: 800; }
.drawer-link.active { background: #e2edf8; }
.drawer-section { flex: 1; min-height: 0; padding: 20rpx; overflow: auto; }
.drawer-section-title { display: flex; align-items: center; gap: 10rpx; color: #64748b; font-size: 25rpx; font-weight: 900; }
.session-empty { margin-top: 22rpx; color: #94a3b8; font-size: 24rpx; }
.session-item { margin-top: 16rpx; padding: 18rpx; border: 1rpx solid #d7e2ef; border-radius: 14rpx; background: #fff; display: flex; align-items: center; gap: 12rpx; }
.session-item-main { flex: 1; min-width: 0; }
.session-title { display: block; color: #0f172a; font-size: 25rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.session-time { display: block; margin-top: 6rpx; color: #94a3b8; font-size: 21rpx; }
.session-delete { width: 52rpx; height: 52rpx; margin: 0; padding: 0; border: 0; border-radius: 12rpx; background: #fef2f2; display: flex; align-items: center; justify-content: center; }
/* #ifdef MP-WEIXIN */ .chat-head { top: 0; } .mode-tabs { top: 102rpx; } .content-scroll { top: 212rpx; } /* #endif */
/* #ifdef APP-PLUS */ .chat-head { top: 0; } .mode-tabs { top: 102rpx; } .content-scroll { top: 212rpx; } /* #endif */
/* #ifdef MP-WEIXIN */ .page { height: 100vh; } /* #endif */
/* #ifdef APP-PLUS */ .page { height: 100vh; } /* #endif */
</style>
