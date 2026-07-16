<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">{{ pageTitle }}</text>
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
            <text class="view-title">仓库人员待办事项</text>
            <button class="small-btn" :disabled="roleQueueLoading" @click="loadRoleQueue">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view class="summary-card">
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

          <view v-if="roleQueueError" class="state-card error">{{ roleQueueError }}</view>
          <view v-else-if="roleQueueLoading && !roleQueueItems.length" class="state-card">正在读取待办...</view>
          <view v-else-if="!roleQueueItems.length" class="state-card">暂无待办任务</view>

          <view v-else class="task-list">
            <view v-for="task in roleQueueItems" :key="taskKey(task)" class="task-card">
              <view class="task-card-head">
                <view>
                  <view class="tag-row">
                    <text class="tag warning">待处理</text>
                    <text class="tag blue">{{ warehouseTaskBadge(task) }}</text>
                  </view>
                  <text class="task-title">{{ warehouseTaskTitle(task) }}</text>
                  <text class="task-kind">仓库任务</text>
                </view>
                <text class="task-time">{{ formatTime(task.updated_at || task.updatedAt || task.created_at || task.createdAt) }}</text>
              </view>

              <view class="task-meta">
                <view v-for="meta in warehouseTaskMeta(task)" :key="meta.label">
                  <text>{{ meta.label }}</text>
                  <text>{{ meta.value }}</text>
                </view>
              </view>

              <view class="detail-title">
                <text>{{ task.task_type === 'outsource_material_supply_task' ? '发货明细' : '入库明细' }}</text>
                <text>{{ warehouseTaskDetails(task).length }} 条</text>
              </view>
              <scroll-view class="table-scroll" scroll-x>
                <view class="detail-table">
                  <view class="detail-row detail-head">
                    <text>名称</text>
                    <text>物料编码</text>
                    <text>数量</text>
                    <text>仓库</text>
                  </view>
                  <view v-if="!warehouseTaskDetails(task).length" class="detail-empty">当前待办没有返回明细。</view>
                  <view v-for="(row, rowIndex) in warehouseTaskDetails(task)" :key="`detail-${rowIndex}`" class="detail-row">
                    <text>{{ detailName(row) }}</text>
                    <text>{{ detailCode(row) }}</text>
                    <text>{{ detailQuantity(row) }}</text>
                    <text>{{ detailWarehouse(row, task) }}</text>
                  </view>
                </view>
              </scroll-view>

              <view v-if="canSubmitWarehouseTask(task)" class="erp-actions">
                <text>ERP 操作</text>
                <button class="primary-action" :disabled="workflowSubmitting" @click="submitWarehouseTask(task)">
                  <uni-icons :type="task.task_type === 'outsource_material_supply_task' ? 'paperplane' : 'checkbox'" size="15" color="#fff" />
                  <text>{{ workflowSubmitting ? '提交中' : warehouseTaskActionLabel(task) }}</text>
                </button>
              </view>
            </view>
          </view>
        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="orderTraceQueryDraft" confirm-type="search" placeholder="查询设计单、模号、采购申请、订单、零件、供应商" @confirm="applyOrderTraceQuery" />
            <button class="query-btn" :disabled="orderTraceLoading" @click="applyOrderTraceQuery">查询</button>
          </view>

          <view class="order-panel">
            <view class="order-panel-head">
              <view>
                <text class="panel-title">订单流程追踪</text>
                <text class="panel-subtitle">按模号、申请号、订单号关联</text>
              </view>
              <view class="filters">
                <picker :range="orderTraceViewOptions" range-key="label" :value="orderTraceViewIndex" @change="changeOrderTraceView">
                  <view class="picker-value">{{ orderTraceViewOptions[orderTraceViewIndex]?.label || '全部订单' }}</view>
                </picker>
                <picker :range="orderTraceShipmentOptions" range-key="label" :value="orderTraceShipmentIndex" @change="changeOrderTraceShipment">
                  <view class="picker-value">{{ orderTraceShipmentOptions[orderTraceShipmentIndex]?.label || '全部' }}</view>
                </picker>
                <button class="icon-refresh" :disabled="orderTraceLoading" @click="refreshOrderCenter">
                  <uni-icons type="refreshempty" size="15" color="#334155" />
                </button>
              </view>
            </view>

            <view class="order-stats">
              <view v-for="stat in orderTraceStats" :key="stat.label">
                <text>{{ stat.label }}</text>
                <text>{{ stat.value }}</text>
              </view>
            </view>

            <view v-if="orderTraceError" class="state-card error">{{ orderTraceError }}</view>
            <view v-else-if="orderTraceLoading && !orderTraceRows.length" class="state-card">正在加载订单中心...</view>
            <view v-else-if="!orderTraceRows.length" class="state-card">{{ orderTraceQuery ? '未找到匹配订单' : '暂无订单记录' }}</view>
            <view v-else class="trace-list">
              <view v-for="group in orderTraceGroups" :key="group.key" class="trace-group">
                <view class="trace-group-head">
                  <text>{{ group.label }}</text>
                  <text>{{ group.items.length }} 条流程</text>
                </view>
                <view v-for="trace in group.items" :key="trace.trace_key || trace.id" class="trace-row">
                  <view>
                    <text>{{ traceTitle(trace) }}</text>
                    <text>{{ traceSubtitle(trace) }}</text>
                  </view>
                  <text :class="['status-pill', traceStatusTone(trace)]">{{ traceStatusLabel(trace) }}</text>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else class="chat-page">
          <view v-if="!messages.length && !loading" class="new-chat-home">
            <text class="view-title">仓库人员工作台</text>
            <view class="guide-card">
              <uni-icons type="compose" size="18" color="#2563eb" />
              <text>你可以直接输入仓库人员相关问题，我会按当前角色职责整理查询、风险和下一步建议。</text>
            </view>
            <view class="composer-card">
              <button class="composer-chip-button" @click="openInventoryQuery">
                <text class="composer-chip">库存查询</text>
              </button>
              <textarea v-model="inputText" class="home-input" auto-height maxlength="-1" :show-confirm-bar="false" placeholder="可查询库存、到货状态或收货异常信息..." />
              <button class="round-send" :disabled="sending || !inputText.trim()" @click="sendMessage">
                <uni-icons type="arrow-up" size="20" color="#fff" />
              </button>
            </view>
            <text class="hint-text">AI 可能会出错，请核实重要信息。</text>
          </view>

          <view v-if="loading && !messages.length" class="state-card">加载会话中...</view>

          <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
            <view class="avatar"><text>{{ message.role === 'user' ? '我' : 'AI' }}</text></view>
            <view class="bubble-wrap">
              <view class="message-meta">
                <text>{{ message.role === 'user' ? '仓库人员' : '仓库助手' }}</text>
                <text>{{ formatTime(message.createdAt) }}</text>
              </view>
              <view v-if="message.content" class="bubble">
                <text class="message-content">{{ message.content }}</text>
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
              <view v-if="message.uiActions.length" class="ui-action-list">
                <view v-for="(action, actionIndex) in message.uiActions" :key="action.id || `action-${actionIndex}`" class="ui-action-chip" @click="handleUiAction(action)">
                  <text>{{ uiActionLabel(action) }}</text>
                  <text v-if="uiActionDescription(action)">{{ uiActionDescription(action) }}</text>
                </view>
              </view>
              <view v-if="message.interaction" class="interaction-card">
                <text class="interaction-title">{{ interactionTitle(message.interaction) }}</text>
                <text v-if="interactionMessage(message.interaction)" class="interaction-message">{{ interactionMessage(message.interaction) }}</text>
                <view v-if="interactionOptions(message.interaction).length" class="interaction-options">
                  <button v-for="(option, optionIndex) in interactionOptions(message.interaction)" :key="`${option.value}-${optionIndex}`" class="interaction-option" @click="submitInteraction(message.interaction, option)">
                    {{ option.label }}
                  </button>
                </view>
              </view>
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
        <textarea v-model="inputText" class="message-input" auto-height :adjust-position="false" maxlength="-1" :show-confirm-bar="false" confirm-type="send" placeholder="输入仓库人员相关问题..." placeholder-class="message-input-placeholder" />
      </view>
      <button class="send-btn" :disabled="sending || !inputText.trim()" @click="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">仓库人员</text>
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
                <text class="session-title">{{ item.title || '仓库人员对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)">
                <uni-icons type="trash" size="16" color="#94a3b8" />
              </button>
            </view>
          </view>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="inventoryQueryPopup" type="center" background-color="transparent">
      <view class="inventory-dialog">
        <view class="inventory-dialog-head">
          <text>库存查询</text>
          <button class="dialog-close" @click="closeInventoryQuery">
            <uni-icons type="closeempty" size="18" color="#64748b" />
          </button>
        </view>
        <view class="inventory-dialog-body">
          <view class="form-field">
            <text>查询类型</text>
            <picker :range="inventoryQueryTypes" range-key="label" :value="inventoryQueryTypeIndex" @change="changeInventoryQueryType">
              <view class="form-picker">{{ inventoryQueryTypes[inventoryQueryTypeIndex]?.label || '查看仓库' }}</view>
            </picker>
          </view>
          <view class="form-field">
            <text>仓库</text>
            <picker :range="inventoryWarehouseOptions" range-key="label" :value="inventoryWarehouseIndex" @change="changeInventoryWarehouse">
              <view class="form-picker">{{ inventoryWarehouseOptions[inventoryWarehouseIndex]?.label || '全部仓库' }}</view>
            </picker>
          </view>
          <view class="form-field">
            <text>模具号 / 物料 / 零件</text>
            <input v-model="inventoryKeyword" class="form-input" placeholder="如 M250238-P4 或 UB-06" confirm-type="search" @confirm="submitInventoryQuery" />
          </view>
          <view v-if="inventoryQuerySearched" class="inventory-result">
            <view class="inventory-result-head">
              <text>{{ inventoryQueryResultTitle }}</text>
              <text>共 {{ inventoryQueryRows.length }} 条</text>
            </view>
            <view v-if="inventoryQueryRows.length" class="inventory-result-table">
              <view class="inventory-result-row head">
                <text>{{ inventoryQueryTypeValue === 'warehouses' ? '仓库' : '名称' }}</text>
              </view>
              <button v-for="row in inventoryQueryRows" :key="row.name" class="inventory-result-row clickable" @click="queryInventoryRow(row)">
                <text>{{ row.name }}</text>
              </button>
            </view>
            <text v-else class="inventory-empty">未查询到库存记录。</text>
          </view>
          <text v-else class="dialog-help">可查看仓库列表、某仓库下的模具、某模具所在仓库，或按关键词查询库存明细。</text>
        </view>
        <view class="inventory-dialog-actions">
          <button class="secondary-action" @click="closeInventoryQuery">取消</button>
          <button v-if="inventoryQuerySearched" class="secondary-action" :disabled="sending" @click="sendInventoryQueryToAi">发送AI查询</button>
          <button class="primary-action" :disabled="sending" @click="submitInventoryQuery">查询</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { warehouseAiConversationApi } from '../../../api/warehouse/aiConversation'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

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
const localSessions = ref([])
const roleQueueSummary = ref(null)
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const workflowSubmitting = ref(false)
const orderTraceRows = ref([])
const orderTraceLoading = ref(false)
const orderTraceError = ref('')
const orderTraceQuery = ref('')
const orderTraceQueryDraft = ref('')
const orderTraceView = ref('all')
const orderTraceShipmentStatus = ref('all')
const inventoryQueryPopup = ref(null)
const inventoryQueryTypeIndex = ref(0)
const inventoryWarehouseIndex = ref(0)
const inventoryKeyword = ref('')
const inventoryQuerySearched = ref(false)
const inventoryQueryRows = ref([])
const inventoryQueryResultTitle = ref('')
const STORAGE_KEY_WAREHOUSE_AI_SESSIONS = 'warehouse_ai_conversation_sessions'
const WAREHOUSE_RESIDENT_SESSION_TITLES = ['仓库人员常驻会话', '仓库人员常驻对话']

const pageTitle = computed(() => {
  if (currentMode.value === 'todo') return '仓库人员待办事项'
  if (currentMode.value === 'orderCenter') return '订单中心'
  return '仓库人员工作台'
})
const busy = computed(() => loading.value || sending.value || roleQueueLoading.value || orderTraceLoading.value || workflowSubmitting.value)
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items || roleQueueSummary.value?.tasks || roleQueueSummary.value?.data))
const todoSummary = computed(() => {
  const items = roleQueueItems.value
  return {
    pending: Number(roleQueueSummary.value?.pendingCount ?? roleQueueSummary.value?.pending_count ?? items.filter((item) => !['in_progress', 'waiting_external', 'done', 'completed'].includes(compactText(item.status))).length),
    inProgress: Number(roleQueueSummary.value?.inProgressCount ?? roleQueueSummary.value?.in_progress_count ?? items.filter((item) => compactText(item.status) === 'in_progress').length),
    waitingExternal: Number(roleQueueSummary.value?.waitingExternalCount ?? roleQueueSummary.value?.waiting_external_count ?? items.filter((item) => compactText(item.status) === 'waiting_external').length)
  }
})
const visibleLocalSessions = computed(() => filterWarehouseHistorySessions(localSessions.value))
const groupedLocalSessions = computed(() => ['今天', '昨天', '近七天', '更早'].map((label) => ({ label, sessions: visibleLocalSessions.value.filter((item) => dateGroup(item.updatedAt) === label) })).filter((group) => group.sessions.length))
const orderTraceViewOptions = [
  { label: '全部订单', value: 'all' },
  { label: '活跃订单', value: 'active' },
  { label: '对账订单', value: 'reconciled' }
]
const orderTraceShipmentOptions = [
  { label: '全部', value: 'all' },
  { label: '未发货', value: 'pending' },
  { label: '已发货', value: 'shipped' },
  { label: '已入库', value: 'inbound' }
]
const inventoryQueryTypes = [
  { label: '查看仓库', value: 'warehouses' },
  { label: '查模具库存', value: 'mold' },
  { label: '查物料库存', value: 'material' },
  { label: '查到货/收货异常', value: 'arrival' }
]
const inventoryWarehouseOptions = [
  { label: '全部仓库', value: '' },
  { label: '物料库', value: '物料库' },
  { label: '成品库', value: '成品库' },
  { label: '半成品库', value: '半成品库' },
  { label: '闲置库', value: '闲置库' },
  { label: '车间临时库', value: '车间临时库' }
]
const inventoryQueryTypeValue = computed(() => inventoryQueryTypes[inventoryQueryTypeIndex.value]?.value || 'warehouses')
const orderTraceViewIndex = computed(() => Math.max(orderTraceViewOptions.findIndex((item) => item.value === orderTraceView.value), 0))
const orderTraceShipmentIndex = computed(() => Math.max(orderTraceShipmentOptions.findIndex((item) => item.value === orderTraceShipmentStatus.value), 0))
const orderTraceStats = computed(() => {
  const rows = orderTraceRows.value
  const molds = new Set(rows.map((row) => compactText(row.mold_no || row.moldNo || row.mold_code || row.moldCode)).filter(Boolean))
  const blockers = rows.filter((row) => ['blocked', 'pending', 'waiting_external'].includes(compactText(row.status || row.current_status))).length
  return [
    { label: '流程数', value: rows.length },
    { label: '模具数', value: molds.size },
    { label: '待处理/阻塞', value: blockers },
    { label: '最新状态', value: rows[0] ? traceStatusLabel(rows[0]) : '-' }
  ]
})
const orderTraceGroups = computed(() => {
  const map = new Map()
  for (const row of orderTraceRows.value) {
    const key = compactText(row.mold_no || row.moldNo || row.mold_code || row.moldCode || row.project_no || row.projectNo || '未分组')
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(row)
  }
  return Array.from(map.entries()).map(([key, items]) => ({ key, label: key, items }))
})

