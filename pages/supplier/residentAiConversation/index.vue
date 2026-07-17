<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">供应商AI对话</text>
        <text class="chat-subtitle">待办事项 / 订单中心 / 新对话</text>
      </view>
      <agent-notification-bell role-resident="supplier" />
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
            <text class="view-title">供应商待办事项</text>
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

            <view v-if="roleQueueLoading && !roleQueueItems.length" class="state-card">正在读取待办...</view>
            <view v-else-if="!roleQueueItems.length" class="agent-empty-card">
              <uni-icons type="list" size="19" color="#334155" />
              <view>
                <text>暂无待办任务</text>
                <text>当前没有需要接单、报价或发货的任务，供应商通知请查看右上角铃铛。</text>
              </view>
            </view>

            <view v-else class="task-list">
              <view v-for="task in roleQueueItems" :key="taskKey(task)" class="task-card" @click="openTask(task)">
                <view class="task-card-head">
                  <text :class="taskRequiresPrice(task) ? 'tag blue' : 'tag warning'">{{ taskCompactStatus(task) }}</text>
                  <text class="task-time">{{ formatTime(firstText(task.updatedAt, task.updated_at, task.createdAt, task.created_at)) }}</text>
                </view>
                <text class="task-title">{{ taskOrderNumber(task) }}</text>
                <text class="task-summary">{{ taskCompactSummary(task) }}</text>
                <view class="task-note">
                  <text>等待供应商处理</text>
                  <uni-icons type="right" size="16" color="#64748b" />
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else-if="currentMode === 'orderCenter'" class="order-page">
          <view v-if="orderNotice" class="top-notice">{{ orderNotice }}</view>

          <view class="order-head-row">
            <view>
              <text class="order-title">我的供应商订单</text>
              <text class="order-subtitle">待办显示待报价和待接单；待发货订单按模号分组查看。</text>
            </view>
            <view class="order-actions">
              <button class="small-btn" :disabled="orderLoading" @click="loadSupplierOrders">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
              <button class="small-btn" @click="startNewChat">
                <uni-icons type="plusempty" size="15" color="#334155" />
                <text>新建会话</text>
              </button>
              <button class="primary-small" @click="openTodo">打开待办事项</button>
            </view>
          </view>

          <view class="order-search">
            <uni-icons type="search" size="17" color="#2563eb" />
            <input v-model="orderQueryDraft" confirm-type="search" placeholder="按模号、订单号或供应商查询待发货订单" @confirm="applyOrderQuery" />
            <button class="query-btn" :disabled="orderLoading" @click="applyOrderQuery">查询</button>
          </view>

          <view class="filter-row">
            <button v-for="item in shipmentFilters" :key="item.value" :class="shipmentStatus === item.value ? 'filter-chip active' : 'filter-chip'" @click="changeShipmentStatus(item.value)">
              {{ item.label }}
            </button>
            <view class="order-count">
              <text>{{ filteredOrderRows.length }}</text>
              <text>单</text>
            </view>
          </view>

          <view v-if="orderError" class="state-card error">{{ orderError }}</view>
          <view v-else-if="orderLoading && !filteredOrderRows.length" class="state-card">正在读取订单...</view>
          <view v-else-if="!filteredOrderRows.length" class="large-empty">当前没有匹配的待发货订单。</view>
          <view v-else class="supplier-order-list">
            <view v-for="group in groupedSupplierOrders" :key="group.moldNo" class="supplier-order-group">
              <view class="group-head" @click="toggleGroup(group.moldNo)">
                <uni-icons :type="expandedGroups[group.moldNo] ? 'bottom' : 'right'" size="14" color="#334155" />
                <text>{{ group.moldNo }}</text>
                <text>{{ group.orders.length }} 单</text>
              </view>
              <view v-if="expandedGroups[group.moldNo]" class="group-orders">
                <view v-for="order in group.orders" :key="orderKey(order)" class="supplier-order-card">
                  <view class="supplier-order-summary" @click="toggleOrderDetails(order)">
                    <uni-icons :type="expandedOrders[orderKey(order)] ? 'bottom' : 'right'" size="14" color="#475569" />
                    <view class="supplier-order-main">
                      <view class="supplier-order-title-row">
                        <text class="supplier-order-no">采购订单号：{{ orderNo(order) }}</text>
                        <text class="status-pill">{{ supplierOrderStatusText(order) }}</text>
                      </view>
                      <text class="supplier-order-meta">{{ orderMeta(order) }}</text>
                    </view>
                  </view>

                  <view class="supplier-order-actions">
                    <button class="shipment-button" @click.stop="openShipmentRegistration(order)">
                      <uni-icons type="paperplane" size="16" color="#ffffff" />
                      <text>发货登记</text>
                    </button>
                    <button class="exception-button" :disabled="exceptionOpening" @click.stop="openExceptionConsultation(order)">
                      <uni-icons type="info" size="16" color="#dc2626" />
                      <text>异常咨询</text>
                    </button>
                  </view>

                  <view v-if="expandedOrders[orderKey(order)]" class="supplier-order-detail">
                    <view v-if="orderDetailLoading[orderKey(order)]" class="detail-state">正在加载订单明细...</view>
                    <view v-else-if="orderDetailErrors[orderKey(order)]" class="detail-state error">{{ orderDetailErrors[orderKey(order)] }}</view>
                    <scroll-view v-else-if="orderDetailsFor(order).length" scroll-x class="order-detail-scroll">
                      <view class="order-detail-table">
                        <view class="order-detail-row order-detail-head">
                          <text>序号</text><text>物料号</text><text>物料名称</text><text>规格/型号</text><text>材质</text><text>订购数量</text>
                        </view>
                        <view v-for="(detail, index) in orderDetailsFor(order)" :key="detailKey(detail, index)" class="order-detail-row">
                          <text>{{ index + 1 }}</text>
                          <text>{{ detailMaterialNo(detail) }}</text>
                          <text>{{ detailMaterialName(detail) }}</text>
                          <text>{{ detailSpecification(detail) }}</text>
                          <text>{{ detailMaterial(detail) }}</text>
                          <text>{{ detailQuantity(detail) }}</text>
                        </view>
                      </view>
                    </scroll-view>
                    <view v-else class="detail-state">暂无订单明细。</view>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else class="chat-page">
          <view v-if="activeSupplierOrderId" class="active-order-bar">
            <view>
              <text class="active-order-label">待接单</text>
              <text class="active-order-number">{{ orderNo(activeSupplierOrderView) }}</text>
            </view>
            <button class="active-order-button" :disabled="acceptanceSubmitting" @click="openActiveAcceptance">
              查看接单信息
            </button>
          </view>
          <template v-if="messages.length">
            <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', isUserMessage(message) ? 'is-user' : 'is-assistant']">
              <view class="avatar"><text>{{ isUserMessage(message) ? '我' : 'AI' }}</text></view>
              <view class="bubble-wrap">
                <view class="message-meta">
                  <text>{{ isUserMessage(message) ? '供应商' : '供应商助手' }}</text>
                  <text>{{ formatTime(message.createdAt) }}</text>
                </view>
                <view v-if="message.content" class="bubble">
                  <text class="message-content">{{ message.content }}</text>
                </view>
                <view v-if="messageWidgetsToRender(message).length" class="widget-stack">
                  <view v-for="(widget, widgetIndex) in messageWidgetsToRender(message)" :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`" class="ai-widget-card">
                    <view class="ai-widget-head">
                      <view class="ai-widget-icon">
                        <uni-icons type="compose" size="16" color="#2563eb" />
                      </view>
                      <view class="ai-widget-title-wrap">
                        <text class="ai-widget-title">{{ widgetTitle(widget) }}</text>
                        <text v-if="widgetSubtitle(widget)" class="ai-widget-subtitle">{{ widgetSubtitle(widget) }}</text>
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
                            <text v-for="column in widgetColumns(section)" :key="column.key">{{ cellText(row[column.key]) }}</text>
                          </view>
                        </view>
                      </scroll-view>
                      <text v-else class="ai-widget-empty">{{ widgetEmptyText(section) }}</text>
                    </view>
                  </view>
                </view>
              </view>
            </view>
            <view v-if="sending" class="message-row is-assistant">
              <view class="avatar"><text>AI</text></view>
              <view class="bubble-wrap">
                <view class="bubble typing-bubble"><text class="message-content">正在回复...</text></view>
              </view>
            </view>
          </template>
        </view>

        <view id="bottom-anchor" class="bottom-anchor" />
      </view>
    </scroll-view>

    <view v-if="currentMode === 'chat'" class="input-bar">
      <view class="textbox">
        <textarea
          :value="inputText"
          class="message-input"
          auto-height
          :adjust-position="false"
          :show-confirm-bar="false"
          maxlength="1000"
          placeholder="可处理采购订单沟通、发货说明或异常咨询..."
          placeholder-class="message-input-placeholder"
          @input="handleInput"
          @confirm="sendMessage"
        />
      </view>
      <button class="circle-send" :disabled="sendDisabled" @tap.stop.prevent="sendMessage">
        <uni-icons type="up" size="20" color="#ffffff" />
      </button>
    </view>

    <supplier-order-acceptance-sheet
      ref="acceptanceSheet"
      :order="activeSupplierOrderView"
      :details="activeSupplierOrderDetails"
      :submitting="acceptanceSubmitting"
      @accept="submitAiAcceptance"
      @reject="openAiRejectDialog"
    />

    <uni-popup ref="aiRejectPopup" type="bottom" background-color="#ffffff">
      <view class="ai-reject-panel">
        <view class="ai-reject-head">
          <view>
            <text class="ai-reject-title">拒绝接单</text>
            <text class="ai-reject-subtitle">{{ orderNo(activeSupplierOrderView) }}</text>
          </view>
          <button class="icon-btn" :disabled="acceptanceSubmitting" @click="closeAiRejectDialog">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="ai-reject-body">
          <text class="ai-reject-label">拒绝原因</text>
          <textarea
            v-model="aiRejectReason"
            class="ai-reject-input"
            maxlength="200"
            placeholder="请输入拒绝原因"
            :adjust-position="false"
            :show-confirm-bar="false"
          />
        </view>
        <view class="ai-reject-actions">
          <button class="ai-reject-cancel" :disabled="acceptanceSubmitting" @click="closeAiRejectDialog">取消</button>
          <button class="ai-reject-confirm" :disabled="acceptanceSubmitting" @click="submitAiRejection">
            {{ acceptanceSubmitting ? '提交中...' : '确认拒绝' }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="drawerPopup" type="left" background-color="transparent">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">供应商</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="22" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="currentMode === 'todo' ? 'drawer-link active' : 'drawer-link'" @click="openTodoFromDrawer">
            <uni-icons type="checkbox" size="16" color="#334155" />
            <text>待办事项</text>
          </button>
          <button :class="currentMode === 'orderCenter' ? 'drawer-link active' : 'drawer-link'" @click="openOrderCenterFromDrawer">
            <uni-icons type="list" size="16" color="#334155" />
            <text>订单中心</text>
          </button>
          <button :class="currentMode === 'chat' && !activeHistoryId ? 'drawer-link active' : 'drawer-link'" @click="startNewChatFromDrawer">
            <uni-icons type="plusempty" size="16" color="#334155" />
            <text>新对话</text>
          </button>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title">
            <uni-icons type="chat" size="17" color="#64748b" />
            <text>历史记录</text>
          </view>
          <scroll-view class="session-scroll" scroll-y :show-scrollbar="false">
            <text v-if="!sessionGroups.length" class="session-empty">暂无历史会话</text>
            <view v-for="group in sessionGroups" :key="group.label" class="session-group">
              <text class="session-group-label">{{ group.label }}</text>
              <view v-for="item in group.sessions" :key="item.sessionId" :class="activeHistoryId === item.sessionId ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
                <view class="session-item-main">
                  <text class="session-title">{{ item.title }}</text>
                  <text class="session-time">{{ relativeTime(item.updatedAt) }}</text>
                </view>
                <button class="session-delete" @click.stop="deleteSession(item)">
                  <uni-icons type="trash" size="15" color="#94a3b8" />
                </button>
              </view>
            </view>
          </scroll-view>
        </view>
        <view class="drawer-foot">
          <uni-icons type="gear" size="18" color="#64748b" />
          <text>设置</text>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { supplierResidentAiConversationApi } from '../../../api/supplier/residentAiConversation'
import { supplierApi } from '../../../api/supplier/supplier'

const API_CODE_SUCCESS = 200
const currentMode = ref('todo')
const initialized = ref(false)
const busy = ref(false)
const sending = ref(false)
const sessionId = ref('')
const activeHistoryId = ref('')
const inputText = ref('')
const messages = ref([])
const activeSupplierOrderId = ref('')
const activeSupplierOrder = ref({})
const acceptanceSubmitting = ref(false)
const aiRejectReason = ref('')
const sessionSummaries = ref([])
const roleQueueItems = ref([])
const roleQueueLoading = ref(false)
const roleQueueError = ref('')
const orderRows = ref([])
const orderLoading = ref(false)
const orderError = ref('')
const orderNotice = ref('')
const orderQueryDraft = ref('')
const orderQuery = ref('')
const shipmentStatus = ref('all')
const expandedGroups = ref({})
const expandedOrders = ref({})
const orderDetailCache = ref({})
const orderDetailLoading = ref({})
const orderDetailErrors = ref({})
const exceptionOpening = ref(false)
const scrollIntoView = ref('')
const drawerPopup = ref(null)
const acceptanceSheet = ref(null)
const aiRejectPopup = ref(null)

const shipmentFilters = [
  { label: '全部', value: 'all' },
  { label: '未发货', value: 'not_shipped' },
  { label: '已发货', value: 'shipped' }
]

const suggestedPrompts = [
  '看看我需要回复的采购订单',
  '说明这单可以正常发货',
  '反馈当前订单存在交付风险',
  '填写异常原因并提交',
  '查询我的进行中订单',
  '查看最近的催单消息'
]

const sendDisabled = computed(() => sending.value || !trimText(inputText.value))

const filteredOrderRows = computed(() => {
  const query = trimText(orderQuery.value).toLowerCase()
  return orderRows.value.filter((row) => {
    const status = supplierOrderShipmentStatus(row)
    if (shipmentStatus.value === 'not_shipped' && status === 'shipped') return false
    if (shipmentStatus.value === 'shipped' && status !== 'shipped') return false
    if (!query) return true
    return [
      orderNo(row),
      firstText(row.moldNo, row.mold_no, row.modelNo, row.model_no),
      firstText(row.supplierName, row.supplier_name, row.partnerName, row.partner_name)
    ].some((value) => String(value || '').toLowerCase().includes(query))
  })
})

const groupedSupplierOrders = computed(() => {
  const map = new Map()
  filteredOrderRows.value.forEach((row) => {
    const moldNo = firstText(row.moldNo, row.mold_no, row.modelNo, row.model_no, '未分组')
    if (!map.has(moldNo)) map.set(moldNo, [])
    map.get(moldNo).push(row)
  })
  return Array.from(map.entries()).map(([moldNo, orders]) => ({ moldNo, orders }))
})

const sessionGroups = computed(() => {
  const visible = sessionSummaries.value
    .filter((item) => !isResidentSummary(item))
    .map(normalizeSessionSummary)
    .filter((item) => item.sessionId)
  if (!visible.length) return []
  return [{ label: '正在对话中的会话', sessions: visible }]
})

const activeSupplierOrderDetails = computed(() => supplierOrderDetails(activeSupplierOrder.value))
const activeSupplierOrderView = computed(() => normalizeSupplierOrderView(activeSupplierOrder.value))

function modeClass(mode) {
  return currentMode.value === mode ? 'tab active' : 'tab'
}

function trimText(value) {
  return value == null ? '' : String(value).trim()
}

function firstText(...values) {
  for (const value of values) {
    const text = trimText(value)
    if (text) return text
  }
  return ''
}

function getArray(value) {
  return Array.isArray(value) ? value : []
}

function getObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function success(res) {
  return Number(res?.code) === API_CODE_SUCCESS
}

function normalizeList(response) {
  if (Array.isArray(response)) return response
  if (Array.isArray(response?.data)) return response.data
  if (Array.isArray(response?.rows)) return response.rows
  if (Array.isArray(response?.items)) return response.items
  if (Array.isArray(response?.data?.rows)) return response.data.rows
  if (Array.isArray(response?.data?.items)) return response.data.items
  if (Array.isArray(response?.raw?.data)) return response.raw.data
  if (Array.isArray(response?.raw?.rows)) return response.raw.rows
  return []
}

function normalizeSessionState(payload = {}) {
  const data = payload.data || payload
  return data.state || data.data?.state || data
}

function sessionIdFrom(payload = {}) {
  const data = payload.data || payload
  const state = normalizeSessionState(payload)
  return firstText(
    data.session_id,
    data.sessionId,
    data.id,
    data.session?.session_id,
    data.session?.sessionId,
    data.session?.id,
    state.session_id,
    state.sessionId,
    state.id,
    state.session?.session_id,
    state.session?.sessionId,
    state.session?.id
  )
}

function normalizeMessage(message = {}) {
  const role = firstText(message.role, message.senderRole, message.sender_role, message.type, 'assistant')
  return {
    ...message,
    role,
    content: firstText(message.content, message.text, message.message, message.body),
    createdAt: firstText(message.createdAt, message.created_at, message.timestamp, message.time),
    widgets: collectWidgets(message),
    uiActions: getArray(message.uiActions || message.ui_actions)
  }
}

function collectWidgets(message = {}) {
  const widgets = [
    ...getArray(message.widgets),
    ...getArray(message.uiWidgets),
    ...getArray(message.ui_widgets),
    ...getArray(message.cards),
    ...getArray(message.artifacts)
  ]
  const interaction = getObject(message.interaction)
  if (Object.keys(interaction).length) widgets.push(interaction)
  return widgets.map((widget, index) => ({ id: widget.id || `widget-${index}`, ...widget }))
}

function messageHasDisplayContent(message) {
  return Boolean(trimText(message.content) || getArray(message.widgets).length || getArray(message.uiActions).length)
}

function isUserMessage(message) {
  const role = trimText(message.role).toLowerCase()
  return role === 'user' || role === 'human' || role === 'supplier'
}

function messageKey(message, index) {
  return message.id || message.messageId || `${message.role}-${message.createdAt || index}`
}

function messageWidgetsToRender(message) {
  return getArray(message.widgets)
}

function widgetTitle(widget) {
  return firstText(widget.title, widget.name, widget.label, widget.type, '供应商信息')
}

function widgetSubtitle(widget) {
  return firstText(widget.subtitle, widget.description, widget.summary, widget.fileName, widget.file_name)
}

function widgetMessage(widget) {
  return firstText(widget.message, widget.content, widget.text)
}

function widgetStats(widget) {
  const stats = getArray(widget.stats || widget.metrics || widget.summaryItems || widget.summary_items)
  if (stats.length) return stats
  const count = widget.total ?? widget.count ?? widget.pendingCount ?? widget.pending_count
  return count == null ? [] : [{ label: '记录', value: count }]
}

function widgetStatLabel(stat) {
  return firstText(stat.label, stat.name, stat.key, '-')
}

function widgetStatValue(stat) {
  return firstText(stat.value, stat.count, stat.total, '0')
}

function widgetSections(widget) {
  const sections = getArray(widget.sections || widget.tables || widget.groups)
  if (sections.length) return sections
  const rows = getArray(widget.rows || widget.items || widget.data)
  return rows.length ? [{ title: '明细', rows }] : []
}

function widgetSectionTitle(section) {
  return firstText(section.title, section.name, section.label, '明细')
}

function widgetSectionMeta(section) {
  return firstText(section.meta, section.summary, section.countLabel)
}

function widgetRows(section) {
  return getArray(section.rows || section.items || section.data)
}

function widgetColumns(section) {
  const columns = getArray(section.columns).map((column) => ({
    key: column.key || column.dataIndex || column.prop || column.name,
    label: column.label || column.title || column.name || column.key
  })).filter((column) => column.key)
  if (columns.length) return columns.slice(0, 5)
  const firstRow = widgetRows(section)[0] || {}
  return Object.keys(firstRow).slice(0, 5).map((key) => ({ key, label: fieldLabel(key) }))
}

function fieldLabel(key) {
  const map = {
    orderNo: '订单号',
    order_no: '订单号',
    moldNo: '模号',
    mold_no: '模号',
    materialName: '物料',
    material_name: '物料',
    quantity: '数量',
    status: '状态',
    supplierName: '供应商',
    supplier_name: '供应商'
  }
  return map[key] || key
}

function widgetTableStyle(section) {
  const count = Math.max(widgetColumns(section).length, 1)
  return `width:${Math.max(620, count * 150)}rpx`
}

function widgetRowStyle(section) {
  const count = Math.max(widgetColumns(section).length, 1)
  return `grid-template-columns:repeat(${count}, minmax(120rpx, 1fr))`
}

function widgetEmptyText(section) {
  return firstText(section.emptyText, section.empty_text, '暂无明细')
}

function cellText(value) {
  if (value == null || value === '') return '-'
  if (typeof value === 'object') return firstText(value.label, value.name, value.value, JSON.stringify(value))
  return String(value)
}

function taskKey(task) {
  return firstText(task.id, task.taskId, task.task_id, task.key, task.title, JSON.stringify(task))
}

function taskStageText(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  return firstText(
    task.statusLabel,
    task.status_label,
    task.stageLabel,
    task.stage_label,
    payload.statusLabel,
    payload.status_label,
    erpItem.statusLabel,
    erpItem.status_label,
    '待处理'
  )
}

function taskTypeText(task) {
  const payload = taskPayload(task)
  if (payload.requiresPrice === true) return '报价'
  const type = firstText(task.taskType, task.task_type, task.sourceBizType, task.source_biz_type)
  if (type.includes('quote')) return '报价'
  if (type.includes('delivery')) return '发货'
  if (type.includes('supplier')) return '接单'
  return '供应商'
}

function taskRequiresPrice(task) {
  const payload = taskPayload(task)
  if (typeof payload.requiresPrice === 'boolean') return payload.requiresPrice
  const type = firstText(task.taskType, task.task_type, task.sourceBizType, task.source_biz_type).toLowerCase()
  if (type.includes('quote')) return true
  const status = firstText(task.status, payload.status, task.stage, payload.stage).toLowerCase()
  return status.includes('quote')
}

function taskCompactStatus(task) {
  if (taskRequiresPrice(task)) return '待报价'
  const type = firstText(task.taskType, task.task_type, task.sourceBizType, task.source_biz_type).toLowerCase()
  if (type.includes('delivery') || type.includes('shipment')) return '待发货'
  return '待接单'
}

function taskOrderNumber(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const nestedOrder = getObject(payload.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const direct = firstText(
    task.orderNo,
    task.order_no,
    task.purchaseOrderNo,
    task.purchase_order_no,
    payload.orderNo,
    payload.order_no,
    erpItem.orderNo,
    erpItem.order_no,
    nestedOrder.orderNo,
    nestedOrder.order_no,
    nestedPayload.orderNo,
    nestedPayload.order_no
  )
  if (direct) return direct
  const title = firstText(task.title, '供应商待办')
  const prefix = ['接单：', '接单:', '报价：', '报价:', '发货：', '发货:'].find((item) => title.startsWith(item))
  return prefix ? title.slice(prefix.length).trim() : title
}

function taskCompactSummary(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const nestedOrder = getObject(payload.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const requiredDate = formatDateOnly(firstText(
    task.requiredDeliveryDate,
    task.required_delivery_date,
    task.expectedDate,
    task.expected_date,
    payload.requiredDeliveryDate,
    payload.required_delivery_date,
    payload.expectedDate,
    payload.expected_date,
    payload.deliveryDate,
    payload.delivery_date,
    erpItem.requiredDeliveryDate,
    erpItem.required_delivery_date,
    erpItem.expectedDate,
    erpItem.expected_date,
    erpItem.deliveryDate,
    erpItem.delivery_date,
    nestedOrder.expectedDate,
    nestedOrder.expected_date,
    nestedPayload.expectedDate,
    nestedPayload.expected_date,
    nestedPayload.deliveryDate,
    nestedPayload.delivery_date
  ))
  const detailCandidates = [
    payload.details,
    payload.detailList,
    payload.detail_list,
    payload.groupDetails,
    erpItem.details,
    erpItem.detailList,
    nestedOrder.details,
    nestedOrder.detailList,
    nestedPayload.details,
    nestedPayload.detailList
  ]
  const detailRows = detailCandidates.find(Array.isArray)
  const detailCountText = firstText(task.detailCount, task.detail_count, payload.detailCount, payload.detail_count)
  const detailCountValue = detailCountText ? Number(detailCountText) : Number.NaN
  const detailCount = detailRows ? detailRows.length : Number.isFinite(detailCountValue) ? detailCountValue : null
  const parts = []
  if (requiredDate) parts.push(`要求交期 ${requiredDate}`)
  if (detailCount !== null) parts.push(`${detailCount} 条明细`)
  return parts.join(' · ') || '点击查看订单详情'
}

function formatDateOnly(value) {
  const text = trimText(value)
  if (!text) return ''
  const matched = text.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (matched) return `${matched[1]}-${matched[2]}-${matched[3]}`
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function taskTitle(task) {
  return firstText(task.title, task.orderNo, task.order_no, task.moldNo, task.mold_no, '供应商待办')
}

function taskPayload(task) {
  return task?.payload && typeof task.payload === 'object' ? task.payload : {}
}

function taskErpItem(task) {
  const payload = taskPayload(task)
  return payload.erpExecutionItem && typeof payload.erpExecutionItem === 'object' ? payload.erpExecutionItem : {}
}

function supplierTodoOrderToTask(order = {}) {
  const payload = getObject(order.payload)
  const view = normalizeSupplierOrderView(order)
  const details = supplierOrderDetails(order)
  const status = firstText(order.status, payload.status).toLowerCase()
  const requiresPrice = payload.requiresPrice === true || status.includes('quote')
  const targetId = supplierOrderId(order)
  const number = orderNo(order)
  const detailCount = firstText(
    order.detailCount,
    order.detail_count,
    order.itemCount,
    order.item_count,
    payload.detailCount,
    payload.detail_count,
    payload.itemCount,
    payload.item_count
  )
  return {
    ...order,
    id: targetId,
    sourceBizId: targetId,
    taskType: requiresPrice ? 'supplier_quote' : 'supplier_order',
    title: `${requiresPrice ? '报价' : '接单'}：${number}`,
    updatedAt: firstText(order.updatedAt, order.updated_at, order.publishedAt, order.published_at),
    payload: {
      ...payload,
      orderNo: number,
      requiredDeliveryDate: view.requiredDeliveryDate,
      details,
      detailCount: details.length ? details.length : detailCount,
      requiresPrice
    }
  }
}

function isSupplierTodoOrder(order = {}) {
  const payload = getObject(order.payload)
  const confirmStatus = order.supplierConfirmStatus ?? order.supplier_confirm_status
  if (confirmStatus !== undefined && confirmStatus !== null && confirmStatus !== '') {
    return Number(confirmStatus) === 0
  }
  const status = firstText(order.status, payload.status).toLowerCase()
  return [
    'quote_pending',
    'pending_acceptance',
    'accept_pending',
    'pending_supplier_acceptance',
    'awaiting_supplier_acceptance'
  ].includes(status)
}

function taskMeta(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  return [
    {
      label: '订单',
      value: firstText(
        task.orderNo,
        task.order_no,
        task.purchaseOrderNo,
        task.purchase_order_no,
        payload.orderNo,
        payload.order_no,
        erpItem.orderNo,
        erpItem.order_no,
        '-'
      )
    },
    {
      label: '模号',
      value: firstText(
        task.moldNo,
        task.mold_no,
        task.modelNo,
        task.model_no,
        payload.moldNo,
        payload.mold_no,
        erpItem.moldNo,
        erpItem.mold_no,
        '-'
      )
    },
    { label: '说明', value: firstText(task.subtitle, task.hint, task.statusLabel, payload.statusLabel, erpItem.statusLabel, '-') }
  ]
}

function orderKey(order) {
  return firstText(order.id, order.orderSupplierId, order.order_supplier_id, order.orderNo, order.order_no, JSON.stringify(order))
}

function supplierOrderId(order) {
  return firstText(order.orderSupplierId, order.order_supplier_id, order.id)
}

function supplierOrderErpId(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const value = firstText(
    order.purchaseOrderId,
    order.purchase_order_id,
    order.erpOrderId,
    order.erp_order_id,
    payload.purchaseOrderId,
    payload.purchase_order_id,
    payload.orderId,
    payload.order_id,
    nestedOrder.purchaseOrderId,
    nestedOrder.purchase_order_id,
    nestedOrder.id,
    order.id
  )
  if (/^\d+$/.test(value)) return value
  const matched = value.match(/(?:erp-order-supplier|purchase-order|purchase_order|order):(\d+)/)
  return matched?.[1] || ''
}

function taskSupplierOrderId(task) {
  const payload = taskPayload(task)
  return firstText(
    task.orderSupplierId,
    task.order_supplier_id,
    task.sourceBizId,
    task.source_biz_id,
    payload.orderSupplierId,
    payload.order_supplier_id,
    payload.supplierOrderId,
    payload.supplier_order_id,
    task.id
  )
}

function taskErpOrderId(task) {
  const payload = taskPayload(task)
  const erpItem = taskErpItem(task)
  const value = firstText(
    task.erpOrderId,
    task.erp_order_id,
    payload.orderId,
    payload.order_id,
    payload.erpOrderId,
    payload.erp_order_id,
    payload.purchaseOrderErpId,
    payload.purchase_order_erp_id,
    erpItem.orderId,
    erpItem.order_id,
    task.id
  )
  if (/^\d+$/.test(value)) return value
  const matched = value.match(/(?:erp-order-supplier|purchase-order|purchase_order|order):(\d+)/)
  return matched?.[1] || ''
}

function orderNo(order) {
  const nestedOrder = getObject(order.order)
  const payload = getObject(order.payload)
  const nestedPayload = getObject(nestedOrder.payload)
  return firstText(
    order.orderNo,
    order.order_no,
    order.purchaseOrderNo,
    order.purchase_order_no,
    nestedOrder.orderNo,
    nestedOrder.order_no,
    payload.orderNo,
    payload.order_no,
    nestedPayload.orderNo,
    nestedPayload.order_no,
    order.id,
    '-'
  )
}

function orderMeta(order) {
  return [
    firstText(order.moldNo, order.mold_no, order.modelNo, order.model_no),
    firstText(order.supplierName, order.supplier_name, order.partnerName, order.partner_name),
    `${detailCount(order)} 条明细`
  ].filter(Boolean).join(' · ')
}

function detailCount(order) {
  return getArray(order.details || order.items || order.lines || order.detailRows).length || Number(order.detailCount || order.detail_count || 0)
}

function supplierOrderStatusText(order) {
  const status = firstText(order.statusLabel, order.status_label, order.status, order.confirmStatus, order.confirm_status)
  const map = {
    pending: '待处理',
    pending_quote: '待报价',
    awaiting_supplier_acceptance: '待接单',
    accepted: '已接单',
    shipped: '已发货',
    completed: '已完成'
  }
  return map[status] || status || '-'
}

function supplierOrderShipmentStatus(order) {
  const status = firstText(order.shipmentStatus, order.shipment_status, order.deliveryStatus, order.delivery_status, order.status).toLowerCase()
  if (['shipped', 'delivered', '已发货', '已送货'].includes(status)) return 'shipped'
  return 'not_shipped'
}

function supplierOrderDetails(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const nestedPayload = getObject(nestedOrder.payload)
  const candidates = [
    order.details,
    order.detailList,
    order.detail_list,
    payload.details,
    payload.detailList,
    payload.detail_list,
    nestedOrder.details,
    nestedOrder.detailList,
    nestedOrder.detail_list,
    nestedPayload.details,
    nestedPayload.detailList,
    nestedPayload.detail_list
  ]
  return candidates.find(Array.isArray) || []
}

function orderDetailsFor(order) {
  const cached = orderDetailCache.value[orderKey(order)]
  return supplierOrderDetails(cached || order)
}

function detailKey(detail, index) {
  return firstText(detail.id, detail.detailId, detail.detail_id, detail.materialNo, detail.material_no, index)
}

function detailMaterialNo(detail = {}) {
  return firstText(detail.materialNo, detail.material_no, detail.itemNo, detail.item_no, detail.partNo, detail.part_no, '-')
}

function detailMaterialName(detail = {}) {
  return firstText(detail.materialName, detail.material_name, detail.itemName, detail.item_name, detail.partName, detail.part_name, '-')
}

function detailSpecification(detail = {}) {
  return firstText(detail.specification, detail.spec, detail.model, detail.modelNo, detail.model_no, '-')
}

function detailMaterial(detail = {}) {
  return firstText(detail.material, detail.materialGrade, detail.material_grade, detail.grade, '-')
}

function detailQuantity(detail = {}) {
  return firstText(detail.quantity, detail.orderQuantity, detail.order_quantity, detail.purchaseQuantity, detail.purchase_quantity, '0')
}

function normalizeSupplierOrderView(order = {}) {
  const payload = getObject(order.payload)
  const nestedOrder = getObject(order.order)
  const nestedPayload = getObject(nestedOrder.payload)
  return {
    ...nestedOrder,
    ...order,
    orderNo: orderNo(order),
    requiredDeliveryDate: firstText(
      order.requiredDeliveryDate,
      order.required_delivery_date,
      order.expectedDate,
      order.expected_date,
      payload.requiredDeliveryDate,
      payload.required_delivery_date,
      payload.expectedDate,
      payload.expected_date,
      payload.deliveryDate,
      payload.delivery_date,
      nestedOrder.requiredDeliveryDate,
      nestedOrder.required_delivery_date,
      nestedOrder.expectedDate,
      nestedOrder.expected_date,
      nestedPayload.requiredDeliveryDate,
      nestedPayload.required_delivery_date,
      nestedPayload.expectedDate,
      nestedPayload.expected_date,
      nestedPayload.deliveryDate,
      nestedPayload.delivery_date
    ),
    statusVersion: order.statusVersion ?? order.status_version ?? payload.statusVersion ?? payload.status_version ?? nestedPayload.statusVersion ?? nestedPayload.status_version ?? 0
  }
}

function isResidentSummary(item) {
  const kind = firstText(item.conversationKind, item.conversation_kind, item.sessionKind, item.session_kind, item.status).toLowerCase()
  const id = firstText(item.sessionId, item.session_id, item.id).toLowerCase()
  const title = firstText(item.title).toLowerCase()
  return kind === 'todo' || kind.includes('resident') || id.includes('supplier-resident') || title.includes('常驻')
}

function normalizeSessionSummary(item) {
  return {
    ...item,
    sessionId: firstText(item.sessionId, item.session_id, item.id),
    title: firstText(item.title, item.name, '供应商对话'),
    updatedAt: firstText(item.updatedAt, item.updated_at, item.lastMessageAt, item.last_message_at, item.createdAt, item.created_at)
  }
}

function formatTime(value) {
  const text = trimText(value)
  if (!text) return ''
  const date = new Date(text)
  if (Number.isNaN(date.getTime())) return text.slice(0, 16)
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `${month}/${day} ${hour}:${minute}`
}

function relativeTime(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return formatTime(value)
  const diff = Date.now() - date.getTime()
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时`
  return `${Math.floor(diff / 86400000)} 天`
}

