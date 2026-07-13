<template>
  <view class="page">
    <workbench-reminder />
    <view class="top-title">
      <button class="back-btn" @click="goBack"><uni-icons type="left" size="22" color="#0f172a" /></button>
      <text>采购主管AI对话</text>
    </view>

    <view class="chat-head">
      <button class="icon-btn" @click="openSessionDrawer"><uni-icons type="bars" size="22" color="#334155" /></button>
      <view class="chat-title-wrap">
        <text class="chat-title">{{ pageTitle }}</text>
        <text class="chat-subtitle">审批待办 / 主管总览 / 新对话</text>
      </view>
      <agent-notification-bell role-resident="purchase_manager" />
    </view>

    <view class="mode-tabs">
      <button :class="modeClass('approval')" @click="openApproval"><uni-icons type="checkbox" size="16" color="#0f172a" /><text>审批待办</text></button>
      <button :class="modeClass('overview')" @click="openOverview"><uni-icons type="list" size="16" color="#0f172a" /><text>主管总览</text></button>
      <button :class="modeClass('chat')" @click="startNewChat"><uni-icons type="plusempty" size="16" color="#0f172a" /><text>新对话</text></button>
    </view>

    <scroll-view class="content-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="content-inner">
        <view v-if="currentMode === 'approval'" class="approval-page">
          <view class="page-title-row">
            <view><text class="view-title">采购主管审批待办</text><text class="view-subtitle">审批结果将通过 ERP 流程提交</text></view>
            <button class="icon-refresh" :disabled="approvalLoading" @click="loadApprovalInbox"><uni-icons type="refreshempty" size="16" color="#334155" /></button>
          </view>
          <view v-if="approvalError" class="state-card error">{{ approvalError }}</view>
          <view v-else-if="approvalLoading && !approvalRows.length" class="state-card">正在读取审批待办...</view>
          <view v-else-if="!approvalRows.length" class="state-card empty">暂无需要采购主管审批的单据。</view>
          <view v-else class="approval-list">
            <button v-for="row in approvalRows" :key="approvalKey(row)" class="approval-card" @click="openApprovalDetail(row)">
              <view class="approval-card-top"><text class="approval-no">{{ approvalNo(row) }}</text><text class="status-pill">{{ approvalStatus(row) }}</text></view>
              <text class="approval-title">{{ approvalTitle(row) }}</text>
              <view class="approval-meta"><text>{{ approvalBusinessType(row) }}</text><text v-if="approvalMoldNo(row)">模号 {{ approvalMoldNo(row) }}</text><text v-if="approvalAmount(row)">{{ approvalAmount(row) }}</text></view>
              <view class="approval-card-foot"><text>{{ approvalSummary(row) }}</text><uni-icons type="right" size="16" color="#94a3b8" /></view>
            </button>
          </view>
        </view>

        <view v-else-if="currentMode === 'overview'" class="overview-page">
          <view class="page-title-row"><view><text class="view-title">采购主管总览</text><text class="view-subtitle">审批、决策和异常升级的当前工作量</text></view><button class="icon-refresh" :disabled="overviewLoading" @click="loadOverview"><uni-icons type="refreshempty" size="16" color="#334155" /></button></view>
          <view class="summary-grid"><view><text>{{ approvalRows.length }}</text><text>待审批</text></view><view><text>{{ roleQueueItems.length }}</text><text>角色待办</text></view><view><text>{{ approvalUpdatedLabel }}</text><text>最近更新</text></view></view>
          <view class="panel">
            <view class="panel-head"><view><text class="panel-title">当前待办任务</text><text class="panel-subtitle">采购主管可查看并督办的任务</text></view></view>
            <view v-if="overviewError" class="state-card error">{{ overviewError }}</view>
            <view v-else-if="overviewLoading && !roleQueueItems.length" class="state-card">正在读取主管待办...</view>
            <view v-else-if="!roleQueueItems.length" class="state-card empty">当前没有待处理任务。</view>
            <button v-for="task in roleQueueItems" :key="taskKey(task)" class="queue-card" @click="openTask(task)"><view><text>{{ taskTitle(task) }}</text><text>{{ taskSummary(task) }}</text></view><uni-icons type="right" size="16" color="#94a3b8" /></button>
          </view>
          <view class="panel action-panel"><text class="panel-title">主管快捷操作</text><view class="quick-action-row"><button class="quick-action-btn" @click="openApproval"><uni-icons type="checkbox" size="15" color="#2563eb" /><text>处理审批</text></button><button class="quick-action-btn" @click="askManager('请汇总当前待决策的采购报价、风险及建议。')"><uni-icons type="compose" size="15" color="#2563eb" /><text>采购决策</text></button><button class="quick-action-btn" @click="askManager('请汇总当前采购异常、阻塞原因及升级建议。')"><uni-icons type="info" size="15" color="#2563eb" /><text>异常总览</text></button></view></view>
        </view>

        <view v-else class="chat-page">
          <view v-if="!messages.length && !chatLoading" class="new-chat-home">
            <text class="view-title">采购主管工作台</text>
            <view class="guide-card"><uni-icons type="compose" size="18" color="#2563eb" /><text>可查询采购决策、审批风险、异常升级和采购执行情况。我会按采购主管职责整理结论与下一步建议。</text></view>
            <view class="composer-card"><view class="quick-action-row"><button class="quick-action-btn" @click="openApproval"><uni-icons type="checkbox" size="15" color="#2563eb" /><text>审批待办</text></button><button class="quick-action-btn" @click="quickFill('请汇总当前待决策的采购报价、风险及建议。')"><uni-icons type="list" size="15" color="#2563eb" /><text>采购决策</text></button><button class="quick-action-btn" @click="quickFill('请汇总当前采购异常、阻塞原因及升级建议。')"><uni-icons type="info" size="15" color="#2563eb" /><text>异常总览</text></button></view><textarea v-model="inputText" class="home-input" auto-height maxlength="-1" confirm-type="send" placeholder="可查询审批、采购决策、异常升级或采购执行情况..." placeholder-class="home-input-placeholder" @confirm="sendMessage" /><button class="round-send-btn" :disabled="!canSend" @click="sendMessage"><uni-icons type="up" size="22" color="#fff" /></button></view><text class="risk-tip">AI 可能会出错，请核实重要信息。</text>
          </view>
          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="message.role === 'user' ? 'message-row is-user' : 'message-row'"><view v-if="message.role !== 'user'" class="avatar">AI</view><view class="message-main"><view class="message-meta"><text>{{ message.role === 'user' ? '采购主管' : '采购助手' }}</text><text>{{ formatTime(message.createdAt) }}</text><text v-if="message.role === 'user'" class="me-badge">我</text></view><view :class="message.role === 'user' ? 'bubble user-bubble' : 'bubble ai-bubble'"><text v-if="message.content" class="message-text">{{ message.content }}</text><view v-for="(widget, widgetIndex) in message.widgets" :key="`${index}-${widgetIndex}`" class="widget-card"><text class="widget-title">{{ widgetTitle(widget) }}</text><text v-if="widgetSubtitle(widget)" class="widget-subtitle">{{ widgetSubtitle(widget) }}</text><view v-for="(section, sectionIndex) in widgetSections(widget)" :key="`${index}-${widgetIndex}-${sectionIndex}`" class="widget-section"><text>{{ sectionTitle(section) }}</text><text v-for="(row, rowIndex) in sectionRows(section).slice(0, 6)" :key="rowIndex" class="widget-row">{{ rowText(row) }}</text></view></view></view></view></view>
          <view id="bottom-anchor" class="bottom-anchor" />
        </view>
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat' && messages.length" class="input-bar"><view class="textbox"><textarea v-model="inputText" class="message-input" auto-height maxlength="-1" confirm-type="send" placeholder="输入采购主管相关问题..." placeholder-class="message-input-placeholder" @confirm="sendMessage" /></view><button class="send-btn" :disabled="!canSend" @click="sendMessage">发送</button></view>

    <uni-popup ref="sessionDrawer" type="left"><view class="session-drawer"><view class="drawer-head"><text class="drawer-title">采购主管</text><button class="drawer-close" @click="closeSessionDrawer"><uni-icons type="closeempty" size="24" color="#64748b" /></button></view><view class="drawer-nav"><button :class="drawerModeClass('approval')" @click="openApproval"><uni-icons type="checkbox" size="17" color="#0f172a" /><text>审批待办</text></button><button :class="drawerModeClass('overview')" @click="openOverview"><uni-icons type="list" size="17" color="#0f172a" /><text>主管总览</text></button><button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat"><uni-icons type="plusempty" size="17" color="#0f172a" /><text>新对话</text></button></view><view class="drawer-section"><view class="drawer-section-title"><uni-icons type="chat" size="17" color="#64748b" /><text>历史记录</text></view><view v-if="historyLoading" class="session-empty">正在读取历史...</view><view v-else-if="!localSessions.length" class="session-empty">暂无历史会话</view><view v-for="session in localSessions" :key="session.id" class="session-item" @click="openHistorySession(session)"><view><text>{{ session.title }}</text><text>{{ relativeTime(session.updatedAt) }}</text></view><button @click.stop="deleteHistorySession(session)"><uni-icons type="trash" size="16" color="#94a3b8" /></button></view></view></view></uni-popup>

    <uni-popup ref="approvalPopup" type="bottom"><view class="detail-popup"><view class="popup-head"><view><text>审批详情</text><text>{{ selectedApproval ? approvalNo(selectedApproval) : '' }}</text></view><button @click="closeApprovalDetail"><uni-icons type="closeempty" size="22" color="#64748b" /></button></view><scroll-view scroll-y class="detail-scroll"><view v-if="detailLoading" class="state-card">正在读取审批详情...</view><view v-else><view v-if="approvalDetailEntries.length" class="detail-grid"><view v-for="entry in approvalDetailEntries" :key="entry.key"><text>{{ entry.label }}</text><text>{{ entry.value }}</text></view></view><view v-if="approvalDetailRows.length" class="detail-rows"><text class="detail-section-title">明细</text><view v-for="(row, index) in approvalDetailRows.slice(0, 20)" :key="index" class="detail-row"><text>{{ rowText(row) }}</text></view></view><textarea v-model="approvalComment" class="approval-comment" auto-height maxlength="500" placeholder="审批意见（驳回时请填写）" /></view></scroll-view><view class="approval-actions"><button class="reject-btn" :disabled="detailLoading || actionLoading" @click="submitApproval('reject')">驳回</button><button class="approve-btn" :disabled="detailLoading || actionLoading" @click="submitApproval('approve')">{{ actionLoading ? '提交中...' : '批准' }}</button></view></view></uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { purchaseManagerAiConversationApi } from '../../../api/purchase/managerAiConversation'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const currentMode = ref('approval')