function getRecord(value) { return value && typeof value === 'object' && !Array.isArray(value) ? value : null }
function getArray(value) { return Array.isArray(value) ? value : [] }
function compactText(value) { return value === undefined || value === null ? '' : String(value).trim() }
function displayValue(value, fallback = '-') { return compactText(value) || fallback }
function firstText(...values) { for (const value of values) { const text = compactText(value); if (text) return text } return '' }
function modeClass(mode, base = 'mode-tab') { return currentMode.value === mode ? `${base} active` : base }

function normalizeMessage(message = {}, fallbackRole = 'assistant') {
  const role = firstText(message.role, message.sender, message.type, fallbackRole)
  return {
    id: firstText(message.id, message.messageId, message.message_id),
    role: role === 'human' ? 'user' : (role === 'assistant' || role === 'user' ? role : fallbackRole),
    content: firstText(message.content, message.displayContent, message.display_content, message.text, message.message),
    createdAt: firstText(message.createdAt, message.created_at, message.time, message.timestamp) || new Date().toISOString(),
    widgets: normalizeMessageWidgets(message),
    uiActions: getArray(message.uiActions || message.ui_actions || message.actions).map(normalizeUiAction).filter(Boolean),
    interaction: normalizeInteraction(message)
  }
}

function normalizeUiAction(action, index = 0) {
  const record = getRecord(action)
  if (!record) return null
  const payload = getRecord(record.payload) || {}
  return {
    ...record,
    id: firstText(record.id, record.key) || `action-${index}`,
    label: firstText(record.label, record.title, record.name),
    title: firstText(record.title, record.label, record.name),
    description: firstText(record.description, record.desc, record.summary),
    prompt: firstText(record.prompt, record.question, record.content, payload.prompt, payload.question, payload.content),
    routePath: firstText(record.routePath, record.route_path, payload.routePath, payload.route_path)
  }
}