async function loadRoleQueue() {
  roleQueueLoading.value = true
  roleQueueError.value = ''
  try {
    const todoRes = await supplierResidentAiConversationApi.listSupplierTodoOrders()
    if (success(todoRes)) {
      const todoRows = normalizeList(todoRes).filter(isSupplierTodoOrder)
      if (todoRows.length) {
        roleQueueItems.value = todoRows.map(supplierTodoOrderToTask)
        return
      }
    }

    const erpRes = await supplierResidentAiConversationApi.listSupplierOrders({
      supplierConfirmStatus: 0,
      pageNum: 1,
      pageSize: 200
    })
    if (success(erpRes)) {
      roleQueueItems.value = normalizeList(erpRes)
        .filter((row) => Number(row.supplierConfirmStatus ?? row.supplier_confirm_status) === 0)
        .map(supplierTodoOrderToTask)
      return
    }
    roleQueueItems.value = []
    roleQueueError.value = todoRes?.message || erpRes?.message || '加载供应商待办失败'
  } catch (error) {
    roleQueueItems.value = []
    roleQueueError.value = error?.message || '加载供应商待办失败'
  } finally {
    roleQueueLoading.value = false
  }
}

async function loadSupplierOrders() {
  orderLoading.value = true
  orderError.value = ''
  orderNotice.value = ''
  try {
    const res = await supplierResidentAiConversationApi.listSupplierOrders({
      q: orderQuery.value,
      keyword: orderQuery.value,
      shipmentStatus: shipmentStatus.value
    })
    if (!success(res)) {
      orderRows.value = []
      orderNotice.value = '当前 ERP 角色不能查看供应商订单。'
      return
    }
    orderRows.value = normalizeList(res)
    const message = firstText(res.raw?.message, res.raw?.msg, res.data?.message, res.data?.msg)
    orderNotice.value = message.includes('不能查看') ? message : ''
  } catch (error) {
    orderRows.value = []
    orderNotice.value = '当前 ERP 角色不能查看供应商订单。'
  } finally {
    orderLoading.value = false
  }
}

