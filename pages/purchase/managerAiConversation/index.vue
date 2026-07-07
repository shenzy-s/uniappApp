<template>
  <view class="page">
    <workbench-reminder />
    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer"><uni-icons type="bars" size="22" color="#334155" /></button>
      <view class="chat-title-wrap">
        <text class="chat-title">采购主管 AI 对话</text>
        <text class="chat-subtitle">新对话 / 历史会话 · 采购任务、询价报价、截单比价和采购审批</text>
      </view>
      <button class="icon-btn" @click="startNewChat"><uni-icons type="plusempty" size="18" color="#2563eb" /></button>
    </view>

    <scroll-view class="message-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="message-content-inner">
        <view class="intro-panel">
          <text class="entry-badge">ERP AI 管理入口 · 采购主管</text>
          <text class="intro-title">{{ currentMode === 'resident' ? '采购主管待办事项' : '采购主管工作台' }}</text>
          <text class="intro-desc">采购任务、固定分组地区确认、询价报价、截单比价和采购审批集中处理。</text>
          <view v-if="currentMode === 'resident'" class="todo-summary-card">
            <view>
              <text class="todo-title">{{ todoSummaryTitle }}</text>
              <text class="todo-subtitle">采购主管</text>
              <view v-if="todoSummaryItems.length" class="todo-summary-items">
                <text v-for="item in todoSummaryItems" :key="item.id || item.title">{{ item.title }}{{ item.subtitle ? ` · ${item.subtitle}` : '' }}</text>
              </view>
            </view>
            <button class="todo-refresh" :disabled="busy" @click="refreshResidentTodo">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>刷新</text>
            </button>
          </view>
          <view class="workbench-entry-card">
            <view>
              <text class="workbench-entry-title">采购主管工作台</text>
              <text class="workbench-entry-desc">保留通用对话能力，按当前角色边界组织回复。</text>
            </view>
            <button :class="['workbench-entry-btn', purchaseWorkbenchOpen ? 'active' : '']" :disabled="workflowSubmitting" @click="togglePurchaseWorkbench">
              <uni-icons type="compose" size="15" color="#1d4ed8" />
              <text>{{ purchaseWorkbenchOpen ? '收起工作台' : '采购工作台' }}</text>
            </button>
          </view>
        </view>

        <view v-if="purchaseWorkbenchOpen" class="workbench-panel purchase-todo-panel">
          <view class="workbench-head">
            <view class="purchase-todo-head-main">
              <view class="workbench-head-icon"><uni-icons type="compose" size="15" color="#2563eb" /></view>
              <view>
                <text class="workbench-title">{{ purchaseWorkbenchTitle }}</text>
                <text class="workbench-subtitle">{{ purchaseWorkbenchSubtitle }}</text>
              </view>
            </view>
            <button class="workbench-refresh" :disabled="busy" @click="refreshWorkbench"><uni-icons type="refreshempty" size="15" color="#334155" /></button>
          </view>
          <view v-if="purchaseWorkbenchError" class="purchase-error-box">
            <text>{{ purchaseWorkbenchError }}</text>
          </view>
          <view v-if="!workbenchDisplayItems.length" class="purchase-empty-box">
            <text>{{ purchaseWorkbenchLoading || loading ? '采购数据同步中，请稍候。' : '当前还没有可展示的采购工作台事项。' }}</text>
          </view>
          <view v-else class="workbench-tree">
            <view v-for="project in workbenchProjects" :key="project.id" class="workbench-project">
              <view class="workbench-node project" @click="toggleWorkbenchProject(project.id)">
                <view class="node-main">
                  <uni-icons :type="isWorkbenchProjectExpanded(project.id) ? 'down' : 'right'" size="14" color="#64748b" />
                  <text class="node-title">{{ project.label }}</text>
                </view>
                <view class="node-side">
                  <text>{{ project.progressLabel }}</text>
                  <text :class="['status-pill', project.tone]">{{ project.statusLabel }}</text>
                </view>
              </view>
              <template v-if="isWorkbenchProjectExpanded(project.id)">
                <view v-for="order in project.orders" :key="order.id" class="workbench-order">
                  <view class="workbench-node order" @click="toggleWorkbenchOrder(order.id)">
                    <view class="node-main">
                      <uni-icons :type="isWorkbenchOrderExpanded(order.id) ? 'down' : 'right'" size="14" color="#64748b" />
                      <text class="node-title">{{ order.label }}</text>
                      <text v-for="tag in order.materialTags" :key="tag" class="material-tag">{{ tag }}</text>
                    </view>
                    <view class="node-side">
                      <text>{{ order.progressLabel }}</text>
                      <text :class="['status-pill', order.tone]">{{ order.statusLabel }}</text>
                    </view>
                  </view>
                  <template v-if="isWorkbenchOrderExpanded(order.id)">
                    <view v-if="order.supplierQueue.length" class="supplier-queue-card">
                      <view class="supplier-queue-head">
                        <view class="node-main">
                          <uni-icons type="list" size="15" color="#334155" />
                          <text class="supplier-queue-title">{{ order.supplierQueueTitle }}</text>
                        </view>
                        <text class="supplier-queue-summary">{{ order.supplierQueueProgress }}</text>
                      </view>
                      <view class="supplier-queue-list">
                        <view v-for="supplier in order.supplierQueue" :key="supplier.id" class="supplier-queue-row">
                          <view>
                            <text class="supplier-name">{{ supplier.supplierName }}</text>
                            <text class="supplier-meta">{{ supplier.supplierMeta }}</text>
                          </view>
                          <view>
                            <text class="supplier-status">{{ supplier.statusLabel }}</text>
                            <text class="supplier-meta">{{ supplier.timeLabel }}</text>
                          </view>
                          <view>
                            <text class="supplier-status">{{ supplier.priceLabel }}</text>
                            <text class="supplier-meta">{{ supplier.deliveryLabel }}</text>
                          </view>
                        </view>
                      </view>
                    </view>
                    <template v-else>
                      <view v-for="group in order.groups" :key="group.id" class="workbench-group-row">
                        <view class="group-main">
                          <text class="group-title">{{ group.title }}</text>
                          <text class="group-meta">{{ group.fixedGroupLabel }}　{{ group.detailLabel }}</text>
                          <text :class="['status-pill', group.tone]">{{ group.statusLabel }}</text>
                        </view>
                        <button class="primary-action compact-action" :disabled="busy" @click.stop="handleWorkbenchPrimary(group.item)">{{ group.actionLabel }}</button>
                      </view>
                    </template>
                  </template>
                </view>
              </template>
            </view>
          </view>
        </view>

        <view v-if="approvalInbox?.rows?.length" class="approval-panel">
          <view class="approval-head">
            <view>
              <text class="approval-title">{{ approvalInbox.label }}</text>
              <text class="approval-subtitle">待处理 {{ approvalInbox.rows.length }} / {{ approvalInbox.total }}</text>
            </view>
            <button class="approval-refresh" :disabled="workflowSubmitting" @click="refreshApprovalInbox">
              <uni-icons type="refreshempty" size="15" color="#334155" />
            </button>
          </view>
          <view v-if="approvalInbox.rows.length" class="approval-list">
            <button
              v-for="row in approvalInbox.rows"
              :key="`${row.requestId}:${row.taskId || ''}`"
              class="approval-item"
              :disabled="workflowSubmitting"
              @click="openApprovalTodoPopup(row)"
            >
              <text>{{ row.requestNo }}</text>
              <text>{{ row.title || '待审批申请' }}</text>
            </button>
          </view>
        </view>

        <view v-if="quoteItems.length" class="workbench-panel">
          <view class="workbench-head">
            <view>
              <text class="workbench-title">报价通知</text>
              <text class="workbench-subtitle">{{ quoteItems.length }} 条供应商报价待决策</text>
            </view>
          </view>
          <view class="workbench-list">
            <view v-for="item in quoteItems" :key="item.id" class="quote-card">
              <text class="workbench-card-title">{{ item.supplierName }}</text>
              <text class="workbench-card-meta">{{ item.orderNo }} · {{ item.detailCount }} 条明细 · 已收 {{ item.quoteRatio }}</text>
              <view class="notice-mini-grid">
                <view><text>报价</text><text>{{ item.priceLabel }}</text></view>
                <view><text>交期</text><text>{{ item.deliveryLabel }}</text></view>
              </view>
              <view class="card-actions">
                <button class="plain-action" @click="openQuoteDetail(item)">查看报价</button>
                <button class="primary-action" :disabled="busy" @click="fillQuoteDecisionPrompt(item)">决策</button>
              </view>
            </view>
          </view>
        </view>

        <view v-if="supplierReplyItems.length" class="workbench-panel">
          <view class="workbench-head">
            <view>
              <text class="workbench-title">供应商回复</text>
              <text class="workbench-subtitle">{{ supplierReplyItems.length }} 条接单、拒单或异常反馈</text>
            </view>
          </view>
          <view class="workbench-list">
            <view v-for="item in supplierReplyItems" :key="item.id" class="quote-card">
              <view class="workbench-card-head">
                <view>
                  <text class="workbench-card-title">{{ item.title }}</text>
                  <text class="workbench-card-meta">{{ item.subtitle }}</text>
                </view>
                <text :class="['status-pill', item.tone]">{{ item.statusLabel }}</text>
              </view>
              <view class="notice-mini-grid">
                <view><text>订单</text><text>{{ item.orderNo }}</text></view>
                <view><text>交期</text><text>{{ item.deliveryLabel }}</text></view>
              </view>
              <view class="card-actions">
                <button class="plain-action" @click="openSupplierReplyDetail(item)">查看回复</button>
                <button class="primary-action" :disabled="busy" @click="fillSupplierReplyPrompt(item)">跟进</button>
              </view>
            </view>
          </view>
        </view>

        <view v-if="supplierOrderItems.length" class="workbench-panel">
          <view class="workbench-head">
            <view>
              <text class="workbench-title">订单跟单</text>
              <text class="workbench-subtitle">{{ supplierOrderItems.length }} 条供应商订单动态</text>
            </view>
          </view>
          <view class="workbench-list">
            <view v-for="item in supplierOrderItems" :key="item.id" class="quote-card">
              <view class="workbench-card-head">
                <view>
                  <text class="workbench-card-title">{{ item.title }}</text>
                  <text class="workbench-card-meta">{{ item.subtitle }}</text>
                </view>
                <text :class="['status-pill', item.tone]">{{ item.statusLabel }}</text>
              </view>
              <view class="notice-mini-grid">
                <view><text>订单</text><text>{{ item.orderNo }}</text></view>
                <view><text>动态</text><text>{{ item.eventLabel }}</text></view>
              </view>
              <view class="card-actions">
                <button class="plain-action" @click="openSupplierOrderDetail(item)">查看动态</button>
                <button class="primary-action" :disabled="busy" @click="fillSupplierOrderPrompt(item)">跟单</button>
              </view>
            </view>
          </view>
        </view>

        <view v-if="loading && !messages.length" class="empty-state"><text>加载采购主管 AI 对话中...</text></view>
        <view v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
          <view class="avatar"><text>{{ message.role === 'user' ? '管' : 'AI' }}</text></view>
          <view class="bubble-wrap">
            <view class="message-meta"><text>{{ message.role === 'user' ? '采购主管' : '采购主管助手' }}</text><text>{{ formatTime(message.createdAt) }}</text></view>
            <view v-if="message.content" class="bubble"><text class="message-content">{{ message.content }}</text></view>

            <view v-if="message.approvalDetail" class="approval-detail-card">
              <view class="approval-detail-head">
                <view>
                  <text>{{ message.approvalDetail.title }}</text>
                  <text>{{ message.approvalDetail.subtitle }}</text>
                </view>
                <text>采购审批</text>
              </view>
              <scroll-view v-if="message.approvalDetail.rows.length" class="detail-table-scroll" scroll-x>
                <view class="detail-table" :style="detailTableStyle(message.approvalDetail)">
                  <view class="detail-row table-head" :style="detailRowStyle(message.approvalDetail)">
                    <text v-for="column in message.approvalDetail.columns" :key="column.key">{{ column.label }}</text>
                  </view>
                  <view
                    v-for="(row, rowIndex) in message.approvalDetail.rows"
                    :key="`detail-${rowIndex}`"
                    class="detail-row"
                    :style="detailRowStyle(message.approvalDetail)"
                  >
                    <text v-for="column in message.approvalDetail.columns" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                  </view>
                </view>
              </scroll-view>
              <text v-else class="preview-empty">ERP 未返回明细</text>
              <view v-if="canSubmitApproval(message)" class="approval-actions">
                <button class="reject-btn" :disabled="workflowSubmitting" @click="submitApprovalFromMessage(message, 'reject')">驳回</button>
                <button class="approve-btn" :disabled="workflowSubmitting" @click="submitApprovalFromMessage(message, 'approve')">通过</button>
              </view>
            </view>

            <view v-for="card in messageNoticeCards(message)" :key="card.id" :class="['message-notice-card', card.tone]">
              <view class="message-notice-head">
                <view>
                  <text class="message-notice-title">{{ card.title }}</text>
                  <text class="message-notice-subtitle">{{ card.subtitle }}</text>
                </view>
                <text>{{ card.statusLabel }}</text>
              </view>
              <view class="message-notice-grid">
                <view v-for="field in card.fields" :key="field.label">
                  <text>{{ field.label }}</text>
                  <text>{{ field.value }}</text>
                </view>
              </view>
              <view class="card-actions">
                <button class="plain-action" @click="openMessageNoticeCard(card)">{{ card.actionLabel }}</button>
              </view>
            </view>

            <view v-if="messageWidgetsToRender(message).length" class="widget-stack">
              <view
                v-for="(widget, widgetIndex) in messageWidgetsToRender(message)"
                :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`"
                :class="['ai-widget-card', widgetTypeClass(widget)]"
              >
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
              <view
                v-for="(action, actionIndex) in getArray(message.uiActions)"
                :key="action.id || `${action.actionType || 'action'}-${actionIndex}`"
                :class="['ui-action-chip', uiActionClass(action), canRunUiAction(action) ? 'clickable' : '']"
                @click="handleUiAction(action)"
              >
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
                <view v-for="(option, optionIndex) in interactionOptions(message.interaction)" :key="`${option.value}-${optionIndex}`">
                  <text>{{ option.label }}</text>
                  <text v-if="option.description">{{ option.description }}</text>
                </view>
              </view>
              <text class="interaction-foot">该确认项已单独展示，请按提示在 ERP 或当前业务页面继续处理。</text>
            </view>
          </view>
        </view>

        <view v-if="isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar"><text>AI</text></view>
          <view class="bubble-wrap">
            <view class="message-meta"><text>采购主管助手</text><text>正在回复</text></view>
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
        <textarea v-model="inputText" class="message-input" auto-height :adjust-position="false" maxlength="-1" :show-confirm-bar="false" confirm-type="send" placeholder="可查询审批详情、整理风险或说明处理意见..." placeholder-class="message-input-placeholder" />
      </view>
      <button class="send-btn" :disabled="busy || !inputText.trim()" @click="sendMessage">{{ sending ? '发送中' : '发送' }}</button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">采购主管AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer"><uni-icons type="closeempty" size="19" color="#64748b" /></button>
        </view>
        <view class="drawer-nav">
          <button :class="currentMode === 'resident' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession"><uni-icons type="checkbox" size="17" color="#334155" /><text>待办事项</text></button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat"><uni-icons type="plusempty" size="17" color="#334155" /><text>新对话</text></button>
        </view>
        <view class="drawer-section">
          <view class="drawer-section-title"><uni-icons type="chatbubble" size="17" color="#64748b" /><text>会话</text></view>
          <view v-if="!localSessions.length" class="session-empty">暂无历史会话</view>
          <view v-for="group in groupedLocalSessions" :key="group.label" class="session-group">
            <text class="session-group-label">{{ group.label }}</text>
            <view v-for="item in group.sessions" :key="item.sessionId" :class="sessionId === item.sessionId && currentMode === 'chat' ? 'session-item active' : 'session-item'" @click="openHistorySession(item)">
              <view class="session-item-main"><text class="session-title">{{ item.title || '采购主管对话' }}</text><text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text></view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)"><uni-icons type="trash" size="16" color="#94a3b8" /></button>
            </view>
          </view>
        </view>
        <view class="drawer-foot"><uni-icons type="gear" size="17" color="#64748b" /><text>设置</text></view>
      </view>
    </uni-popup>

    <uni-popup ref="detailPopup" type="bottom" background-color="#ffffff">
      <view class="detail-popup">
        <view class="popup-head">
          <view class="popup-title-wrap"><text class="popup-title">{{ popupTitle }}</text><text class="popup-subtitle">{{ popupSubtitle }}</text></view>
          <button class="popup-close" @click="closeDetailPopup"><uni-icons type="closeempty" size="20" color="#64748b" /></button>
        </view>
        <scroll-view class="popup-body" scroll-y :show-scrollbar="true">
          <view class="popup-body-inner">
            <view v-for="(row, index) in popupRows" :key="`detail-${index}`" class="detail-line"><text>{{ row.title }}</text><text>{{ row.subtitle }}</text></view>
            <text v-if="!popupRows.length" class="preview-empty">暂无明细</text>
          </view>
        </scroll-view>
      </view>
    </uni-popup>

    <uni-popup ref="approvalPopup" type="bottom" background-color="#ffffff">
      <view class="approval-popup">
        <view class="popup-head">
          <view class="popup-title-wrap"><text class="popup-title">{{ approvalPopupTitle }}</text><text class="popup-subtitle">{{ approvalPopupSubtitle }}</text></view>
          <button class="popup-close" @click="closeApprovalPopup"><uni-icons type="closeempty" size="20" color="#64748b" /></button>
        </view>
        <scroll-view class="popup-body" scroll-y :show-scrollbar="true">
          <view class="popup-body-inner">
            <scroll-view v-if="activeApprovalRows.length" class="detail-table-scroll" scroll-x>
              <view class="detail-table" :style="detailTableStyle(activeApprovalDetail)">
                <view class="detail-row table-head" :style="detailRowStyle(activeApprovalDetail)">
                  <text v-for="column in activeApprovalDetail.columns" :key="column.key">{{ column.label }}</text>
                </view>
                <view v-for="(row, rowIndex) in activeApprovalRows" :key="`popup-detail-${rowIndex}`" class="detail-row" :style="detailRowStyle(activeApprovalDetail)">
                  <text v-for="column in activeApprovalDetail.columns" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                </view>
              </view>
            </scroll-view>
            <text v-else class="preview-empty">ERP 未返回明细</text>
          </view>
        </scroll-view>
        <view v-if="activeApprovalInteraction" class="approval-actions popup-actions">
          <button class="reject-btn" :disabled="workflowSubmitting" @click="submitActiveApproval('reject')">驳回</button>
          <button class="approve-btn" :disabled="workflowSubmitting" @click="submitActiveApproval('approve')">通过</button>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS } from '../../../constants/app'
import { purchaseManagerAiConversationApi } from '../../../api/purchase/managerAiConversation'
import { purchaseAiWorkbenchApi } from '../../../api/purchase/aiWorkbench'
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
const workflowSubmitting = ref(false)
const initialized = ref(false)
const purchaseWorkbenchOpen = ref(true)
const purchaseWorkbenchOrders = ref([])
const purchaseWorkbenchLoading = ref(false)
const purchaseWorkbenchError = ref('')
const expandedWorkbenchProjects = ref({})
const expandedWorkbenchOrders = ref({})
const scrollIntoView = ref('')
const localSessions = ref([])
const sessionDrawer = ref(null)
const detailPopup = ref(null)
const approvalPopup = ref(null)
const activeApprovalDetail = ref(null)
const activeApprovalInteraction = ref(null)
const roleQueueSummary = ref(null)
const popupTitle = ref('明细')
const popupSubtitle = ref('')
const popupRows = ref([])
const STORAGE_KEY = 'purchase_manager_ai_conversation_sessions'

const busy = computed(() => sending.value || workflowSubmitting.value || loading.value)
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items))
const approvalInbox = computed(() => currentApprovalInbox(sessionState.value))
const workbenchDisplayItems = computed(() => mergeWorkbenchItems(
  getArray(sessionState.value.buyer_procurement_tasks).map(taskToWorkbenchItem).filter(Boolean),
  purchaseWorkbenchOrders.value.map(orderToWorkbenchItem).filter(Boolean)
))
const workbenchItems = computed(() => workbenchDisplayItems.value)
const workbenchProjects = computed(() => buildWorkbenchProjects(workbenchDisplayItems.value))
const quoteItems = computed(() => getArray(sessionState.value.buyer_quote_notifications).map(quoteToItem).filter(Boolean))
const supplierReplyItems = computed(() => getArray(sessionState.value.buyer_supplier_reply_notifications).map(supplierReplyToItem).filter(Boolean))
const supplierOrderItems = computed(() => getArray(sessionState.value.buyer_supplier_order_notifications).map(supplierOrderToItem).filter(Boolean))
const followupCount = computed(() => workbenchProjects.value.flatMap((project) => project.orders).filter((order) => (order.groups.length > 0 || order.supplierQueue.length > 0) && order.tone !== 'done').length)
const materialGroupCount = computed(() => workbenchProjects.value.flatMap((project) => project.orders).reduce((sum, order) => sum + Math.max(order.groups.length, order.supplierQueue.length ? 1 : 0), 0))
const purchaseWorkbenchTitle = computed(() => {
  if (loading.value || purchaseWorkbenchLoading.value) return '正在同步采购数据'
  const approvalCount = approvalInbox.value?.rows?.length || 0
  if (!followupCount.value && approvalCount) return `${approvalCount}个采购审批待处理`
  return followupCount.value > 0 ? `${followupCount.value}个采购事项待处理` : '当前没有待处理采购事项'
})
const purchaseWorkbenchSubtitle = computed(() => (loading.value || purchaseWorkbenchLoading.value) ? '请稍候' : `共 ${materialGroupCount.value} 个物料组`)
const activeApprovalRows = computed(() => getArray(activeApprovalDetail.value?.rows))
const approvalPopupSubtitle = computed(() => activeApprovalDetail.value?.subtitle || '采购审批详情')
const approvalPopupTitle = computed(() => activeApprovalDetail.value?.title || '采购审批详情')
const todoSummaryTitle = computed(() => {
  if (loading.value && currentMode.value === 'resident') return '待办读取中'
  const approvalCount = approvalInbox.value?.rows?.length || 0
  const count = approvalCount + followupCount.value + quoteItems.value.length + supplierReplyItems.value.length + supplierOrderItems.value.length
  return `${count || 0} 项待处理事项`
})
const todoSummaryItems = computed(() => {
  const approvalRows = (approvalInbox.value?.rows || []).slice(0, 3).map((row) => ({
    id: row.requestId || row.requestNo,
    title: `采购审批：${row.requestNo}`,
    subtitle: row.title || ''
  }))
  if (approvalRows.length) return approvalRows
  return roleQueueItems.value.slice(0, 3).map((item) => ({
    id: item.id || item.title,
    title: item.title || '待办事项',
    subtitle: item.subtitle || ''
  }))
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
function first(source, keys, fallback = '') { for (const key of keys) { const value = source?.[key]; if (text(value)) return text(value) } return fallback }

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
  return getArray(message.widgets || message.messageWidgets || message.message_widgets || message.dataWidgets || message.data_widgets)
    .map(normalizeWidget)
    .filter(Boolean)
}

function normalizeWidget(widget, index = 0) {
  const record = getRecord(widget)
  if (!record) return null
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
  rows.forEach((row) => Object.keys(row || {}).forEach((key) => { if (!keys.includes(key)) keys.push(key) }))
  const preferred = ['requestId', 'requestNo', 'orderNo', 'purchaseOrderNo', 'status', 'supplier', 'supplierName', 'detailCount', 'name', 'materialName', 'specification', 'quantity', 'materialNo']
  return [...preferred.filter((key) => keys.includes(key)), ...keys.filter((key) => !preferred.includes(key))].slice(0, 8).map((key) => ({ key, label: smartColumnLabel(key) }))
}

function smartColumnLabel(key) {
  const labels = {
    requestId: 'ID',
    requestNo: '申请单',
    businessNo: '业务单',
    orderNo: '订单号',
    purchaseOrderNo: '采购订单',
    status: '状态',
    supplier: '供应商',
    supplierName: '供应商',
    partnerName: '供应商',
    detailCount: '明细',
    delivery: '送货',
    arrival: '到货',
    inbound: '入库',
    no: '单号',
    name: '名称',
    title: '标题',
    materialName: '名称',
    itemName: '名称',
    materialNo: '编号',
    itemCode: '物料号',
    materialMark: '材质',
    material: '材质',
    specification: '规格',
    spec: '规格',
    model: '型号',
    quantity: '数量',
    qty: '数量',
    unit: '单位',
    price: '价格',
    unitPrice: '单价',
    quotePrice: '报价',
    deliveryDate: '交期',
    deliveryDays: '交付天数',
    summary: '说明',
    message: '返回信息',
    success: '结果',
    action: '动作',
    label: '字段',
    value: '内容'
  }
  return labels[key] || key
}

function normalizeMessage(message = {}) {
  const normalized = {
    id: message.id || message.message_id || '',
    role: String(message.role || 'assistant'),
    content: text(message.content || message.assistant_message || message.message),
    createdAt: message.createdAt || message.created_at || message.timestamp || '',
    interaction: normalizeInteraction(message),
    uiActions: normalizeUiActions(message),
    widgets: normalizeMessageWidgets(message),
    buyerQuoteNotificationId: text(message.buyerQuoteNotificationId || message.buyer_quote_notification_id),
    buyerSupplierReplyNotificationId: text(message.buyerSupplierReplyNotificationId || message.buyer_supplier_reply_notification_id),
    buyerSupplierOrderNotificationId: text(message.buyerSupplierOrderNotificationId || message.buyer_supplier_order_notification_id)
  }
  normalized.approvalDetail = approvalDetailFromMessage(normalized)
  return normalized
}

function isApprovalListMessage(message = {}) {
  const content = String(message.content || '').trim()
  return message.role === 'assistant' && (
    message.interaction?.actionType === 'procurement.approval.detail.open' ||
    /^已读取到\s+\d+\s+条采购主管审批待办/.test(content) ||
    /^当前没有待处理的采购主管审批待办。?$/.test(content)
  )
}

function isApprovalResultWidget(widget = {}) {
  return widget.type === 'procurement.purchase_manager_approval.result' || widget.type === 'procurement.design_manager_approval.result'
}

function isApprovalResultMessage(message = {}) {
  const content = String(message.content || '').trim()
  return message.role === 'assistant' && (
    getArray(message.widgets).some(isApprovalResultWidget) ||
    /^采购主管审批已/.test(content) ||
    /^采购主管已(通过|驳回)/.test(content)
  )
}

function isApprovalDetailMessage(message = {}) {
  const content = String(message.content || '').trim()
  return message.role === 'assistant' && (
    message.interaction?.actionType === 'procurement.approval.action' ||
    getArray(message.widgets).some(isApprovalDetailWidget) ||
    /^已(读取|打开)采购主管审批详情/.test(content)
  )
}

function compactApprovalMessages(rows = []) {
  const normalized = rows.map(normalizeMessage)
  const latestDetailIds = new Map()
  normalized.forEach((message) => {
    if (isApprovalDetailMessage(message) && !message.content.trim() && getArray(message.widgets).some(isApprovalDetailWidget)) {
      latestDetailIds.set('purchase_manager', message.id)
    }
  })
  return normalized
    .filter((message) => {
      if (isApprovalListMessage(message)) return false
      if (isApprovalResultMessage(message)) return false
      if (isApprovalDetailMessage(message)) {
        return Boolean(!message.content.trim() && latestDetailIds.get('purchase_manager') === message.id && getArray(message.widgets).some(isApprovalDetailWidget))
      }
      return true
    })
    .map((message) => (isApprovalListMessage(message) || isApprovalDetailMessage(message)) ? { ...message, content: '' } : message)
    .filter(messageHasDisplayContent)
}

function applySession(payload = {}) {
  const data = getRecord(payload.data) || {}
  const state = getRecord(payload.state) || getRecord(data.state) || getRecord(payload) || {}
  sessionState.value = {
    ...state,
    messages: getArray(state.messages).length ? state.messages : getArray(data.messages),
    events: getArray(state.events).length ? state.events : getArray(data.events),
    purchase_manager_approval: state.purchase_manager_approval || data.purchase_manager_approval
  }
  messages.value = compactApprovalMessages(getArray(sessionState.value.messages))
  scrollBottom()
}

function applyStateOnly(payload = {}) {
  const data = getRecord(payload.data) || {}
  const state = getRecord(payload.state) || getRecord(data.state) || getRecord(payload) || {}
  sessionState.value = {
    ...sessionState.value,
    ...state,
    buyer_procurement_tasks: getArray(state.buyer_procurement_tasks).length ? state.buyer_procurement_tasks : sessionState.value.buyer_procurement_tasks,
    buyer_quote_notifications: getArray(state.buyer_quote_notifications).length ? state.buyer_quote_notifications : sessionState.value.buyer_quote_notifications,
    buyer_supplier_reply_notifications: getArray(state.buyer_supplier_reply_notifications).length ? state.buyer_supplier_reply_notifications : sessionState.value.buyer_supplier_reply_notifications,
    buyer_supplier_order_notifications: getArray(state.buyer_supplier_order_notifications).length ? state.buyer_supplier_order_notifications : sessionState.value.buyer_supplier_order_notifications,
    purchase_manager_approval: state.purchase_manager_approval || data.purchase_manager_approval || sessionState.value.purchase_manager_approval
  }
}

function mergeResidentProjection(payload = {}) {
  const data = getRecord(payload.data) || {}
  const state = getRecord(payload.state) || getRecord(data.state) || getRecord(payload) || {}
  sessionState.value = {
    ...sessionState.value,
    buyer_procurement_tasks: getArray(state.buyer_procurement_tasks).length ? state.buyer_procurement_tasks : sessionState.value.buyer_procurement_tasks,
    buyer_quote_notifications: getArray(state.buyer_quote_notifications).length ? state.buyer_quote_notifications : sessionState.value.buyer_quote_notifications,
    buyer_supplier_reply_notifications: getArray(state.buyer_supplier_reply_notifications).length ? state.buyer_supplier_reply_notifications : sessionState.value.buyer_supplier_reply_notifications,
    buyer_supplier_order_notifications: getArray(state.buyer_supplier_order_notifications).length ? state.buyer_supplier_order_notifications : sessionState.value.buyer_supplier_order_notifications,
    purchase_manager_approval: state.purchase_manager_approval || data.purchase_manager_approval || sessionState.value.purchase_manager_approval
  }
}

function messageHasDisplayContent(message) {
  return Boolean(
    message.content ||
    message.approvalDetail ||
    messageWidgetsToRender(message).length ||
    getArray(message.uiActions).length ||
    shouldShowInteractionCard(message) ||
    message.buyerQuoteNotificationId ||
    message.buyerSupplierReplyNotificationId ||
    message.buyerSupplierOrderNotificationId
  )
}

function currentApprovalInbox(state = {}) {
  const approvalState = getRecord(state.purchase_manager_approval)
  if (!approvalState) return null
  const rows = approvalTodoRows(approvalState.rows)
  return {
    label: '采购主管审批',
    rows,
    total: Number(approvalState.total || rows.length || 0),
    updatedAt: approvalState.updatedAt || ''
  }
}

function approvalTodoRows(value) {
  return getArray(value).flatMap((row) => {
    const requestId = row.requestId || row.id || row.businessId
    if (!requestId) return []
    return [{
      requestId: String(requestId),
      requestNo: text(row.requestNo || row.businessNo || row.orderNo, `审批 ${requestId}`),
      title: text(row.title || row.moldCode || row.moldNo || row.applyUserName, ''),
      taskId: row.taskId ? String(row.taskId) : '',
      sourceMode: row.sourceMode ? String(row.sourceMode) : ''
    }]
  })
}

function isApprovalDetailWidget(widget = {}) {
  return widget.type === 'procurement.purchase_manager_approval.detail'
}

function approvalDetailFromMessage(message) {
  const widget = message.widgets.find((item) => item?.type === 'procurement.purchase_manager_approval.detail')
  if (!widget) return null
  const section = getArray(widget.sections)[0] || {}
  return {
    title: widget.title || '采购审批详情',
    subtitle: getArray(widget.stats).map((item) => `${item.label || ''} ${item.value || ''}`.trim()).filter(Boolean).join(' · '),
    columns: getArray(section.columns).length ? section.columns : [
      { key: 'materialNo', label: '编号' },
      { key: 'materialName', label: '名称' },
      { key: 'materialMark', label: '材质' },
      { key: 'specification', label: '规格' },
      { key: 'quantity', label: '数量' }
    ],
    rows: getArray(section.rows)
  }
}

function firstValue(source = {}, keys = []) {
  for (const key of keys) {
    const value = source[key]
    if (value !== undefined && value !== null && String(value).trim() !== '') return value
  }
  return ''
}

function approvalRequestInfo(detail = {}) {
  const request = getRecord(detail.request)
  if (request) return request
  const data = getRecord(detail.data)
  return getRecord(data?.request) || {}
}

function approvalDetailRows(detail = {}) {
  for (const key of ['details', 'items', 'rows', 'materialRows', 'previewRows', 'pendingDetails']) {
    const rows = getArray(detail[key])
    if (rows.length) return rows.map(approvalDetailRow)
  }
  const data = getRecord(detail.data)
  return data ? approvalDetailRows(data) : []
}

function approvalDetailRow(row = {}) {
  return {
    ...row,
    materialNo: firstValue(row, ['materialNo', 'material_no', 'itemCodeFull', 'item_code_full', 'itemCode', 'item_code', 'partNo', 'part_no', 'code', '编号', '编码']) || '-',
    materialName: firstValue(row, ['materialName', 'material_name', 'itemName', 'item_name', 'partName', 'part_name', 'name', '名称']) || '-',
    materialMark: firstValue(row, ['materialMark', 'material_mark', 'material', 'mark', 'steelMark', 'steel_mark', '材质', '材料']) || '-',
    specification: firstValue(row, ['specification', 'specRaw', 'spec_raw', 'spec', 'model', 'size', '规格', '尺寸']) || '-',
    quantity: firstValue(row, ['quantity', 'qty', '数量']) || '-'
  }
}

function approvalRequestNo(detail = {}) {
  const request = approvalRequestInfo(detail)
  return firstValue(detail, ['requestNo', 'businessNo', 'orderNo']) || firstValue(request, ['requestNo', 'businessNo', 'orderNo']) || '-'
}

function approvalDetailFromState(stateValue = {}) {
  const state = getRecord(stateValue) || {}
  const detail = getRecord(state.detail)
  if (!detail) return null
  const requestNo = approvalRequestNo(detail)
  return {
    title: `采购审批详情：${requestNo}`,
    subtitle: `${approvalDetailRows(detail).length} 条明细`,
    columns: [
      { key: 'materialNo', label: '编号' },
      { key: 'materialName', label: '名称' },
      { key: 'materialMark', label: '材质' },
      { key: 'specification', label: '规格' },
      { key: 'quantity', label: '数量' }
    ],
    rows: approvalDetailRows(detail)
  }
}

function approvalActionInteractionFromState(stateValue = {}) {
  const state = getRecord(stateValue) || {}
  const selected = getRecord(state.selected) || {}
  const requestId = state.selectedRequestId || selected.requestId || selected.id
  if (!requestId) return null
  const values = { action: 'approve', requestId, requestNo: selected.requestNo || selected.businessNo || selected.orderNo, comment: '同意' }
  if (selected.taskId) values.taskId = selected.taskId
  if (selected.sourceMode) values.sourceMode = selected.sourceMode
  return { actionType: 'procurement.approval.action', values }
}

function approvalDetailFromResponse(response = {}) {
  const data = getRecord(response.data) || {}
  const state = getRecord(response.state) || getRecord(data.state) || {}
  const candidates = [response, data, data.message, ...getArray(response.messages).slice(-1), ...getArray(data.messages).slice(-1), ...getArray(state.messages).slice(-1)].filter(Boolean)
  const rawMessage = candidates.find((item) => {
    const record = getRecord(item) || {}
    return getArray(record.widgets).some(isApprovalDetailWidget) || getRecord(record.interaction)?.actionType === 'procurement.approval.action'
  }) || data.message || getArray(state.messages).slice(-1)[0] || {}
  const message = normalizeMessage(rawMessage)
  const rootWidgets = getArray(response.widgets).length ? response.widgets : getArray(data.widgets)
  if (!message.approvalDetail && rootWidgets.length) {
    message.widgets = rootWidgets
    message.approvalDetail = approvalDetailFromMessage(message)
  }
  if (!message.interaction) message.interaction = getRecord(response.interaction) || getRecord(data.interaction)
  return {
    detail: message.approvalDetail || approvalDetailFromState(state.purchase_manager_approval),
    interaction: message.interaction?.actionType === 'procurement.approval.action' ? message.interaction : approvalActionInteractionFromState(state.purchase_manager_approval)
  }
}

function canSubmitApproval(message) {
  return message.interaction?.actionType === 'procurement.approval.action'
}

function approvalOpenPayload(row) {
  return { requestId: row.requestId, requestNo: row.requestNo, taskId: row.taskId || undefined, sourceMode: row.sourceMode || undefined }
}

function taskStatusTone(task = {}) {
  const status = String(task.status || task.businessStage || '').toLowerCase()
  if (['pending_split', 'pending', 'split_pending'].includes(status)) return 'pending'
  if (status.includes('quote') || status.includes('inquiry') || status.includes('published')) return 'active'
  if (status.includes('priced') || status.includes('decision') || status.includes('quoted')) return 'success'
  if (status.includes('order') || status.includes('dispatch') || status.includes('done') || status.includes('supplier')) return 'done'
  return 'muted'
}
function taskDetails(task = {}) { return getArray(task.details).length ? getArray(task.details) : getArray(task.detailRows).length ? getArray(task.detailRows) : getArray(getRecord(task.erpPayload)?.details) }
function taskSplitGroups(task = {}) { return getArray(task.splitGroups).length ? getArray(task.splitGroups) : getArray(getRecord(task.erpPayload)?.splitGroups) }
function supplierNames(task = {}) {
  const names = new Set()
  getArray(task.suppliers || task.candidateSuppliers || task.candidate_suppliers).forEach((item) => names.add(first(item, ['name', 'supplierName', 'partnerName'], '')))
  taskSplitGroups(task).forEach((group) => getArray(group.suppliers || group.candidateSuppliers || group.candidate_suppliers).forEach((item) => names.add(first(item, ['name', 'supplierName', 'partnerName'], ''))))
  return Array.from(names).filter(Boolean)
}
function actionLabel(tone) { return tone === 'pending' ? '拆单处理' : tone === 'active' ? '询价跟进' : tone === 'success' ? '下单决策' : tone === 'accepting' || tone === 'done' ? '跟单处理' : '分析' }
function statusLabel(tone, source = {}) { return first(source, ['statusLabel', 'status_label'], tone === 'pending' ? '待拆单' : tone === 'active' ? '询价中' : tone === 'success' ? '待下单' : tone === 'accepting' ? '待接单' : tone === 'done' ? '跟单中' : '待同步') }
function nextStepLabel(tone) { return tone === 'pending' ? '确认拆单后进入询价或直采' : tone === 'active' ? '等待供应商报价或截单比价' : tone === 'success' ? '核对报价并生成采购订单' : tone === 'accepting' || tone === 'done' ? '跟进接单、发货和入库' : '查询 ERP 最新状态' }
function orderDetails(order = {}) {
  const payload = getRecord(order.payload) || {}
  const erpProgress = getRecord(order.erpProgress || order.erp_progress) || {}
  return getArray(order.details || order.detailRows || payload.details || payload.detailRows || erpProgress.details || erpProgress.detailRows)
}
function orderAssignments(order = {}) {
  const payload = getRecord(order.payload) || {}
  return getArray(order.assignments || order.orderAssignments || order.order_assignments || order.orderSuppliers || order.order_suppliers || order.supplierTasks || order.supplier_tasks || order.supplierAssignments || order.supplier_assignments || payload.assignments || payload.orderSuppliers || payload.supplierTasks || payload.supplierAssignments)
}
function orderStatusTone(order = {}) {
  const stage = [
    order.status,
    order.status_label,
    order.statusLabel,
    order.businessStage,
    order.business_stage,
    order.priceStatus,
    order.price_status,
    order.stage,
    getRecord(order.payload)?.status,
    getRecord(order.payload)?.businessStage
  ].map((item) => compactText(item).toLowerCase()).filter(Boolean).join(' ')
  if (stage.includes('closed') || stage.includes('done') || stage.includes('deliver') || stage.includes('inbound') || stage.includes('received')) return 'done'
  if (stage.includes('accept') || stage.includes('supplier') || stage.includes('purchase') || stage.includes('接单')) return 'accepting'
  if (stage.includes('pending') || stage.includes('split') || stage.includes('待拆')) return 'pending'
  if (stage.includes('quote') || stage.includes('inquiry') || stage.includes('报价') || stage.includes('询价')) return 'active'
  if (stage.includes('priced') || stage.includes('decision') || stage.includes('confirm') || stage.includes('待下单') || stage.includes('已定价')) return 'success'
  if (stage.includes('order') || stage.includes('dispatch') || stage.includes('accept') || stage.includes('ship') || stage.includes('订单') || stage.includes('发货')) return 'done'
  return 'active'
}
function orderSupplierLabel(order = {}) {
  const names = new Set()
  orderAssignments(order).forEach((assignment) => {
    const name = first(assignment, ['supplierName', 'supplier_name', 'partnerName', 'supplier'], '')
    if (name) names.add(name)
  })
  return Array.from(names).slice(0, 3).join('、') || '-'
}
function supplierTaskStatusLabel(status) {
  const value = compactText(status).toLowerCase()
  if (['quoted', 'quote_submitted', 'quote_received'].includes(value)) return '已报价'
  if (['submitted_to_erp', 'quote_submitted_to_erp'].includes(value)) return '已提交ERP'
  if (['accepted', 'order_accepted', 'supplier_order_accepted'].includes(value)) return '已接单'
  if (['rejected', 'order_rejected', 'supplier_rejected'].includes(value)) return '已拒绝'
  if (['expired', 'quote_expired'].includes(value)) return '已过期'
  if (['closed', 'not_awarded_by_erp'].includes(value)) return '未中标'
  if (['awaiting_supplier_acceptance', 'accept_pending', 'pending_acceptance', 'published', 'queued', 'acceptance_queued'].includes(value)) return '待回复'
  return compactText(status) || '待报价'
}
function supplierTaskHasQuote(task = {}) {
  return ['已报价', '已提交ERP'].includes(task.statusLabel) || Boolean(task.finalConfirmedPrice || task.quoteNotification)
}
function supplierTaskAccepted(task = {}) {
  const status = compactText(task.status).toLowerCase()
  return ['accepted', 'order_accepted', 'supplier_order_accepted'].includes(status) || task.statusLabel === '已接单'
}
function supplierTaskRejectedOrClosed(task = {}) {
  return ['closed', 'not_awarded_by_erp', 'rejected', 'order_rejected', 'supplier_rejected', 'expired', 'quote_expired'].includes(compactText(task.status).toLowerCase())
}
function supplierTaskAcceptanceCandidate(task = {}) {
  if (supplierTaskRejectedOrClosed(task)) return false
  const status = compactText(task.status).toLowerCase()
  return ['accepted', 'order_accepted', 'supplier_order_accepted', 'awaiting_supplier_acceptance', 'accept_pending', 'pending_acceptance', 'published', 'queued_acceptance', 'acceptance_queued', 'queued'].includes(status)
}
function formatSupplierTime(value) {
  if (!value) return ''
  const textValue = compactText(value)
  return textValue.length > 16 ? textValue.slice(0, 16).replace('T', ' ') : textValue.replace('T', ' ')
}
function supplierTaskFromAssignment(assignment = {}, index = 0) {
  const reply = getRecord(assignment.reply) || {}
  const payload = getRecord(assignment.payload) || {}
  const status = first(assignment, ['status', 'businessStatus', 'business_status'], first(payload, ['status'], ''))
  const supplierName = first(assignment, ['supplierName', 'supplier_name', 'partnerName', 'supplier', 'name'], first(payload, ['supplierName', 'supplier_name'], `供应商 ${index + 1}`))
  const supplierCode = first(assignment, ['supplierCode', 'supplier_code', 'externalSupplierId', 'external_supplier_id', 'supplierId', 'supplier_id'], first(payload, ['supplierCode', 'supplier_code'], ''))
  const finalConfirmedPrice = first(reply, ['finalConfirmedPrice', 'final_confirmed_price', 'price', 'unitPrice'], first(payload, ['finalConfirmedPrice', 'final_confirmed_price', 'price', 'unitPrice'], ''))
  const deliveryDays = first(reply, ['deliveryDays', 'delivery_days'], first(payload, ['deliveryDays', 'delivery_days'], ''))
  const deliveryDate = first(reply, ['deliveryDate', 'delivery_date'], first(payload, ['deliveryDate', 'delivery_date'], ''))
  return {
    id: text(assignment.id || assignment.orderSupplierId || assignment.order_supplier_id || assignment.taskId || assignment.task_id || supplierCode || supplierName || index),
    supplierName,
    supplierCode,
    priorityIndex: assignment.priorityIndex || assignment.priority_index || payload.priorityIndex || payload.priority_index,
    status,
    statusLabel: supplierTaskStatusLabel(status),
    finalConfirmedPrice,
    deliveryDate,
    deliveryDays,
    quotedAt: assignment.repliedAt || assignment.replied_at || reply.quotedAt || reply.quoted_at,
    deadlineAt: assignment.deadlineAt || assignment.deadline_at || payload.deadlineAt || payload.deadline_at,
    submittedAt: assignment.submittedAt || assignment.submitted_at || payload.submittedAt || payload.submitted_at,
    closedAt: assignment.closedAt || assignment.closed_at
  }
}
function quoteMatchesOrder(notification = {}, order = {}) {
  const values = [order.id, order.orderNo, order.order_no, order.requestNo, order.request_no, order.externalOrderId, order.external_order_id, order.requestKey, order.request_key].map(text).filter(Boolean)
  return [notification.purchaseOrderId, notification.purchase_order_id, notification.orderNo, notification.order_no, notification.requestNo, notification.request_no].map(text).some((value) => value && values.includes(value))
}
function supplierTaskFromQuote(notification = {}, index = 0) {
  const quoteResult = getRecord(notification.quoteResult || notification.quote_result) || {}
  return {
    id: text(notification.orderSupplierId || notification.order_supplier_id || notification.id || index),
    supplierName: first(notification, ['supplierName', 'supplier_name', 'partnerName'], `供应商 ${index + 1}`),
    supplierCode: first(notification, ['supplierCode', 'supplier_code'], ''),
    priorityIndex: notification.priorityIndex || notification.priority_index,
    status: notification.status || 'quoted',
    statusLabel: '已报价',
    finalConfirmedPrice: quoteResult.finalConfirmedPrice || quoteResult.final_confirmed_price || quoteResult.price,
    deliveryDate: quoteResult.deliveryDate || quoteResult.delivery_date,
    deliveryDays: quoteResult.deliveryDays || quoteResult.delivery_days,
    quotedAt: notification.quotedAt || notification.quoted_at || quoteResult.quotedAt || quoteResult.quoted_at,
    deadlineAt: notification.deadlineAt || notification.deadline_at,
    quoteNotification: notification
  }
}
function mergeSupplierTasks(tasks = []) {
  const rows = []
  const indexes = new Map()
  tasks.forEach((task) => {
    if (!task?.id) return
    const key = String(task.id)
    if (!indexes.has(key)) {
      indexes.set(key, rows.length)
      rows.push(task)
      return
    }
    const existing = rows[indexes.get(key)]
    rows[indexes.get(key)] = supplierTaskHasQuote(task) || supplierTaskAccepted(task) ? { ...existing, ...task } : { ...task, ...existing }
  })
  return rows
}
function supplierTasksFromOrder(order = {}) {
  const assignmentTasks = orderAssignments(order).map(supplierTaskFromAssignment)
  const quoteTasks = quoteItems.value.filter((item) => quoteMatchesOrder(item.raw || item, order)).map((item, index) => supplierTaskFromQuote(item.raw || item, index))
  return mergeSupplierTasks([...assignmentTasks, ...quoteTasks])
}
function visibleSupplierTasks(tone, tasks = []) {
  if (tone === 'success') return tasks.filter(supplierTaskHasQuote)
  if (tone === 'accepting') return tasks.filter((task) => supplierTaskAcceptanceCandidate(task) || task.statusLabel === '已拒绝')
  if (tone === 'done') {
    const accepted = tasks.filter(supplierTaskAccepted)
    return accepted.length ? accepted : tasks.filter(supplierTaskHasQuote)
  }
  return tasks
}
function supplierQueueTitle(tone) {
  if (tone === 'done') return '接单供应商与发货明细'
  if (tone === 'accepting') return '供应商接单队列'
  if (tone === 'success') return '供应商报价状态'
  return '供应商询价状态'
}
function normalizeSupplierQueueRow(task = {}) {
  return {
    ...task,
    supplierMeta: [task.supplierCode, task.priorityIndex ? `优先级 ${task.priorityIndex}` : ''].filter(Boolean).join(' / ') || '-',
    timeLabel: task.quotedAt ? `报价 ${formatSupplierTime(task.quotedAt)}` : task.deadlineAt ? `截止 ${formatSupplierTime(task.deadlineAt)}` : '-',
    priceLabel: task.finalConfirmedPrice ? String(task.finalConfirmedPrice) : '-',
    deliveryLabel: task.deliveryDate || (task.deliveryDays ? `${task.deliveryDays} 天` : task.submittedAt ? `提交 ${formatSupplierTime(task.submittedAt)}` : task.closedAt ? `关闭 ${formatSupplierTime(task.closedAt)}` : '-')
  }
}
function supplierQueueProgress(tone, tasks = []) {
  const done = tone === 'accepting' || tone === 'done' ? tasks.filter(supplierTaskAccepted).length : tasks.filter(supplierTaskHasQuote).length
  return `${done}/${tasks.length} ${tone === 'accepting' || tone === 'done' ? '已接单' : '已完成'}`
}
function taskToWorkbenchItem(task = {}) {
  const id = text(task.id || task.taskId || task.requestKey || task.requestNo)
  if (!id) return null
  const tone = taskStatusTone(task)
  const details = taskDetails(task)
  const groups = taskSplitGroups(task)
  const suppliers = supplierNames(task)
  return { id, task, title: tone === 'pending' ? '拆单处理' : first(task, ['title', 'name'], actionLabel(tone)), orderLabel: first(task, ['requestNo', 'orderNo', 'externalRequestId', 'requestKey'], '当前订单'), detailCount: details.length || Number(task.detailCount || task.detail_count || 0), statusLabel: statusLabel(tone, task), tone, supplierLabel: suppliers.slice(0, 3).join('、') || (tone === 'pending' ? '确认拆单后匹配' : '-'), priceStatusLabel: first(task, ['priceStatusLabel', 'price_status_label', 'priceStatus'], tone === 'active' ? '等待报价' : '-'), nextStepLabel: nextStepLabel(tone), receiveLabel: first(groups[0] || task, ['receiveSiteName', 'receiveAddressSnapshot', 'receive_site_name'], '待确认'), actionLabel: actionLabel(tone), canPublish: tone === 'pending' && groups.length > 0 && details.length > 0 }
}
function orderToWorkbenchItem(order = {}) {
  const id = text(order.id || order.orderNo || order.order_no || order.requestNo || order.request_no)
  if (!id) return null
  const tone = orderStatusTone(order)
  const details = orderDetails(order)
  const orderLabel = first(order, ['orderNo', 'order_no', 'requestNo', 'request_no', 'externalOrderId', 'external_order_id', 'requestKey', 'request_key'], '当前订单')
  return {
    id: `order-${id}`,
    task: order,
    order,
    title: first(order, ['title', 'name'], actionLabel(tone)),
    orderLabel,
    detailCount: details.length || Number(order.detailCount || order.detail_count || 0),
    statusLabel: statusLabel(tone, order),
    tone,
    supplierLabel: orderSupplierLabel(order),
    priceStatusLabel: first(order, ['priceStatusLabel', 'price_status_label', 'priceStatus', 'price_status'], '-'),
    nextStepLabel: nextStepLabel(tone),
    receiveLabel: first(order, ['receiveSiteName', 'receive_site_name', 'receiveAddressSnapshot', 'receive_address_snapshot'], '-'),
    actionLabel: actionLabel(tone),
    canPublish: false
  }
}
function workbenchItemKey(item = {}) { return compactText(item.orderLabel || item.id) }
function mergeWorkbenchItems(tasks = [], orders = []) {
  const rows = []
  const keys = new Set()
  ;[...tasks, ...orders].forEach((item) => {
    const key = workbenchItemKey(item)
    if (!key || keys.has(key)) return
    keys.add(key)
    rows.push(item)
  })
  return rows
}
function itemProjectLabel(item = {}) {
  const source = item.task || item.order || {}
  const payload = getRecord(source.payload || source.erpPayload || source.erp_payload) || {}
  return first(source, ['projectCode', 'project_code', 'projectNo', 'project_no', 'moldNo', 'mold_no'], first(payload, ['projectCode', 'project_code', 'projectNo', 'project_no', 'moldNo', 'mold_no'], item.orderLabel || '采购项目'))
}
function materialTagsForItem(item = {}) {
  const source = item.task || item.order || {}
  const details = item.order ? orderDetails(source) : taskDetails(source)
  const tags = new Set()
  details.forEach((row) => {
    const tag = first(row, ['materialType', 'material_type', 'category', 'type', 'classification'], '')
    if (tag) tags.add(tag)
  })
  return Array.from(tags).slice(0, 3)
}
function fixedGroupCount(item = {}) {
  const source = item.task || item.order || {}
  const groups = item.order ? getArray(source.splitGroups || getRecord(source.payload)?.splitGroups) : taskSplitGroups(source)
  return groups.length || (item.detailCount ? 1 : 0)
}
function buildWorkbenchProjects(items = []) {
  const projectMap = new Map()
  items.forEach((item) => {
    const projectLabel = itemProjectLabel(item)
    const orderLabel = item.orderLabel || '当前订单'
    if (!projectMap.has(projectLabel)) projectMap.set(projectLabel, new Map())
    const orderMap = projectMap.get(projectLabel)
    if (!orderMap.has(orderLabel)) orderMap.set(orderLabel, [])
    orderMap.get(orderLabel).push(item)
  })
  return Array.from(projectMap.entries()).map(([projectLabel, orderMap]) => {
    const orders = Array.from(orderMap.entries()).map(([orderLabel, orderItems]) => {
      const groups = orderItems.map((item) => ({
        id: item.id,
        item,
        title: item.title || item.actionLabel,
        fixedGroupLabel: `${fixedGroupCount(item)} 个固定分组`,
        detailLabel: `${item.detailCount || 0} 条明细`,
        statusLabel: item.statusLabel,
        tone: item.tone,
        actionLabel: item.canPublish ? '拆单处理' : item.actionLabel
      }))
      const sourceOrderItem = orderItems.find((item) => item.order)
      const sourceOrder = sourceOrderItem?.order || null
      const activeGroups = groups.filter((group) => group.tone !== 'done')
      const tone = activeGroups[0]?.tone || groups[0]?.tone || 'muted'
      const supplierQueue = sourceOrder ? visibleSupplierTasks(tone, supplierTasksFromOrder(sourceOrder)).map(normalizeSupplierQueueRow) : []
      return {
        id: `${projectLabel}:${orderLabel}`,
        label: orderLabel,
        materialTags: Array.from(new Set(orderItems.flatMap(materialTagsForItem))).slice(0, 3),
        groups,
        supplierQueue,
        supplierQueueTitle: supplierQueueTitle(tone),
        supplierQueueProgress: supplierQueue.length ? supplierQueueProgress(tone, supplierQueue) : '',
        progressLabel: supplierQueue.length ? supplierQueueProgress(tone, supplierQueue) : `${groups.filter((group) => group.tone === 'done').length}/${groups.length}`,
        statusLabel: activeGroups[0]?.statusLabel || groups[0]?.statusLabel || '待同步',
        tone
      }
    })
    const allGroups = orders.flatMap((order) => order.groups)
    const activeGroups = allGroups.filter((group) => group.tone !== 'done')
    return {
      id: projectLabel,
      label: projectLabel,
      orders,
      progressLabel: `${orders.filter((order) => order.tone === 'done').length}/${orders.length}`,
      statusLabel: activeGroups[0]?.statusLabel || allGroups[0]?.statusLabel || '待同步',
      tone: activeGroups[0]?.tone || allGroups[0]?.tone || 'muted'
    }
  })
}
function isWorkbenchProjectExpanded(id) { return expandedWorkbenchProjects.value[id] !== false }
function isWorkbenchOrderExpanded(id) { return expandedWorkbenchOrders.value[id] !== false }
function toggleWorkbenchProject(id) {
  expandedWorkbenchProjects.value = {
    ...expandedWorkbenchProjects.value,
    [id]: !isWorkbenchProjectExpanded(id)
  }
}
function toggleWorkbenchOrder(id) {
  expandedWorkbenchOrders.value = {
    ...expandedWorkbenchOrders.value,
    [id]: !isWorkbenchOrderExpanded(id)
  }
}

function quoteDetailRows(notification = {}) {
  const quoteResult = getRecord(notification.quoteResult || notification.quote_result) || {}
  return getArray(notification.details || notification.linePrices || notification.line_prices || quoteResult.linePrices || quoteResult.line_prices)
}
function quotePriceLabel(quoteResult = {}) {
  const price = quoteResult.finalConfirmedPrice ?? quoteResult.final_confirmed_price ?? quoteResult.price ?? quoteResult.totalPrice ?? quoteResult.total_price
  return price === undefined || price === null || price === '' ? '-' : String(price)
}
function quoteToItem(notification = {}) {
  const id = text(notification.id || notification.purchaseOrderId || notification.orderNo)
  if (!id) return null
  const supplierCount = Number(notification.supplierCount || notification.supplier_count || 0)
  const quoteCount = Number(notification.quoteCount || notification.quote_count || notification.receivedQuoteCount || 0)
  const quoteResult = getRecord(notification.quoteResult || notification.quote_result) || {}
  const details = quoteDetailRows(notification)
  return { id, raw: notification, purchaseOrderId: notification.purchaseOrderId || notification.purchase_order_id, supplierName: first(notification, ['supplierName', 'supplier_name', 'partnerName'], '供应商报价'), orderNo: first(notification, ['orderNo', 'order_no', 'requestNo'], '-'), detailCount: Number(notification.detailCount || notification.detail_count || details.length || 0), quoteRatio: supplierCount ? `${quoteCount}/${supplierCount}` : `${quoteCount}`, priceLabel: quotePriceLabel(quoteResult), deliveryLabel: first(quoteResult, ['deliveryDate', 'delivery_date', 'deliveryDays', 'delivery_days'], '-') }
}

function supplierReplyTone(status, item = {}) {
  const normalized = compactText(status).toLowerCase()
  if (item.exception || normalized.includes('exception')) return 'pending'
  if (normalized.includes('reject') || normalized.includes('refuse')) return 'pending'
  if (normalized.includes('accept')) return item.onTime === false ? 'active' : 'success'
  return 'active'
}
function supplierReplyStatusLabel(notification = {}) {
  const status = compactText(notification.status).toLowerCase()
  if (notification.exception || status.includes('exception')) return '异常反馈'
  if (status.includes('reject') || status.includes('refuse')) return '拒单'
  if (status.includes('accept')) return notification.onTime === false ? '接单-需关注' : '已接单'
  return compactText(notification.status) || '供应商回复'
}
function supplierReplyToItem(notification = {}) {
  const id = text(notification.id || notification.orderSupplierId || notification.orderNo)
  if (!id) return null
  const reply = getRecord(notification.reply) || {}
  const exception = getRecord(notification.exception)
  const statusLabel = supplierReplyStatusLabel(notification)
  const supplierName = first(notification, ['supplierName', 'supplier_name', 'partnerName'], '供应商')
  const orderNo = first(notification, ['orderNo', 'order_no', 'requestNo'], '-')
  const deliveryLabel = first(notification, ['deliveryDate', 'delivery_date', 'deliveryDays', 'delivery_days', 'deadlineDate'], '-')
  return { id, raw: notification, title: `${supplierName} · ${statusLabel}`, subtitle: [orderNo, notification.onTime === false ? '晚于订单交期' : '', first(reply, ['remark', 'message'], ''), first(exception || {}, ['reason', 'message', 'remark'], '')].filter(Boolean).join(' · ') || '供应商已回复', statusLabel, tone: supplierReplyTone(notification.status, notification), supplierName, orderNo, deliveryLabel }
}
function supplierOrderStatusLabel(notification = {}) {
  const kind = compactText(notification.kind).toLowerCase()
  const status = compactText(notification.status).toLowerCase()
  if (kind === 'shipment' || status.includes('ship') || notification.deliveryNo) return '已发货'
  if (kind === 'published' || status.includes('published')) return '已发布'
  if (status.includes('accept')) return '已接单'
  return compactText(notification.status || notification.kind) || '订单动态'
}
function supplierOrderTone(notification = {}) {
  const label = supplierOrderStatusLabel(notification)
  if (label.includes('发货')) return 'success'
  if (label.includes('发布')) return 'active'
  return 'done'
}
function supplierOrderToItem(notification = {}) {
  const id = text(notification.id || notification.orderSupplierId || notification.purchaseOrderId || notification.orderNo)
  if (!id) return null
  const supplierName = first(notification, ['supplierName', 'supplier_name', 'partnerName'], '供应商')
  const orderNo = first(notification, ['orderNo', 'order_no', 'requestNo'], '-')
  const statusLabel = supplierOrderStatusLabel(notification)
  return { id, raw: notification, title: `${supplierName} · ${statusLabel}`, subtitle: [orderNo, first(notification, ['deliveryNo', 'delivery_no', 'logisticsNo', 'logistics_no'], ''), first(notification, ['eventAt', 'event_at', 'publishedAt', 'published_at'], '')].filter(Boolean).join(' · ') || '供应商订单动态', statusLabel, tone: supplierOrderTone(notification), supplierName, orderNo, eventLabel: first(notification, ['deliveryNo', 'delivery_no', 'kind', 'status'], statusLabel) }
}

function normalizeSessionSummary(session = {}) { return { sessionId: String(session.sessionId || session.session_id || ''), title: session.title || '采购主管对话', updatedAt: session.updatedAt || session.updated_at || new Date().toISOString(), roleResidentKey: session.roleResidentKey || session.role_resident_key || null, conversationKind: session.conversationKind || 'chat' } }
function loadLocalSessions() { const rows = uni.getStorageSync(STORAGE_KEY); localSessions.value = (Array.isArray(rows) ? rows : []).map(normalizeSessionSummary).filter((item) => item.sessionId).sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()) }
function saveLocalSessions() { uni.setStorageSync(STORAGE_KEY, localSessions.value.slice(0, 50)) }
function upsertLocalSession(session = {}) { const item = normalizeSessionSummary(session); if (!item.sessionId) return; localSessions.value = [item, ...localSessions.value.filter((row) => row.sessionId !== item.sessionId)].slice(0, 50); saveLocalSessions() }
function removeLocalSession(value) { localSessions.value = localSessions.value.filter((item) => item.sessionId !== value); saveLocalSessions() }
function dateGroup(value) { const date = new Date(value); if (Number.isNaN(date.getTime())) return '更早'; const start = new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()).getTime(); const target = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime(); const diff = Math.floor((start - target) / 86400000); return diff <= 0 ? '今天' : diff === 1 ? '昨天' : diff <= 7 ? '近七天' : '更早' }
function formatRelativeTime(value) { const date = new Date(value); if (Number.isNaN(date.getTime())) return ''; const diff = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000)); return diff < 1 ? '刚刚' : diff < 60 ? `${diff} 分钟` : diff < 1440 ? `${Math.floor(diff / 60)} 小时` : `${Math.floor(diff / 1440)} 天` }
function formatTime(value) { if (!value) return '-'; const date = new Date(value); if (Number.isNaN(date.getTime())) return String(value).slice(0, 16); const pad = (n) => String(n).padStart(2, '0'); return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}` }

