<template>
  <view class="page">
    <workbench-reminder />
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">供应商 AI 对话</text>
        <text class="chat-subtitle">待办事项 / 新对话 · 报价、接单确认、发货和异常反馈</text>
      </view>
      <button class="icon-btn" @click="startNewChat">
        <uni-icons type="plusempty" size="18" color="#2563eb" />
      </button>
      <agent-notification-bell role-resident="supplier" />
    </view>

    <scroll-view class="message-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="message-content-inner">
        <view class="intro-panel">
          <text class="entry-badge">{{ entryBadgeText }}</text>
          <text class="intro-title">{{ introTitle }}</text>
          <text class="intro-desc">{{ introDesc }}</text>

          <view v-if="currentMode === 'resident'" class="todo-summary-card">
            <view>
              <text class="todo-title">{{ todoSummaryTitle }}</text>
              <text class="todo-subtitle">{{ todoSummarySubtitle }}</text>
              <view v-if="todoSummaryChips.length" class="todo-chip-list">
                <text v-for="chip in todoSummaryChips" :key="chip.title || chip">{{ chip.title || chip }}</text>
              </view>
            </view>
            <button class="todo-refresh" :disabled="busy" @click="refreshResidentTodo">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>

          <view v-if="currentMode === 'resident'" class="workbench-entry-card">
            <view>
              <text class="workbench-entry-title">供应商工作台</text>
              <text class="workbench-entry-desc">保留通用对话能力，按当前供应商边界组织回复。</text>
            </view>
            <button :class="['workbench-entry-btn', supplierWorkbenchOpen ? 'active' : '']" :disabled="workflowSubmitting" @click="toggleSupplierWorkbench">
              <uni-icons type="compose" size="15" color="#1d4ed8" />
              <text>{{ supplierWorkbenchOpen ? '收起工作台' : '供应商工作台' }}</text>
            </button>
          </view>
        </view>

        <view v-if="currentMode === 'newChat'" class="new-chat-workbench">
          <view class="new-chat-order-head">
            <view>
              <text class="new-chat-section-title">我的供应商订单</text>
              <text class="new-chat-section-desc">待确认订单进入待办工作台处理，已接单订单在待办工作台勾选零件发货。</text>
            </view>
            <view class="new-chat-actions">
              <button class="new-chat-action secondary" :disabled="busy" @click="startNewChat">
                <uni-icons type="refreshempty" size="15" color="#334155" />
                <text>刷新</text>
              </button>
              <button class="new-chat-action secondary" :disabled="busy" @click="openSupplierNewSessionPicker">
                <uni-icons type="plusempty" size="15" color="#334155" />
                <text>新建会话</text>
              </button>
              <button class="new-chat-action primary" :disabled="busy" @click="openResidentSession">
                <text>打开待办工作台</text>
              </button>
            </view>
          </view>

          <view v-if="supplierWorkbenchItems.length" class="new-chat-order-group">
            <view class="new-chat-group-head">
              <text>接单确认</text>
              <text>{{ newChatOrderSummary }}</text>
            </view>
            <view v-for="item in supplierWorkbenchItems" :key="`new-${item.id}`" class="new-chat-order-row">
              <view class="new-chat-order-icon">
                <uni-icons type="compose" size="16" color="#0f766e" />
              </view>
              <view class="new-chat-order-main">
                <view class="new-chat-order-title">
                  <text>{{ item.orderNo }}</text>
                  <text>{{ item.statusLabel }}</text>
                </view>
                <text class="new-chat-order-meta">{{ item.newChatMeta }}</text>
              </view>
              <button class="new-chat-confirm" :disabled="busy" @click="handleNewChatOrderAction(item)">
                <uni-icons type="checkbox" size="15" color="#ffffff" />
                <text>{{ item.canReplyAcceptance ? '确认接单' : item.actionLabel }}</text>
              </button>
            </view>
          </view>

          <view v-else class="new-chat-empty">
            <text>{{ loading ? '正在读取供应商订单...' : '暂无供应商订单待处理。' }}</text>
          </view>

          <text class="new-chat-risk-note">AI 可能会犯错，请核实重要信息。</text>
        </view>

        <view v-if="currentMode === 'resident' && supplierWorkbenchOpen" class="workbench-panel supplier-todo-panel">
          <view class="workbench-head">
            <view class="supplier-todo-head-main">
              <view class="workbench-head-icon">
                <uni-icons type="shop" size="15" color="#2563eb" />
              </view>
              <view>
                <text class="workbench-title">{{ workbenchPanelTitle }}</text>
                <text class="workbench-subtitle">{{ workbenchPanelSubtitle }}</text>
              </view>
            </view>
            <button class="workbench-refresh" :disabled="busy" @click="refreshResidentTodo">
              <uni-icons type="refreshempty" size="15" color="#334155" />
            </button>
          </view>

          <view v-if="!supplierWorkbenchItems.length && !roleQueueItems.length" class="supplier-empty-box">
            <text>{{ loading ? '供应商数据同步中，请稍候。' : '当前还没有可展示的报价、接单或交付待办。' }}</text>
          </view>

          <view v-if="roleQueueItems.length && !supplierWorkbenchItems.length" class="queue-mini-list">
            <view v-for="item in roleQueueItems.slice(0, 4)" :key="item.id || item.title" class="queue-mini-item">
              <view>
                <text>{{ item.title || '供应商待办' }}</text>
                <text>{{ item.subtitle || item.kind || item.statusLabel || '待跟进' }}</text>
              </view>
              <button class="plain-action compact-action" :disabled="busy" @click="fillQueuePrompt(item)">跟进</button>
            </view>
          </view>

          <view v-if="supplierWorkbenchItems.length" class="workbench-list">
            <view v-for="item in supplierWorkbenchItems" :key="item.id" :class="['supplier-order-card', item.tone]">
              <view class="supplier-order-head">
                <view>
                  <text class="supplier-order-kicker">{{ item.kicker }}</text>
                  <text class="supplier-order-no">{{ item.orderNo }}</text>
                  <text class="supplier-order-desc">{{ item.desc }}</text>
                  <view class="supplier-tag-list">
                    <text v-for="tag in item.tags" :key="tag">{{ tag }}</text>
                  </view>
                </view>
                <view class="supplier-status-box">
                  <text>当前状态</text>
                  <text>{{ item.statusLabel }}</text>
                </view>
              </view>

              <view class="supplier-metric-grid">
                <view v-for="metric in item.metrics" :key="metric.label" :class="metric.primary ? 'primary' : ''">
                  <view class="metric-icon">
                    <uni-icons :type="metric.icon" size="15" color="#0f766e" />
                  </view>
                  <view>
                    <text>{{ metric.label }}</text>
                    <text>{{ metric.value }}</text>
                  </view>
                </view>
              </view>

              <view class="supplier-detail-block">
                <view class="supplier-detail-head">
                  <view>
                    <text>料单明细</text>
                    <text>{{ item.summaryLabel }}</text>
                  </view>
                  <button class="plain-action compact-action" :disabled="busy" @click="openSupplierOrderDetail(item)">查看明细</button>
                </view>
                <scroll-view v-if="item.detailRows.length" class="supplier-table-y-scroll" scroll-y>
                  <scroll-view class="supplier-table-scroll" scroll-x>
                    <view class="supplier-table">
                      <view class="supplier-row supplier-row-head">
                        <text>序号</text>
                        <text>物料号</text>
                        <text>物料名称</text>
                        <text>规格/型号</text>
                        <text>订购数量</text>
                        <text>重量</text>
                      </view>
                      <view v-for="(detail, index) in item.detailRows" :key="`${item.id}-${index}`" class="supplier-row">
                        <text>{{ index + 1 }}</text>
                        <text>{{ detail.materialNo }}</text>
                        <text>{{ detail.materialName }}</text>
                        <text>{{ detail.specification }}</text>
                        <text>{{ detail.quantity }}</text>
                        <text>{{ detail.weight }}</text>
                      </view>
                    </view>
                  </scroll-view>
                </scroll-view>
              </view>

              <view v-if="item.canReplyAcceptance" class="supplier-reply-block">
                <view class="supplier-reply-head">
                  <text>接单回复</text>
                  <text>接单后系统会把确认结果回传 ERP，并沿用订单交期。</text>
                </view>
                <view class="reply-date-row">
                  <text>订单交期</text>
                  <text>{{ item.replyDeliveryLabel }}</text>
                </view>
                <textarea
                  :value="supplierReplyRemark(item)"
                  class="reply-remark-input"
                  auto-height
                  :adjust-position="false"
                  maxlength="200"
                  :show-confirm-bar="false"
                  placeholder="备注"
                  placeholder-class="message-input-placeholder"
                  @input="handleSupplierReplyRemarkInput(item, $event)"
                />
                <view class="card-actions reply-actions">
                  <button class="reject-action" :disabled="busy" @click="rejectSupplierOrder(item)">拒单</button>
                  <button class="accept-action" :disabled="busy" @click="acceptSupplierOrder(item)">确认接单</button>
                </view>
              </view>

              <view v-else class="card-actions">
                <button class="plain-action" @click="openSupplierOrderDetail(item)">查看订单</button>
                <button class="primary-action" :disabled="busy" @click="fillSupplierOrderPrompt(item)">{{ item.actionLabel }}</button>
              </view>
            </view>
          </view>

          <view v-else-if="!roleQueueItems.length" class="quick-action-grid">
            <button v-for="item in actionCards" :key="item.key" class="quick-action-card" :disabled="busy" @click="fillActionPrompt(item)">
              <text>{{ item.title }}</text>
              <text>{{ item.desc }}</text>
            </button>
          </view>
        </view>

        <view v-if="loading && !messages.length" class="empty-state">
          <text>加载供应商 AI 对话中...</text>
        </view>

        <template v-if="showMessageTimeline">
          <view
            v-for="(message, index) in messages"
            :id="`msg-${index}`"
            :key="messageKey(message, index)"
            :class="['message-row', isUserMessage(message) ? 'is-user' : 'is-assistant']"
          >
            <view class="avatar">
              <text>{{ isUserMessage(message) ? '供' : 'AI' }}</text>
            </view>
            <view class="bubble-wrap">
              <view class="message-meta">
                <text>{{ isUserMessage(message) ? '供应商' : '供应商助手' }}</text>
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
                  <view v-for="(option, optionIndex) in interactionOptions(message.interaction)" :key="`${option.value}-${optionIndex}`">
                    <text>{{ option.label }}</text>
                    <text v-if="option.description">{{ option.description }}</text>
                  </view>
                </view>
                <view v-if="canSubmitInteraction(message.interaction)" class="card-actions">
                  <button class="primary-action" @click="submitInteraction(message.interaction, true)">{{ interactionSubmitLabel(message.interaction) }}</button>
                </view>
                <text class="interaction-foot">该确认项已单独展示，请按提示在 ERP 或对应业务页面继续处理。</text>
              </view>
            </view>
          </view>
        </template>

        <view v-if="showMessageTimeline && isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar">
            <text>AI</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>供应商助手</text>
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

    <view v-if="showMessageTimeline" class="input-bar">
      <view class="textbox">
        <textarea
          v-model="inputText"
          class="message-input"
          auto-height
          :adjust-position="false"
          maxlength="-1"
          :show-confirm-bar="false"
          confirm-type="send"
          placeholder="可查询供应商待办、报价、接单或交付异常..."
          placeholder-class="message-input-placeholder"
          @input="handleInput"
          @confirm="sendMessage"
        />
      </view>
      <button class="send-btn" :disabled="sendDisabled" @click="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">供应商AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="currentMode === 'resident' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession">
            <uni-icons type="checkbox" size="17" color="#334155" />
            <text>待办事项</text>
          </button>
          <button :class="currentMode === 'newChat' ? 'drawer-link active' : 'drawer-link'" @click="startNewChat">
            <uni-icons type="plusempty" size="17" color="#334155" />
            <text>新对话</text>
          </button>
        </view>
        <scroll-view class="drawer-section" scroll-y :show-scrollbar="false">
          <view class="drawer-section-title">
            <uni-icons type="chatbubble" size="17" color="#64748b" />
            <text>会话</text>
          </view>
          <view v-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-label">{{ group.label }}</text>
            <view v-for="item in group.sessions" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
              <view class="session-item-main">
                <text class="session-title">{{ item.title || '供应商对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)">
                <uni-icons type="trash" size="16" color="#94a3b8" />
              </button>
            </view>
          </view>
        </scroll-view>
        <view class="drawer-foot">
          <uni-icons type="gear" size="17" color="#64748b" />
          <text>设置</text>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="orderPickerPopup" type="center" background-color="transparent">
      <view class="order-picker">
        <view class="order-picker-head">
          <view>
            <text class="order-picker-title">选择订单</text>
            <text class="order-picker-desc">新会话会绑定到所选订单，用于异常或专项咨询。</text>
          </view>
          <button class="popup-close" :disabled="busy" @click="closeOrderPicker">
            <uni-icons type="closeempty" size="20" color="#64748b" />
          </button>
        </view>
        <scroll-view class="order-picker-list" scroll-y>
          <button
            v-for="item in acceptedSupplierOrders"
            :key="`picker-${item.id}`"
            class="order-picker-option"
            :disabled="busy"
            @click="startSupplierExceptionSession(item)"
          >
            <view class="new-chat-order-icon">
              <uni-icons type="compose" size="16" color="#0f766e" />
            </view>
            <view class="new-chat-order-main">
              <view class="new-chat-order-title">
                <text>{{ item.orderNo }}</text>
                <text>{{ item.statusLabel }}</text>
              </view>
              <text class="new-chat-order-meta">{{ item.newChatMeta }}</text>
            </view>
            <text class="order-picker-action">{{ workflowSubmitting ? '创建中' : '选择' }}</text>
          </button>
          <text v-if="!acceptedSupplierOrders.length" class="order-picker-empty">当前没有可绑定的已接受订单，暂时不能新建供应商咨询会话。</text>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="detail-popup">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ popupTitle }}</text>
            <text class="popup-subtitle">{{ popupSubtitle }}</text>
          </view>
          <button class="popup-close" @click="closeDetailPopup">
            <uni-icons type="closeempty" size="20" color="#64748b" />
          </button>
        </view>
        <scroll-view class="popup-body" scroll-y :show-scrollbar="true">
          <view class="popup-body-inner">
            <scroll-view v-if="popupDetailRows.length" class="popup-table-scroll" scroll-x>
              <view class="popup-table">
                <view class="popup-table-row header">
                  <text>序号</text>
                  <text>物料号</text>
                  <text>名称</text>
                  <text>规格</text>
                  <text>数量</text>
                  <text>重量</text>
                </view>
                <view v-for="(row, index) in popupDetailRows" :key="`popup-detail-${index}`" class="popup-table-row">
                  <text>{{ index + 1 }}</text>
                  <text>{{ row.materialNo }}</text>
                  <text>{{ row.materialName }}</text>
                  <text>{{ row.specification }}</text>
                  <text>{{ row.quantity }}</text>
                  <text>{{ row.weight }}</text>
                </view>
              </view>
            </scroll-view>
            <view v-for="(row, index) in popupRows" :key="`detail-${index}`" class="detail-line">
              <text>{{ row.title }}</text>
              <text>{{ row.subtitle }}</text>
            </view>
            <text v-if="!popupRows.length && !popupDetailRows.length" class="preview-empty">暂无明细</text>
          </view>
        </scroll-view>
        <view v-if="popupActions.length" class="popup-actions">
          <button
            v-for="action in popupActions"
            :key="action.key"
            :class="action.primary ? 'primary-action popup-action' : 'plain-action popup-action'"
            :disabled="busy || action.disabled"
            @click="runPopupAction(action)"
          >
            {{ action.label }}
          </button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, STORAGE_KEY_USER_INFO } from '../../../constants/app'