async function loadHistory() {
  const res = await supplierResidentAiConversationApi.listSidebarSummaries()
  sessionSummaries.value = success(res) ? normalizeList(res) : []
}

async function ensureChatSession() {
  if (sessionId.value) return sessionId.value
  const pendingMessages = [...messages.value]
  const res = await supplierResidentAiConversationApi.createChatSession('供应商对话')
  if (!success(res)) throw new Error(res?.message || '创建供应商会话失败')
  const data = res.data || {}
  sessionId.value = sessionIdFrom(res)
  if (!sessionId.value) throw new Error('创建供应商会话失败：未返回会话ID')
  activeHistoryId.value = ''
  const state = normalizeSessionState(res)
  const nextMessages = getArray(state.messages || data.messages).map(normalizeMessage).filter(messageHasDisplayContent)
  messages.value = nextMessages.length ? nextMessages : pendingMessages
  return sessionId.value
}

async function openSession(sessionIdValue) {
  busy.value = true
  try {
    const res = await supplierResidentAiConversationApi.getSession(sessionIdValue)
    if (!success(res)) {
      uni.showToast({ title: res?.message || '打开会话失败', icon: 'none' })
      return
    }
    const state = normalizeSessionState(res)
    sessionId.value = sessionIdValue
    activeHistoryId.value = sessionIdValue
    messages.value = getArray(state.messages || res.data?.messages).map(normalizeMessage).filter(messageHasDisplayContent)
    currentMode.value = 'chat'
    scrollToBottom()
  } finally {
    busy.value = false
  }
}