function openGroupDetail(item) {
  popupTitle.value = `${item.orderLabel} · ${item.title}`
  popupSubtitle.value = `${item.detailCount} 条明细`
  const detailRows = item.order ? orderDetails(item.order) : taskDetails(item.task)
  popupRows.value = detailRows.map((row) => ({ title: first(row, ['materialName', 'itemName', 'name', '名称'], first(row, ['materialNo', 'itemCode', 'code'], '物料明细')), subtitle: [first(row, ['specification', 'spec', 'model'], ''), first(row, ['quantity', 'qty', '数量'], ''), first(row, ['unit', '单位'], '')].filter(Boolean).join(' · ') }))
  detailPopup.value?.open('bottom')
}
function openQuoteDetail(item) {
  popupTitle.value = `${item.orderNo} · ${item.supplierName}`
  popupSubtitle.value = `${item.detailCount} 条报价明细`
  popupRows.value = quoteDetailRows(item.raw).map((row) => ({ title: first(row, ['materialName', 'itemName', 'name'], first(row, ['materialNo', 'itemCode', 'code'], '报价明细')), subtitle: [first(row, ['price', 'unitPrice', 'quotePrice'], ''), first(row, ['quantity', 'qty'], ''), first(row, ['deliveryDate', 'leadTime'], '')].filter(Boolean).join(' · ') }))
  detailPopup.value?.open('bottom')
}
function openSupplierReplyDetail(item) {
  const reply = getRecord(item.raw.reply) || {}
  const exception = getRecord(item.raw.exception) || {}
  popupTitle.value = `${item.orderNo} · ${item.supplierName}`
  popupSubtitle.value = item.statusLabel
  popupRows.value = [
    { title: '回复状态', subtitle: item.statusLabel },
    { title: '交付时间', subtitle: item.deliveryLabel },
    { title: '是否按期', subtitle: item.raw.onTime === true ? '按期' : item.raw.onTime === false ? '晚于交期' : '-' },
    { title: '备注', subtitle: first(reply, ['remark', 'message'], '-') },
    { title: '异常原因', subtitle: first(exception, ['reason', 'message', 'remark'], '-') }
  ].filter((row) => row.subtitle && row.subtitle !== '-')
  detailPopup.value?.open('bottom')
}
function openSupplierOrderDetail(item) {
  popupTitle.value = `${item.orderNo} · ${item.supplierName}`
  popupSubtitle.value = item.statusLabel
  popupRows.value = [
    { title: '订单动态', subtitle: item.statusLabel },
    { title: '供应商', subtitle: item.supplierName },
    { title: '发货单', subtitle: first(item.raw, ['deliveryNo', 'delivery_no'], '-') },
    { title: '数量', subtitle: first(item.raw, ['quantity', 'totalQuantity', 'total_quantity'], '-') },
    { title: '物流/车牌', subtitle: first(item.raw, ['logisticsNo', 'logistics_no', 'vehicleNo', 'vehicle_no'], '-') },
    { title: '预计到货', subtitle: first(item.raw, ['expectedArrivalTime', 'expected_arrival_time', 'arrivalTime'], '-') }
  ].filter((row) => row.subtitle && row.subtitle !== '-')
  detailPopup.value?.open('bottom')
}
function closeDetailPopup() { detailPopup.value?.close() }
function fillPrompt(item) { inputText.value = `请帮我处理${item.orderLabel}的${item.actionLabel}，重点看${item.nextStepLabel}。`; scrollBottom() }
function handleWorkbenchPrimary(item) {
  if (item.canPublish || item.tone === 'pending') {
    openGroupDetail(item)
    return
  }
  fillPrompt(item)
}
function fillQuoteDecisionPrompt(item) { inputText.value = `请帮我决策${item.orderNo}的供应商报价，供应商：${item.supplierName}，已收报价：${item.quoteRatio}。`; scrollBottom() }
function fillSupplierReplyPrompt(item) { inputText.value = `请帮我跟进${item.orderNo}的供应商回复，供应商：${item.supplierName}，状态：${item.statusLabel}。`; scrollBottom() }
function fillSupplierOrderPrompt(item) { inputText.value = `请帮我跟进${item.orderNo}的供应商订单动态，供应商：${item.supplierName}，动态：${item.statusLabel}。`; scrollBottom() }