function normalizeInteraction(message = {}) {
  const raw = getRecord(message.interaction || message.interaction_request)
  if (!raw) return null
  return {
    ...raw,
    actionType: raw.actionType || raw.action_type || raw.type,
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
  const rows = getArray(record.rows || record.items || record.data)
  const sections = getArray(record.sections).length
    ? getArray(record.sections)
    : (rows.length ? [{ title: record.sectionTitle || record.section_title || record.title || '明细', rows, columns: record.columns || record.tableColumns || record.table_columns }] : [])
  return {
    ...record,
    id: firstText(record.id, record.key) || `widget-${index}`,
    title: firstText(record.title, record.label, record.name),
    subtitle: firstText(record.subtitle, record.description, record.desc),
    message: firstText(record.message, record.summary),
    badge: firstText(record.badge, record.badgeLabel, record.badge_label, record.mode),
    stats: getArray(record.stats || record.metrics || record.summaryItems || record.summary_items),
    sections
  }
}
function messageHasDisplayContent(message) { return Boolean(message.content || message.widgets.length || message.uiActions.length || message.interaction) }
function extractState(response = {}) { return response.state || response.data?.state || response.data || {} }
function applySessionState(state = {}) {
  sessionState.value = getRecord(state) || {}
  sessionId.value = firstText(state.sessionId, state.session_id, sessionId.value)
  messages.value = getArray(state.messages).map((item) => normalizeMessage(item)).filter(messageHasDisplayContent)
  scrollBottom()
}
function normalizeSessionSummary(session = {}) {
  return {
    sessionId: firstText(session.sessionId, session.session_id, session.id),
    title: firstText(session.title, session.name, '仓库人员对话'),
    updatedAt: firstText(session.updatedAt, session.updated_at, session.createdAt, session.created_at) || new Date().toISOString()
  }
}

function isWarehouseResidentSession(session = {}) {
  const title = firstText(
    session.title,
    session.name,
    session.sessionTitle,
    session.session_title,
    session.sessionName,
    session.session_name,
    session.conversationTitle,
    session.conversation_title
  )
  return WAREHOUSE_RESIDENT_SESSION_TITLES.some((residentTitle) => title.includes(residentTitle))
}

function filterWarehouseHistorySessions(sessions = []) {
  return getArray(sessions).filter((session) => !isWarehouseResidentSession(session))
}

function loadLocalSessions() {
  const storedSessions = getArray(uni.getStorageSync(STORAGE_KEY_WAREHOUSE_AI_SESSIONS)).map(normalizeSessionSummary).filter((item) => item.sessionId)
  localSessions.value = filterWarehouseHistorySessions(storedSessions)
  if (localSessions.value.length !== storedSessions.length) saveLocalSessions()
  loadRemoteSessions()
}
async function loadRemoteSessions() {
  const res = await warehouseAiConversationApi.listSidebarSummaries()
  if (res.code === API_CODE_SUCCESS) filterWarehouseHistorySessions(getArray(res.data).map(normalizeSessionSummary).filter((item) => item.sessionId)).forEach(upsertLocalSession)
}
function saveLocalSessions() {
  localSessions.value = filterWarehouseHistorySessions(localSessions.value).slice(0, 30)
  uni.setStorageSync(STORAGE_KEY_WAREHOUSE_AI_SESSIONS, localSessions.value)
}
function upsertLocalSession(session) {
  if (!session.sessionId || isWarehouseResidentSession(session)) return
  localSessions.value = [session, ...localSessions.value.filter((item) => item.sessionId !== session.sessionId)].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()).slice(0, 30)
  saveLocalSessions()
}

async function openTodo() {
  closeSessionDrawer()
  currentMode.value = 'todo'
  await loadResidentSession()
  await loadRoleQueue()
}
async function loadResidentSession() {
  loading.value = true
  try {
    const res = await warehouseAiConversationApi.getResidentSession()
    if (res.code === API_CODE_SUCCESS) applySessionState(extractState(res))
  } finally {
    loading.value = false
  }
}
async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const res = await warehouseAiConversationApi.getRoleQueueSummary()
    if (res.code !== API_CODE_SUCCESS) {
      roleQueueError.value = res.message || '加载仓库待办失败'
      return
    }
    roleQueueSummary.value = res.data || {}
  } finally {
    roleQueueLoading.value = false
  }
}