async function sendMessage() {
  const content = trimText(inputText.value)
  if (!content || sending.value) return
  sending.value = true
  inputText.value = ''
  currentMode.value = 'chat'
  const userMessage = normalizeMessage({ role: 'user', content, createdAt: new Date().toISOString() })
  messages.value = [...messages.value, userMessage]
  scrollToBottom()
  try {
    const targetSessionId = await ensureChatSession()
    const res = await supplierResidentAiConversationApi.sendMessage(targetSessionId, content, [])
    if (!success(res)) {
      uni.showToast({ title: res?.message || '发送失败', icon: 'none' })
      return
    }
    const state = normalizeSessionState(res)
    const nextMessages = getArray(state.messages || res.data?.messages).map(normalizeMessage).filter(messageHasDisplayContent)
    if (nextMessages.length) messages.value = nextMessages
    await loadHistory()
  } catch (error) {
    uni.showToast({ title: error?.message || '发送失败', icon: 'none' })
  } finally {
    sending.value = false
    scrollToBottom()
  }
}

function handleInput(event) {
  inputText.value = event?.detail?.value ?? event?.target?.value ?? ''
}

function scrollToBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'bottom-anchor'
    })
  })
}

function openTodo() {
  currentMode.value = 'todo'
  activeHistoryId.value = ''
  clearActiveSupplierOrder()
  loadRoleQueue()
}