const sessionId = ref('')
const residentSessionId = ref('')
const sessionState = ref({})
const messages = ref([])
const inputText = ref('')
const chatLoading = ref(false)
const sending = ref(false)
const approvalLoading = ref(false)
const approvalError = ref('')
const roleQueueItems = ref([])
const overviewLoading = ref(false)
const overviewError = ref('')
const localSessions = ref([])
const historyLoading = ref(false)
const selectedApproval = ref(null)
const approvalDetail = ref({})
const approvalComment = ref('')
const detailLoading = ref(false)
const actionLoading = ref(false)
const sessionDrawer = ref(null)
const approvalPopup = ref(null)
const scrollIntoView = ref('')

const canSend = computed(() => inputText.value.trim().length > 0 && !sending.value)
const approvalRows = computed(() => normalizeList(approvalState().rows || approvalState().items || approvalState().tasks))
const pageTitle = computed(() => currentMode.value === 'approval' ? '采购主管审批待办' : currentMode.value === 'overview' ? '采购主管总览' : '采购主管工作台')
const approvalUpdatedLabel = computed(() => formatDate(approvalState().updatedAt || approvalState().updated_at))
const approvalDetailEntries = computed(() => detailEntries(approvalDetail.value))
const approvalDetailRows = computed(() => normalizeList(approvalDetail.value.items || approvalDetail.value.rows || approvalDetail.value.details || approvalDetail.value.materials))