async function openOrderCenter() {
  closeSessionDrawer()
  currentMode.value = 'orderCenter'
  await refreshOrderCenter()
}
async function refreshOrderCenter() {
  orderTraceLoading.value = true
  orderTraceError.value = ''
  try {
    const res = await warehouseAiConversationApi.listProcurementTraces({
      q: orderTraceQuery.value || null,
      limit: orderTraceQuery.value ? 80 : 160,
      include_reconcile: orderTraceView.value !== 'active',
      reconcile_only: orderTraceView.value === 'reconciled',
      shipment_status: orderTraceShipmentStatus.value === 'all' ? null : orderTraceShipmentStatus.value,
      role_resident: 'warehouse_user'
    })
    if (res.code !== API_CODE_SUCCESS) {
      orderTraceRows.value = []
      orderTraceError.value = res.message || '订单中心加载失败'
      return
    }
    orderTraceRows.value = getArray(res.data)
  } finally {
    orderTraceLoading.value = false
  }
}
function applyOrderTraceQuery() {
  orderTraceQuery.value = compactText(orderTraceQueryDraft.value)
  refreshOrderCenter()
}
function changeOrderTraceView(event) {
  orderTraceView.value = orderTraceViewOptions[Number(event.detail.value)]?.value || 'all'
  refreshOrderCenter()
}
function changeOrderTraceShipment(event) {
  orderTraceShipmentStatus.value = orderTraceShipmentOptions[Number(event.detail.value)]?.value || 'all'
  refreshOrderCenter()
}

function startNewChat() {
  closeSessionDrawer()
  currentMode.value = 'chat'
  sessionId.value = ''
  sessionState.value = {}
  messages.value = []
  inputText.value = ''
  scrollBottom()
}
async function openHistorySession(item) {
  if (!item.sessionId || isWarehouseResidentSession(item)) return
  currentMode.value = 'chat'
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await warehouseAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载会话失败')
      return
    }
    applySessionState(extractState(res))
    upsertLocalSession({ ...item, updatedAt: new Date().toISOString() })
  } finally {
    loading.value = false
  }
}
async function deleteHistorySession(item) {
  if (!item.sessionId) return
  const res = await warehouseAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) {
    toast.showErrorToast(res.message || '删除会话失败')
    return
  }
  localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
  saveLocalSessions()
  if (sessionId.value === item.sessionId) startNewChat()
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  inputText.value = ''
  messages.value = [...messages.value, normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() }, 'user')]
  sending.value = true
  scrollBottom()
  try {
    if (!sessionId.value) {
      const created = await warehouseAiConversationApi.createChatSession(content.slice(0, 30) || '仓库人员对话')
      if (created.code !== API_CODE_SUCCESS) {
        toast.showErrorToast(created.message || '创建会话失败')
        return
      }
      const state = extractState(created)
      sessionId.value = firstText(state.sessionId, state.session_id, created.data?.sessionId, created.data?.session_id)
      upsertLocalSession({ sessionId: sessionId.value, title: content.slice(0, 30) || '仓库人员对话', updatedAt: new Date().toISOString() })
    }
    const res = await warehouseAiConversationApi.sendMessage(sessionId.value, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      return
    }
    const refreshed = await refreshCurrentSessionMessages()
    if (!refreshed) {
      const fallback = normalizeMessage({
        role: 'assistant',
        content: firstText(res.data?.assistant_message, res.data?.assistantMessage, res.data?.message),
        createdAt: new Date().toISOString(),
        uiActions: res.data?.ui_actions || res.data?.uiActions || [],
        interaction: res.data?.interaction || res.data?.interaction_request || null
      })
      if (messageHasDisplayContent(fallback)) messages.value = [...messages.value, fallback]
    }
    upsertLocalSession({ sessionId: sessionId.value, title: localSessions.value.find((item) => item.sessionId === sessionId.value)?.title || content.slice(0, 30) || '仓库人员对话', updatedAt: new Date().toISOString() })
    scrollBottom()
  } finally {
    sending.value = false
  }
}
async function refreshCurrentSessionMessages() {
  if (!sessionId.value) return false
  const res = await warehouseAiConversationApi.getSession(sessionId.value)
  if (res.code !== API_CODE_SUCCESS) return false
  applySessionState(extractState(res))
  return true
}