import { supplierResidentAiConversationApi } from '../../../api/supplier/residentAiConversation'
import { authGuard } from '../../../router/guard'
import { useToast } from '../../../hooks/useToast'

const toast = useToast()
const sessionId = ref('')
const residentSessionId = ref('')
const currentMode = ref('resident')
const sessionState = ref({})
const messages = ref([])
const supplierOrders = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const workflowSubmitting = ref(false)
const initialized = ref(false)
const userInfo = ref({})
const supplierReplyRemarks = ref({})
const supplierWorkbenchOpen = ref(true)
const scrollIntoView = ref('')
const localSessions = ref([])
const sessionDrawer = ref(null)
const detailPopup = ref(null)
const orderPickerPopup = ref(null)
const roleQueueSummary = ref(null)
const popupTitle = ref('明细')
const popupSubtitle = ref('')
const popupRows = ref([])
const popupActions = ref([])
const popupDetailRows = ref([])
const popupSourceItem = ref(null)
const STORAGE_KEY = 'supplier_ai_conversation_sessions'

const actionCards = [
  { key: 'quote', title: '询价报价', desc: '查看询价明细，整理报价、税率和预计交期。', prompt: '请帮我查看当前需要报价的询价任务。' },
  { key: 'accept', title: '接单确认', desc: '确认 ERP 带价订单是否接单并补充交期。', prompt: '请帮我查看当前需要接单确认的订单。' },
  { key: 'delivery', title: '发货登记', desc: '跟进已接单订单的发货、物流和到货协同。', prompt: '请帮我查看当前待交付订单和物料发货状态。' },
  { key: 'exception', title: '异常反馈', desc: '说明缺料、延期、质量或交付风险。', prompt: '请帮我整理当前需要反馈的交付异常或延期风险。' }
]