function openOrderCenter() {
  currentMode.value = 'orderCenter'
  activeHistoryId.value = ''
  clearActiveSupplierOrder()
  loadSupplierOrders()
}

function startNewChat() {
  currentMode.value = 'chat'
  activeHistoryId.value = ''
  sessionId.value = ''
  clearActiveSupplierOrder()
  messages.value = []
  inputText.value = ''
}

function openTodoFromDrawer() {
  closeSessionDrawer()
  openTodo()
}

function openOrderCenterFromDrawer() {
  closeSessionDrawer()
  openOrderCenter()
}

function startNewChatFromDrawer() {
  closeSessionDrawer()
  startNewChat()
}

function openSessionDrawer() {
  loadHistory()
  drawerPopup.value?.open?.()
}

function closeSessionDrawer() {
  drawerPopup.value?.close?.()
}

function openHistorySession(item) {
  closeSessionDrawer()
  clearActiveSupplierOrder()
  openSession(item.sessionId)
}

function deleteSession(item) {
  uni.showModal({
    title: '删除会话',
    content: `确认删除“${item.title}”？`,
    success: async (res) => {
      if (!res.confirm) return
      await supplierResidentAiConversationApi.deleteSession(item.sessionId)
      if (activeHistoryId.value === item.sessionId) startNewChat()
      await loadHistory()
    }
  })
}