function notificationById(list, id) {
  const key = compactText(id)
  if (!key) return null
  return getArray(list).find((item) => compactText(item?.id) === key) || null
}
function messageNoticeCards(message = {}) {
  const cards = []
  const quote = notificationById(sessionState.value.buyer_quote_notifications, message.buyerQuoteNotificationId)
  if (quote) cards.push(quoteNoticeCard(quote))
  const reply = notificationById(sessionState.value.buyer_supplier_reply_notifications, message.buyerSupplierReplyNotificationId)
  if (reply) cards.push(supplierReplyNoticeCard(reply))
  const order = notificationById(sessionState.value.buyer_supplier_order_notifications, message.buyerSupplierOrderNotificationId)
  if (order) cards.push(supplierOrderNoticeCard(order))
  return cards.filter(Boolean)
}
function quoteNoticeCard(notification) {
  const item = quoteToItem(notification)
  if (!item) return null
  return { id: `quote-${item.id}`, type: 'quote', raw: notification, title: `${item.supplierName} 已报价`, subtitle: `${item.orderNo} · 已收 ${item.quoteRatio}`, statusLabel: '报价', tone: 'success', actionLabel: '查看报价', fields: [{ label: '明细', value: `${item.detailCount}` }, { label: '报价', value: item.priceLabel }, { label: '交期', value: item.deliveryLabel }] }
}
function supplierReplyNoticeCard(notification) {
  const item = supplierReplyToItem(notification)
  if (!item) return null
  return { id: `reply-${item.id}`, type: 'reply', raw: notification, title: item.title, subtitle: item.subtitle, statusLabel: item.statusLabel, tone: item.tone, actionLabel: '查看回复', fields: [{ label: '订单', value: item.orderNo }, { label: '交期', value: item.deliveryLabel }, { label: '供应商', value: item.supplierName }] }
}
function supplierOrderNoticeCard(notification) {
  const item = supplierOrderToItem(notification)
  if (!item) return null
  return { id: `order-${item.id}`, type: 'supplier_order', raw: notification, title: item.title, subtitle: item.subtitle, statusLabel: item.statusLabel, tone: item.tone, actionLabel: '查看动态', fields: [{ label: '订单', value: item.orderNo }, { label: '动态', value: item.eventLabel }, { label: '供应商', value: item.supplierName }] }
}
function openMessageNoticeCard(card) {
  if (card.type === 'quote') { const item = quoteToItem(card.raw); if (item) openQuoteDetail(item); return }
  if (card.type === 'reply') { const item = supplierReplyToItem(card.raw); if (item) openSupplierReplyDetail(item); return }
  if (card.type === 'supplier_order') { const item = supplierOrderToItem(card.raw); if (item) openSupplierOrderDetail(item) }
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
function messageWidgetsToRender(message) {
  return getArray(message.widgets).filter((widget) => {
    if (!widget) return false
    if (message.approvalDetail && isApprovalDetailWidget(widget)) return false
    if (widget.type === 'procurement.purchase_manager_approval.list') return false
    if (widget.type === 'procurement.design_manager_approval.list') return false
    if (widget.type === 'procurement.purchase_manager_approval.result') return false
    if (widget.type === 'procurement.design_manager_approval.result') return false
    return true
  })
}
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
function detailTableStyle(detail) { return { width: `${Math.max(detail?.columns?.length || 0, 4) * 180}rpx` } }
function detailRowStyle(detail) { return { gridTemplateColumns: `repeat(${Math.max(detail?.columns?.length || 1, 1)}, minmax(0, 1fr))` } }
function uiActionLabel(action) { return compactText(action?.title || action?.label || action?.actionType || action?.action_type) || '待处理动作' }
function uiActionDescription(action) { return compactText(action?.description || action?.desc || action?.prompt) }
function uiActionClass(action) { const risk = compactText(action?.riskLevel || action?.risk_level || 'low').toLowerCase(); if (risk === 'high') return 'risk-high'; if (risk === 'medium') return 'risk-medium'; return 'risk-low' }
function uiActionPrompt(action) { const payload = getRecord(action?.payload) || {}; return compactText(action?.prompt || action?.question || payload.prompt || payload.question || action?.title || action?.label) }
function canRunUiAction(action) { return compactText(action?.actionType || action?.action_type) === 'chat.suggested_question.send' && Boolean(uiActionPrompt(action)) }
function handleUiAction(action) { if (!canRunUiAction(action) || busy.value) return; inputText.value = uiActionPrompt(action); scrollBottom() }
function shouldShowInteractionCard(message) {
  if (!message?.interaction) return false
  const actionType = compactText(message.interaction.actionType || message.interaction.action_type)
  if (actionType === 'procurement.approval.action' && message.approvalDetail) return false
  if (actionType === 'procurement.approval.detail.open') return false
  return true
}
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

async function ensureCurrentSession(title = '采购主管对话', options = {}) {
  const applyCreatedSession = options.applyCreatedSession !== false
  if (currentMode.value === 'chat' && sessionId.value) return sessionId.value
  const res = await purchaseManagerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '创建采购主管 AI 对话失败'); return '' }
  sessionId.value = res.data?.session_id || ''
  currentMode.value = 'chat'
  roleQueueSummary.value = null
  upsertLocalSession({ sessionId: sessionId.value, title: res.data?.title || title, updatedAt: new Date().toISOString() })
  if (applyCreatedSession) applySession(res)
  return sessionId.value
}
async function ensureResidentSession() {
  const res = await purchaseManagerAiConversationApi.getResidentSession()
  if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '加载采购主管 AI 对话失败'); return '' }
  residentSessionId.value = res.data?.session_id || residentSessionId.value
  sessionId.value = ''
  currentMode.value = 'resident'
  applyStateOnly(res)
  messages.value = []
  return residentSessionId.value
}
async function loadResidentProjection() {
  const previousMode = currentMode.value
  const previousSessionId = sessionId.value
  const res = await purchaseManagerAiConversationApi.getResidentSession()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载采购主管待办失败')
    return ''
  }
  residentSessionId.value = res.data?.session_id || residentSessionId.value
  mergeResidentProjection(res)
  currentMode.value = previousMode
  sessionId.value = previousSessionId
  return residentSessionId.value
}
async function loadRoleQueueSummary() {
  const res = await purchaseManagerAiConversationApi.getRoleQueueSummary()
  roleQueueSummary.value = res.code === API_CODE_SUCCESS ? res.data : null
}
async function loadPurchaseWorkbenchOrders() {
  purchaseWorkbenchLoading.value = true
  purchaseWorkbenchError.value = ''
  try {
    const res = await purchaseAiWorkbenchApi.listPurchaseOrders()
    if (res.code !== API_CODE_SUCCESS) {
      purchaseWorkbenchError.value = res.message || '采购工作台读取失败'
      return
    }
    purchaseWorkbenchOrders.value = getArray(res.data)
  } finally {
    purchaseWorkbenchLoading.value = false
  }
}
async function refreshResidentTodo() {
  loading.value = true
  try {
    await Promise.all([ensureResidentSession(), loadRoleQueueSummary()])
    if (residentSessionId.value) await refreshApprovalInbox()
    if (purchaseWorkbenchOpen.value) await loadPurchaseWorkbenchOrders()
  } finally {
    loading.value = false
  }
}
async function loadCurrentSession({ stateOnly = false } = {}) {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  const res = await purchaseManagerAiConversationApi.getSession(id)
  if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '加载会话失败'); return }
  if (stateOnly) applyStateOnly(res)
  else applySession(res)
}
async function refreshWorkbench() {
  if (currentMode.value === 'resident') {
    purchaseWorkbenchOpen.value = true
    await refreshResidentTodo()
  }
  else {
    purchaseWorkbenchOpen.value = true
    if (!sessionId.value) await ensureCurrentSession('采购主管对话', { applyCreatedSession: false })
    await Promise.all([
      loadResidentProjection(),
      loadPurchaseWorkbenchOrders(),
      sessionId.value ? refreshApprovalInbox() : Promise.resolve()
    ])
    if (sessionId.value) await loadCurrentSession({ stateOnly: true })
  }
}
async function togglePurchaseWorkbench() {
  purchaseWorkbenchOpen.value = !purchaseWorkbenchOpen.value
  if (purchaseWorkbenchOpen.value && !purchaseWorkbenchOrders.value.length) {
    await refreshWorkbench()
  }
}
async function refreshChatAssistPanels() {
  if (!sessionId.value) return
  await loadResidentProjection()
  if (purchaseWorkbenchOpen.value) await loadPurchaseWorkbenchOrders()
  if (sessionId.value) await refreshApprovalInbox()
  await loadCurrentSession({ stateOnly: true })
}
async function refreshApprovalInbox() {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  workflowSubmitting.value = true
  try {
    const res = await purchaseManagerAiConversationApi.bootstrapApproval(id)
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '审批待办刷新失败'); return }
    applyStateOnly(res)
    await loadCurrentSession({ stateOnly: true })
  } finally {
    workflowSubmitting.value = false
  }
}
async function openApprovalTodo(row, { popup = false } = {}) {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  workflowSubmitting.value = true
  try {
    const res = await purchaseManagerAiConversationApi.openApprovalDetail(id, approvalOpenPayload(row))
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '审批详情打开失败'); return }
    if (popup) {
      await loadCurrentSession({ stateOnly: true })
      activeApprovalDetail.value = approvalDetailFromState(sessionState.value.purchase_manager_approval)
      activeApprovalInteraction.value = approvalActionInteractionFromState(sessionState.value.purchase_manager_approval)
      if (!activeApprovalDetail.value || !activeApprovalRows.value.length) {
        const result = approvalDetailFromResponse(res)
        activeApprovalDetail.value = result.detail
        activeApprovalInteraction.value = result.interaction
      }
      approvalPopup.value?.open('bottom')
    } else {
      await loadCurrentSession()
    }
  } finally {
    workflowSubmitting.value = false
  }
}
async function openApprovalTodoPopup(row) { await openApprovalTodo(row, { popup: true }) }
function closeApprovalPopup() { approvalPopup.value?.close() }
async function submitApprovalWithInteraction(interaction, action) {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id || interaction?.actionType !== 'procurement.approval.action') return
  workflowSubmitting.value = true
  try {
    const values = getRecord(interaction.values) || {}
    const payload = { ...values, action, approved: action === 'approve', comment: action === 'reject' ? '采购主管驳回' : '采购主管通过' }
    const res = await purchaseManagerAiConversationApi.submitApprovalAction(id, payload)
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || '审批提交失败'); return }
    closeApprovalPopup()
    if (currentMode.value === 'resident') {
      applyStateOnly(res)
      await loadCurrentSession({ stateOnly: true })
    } else {
      await loadCurrentSession()
    }
    toast.showSuccessToast(action === 'approve' ? '已通过' : '已驳回')
  } finally {
    workflowSubmitting.value = false
  }
}
async function submitApprovalFromMessage(message, action) { if (canSubmitApproval(message)) await submitApprovalWithInteraction(message.interaction, action) }
async function submitActiveApproval(action) { await submitApprovalWithInteraction(activeApprovalInteraction.value, action) }
async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || busy.value) return
  if (currentMode.value !== 'chat') {
    toast.showErrorToast('待办事项页不支持发送消息，请先新建对话')
    return
  }
  const shouldResetMessages = currentMode.value !== 'chat' || !sessionId.value
  const optimisticMessage = { role: 'user', content, createdAt: new Date().toISOString() }
  sending.value = true
  inputText.value = ''
  messages.value = shouldResetMessages ? [optimisticMessage] : [...messages.value, optimisticMessage]
  scrollBottom()
  try {
    const id = await ensureCurrentSession(content.slice(0, 30) || '采购主管对话', { applyCreatedSession: false })
    if (!id) return
    const res = await purchaseManagerAiConversationApi.sendMessage(id, content, [])
    if (res.code !== API_CODE_SUCCESS) { toast.showErrorToast(res.message || 'AI 回复失败'); return }
    await loadCurrentSession()
    if (currentMode.value === 'chat') upsertLocalSession({ sessionId: sessionId.value, title: content.slice(0, 30) || '采购主管对话', updatedAt: new Date().toISOString() })
  } finally {
    sending.value = false
  }
}
function openSessionDrawer() { loadLocalSessions(); sessionDrawer.value?.open('left') }
function closeSessionDrawer() { sessionDrawer.value?.close() }
async function openResidentSession() { closeSessionDrawer(); purchaseWorkbenchOpen.value = true; await refreshResidentTodo() }
async function startNewChat() {
  currentMode.value = 'chat'
  sessionId.value = ''
  roleQueueSummary.value = null
  sessionState.value = {}
  messages.value = []
  inputText.value = ''
  purchaseWorkbenchOpen.value = true
  closeSessionDrawer()
  loading.value = true
  try {
    await ensureCurrentSession('采购主管对话', { applyCreatedSession: false })
    await Promise.all([loadResidentProjection(), loadPurchaseWorkbenchOrders()])
    if (sessionId.value) await refreshApprovalInbox()
    if (sessionId.value) await loadCurrentSession({ stateOnly: true })
  } finally {
    loading.value = false
  }
}
async function openHistorySession(item) {
  if (!item.sessionId) return
  currentMode.value = 'chat'
  purchaseWorkbenchOpen.value = true
  sessionId.value = item.sessionId
  closeSessionDrawer()
  loading.value = true
  try {
    await loadCurrentSession()
    await Promise.all([loadResidentProjection(), loadPurchaseWorkbenchOrders()])
    await refreshApprovalInbox()
    await loadCurrentSession({ stateOnly: true })
    upsertLocalSession({ ...item, updatedAt: new Date().toISOString() })
  } finally {
    loading.value = false
  }
}
async function deleteHistorySession(item) { if (!item.sessionId) return; const res = await purchaseManagerAiConversationApi.deleteSession(item.sessionId); if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) { toast.showErrorToast(res.message || '删除会话失败'); return } removeLocalSession(item.sessionId); if (currentMode.value === 'chat' && sessionId.value === item.sessionId) startNewChat() }
function messageKey(message, index) { return message.id || `${message.role}-${message.createdAt || index}-${index}` }
function scrollBottom() { nextTick(() => { scrollIntoView.value = ''; nextTick(() => { scrollIntoView.value = 'message-bottom' }) }) }
async function initPage() {
  const ok = await authGuard(['ai:procurementConversation:purchaseManager', 'purchase:approval:list', 'purchase:approval:approve', 'purchase:decision:list', 'purchase:order:list', 'purchase:workbench:list', 'purchase:request:list'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await refreshResidentTodo()
}
onLoad(initPage)
onShow(() => { if (initialized.value) { if (currentMode.value === 'resident') refreshResidentTodo(); else if (sessionId.value) refreshChatAssistPanels() } })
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
.intro-panel,.workbench-panel { margin:0 32rpx 24rpx; }
.entry-badge { display:block; width:max-content; max-width:100%; margin-bottom:8rpx; padding:5rpx 16rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:21rpx; font-weight:800; box-sizing:border-box; }
.intro-title { display:block; font-size:42rpx; line-height:1.22; font-weight:900; color:#0f172a; }
.intro-desc { display:block; margin-top:8rpx; font-size:24rpx; line-height:1.45; color:#475569; }
.todo-summary-card { margin-top:18rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); }
.todo-summary-card > view { flex:1; min-width:0; }
.todo-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; }
.todo-summary-items { margin-top:12rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.todo-summary-items text { max-width:100%; padding:6rpx 12rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.todo-refresh,.workbench-refresh,.approval-refresh { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.todo-refresh text { color:#334155; font-size:22rpx; }
.workbench-entry-card { margin-top:18rpx; padding:18rpx 20rpx; border:1rpx solid #d9e2ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:16rpx; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); box-sizing:border-box; }
.workbench-entry-card > view { flex:1; min-width:0; }
.workbench-entry-title { display:block; color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.workbench-entry-desc { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.45; }
.workbench-entry-btn { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 16rpx; border:1rpx solid #93c5fd; border-radius:12rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; gap:8rpx; box-sizing:border-box; }
.workbench-entry-btn.active { border-color:#2563eb; background:#dbeafe; }
.workbench-entry-btn text { color:#1d4ed8; font-size:22rpx; font-weight:900; white-space:nowrap; }
.approval-panel,.workbench-panel { padding:18rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.approval-panel { margin:0 32rpx 24rpx; }
.approval-head,.workbench-head,.workbench-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.purchase-todo-head-main { flex:1; min-width:0; display:flex; align-items:flex-start; gap:14rpx; }
.workbench-head-icon { flex:0 0 auto; width:42rpx; height:42rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.approval-title,.workbench-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.approval-subtitle,.workbench-subtitle,.workbench-card-meta { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.approval-list { margin-top:14rpx; display:flex; flex-wrap:wrap; gap:10rpx; }
.workbench-list { margin-top:14rpx; display:grid; gap:14rpx; }
.purchase-error-box,.purchase-empty-box { margin-top:14rpx; padding:18rpx; border-radius:12rpx; box-sizing:border-box; }
.purchase-error-box { border:1rpx solid #fecaca; background:#fef2f2; }
.purchase-error-box text { color:#b91c1c; font-size:22rpx; line-height:1.45; }
.purchase-empty-box { border:1rpx dashed #cbd5e1; background:#f8fafc; text-align:center; }
.purchase-empty-box text { color:#64748b; font-size:22rpx; line-height:1.45; }
.workbench-tree { margin-top:14rpx; display:grid; gap:12rpx; }
.workbench-project { display:grid; gap:8rpx; }
.workbench-order { margin-left:18rpx; display:grid; gap:8rpx; }
.workbench-node { min-width:0; min-height:58rpx; padding:12rpx 14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.workbench-node:active { background:#f1f5f9; }
.workbench-node.project { border:0; padding:6rpx 2rpx; background:transparent; }
.workbench-node.project:active { background:transparent; opacity:.72; }
.node-main { flex:1; min-width:0; display:flex; align-items:center; gap:10rpx; }
.node-title { min-width:0; color:#0f172a; font-size:25rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.node-side { flex:0 0 auto; display:flex; align-items:center; justify-content:flex-end; gap:8rpx; }
.node-side > text:first-child { color:#64748b; font-size:21rpx; }
.material-tag { flex:0 0 auto; padding:3rpx 10rpx; border:1rpx solid #93c5fd; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:19rpx; font-weight:800; }
.workbench-group-row { margin-left:36rpx; padding:14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:10rpx; box-sizing:border-box; }
.group-main { flex:1; min-width:0; display:flex; align-items:center; gap:10rpx; flex-wrap:wrap; }
.group-title { color:#0f172a; font-size:23rpx; font-weight:900; }
.group-meta { color:#64748b; font-size:21rpx; }
.supplier-queue-card { margin-left:36rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; overflow:hidden; }
.supplier-queue-head { min-height:58rpx; padding:12rpx 14rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; gap:12rpx; box-sizing:border-box; }
.supplier-queue-title { color:#0f172a; font-size:23rpx; font-weight:900; }
.supplier-queue-summary { flex:0 0 auto; color:#334155; font-size:21rpx; }
.supplier-queue-list { background:#fff; }
.supplier-queue-row { display:grid; grid-template-columns:minmax(170rpx, 1.45fr) minmax(110rpx, .9fr) minmax(80rpx, .7fr); gap:10rpx; padding:14rpx; border-top:1rpx solid #eef2f7; box-sizing:border-box; }
.supplier-queue-row:first-child { border-top:0; }
.supplier-queue-row view { min-width:0; }
.supplier-name,.supplier-status { display:block; color:#0f172a; font-size:22rpx; font-weight:900; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.supplier-meta { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-item { flex:0 1 auto; max-width:100%; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; box-sizing:border-box; display:flex; align-items:center; gap:8rpx; }
.approval-item text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-item text:first-child { color:#1d4ed8; font-size:23rpx; font-weight:900; }
.approval-item text:last-child { color:#64748b; font-size:20rpx; }
.workbench-card,.quote-card { padding:16rpx; border:1rpx solid #e2e8f0; border-radius:14rpx; background:#f8fafc; }
.workbench-card-title { display:block; color:#0f172a; font-size:25rpx; font-weight:900; }
.status-pill { flex:0 0 auto; padding:6rpx 12rpx; border-radius:999rpx; font-size:20rpx; font-weight:900; background:#e2e8f0; color:#475569; }
.status-pill.pending { background:#fef3c7; color:#92400e; }
.status-pill.active { background:#dbeafe; color:#1d4ed8; }
.status-pill.success { background:#dcfce7; color:#166534; }
.status-pill.accepting { background:#ccfbf1; color:#0f766e; }
.status-pill.done { background:#e0f2fe; color:#0369a1; }
.workbench-grid,.notice-mini-grid { margin-top:14rpx; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.workbench-grid view,.notice-mini-grid view { min-width:0; padding:10rpx; border-radius:10rpx; background:#fff; }
.workbench-grid text:first-child,.notice-mini-grid text:first-child { display:block; color:#94a3b8; font-size:20rpx; }
.workbench-grid text:last-child,.notice-mini-grid text:last-child { display:block; margin-top:4rpx; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.card-actions,.approval-actions { margin-top:14rpx; display:flex; justify-content:flex-end; gap:10rpx; }
.plain-action,.primary-action,.approve-btn,.reject-btn { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border-radius:12rpx; font-size:22rpx; font-weight:900; }
.compact-action { flex:0 0 auto; height:50rpx; min-height:50rpx; padding:0 14rpx; font-size:21rpx; }
.plain-action { border:1rpx solid #dbe4ef; background:#fff; color:#334155; }
.primary-action,.approve-btn { border:0; background:#2563eb; color:#fff; }
.reject-btn { border:1rpx solid #fecaca; background:#fef2f2; color:#b91c1c; }
.primary-action[disabled],.approve-btn[disabled],.reject-btn[disabled] { background:#e5e7eb; color:#94a3b8; border-color:#e5e7eb; opacity:1; }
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
.approval-detail-card,.message-notice-card,.ai-widget-card,.interaction-card { width:100%; margin-top:12rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.approval-detail-head,.message-notice-head,.ai-widget-head,.interaction-head { min-width:0; display:flex; align-items:flex-start; justify-content:space-between; gap:10rpx; }
.approval-detail-head > view,.message-notice-head > view,.interaction-head > view { flex:1; min-width:0; display:grid; gap:4rpx; }
.approval-detail-head text:first-child,.message-notice-title,.interaction-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.approval-detail-head text:nth-child(2),.message-notice-subtitle,.interaction-message { display:block; color:#64748b; font-size:21rpx; line-height:1.45; word-break:break-word; }
.approval-detail-head > text,.message-notice-head > text,.interaction-risk { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.detail-table-scroll,.ai-widget-table-scroll { width:100%; min-width:0; }
.detail-table,.ai-widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.detail-row,.ai-widget-row { display:grid; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.detail-row:last-child,.ai-widget-row:last-child { border-bottom:0; }
.detail-row text,.ai-widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.detail-row text:last-child,.ai-widget-row text:last-child { border-right:0; }
.table-head,.ai-widget-row-head { background:#f8fafc; }
.table-head text,.ai-widget-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.preview-empty,.ai-widget-empty { display:block; padding:18rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; color:#94a3b8; font-size:22rpx; text-align:center; }
.message-notice-card.success { border-color:#bbf7d0; background:#f0fdf4; }
.message-notice-card.active { border-color:#bfdbfe; background:#eff6ff; }
.message-notice-card.pending { border-color:#fed7aa; background:#fff7ed; }
.message-notice-grid { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8rpx; }
.message-notice-grid view { min-width:0; padding:10rpx; border-radius:10rpx; background:rgba(255,255,255,.76); border:1rpx solid rgba(148,163,184,.22); }
.message-notice-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.message-notice-grid text:first-child { color:#64748b; font-size:19rpx; }
.message-notice-grid text:last-child { margin-top:3rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.widget-stack,.ui-action-list,.interaction-options { width:100%; margin-top:12rpx; display:grid; gap:10rpx; }
.ai-widget-icon,.ui-action-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; }
.ai-widget-title-wrap,.ui-action-body { flex:1; min-width:0; display:grid; gap:3rpx; }
.ai-widget-title,.ui-action-title { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.ai-widget-subtitle,.ui-action-desc { display:block; color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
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
.ui-action-chip { padding:12rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; display:flex; align-items:flex-start; gap:10rpx; box-sizing:border-box; }
.ui-action-chip.clickable { background:#eff6ff; border-color:#bfdbfe; }
.ui-action-chip.risk-medium,.interaction-card.risk-medium { border-color:#fed7aa; background:#fff7ed; }
.ui-action-chip.risk-high,.interaction-card.risk-high { border-color:#fecaca; background:#fef2f2; }
.risk-medium .interaction-risk { background:#ffedd5; color:#c2410c; }
.risk-high .interaction-risk { background:#fee2e2; color:#b91c1c; }
.interaction-summary { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.interaction-summary view,.interaction-options view { min-width:0; padding:10rpx; border-radius:10rpx; background:#f8fafc; border:1rpx solid #e2e8f0; }
.interaction-summary text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.interaction-summary text:first-child,.interaction-options text:last-child { color:#64748b; font-size:19rpx; }
.interaction-summary text:last-child,.interaction-options text:first-child { margin-top:3rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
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
.detail-popup,.approval-popup { height:78vh; max-height:78vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.popup-head { flex:0 0 auto; display:flex; align-items:flex-start; gap:16rpx; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.popup-title-wrap { flex:1; min-width:0; }
.popup-title { display:block; color:#0f172a; font-size:29rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.popup-close { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:0; border-radius:50%; background:#f1f5f9; display:flex; align-items:center; justify-content:center; }
.popup-body { flex:1; min-height:0; height:0; overflow:hidden; }
.popup-body-inner { padding:18rpx 0 42rpx; }
.detail-line { padding:14rpx 0; border-bottom:1rpx solid #e2e8f0; }
.detail-line text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.detail-line text:last-child { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.4; }
.popup-actions { flex:0 0 auto; margin:0 -24rpx calc(-24rpx - env(safe-area-inset-bottom)); padding:18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:rgba(255,255,255,.96); box-shadow:0 -10rpx 28rpx rgba(15,23,42,.08); }
button::after { border:0; }
</style>