const busy = computed(() => sending.value || workflowSubmitting.value || loading.value)
const sendDisabled = computed(() => sending.value || !inputText.value.trim())
const showMessageTimeline = computed(() => currentMode.value === 'chat')
const isAwaitingAiReply = computed(() => sending.value && isUserMessage(messages.value[messages.value.length - 1]))
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items))
const supplierWorkbenchItems = computed(() => {
  const rows = [
    ...supplierOrders.value,
    ...getArray(sessionState.value.supplierOrders),
    ...getArray(sessionState.value.supplier_orders),
    ...getArray(sessionState.value.supplier_todo_orders),
    ...getArray(sessionState.value.supplierTodoOrders)
  ]
  const seen = new Set()
  return rows
    .map(supplierOrderToItem)
    .filter(Boolean)
    .filter((item) => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    })
})
const acceptedSupplierOrders = computed(() => supplierWorkbenchItems.value.filter((item) => ['accepted', 'order_accepted', 'exception_reported'].includes(compactText(item.status).toLowerCase())))
const totalTodoCount = computed(() => {
  const keys = new Set()
  const workbenchKeys = supplierWorkbenchItems.value.map((item) => supplierTodoKey(item)).filter(Boolean)
  roleQueueItems.value.forEach((item) => {
    const key = queueItemKey(item)
    if (workbenchKeys.some((workbenchKey) => key && (key.includes(workbenchKey) || workbenchKey.includes(key)))) return
    if (key) keys.add(key)
  })
  workbenchKeys.forEach((key) => keys.add(key))
  if (keys.size) return keys.size
  return Number(roleQueueSummary.value?.pendingCount || 0)
})
const todoSummaryTitle = computed(() => {
  if (loading.value) return '供应商数据同步中'
  return totalTodoCount.value > 0 ? `${totalTodoCount.value} 项待办` : '当前没有待处理事项'
})
const todoSummarySubtitle = computed(() => roleQueueSummary.value?.label || '供应商')
const todoSummaryChips = computed(() => {
  if (roleQueueItems.value.length) {
    return roleQueueItems.value.slice(0, 3).map((item) => ({ title: [item.title, item.subtitle].filter(Boolean).join(' · ') }))
  }
  return supplierWorkbenchItems.value.slice(0, 3).map((item) => ({ title: `${item.statusLabel} · ${item.orderNo}` }))
})
const workbenchPanelTitle = computed(() => {
  if (loading.value) return '正在同步供应商数据'
  return totalTodoCount.value > 0 ? `${totalTodoCount.value}个供应商事项待处理` : '当前没有待处理供应商事项'
})
const workbenchPanelSubtitle = computed(() => loading.value ? '请稍候' : `共 ${supplierWorkbenchItems.value.reduce((sum, item) => sum + item.detailRows.length, 0)} 条料单明细`)
const newChatOrderSummary = computed(() => {
  const count = supplierWorkbenchItems.value.length
  if (!count) return '暂无待处理供应商订单'
  const firstItem = supplierWorkbenchItems.value[0]
  return `${count}项 · ${firstItem.statusLabel || '待处理'} · ${firstItem.canReplyAcceptance ? '只确认是否接单' : '请打开工作台处理'}`
})
const introTitle = computed(() => currentMode.value === 'resident' ? '供应商待办事项' : '供应商工作台')
const introDesc = computed(() => (
  currentMode.value === 'resident'
    ? '供应商报价、接单确认、发货和异常反馈按订单隔离。'
    : '待确认订单会自动加载；报价、接单和发货处理在待办工作台完成。'
))
const entryBadgeText = computed(() => {
  const profile = getRecord(userInfo.value) || {}
  const supplierName = compactText(profile.partnerName || profile.partner_name || profile.supplierName || profile.supplier_name)
  const actor = compactText(profile.nickName || profile.nick_name || profile.userName || profile.username)
  return `ERP 供应商入口 · ${supplierName || actor || '当前供应商'}`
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
function normalizeTodoKey(value) { return compactText(value).replace(/\s+/g, '').toLowerCase() }
function first(source, keys, fallback = '') {
  for (const key of keys) {
    const value = source?.[key]
    if (text(value)) return text(value)
  }
  return fallback
}
function firstFromRecords(records = [], keys = [], fallback = '') {
  for (const record of records) {
    const source = getRecord(record)
    if (!source) continue
    for (const key of keys) {
      const value = source[key]
      if (text(value)) return text(value)
    }
  }
  return fallback
}
function numberText(value, fallback = '-') {
  if (value === undefined || value === null || value === '') return fallback
  const number = Number(value)
  if (!Number.isFinite(number)) return String(value)
  return Number.isInteger(number) ? String(number) : number.toFixed(2).replace(/\.?0+$/, '')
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
function normalizeMessageWidgets(message = {}) {
  const widgets = getArray(message.widgets || message.messageWidgets || message.message_widgets || message.dataWidgets || message.data_widgets)
  const artifact = getRecord(message.uiArtifact || message.ui_artifact)
  return [...widgets, ...(artifact ? [artifactToWidget(artifact)] : [])].map(normalizeWidget).filter(Boolean)
}
function artifactToWidget(artifact = {}) {
  const rows = getArray(artifact.items || artifact.rows)
  return {
    ...artifact,
    type: artifact.type || 'supplier-artifact',
    title: artifact.title || artifact.name || '供应商业务卡片',
    message: artifact.message || artifact.description || '',
    rows,
    columns: artifact.columns
  }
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
  rows.forEach((row) => Object.keys(row || {}).forEach((key) => {
    if (!keys.includes(key)) keys.push(key)
  }))
  const preferred = ['orderNo', 'purchaseOrderNo', 'sourceNo', 'materialNo', 'materialName', 'partName', 'specification', 'quantity', 'weight', 'unitPrice', 'quotePrice', 'totalPrice', 'deliveryDate', 'statusLabel', 'status']
  return [...preferred.filter((key) => keys.includes(key)), ...keys.filter((key) => !preferred.includes(key))]
    .slice(0, 8)
    .map((key) => ({ key, label: smartColumnLabel(key) }))
}
function smartColumnLabel(key) {
  const labels = {
    orderNo: '订单号',
    order_no: '订单号',
    purchaseOrderNo: '采购单',
    purchase_order_no: '采购单',
    requestNo: '申请单',
    request_no: '申请单',
    sourceNo: '来源单号',
    source_no: '来源单号',
    supplierName: '供应商',
    supplier_name: '供应商',
    materialNo: '物料号',
    material_no: '物料号',
    materialName: '物料',
    material_name: '物料',
    partName: '零件',
    part_name: '零件',
    name: '名称',
    specification: '规格',
    spec: '规格',
    quantity: '数量',
    qty: '数量',
    weight: '重量',
    unitPrice: '单价',
    unit_price: '单价',
    quotePrice: '报价',
    quote_price: '报价',
    totalPrice: '总价',
    total_price: '总价',
    deliveryDate: '交期',
    delivery_date: '交期',
    statusLabel: '状态',
    status_label: '状态',
    status: '状态',
    message: '返回信息',
    success: '结果'
  }
  return labels[key] || key
}
function normalizeMessage(message = {}, fallbackRole = 'assistant') {
  return {
    id: message.id || message.message_id || '',
    role: String(message.role || message.senderRole || message.sender_role || fallbackRole),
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
  supplierOrders.value = [
    ...getArray(state.supplier_orders),
    ...getArray(state.supplierOrders),
    ...getArray(data.supplier_orders),
    ...getArray(data.supplierOrders)
  ].filter(Boolean)
  scrollBottom()
}
function messageHasDisplayContent(message = {}) {
  return Boolean(message.content || getArray(message.widgets).length || getArray(message.uiActions).length || message.interaction)
}
function isUserMessage(message = {}) {
  const role = String(message.role || '').toLowerCase()
  return role.includes('user') || role.includes('supplier') || role.includes('vendor')
}
function orderPayload(order = {}) {
  return getRecord(order.payload) || getRecord(order.erpPayload) || getRecord(order.erp_payload) || {}
}
function parentOrder(order = {}) {
  return getRecord(order.order) || getRecord(order.purchaseOrder) || getRecord(order.purchase_order) || {}
}
function orderDetailRows(order = {}) {
  const payload = orderPayload(order)
  const sourceOrder = parentOrder(order)
  return [
    ...getArray(order.details),
    ...getArray(order.detailRows),
    ...getArray(order.detail_rows),
    ...getArray(payload.details),
    ...getArray(payload.detailRows),
    ...getArray(sourceOrder.details)
  ].map(normalizeOrderDetail).filter(Boolean)
}
function normalizeOrderDetail(detail = {}) {
  const record = getRecord(detail)
  if (!record) return null
  return {
    raw: record,
    materialNo: first(record, ['materialNo', 'material_no', 'partNo', 'part_no', 'itemCode', 'item_code'], '-'),
    materialName: first(record, ['materialName', 'material_name', 'partName', 'part_name', 'itemName', 'item_name', 'name'], '-'),
    specification: first(record, ['specification', 'spec', 'model', 'materialMark', 'material_mark'], '-'),
    quantity: numberText(record.quantity ?? record.qty ?? record.orderQuantity ?? record.order_quantity),
    weight: numberText(record.weight ?? record.splitWeight ?? record.split_weight, '-')
  }
}
function orderRequiresPrice(order = {}) {
  const payload = orderPayload(order)
  return payload.requiresPrice !== false && payload.requires_price !== false
}
function supplierOrderStatusLabel(status) {
  const map = {
    inquiry_sent: '待报价',
    quote_draft_from_file: '报价待确认',
    quote_submitted: '已报价',
    order_created: '待接单',
    awarded: '待接单',
    order_accepted: '已接单',
    accepted: '已接单',
    exception_reported: '异常已上报',
    order_rejected: '已拒单',
    rejected: '已拒单',
    timeout_pending_backend_decision: '超时待处理',
    queued: '排队中',
    closed: '已关闭',
    submitted_to_erp: '已提交ERP',
    expired: '已过期',
    published: '待确认'
  }
  return map[status] || status || '待处理'
}
function supplierOrderTone(status, requiresPrice) {
  const value = compactText(status).toLowerCase()
  if (['order_accepted', 'accepted', 'submitted_to_erp'].includes(value)) return 'success'
  if (['order_rejected', 'rejected', 'closed', 'expired'].includes(value)) return 'done'
  if (requiresPrice || value.includes('quote') || value.includes('inquiry')) return 'active'
  return 'accepting'
}
function supplierCanReplyAcceptance(status, requiresPrice) {
  const value = compactText(status).toLowerCase()
  return !requiresPrice && ['published', 'order_created', 'awarded', 'awaiting_supplier_acceptance', 'pending_accept', 'pending_acceptance', 'queued', ''].includes(value)
}
function supplierOrderToItem(order = {}) {
  const payload = orderPayload(order)
  const sourceOrder = parentOrder(order)
  const records = [order, payload, sourceOrder]
  const orderNo = firstFromRecords(records, ['orderNo', 'order_no', 'purchaseOrderNo', 'purchase_order_no', 'erpOrderNo', 'erp_order_no', 'requestNo', 'request_no', 'sourceNo', 'source_no', 'externalInquiryId', 'external_inquiry_id'], '当前订单')
  const id = compactText(firstFromRecords(records, ['id', 'dispatchId', 'dispatch_id', 'orderSupplierId', 'order_supplier_id'], orderNo))
  if (!id) return null
  const status = firstFromRecords(records, ['status', 'statusCode', 'status_code'], '')
  const requiresPrice = orderRequiresPrice(order)
  const details = orderDetailRows(order)
  const quantityTotal = details.reduce((sum, detail) => {
    const value = Number(detail.raw.quantity ?? detail.raw.qty ?? detail.raw.orderQuantity ?? detail.raw.order_quantity ?? 0)
    return Number.isFinite(value) ? sum + value : sum
  }, 0)
  const weightTotal = details.reduce((sum, detail) => {
    const value = Number(detail.raw.weight ?? detail.raw.splitWeight ?? detail.raw.split_weight ?? 0)
    return Number.isFinite(value) ? sum + value : sum
  }, 0)
  const supplierName = firstFromRecords(records, ['supplierName', 'supplier_name', 'partnerName', 'partner_name'], compactText(userInfo.value?.partnerName || userInfo.value?.partner_name || '当前供应商'))
  const requestNo = firstFromRecords(records, ['requestNo', 'request_no', 'sourceNo', 'source_no', 'externalRequestId', 'external_request_id'], '-')
  const dueAt = firstFromRecords(records, ['deliveryDueAt', 'delivery_due_at', 'deliveryDate', 'delivery_date', 'expectedDate', 'expected_date'], '-')
  const publishAt = firstFromRecords(records, ['publishedAt', 'published_at', 'createdAt', 'created_at', 'createTime', 'create_time'], '-')
  const statusLabel = supplierOrderStatusLabel(status)
  const tone = supplierOrderTone(status, requiresPrice)
  const replyDeliveryLabel = formatDateText(dueAt, true)
  const title = requiresPrice ? '询价报价' : '正式接单确认'
  const quantityTotalLabel = numberText(quantityTotal, '0')
  const weightTotalLabel = weightTotal > 0 ? numberText(weightTotal, '') : ''
  const summaryLabel = [`共 ${details.length} 条`, `数量 ${quantityTotalLabel}`, weightTotalLabel ? `重量 ${weightTotalLabel}` : ''].filter(Boolean).join('，')
  return {
    id,
    raw: order,
    kicker: title,
    orderNo,
    desc: requiresPrice ? 'ERP 已发出询价，请核对料单明细后提交报价。' : 'ERP 已选中当前供应商，请核对料单明细和订单交期后确认是否接单。',
    tags: [requiresPrice ? '询价' : '采购订单', requiresPrice ? '待供应商报价' : 'ERP 已带价', `优先级 ${firstFromRecords(records, ['priority', 'priorityLevel', 'priority_level'], '1')}`],
    status,
    statusLabel,
    tone,
    canReplyAcceptance: supplierCanReplyAcceptance(status, requiresPrice),
    replyDeliveryDate: dueAt,
    replyDeliveryLabel,
    detailRows: details,
    quantityTotalLabel,
    weightTotalLabel,
    summaryLabel,
    newChatMeta: [
      `发布时间 ${formatDateText(publishAt, true)}`,
      requiresPrice ? 'purchase' : 'purchase',
      `${details.length || firstFromRecords(records, ['detailCount', 'detail_count'], 0)} 条明细`,
      supplierName || ''
    ].filter(Boolean).join('  '),
    actionLabel: requiresPrice ? '整理报价' : ['order_accepted', 'accepted'].includes(status) ? '反馈进度' : '核对后接单',
    prompt: requiresPrice
      ? `请帮我查看${orderNo}的询价明细，并整理报价和预计交期。`
      : `请帮我查看${orderNo}的接单确认要求，我需要核对料单后确认是否接单。`,
    metrics: [
      { label: '当前供应商', value: supplierName || '-', icon: 'shop' },
      { label: '来源申请', value: requestNo, icon: 'list' },
      { label: '订单交期', value: formatDateText(dueAt), icon: 'calendar', primary: true },
      { label: '明细数', value: `${details.length || firstFromRecords(records, ['detailCount', 'detail_count'], 0)} 条`, icon: 'compose' },
      { label: '候选范围', value: firstFromRecords(records, ['candidateLabel', 'candidate_label', 'supplierScopeLabel', 'supplier_scope_label'], supplierName ? '1 家供应商' : '-'), icon: 'contact' },
      { label: '发布时间', value: formatDateText(publishAt, true), icon: 'calendar' }
    ]
  }
}
function formatDateText(value, withTime = false) {
  if (!value || value === '-') return '-'
  const textValue = String(value).replace('T', ' ')
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return withTime ? textValue.slice(0, 16) : textValue.slice(0, 10)
  const pad = (current) => String(current).padStart(2, '0')
  const base = `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`
  return withTime ? `${base} ${pad(date.getHours())}:${pad(date.getMinutes())}` : base
}
function fillQueuePrompt(item = {}) {
  const title = compactText(item.title || item.kind || '当前供应商待办')
  const subtitle = compactText(item.subtitle || item.statusLabel || item.status)
  inputText.value = subtitle ? `请帮我跟进${title}：${subtitle}` : `请帮我跟进${title}`
  scrollBottom()
}
function fillActionPrompt(item = {}) {
  inputText.value = item.prompt || ''
  scrollBottom()
}
function handleInput(event = {}) {
  inputText.value = event.detail?.value ?? event.target?.value ?? ''
}
function supplierReplyRemark(item = {}) {
  return supplierReplyRemarks.value[item.id] || ''
}
function handleSupplierReplyRemarkInput(item = {}, event = {}) {
  if (!item.id) return
  supplierReplyRemarks.value = {
    ...supplierReplyRemarks.value,
    [item.id]: event.detail?.value ?? event.target?.value ?? ''
  }
}
function fillSupplierOrderPrompt(item = {}) {
  inputText.value = item.prompt || `请帮我查看${item.orderNo || '当前订单'}。`
  closeDetailPopup()
  scrollBottom()
}
function openSupplierNewSessionPicker() {
  if (!acceptedSupplierOrders.value.length) {
    toast.showToast('当前没有可绑定的已接受订单，暂时不能新建供应商咨询会话')
    return
  }
  orderPickerPopup.value?.open('center')
}
function closeOrderPicker() {
  orderPickerPopup.value?.close()
}
function handleNewChatOrderAction(item = {}) {
  if (item.canReplyAcceptance) {
    acceptSupplierOrder(item)
    return
  }
  openSupplierOrderDetail(item)
}
async function startSupplierExceptionSession(item = {}) {
  if (!item.id || workflowSubmitting.value) return
  workflowSubmitting.value = true
  try {
    const orderLabel = item.orderNo || '当前订单'
    const content = `订单 ${orderLabel} 存在异常，需要咨询处理。`
    const res = await supplierResidentAiConversationApi.createSupplierExceptionSession(item.id, `异常咨询 ${orderLabel}`)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '异常咨询会话创建失败')
      return
    }
    const nextSessionId = res.data?.session_id || res.data?.sessionId || res.data?.id
    if (!nextSessionId) {
      toast.showErrorToast('异常咨询会话创建失败')
      return
    }
    closeOrderPicker()
    currentMode.value = 'chat'
    sessionId.value = nextSessionId
    upsertLocalSession({
      sessionId: nextSessionId,
      title: res.data?.title || `异常咨询 ${orderLabel}`,
      updatedAt: res.data?.updated_at || res.data?.updatedAt || new Date().toISOString()
    })
    applySession(res)
    inputText.value = content
    await sendMessage()
  } finally {
    workflowSubmitting.value = false
  }
}
async function submitSupplierOrderReply(item = {}, accepted) {
  if (!item.id || busy.value) return
  const remark = supplierReplyRemark(item).trim()
  if (!accepted && !remark) {
    toast.showToast('请输入拒单原因')
    return
  }
  const confirmed = await new Promise((resolve) => {
    uni.showModal({
      title: accepted ? '确认接单' : '确认拒单',
      content: accepted ? `确认接收订单 ${item.orderNo} 吗？` : `确认拒绝订单 ${item.orderNo} 吗？`,
      success: (res) => resolve(Boolean(res.confirm)),
      fail: () => resolve(false)
    })
  })
  if (!confirmed) return
  workflowSubmitting.value = true
  try {
    const res = await supplierResidentAiConversationApi.replySupplierOrder(item.id, {
      accepted,
      remark,
      deliveryDate: item.replyDeliveryDate && item.replyDeliveryDate !== '-' ? item.replyDeliveryDate : undefined
    })
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '提交接单回复失败')
      return
    }
    toast.showSuccessToast(accepted ? '已确认接单' : '已拒单')
    supplierReplyRemarks.value = { ...supplierReplyRemarks.value, [item.id]: '' }
    await loadResidentSession()
  } finally {
    workflowSubmitting.value = false
  }
}
function acceptSupplierOrder(item = {}) {
  submitSupplierOrderReply(item, true)
}
function rejectSupplierOrder(item = {}) {
  submitSupplierOrderReply(item, false)
}
function openSupplierOrderDetail(item = {}) {
  popupSourceItem.value = item
  popupTitle.value = item.orderNo || '订单明细'
  popupSubtitle.value = `${item.kicker || '供应商待办'} · ${item.statusLabel || '待处理'}`
  popupDetailRows.value = getArray(item.detailRows)
  popupRows.value = [
    { title: '当前供应商', subtitle: item.metrics?.[0]?.value || '-' },
    { title: '来源申请', subtitle: item.metrics?.[1]?.value || '-' },
    { title: '订单交期', subtitle: item.metrics?.[2]?.value || '-' },
    { title: '当前状态', subtitle: item.statusLabel || '-' }
  ]
  popupActions.value = []
  detailPopup.value?.open('bottom')
}
function closeDetailPopup() {
  detailPopup.value?.close()
}
function runPopupAction(action = {}) {
  if (typeof action.run === 'function') action.run()
}
function toggleSupplierWorkbench() {
  supplierWorkbenchOpen.value = !supplierWorkbenchOpen.value
}
function openSessionDrawer() {
  sessionDrawer.value?.open('left')
}
function closeSessionDrawer() {
  sessionDrawer.value?.close()
}
async function openResidentSession() {
  closeSessionDrawer()
  currentMode.value = 'resident'
  sessionId.value = residentSessionId.value
  await loadResidentSession()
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
function queueItemKey(item = {}) {
  const title = compactText(item.title)
  const orderNo = title.match(/[A-Z]{1,8}\d{6,}/i)?.[0] || ''
  return normalizeTodoKey(item.orderNo || item.order_no || item.businessNo || item.business_no || orderNo || title || item.id)
}
function supplierTodoKey(item = {}) {
  return normalizeTodoKey(item.orderNo || item.requestNo || item.sourceNo || item.id || item.title)
}
function messageWidgetsToRender(message) { return getArray(message.widgets).filter(Boolean) }
function widgetTypeClass(widget) {
  const type = compactText(widget?.type).replace(/[^A-Za-z0-9_-]+/g, '-')
  return type ? `widget-type-${type}` : 'widget-type-default'
}
function widgetTitle(widget) { return compactText(widget?.title || widget?.name) || '供应商业务卡片' }
function widgetSubtitle(widget) { return compactText(widget?.subtitle || widget?.description) }
function widgetMessage(widget) { return compactText(widget?.message || widget?.summary) }
function widgetBadges(widget) { return getArray(widget?.badges).map((item) => compactText(item)).filter(Boolean) }
function widgetStats(widget) { return getArray(widget?.stats).filter((stat) => getRecord(stat)) }
function widgetStatLabel(stat) { return compactText(stat?.label || stat?.name || stat?.key) }
function widgetStatValue(stat) {
  const value = stat?.value ?? stat?.count ?? stat?.total
  return value === null || value === undefined || value === '' ? '-' : String(value)
}
function widgetSections(widget) { return getArray(widget?.sections).filter((section) => getRecord(section)) }
function widgetRows(section) { return getArray(section?.rows).map((row) => getRecord(row)).filter(Boolean) }
function widgetColumns(section) { return normalizeWidgetColumns(section?.columns, widgetRows(section)) }
function widgetSectionTitle(section) { return compactText(section?.title || section?.name) || '明细' }
function widgetSectionMeta(section) {
  const rows = widgetRows(section)
  const total = section?.total ?? rows.length
  const unit = compactText(section?.unit) || '项'
  if (section?.truncated) return `显示前 ${rows.length} / ${total} ${unit}`
  if (Number(total) > rows.length) return `共 ${total} ${unit}`
  return `${rows.length} ${unit}`
}
function widgetEmptyText(section) { return compactText(section?.emptyText || section?.empty_text) || '暂无数据' }
function widgetTableStyle(section) { return { width: `${Math.max(widgetColumns(section).length, 4) * 176}rpx` } }
function widgetRowStyle(section) { return { gridTemplateColumns: `repeat(${Math.max(widgetColumns(section).length || 1, 1)}, minmax(0, 1fr))` } }
function uiActionLabel(action) { return compactText(action?.title || action?.label || action?.actionType || action?.action_type) || '待处理动作' }
function uiActionDescription(action) { return compactText(action?.description || action?.desc || action?.prompt) }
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
function shouldShowInteractionCard(message) { return Boolean(message?.interaction) }
function interactionTitle(interaction) { return compactText(interaction?.title || interaction?.name) || '需要确认' }
function interactionMessage(interaction) { return compactText(interaction?.message || interaction?.description) }
function interactionRisk(interaction) { return compactText(interaction?.riskLevel || interaction?.risk_level || 'low').toLowerCase() }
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
  return normalizeWidgetColumns(interaction?.tableColumns || interaction?.table_columns, interactionPreviewRows(interaction)).slice(0, 6)
}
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
  return Object.keys(values)
    .filter((key) => !['idempotencyKey', 'idempotency_key'].includes(key))
    .slice(0, 4)
    .map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
}
function canSubmitInteraction() { return false }
function interactionSubmitLabel(interaction) { return compactText(interaction?.submitLabel || interaction?.submit_label) || '提交' }
function submitInteraction() { toast.showErrorToast('该操作请在 ERP 或对应业务页面处理') }
function scrollBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'message-bottom'
    })
  })
}
function loadLocalSessions() {
  localSessions.value = getArray(uni.getStorageSync(STORAGE_KEY)).filter((item) => item?.sessionId)
}
function saveLocalSessions() {
  uni.setStorageSync(STORAGE_KEY, localSessions.value.slice(0, 30))
}
function upsertLocalSession(session = {}) {
  const id = compactText(session.sessionId || session.session_id || session.id)
  if (!id) return
  const next = {
    sessionId: id,
    title: session.title || '供应商对话',
    updatedAt: session.updatedAt || session.updated_at || new Date().toISOString()
  }
  localSessions.value = [next, ...localSessions.value.filter((item) => item.sessionId !== id)].slice(0, 30)
  saveLocalSessions()
}
function dateGroup(value) {
  const date = new Date(value || 0)
  if (Number.isNaN(date.getTime())) return '更早'
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
  const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()
  const diff = Math.round((start - target) / 86400000)
  if (diff <= 0) return '今天'
  if (diff === 1) return '昨天'
  if (diff <= 7) return '近七天'
  return '更早'
}
function formatRelativeTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 16)
  const pad = (current) => String(current).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