function useSuggestedPrompt(prompt) {
  inputText.value = prompt
}

function applyOrderQuery() {
  orderQuery.value = trimText(orderQueryDraft.value)
  loadSupplierOrders()
}

function changeShipmentStatus(value) {
  shipmentStatus.value = value
  loadSupplierOrders()
}

function toggleGroup(moldNo) {
  expandedGroups.value = { ...expandedGroups.value, [moldNo]: !expandedGroups.value[moldNo] }
}

async function toggleOrderDetails(order) {
  const key = orderKey(order)
  const willExpand = !expandedOrders.value[key]
  expandedOrders.value = { ...expandedOrders.value, [key]: willExpand }
  if (!willExpand || orderDetailsFor(order).length || orderDetailLoading.value[key]) return

  const erpOrderId = supplierOrderErpId(order)
  if (!erpOrderId) {
    orderDetailErrors.value = { ...orderDetailErrors.value, [key]: '缺少订单标识，无法加载明细。' }
    return
  }

  orderDetailLoading.value = { ...orderDetailLoading.value, [key]: true }
  orderDetailErrors.value = { ...orderDetailErrors.value, [key]: '' }
  try {
    const res = await supplierApi.getPurchaseOrder(erpOrderId)
    if (!success(res)) {
      orderDetailErrors.value = { ...orderDetailErrors.value, [key]: res?.message || '加载订单明细失败。' }
      return
    }
    orderDetailCache.value = { ...orderDetailCache.value, [key]: getObject(res.data) }
  } catch (error) {
    orderDetailErrors.value = { ...orderDetailErrors.value, [key]: error?.message || '加载订单明细失败。' }
  } finally {
    orderDetailLoading.value = { ...orderDetailLoading.value, [key]: false }
  }
}

function openShipmentRegistration(order) {
  const query = [
    'mode=create',
    `orderId=${encodeURIComponent(supplierOrderErpId(order))}`,
    `orderSupplierId=${encodeURIComponent(supplierOrderId(order))}`,
    `orderNo=${encodeURIComponent(orderNo(order))}`
  ].join('&')
  uni.navigateTo({ url: `/pages/supplier/delivery/detail?${query}` })
}

async function openExceptionConsultation(order) {
  const targetOrderId = supplierOrderId(order)
  if (!targetOrderId || exceptionOpening.value) {
    if (!targetOrderId) uni.showToast({ title: '缺少订单标识，无法发起异常咨询', icon: 'none' })
    return
  }
  exceptionOpening.value = true
  uni.showLoading({ title: '创建异常咨询', mask: true })
  try {
    const res = await supplierResidentAiConversationApi.createSupplierExceptionSession(
      targetOrderId,
      `异常咨询：${orderNo(order)}`
    )
    if (!success(res)) {
      uni.showToast({ title: res?.message || '异常咨询创建失败', icon: 'none' })
      return
    }
    const openedSessionId = sessionIdFrom(res)
    if (!openedSessionId) {
      uni.showToast({ title: '异常咨询创建失败：未返回会话ID', icon: 'none' })
      return
    }
    const state = normalizeSessionState(res)
    sessionId.value = openedSessionId
    activeHistoryId.value = openedSessionId
    messages.value = getArray(state.messages || res.data?.messages).map(normalizeMessage).filter(messageHasDisplayContent)
    inputText.value = `反馈订单 ${orderNo(order)} 的发货异常`
    currentMode.value = 'chat'
    await loadHistory()
    scrollToBottom()
  } finally {
    uni.hideLoading()
    exceptionOpening.value = false
  }
}

function clearActiveSupplierOrder() {
  activeSupplierOrderId.value = ''
  activeSupplierOrder.value = {}
  aiRejectReason.value = ''
}

function openActiveAcceptance() {
  if (activeSupplierOrderId.value) acceptanceSheet.value?.open?.()
}

function openAiRejectDialog() {
  aiRejectReason.value = ''
  aiRejectPopup.value?.open?.('bottom')
}

function closeAiRejectDialog() {
  if (acceptanceSubmitting.value) return
  aiRejectPopup.value?.close?.()
}

async function finishSupplierDecision(message) {
  acceptanceSheet.value?.close?.()
  aiRejectPopup.value?.close?.()
  uni.showToast({ title: message, icon: 'success' })
  clearActiveSupplierOrder()
  await loadRoleQueue()
}

async function submitAiAcceptance(payload = {}) {
  if (!activeSupplierOrderId.value || acceptanceSubmitting.value) return
  acceptanceSubmitting.value = true
  try {
    const res = await supplierApi.acceptPurchaseOrder(activeSupplierOrderId.value, {
      promisedDeliveryDate: payload.promisedDeliveryDate,
      expectedVersion: activeSupplierOrderView.value.statusVersion,
      idempotencyKey: `uniapp-ai-order-accept:${activeSupplierOrderId.value}:${Date.now()}`,
      remark: ''
    })
    if (!success(res)) {
      uni.showToast({ title: res?.message || '接单失败', icon: 'none' })
      return
    }
    await finishSupplierDecision('接单成功')
  } finally {
    acceptanceSubmitting.value = false
  }
}

async function submitAiRejection() {
  const reason = trimText(aiRejectReason.value)
  if (!reason) {
    uni.showToast({ title: '请输入拒绝原因', icon: 'none' })
    return
  }
  if (!activeSupplierOrderId.value || acceptanceSubmitting.value) return
  acceptanceSubmitting.value = true
  try {
    const res = await supplierApi.rejectPurchaseOrder(activeSupplierOrderId.value, {
      expectedVersion: activeSupplierOrderView.value.statusVersion,
      idempotencyKey: `uniapp-ai-order-reject:${activeSupplierOrderId.value}:${Date.now()}`,
      reason,
      remark: reason
    })
    if (!success(res)) {
      uni.showToast({ title: res?.message || '拒绝接单失败', icon: 'none' })
      return
    }
    await finishSupplierDecision('已拒绝接单')
  } finally {
    acceptanceSubmitting.value = false
  }
}

async function openSupplierOrderConversation(orderSupplierId, draftContent = '') {
  const targetOrderId = trimText(orderSupplierId)
  if (!targetOrderId || busy.value) {
    if (!targetOrderId) uni.showToast({ title: '缺少订单标识，无法打开会话', icon: 'none' })
    return
  }

  busy.value = true
  uni.showLoading({ title: '正在打开会话', mask: true })
  try {
    const res = await supplierResidentAiConversationApi.ensureSupplierOrderSession(targetOrderId)
    if (!success(res)) {
      uni.showToast({ title: res?.message || '打开订单会话失败', icon: 'none' })
      return
    }
    const openedSessionId = sessionIdFrom(res)
    if (!openedSessionId) {
      uni.showToast({ title: '打开订单会话失败：未返回会话ID', icon: 'none' })
      return
    }
    const state = normalizeSessionState(res)
    sessionId.value = openedSessionId
    activeHistoryId.value = openedSessionId
    messages.value = getArray(state.messages || res.data?.messages).map(normalizeMessage).filter(messageHasDisplayContent)
    inputText.value = draftContent
    currentMode.value = 'chat'
    scrollToBottom()
    clearActiveSupplierOrder()
    await loadHistory()
  } finally {
    uni.hideLoading()
    busy.value = false
  }
}