function openSessionDrawer() { sessionDrawer.value?.open?.() }
function closeSessionDrawer() { sessionDrawer.value?.close?.() }
function taskKey(task) { return firstText(task.id, task.source_biz_id, task.title, JSON.stringify(task).slice(0, 80)) }
function taskPayload(task = {}) {
  const payload = getRecord(task.payload) || {}
  return Object.keys(getRecord(payload.warehouse) || {}).length ? getRecord(payload.warehouse) : payload
}
function warehouseTaskDetails(task = {}) {
  const payload = taskPayload(task)
  const order = getRecord(payload.order) || {}
  const stock = getRecord(payload.stock) || {}
  return [getArray(payload.details), getArray(payload.detailList), getArray(payload.materials), getArray(payload.items), getArray(order.details), getArray(stock.details), getArray(stock.batches)].find((items) => items.length) || []
}
function warehouseTaskBadge(task = {}) { return task.task_type === 'outsource_material_supply_task' ? '发货确认' : '入库确认' }
function warehouseTaskTitle(task = {}) {
  const payload = taskPayload(task)
  const bizNo = firstText(payload.orderNo, payload.requestNo, payload.inboundNo, payload.shipmentNo, payload.batchNo, payload.materialNo, task.source_biz_id)
  if (!bizNo) return firstText(task.title, '仓库任务')
  return `${warehouseTaskBadge(task)}：${bizNo}`
}
function warehouseTaskMeta(task = {}) {
  const payload = taskPayload(task)
  return [
    { label: '待入库来源', value: sourceLabel(task, payload) },
    { label: '入库类型', value: inboundTypeLabel(task, payload) },
    { label: task.task_type === 'warehouse_processor_inbound_confirm' ? '加工商' : '供应商', value: firstText(payload.supplierName, payload.supplier_name, payload.processorName, payload.processor_name, payload.partnerName, payload.partner_name, '-') }
  ]
}
function sourceLabel(task, payload) {
  if (task.task_type === 'outsource_material_supply_task') return firstText(payload.sourceLabel, payload.source_label, '委外发货')
  if (task.task_type === 'warehouse_processor_inbound_confirm') return '加工商入库'
  return firstText(payload.sourceLabel, payload.source_label, '供应商入库')
}
function inboundTypeLabel(task, payload) {
  if (task.task_type === 'outsource_material_supply_task') return firstText(payload.outsourceTypeLabel, payload.outsource_type_label, '委外发货')
  if (task.task_type === 'warehouse_processor_inbound_confirm') return firstText(payload.outsourceTypeLabel, payload.outsource_type_label, '零件委外')
  return firstText(payload.inboundTypeLabel, payload.inbound_type_label, '原料入库')
}
function detailName(row = {}) { return displayValue(firstText(row.materialName, row.material_name, row.itemName, row.partName, row.part_name, row.name)) }
function detailCode(row = {}) { return displayValue(firstText(row.materialNo, row.material_no, row.materialCode, row.material_code, row.partNo, row.part_no, row.code)) }
function detailQuantity(row = {}) { return displayValue(firstText(row.quantity, row.qty, row.availableQty, row.inboundQty, row.inboundQuantity, row.pendingInboundQty, row.pending_inbound_qty)) }
function detailWarehouse(row = {}, task = {}) {
  const payload = taskPayload(task)
  return displayValue(firstText(row.targetWarehouse, row.target_warehouse, row.warehouseName, row.warehouse_name, row.warehouse, payload.targetWarehouse, payload.target_warehouse, payload.warehouseName, payload.warehouse_name, payload.warehouse, inferredWarehouse(payload)))
}
function inferredWarehouse(payload = {}) {
  const target = firstText(payload.processorInboundTarget, payload.processor_inbound_target)
  if (target === 'finished') return '成品库'
  if (target === 'semi_finished') return '半成品库'
  const sourceType = firstText(payload.sourceType, payload.source_type)
  if (sourceType === 'semi_finished_stock') return '半成品库'
  if (sourceType === 'material_stock') return '物料库'
  return ''
}
function warehouseTaskActionKind(task = {}) {
  const payload = taskPayload(task)
  const type = compactText(task.task_type || task.taskType || task.type).toLowerCase()
  const sourceType = compactText(payload.sourceType || payload.source_type || payload.sourceBizType || payload.source_biz_type).toLowerCase()
  const title = compactText(task.title || payload.title || payload.inboundNo || payload.inbound_no || payload.orderNo || payload.order_no)
  const badge = compactText(task.badge || task.badgeLabel || task.task_label || payload.badge || payload.badgeLabel)
  const sourceLabelText = compactText(payload.sourceLabel || payload.source_label || payload.sourceBizTypeLabel || payload.source_biz_type_label)
  const inboundLabelText = compactText(payload.inboundTypeLabel || payload.inbound_type_label || payload.inboundType || payload.inbound_type)
  if (type.includes('outsource_material_supply') || type.includes('shipment') || sourceType.includes('material_stock') || sourceType.includes('semi_finished_stock')) return 'shipment'
  if (type.includes('processor') || compactText(payload.processorInboundTarget || payload.processor_inbound_target)) return 'processorInbound'
  if (type.includes('arrival') || title.includes('到货')) return 'arrival'
  if (
    type.includes('inbound') ||
    title.includes('入库') ||
    badge.includes('入库') ||
    sourceLabelText.includes('入库') ||
    inboundLabelText.includes('入库') ||
    firstText(payload.inboundId, payload.inbound_id, payload.inboundNo, payload.inbound_no, payload.id, task.source_biz_id)
  ) return 'inbound'
  if (firstText(task.id, task.source_biz_id, task.sourceBizId, payload.id)) return 'inbound'
  return ''
}
function canSubmitWarehouseTask(task = {}) { return Boolean(warehouseTaskActionKind(task)) }
function warehouseTaskActionLabel(task = {}) {
  const kind = warehouseTaskActionKind(task)
  if (kind === 'shipment') return '发货确认'
  if (kind === 'arrival') return '到货确认'
  return '入库确认'
}
function taskIdValue(task = {}) {
  const payload = taskPayload(task)
  return firstText(
    payload.inboundId,
    payload.inbound_id,
    payload.deliveryId,
    payload.delivery_id,
    payload.shipmentId,
    payload.shipment_id,
    payload.batchId,
    payload.batch_id,
    payload.taskId,
    payload.task_id,
    payload.id,
    task.source_biz_id,
    task.sourceBizId,
    task.id
  )
}
function taskIds(task = {}) {
  const payload = taskPayload(task)
  const raw = payload.taskIds || payload.supplyTaskIds
  if (Array.isArray(raw)) return raw.filter((value) => typeof value === 'string' || typeof value === 'number')
  const single = firstText(payload.taskId, payload.task_id, payload.supplyTaskId, payload.supply_task_id, payload.id, task.source_biz_id, task.sourceBizId, task.id)
  return single ? [single] : []
}
function processorInboundDetails(task = {}) {
  const payload = taskPayload(task)
  const rows = getArray(payload.inboundDetails).length ? getArray(payload.inboundDetails) : warehouseTaskDetails(task)
  return rows.map((row) => {
    const shipmentLineId = firstText(row.shipmentLineId, row.shipment_line_id, row.id)
    const inboundQty = Number(row.inboundQty ?? row.inbound_qty ?? row.pendingInboundQty ?? row.pending_inbound_qty ?? row.quantity ?? row.qty)
    return shipmentLineId && Number.isFinite(inboundQty) && inboundQty > 0 ? { shipmentLineId, inboundQty } : null
  }).filter(Boolean)
}
async function submitWarehouseTask(task) {
  if (workflowSubmitting.value) return
  const currentTaskId = taskIdValue(task)
  if (!currentTaskId && warehouseTaskActionKind(task) !== 'shipment') {
    toast.showErrorToast('缺少入库/到货业务ID，无法提交 ERP')
    return
  }
  workflowSubmitting.value = true
  try {
    let res = null
    const kind = warehouseTaskActionKind(task)
    if (kind === 'inbound') res = await warehouseAiConversationApi.confirmWarehouseInbound({ inboundId: currentTaskId })
    else if (kind === 'arrival') res = await warehouseAiConversationApi.confirmWarehouseArrival({ deliveryId: currentTaskId })
    else if (kind === 'processorInbound') res = await warehouseAiConversationApi.confirmProcessorInbound({ shipmentId: currentTaskId, inboundDetails: processorInboundDetails(task) })
    else if (kind === 'shipment') {
      const ids = taskIds(task)
      if (!ids.length) {
        toast.showErrorToast('缺少发货任务ID，无法提交 ERP')
        return
      }
      res = await warehouseAiConversationApi.confirmOutsourceMaterialShipment({ taskIds: ids })
    }
    if (!res || res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res?.message || '提交失败')
      return
    }
    toast.showSuccessToast(res.data?.message || '已提交 ERP')
    await loadRoleQueue()
  } finally {
    workflowSubmitting.value = false
  }
}

function traceTitle(trace = {}) { return firstText(trace.title, trace.order_no, trace.orderNo, trace.purchase_order_no, trace.purchaseOrderNo, trace.design_no, trace.designNo, '订单流程') }
function traceSubtitle(trace = {}) { return firstText(trace.subtitle, trace.mold_no, trace.moldNo, trace.supplier_name, trace.supplierName, trace.current_stage, trace.currentStage, '-') }
function traceStatusLabel(trace = {}) { return firstText(trace.status_label, trace.statusLabel, trace.current_status_label, trace.currentStatusLabel, trace.status, '-') }
function traceStatusTone(trace = {}) {
  const status = compactText(trace.status || trace.current_status)
  if (['done', 'completed', 'inbound'].includes(status)) return 'ok'
  if (['blocked', 'waiting_external', 'pending'].includes(status)) return 'warn'
  return 'pending'
}