async function loadResidentSession() {
  loading.value = true
  try {
    const [res, queueRes] = await Promise.all([
      supplierResidentAiConversationApi.getResidentSession(),
      supplierResidentAiConversationApi.getRoleQueueSummary()
    ])
    roleQueueSummary.value = queueRes.code === API_CODE_SUCCESS ? queueRes.data : null
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载供应商 AI 对话失败')
      return
    }
    residentSessionId.value = res.data?.session_id || res.data?.sessionId || residentSessionId.value
    if (currentMode.value === 'resident') sessionId.value = residentSessionId.value
    applySession(res)
  } finally {
    loading.value = false
  }
}
async function refreshResidentTodo() {
  currentMode.value = 'resident'
  await loadResidentSession()
}
async function refreshCurrentSessionMessages() {
  if (!sessionId.value) return false
  const res = await supplierResidentAiConversationApi.getSession(sessionId.value)
  if (res.code !== API_CODE_SUCCESS) return false
  applySession(res)
  return true
}
async function startNewChat() {
  closeSessionDrawer()
  inputText.value = ''
  const previousMode = currentMode.value
  currentMode.value = 'newChat'
  await loadResidentSession()
  if (!residentSessionId.value) {
    currentMode.value = previousMode
    return
  }
  sessionId.value = residentSessionId.value
  scrollBottom()
}
async function openHistorySession(item = {}) {
  closeSessionDrawer()
  if (!item.sessionId) return
  loading.value = true
  try {
    const res = await supplierResidentAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载会话失败')
      return
    }
    currentMode.value = 'chat'
    sessionId.value = item.sessionId
    upsertLocalSession({ ...item, updatedAt: new Date().toISOString() })
    applySession(res)
  } finally {
    loading.value = false
  }
}
function deleteHistorySession(item = {}) {
  uni.showModal({
    title: '删除会话',
    content: `确认删除“${item.title || '供应商对话'}”？`,
    success: async (res) => {
      if (!res.confirm) return
      if (item.sessionId) await supplierResidentAiConversationApi.deleteSession(item.sessionId)
      localSessions.value = localSessions.value.filter((session) => session.sessionId !== item.sessionId)
      saveLocalSessions()
      if (sessionId.value === item.sessionId) {
        sessionId.value = ''
        messages.value = []
      }
    }
  })
}
async function ensureCurrentSession() {
  if (currentMode.value === 'resident' || currentMode.value === 'newChat') {
    if (!residentSessionId.value) await loadResidentSession()
    sessionId.value = residentSessionId.value
    return sessionId.value
  }
  if (sessionId.value) return sessionId.value
  await startNewChat()
  return residentSessionId.value || sessionId.value
}
async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  const targetSessionId = await ensureCurrentSession()
  if (!targetSessionId) {
    toast.showErrorToast('供应商 AI 对话未加载完成')
    return
  }
  sending.value = true
  currentMode.value = 'chat'
  sessionId.value = targetSessionId
  messages.value = [...messages.value, { role: 'user', content, createdAt: new Date().toISOString() }]
  inputText.value = ''
  scrollBottom()
  try {
    const res = await supplierResidentAiConversationApi.sendMessage(targetSessionId, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      return
    }
    const state = res.state || res.data?.state || null
    if (state?.messages) {
      applySession({ data: res.data, state })
    } else {
      const refreshed = await refreshCurrentSessionMessages()
      if (!refreshed) {
        const assistantText = res.data?.assistant_message || res.data?.assistantMessage || res.data?.message || ''
        const fallbackMessage = normalizeMessage({
          role: 'assistant',
          content: assistantText,
          createdAt: new Date().toISOString(),
          widgets: res.data?.widgets || [],
          uiActions: res.data?.ui_actions || res.data?.uiActions || [],
          interaction: res.data?.interaction || null
        })
        if (messageHasDisplayContent(fallbackMessage)) messages.value = [...messages.value, fallbackMessage]
      }
    }
    if (currentMode.value === 'chat') upsertLocalSession({ sessionId: targetSessionId, title: '供应商对话', updatedAt: new Date().toISOString() })
    scrollBottom()
  } finally {
    sending.value = false
  }
}
async function initPage() {
  const ok = await authGuard([
    'ai:procurementConversation:supplier',
    'supplier:aiConversation:list',
    'supplier:purchaseOrder:list',
    'supplier:delivery:list',
    'supplier:deliveryException:list'
  ], ['supplier'])
  if (!ok) return
  userInfo.value = uni.getStorageSync(STORAGE_KEY_USER_INFO) || {}
  loadLocalSessions()
  initialized.value = true
  currentMode.value = 'resident'
  await loadResidentSession()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value && (currentMode.value === 'resident' || currentMode.value === 'newChat')) loadResidentSession()
})
</script>