async function openSupplierAcceptanceTask(task) {
  const targetOrderId = taskErpOrderId(task)
  if (!targetOrderId || busy.value) {
    if (!targetOrderId) uni.showToast({ title: '缺少订单标识，无法查看接单信息', icon: 'none' })
    return
  }

  busy.value = true
  uni.showLoading({ title: '加载接单信息', mask: true })
  try {
    const detailRes = await supplierApi.getPurchaseOrder(targetOrderId)
    if (Number(detailRes?.code) !== API_CODE_SUCCESS) {
      clearActiveSupplierOrder()
      uni.showToast({ title: detailRes?.message || '加载订单详情失败', icon: 'none' })
      return
    }
    activeSupplierOrderId.value = targetOrderId
    activeSupplierOrder.value = getObject(detailRes.data)
  } finally {
    uni.hideLoading()
    busy.value = false
  }
  if (activeSupplierOrderId.value === targetOrderId) {
    await nextTick()
    acceptanceSheet.value?.open?.()
  }
}

function openTask(task) {
  if (taskRequiresPrice(task)) {
    return openSupplierOrderConversation(taskSupplierOrderId(task), taskTitle(task))
  }
  return openSupplierAcceptanceTask(task)
}

async function initPage() {
  initialized.value = true
  await Promise.all([loadRoleQueue(), loadHistory()])
}