function uiActionLabel(action) { return firstText(action.label, action.title, action.name, '结果操作') }
function uiActionDescription(action) { return firstText(action.description, action.desc, action.summary) }
function handleUiAction(action) {
  if (action.prompt) {
    inputText.value = action.prompt
    sendMessage()
    return
  }
  if (action.routePath && action.routePath.startsWith('/pages/')) uni.navigateTo({ url: action.routePath })
}
function widgetTitle(widget = {}) { return firstText(widget.title, widget.label, widget.name, '查询结果') }
function widgetSubtitle(widget = {}) { return firstText(widget.subtitle, widget.description, widget.desc) }
function widgetBadge(widget = {}) { return firstText(widget.badge, widget.badgeLabel, widget.badge_label) }
function widgetMessage(widget = {}) { return firstText(widget.message, widget.summary) }
function widgetStats(widget = {}) { return getArray(widget.stats).slice(0, 4) }
function widgetSections(widget = {}) { return getArray(widget.sections).filter((section) => widgetRows(section).length || getArray(section.columns || section.tableColumns || section.table_columns).length) }
function widgetRows(section = {}) { return getArray(section.rows || section.items || section.data).map((row) => getRecord(row)).filter(Boolean).slice(0, 12) }
function widgetSectionTitle(section = {}) { return firstText(section.title, section.label, section.name, '明细') }
function widgetColumns(section = {}) {
  const rows = widgetRows(section)
  const explicit = getArray(section.columns || section.tableColumns || section.table_columns)
    .map((column) => ({
      key: firstText(column.key, column.prop, column.field, column.name),
      label: firstText(column.label, column.title, column.name, column.key, column.prop)
    }))
    .filter((column) => column.key)
  if (explicit.length) return explicit.slice(0, 6)
  const firstRow = rows[0] || {}
  return Object.keys(firstRow).slice(0, 6).map((key) => ({ key, label: key }))
}
function widgetTableStyle(section = {}) { return { width: `${Math.max(widgetColumns(section).length, 4) * 170}rpx` } }
function widgetRowStyle(section = {}) { return { gridTemplateColumns: `repeat(${Math.max(widgetColumns(section).length || 1, 1)}, minmax(0, 1fr))` } }
function isChipSection(section = {}) {
  const rows = widgetRows(section)
  if (!rows.length || rows.length > 8) return false
  const columns = widgetColumns(section)
  return columns.length <= 2 && rows.every((row) => widgetRowLabel(row) !== '-')
}
function widgetRowLabel(row = {}) {
  return displayValue(firstText(row.warehouseName, row.warehouse_name, row.name, row.label, row.title, row.value, row.code))
}
function cellText(value) {
  if (Array.isArray(value)) return value.map((item) => displayValue(item)).join('、')
  if (getRecord(value)) return JSON.stringify(value)
  return displayValue(value)
}
async function sendWidgetChipQuery(row = {}) {
  const label = widgetRowLabel(row)
  if (!label || label === '-') return
  inputText.value = `查看 ${label} 库存明细`
  await sendMessage()
}
function openInventoryQuery() {
  inventoryQuerySearched.value = false
  inventoryQueryRows.value = []
  inventoryQueryResultTitle.value = ''
  inventoryQueryPopup.value?.open?.()
}
function closeInventoryQuery() {
  inventoryQueryPopup.value?.close?.()
}
function changeInventoryQueryType(event) {
  inventoryQueryTypeIndex.value = Number(event.detail.value) || 0
  inventoryQuerySearched.value = false
  inventoryQueryRows.value = []
}
function changeInventoryWarehouse(event) {
  inventoryWarehouseIndex.value = Number(event.detail.value) || 0
  inventoryQuerySearched.value = false
  inventoryQueryRows.value = []
}
async function submitInventoryQuery() {
  const type = inventoryQueryTypes[inventoryQueryTypeIndex.value] || inventoryQueryTypes[0]
  const warehouse = inventoryWarehouseOptions[inventoryWarehouseIndex.value]?.value || ''
  const keyword = compactText(inventoryKeyword.value)
  inventoryQuerySearched.value = true
  if (type.value === 'warehouses') {
    inventoryQueryResultTitle.value = '仓库列表'
    inventoryQueryRows.value = inventoryWarehouseOptions.filter((item) => item.value).map((item) => ({ name: item.label, prompt: `查看${item.label}库存概况` }))
    return
  }
  inventoryQueryResultTitle.value = warehouse ? `${warehouse}库存明细` : '库存明细'
  inventoryQueryRows.value = []
}

async function sendInventoryQueryToAi() {
  const prompt = buildInventoryQueryPrompt()
  inputText.value = prompt
  closeInventoryQuery()
  await sendMessage()
}

async function queryInventoryRow(row = {}) {
  inputText.value = firstText(row.prompt, `查看 ${row.name} 库存明细`)
  closeInventoryQuery()
  await sendMessage()
}

function buildInventoryQueryPrompt() {
  const type = inventoryQueryTypes[inventoryQueryTypeIndex.value] || inventoryQueryTypes[0]
  const warehouse = inventoryWarehouseOptions[inventoryWarehouseIndex.value]?.value || ''
  const keyword = compactText(inventoryKeyword.value)
  const parts = []
  if (type.value === 'warehouses') parts.push('查看仓库列表和库存概况')
  if (type.value === 'mold') parts.push('查询模具库存')
  if (type.value === 'material') parts.push('查询物料库存')
  if (type.value === 'arrival') parts.push('查询到货状态或收货异常')
  if (warehouse) parts.push(`仓库：${warehouse}`)
  if (keyword) parts.push(`关键词：${keyword}`)
  return parts.join('，') || '查询仓库库存'
}
function interactionTitle(interaction) { return firstText(interaction?.title, interaction?.name, '需要确认') }
function interactionMessage(interaction) { return firstText(interaction?.message, interaction?.description) }
function interactionOptions(interaction) {
  return getArray(interaction?.options).map((option, index) => ({
    label: firstText(option.label, option.title, option.value, `选项 ${index + 1}`),
    value: option.value ?? option.label,
    description: firstText(option.description, option.desc)
  }))
}
async function submitInteraction(interaction, option) {
  const actionType = compactText(interaction?.actionType)
  if (actionType === 'warehouse.query.select_warehouse') {
    const moldNo = firstText(interaction.values?.moldNo, interaction.values?.mold_no)
    const selectedWarehouse = firstText(option?.value, option?.label)
    if (moldNo && selectedWarehouse) {
      inputText.value = `查看 ${selectedWarehouse} ${moldNo} 零件明细`
      await sendMessage()
    }
    return
  }
  if (actionType === 'warehouse.query.select_mold') {
    const warehouseName = firstText(interaction.values?.warehouseName, interaction.values?.warehouse_name)
    const selectedMoldNo = firstText(option?.value, option?.label)
    if (warehouseName && selectedMoldNo) {
      inputText.value = `查看 ${warehouseName} ${selectedMoldNo} 零件明细`
      await sendMessage()
    }
    return
  }
  toast.showToast('该确认项请在对应业务页面继续处理')
}