function firstText(...values) { for (const value of values) if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim(); return '' }
function record(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : {} }
function normalizeList(value) { if (Array.isArray(value)) return value; if (Array.isArray(value?.data)) return value.data; if (Array.isArray(value?.items)) return value.items; if (Array.isArray(value?.rows)) return value.rows; if (Array.isArray(value?.tasks)) return value.tasks; return [] }
function modeClass(mode) { return currentMode.value === mode ? 'mode-tab active' : 'mode-tab' }
function drawerModeClass(mode) { return currentMode.value === mode ? 'drawer-link active' : 'drawer-link' }
function approvalState() { const state = record(sessionState.value); return record(state.approvalState || state.approval_state || state) }
function approvalKey(row = {}) { return firstText(row.requestId, row.request_id, row.taskId, row.task_id, row.id, row.businessNo, JSON.stringify(row)) }
function approvalNo(row = {}) { return firstText(row.requestNo, row.request_no, row.businessNo, row.business_no, row.orderNo, row.order_no, row.title, '待审批单据') }
function approvalTitle(row = {}) { return firstText(row.title, row.summary, row.description, row.businessType, '采购审批') }
function approvalStatus(row = {}) { return firstText(row.statusLabel, row.status_label, row.status, row.nextActionLabel, '待审批') }
function approvalBusinessType(row = {}) { return firstText(row.businessTypeLabel, row.business_type_label, row.businessType, row.processName, '采购审批') }
function approvalMoldNo(row = {}) { return firstText(row.moldNo, row.mold_no, row.moldCode, row.mold_code) }
function approvalAmount(row = {}) { const amount = firstText(row.amount, row.totalAmount, row.total_amount, row.price); return amount ? `金额 ${amount}` : '' }
function approvalSummary(row = {}) { return firstText(row.summary, row.description, row.supplierName, row.nextActionLabel, '点击查看审批详情') }
function taskKey(task = {}) { return firstText(task.id, task.taskId, task.task_id, task.requestId, task.request_id, JSON.stringify(task)) }
function taskTitle(task = {}) { return firstText(task.title, task.name, task.businessNo, task.requestNo, '采购主管待办') }
function taskSummary(task = {}) { return firstText(task.summary, task.description, task.nextActionLabel, task.statusLabel, '点击查看详情') }
function formatDate(value) { if (!value) return '-'; const date = new Date(value); if (Number.isNaN(date.getTime())) return String(value); return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}` }
function formatTime(value) { return formatDate(value) }
function relativeTime(value) { return formatDate(value) }
function normalizeMessage(raw = {}) { const meta = record(raw.metadata || raw.state); return { role: firstText(raw.role, raw.type).includes('user') ? 'user' : firstText(raw.role, raw.type, 'assistant'), content: firstText(raw.content, raw.text, raw.message), createdAt: firstText(raw.createdAt, raw.created_at, raw.time, raw.timestamp, new Date().toISOString()), widgets: normalizeList(raw.widgets || raw.uiWidgets || raw.ui_widgets || raw.messageWidgets || meta.widgets) } }
function messageKey(message, index) { return `${message.createdAt || index}-${index}` }
function applySession(response) { const data = response?.data || {}; sessionState.value = response?.state || data.state || data.session?.state || sessionState.value; const source = sessionState.value.messages || data.messages || data.message_list || data.conversation?.messages; if (source) messages.value = normalizeList(source).map(normalizeMessage); scrollToBottom() }
function applyActionResponse(response) { const data = record(response?.data); const state = response?.state || data.state; if (state) sessionState.value = state; const payload = record(data.data); const approval = data.approvalState || data.approval_state || payload.approvalState || payload.approval_state; if (approval && typeof approval === 'object') sessionState.value = { ...record(sessionState.value), approvalState: approval }; const detail = data.detail || data.detailWidget || payload.detail || payload.detailWidget; if (detail && typeof detail === 'object') approvalDetail.value = detail; if (data.message || data.assistantMessage) messages.value.push(normalizeMessage({ role: 'assistant', content: data.message || data.assistantMessage, createdAt: new Date().toISOString() })) }
function scrollToBottom() { nextTick(() => { scrollIntoView.value = ''; nextTick(() => { scrollIntoView.value = 'bottom-anchor' }) }) }

async function ensureResidentSession() { if (residentSessionId.value) return residentSessionId.value; const result = await purchaseManagerAiConversationApi.getResidentSession(); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '加载采购主管会话失败'); residentSessionId.value = firstText(result.data?.session_id, result.data?.id, result.data?.session?.id, result.data?.session?.session_id); sessionState.value = result.state || result.data?.state || result.data?.session?.state || {}; return residentSessionId.value }
async function ensureChatSession(title = '采购主管对话') { if (sessionId.value) return sessionId.value; const result = await purchaseManagerAiConversationApi.createChatSession(title); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '创建采购主管会话失败'); sessionId.value = firstText(result.data?.session_id, result.data?.id); applySession(result); return sessionId.value }
async function loadApprovalInbox() { approvalLoading.value = true; approvalError.value = ''; try { const id = await ensureResidentSession(); const result = await purchaseManagerAiConversationApi.bootstrapApproval(id); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取审批待办失败'); applyActionResponse(result) } catch (error) { approvalError.value = error?.message || '读取审批待办失败' } finally { approvalLoading.value = false } }
async function loadOverview() { overviewLoading.value = true; overviewError.value = ''; try { await Promise.all([loadApprovalInbox(), loadRoleQueue()]) } catch (error) { overviewError.value = error?.message || '加载主管总览失败' } finally { overviewLoading.value = false } }
async function loadRoleQueue() { try { const result = await purchaseManagerAiConversationApi.getRoleQueueSummary(); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取主管待办失败'); roleQueueItems.value = normalizeList(result.data?.items || result.data?.tasks || result.data) } catch (error) { overviewError.value = error?.message || '读取主管待办失败'; roleQueueItems.value = [] } }
function openApproval() { closeSessionDrawer(); currentMode.value = 'approval'; loadApprovalInbox() }
function openOverview() { closeSessionDrawer(); currentMode.value = 'overview'; loadOverview() }
function startNewChat() { closeSessionDrawer(); currentMode.value = 'chat'; sessionId.value = ''; messages.value = []; inputText.value = '' }
function quickFill(text) { currentMode.value = 'chat'; inputText.value = text }
function askManager(text) { quickFill(text); sendMessage() }
async function openTask(task) { const requestId = firstText(task.requestId, task.request_id, task.payload?.requestId, task.payload?.request_id); if (requestId) { await openApprovalDetail({ ...record(task.payload), ...task, requestId }); return } quickFill(`${taskTitle(task)}：${taskSummary(task)}，请给出处理建议。`) }
async function openApprovalDetail(row) { const requestId = firstText(row.requestId, row.request_id, row.payload?.requestId, row.payload?.request_id); if (!requestId) { toast.showErrorToast('该待办缺少审批单据标识'); return } selectedApproval.value = row; approvalDetail.value = {}; approvalComment.value = ''; detailLoading.value = true; approvalPopup.value?.open('bottom'); try { const id = await ensureResidentSession(); const result = await purchaseManagerAiConversationApi.openApprovalDetail(id, { requestId, instanceId: row.instanceId || row.instance_id, taskId: row.taskId || row.task_id, sourceMode: row.sourceMode || row.source_mode, businessType: row.businessType || row.business_type, processCode: row.processCode || row.process_code }); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '读取审批详情失败'); applyActionResponse(result); const state = approvalState(); approvalDetail.value = record(state.detail || result.data?.detail || result.data?.data?.detail || approvalDetail.value) } catch (error) { toast.showErrorToast(error?.message || '读取审批详情失败') } finally { detailLoading.value = false } }
function closeApprovalDetail() { approvalPopup.value?.close() }
async function submitApproval(action) { if (!selectedApproval.value || actionLoading.value) return; if (action === 'reject' && !approvalComment.value.trim()) { toast.showErrorToast('驳回时请填写审批意见'); return } actionLoading.value = true; try { const row = selectedApproval.value; const id = await ensureResidentSession(); const result = await purchaseManagerAiConversationApi.submitApprovalAction(id, { action, requestId: firstText(row.requestId, row.request_id), taskId: firstText(row.taskId, row.task_id), sourceMode: firstText(row.sourceMode, row.source_mode), comment: approvalComment.value.trim() || undefined, approvalVersion: firstText(approvalDetail.value.approvalVersion, approvalDetail.value.approval_version, row.approvalVersion, row.approval_version), idempotencyKey: `purchase-manager-${firstText(row.requestId, row.request_id)}-${action}-${Date.now()}` }); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '提交审批失败'); applyActionResponse(result); toast.showSuccessToast(action === 'approve' ? '审批已提交' : '驳回已提交'); closeApprovalDetail(); await loadApprovalInbox() } catch (error) { toast.showErrorToast(error?.message || '提交审批失败') } finally { actionLoading.value = false } }
async function sendMessage() { const content = inputText.value.trim(); if (!content || sending.value) return; sending.value = true; inputText.value = ''; currentMode.value = 'chat'; messages.value.push({ role: 'user', content, createdAt: new Date().toISOString(), widgets: [] }); scrollToBottom(); try { const id = await ensureChatSession(content.slice(0, 30) || '采购主管对话'); const result = await purchaseManagerAiConversationApi.sendMessage(id, content); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || 'AI 回复失败'); const sessionResult = await purchaseManagerAiConversationApi.getSession(id); if (sessionResult.code === API_CODE_SUCCESS) applySession(sessionResult); await loadLocalSessions() } catch (error) { toast.showErrorToast(error?.message || '发送失败') } finally { sending.value = false } }
function openSessionDrawer() { loadLocalSessions(); sessionDrawer.value?.open('left') }
function closeSessionDrawer() { sessionDrawer.value?.close() }
async function loadLocalSessions() { historyLoading.value = true; try { const result = await purchaseManagerAiConversationApi.listSidebarSessionSummaries(); localSessions.value = result.code === API_CODE_SUCCESS ? normalizeList(result.data).map(normalizeSession) : [] } finally { historyLoading.value = false } }
function normalizeSession(session = {}) { return { id: firstText(session.sessionId, session.session_id, session.id), title: firstText(session.title, session.name, '采购主管对话'), updatedAt: firstText(session.updatedAt, session.updated_at, session.lastMessageAt, session.last_message_at, session.createdAt, session.created_at) } }
async function openHistorySession(session) { if (!session.id) return; closeSessionDrawer(); currentMode.value = 'chat'; chatLoading.value = true; try { const result = await purchaseManagerAiConversationApi.getSession(session.id); if (result.code !== API_CODE_SUCCESS) throw new Error(result.message || '加载历史会话失败'); sessionId.value = session.id; applySession(result) } catch (error) { toast.showErrorToast(error?.message || '加载历史会话失败') } finally { chatLoading.value = false } }
async function deleteHistorySession(session) { if (!session.id) return; const result = await purchaseManagerAiConversationApi.deleteSession(session.id); if (result.code === API_CODE_SUCCESS) { localSessions.value = localSessions.value.filter((item) => item.id !== session.id); if (sessionId.value === session.id) startNewChat() } else toast.showErrorToast(result.message || '删除会话失败') }
function widgetTitle(widget = {}) { return firstText(widget.title, widget.name, widget.type, '结果明细') }
function widgetSubtitle(widget = {}) { return firstText(widget.subtitle, widget.summary, widget.description) }
function widgetSections(widget = {}) { const sections = normalizeList(widget.sections); if (sections.length) return sections; const rows = normalizeList(widget.rows || widget.items || widget.data); return rows.length ? [{ title: '明细', rows }] : [] }
function sectionTitle(section = {}) { return firstText(section.title, section.label, section.name, '明细') }
function sectionRows(section = {}) { return normalizeList(section.rows || section.items || section.data) }
function rowText(row) { if (typeof row !== 'object' || row === null) return String(row ?? '-'); return Object.entries(row).filter(([, value]) => value !== undefined && value !== null && typeof value !== 'object').slice(0, 5).map(([key, value]) => `${key}: ${value}`).join(' · ') || '-' }
function detailEntries(detail = {}) { const labels = { requestNo: '申请单号', request_no: '申请单号', orderNo: '订单号', order_no: '订单号', moldNo: '模号', mold_no: '模号', supplierName: '供应商', supplier_name: '供应商', status: '状态', totalAmount: '总金额', total_amount: '总金额', expectedDate: '期望交期', expected_date: '期望交期' }; return Object.entries(record(detail)).filter(([key, value]) => value !== undefined && value !== null && value !== '' && typeof value !== 'object' && !['id', 'requestId', 'request_id', 'taskId', 'task_id'].includes(key)).slice(0, 12).map(([key, value]) => ({ key, label: labels[key] || key, value: String(value) })) }
function goBack() { uni.navigateBack({ delta: 1 }) }
onLoad(() => {
  uni.redirectTo({ url: '/pages/purchase/aiConversation/index?roleKey=purchase_manager' })
})
onShow(() => {})
</script>

<style scoped>
.page{height:100vh;background:#f8fafc;color:#0f172a;display:flex;flex-direction:column}.top-title{height:76rpx;padding:0 24rpx;display:flex;align-items:center;gap:16rpx;background:#fff;font-size:30rpx;font-weight:900}.back-btn,.icon-btn,.icon-refresh,.drawer-close{margin:0;padding:0;border:0;background:transparent}.back-btn{width:48rpx;height:48rpx}.chat-head{display:flex;align-items:center;gap:14rpx;padding:22rpx 24rpx 16rpx;background:#fff;border-top:1rpx solid #f1f5f9}.icon-btn{width:58rpx;height:58rpx;border-radius:50%;background:#f1f5f9}.chat-title-wrap{display:grid;gap:4rpx}.chat-title{font-size:32rpx;font-weight:900}.chat-subtitle,.view-subtitle,.panel-subtitle{font-size:22rpx;color:#64748b}.mode-tabs{display:flex;gap:12rpx;padding:14rpx 22rpx;background:#fff;border-top:1rpx solid #e2e8f0}.mode-tab{flex:1;height:64rpx;margin:0;padding:0;border:0;border-radius:12rpx;background:#f1f5f9;display:flex;align-items:center;justify-content:center;gap:8rpx;font-size:24rpx;font-weight:800}.mode-tab.active{background:#dbeafe;color:#1d4ed8}.content-scroll{flex:1;min-height:0}.content-inner{padding:22rpx 22rpx calc(132rpx + env(safe-area-inset-bottom))}.page-title-row,.panel-head,.approval-card-top,.approval-card-foot,.popup-head,.drawer-head,.queue-card,.session-item{display:flex;align-items:center;justify-content:space-between;gap:14rpx}.page-title-row{margin-bottom:18rpx}.view-title{font-size:32rpx;font-weight:900}.icon-refresh{width:58rpx;height:58rpx;border-radius:50%;background:#eef2f7}.state-card{padding:26rpx;border:1rpx solid #dbe4ef;border-radius:14rpx;background:#fff;color:#64748b;font-size:25rpx}.state-card.error{border-color:#fecaca;background:#fff1f2;color:#dc2626}.state-card.empty{text-align:center}.approval-list{display:grid;gap:16rpx}.approval-card,.queue-card{width:100%;margin:0;padding:22rpx;border:1rpx solid #dbe4ef;border-radius:16rpx;background:#fff;text-align:left}.approval-card{display:grid;gap:12rpx}.approval-no,.panel-title{font-size:28rpx;font-weight:900}.approval-title{font-size:25rpx;font-weight:700}.approval-meta{display:flex;flex-wrap:wrap;gap:10rpx;color:#64748b;font-size:21rpx}.approval-card-foot{color:#64748b;font-size:22rpx}.status-pill{padding:5rpx 12rpx;border-radius:999rpx;background:#fef3c7;color:#92400e;font-size:20rpx}.summary-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12rpx;margin-bottom:16rpx}.summary-grid view{display:grid;gap:8rpx;padding:20rpx 12rpx;border-radius:14rpx;background:#fff;text-align:center}.summary-grid view text:first-child{font-size:32rpx;font-weight:900;color:#2563eb}.summary-grid view text:last-child{font-size:21rpx;color:#64748b}.panel{display:grid;gap:16rpx;margin-bottom:16rpx;padding:20rpx;border:1rpx solid #dbe4ef;border-radius:16rpx;background:#fff}.queue-card{padding:16rpx;border-radius:12rpx}.queue-card view{display:grid;gap:6rpx}.queue-card text:first-child{font-size:25rpx;font-weight:800}.queue-card text:last-child{font-size:22rpx;color:#64748b}.quick-action-row{display:flex;flex-wrap:wrap;gap:10rpx}.quick-action-btn{width:auto;height:54rpx;margin:0;padding:0 16rpx;border:1rpx solid #bfdbfe;border-radius:999rpx;background:#f8fbff;display:flex;align-items:center;gap:8rpx;color:#2563eb;font-size:22rpx;font-weight:800}.new-chat-home{display:grid;gap:18rpx}.guide-card{padding:18rpx 20rpx;border:1rpx solid #93c5fd;border-radius:12rpx;background:#eff6ff;display:flex;gap:12rpx;font-size:24rpx;line-height:1.6}.composer-card{position:relative;min-height:190rpx;padding:24rpx 86rpx 24rpx 24rpx;border-radius:18rpx;background:#fff;border:1rpx solid #dbe4ef}.home-input{width:100%;min-height:68rpx;margin-top:16rpx;padding:0;border:0;font-size:27rpx;line-height:1.55}.home-input-placeholder{color:#94a3b8}.round-send-btn{position:absolute;right:22rpx;bottom:22rpx;width:58rpx;height:58rpx;margin:0;padding:0;border:0;border-radius:50%;background:#111827;display:flex;align-items:center;justify-content:center}.round-send-btn[disabled],.send-btn[disabled]{background:#e5e7eb;color:#94a3b8}.risk-tip{font-size:21rpx;color:#64748b}.message-row{display:flex;align-items:flex-start;margin-bottom:24rpx}.message-row.is-user{flex-direction:row-reverse}.avatar{width:56rpx;height:56rpx;border-radius:50%;background:#3f7d6d;color:#fff;font-size:22rpx;font-weight:900;display:flex;align-items:center;justify-content:center}.message-main{max-width:84%;min-width:0;margin-left:12rpx}.is-user .message-main{margin-left:0;margin-right:12rpx;display:flex;flex-direction:column;align-items:flex-end}.message-meta{display:flex;align-items:center;gap:8rpx;margin-bottom:6rpx;color:#64748b;font-size:20rpx}.me-badge{width:48rpx;height:48rpx;border-radius:50%;background:#2563eb;color:#fff!important;display:flex;align-items:center;justify-content:center}.bubble{padding:18rpx 20rpx;border-radius:14rpx;font-size:26rpx;line-height:1.55}.ai-bubble{background:#fff}.user-bubble{background:#2563eb;color:#fff}.widget-card{display:grid;gap:10rpx;margin-top:12rpx;padding:14rpx;border-radius:10rpx;background:#f8fafc;color:#0f172a}.widget-title{font-size:23rpx;font-weight:900}.widget-subtitle,.widget-row{font-size:21rpx;color:#475569}.widget-section{display:grid;gap:6rpx;padding-top:8rpx;border-top:1rpx solid #e2e8f0}.widget-section>text:first-child{font-size:22rpx;font-weight:800}.input-bar{display:flex;gap:14rpx;padding:18rpx 20rpx calc(18rpx + env(safe-area-inset-bottom));border-top:1rpx solid #dbe4ef;background:#f8fafc}.textbox{flex:1;min-height:40px;padding:10rpx 16rpx;border-radius:14rpx;background:#fff}.message-input{width:100%;min-height:24px;padding:0;border:0;font-size:26rpx;line-height:24px}.send-btn{width:132rpx;height:40px;margin:0;border:0;border-radius:14rpx;background:#2563eb;color:#fff;font-size:26rpx;font-weight:900}.session-drawer{width:560rpx;max-width:82vw;height:100vh;padding:24rpx 20rpx;background:#f8fafc;box-sizing:border-box}.drawer-head{padding-bottom:18rpx;border-bottom:1rpx solid #e2e8f0}.drawer-title{font-size:30rpx;font-weight:900}.drawer-close{width:58rpx;height:58rpx;border-radius:50%;background:#eef2f7}.drawer-nav{padding:18rpx 0;border-bottom:1rpx solid #e2e8f0}.drawer-link{width:100%;height:72rpx;margin:0 0 10rpx;padding:0 18rpx;border:0;border-radius:10rpx;background:transparent;display:flex;align-items:center;justify-content:flex-start;gap:12rpx;font-size:25rpx;font-weight:900}.drawer-link.active{background:#dbe7f6}.drawer-section{padding-top:18rpx}.drawer-section-title{display:flex;gap:10rpx;padding:0 14rpx 14rpx;color:#64748b;font-size:27rpx;font-weight:900}.session-empty{padding:16rpx 14rpx;color:#94a3b8;font-size:24rpx}.session-item{width:100%;margin:0;padding:14rpx;border:0;border-top:1rpx solid #e2e8f0;background:transparent;text-align:left}.session-item>view{display:grid;gap:4rpx;min-width:0}.session-item text:first-child{font-size:23rpx;font-weight:800;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.session-item text:last-child{font-size:20rpx;color:#94a3b8}.session-item button{width:48rpx;height:48rpx;margin:0;padding:0;border:0;background:transparent}.detail-popup{height:78vh;padding:24rpx 22rpx calc(20rpx + env(safe-area-inset-bottom));border-radius:24rpx 24rpx 0 0;background:#f8fafc;box-sizing:border-box;display:flex;flex-direction:column}.popup-head{padding-bottom:18rpx;border-bottom:1rpx solid #dbe4ef}.popup-head view{display:grid;gap:4rpx}.popup-head text:first-child{font-size:30rpx;font-weight:900}.popup-head text:last-child{font-size:22rpx;color:#64748b}.popup-head button{width:52rpx;height:52rpx;margin:0;padding:0;border:0;border-radius:50%;background:#eef2f7}.detail-scroll{flex:1;min-height:0;padding:18rpx 0}.detail-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12rpx}.detail-grid view{display:grid;gap:6rpx;padding:14rpx;border:1rpx solid #e2e8f0;border-radius:12rpx;background:#fff}.detail-grid text:first-child{font-size:20rpx;color:#64748b}.detail-grid text:last-child{font-size:23rpx;font-weight:800;word-break:break-all}.detail-rows{display:grid;gap:10rpx;margin-top:18rpx}.detail-section-title{font-size:26rpx;font-weight:900}.detail-row{padding:14rpx;border-radius:10rpx;background:#fff;font-size:22rpx;color:#334155;line-height:1.5}.approval-comment{width:100%;min-height:110rpx;margin-top:18rpx;padding:16rpx;box-sizing:border-box;border:1rpx solid #cbd5e1;border-radius:12rpx;background:#fff;font-size:24rpx}.approval-actions{display:flex;gap:14rpx;padding-top:16rpx}.approval-actions button{flex:1;height:76rpx;margin:0;border:0;border-radius:12rpx;font-size:27rpx;font-weight:900}.reject-btn{background:#fee2e2;color:#b91c1c}.approve-btn{background:#2563eb;color:#fff}
</style>
