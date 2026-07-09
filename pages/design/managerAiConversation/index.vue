<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">设计主管AI对话</text>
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

    <scroll-view class="content-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="content-inner">
        <view v-if="currentMode === 'todo'" class="todo-page">
          <view class="page-title-row">
            <text class="view-title">设计主管待办事项</text>
          </view>

          <view class="erp-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">ERP 业务待办</text>
                <text class="panel-subtitle">{{ erpTodoLoading ? '正在读取' : `${displayErpTodoRows.length} 项需要处理` }}</text>
              </view>
              <button class="small-btn" :disabled="todoBusy" @click="loadTodoPage">
                <uni-icons type="list" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="erpTodoError && !displayErpTodoRows.length" class="state-card error">{{ erpTodoError }}</view>
            <view v-else-if="erpTodoLoading && !displayErpTodoRows.length" class="state-card">正在读取 ERP 业务待办...</view>
            <view v-else-if="displayErpTodoRows.length" class="erp-list">
              <button
                v-for="todo in displayErpTodoRows"
                :key="approvalKey(todo)"
                class="erp-card"
                @click="openApprovalDetail(todo)"
              >
                <view class="erp-card-main">
                  <text>{{ approvalRequestNo(todo) }}</text>
                  <text>设计审批: {{ approvalRequestNo(todo) }}</text>
                </view>
                <text>{{ approvalTitle(todo) }}</text>
              </button>
            </view>
            <view v-else class="state-card">暂无 ERP 业务待办。</view>
          </view>

          <view class="task-panel">
            <view class="panel-head">
              <view>
                <text class="panel-title">当前待办任务</text>
                <text class="panel-subtitle">没有需要处理的任务卡</text>
              </view>
              <button class="small-btn" :disabled="roleQueueLoading" @click="loadRoleQueue">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
            </view>
            <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
            <view v-else-if="roleQueueLoading && !visibleRoleTasks.length" class="state-card">正在读取当前待办...</view>
            <view v-else-if="!visibleRoleTasks.length" class="empty-card">
              <uni-icons type="list" size="19" color="#64748b" />
              <view>
                <text>暂无待办任务</text>
                <text>当前没有需要审批的设计单，设计审批通知请查看右上角铃铛。</text>
              </view>
            </view>
            <view v-else class="task-list">
              <button v-for="task in visibleRoleTasks" :key="taskKey(task)" class="task-card" @click="openApprovalDetail(task)">
                <view>
                  <text>{{ displayValue(firstText(task.title, task.name, approvalRequestNo(task)), '设计主管任务') }}</text>
                  <text>{{ displayValue(firstText(task.summary, task.description, approvalTitle(task)), '待处理') }}</text>
                </view>
                <uni-icons type="right" size="15" color="#94a3b8" />
              </button>
            </view>
          </view>

          <view class="approval-panel">
            <view class="approval-head">
              <view class="approval-icon">
                <uni-icons type="checkbox" size="18" color="#2563eb" />
              </view>
              <view>
                <text class="panel-title">审批工具</text>
                <text class="panel-subtitle">设计主管审批待处理 {{ approvalToolRows.length }} / {{ approvalTotalText }}</text>
              </view>
              <button class="icon-refresh" :disabled="approvalLoading" @click="loadApprovalInbox">
                <uni-icons type="refreshempty" size="15" color="#334155" />
              </button>
            </view>
            <view class="approval-body">
              <view class="approval-group-title">
                <view>
                  <text>待审批单据</text>
                  <text>点击单据进入审批详情</text>
                </view>
                <text>{{ approvalToolRows.length }} 项</text>
              </view>
              <view v-if="approvalLoading && !approvalToolRows.length" class="state-card">正在读取审批待办...</view>
              <view v-else-if="!approvalToolRows.length" class="state-card">暂无需要审批的单据。</view>
              <view v-else class="approval-chip-list">
                <button
                  v-for="row in approvalToolRows"
                  :key="approvalKey(row)"
                  class="approval-chip"
                  @click="openApprovalDetail(row)"
                >
                  <text>{{ approvalRequestNo(row) }}</text>
                  <text>{{ approvalTitle(row) }}</text>
                </button>
              </view>
            </view>
          </view>
        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="orderQueryDraft" confirm-type="search" placeholder="查询设计单、模号、采购申请、订单、零件、供应商" @confirm="applyOrderQuery" />
            <button class="query-btn" :disabled="orderLoading" @click="applyOrderQuery">查询</button>
          </view>

          <view class="order-panel">
            <view class="order-summary">
              <view class="order-summary-icon">
                <uni-icons type="search" size="17" color="#64748b" />
              </view>
              <view>
                <text>{{ designOrderGroups.length }} 个模号分组</text>
                <text>{{ orderRows.length }} 个单据</text>
              </view>
              <button class="icon-refresh" :disabled="orderLoading" @click="loadDesignOrders">
                <uni-icons type="refreshempty" size="15" color="#334155" />
              </button>
            </view>

            <view v-if="orderError" class="state-card error">{{ orderError }}</view>
            <view v-else-if="orderLoading && !orderRows.length" class="state-card">正在加载设计订单...</view>
            <view v-else-if="!orderRows.length" class="state-card">当前暂无可展示的设计订单。</view>
            <view v-else class="design-order-groups">
              <view v-for="group in designOrderGroups" :key="group.moldNo" class="design-order-group">
                <button class="group-head" @click="toggleMoldGroup(group.moldNo)">
                  <uni-icons :type="expandedMolds[group.moldNo] ? 'bottom' : 'right'" size="15" color="#334155" />
                  <text>{{ group.moldNo }}</text>
                </button>
                <view v-if="expandedMolds[group.moldNo]" class="order-list">
                  <view v-for="row in group.rows" :key="designOrderId(row)" class="order-card">
                    <button class="order-card-main" @click="toggleOrderDetail(row)">
                      <view>
                        <text>{{ designOrderNo(row) }}（{{ designOrderType(row) }}）</text>
                        <text>最后修改 {{ formatDateTime(designOrderUpdatedAt(row)) }}</text>
                      </view>
                      <view>
                        <text>{{ approvalNodeLabel(row) }}</text>
                        <text class="status-pill">{{ designOrderStatus(row) }}</text>
                      </view>
                    </button>
                    <view v-if="expandedOrders[designOrderId(row)]" class="order-detail">
                      <view v-if="orderDetailLoading[designOrderId(row)]" class="detail-empty">正在读取 ERP 明细...</view>
                      <view v-else>
                        <view class="detail-stats">
                          <view>
                            <text>模号</text>
                            <text>{{ designOrderMold(row) }}</text>
                          </view>
                          <view>
                            <text>类型</text>
                            <text>{{ designOrderType(row) }}</text>
                          </view>
                          <view>
                            <text>物料数</text>
                            <text>{{ detailItems(orderDetails[designOrderId(row)]).length || designOrderItemCount(row) }}</text>
                          </view>
                        </view>
                      </view>
                    </view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else class="chat-page">
          <view v-if="!messages.length && !loading" class="new-chat-home">
            <text class="view-title">设计主管工作台</text>
            <view class="guide-card">
              <uni-icons type="compose" size="18" color="#2563eb" />
              <text>你可以直接输入设计主管相关问题，我会按当前角色职责整理查询、风险和下一步建议。</text>
            </view>
            <view class="composer-card">
              <view class="quick-action-row">
                <button class="quick-action-btn" @click="quickFill('查询审批详情')">
                  <uni-icons type="gear" size="15" color="#475569" />
                  <text>库存查询</text>
                </button>
              </view>
              <textarea
                v-model="inputText"
                class="home-input"
                auto-height
                maxlength="-1"
                confirm-type="send"
                placeholder="可查询审批详情、整理风险或说明处理意见..."
                placeholder-class="home-input-placeholder"
                @confirm="sendMessage"
              />
              <button class="round-send-btn" :disabled="!canSend" @click="sendMessage">
                <uni-icons type="up" size="22" color="#fff" />
              </button>
            </view>
            <text class="risk-tip">AI 可能会出错，请核实重要信息。</text>
          </view>

          <view v-if="loading && !messages.length" class="state-card">加载设计主管 AI 对话中...</view>

          <view
            v-for="(message, index) in messages"
            :id="`msg-${index}`"
            :key="messageKey(message, index)"
            :class="message.role === 'user' ? 'message-row is-user' : 'message-row'"
          >
            <view v-if="message.role !== 'user'" class="avatar">AI</view>
            <view class="message-main">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '设计主管' : '设计主管助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
                <text v-if="message.role === 'user'" class="me-badge">我</text>
              </view>
              <view :class="message.role === 'user' ? 'bubble user-bubble' : 'bubble ai-bubble'">
                <text v-if="message.content" class="message-text">{{ message.content }}</text>
                <view v-if="message.widgets.length" class="widget-list">
                  <view v-for="(widget, widgetIndex) in message.widgets" :key="`widget-${index}-${widgetIndex}`" class="widget-card">
                    <text>{{ displayValue(firstText(widget.title, widget.label), 'AI 结果') }}</text>
                    <text>{{ displayValue(firstText(widget.description, widget.summary), '') }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>

          <view v-if="sending" class="message-row">
            <view class="avatar">AI</view>
            <view class="bubble ai-bubble typing-bubble">
              <view class="typing-dots">
                <text></text>
                <text></text>
                <text></text>
              </view>
            </view>
          </view>
          <view id="bottom-anchor" class="bottom-anchor" />
        </view>
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat' && messages.length" class="input-bar">
      <view class="textbox">
        <textarea
          v-model="inputText"
          class="message-input"
          auto-height
          maxlength="-1"
          confirm-type="send"
          placeholder="输入设计主管相关问题..."
          placeholder-class="message-input-placeholder"
          @confirm="sendMessage"
        />
      </view>
      <button class="send-btn" :disabled="!canSend" @click="sendMessage">发送</button>
    </view>

    <uni-popup ref="sessionDrawer" type="left">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">设计主管</text>
          <button class="drawer-close" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="drawerModeClass('todo')" @click="openTodo">
            <uni-icons type="checkbox" size="17" color="#0f172a" />
            <text>待办事项</text>
          </button>
          <button :class="drawerModeClass('orderCenter')" @click="openOrderCenter">
            <uni-icons type="list" size="17" color="#0f172a" />
            <text>订单中心</text>
          </button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat">
            <uni-icons type="plusempty" size="17" color="#0f172a" />
            <text>新对话</text>
          </button>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title">
            <uni-icons type="chat" size="17" color="#64748b" />
            <text>历史记录</text>
          </view>
          <view v-if="historyLoading" class="session-empty">正在读取历史...</view>
          <view v-else-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-label">{{ group.label }}</text>
            <view v-for="item in group.items" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'">
              <view class="session-item-main" @click="openHistorySession(item)">
                <text class="session-title">{{ item.title || '设计主管对话' }}</text>
                <text class="session-time">{{ item.timeLabel }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)">
                <uni-icons type="trash" size="15" color="#94a3b8" />
              </button>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="approvalPopup" type="bottom">
      <view class="approval-popup">
        <view class="popup-head">
          <view>
            <text class="popup-title">审批详情</text>
            <text class="popup-subtitle">{{ approvalRequestNo(activeApprovalDetail) || '设计主管审批' }}</text>
          </view>
          <button class="drawer-close" @click="approvalPopup?.close()">
            <uni-icons type="closeempty" size="24" color="#64748b" />
          </button>
        </view>
        <scroll-view class="popup-body" scroll-y>
          <view class="approval-detail-hero">
            <view>
              <text>{{ approvalSummary.businessLabel }}</text>
              <text>{{ approvalSummary.headline }}</text>
              <text>{{ approvalSummary.requestNo }}</text>
            </view>
            <text class="status-pill warning">{{ approvalSummary.statusLabel }}</text>
          </view>
          <view class="approval-detail-grid">
            <view v-for="item in approvalSummary.meta" :key="item.label">
              <text>{{ item.label }}</text>
              <text>{{ item.value }}</text>
            </view>
          </view>
          <view class="approval-section">
            <text class="section-title">{{ approvalLabels.workflow }}</text>
            <view v-if="approvalDetailLoading" class="approval-empty">{{ approvalLabels.loadingWorkflow }}</view>
            <view v-else-if="!approvalWorkflowRows.length" class="approval-empty">{{ approvalLabels.emptyWorkflow }}</view>
            <view v-else class="approval-timeline">
              <view v-for="(node, index) in approvalWorkflowRows" :key="`approval-node-${index}`" :class="`approval-node tone-${node.tone}`">
                <view class="approval-node-dot" />
                <view class="approval-node-card">
                  <view class="approval-node-head">
                    <view>
                      <text>{{ node.title }}</text>
                      <text>{{ node.status }}</text>
                    </view>
                    <text v-if="node.time">{{ node.time }}</text>
                  </view>
                  <view v-if="node.people" class="approval-node-person">
                    <text class="approval-avatar">{{ node.avatar }}</text>
                    <view>
                      <text>{{ node.people }}</text>
                      <text>{{ node.assigneeStatus }}</text>
                    </view>
                    <button v-if="node.materialButton" class="material-link" @click="openApprovalMaterial(node.materialButton)">
                      <uni-icons type="paperclip" size="14" color="#2563eb" />
                      <text>{{ node.materialButton }}</text>
                    </button>
                  </view>
                  <view v-if="node.comment" class="approval-node-comment">
                    <text>{{ approvalLabels.comment }}</text>
                    <text>{{ node.comment }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
          <view class="approval-section">
            <text class="section-title">{{ approvalLabels.records }}</text>
            <view class="approval-empty">{{ approvalLabels.emptyRecords }}</view>
          </view>
          <view class="approval-section">
            <text class="section-title">{{ approvalLabels.commentTitle }}</text>
            <textarea v-model="approvalComment" class="approval-comment" auto-height maxlength="300" :placeholder="approvalLabels.commentPlaceholder" />
          </view>
        </scroll-view>
        <view class="approval-actions">
          <button class="reject-btn" :disabled="approvalActionLoading" @click="submitApproval('reject')">驳回</button>
          <button class="approve-btn" :disabled="approvalActionLoading" @click="submitApproval('approve')">通过</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { designManagerAiConversationApi } from '../../../api/design/managerAiConversation'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const currentMode = ref('todo')
const sessionId = ref('')
const residentSessionId = ref('')
const sessionState = ref({})
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const sessionDrawer = ref(null)
const approvalPopup = ref(null)

const erpTodoRows = ref([])
const erpTodoLoading = ref(false)
const erpTodoError = ref('')
const roleQueueItems = ref([])
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const approvalRows = ref([])
const approvalTotal = ref(0)
const approvalLoading = ref(false)
const approvalActionLoading = ref(false)
const approvalDetailLoading = ref(false)
const activeApprovalDetail = ref(null)
const activeApprovalSelected = ref(null)
const activeApprovalWidget = ref(null)
const activeApprovalInteraction = ref(null)
const approvalComment = ref('')

const orderRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderQuery = ref('')
const orderQueryDraft = ref('')
const expandedMolds = ref({})
const expandedOrders = ref({})
const orderDetails = ref({})
const orderDetailLoading = ref({})

const localSessions = ref([])
const historyLoading = ref(false)
const LOCAL_SESSIONS_KEY = 'design_manager_ai_conversation_sessions'

const todoBusy = computed(() => erpTodoLoading.value || roleQueueLoading.value || approvalLoading.value)
const canSend = computed(() => inputText.value.trim().length > 0 && !sending.value && !approvalActionLoading.value)
const displayErpTodoRows = computed(() => erpTodoRows.value.length ? erpTodoRows.value : approvalRows.value)
const approvalToolRows = computed(() => approvalRows.value.length ? approvalRows.value : erpTodoRows.value)
const approvalTotalText = computed(() => Math.max(approvalToolRows.value.length, Number(approvalTotal.value) || 0))
const approvalMaterialSections = computed(() => approvalWidgetSections(activeApprovalWidget.value).filter((section) => !String(section.title || '').includes(approvalLabels.workflow)))
const approvalWorkflowRows = computed(() => normalizeWorkflowRows(activeApprovalDetail.value, approvalWidgetSections(activeApprovalWidget.value).filter((section) => String(section.title || '').includes(approvalLabels.workflow))))
const approvalSummary = computed(() => buildApprovalSummary(activeApprovalDetail.value, activeApprovalWidget.value, approvalWorkflowRows.value, activeApprovalSelected.value))
const visibleRoleTasks = computed(() => roleQueueItems.value.filter((task) => !isApprovalLikeTask(task)))
const designOrderGroups = computed(() => {
  const groups = new Map()
  orderRows.value.forEach((row) => {
    const moldNo = designOrderMold(row)
    if (!groups.has(moldNo)) groups.set(moldNo, [])
    groups.get(moldNo).push(row)
  })
  return Array.from(groups.entries()).map(([moldNo, rows]) => ({ moldNo, rows }))
})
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

function modeClass(mode) { return currentMode.value === mode ? 'mode-tab active' : 'mode-tab' }
function drawerModeClass(mode) { return currentMode.value === mode ? 'drawer-link active' : 'drawer-link' }
function firstText(...values) { for (const value of values) if (value !== undefined && value !== null && String(value).trim() !== '') return String(value).trim(); return '' }
function displayValue(value, fallback = '-') { return firstText(value) || fallback }
function record(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : {} }
function nonEmptyRecord(value) {
  const source = record(value)
  return Object.keys(source).length ? source : null
}
function booleanLike(value) {
  if (typeof value === 'boolean') return value
  const text = firstText(value).toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(text)) return true
  if (['false', '0', 'no', 'n'].includes(text)) return false
  return null
}
function normalizeList(value) {
  if (Array.isArray(value)) return value
  if (Array.isArray(value?.data)) return value.data
  if (Array.isArray(value?.data?.rows)) return value.data.rows
  if (Array.isArray(value?.data?.items)) return value.data.items
  if (Array.isArray(value?.rows)) return value.rows
  if (Array.isArray(value?.items)) return value.items
  if (Array.isArray(value?.tasks)) return value.tasks
  return []
}
function payloadOf(row = {}) {
  const payload = record(row.payload)
  return Object.keys(payload).length ? payload : row
}
function taskKey(task) { return firstText(task.id, task.task_id, task.taskId, task.source_biz_id, approvalRequestNo(task), Math.random()) }
function approvalRequestNo(row = {}) {
  const payload = payloadOf(row)
  const requestId = firstText(row.requestId, row.request_id, row.businessId, row.business_id, row.id, payload.requestId, payload.request_id, payload.businessId, payload.business_id, payload.id)
  return firstText(row.requestNo, row.request_no, row.businessNo, row.business_no, row.prNo, row.pr_no, row.orderNo, row.order_no, payload.requestNo, payload.request_no, payload.businessNo, payload.business_no, payload.prNo, payload.pr_no, payload.orderNo, payload.order_no, requestId ? `审批 ${requestId}` : '')
}
function approvalMoldNo(row = {}) {
  const payload = payloadOf(row)
  return firstText(row.moldCode, row.mold_code, row.moldNo, row.mold_no, row.modelNo, row.model_no, payload.moldCode, payload.mold_code, payload.moldNo, payload.mold_no, payload.modelNo, payload.model_no)
}
function approvalTitle(row = {}) {
  const payload = payloadOf(row)
  const moldNo = approvalMoldNo(row)
  const title = firstText(row.title, row.businessTitle, row.business_title, row.approvalTitle, row.approval_title, payload.title, payload.businessTitle, payload.business_title, payload.businessType, payload.business_type, '设计新模审批')
  if (moldNo && title.includes(moldNo)) return title
  return firstText(moldNo && title ? `${moldNo} ${title}` : '', title)
}
function approvalKey(row = {}) { return firstText(row.taskId, row.task_id, row.requestId, row.request_id, row.businessId, row.business_id, row.id, approvalRequestNo(row), JSON.stringify(row)) }
function isDesignApprovalTodoRow(row = {}) {
  const canApprove = booleanLike(row.canDesignApprove ?? row.can_design_approve)
  if (canApprove !== null) return canApprove
  const status = firstText(row.approvalStatus, row.approval_status).toLowerCase()
  if (status) return ['design_pending', 'pending_design'].includes(status)
  return true
}
function hasApprovalNo(value) { return Boolean(approvalRequestNo(record(value))) }
function collectApprovalRows(value, rows = [], depth = 0) {
  if (depth > 6 || value == null) return rows
  if (Array.isArray(value)) {
    if (value.some(hasApprovalNo)) value.forEach((item) => hasApprovalNo(item) && rows.push(item))
    else value.forEach((item) => collectApprovalRows(item, rows, depth + 1))
    return rows
  }
  const source = record(value)
  if (!Object.keys(source).length) return rows
  if (hasApprovalNo(source) && firstText(source.title, source.businessTitle, source.business_type, source.moldNo, source.mold_no)) rows.push(source)
  ;['design_order_transfer', 'approvalInbox', 'approval_inbox', 'designManagerApprovalInbox', 'design_manager_approval_inbox', 'pendingApprovals', 'pending_approvals', 'procurementApproval', 'procurement_approval', 'rows', 'items', 'tasks', 'data', 'state', 'widget', 'interaction'].forEach((key) => {
    if (source[key] !== undefined) collectApprovalRows(source[key], rows, depth + 1)
  })
  return rows
}
function normalizeApprovalRows(rows = []) {
  const seen = new Set()
  return rows.map((row) => ({ ...payloadOf(row), ...row }))
    .filter((row) => approvalRequestNo(row) || firstText(row.requestId, row.request_id, row.businessId, row.business_id, row.id))
    .filter(isDesignApprovalTodoRow)
    .filter((row) => {
      const key = approvalKey(row)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}
function extractApprovalRows(response = {}) {
  const state = nonEmptyRecord(response.state) || nonEmptyRecord(response.data?.state) || nonEmptyRecord(response.data?.session?.state) || nonEmptyRecord(response.sessionState) || nonEmptyRecord(response.data) || record(response)
  const designTransfer = record(state.design_order_transfer)
  if (designTransfer) {
    const rows = normalizeApprovalRows(normalizeList(designTransfer.rows))
    return {
      rows,
      total: Number(designTransfer.total || rows.length) || rows.length
    }
  }
  const candidates = [
    response.design_order_transfer,
    response.data?.design_order_transfer,
    response.state?.design_order_transfer,
    response.sessionState?.design_order_transfer,
    response.approvalInbox,
    response.approval_inbox,
    response.designManagerApprovalInbox,
    response.design_manager_approval_inbox,
    response.pendingApprovals,
    response.pending_approvals,
    response.procurementApproval,
    response.procurement_approval,
    response.state,
    response.data,
    response
  ]
  for (const item of candidates) {
    const rows = normalizeApprovalRows(normalizeList(item?.rows || item?.items || item?.tasks || item?.data || item))
    if (rows.length) return { rows, total: Number(item?.total || item?.count || rows.length) || rows.length }
  }
  const rows = normalizeApprovalRows(collectApprovalRows(response))
  return { rows, total: rows.length }
}
function isApprovalLikeTask(task = {}) {
  const text = [task.type, task.taskType, task.task_type, task.title, task.name, task.summary, payloadOf(task).type, payloadOf(task).taskType, payloadOf(task).businessType, payloadOf(task).title].map((item) => firstText(item)).join(' ')
  if (/审批|approval|design_manager/i.test(text)) return true
  const requestNo = approvalRequestNo(task)
  const approvalNos = new Set([...approvalRows.value, ...erpTodoRows.value].map(approvalRequestNo).filter(Boolean))
  return Boolean(requestNo && approvalNos.has(requestNo))
}
function designOrderId(row) { return firstText(row.requestId, row.request_id, row.id, row.requestNo, row.request_no) }
function designOrderNo(row) { return displayValue(firstText(row.requestNo, row.request_no, row.orderNo, row.order_no), '设计单') }
function designOrderMold(row) { return displayValue(firstText(row.moldNo, row.mold_no, row.modelNo, row.model_no, row.projectNo, row.project_no), '未分组') }
function designOrderType(row) {
  const raw = firstText(row.typeLabel, row.type_label, row.businessType, row.business_type, row.materialType, row.material_type)
  if (/hardware|五金/i.test(raw)) return '五金'
  if (/steel|钢/i.test(raw)) return '钢料'
  return raw || '钢料'
}
function designOrderUpdatedAt(row) { return firstText(row.updatedAt, row.updated_at, row.lastModifiedAt, row.last_modified_at, row.createTime, row.create_time, row.createdAt, row.created_at) }
function designOrderItemCount(row) { return Number(firstText(row.itemCount, row.item_count, row.detailCount, row.detail_count, 0)) || 0 }
function approvalNodeLabel(row) { return displayValue(firstText(row.currentApprovalNodeName, row.current_approval_node_name, row.currentApprovalNode, row.current_approval_node, row.nextActionLabel, row.next_action_label), '等待设计主管审批') }
function designOrderStatus(row = {}) {
  const raw = firstText(row.statusText, row.status_text, row.statusLabel, row.status_label, row.approvalStatus, row.approval_status, row.status)
  if (/manager|主管|approval_pending|pending/i.test(raw)) return '审批确认'
  if (/reject|驳回/i.test(raw)) return '已驳回'
  if (/split|拆单/i.test(raw)) return '拆单分组'
  return raw || '审批确认'
}
function detailItems(detail) { return normalizeList(detail?.items || detail?.details || detail?.materialItems || detail?.data?.items) }
function formatDateTime(value) {
  const text = firstText(value).replace('T', ' ')
  const match = text.match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  return match ? `${match[1]}-${match[2]}-${match[3]} ${match[4]}:${match[5]}` : displayValue(text.slice(0, 16))
}
function formatTime(value) {
  const text = firstText(value).replace('T', ' ')
  const match = text.match(/(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/)
  return match ? `${match[1]}/${match[2]} ${match[3]}:${match[4]}` : text.slice(5, 16)
}
function sessionGroupLabel(value) {
  const time = value ? new Date(value).getTime() : Date.now()
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  if (time >= start) return '今天'
  if (time >= start - 86400000) return '昨天'
  if (time >= start - 86400000 * 7) return '近七天'
  return '更早'
}
function relativeTime(value) {
  const diff = Date.now() - new Date(value || Date.now()).getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时`
  return `${Math.floor(diff / 86400000)} 天`
}
function normalizeSessionSummary(session = {}) {
  const updatedAt = firstText(session.updatedAt, session.updated_at, session.lastMessageAt, session.last_message_at, session.createdAt, session.created_at, new Date().toISOString())
  return {
    sessionId: firstText(session.sessionId, session.session_id, session.id),
    title: firstText(session.title, session.name, '设计主管对话'),
    updatedAt,
    timeLabel: relativeTime(updatedAt)
  }
}
function normalizeMessage(raw = {}) {
  const role = firstText(raw.role, raw.type).includes('user') ? 'user' : firstText(raw.role, raw.type, 'assistant')
  const meta = record(raw.metadata || raw.state)
  return {
    role,
    content: firstText(raw.content, raw.text, raw.message),
    createdAt: firstText(raw.createdAt, raw.created_at, raw.time, raw.timestamp, new Date().toISOString()),
    widgets: normalizeList(raw.widgets || raw.uiWidgets || raw.ui_widgets || meta.widgets)
  }
}
function applySession(res) {
  const data = res?.data || {}
  sessionState.value = res?.state || data.state || {}
  messages.value = normalizeList(data.messages || data.message_list || data.conversation?.messages).map(normalizeMessage)
  scrollToBottom()
}
function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => { scrollIntoView.value = 'bottom-anchor' })
  })
}
function zh(text) { return text.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16))) }
const approvalLabels = {
  mold: zh('\\u6a21\\u53f7'),
  requestNo: zh('\\u5355\\u53f7'),
  type: zh('\\u7c7b\\u578b'),
  currentNode: zh('\\u5f53\\u524d\\u8282\\u70b9'),
  designSubmit: zh('\\u8bbe\\u8ba1\\u4e0a\\u4f20\\u63d0\\u4ea4'),
  node: zh('\\u8282\\u70b9'),
  reject: zh('\\u9a73\\u56de'),
  refused: zh('\\u62d2\\u7edd'),
  approved: zh('\\u5df2\\u901a\\u8fc7'),
  pass: zh('\\u901a\\u8fc7'),
  done: zh('\\u5b8c\\u6210'),
  end: zh('\\u7ed3\\u675f'),
  pending: zh('\\u5f85\\u5ba1'),
  processing: zh('\\u5904\\u7406\\u4e2d'),
  waiting: zh('\\u5f85\\u6d41\\u8f6c'),
  pendingHandle: zh('\\u5f85\\u5904\\u7406'),
  submitted: zh('\\u5df2\\u63d0\\u4ea4'),
  material: zh('\\u7269\\u6599\\u660e\\u7ec6'),
  manager: zh('\\u8d85\\u7ea7\\u7ba1\\u7406\\u5458'),
  flowName: zh('\\u6d41\\u7a0b\\u540d\\u79f0'),
  initiator: zh('\\u53d1\\u8d77\\u4eba'),
  initiateTime: zh('\\u53d1\\u8d77\\u65f6\\u95f4'),
  designOrder: zh('\\u8bbe\\u8ba1\\u8ba2\\u5355'),
  approving: zh('\\u5ba1\\u6279\\u4e2d'),
  rejected: zh('\\u5df2\\u9a73\\u56de'),
  noMaterial: zh('\\u6682\\u65e0\\u7269\\u6599\\u660e\\u7ec6'),
  materialLoaded: zh('\\u5df2\\u52a0\\u8f7d\\uff0c\\u8bf7\\u5728\\u5ba1\\u6279\\u6d41\\u7a0b\\u4e0b\\u65b9\\u67e5\\u770b')
}
function approvalMeta(row = {}) {
  return [
    { label: approvalLabels.mold, value: displayValue(approvalMoldNo(row)) },
    { label: approvalLabels.requestNo, value: displayValue(approvalRequestNo(row)) },
    { label: approvalLabels.type, value: displayValue(firstText(row.businessType, row.business_type, row.type)) },
    { label: approvalLabels.currentNode, value: displayValue(approvalNodeLabel(row)) }
  ]
}
function approvalWidgetSections(widget = {}) { return normalizeList(widget?.sections) }
function approvalDetailFromState(state = {}) {
  const transfer = record(state.design_order_transfer)
  return record(transfer.detail)
}
function approvalRowsFromSection(section = {}) { return normalizeList(section.rows || section.data || section.items) }
function workflowTitle(row = {}, index = 0) { return displayValue(firstText(row.nodeName, row.node_name, row.title, row.name), index === 0 ? approvalLabels.designSubmit : approvalLabels.node + ' ' + (index + 1)) }
function workflowStatus(row = {}) { return displayValue(firstText(row.statusLabel, row.status_label, row.statusText, row.status_text, row.status), '-') }
function workflowPeople(row = {}) { return firstText(row.approvers, row.approverName, row.approver_name, row.actionUser, row.actionUserName, row.action_user_name) }
function workflowTime(row = {}) { return firstText(row.actionTime, row.action_time, row.updatedAt, row.updated_at, row.createdAt, row.created_at) }
function workflowComment(row = {}) { return firstText(row.actionComment, row.action_comment, row.comment, row.opinion) }
function workflowTone(row = {}) {
  const text = [workflowStatus(row), row.status, row.state].map((item) => firstText(item).toLowerCase()).join(' ')
  if (text.includes(approvalLabels.reject) || text.includes(approvalLabels.refused) || text.includes('reject')) return 'reject'
  if (text.includes(approvalLabels.pass) || text.includes(approvalLabels.done) || text.includes(approvalLabels.end) || text.includes('approved') || text.includes('completed')) return 'done'
  if (text.includes(approvalLabels.pending) || text.includes(approvalLabels.processing) || text.includes('pending') || text.includes('active')) return 'active'
  if (text.includes(approvalLabels.waiting) || text.includes('waiting')) return 'waiting'
  return 'waiting'
}
function workflowAvatarText(people = '') { return firstText(people).slice(0, 1) || zh('\\u7406') }
function workflowAssigneeStatus(row = {}) {
  const status = workflowStatus(row)
  if (status.includes(approvalLabels.pending) || /pending/i.test(status)) return approvalLabels.pendingHandle
  if (status.includes(approvalLabels.waiting) || /waiting/i.test(status)) return approvalLabels.waiting
  if (status.includes(approvalLabels.pass) || status.includes(approvalLabels.done) || /approved|completed/i.test(status)) return approvalLabels.submitted
  return status
}
function workflowMaterialButton(row = {}, index = 0) {
  const title = workflowTitle(row, index)
  if (index === 0 || title.includes(zh('\\u4e0a\\u4f20')) || title.includes(zh('\\u63d0\\u4ea4'))) return approvalMaterialSections.value.length ? approvalLabels.material : ''
  return ''
}
function normalizeWorkflowRows(detail = {}, workflowSections = []) {
  let rows = workflowSections.flatMap((section) => approvalRowsFromSection(section))
  const progress = record(detail.progress)
  const workflow = record(detail.workflow)
  const detailRows = normalizeList(detail.nodes || progress.nodes || workflow.nodes)
  if (!rows.length || detailRows.length > rows.length) rows = detailRows.length ? detailRows : rows
  const records = normalizeList(detail.records || progress.records || workflow.records)
  const submitRecord = records.find((item) => /submit/i.test(firstText(item.action)) || [approvalLabels.designSubmit, zh('\\u53d1\\u8d77'), zh('\\u63d0\\u4ea4'), zh('\\u5f00\\u59cb')].some((token) => firstText(item.nodeName, item.node_name).includes(token)))
  const hasSubmit = rows.some((row, index) => index === 0 && [zh('\\u4e0a\\u4f20'), zh('\\u63d0\\u4ea4'), zh('\\u53d1\\u8d77')].some((token) => workflowTitle(row, index).includes(token)))
  if (!hasSubmit) {
    rows = [{
      nodeName: approvalLabels.designSubmit,
      statusLabel: approvalLabels.approved,
      approvers: firstText(submitRecord?.approverName, submitRecord?.approver_name, submitRecord?.operatorName, submitRecord?.operator_name, detail.submitterName, detail.submitter_name, approvalLabels.manager),
      actionComment: firstText(submitRecord?.comment, submitRecord?.opinion, approvalLabels.designSubmit),
      actionTime: firstText(submitRecord?.actionTime, submitRecord?.action_time, submitRecord?.createdAt, submitRecord?.created_at, detail.createdAt, detail.created_at)
    }, ...rows]
  }
  return rows.map((row, index) => {
    const tone = workflowTone(row)
    const people = workflowPeople(row)
    return {
      title: workflowTitle(row, index),
      status: workflowStatus(row),
      tone,
      people,
      avatar: workflowAvatarText(people),
      assigneeStatus: workflowAssigneeStatus(row, tone),
      time: workflowTime(row) ? formatDateTime(workflowTime(row)) : '',
      comment: workflowComment(row),
      materialButton: workflowMaterialButton(row, index)
    }
  })
}
function cleanApprovalTitle(value = '') { return firstText(value).replace(approvalLabels.designApprovalDetail, '').replace(/^[:?]\s*/, '').trim() }
function currentWorkflow(rows = []) { return rows.find((row, index) => index > 0 && row.tone === 'active') || rows.find((row, index) => index > 0 && row.title !== approvalLabels.end) || rows[0] || {} }
function submitWorkflow(rows = []) { return rows[0] || {} }
function approvalRequestInfo(detail = {}) { return record(detail.request || detail.requestInfo || detail.request_info || detail.approvalRequest || detail.approval_request) }
function approvalTaskInfo(detail = {}) { return record(detail.task || detail.taskInfo || detail.task_info || detail.currentTask || detail.current_task) }
function buildApprovalSummary(detail = {}, widget = {}, workflowRows = [], selectedRow = {}) {
  const values = record(activeApprovalInteraction.value?.values)
  const selected = { ...payloadOf(selectedRow || {}), ...record(selectedRow), ...record(detail.selected) }
  const requestInfo = approvalRequestInfo(detail)
  const taskInfo = approvalTaskInfo(detail)
  const requestNo = displayValue(firstText(
    selected.requestNo, selected.request_no,
    requestInfo.requestNo, requestInfo.request_no, requestInfo.businessNo, requestInfo.business_no,
    values.requestNo, widget.subtitle, approvalRequestNo(selected), approvalRequestNo(detail)
  ))
  const moldNo = firstText(selected.moldCode, selected.mold_code, selected.moldNo, selected.mold_no, requestInfo.moldCode, requestInfo.moldNo, detail.moldCode, detail.moldNo)
  const rawTitle = firstText(
    values.businessLabel,
    selected.title, selected.businessTitle, selected.business_title,
    requestInfo.title, requestInfo.businessTitle, requestInfo.business_title,
    detail.title, detail.businessTitle, detail.business_title,
    widget.title,
    approvalTitle(selected)
  )
  let headline = displayValue(cleanApprovalTitle(rawTitle), requestNo)
  if (moldNo && !headline.includes(moldNo)) headline = moldNo + ' ' + headline
  const current = currentWorkflow(workflowRows)
  const submit = submitWorkflow(workflowRows)
  const status = firstText(current.status)
  const statusLabel = status.includes(approvalLabels.pass) || status.includes(approvalLabels.done) || status.includes(approvalLabels.end) ? approvalLabels.approved : status.includes(approvalLabels.reject) || status.includes(approvalLabels.refused) ? approvalLabels.rejected : approvalLabels.approving
  const submitter = firstText(submit.people, requestInfo.submitterName, requestInfo.submitter_name, requestInfo.applyUserName, requestInfo.apply_user_name, detail.submitterName, detail.submitter_name, approvalLabels.manager)
  const submitTime = firstText(submit.time, requestInfo.createTime, requestInfo.create_time, requestInfo.createdAt, requestInfo.created_at, detail.createTime, detail.create_time, detail.createdAt, detail.created_at)
  return {
    businessLabel: firstText(values.businessLabel, approvalLabels.designOrder),
    headline,
    requestNo,
    statusLabel,
    meta: [
      { label: approvalLabels.flowName, value: firstText(requestNo, headline) },
      { label: approvalLabels.currentNode, value: displayValue(current.title, firstText(taskInfo.nodeName, taskInfo.node_name, approvalNodeLabel(selected))) },
      { label: approvalLabels.initiator, value: displayValue(submitter, approvalLabels.manager) },
      { label: approvalLabels.initiateTime, value: displayValue(formatDateTime(submitTime)) }
    ]
  }
}
function openApprovalMaterial(title = approvalLabels.material) {
  const sections = approvalMaterialSections.value
  if (!sections.length) {
    toast.showErrorToast(approvalLabels.noMaterial)
    return
  }
  toast.showErrorToast(title + approvalLabels.materialLoaded)
}

async function ensureResidentSession() {
  if (residentSessionId.value) return residentSessionId.value
  const res = await designManagerAiConversationApi.getResidentSession()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载设计主管 AI 对话失败')
    return ''
  }
  residentSessionId.value = firstText(res.data?.session_id, res.data?.id, res.data?.session?.id, res.data?.session?.session_id)
  sessionState.value = res.state || res.data?.state || res.data?.session?.state || {}
  return residentSessionId.value
}
async function ensureCurrentSession(title = '设计主管对话') {
  if (sessionId.value) return sessionId.value
  const res = await designManagerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '创建设计主管 AI 对话失败')
    return ''
  }
  sessionId.value = firstText(res.data?.session_id, res.data?.id)
  applySession(res)
  upsertLocalSession({ sessionId: sessionId.value, title: res.data?.title || title, updatedAt: new Date().toISOString() })
  return sessionId.value
}
async function loadErpRoleTodos() {
  erpTodoLoading.value = true
  erpTodoError.value = ''
  try {
    const res = await designManagerAiConversationApi.listProcurementRoleTodos('design_manager')
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || 'ERP 业务待办读取失败')
    erpTodoRows.value = normalizeApprovalRows(normalizeList(res.data)).filter((todo) => {
      const roleKey = firstText(todo.role_key, todo.roleKey, payloadOf(todo).role_key, payloadOf(todo).roleKey)
      return (!roleKey || roleKey === 'design_manager') && todo.todoVisible !== false
    })
  } catch (error) {
    erpTodoRows.value = []
    erpTodoError.value = error?.message || 'ERP 业务待办读取失败'
  } finally {
    erpTodoLoading.value = false
  }
}
async function loadApprovalInbox() {
  const id = await ensureResidentSession()
  if (!id) return
  approvalLoading.value = true
  try {
    const res = await designManagerAiConversationApi.bootstrapApproval(id)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '审批工具加载失败')
    const nextState = res.state || res.data?.state || res.data?.session?.state || sessionState.value
    const inbox = extractApprovalRows({ data: res.data, state: nextState, sessionState: nextState })
    sessionState.value = nextState
    approvalRows.value = inbox.rows
    approvalTotal.value = inbox.total
  } catch (error) {
    approvalRows.value = []
    approvalTotal.value = 0
    toast.showErrorToast(error?.message || '审批工具加载失败')
  } finally {
    approvalLoading.value = false
  }
}
async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const res = await designManagerAiConversationApi.getRoleQueueSummary()
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载当前待办任务失败')
    roleQueueItems.value = normalizeList(res.data?.items || res.data?.tasks || res.data)
  } catch (error) {
    roleQueueError.value = error?.message || '加载当前待办任务失败'
    roleQueueItems.value = []
  } finally {
    roleQueueLoading.value = false
  }
}
async function loadTodoPage() {
  await Promise.all([loadErpRoleTodos(), loadApprovalInbox()])
  await loadRoleQueue()
}
async function loadDesignOrders() {
  orderLoading.value = true
  orderError.value = ''
  try {
    const res = await designManagerAiConversationApi.listDesignOrders({ q: orderQuery.value || undefined, page: 1, pageSize: 100 })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '设计订单加载失败')
    orderRows.value = normalizeList(res.data || res)
    const firstGroup = designOrderGroups.value[0]?.moldNo
    if (firstGroup && !Object.keys(expandedMolds.value).length) expandedMolds.value = { [firstGroup]: true }
  } catch (error) {
    orderError.value = error?.message || '设计订单加载失败'
    orderRows.value = []
  } finally {
    orderLoading.value = false
  }
}
async function toggleOrderDetail(row) {
  const id = designOrderId(row)
  expandedOrders.value = { ...expandedOrders.value, [id]: !expandedOrders.value[id] }
  if (!expandedOrders.value[id] || orderDetails.value[id]) return
  orderDetailLoading.value = { ...orderDetailLoading.value, [id]: true }
  try {
    const res = await designManagerAiConversationApi.getDesignOrderDetail(id)
    if (res.code === API_CODE_SUCCESS) orderDetails.value = { ...orderDetails.value, [id]: res.data || res }
  } finally {
    orderDetailLoading.value = { ...orderDetailLoading.value, [id]: false }
  }
}
function toggleMoldGroup(moldNo) { expandedMolds.value = { ...expandedMolds.value, [moldNo]: !expandedMolds.value[moldNo] } }
function applyOrderQuery() { orderQuery.value = orderQueryDraft.value.trim(); loadDesignOrders() }
async function openTodo() { closeSessionDrawer(); currentMode.value = 'todo'; sessionId.value = ''; messages.value = []; await loadTodoPage() }
async function openOrderCenter() { closeSessionDrawer(); currentMode.value = 'orderCenter'; sessionId.value = ''; messages.value = []; if (!orderRows.value.length) await loadDesignOrders() }
function startNewChat() { closeSessionDrawer(); currentMode.value = 'chat'; sessionId.value = ''; messages.value = []; inputText.value = ''; sessionState.value = {} }
function quickFill(text) { inputText.value = text }
async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  sending.value = true
  inputText.value = ''
  currentMode.value = 'chat'
  if (!sessionId.value) messages.value = []
  messages.value.push({ role: 'user', content, createdAt: new Date().toISOString(), widgets: [] })
  scrollToBottom()
  try {
    const id = await ensureCurrentSession(content.slice(0, 30) || '设计主管对话')
    if (!id) return
    const res = await designManagerAiConversationApi.sendMessage(id, content)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || 'AI 回复失败')
    const sessionRes = await designManagerAiConversationApi.getSession(id)
    if (sessionRes.code === API_CODE_SUCCESS) applySession(sessionRes)
    upsertLocalSession({ sessionId: id, title: content.slice(0, 30) || '设计主管对话', updatedAt: new Date().toISOString() })
  } catch (error) {
    toast.showErrorToast(error?.message || '发送失败')
  } finally {
    sending.value = false
  }
}
function extractApprovalDetailResponse(res = {}, fallback = {}) {
  const data = record(res.data)
  const state = res.state || data.state || data.session?.state || sessionState.value
  const transferDetail = approvalDetailFromState(state)
  const widget = normalizeList(data.widgets || data.uiWidgets || data.ui_widgets)[0] || activeApprovalWidget.value || null
  const interaction = data.interaction || data.uiInteraction || data.ui_interaction || activeApprovalInteraction.value || null
  const detail = record(data.detail || data.approvalDetail || data.approval_detail || transferDetail || data)
  return { detail: Object.keys(detail).length ? detail : fallback, widget, interaction, state }
}
async function openApprovalDetail(row) {
  const id = await ensureResidentSession()
  if (!id) return
  activeApprovalDetail.value = row
  activeApprovalSelected.value = { ...payloadOf(row), ...row }
  activeApprovalWidget.value = null
  activeApprovalInteraction.value = null
  approvalComment.value = ''
  approvalDetailLoading.value = true
  approvalPopup.value?.open('bottom')
  try {
    const res = await designManagerAiConversationApi.openApprovalDetail(id, {
      ...payloadOf(row),
      requestNo: approvalRequestNo(row),
      requestId: firstText(row.requestId, row.request_id, row.businessId, row.business_id, row.id, approvalRequestNo(row)),
      taskId: firstText(row.taskId, row.task_id),
      businessType: firstText(row.businessType, row.business_type, row.type, 'design_order'),
      processCode: firstText(row.processCode, row.process_code)
    })
    if (res.code === API_CODE_SUCCESS) {
      const parsed = extractApprovalDetailResponse(res, row)
      sessionState.value = parsed.state || sessionState.value
      activeApprovalDetail.value = { ...parsed.detail, selected: activeApprovalSelected.value }
      activeApprovalWidget.value = parsed.widget
      activeApprovalInteraction.value = parsed.interaction
    }
  } catch (error) {
    toast.showErrorToast(error?.message || approvalLabels.detailOpenFailed)
  } finally {
    approvalDetailLoading.value = false
  }
}
async function submitApproval(action) {
  const id = await ensureResidentSession()
  if (!id || !activeApprovalDetail.value) return
  approvalActionLoading.value = true
  try {
    const res = await designManagerAiConversationApi.submitApprovalAction(id, {
      action,
      comment: approvalComment.value || (action === 'reject' ? '设计主管驳回' : '设计主管通过'),
      requestNo: approvalRequestNo(activeApprovalDetail.value),
      requestId: firstText(activeApprovalDetail.value.requestId, activeApprovalDetail.value.request_id, activeApprovalDetail.value.id, approvalRequestNo(activeApprovalDetail.value)),
      taskId: firstText(activeApprovalDetail.value.taskId, activeApprovalDetail.value.task_id)
    })
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '审批提交失败')
    approvalPopup.value?.close()
    await loadTodoPage()
  } catch (error) {
    toast.showErrorToast(error?.message || '审批提交失败')
  } finally {
    approvalActionLoading.value = false
  }
}
function openSessionDrawer() { loadLocalSessions(); sessionDrawer.value?.open('left') }
function closeSessionDrawer() { sessionDrawer.value?.close() }
async function loadLocalSessions() {
  historyLoading.value = true
  try {
    const res = await designManagerAiConversationApi.listSidebarSummaries()
    const serverRows = res.code === API_CODE_SUCCESS ? normalizeList(res.data) : []
    const localRows = normalizeList(uni.getStorageSync(LOCAL_SESSIONS_KEY))
    localSessions.value = [...serverRows, ...localRows].map(normalizeSessionSummary)
      .filter((item) => item.sessionId && item.title !== '设计主管常驻会话')
      .filter((item, index, rows) => rows.findIndex((row) => row.sessionId === item.sessionId) === index)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  } finally {
    historyLoading.value = false
  }
}
function saveLocalSessions() { uni.setStorageSync(LOCAL_SESSIONS_KEY, localSessions.value.slice(0, 30)) }
function upsertLocalSession(session) {
  const normalized = normalizeSessionSummary(session)
  if (!normalized.sessionId) return
  localSessions.value = [normalized, ...localSessions.value.filter((item) => item.sessionId !== normalized.sessionId)].slice(0, 30)
  saveLocalSessions()
}
async function openHistorySession(item) {
  if (!item.sessionId) return
  currentMode.value = 'chat'
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await designManagerAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) throw new Error(res.message || '加载会话失败')
    applySession(res)
    upsertLocalSession(item)
  } catch (error) {
    toast.showErrorToast(error?.message || '加载会话失败')
  } finally {
    loading.value = false
  }
}
async function deleteHistorySession(item) {
  if (item.sessionId) await designManagerAiConversationApi.deleteSession(item.sessionId)
  localSessions.value = localSessions.value.filter((row) => row.sessionId !== item.sessionId)
  saveLocalSessions()
  if (sessionId.value === item.sessionId) startNewChat()
}
function messageKey(message, index) { return firstText(message.id, message.messageId, `${message.role}-${message.createdAt}-${index}`) }

onLoad(async () => {
  initialized.value = true
  await loadTodoPage()
  loadLocalSessions()
})
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') loadTodoPage()
  if (currentMode.value === 'orderCenter') loadDesignOrders()
})
</script>

<style scoped>
.page { width:100vw; height:100vh; min-height:0; background:#f4f7fb; display:flex; flex-direction:column; overflow:hidden; color:#0f172a; }
.chat-head { flex:0 0 auto; padding:18rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; gap:14rpx; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:23rpx; }
.icon-btn { width:50rpx; height:50rpx; min-height:50rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:center; }
.mode-tabs { flex:0 0 auto; padding:14rpx 20rpx; background:#eef3f9; border-bottom:1rpx solid #dbe4ef; display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; }
.mode-tab { min-width:0; height:70rpx; min-height:70rpx; margin:0; padding:0 8rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.mode-tab text { color:#334155; font-size:24rpx; font-weight:800; }
.mode-tab.active { background:#dbe7f6; }
.content-scroll { flex:1 1 0; height:0; min-height:0; }
.content-inner { width:100%; min-height:100%; padding:20rpx; box-sizing:border-box; overflow-x:hidden; }
.page-title-row { display:flex; align-items:center; justify-content:space-between; gap:16rpx; min-width:0; margin-bottom:18rpx; }
.view-title { display:block; font-size:38rpx; line-height:1.25; font-weight:900; }
.small-btn,.query-btn,.icon-refresh { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; color:#334155; font-size:22rpx; font-weight:800; }
.erp-panel,.task-panel,.approval-panel,.order-panel,.composer-card { width:100%; max-width:100%; min-width:0; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 10rpx 28rpx rgba(15,23,42,.05); box-sizing:border-box; overflow:hidden; }
.erp-panel,.task-panel,.approval-panel { margin-bottom:20rpx; }
.approval-panel { border-color:#9fc4ff; }
.panel-head,.approval-head,.order-summary { min-height:88rpx; padding:18rpx 22rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.panel-head > view,.approval-head > view,.order-summary > view { min-width:0; display:grid; gap:4rpx; }
.panel-title { display:block; color:#0f172a; font-size:28rpx; font-weight:900; }
.panel-subtitle { display:block; color:#64748b; font-size:21rpx; line-height:1.4; }
.state-card { margin:18rpx 22rpx; padding:18rpx 20rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#64748b; font-size:24rpx; line-height:1.45; }
.state-card.error { border-color:#fecaca; background:#fff1f2; color:#b91c1c; }
.erp-list,.task-list { padding:20rpx 22rpx; display:grid; gap:14rpx; }
.erp-card,.task-card { width:100%; min-height:88rpx; margin:0; padding:16rpx 18rpx; border:1rpx solid #d6e1ee; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:14rpx; text-align:left; box-sizing:border-box; }
.erp-card-main,.task-card view { min-width:0; display:grid; gap:6rpx; }
.erp-card-main text:first-child,.task-card view text:first-child { color:#0f172a; font-size:27rpx; line-height:1.25; font-weight:900; word-break:break-word; }
.erp-card-main text:last-child,.task-card view text:last-child { color:#64748b; font-size:22rpx; line-height:1.25; word-break:break-word; }
.erp-card > text { flex:0 0 auto; max-width:44%; color:#334155; font-size:22rpx; line-height:1.35; text-align:right; word-break:break-word; }
.empty-card { margin:20rpx 22rpx; padding:22rpx; border:1rpx dashed #cbd5e1; border-radius:10rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:16rpx; }
.empty-card view { display:grid; gap:4rpx; }
.empty-card text:first-child { font-size:25rpx; font-weight:900; color:#0f172a; }
.empty-card text:last-child { font-size:22rpx; line-height:1.45; color:#64748b; }
.approval-icon,.order-summary-icon { flex:0 0 auto; width:58rpx; height:58rpx; border-radius:12rpx; background:#eff6ff; display:flex !important; align-items:center; justify-content:center; }
.icon-refresh { margin-left:auto; width:58rpx; padding:0; }
.approval-body { padding:18rpx 22rpx; display:grid; gap:12rpx; }
.approval-group-title { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.approval-group-title view { min-width:0; display:flex; align-items:center; gap:8rpx; flex-wrap:wrap; }
.approval-group-title view text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.approval-group-title view text:last-child,.approval-group-title > text { color:#64748b; font-size:21rpx; }
.approval-chip-list { padding:10rpx 0 0; display:flex; flex-wrap:wrap; gap:10rpx; }
.approval-chip { width:auto; max-width:100%; min-height:66rpx; margin:0; padding:8rpx 18rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; display:grid; gap:3rpx; text-align:left; }
.approval-chip text:first-child { color:#1d4ed8; font-size:23rpx; font-weight:900; }
.approval-chip text:last-child { color:#2563eb; font-size:20rpx; }
.order-search { margin-bottom:18rpx; min-height:66rpx; padding:0 10rpx 0 18rpx; border:1rpx solid #cbd5e1; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.order-search input { flex:1; min-width:0; height:66rpx; font-size:24rpx; color:#0f172a; }
.query-btn { width:86rpx; padding:0; border-color:#bfdbfe; background:#eff6ff; color:#1d4ed8; }
.order-summary { border-bottom:0; align-items:flex-start; }
.order-summary view:nth-child(2) text:first-child { color:#0f172a; font-size:28rpx; font-weight:900; }
.order-summary view:nth-child(2) text:last-child { color:#64748b; font-size:21rpx; }
.design-order-groups { padding:0 22rpx 26rpx; display:grid; gap:16rpx; }
.group-head { height:58rpx; margin:0; padding:0; border:0; background:transparent; display:flex; align-items:center; justify-content:flex-start; gap:10rpx; color:#0f172a; font-size:28rpx; font-weight:900; }
.order-list { display:grid; gap:12rpx; }
.order-card { border:1rpx solid #bfdbfe; border-radius:10rpx; background:#f8fbff; overflow:hidden; }
.order-card-main { width:100%; min-height:82rpx; margin:0; padding:14rpx 18rpx; border:0; background:transparent; display:flex; align-items:center; justify-content:space-between; gap:12rpx; text-align:left; box-sizing:border-box; }
.order-card-main view { min-width:0; display:grid; gap:5rpx; }
.order-card-main view:first-child text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; word-break:break-word; }
.order-card-main view:first-child text:last-child,.order-card-main view:last-child text:first-child { color:#64748b; font-size:21rpx; line-height:1.35; }
.status-pill { display:inline-flex; align-items:center; justify-content:center; padding:5rpx 12rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; font-weight:900; }
.status-pill.warning { border-color:#fed7aa; background:#fff7ed; color:#f97316; }
.order-detail { padding:16rpx; border-top:1rpx solid #dbeafe; background:#fff; }
.detail-stats { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10rpx; }
.detail-stats view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; display:grid; gap:4rpx; }
.detail-stats text:first-child { color:#64748b; font-size:20rpx; }
.detail-stats text:last-child { color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-empty { padding:18rpx; color:#64748b; font-size:22rpx; }
.new-chat-home { display:grid; gap:18rpx; }
.guide-card { padding:18rpx 20rpx; border:1rpx solid #93c5fd; border-radius:8rpx; background:#eff6ff; display:flex; align-items:flex-start; gap:12rpx; color:#0f172a; font-size:24rpx; line-height:1.45; }
.composer-card { position:relative; min-height:184rpx; padding:28rpx 88rpx 26rpx 26rpx; border-radius:18rpx; box-shadow:0 14rpx 30rpx rgba(15,23,42,.06); }
.quick-action-row { display:flex; align-items:center; gap:10rpx; margin-bottom:14rpx; }
.quick-action-btn { width:auto; height:50rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbeafe; border-radius:999rpx; background:#f8fbff; display:flex; align-items:center; gap:8rpx; color:#2563eb; font-size:22rpx; font-weight:900; }
.home-input { width:100%; min-height:60rpx; max-height:180rpx; padding:0; border:0; color:#0f172a; font-size:28rpx; line-height:1.55; }
.home-input-placeholder { color:#64748b; font-size:28rpx; }
.round-send-btn { position:absolute; right:24rpx; bottom:24rpx; width:58rpx; height:58rpx; margin:0; padding:0; border:0; border-radius:50%; background:#111827; display:flex; align-items:center; justify-content:center; }
.round-send-btn[disabled] { background:#e5e7eb; }
.risk-tip { color:#64748b; font-size:22rpx; }
.chat-page { padding-bottom:calc(104rpx + env(safe-area-inset-bottom)); box-sizing:border-box; }
.message-row { display:flex; align-items:flex-start; margin-bottom:26rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { flex:0 0 auto; width:58rpx; height:58rpx; border-radius:50%; background:#3f7d6d; color:#fff; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.message-main { max-width:82%; min-width:0; margin-left:12rpx; }
.is-user .message-main { margin-left:0; margin-right:12rpx; display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { margin-bottom:6rpx; display:flex; align-items:center; gap:8rpx; color:#64748b; font-size:20rpx; }
.me-badge { width:52rpx; height:52rpx; border-radius:50%; background:#2563eb; color:#fff !important; display:flex; align-items:center; justify-content:center; font-size:22rpx !important; font-weight:900; }
.bubble { padding:18rpx 20rpx; border-radius:14rpx; font-size:27rpx; line-height:1.55; box-sizing:border-box; }
.ai-bubble { background:#fff; color:#0f172a; border-top-left-radius:4rpx; }
.user-bubble { background:#2563eb; color:#fff; border-top-right-radius:4rpx; }
.message-text { word-break:break-word; white-space:pre-wrap; }
.widget-list { display:grid; gap:10rpx; margin-top:12rpx; }
.widget-card { padding:14rpx; border:1rpx solid #dbeafe; border-radius:10rpx; background:#eff6ff; display:grid; gap:4rpx; }
.widget-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.widget-card text:last-child { color:#64748b; font-size:20rpx; }
.typing-dots { height:24rpx; display:flex; align-items:center; gap:8rpx; }
.typing-dots text { width:10rpx; height:10rpx; border-radius:50%; background:#94a3b8; animation:typingPulse 1.2s ease-in-out infinite; }
.typing-dots text:nth-child(2) { animation-delay:.16s; }
.typing-dots text:nth-child(3) { animation-delay:.32s; }
@keyframes typingPulse { 0%,80%,100% { opacity:.35; transform:translateY(0); } 40% { opacity:1; transform:translateY(-4rpx); } }
.bottom-anchor { height:24rpx; }
.input-bar { flex:0 0 auto; display:flex; align-items:flex-end; gap:14rpx; padding:18rpx 20rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.textbox { flex:1; min-height:40px; max-height:180px; padding:10rpx 16rpx; border-radius:14rpx; background:#fff; box-sizing:border-box; overflow-y:auto; }
.message-input { width:100%; min-height:24px; padding:0; border:0; background:transparent; font-size:26rpx; line-height:24px; color:#0f172a; }
.message-input-placeholder { color:#94a3b8; font-size:26rpx; }
.send-btn { flex:0 0 auto; width:132rpx; height:40px; margin:0; padding:0; border:0; border-radius:14rpx; background:#2563eb; color:#fff; font-size:26rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.send-btn[disabled] { background:#e5e7eb; color:#94a3b8; }
.session-drawer { width:560rpx; max-width:82vw; height:100vh; padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { font-size:30rpx; font-weight:900; color:#0f172a; }
.drawer-close { width:58rpx; height:58rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eef2f7; display:flex; align-items:center; justify-content:center; }
.drawer-nav { padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:10rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; gap:12rpx; color:#0f172a; font-size:25rpx; font-weight:900; }
.drawer-link.active { background:#dbe7f6; }
.drawer-section { flex:1; min-height:0; padding-top:18rpx; overflow-y:auto; }
.drawer-section-title { display:flex; align-items:center; gap:10rpx; padding:0 14rpx 14rpx; color:#64748b; font-size:27rpx; font-weight:900; }
.session-empty { padding:16rpx 14rpx; color:#94a3b8; font-size:24rpx; }
.session-group { margin-bottom:18rpx; }
.session-group-label { display:block; padding:8rpx 14rpx; color:#94a3b8; font-size:21rpx; }
.session-item { min-height:72rpx; padding:12rpx 6rpx 12rpx 18rpx; border-radius:10rpx; display:flex; align-items:center; background:transparent; }
.session-item.active { background:#eaf2ff; }
.session-item-main { flex:1; min-width:0; }
.session-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.session-time { display:block; margin-top:4rpx; color:#94a3b8; font-size:21rpx; }
.session-delete { width:54rpx; height:54rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
.approval-popup { height:86vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.popup-head { flex:0 0 auto; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.popup-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.popup-body { flex:1; min-height:0; padding-top:18rpx; }
.approval-detail-hero { margin-bottom:14rpx; padding:18rpx; border:1rpx solid #bfdbfe; border-radius:14rpx; background:#f8fbff; display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.approval-detail-hero view { flex:1; min-width:0; display:grid; gap:5rpx; }
.approval-detail-hero view text:first-child { color:#2563eb; font-size:20rpx; font-weight:900; }
.approval-detail-hero view text:nth-child(2) { color:#0f172a; font-size:28rpx; font-weight:900; word-break:break-word; }
.approval-detail-hero view text:last-child { color:#64748b; font-size:21rpx; word-break:break-word; }
.approval-detail-grid { margin-top:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8rpx; }
.approval-detail-grid view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; display:grid; gap:4rpx; }
.approval-detail-grid text:first-child { color:#64748b; font-size:20rpx; }
.approval-detail-grid text:last-child { color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-section { margin-top:20rpx; display:grid; gap:10rpx; }
.section-title { color:#0f172a; font-size:25rpx; font-weight:900; }
.approval-empty { padding:18rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; color:#64748b; font-size:22rpx; line-height:1.45; }
.approval-timeline { display:grid; gap:0; padding:4rpx 0 0; }
.approval-node { position:relative; display:flex; align-items:flex-start; gap:14rpx; padding:0 0 18rpx; }
.approval-node:not(:last-child)::before { content:''; position:absolute; left:12rpx; top:22rpx; bottom:-2rpx; width:2rpx; background:#dbe4ef; }
.approval-node-dot { position:relative; z-index:1; flex:0 0 auto; width:24rpx; height:24rpx; margin-top:9rpx; border:4rpx solid #22c55e; border-radius:50%; background:#fff; box-sizing:border-box; }
.approval-node.tone-active .approval-node-dot { border-color:#2563eb; }
.approval-node.tone-waiting .approval-node-dot { border-color:#94a3b8; }
.approval-node.tone-reject .approval-node-dot { border-color:#ef4444; }
.approval-node-card { flex:1; min-width:0; padding-bottom:16rpx; border-bottom:1rpx solid #e2e8f0; }
.approval-node-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.approval-node-head view { min-width:0; display:grid; gap:3rpx; }
.approval-node-head view text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.approval-node-head view text:last-child,.approval-node-head > text { color:#64748b; font-size:21rpx; line-height:1.35; }
.approval-node-person { margin-top:12rpx; display:flex; align-items:center; gap:12rpx; }
.approval-avatar { flex:0 0 auto; width:46rpx; height:46rpx; border-radius:50%; background:#eaf2ff; color:#2563eb; font-size:20rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.approval-node-person view { flex:1; min-width:0; display:grid; gap:2rpx; }
.approval-node-person view text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.approval-node-person view text:last-child { color:#f97316; font-size:20rpx; }
.material-link { flex:0 0 auto; height:46rpx; min-height:46rpx; margin:0; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:9rpx; background:#eff6ff; display:flex; align-items:center; gap:6rpx; color:#2563eb; font-size:20rpx; font-weight:900; }
.approval-node-comment { margin-top:10rpx; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; display:flex; gap:8rpx; color:#64748b; font-size:21rpx; line-height:1.45; }
.approval-node-comment text:first-child { color:#94a3b8; }
.approval-comment { min-height:120rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#0f172a; font-size:24rpx; line-height:1.45; box-sizing:border-box; }
.approval-actions { flex:0 0 auto; padding-top:16rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.reject-btn,.approve-btn { height:72rpx; margin:0; border:0; border-radius:12rpx; color:#fff; font-size:27rpx; font-weight:900; }
.reject-btn { background:#ef4444; }
.approve-btn { background:#2f6f5f; }
</style>