function messageKey(message, index) { return message.id || `${message.role}-${message.createdAt}-${index}` }
function scrollBottom() { nextTick(() => { scrollIntoView.value = ''; nextTick(() => { scrollIntoView.value = 'message-bottom' }) }) }
function formatTime(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  const pad = (num) => String(num).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
function formatRelativeTime(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return ''
  const diff = Date.now() - date.getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  return formatTime(value)
}
function dateGroup(value) {
  const date = value ? new Date(value) : new Date()
  const now = new Date()
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const time = date.getTime()
  if (time >= startToday) return '今天'
  if (time >= startToday - 86400000) return '昨天'
  if (time >= startToday - 7 * 86400000) return '近七天'
  return '更早'
}

async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:warehouseUser'], ['warehouse_user'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await openTodo()
}
onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') loadRoleQueue()
  if (currentMode.value === 'orderCenter') refreshOrderCenter()
  if (currentMode.value === 'chat' && sessionId.value) refreshCurrentSessionMessages()
})
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top)); min-height: 0; background: #f4f7fb; display: flex; flex-direction: column; overflow: hidden; color: #0f172a; }
.chat-head { flex: 0 0 auto; padding: 18rpx 24rpx; background: #fff; border-bottom: 1rpx solid #dbe4ef; display: flex; align-items: center; gap: 14rpx; }
.chat-title-wrap { flex: 1; min-width: 0; }
.chat-title { display: block; font-size: 31rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chat-subtitle { display: block; margin-top: 4rpx; font-size: 22rpx; color: #64748b; }
.icon-btn { width: 60rpx; height: 60rpx; min-height: 60rpx; margin: 0; padding: 0; border: 0; border-radius: 14rpx; background: #eff6ff; display: flex; align-items: center; justify-content: center; }
.menu-btn { background: transparent; }
.mode-tabs { flex: 0 0 auto; padding: 14rpx 20rpx; background: #eef3f9; border-bottom: 1rpx solid #dbe4ef; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10rpx; }
.mode-tab { min-width: 0; height: 70rpx; min-height: 70rpx; margin: 0; padding: 0 8rpx; border: 0; border-radius: 14rpx; background: transparent; display: flex; align-items: center; justify-content: center; gap: 8rpx; }
.mode-tab text { color: #334155; font-size: 24rpx; font-weight: 800; }
.mode-tab.active { background: #dde7f3; }
.content-scroll { flex: 1 1 0; height: 0; min-height: 0; }
.content-inner { width: 100%; min-height: 100%; padding: 20rpx; box-sizing: border-box; overflow-x: hidden; }
.page-title-row,.order-panel-head,.task-card-head,.erp-actions { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; min-width: 0; }
.view-title { display: block; font-size: 38rpx; line-height: 1.25; font-weight: 900; }
.small-btn,.query-btn,.icon-refresh { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 18rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; display: flex; align-items: center; justify-content: center; gap: 8rpx; color: #334155; font-size: 22rpx; font-weight: 800; }
.summary-card,.order-stats { margin-top: 18rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; overflow: hidden; display: grid; grid-template-columns: repeat(3, 1fr); }
.summary-card view,.order-stats view { min-width: 0; padding: 22rpx; border-right: 1rpx solid #e2e8f0; }
.summary-card view:last-child,.order-stats view:last-child { border-right: 0; }
.summary-card text,.order-stats text { display: block; color: #64748b; font-size: 21rpx; }
.summary-card text:last-child,.order-stats text:last-child { margin-top: 6rpx; color: #0f172a; font-size: 34rpx; font-weight: 900; }
.state-card { margin-top: 18rpx; padding: 24rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; color: #64748b; font-size: 23rpx; }
.state-card.error { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.task-list,.trace-list { margin-top: 18rpx; display: grid; gap: 18rpx; }
.task-card,.order-panel,.composer-card { width: 100%; max-width: 100%; min-width: 0; border: 1rpx solid #dbe4ef; border-radius: 16rpx; background: #fff; box-shadow: 0 10rpx 28rpx rgba(15,23,42,.05); box-sizing: border-box; overflow: hidden; }
.task-card { padding: 20rpx; }
.task-card-head { align-items: flex-start; }
.task-card-head > view { flex: 1 1 auto; min-width: 0; }
.tag-row { display: flex; gap: 8rpx; margin-bottom: 10rpx; }
.tag { padding: 4rpx 12rpx; border-radius: 999rpx; font-size: 20rpx; font-weight: 900; }
.tag.warning { border: 1rpx solid #fed7aa; color: #c2410c; background: #fff7ed; }
.tag.blue { border: 1rpx solid #bfdbfe; color: #1d4ed8; background: #eff6ff; }
.task-title { display: block; max-width: 100%; color: #0f172a; font-size: 27rpx; line-height: 1.35; font-weight: 900; word-break: break-word; }
.task-kind,.task-time { display: block; margin-top: 6rpx; color: #64748b; font-size: 21rpx; }
.task-time { flex: 0 1 150rpx; max-width: 150rpx; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: right; }
.task-meta { margin-top: 18rpx; display: grid; grid-template-columns: 1fr; border-left: 1rpx solid #e2e8f0; }
.task-meta view { min-width: 0; padding: 8rpx 16rpx; border-right: 0; border-bottom: 1rpx solid #e2e8f0; }
.task-meta view:last-child { border-bottom: 0; }
.task-meta text { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.task-meta text:first-child { color: #64748b; font-size: 20rpx; }
.task-meta text:last-child { margin-top: 4rpx; color: #0f172a; font-size: 22rpx; font-weight: 900; }
.detail-title { margin-top: 18rpx; display: flex; align-items: center; justify-content: space-between; color: #0f172a; font-size: 23rpx; font-weight: 900; }
.table-scroll { display: block; margin-top: 10rpx; width: 100%; max-width: 100%; overflow: hidden; }
.detail-table { width: 100%; max-width: 100%; min-width: 0; border: 1rpx solid #dbe4ef; border-radius: 12rpx; overflow: hidden; background: #fff; box-sizing: border-box; }
.detail-row { min-height: 58rpx; display: grid; grid-template-columns: 1.25fr 1.2fr .8fr 1fr; border-bottom: 1rpx solid #e2e8f0; }
.detail-row:last-child { border-bottom: 0; }
.detail-row text { min-width: 0; padding: 12rpx 10rpx; border-right: 1rpx solid #e2e8f0; color: #334155; font-size: 20rpx; line-height: 1.35; word-break: break-word; overflow-wrap: anywhere; }
.detail-row text:last-child { border-right: 0; }
.detail-head { background: #f8fafc; }
.detail-head text { color: #64748b; font-weight: 900; }
.detail-empty { padding: 18rpx; color: #64748b; font-size: 22rpx; }
.erp-actions { margin-top: 18rpx; flex-wrap: wrap; }
.erp-actions > text { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.primary-action { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 20rpx; border: 0; border-radius: 12rpx; background: #3f7568; color: #fff; display: flex; align-items: center; justify-content: center; gap: 8rpx; font-size: 23rpx; font-weight: 900; }
.primary-action[disabled] { opacity: .65; }
.order-search { height: 68rpx; min-height: 68rpx; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; display: flex; align-items: center; gap: 12rpx; box-sizing: border-box; }
.order-search input { flex: 1; min-width: 0; height: 64rpx; color: #0f172a; font-size: 23rpx; }
.query-btn { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }
.order-panel { margin-top: 14rpx; padding: 20rpx; }
.panel-title { display: block; color: #0f172a; font-size: 28rpx; font-weight: 900; }
.panel-subtitle { display: block; margin-top: 4rpx; color: #64748b; font-size: 21rpx; }
.filters { display: flex; align-items: center; gap: 10rpx; flex-wrap: wrap; justify-content: flex-end; }
.picker-value { height: 56rpx; min-width: 150rpx; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #fff; color: #0f172a; font-size: 22rpx; line-height: 56rpx; text-align: center; }
.icon-refresh { width: 56rpx; padding: 0; }
.order-stats { grid-template-columns: repeat(4, 1fr); }
.trace-group { border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; overflow: hidden; }
.trace-group-head { padding: 16rpx; background: #f8fafc; display: flex; justify-content: space-between; color: #0f172a; font-size: 23rpx; font-weight: 900; }
.trace-row { padding: 16rpx; border-top: 1rpx solid #e2e8f0; display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.trace-row view { flex: 1; min-width: 0; }
.trace-row text { display: block; }
.trace-row view text:first-child { color: #0f172a; font-size: 23rpx; font-weight: 900; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trace-row view text:last-child { margin-top: 5rpx; color: #64748b; font-size: 21rpx; }
.status-pill { flex: 0 0 auto; padding: 5rpx 12rpx; border-radius: 999rpx; font-size: 19rpx; font-weight: 900; background: #eff6ff; color: #1d4ed8; }
.status-pill.warn { background: #fff7ed; color: #c2410c; }
.status-pill.ok { background: #ecfdf5; color: #047857; }
.new-chat-home { max-width: 960rpx; margin: 36rpx auto 0; }
.guide-card { margin-top: 18rpx; padding: 18rpx; border: 1rpx solid #bfdbfe; border-radius: 12rpx; background: #eff6ff; display: flex; gap: 12rpx; color: #0f172a; font-size: 23rpx; line-height: 1.45; }
.composer-card { position: relative; margin-top: 24rpx; padding: 28rpx; min-height: 210rpx; border-radius: 28rpx; }
.composer-chip-button { width: auto; min-height: 0; margin: 0; padding: 0; border: 0; background: transparent; display: inline-flex; align-items: center; justify-content: flex-start; }
.composer-chip { display: inline-block; padding: 8rpx 16rpx; border: 1rpx solid #dbeafe; border-radius: 999rpx; background: #eff6ff; color: #1d4ed8; font-size: 21rpx; font-weight: 900; }
.home-input { width: 100%; min-height: 96rpx; margin-top: 18rpx; color: #334155; font-size: 28rpx; line-height: 1.55; }
.round-send { position: absolute; right: 28rpx; bottom: 28rpx; width: 64rpx; height: 64rpx; min-height: 64rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: #111827; display: flex; align-items: center; justify-content: center; }
.hint-text { display: block; margin-top: 18rpx; color: #64748b; font-size: 21rpx; }
.message-row { display: flex; align-items: flex-start; margin-bottom: 26rpx; }
.message-row.is-user { flex-direction: row-reverse; }
.avatar { width: 62rpx; height: 62rpx; margin: 0 12rpx; border-radius: 50%; background: #3f7568; display: flex; align-items: center; justify-content: center; }
.is-user .avatar { background: #2563eb; }
.avatar text { color: #fff; font-size: 22rpx; font-weight: 900; }
.bubble-wrap { max-width: 74%; min-width: 0; }
.is-user .bubble-wrap { display: flex; flex-direction: column; align-items: flex-end; }
.message-meta { display: flex; gap: 10rpx; margin-bottom: 8rpx; color: #64748b; font-size: 20rpx; }
.bubble { display: inline-block; max-width: 100%; padding: 18rpx 22rpx; border-radius: 18rpx; background: #fff; box-sizing: border-box; }
.is-user .bubble { background: #2563eb; }
.message-content { display: block; color: #334155; font-size: 26rpx; line-height: 1.55; white-space: pre-wrap; word-break: break-word; }
.is-user .message-content { color: #fff; }
.widget-stack,.ui-action-list,.interaction-options { margin-top: 12rpx; display: grid; gap: 10rpx; }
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
.ui-action-chip,.interaction-card { padding: 14rpx; border: 1rpx solid #dbe4ef; border-radius: 14rpx; background: #fff; }
.ui-action-chip text,.interaction-message { display: block; color: #64748b; font-size: 21rpx; line-height: 1.4; }
.ui-action-chip text:first-child,.interaction-title { color: #0f172a; font-size: 23rpx; font-weight: 900; }
.interaction-option { width: 100%; margin: 0; padding: 12rpx; border: 1rpx solid #dbe4ef; border-radius: 10rpx; background: #f8fafc; color: #0f172a; text-align: left; }
.typing-bubble { min-width: 104rpx; }
.typing-dots { height: 18rpx; display: flex; align-items: center; gap: 8rpx; }
.typing-dots view { width: 10rpx; height: 10rpx; border-radius: 50%; background: #94a3b8; animation: typingPulse 1.2s ease-in-out infinite; }
.typing-dots view:nth-child(2) { animation-delay: .16s; }
.typing-dots view:nth-child(3) { animation-delay: .32s; }
@keyframes typingPulse { 0%,80%,100% { opacity: .35; transform: translateY(0); } 40% { opacity: 1; transform: translateY(-5rpx); } }
.bottom-anchor { height: 24rpx; }
.input-bar { flex: 0 0 auto; display: flex; align-items: flex-end; gap: 18rpx; padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top: 1rpx solid #dbe4ef; background: #f8fafc; box-sizing: border-box; }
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
.inventory-dialog { width: 700rpx; max-width: 92vw; border-radius: 18rpx; background: #fff; overflow: hidden; box-shadow: 0 28rpx 70rpx rgba(15,23,42,.22); }
.inventory-dialog-head { min-height: 84rpx; padding: 0 22rpx; border-bottom: 1rpx solid #e2e8f0; display: flex; align-items: center; justify-content: space-between; }
.inventory-dialog-head text { color: #0f172a; font-size: 28rpx; font-weight: 900; }
.dialog-close { width: 56rpx; height: 56rpx; min-height: 56rpx; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; display: flex; align-items: center; justify-content: center; }
.inventory-dialog-body { padding: 22rpx; display: grid; gap: 16rpx; }
.form-field { min-width: 0; display: grid; gap: 8rpx; }
.form-field > text { color: #64748b; font-size: 21rpx; font-weight: 800; }
.form-picker,.form-input { width: 100%; height: 64rpx; min-height: 64rpx; padding: 0 16rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #f8fafc; color: #0f172a; font-size: 23rpx; line-height: 64rpx; box-sizing: border-box; }
.dialog-help { color: #64748b; font-size: 20rpx; line-height: 1.45; }
.inventory-result { margin-top: 8rpx; display: grid; gap: 12rpx; }
.inventory-result-head { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.inventory-result-head text:first-child { color: #0f172a; font-size: 24rpx; font-weight: 900; }
.inventory-result-head text:last-child { color: #64748b; font-size: 20rpx; }
.inventory-result-table { border: 1rpx solid #dbe4ef; border-radius: 12rpx; overflow: hidden; background: #fff; }
.inventory-result-row { width: 100%; min-height: 58rpx; margin: 0; padding: 0 16rpx; border: 0; border-bottom: 1rpx solid #e2e8f0; border-radius: 0; background: #fff; display: flex; align-items: center; justify-content: flex-start; box-sizing: border-box; text-align: left; }
.inventory-result-row:last-child { border-bottom: 0; }
.inventory-result-row.head { background: #f8fafc; }
.inventory-result-row.clickable:active { background: #eff6ff; }
.inventory-result-row text { color: #0f172a; font-size: 22rpx; line-height: 1.35; }
.inventory-result-row.head text { color: #64748b; font-weight: 900; }
.inventory-empty { color: #64748b; font-size: 21rpx; line-height: 1.4; }
.inventory-dialog-actions { padding: 16rpx 22rpx 22rpx; border-top: 1rpx solid #e2e8f0; display: flex; justify-content: flex-end; gap: 12rpx; }
.secondary-action { height: 58rpx; min-height: 58rpx; margin: 0; padding: 0 22rpx; border: 1rpx solid #dbe4ef; border-radius: 12rpx; background: #fff; color: #334155; font-size: 23rpx; font-weight: 900; }
button::after { border: 0; }
@media screen and (max-width: 480px) {
  .task-meta,.summary-card,.order-stats { grid-template-columns: 1fr; }
  .summary-card view,.order-stats view { border-right: 0; border-bottom: 1rpx solid #e2e8f0; }
  .summary-card view:last-child,.order-stats view:last-child { border-bottom: 0; }
  .order-panel-head { align-items: stretch; flex-direction: column; }
  .filters { justify-content: flex-start; }
}
</style>