<style scoped>
.page { height:calc(100vh - var(--window-top)); min-height:0; background:linear-gradient(180deg,#ffffff 0%,#f7f9fc 100%); display:flex; flex-direction:column; overflow:hidden; }
.chat-head { flex:0 0 auto; gap:12rpx; padding:20rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:900; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.icon-btn { width:64rpx; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { width:58rpx; height:58rpx; min-height:58rpx; margin-left:-6rpx; border-radius:14rpx; background:transparent; }
.message-scroll { flex:1 1 0; height:0; min-height:0; box-sizing:border-box; }
.message-content-inner { width:100%; min-height:100%; max-width:980rpx; margin:0 auto; padding:32rpx 0 22rpx; box-sizing:border-box; overflow:hidden; }
.intro-panel,.workbench-panel { min-width:0; margin:0 28rpx 24rpx; box-sizing:border-box; overflow:hidden; }
.entry-badge { display:block; width:max-content; max-width:100%; margin-bottom:8rpx; padding:5rpx 16rpx; border-radius:999rpx; background:#dcfce7; border:1rpx solid #86efac; color:#047857; font-size:21rpx; font-weight:800; box-sizing:border-box; }
.intro-title { display:block; font-size:42rpx; line-height:1.22; font-weight:900; color:#0f172a; }
.intro-desc { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.45; color:#475569; }
.todo-summary-card { margin-top:22rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-shadow:0 16rpx 40rpx rgba(15,23,42,.05); }
.todo-summary-card > view { flex:1; min-width:0; }
.todo-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.todo-chip-list { margin-top:12rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.todo-chip-list text { max-width:100%; padding:6rpx 12rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.todo-refresh,.workbench-refresh { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.todo-refresh text { color:#334155; font-size:22rpx; }
.workbench-entry-card { margin-top:18rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-shadow:0 16rpx 40rpx rgba(15,23,42,.05); }
.workbench-entry-card > view { flex:1; min-width:0; }
.workbench-entry-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.workbench-entry-desc { display:block; margin-top:6rpx; color:#475569; font-size:22rpx; line-height:1.4; }
.workbench-entry-btn { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #93c5fd; border-radius:12rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.workbench-entry-btn text { color:#1d4ed8; font-size:22rpx; font-weight:800; }
.workbench-entry-btn.active { background:#dbeafe; border-color:#60a5fa; }
.workbench-entry-btn[disabled] { opacity:.7; }
.new-chat-workbench { min-width:0; margin:0 28rpx 24rpx; box-sizing:border-box; overflow:hidden; }
.new-chat-order-head { display:flex; flex-direction:column; gap:16rpx; margin-bottom:16rpx; }
.new-chat-section-title { display:block; color:#0f172a; font-size:27rpx; line-height:1.35; font-weight:900; }
.new-chat-section-desc { display:block; margin-top:6rpx; color:#475569; font-size:22rpx; line-height:1.45; }
.new-chat-actions { display:flex; flex-wrap:wrap; gap:10rpx; justify-content:flex-start; }
.new-chat-action { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 16rpx; border-radius:12rpx; font-size:22rpx; font-weight:900; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.new-chat-action.secondary { border:1rpx solid #dbe4ef; background:#fff; color:#334155; }
.new-chat-action.primary { border:0; background:#2f6f5f; color:#fff; }
.new-chat-action[disabled] { opacity:.7; }
.new-chat-order-group { min-width:0; overflow:hidden; }
.new-chat-group-head { display:flex; align-items:center; justify-content:space-between; gap:14rpx; margin-bottom:10rpx; }
.new-chat-group-head text:first-child { flex:0 0 auto; color:#0f172a; font-size:24rpx; font-weight:900; }
.new-chat-group-head text:last-child { flex:1; min-width:0; color:#64748b; font-size:21rpx; text-align:right; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.new-chat-order-row { width:100%; min-width:0; margin-bottom:12rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); display:flex; align-items:center; gap:14rpx; box-sizing:border-box; overflow:hidden; }
.new-chat-order-icon { flex:0 0 auto; width:56rpx; height:56rpx; border-radius:10rpx; background:#eefbf7; border:1rpx solid #b7e4d7; display:flex; align-items:center; justify-content:center; }
.new-chat-order-main { flex:1; min-width:0; }
.new-chat-order-title { display:flex; align-items:center; gap:10rpx; min-width:0; }
.new-chat-order-title text:first-child { min-width:0; color:#0f172a; font-size:27rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.new-chat-order-title text:last-child { flex:0 0 auto; padding:3rpx 10rpx; border:1rpx solid #99f6e4; border-radius:999rpx; color:#0f766e; background:#f0fdfa; font-size:19rpx; font-weight:900; }
.new-chat-order-meta { display:block; margin-top:8rpx; color:#475569; font-size:21rpx; line-height:1.4; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.new-chat-confirm { flex:0 0 auto; height:62rpx; min-height:62rpx; max-width:190rpx; margin:0; padding:0 18rpx; border:0; border-radius:10rpx; background:#2f6f5f; color:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.new-chat-confirm text { color:#fff; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.new-chat-confirm[disabled] { background:#e5e7eb; opacity:1; }
.new-chat-empty { padding:26rpx 20rpx; border:1rpx dashed #d7e1ee; border-radius:10rpx; background:#fff; text-align:center; }
.new-chat-empty text { color:#64748b; font-size:23rpx; }
.new-chat-risk-note { display:block; margin-top:22rpx; color:#94a3b8; font-size:21rpx; text-align:center; }
.workbench-panel { width:auto; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; box-shadow:0 18rpx 44rpx rgba(15,23,42,.06); }
.workbench-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.supplier-todo-head-main { flex:1; min-width:0; display:flex; align-items:flex-start; gap:14rpx; }
.workbench-head-icon { flex:0 0 auto; width:42rpx; height:42rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.workbench-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.workbench-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.supplier-empty-box { margin-top:16rpx; padding:18rpx 20rpx; border:1rpx dashed #d7e1ee; border-radius:10rpx; background:#fff; }
.supplier-empty-box text { color:#64748b; font-size:22rpx; line-height:1.45; }
.queue-mini-list,.workbench-list { margin-top:14rpx; display:grid; gap:14rpx; }
.queue-mini-item { padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:12rpx; }
.queue-mini-item > view { flex:1; min-width:0; }
.queue-mini-item text:first-child { display:block; color:#0f172a; font-size:23rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.queue-mini-item text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; }
.supplier-order-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; overflow:hidden; }
.supplier-order-card.active { border-color:#bfdbfe; background:#f8fbff; }
.supplier-order-card.accepting { border-color:#99f6e4; background:#f8fffd; }
.supplier-order-card.success { border-color:#bbf7d0; background:#f8fff9; }
.supplier-order-head { display:flex; flex-direction:column; align-items:stretch; gap:14rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; }
.supplier-order-head > view:first-child { flex:1; min-width:0; }
.supplier-order-kicker { display:block; color:#0f766e; font-size:22rpx; font-weight:900; }
.supplier-order-no { display:block; margin-top:8rpx; color:#0f172a; font-size:34rpx; line-height:1.22; font-weight:900; word-break:break-all; }
.supplier-order-desc { display:block; margin-top:8rpx; color:#475569; font-size:22rpx; line-height:1.4; }
.supplier-tag-list { margin-top:10rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.supplier-tag-list text { padding:5rpx 12rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#f8fafc; color:#475569; font-size:19rpx; font-weight:800; }
.supplier-status-box { width:100%; min-height:78rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:row; align-items:center; justify-content:space-between; gap:16rpx; }
.supplier-status-box text:first-child { color:#64748b; font-size:20rpx; }
.supplier-status-box text:last-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.supplier-metric-grid { width:100%; min-width:0; margin-top:14rpx; display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:10rpx; }
.supplier-metric-grid > view { min-width:0; min-height:96rpx; padding:12rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.supplier-metric-grid > view.primary { border-color:#94a3b8; background:#f8fffd; }
.metric-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#fff; display:flex; align-items:center; justify-content:center; }
.supplier-metric-grid > view > view:last-child { flex:1; min-width:0; }
.supplier-metric-grid text:first-child { display:block; color:#64748b; font-size:19rpx; }
.supplier-metric-grid text:last-child { display:block; margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; line-height:1.25; word-break:break-word; }
.supplier-detail-block { width:100%; min-width:0; margin-top:14rpx; padding-top:14rpx; border-top:1rpx solid #e2e8f0; overflow:hidden; }
.supplier-detail-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; margin-bottom:10rpx; }
.supplier-detail-head > view { flex:1; min-width:0; }
.supplier-detail-head text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.supplier-detail-head text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; }
.supplier-table-y-scroll { width:100%; max-height:430rpx; min-height:0; overflow:hidden; border-radius:10rpx; }
.supplier-table-scroll { width:100%; min-width:0; overflow:hidden; }
.supplier-table { width:700rpx; max-width:none; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; }
.supplier-row { display:grid; grid-template-columns:54rpx 112rpx 132rpx 166rpx 96rpx 96rpx; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.supplier-row:last-child { border-bottom:0; }
.supplier-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.supplier-row text:last-child { border-right:0; }
.supplier-row-head { background:#f8fafc; }
.supplier-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.supplier-reply-block { width:100%; min-width:0; margin-top:16rpx; padding-top:16rpx; border-top:1rpx solid #e2e8f0; box-sizing:border-box; }
.supplier-reply-head text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.supplier-reply-head text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.4; }
.reply-date-row { min-height:58rpx; margin-top:14rpx; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.reply-date-row text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.reply-date-row text:last-child { color:#475569; font-size:21rpx; text-align:right; word-break:break-word; }
.reply-remark-input { width:100%; min-height:64rpx; margin-top:12rpx; padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; color:#0f172a; font-size:24rpx; line-height:1.4; box-sizing:border-box; }
.reply-actions { justify-content:flex-end; }
.quick-action-grid { margin-top:14rpx; display:grid; grid-template-columns:1fr 1fr; gap:12rpx; }
.quick-action-card { min-width:0; min-height:116rpx; margin:0; padding:16rpx; border:1rpx solid #e2e8f0; border-radius:14rpx; background:#f8fafc; text-align:left; box-sizing:border-box; }
.quick-action-card text { display:block; color:#64748b; font-size:21rpx; line-height:1.35; }
.quick-action-card text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.card-actions { width:100%; min-width:0; margin-top:14rpx; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:10rpx; box-sizing:border-box; }
.plain-action,.primary-action,.accept-action,.reject-action { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border-radius:12rpx; font-size:22rpx; font-weight:900; }
.compact-action { flex:0 0 auto; height:50rpx; min-height:50rpx; padding:0 14rpx; font-size:21rpx; }
.plain-action { border:1rpx solid #dbe4ef; background:#fff; color:#334155; }
.primary-action { border:0; background:#2563eb; color:#fff; }
.accept-action { border:0; background:#0f766e; color:#fff; }
.reject-action { border:1rpx solid #dbe4ef; background:#fff; color:#0f172a; }
.primary-action[disabled],.accept-action[disabled],.reject-action[disabled] { background:#e5e7eb; color:#94a3b8; border-color:#e5e7eb; opacity:1; }
.empty-state { min-height:140rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.message-row { display:flex; align-items:flex-start; margin-bottom:28rpx; padding:0 16rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:64rpx; height:64rpx; margin:0 14rpx; border-radius:50%; background:#94a3b8; display:flex; align-items:center; justify-content:center; }
.is-user .avatar { background:#059669; }
.avatar text { color:#fff; font-size:23rpx; font-weight:900; }
.bubble-wrap { max-width:74%; min-width:0; }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; }
.is-user .message-meta { justify-content:flex-end; }
.message-meta text { font-size:21rpx; color:#64748b; }
.bubble { display:inline-block; max-width:100%; padding:19rpx 23rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.is-user .bubble { background:#059669; }
.message-content { display:block; font-size:27rpx; line-height:1.55; color:#334155; white-space:pre-wrap; word-break:break-word; }
.is-user .message-content { color:#fff; }
.widget-stack { width:100%; margin-top:12rpx; display:grid; gap:12rpx; }
.ai-widget-card,.interaction-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-head { min-width:0; display:flex; align-items:flex-start; gap:10rpx; }
.ai-widget-icon,.ui-action-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.ai-widget-title-wrap,.ui-action-body { flex:1; min-width:0; display:grid; gap:3rpx; }
.ai-widget-title,.ui-action-title,.interaction-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ai-widget-subtitle,.ui-action-desc,.interaction-message { display:block; color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-badges { flex:0 1 auto; min-width:0; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:6rpx; }
.ai-widget-badges text { padding:3rpx 10rpx; border-radius:999rpx; background:#eff6ff; border:1rpx solid #bfdbfe; color:#2563eb; font-size:19rpx; font-weight:800; line-height:1.35; }
.ai-widget-stats { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.ai-widget-stats view { min-width:0; padding:10rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; text-align:center; }
.ai-widget-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ai-widget-stats text:first-child { color:#0f172a; font-size:25rpx; line-height:1.25; font-weight:900; }
.ai-widget-stats text:last-child { margin-top:3rpx; color:#64748b; font-size:19rpx; }
.ai-widget-message { display:block; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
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
.ui-action-list { width:100%; margin-top:12rpx; display:grid; gap:10rpx; }
.ui-action-chip { padding:12rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; display:flex; align-items:flex-start; gap:10rpx; box-sizing:border-box; }
.ui-action-chip.clickable { background:#eff6ff; border-color:#bfdbfe; }
.ui-action-chip.risk-medium,.interaction-card.risk-medium { border-color:#fed7aa; background:#fff7ed; }
.ui-action-chip.risk-high,.interaction-card.risk-high { border-color:#fecaca; background:#fef2f2; }
.interaction-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.interaction-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.interaction-risk { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.risk-medium .interaction-risk { background:#ffedd5; color:#c2410c; }
.risk-high .interaction-risk { background:#fee2e2; color:#b91c1c; }
.interaction-summary { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.interaction-summary view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; border:1rpx solid #e2e8f0; }
.interaction-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.interaction-summary text:first-child { color:#64748b; font-size:19rpx; }
.interaction-summary text:last-child { margin-top:3rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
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
@keyframes typingPulse { 0%,80%,100% { opacity:.35; transform:translateY(0); } 40% { opacity:1; transform:translateY(-5rpx); } }
.bottom-anchor { height:24rpx; }
.input-bar { flex:0 0 auto; display:flex; align-items:flex-end; gap:18rpx; padding:20rpx 26rpx calc(20rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.textbox { flex:1; min-width:0; min-height:40px; max-height:220px; padding:10rpx 16rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; overflow-y:auto; display:flex; flex-direction:column; align-items:stretch; }
.message-input { width:100%; height:24px; min-height:24px; padding:0; border:0; background:transparent; font-size:27rpx; line-height:24px; color:#0f172a; box-sizing:border-box; }
.message-input-placeholder { color:#94a3b8; font-size:27rpx; line-height:24px; }
.send-btn { flex:0 0 auto; width:132rpx; height:40px; min-height:40px; margin:0; padding:0; border:0; border-radius:16rpx; background:#2563eb; color:#fff; font-size:27rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.send-btn[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
.session-drawer { width:560rpx; max-width:82vw; height:100vh; padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
.drawer-head { flex:0 0 auto; display:flex; align-items:center; justify-content:space-between; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.drawer-title { font-size:30rpx; font-weight:900; color:#0f172a; }
.drawer-nav { flex:0 0 auto; padding:18rpx 0; border-bottom:1rpx solid #e2e8f0; }
.drawer-link { width:100%; height:72rpx; min-height:72rpx; margin:0 0 10rpx; padding:0 18rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:flex-start; }
.drawer-link.active { background:#e8eef6; }
.drawer-link text { margin-left:12rpx; font-size:25rpx; font-weight:800; color:#334155; }
.drawer-section { flex:1; height:0; min-height:0; padding-top:18rpx; overflow:hidden; }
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
.order-picker { width:650rpx; max-width:88vw; max-height:72vh; padding:22rpx; border-radius:18rpx; background:#fff; box-shadow:0 28rpx 70rpx rgba(15,23,42,.22); box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.order-picker-head { flex:0 0 auto; display:flex; align-items:flex-start; gap:16rpx; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.order-picker-head > view { flex:1; min-width:0; }
.order-picker-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; }
.order-picker-desc { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.4; }
.order-picker-list { flex:1; min-height:0; max-height:54vh; padding-top:14rpx; box-sizing:border-box; }
.order-picker-option { width:100%; min-width:0; margin:0 0 12rpx; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:12rpx; box-sizing:border-box; text-align:left; overflow:hidden; }
.order-picker-option[disabled] { opacity:.7; }
.order-picker-action { flex:0 0 auto; color:#2f6f5f; font-size:23rpx; font-weight:900; }
.order-picker-empty { display:block; padding:28rpx 8rpx; color:#64748b; font-size:23rpx; line-height:1.45; text-align:center; }
.detail-popup { height:78vh; max-height:78vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.popup-head { flex:0 0 auto; display:flex; align-items:flex-start; gap:16rpx; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.popup-title-wrap { flex:1; min-width:0; }
.popup-title { display:block; color:#0f172a; font-size:29rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.popup-close { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:0; border-radius:50%; background:#f1f5f9; display:flex; align-items:center; justify-content:center; }
.popup-body { flex:1; min-height:0; height:0; overflow:hidden; }
.popup-body-inner { padding:18rpx 0 24rpx; }
.popup-actions { flex:0 0 auto; display:flex; justify-content:flex-end; gap:12rpx; padding-top:14rpx; border-top:1rpx solid #e2e8f0; }
.popup-action { flex:0 0 auto; min-width:150rpx; }
.popup-table-scroll { width:100%; margin-bottom:18rpx; }
.popup-table { width:720rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; }
.popup-table-row { display:grid; grid-template-columns:60rpx minmax(130rpx, .9fr) minmax(150rpx, 1.1fr) minmax(150rpx, 1fr) minmax(90rpx, .75fr) minmax(90rpx, .75fr); border-bottom:1rpx solid #e2e8f0; }
.popup-table-row:last-child { border-bottom:0; }
.popup-table-row.header { background:#f8fafc; }
.popup-table-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:20rpx; line-height:1.4; word-break:break-word; }
.popup-table-row text:last-child { border-right:0; }
.popup-table-row.header text { color:#64748b; font-weight:900; white-space:nowrap; }
.detail-line { padding:14rpx 0; border-bottom:1rpx solid #e2e8f0; }
.detail-line text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.detail-line text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.4; }
.preview-empty { display:block; padding:30rpx 0; color:#94a3b8; font-size:24rpx; text-align:center; }
button::after { border:0; }
</style>