onLoad(initPage)
onMounted(() => {
  if (!initialized.value) initPage()
})
onShow(() => {
  if (initialized.value && currentMode.value === 'todo') loadRoleQueue()
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top)); min-height:0; background:#f3f6fb; display:flex; flex-direction:column; overflow:hidden; color:#0f172a; }
.chat-head { flex:0 0 auto; height:108rpx; padding:18rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; gap:14rpx; box-sizing:border-box; }
.icon-btn { width:56rpx; height:56rpx; min-height:56rpx; margin:0; padding:0; border:0; border-radius:12rpx; background:transparent; display:flex; align-items:center; justify-content:center; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; color:#001432; font-size:31rpx; font-weight:900; line-height:1.25; }
.chat-subtitle { display:block; margin-top:4rpx; color:#64748b; font-size:22rpx; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.mode-tabs { flex:0 0 auto; height:98rpx; padding:14rpx 20rpx; background:#edf4fb; border-bottom:1rpx solid #d7e1ee; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10rpx; box-sizing:border-box; }
.tab { height:70rpx; min-height:70rpx; margin:0; padding:0 12rpx; border:0; border-radius:12rpx; background:transparent; color:#0f172a; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:25rpx; font-weight:900; }
.tab.active { background:#dce8f5; }
.content-scroll { flex:1 1 0; min-height:0; height:0; }
.content-inner { min-height:100%; padding:24rpx 20rpx 32rpx; box-sizing:border-box; }
.chat-page { min-height:100%; padding-bottom:122rpx; box-sizing:border-box; }
.active-order-bar { margin-bottom:20rpx; padding:18rpx 20rpx; border:1rpx solid #fdba74; border-radius:10rpx; background:#fff7ed; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.active-order-label { display:block; color:#c2410c; font-size:22rpx; font-weight:900; }
.active-order-number { display:block; margin-top:4rpx; color:#0f172a; font-size:26rpx; font-weight:900; }
.active-order-button { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 16rpx; border:0; border-radius:10rpx; background:#2563eb; color:#fff; font-size:23rpx; font-weight:800; }
.page-title-row,.order-head-row { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; margin:8rpx 0 18rpx; }
.view-title { color:#001432; font-size:36rpx; font-weight:900; line-height:1.25; }
.small-btn,.primary-small,.query-btn { margin:0; padding:0 18rpx; height:58rpx; min-height:58rpx; border-radius:12rpx; font-size:23rpx; font-weight:900; display:flex; align-items:center; justify-content:center; gap:8rpx; box-sizing:border-box; }
.small-btn,.query-btn { border:1rpx solid #cfdbe8; background:#fff; color:#0f172a; }
.primary-small { border:0; background:#2f6f5f; color:#fff; }
.agent-task-panel,.order-panel { background:#fff; border:1rpx solid #d5e0ec; border-radius:12rpx; overflow:hidden; }
.panel-head { padding:20rpx 22rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.panel-title,.order-title { display:block; color:#0f172a; font-size:29rpx; font-weight:900; line-height:1.3; }
.panel-subtitle,.order-subtitle { display:block; color:#64748b; font-size:22rpx; line-height:1.35; }
.state-card { margin:20rpx; padding:20rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#475569; font-size:24rpx; }
.state-card.error { border-color:#fecaca; background:#fff1f2; color:#dc2626; }
.agent-empty-card { margin:22rpx; padding:26rpx 24rpx; border:1rpx dashed #bfcee0; border-radius:10rpx; background:#f8fbff; display:flex; align-items:center; gap:20rpx; }
.agent-empty-card text { display:block; }
.agent-empty-card text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.agent-empty-card text:last-child { margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.45; }
.task-list { padding:18rpx; display:grid; gap:18rpx; }
.task-card { padding:20rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.task-card-head { display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.tag-row { display:flex; gap:8rpx; flex-wrap:wrap; }
.tag { padding:4rpx 10rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; }
.tag.warning { color:#c2410c; background:#fff7ed; border:1rpx solid #fdba74; }
.tag.blue { color:#2563eb; background:#eff6ff; border:1rpx solid #bfdbfe; }
.task-title { display:block; margin-top:16rpx; color:#0f172a; font-size:30rpx; font-weight:900; line-height:1.3; word-break:break-all; }
.task-summary { display:block; margin-top:9rpx; color:#64748b; font-size:23rpx; line-height:1.45; }
.task-time { flex:0 0 auto; color:#64748b; font-size:21rpx; }
.task-meta { margin-top:18rpx; display:grid; grid-template-columns:1fr; border-left:2rpx solid #dbe4ef; }
.task-meta view { padding:8rpx 18rpx; border-bottom:1rpx solid #e2e8f0; }
.task-meta text { display:block; }
.task-meta text:first-child { color:#94a3b8; font-size:20rpx; }
.task-meta text:last-child { margin-top:3rpx; color:#0f172a; font-size:23rpx; font-weight:900; word-break:break-word; }
.task-note { margin-top:16rpx; padding-top:14rpx; border-top:1rpx solid #e2e8f0; color:#475569; font-size:22rpx; line-height:1.45; display:flex; align-items:center; justify-content:space-between; }
.top-notice { margin-bottom:14rpx; color:#475569; font-size:23rpx; text-align:center; }
.order-head-row { align-items:center; }
.order-head-row > view:first-child { flex:1; min-width:0; }
.order-actions { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:10rpx; }
.order-search { height:66rpx; margin-bottom:14rpx; padding:0 12rpx 0 18rpx; border:1rpx solid #cfdbe8; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; }
.order-search input { flex:1; min-width:0; height:60rpx; color:#0f172a; font-size:24rpx; }
.query-btn { height:50rpx; min-height:50rpx; padding:0 18rpx; }
.filter-row { margin-bottom:14rpx; display:flex; align-items:center; gap:10rpx; }
.filter-chip { margin:0; padding:0 24rpx; height:58rpx; min-height:58rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#334155; font-size:23rpx; }
.filter-chip.active { background:#eaf2ff; border-color:#9ec5ff; color:#1d4ed8; font-weight:900; }
.order-count { margin-left:auto; display:flex; align-items:baseline; gap:5rpx; color:#0f172a; }
.order-count text:first-child { font-size:31rpx; font-weight:900; }
.order-count text:last-child { font-size:20rpx; }
.large-empty { min-height:250rpx; padding:68rpx 20rpx; border:1rpx dashed #d7e1ee; border-radius:12rpx; background:#fff; color:#475569; font-size:25rpx; display:flex; align-items:center; justify-content:center; text-align:center; box-sizing:border-box; }
.supplier-order-list { display:grid; gap:14rpx; }
.supplier-order-group { border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; overflow:hidden; }
.group-head { padding:18rpx; display:flex; align-items:center; gap:12rpx; }
.group-head text:nth-child(2) { flex:1; min-width:0; color:#0f172a; font-size:28rpx; font-weight:900; }
.group-head text:last-child { color:#2563eb; font-size:21rpx; }
.group-orders { padding:0 18rpx 18rpx; display:grid; gap:12rpx; }
.supplier-order-card { border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; overflow:hidden; }
.supplier-order-summary { padding:16rpx; display:flex; align-items:flex-start; gap:12rpx; }
.supplier-order-main { flex:1; min-width:0; }
.supplier-order-title-row { display:flex; align-items:flex-start; gap:10rpx; }
.supplier-order-no { flex:1; min-width:0; display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-order-meta { display:block; margin-top:6rpx; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.status-pill { flex:0 0 auto; align-self:flex-start; padding:5rpx 12rpx; border-radius:999rpx; background:#eff6ff; border:1rpx solid #bfdbfe; color:#2563eb; font-size:20rpx; font-weight:900; }
.supplier-order-actions { padding:0 16rpx 16rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:12rpx; }
.supplier-order-actions button { height:64rpx; min-height:64rpx; margin:0; padding:0 16rpx; border-radius:10rpx; display:flex; align-items:center; justify-content:center; gap:8rpx; font-size:24rpx; font-weight:900; }
.shipment-button { border:1rpx solid #2f6f5f; background:#2f6f5f; color:#fff; }
.exception-button { border:1rpx solid #fca5a5; background:#fff; color:#dc2626; }
.supplier-order-detail { margin:0 16rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; overflow:hidden; }
.detail-state { padding:28rpx 16rpx; color:#64748b; font-size:22rpx; text-align:center; }
.detail-state.error { color:#dc2626; background:#fff1f2; }
.order-detail-scroll { width:100%; }
.order-detail-table { width:1120rpx; }
.order-detail-row { min-height:62rpx; display:grid; grid-template-columns:80rpx 170rpx 210rpx 250rpx 180rpx 180rpx; border-bottom:1rpx solid #dbe4ef; }
.order-detail-row:last-child { border-bottom:0; }
.order-detail-row text { padding:14rpx 12rpx; border-right:1rpx solid #dbe4ef; color:#334155; font-size:21rpx; box-sizing:border-box; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-detail-row text:last-child { border-right:0; }
.order-detail-head { background:#eef3f8; }
.order-detail-head text { color:#475569; font-weight:900; }
.empty-chat { min-height:calc(100vh - 430rpx); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:36rpx; text-align:center; }
.hero-title { color:#001432; font-size:46rpx; line-height:1.25; font-weight:900; }
.suggestion-list { display:flex; flex-wrap:wrap; justify-content:center; gap:16rpx; padding:0 20rpx; }
.suggestion-list button { margin:0; padding:0 22rpx; height:62rpx; min-height:62rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#0f172a; font-size:23rpx; }
.message-row { display:flex; align-items:flex-start; margin-bottom:28rpx; padding:0 10rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:64rpx; height:64rpx; margin:0 14rpx; border-radius:50%; background:#2f6f5f; display:flex; align-items:center; justify-content:center; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:23rpx; font-weight:900; }
.bubble-wrap { max-width:74%; min-width:0; }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; }
.is-user .message-meta { justify-content:flex-end; }
.message-meta text { color:#64748b; font-size:21rpx; }
.bubble { display:inline-block; max-width:100%; padding:20rpx 24rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.is-user .bubble { background:#2563eb; }
.message-content { display:block; color:#334155; font-size:27rpx; line-height:1.55; white-space:pre-wrap; word-break:break-word; }
.is-user .message-content { color:#fff; }
.widget-stack { width:100%; margin-top:12rpx; display:grid; gap:12rpx; }
.ai-widget-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-head { min-width:0; display:flex; align-items:flex-start; gap:10rpx; }
.ai-widget-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.ai-widget-title-wrap { flex:1; min-width:0; display:grid; gap:3rpx; }
.ai-widget-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ai-widget-subtitle,.ai-widget-message { display:block; color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-message { padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; color:#334155; font-size:22rpx; }
.ai-widget-stats { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.ai-widget-stats view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }
.ai-widget-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ai-widget-stats text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.ai-widget-stats text:last-child { margin-top:3rpx; color:#64748b; font-size:19rpx; }
.ai-widget-section { min-width:0; display:grid; gap:8rpx; }
.ai-widget-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.ai-widget-section-head text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.ai-widget-section-head text:last-child { color:#64748b; font-size:20rpx; }
.ai-widget-table-scroll { width:100%; min-width:0; }
.ai-widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.ai-widget-row { display:grid; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.ai-widget-row:last-child { border-bottom:0; }
.ai-widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-row text:last-child { border-right:0; }
.ai-widget-row-head { background:#f8fafc; }
.ai-widget-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.ai-widget-empty { display:block; padding:18rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; color:#94a3b8; font-size:22rpx; text-align:center; }
.typing-bubble { min-width:150rpx; }
.bottom-anchor { height:30rpx; }
.input-bar { flex:0 0 auto; display:flex; align-items:flex-end; gap:16rpx; padding:18rpx 20rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.ai-reject-panel { padding-bottom:env(safe-area-inset-bottom); background:#fff; }
.ai-reject-head { padding:22rpx 24rpx; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:space-between; }
.ai-reject-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; }
.ai-reject-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:23rpx; }
.ai-reject-body { padding:24rpx; }
.ai-reject-label { display:block; margin-bottom:12rpx; color:#334155; font-size:25rpx; font-weight:800; }
.ai-reject-label::before { content:'*'; margin-right:5rpx; color:#ef4444; }
.ai-reject-input { width:100%; min-height:160rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; color:#0f172a; font-size:25rpx; box-sizing:border-box; }
.ai-reject-actions { padding:18rpx 24rpx; border-top:1rpx solid #dbe4ef; display:grid; grid-template-columns:1fr 1.4fr; gap:14rpx; }
.ai-reject-actions button { height:76rpx; min-height:76rpx; margin:0; padding:0 18rpx; border-radius:12rpx; font-size:26rpx; font-weight:900; }
.ai-reject-cancel { border:1rpx solid #cbd5e1; background:#fff; color:#475569; }
.ai-reject-confirm { border:0; background:#dc2626; color:#fff; }
.textbox { flex:1; min-width:0; min-height:80rpx; padding:14rpx 18rpx; border-radius:16rpx; background:#fff; box-sizing:border-box; display:flex; align-items:center; }
.message-input { width:100%; min-height:44rpx; max-height:150rpx; padding:0; border:0; background:transparent; color:#0f172a; font-size:26rpx; line-height:44rpx; box-sizing:border-box; }
.message-input-placeholder { color:#94a3b8; font-size:26rpx; line-height:44rpx; }
.circle-send { flex:0 0 auto; width:80rpx; height:80rpx; min-height:80rpx; margin:0; padding:0; border:0; border-radius:50%; background:#111827; display:flex; align-items:center; justify-content:center; }
.circle-send[disabled] { background:#d1d5db; opacity:1; }
.session-drawer { width:580rpx; max-width:84vw; height:100vh; padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { color:#0f172a; font-size:30rpx; font-weight:900; }
.drawer-nav { flex:0 0 auto; padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; min-height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; }
.drawer-link.active { background:#dce8f5; }
.drawer-link text { margin-left:12rpx; color:#0f172a; font-size:25rpx; font-weight:900; }
.drawer-section { flex:1; min-height:0; padding-top:18rpx; overflow:hidden; }
.drawer-section-title { display:flex; align-items:center; padding:0 14rpx 12rpx; }
.drawer-section-title text { margin-left:10rpx; color:#64748b; font-size:24rpx; font-weight:900; }
.session-scroll { height:100%; min-height:0; }
.session-empty { display:block; padding:24rpx 14rpx; color:#94a3b8; font-size:23rpx; }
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
