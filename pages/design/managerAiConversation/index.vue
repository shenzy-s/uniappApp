<template>
  <view class="page">
    <workbench-reminder />

    <view class="chat-head">
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">{{ pageTitle }}</text>
        <text class="chat-subtitle">{{ pageSubtitle }}</text>
      </view>
      <button class="icon-btn" @click="startNewChat">
        <uni-icons type="plusempty" size="18" color="#2563eb" />
      </button>
    </view>

    <scroll-view class="message-scroll" scroll-y :scroll-into-view="scrollIntoView" :scroll-with-animation="true">
      <view class="message-content-inner">
        <view v-if="currentMode === 'chat'" class="intro-panel">
          <text class="entry-badge">{{ roleEntryLabel }}</text>
          <text class="intro-title">{{ currentMode === 'resident' ? '设计主管待办事项' : currentMode === 'orderCenter' ? '订单中心' : '设计主管工作台' }}</text>
          <text class="intro-desc">{{ currentMode === 'orderCenter' ? '采购申请、订单、发货、入库、对账链路按订单中心同步。' : '审批待办、审批详情和处理意见按主管角色收口。' }}</text>
          <view v-if="currentMode === 'chat'" class="role-skill-tags">
            <text v-for="label in roleFeatureLabels" :key="label">{{ label }}</text>
          </view>
          <view v-if="currentMode === 'resident'" class="todo-summary-card">
            <view>
              <text class="todo-title">{{ todoSummaryTitle }}</text>
              <text class="todo-subtitle">{{ todoSummarySubtitle }}</text>
              <view v-if="todoSummaryItems.length" class="todo-summary-items">
                <text v-for="item in todoSummaryItems" :key="item.id || item.title">{{ item.title }}{{ item.subtitle ? ` · ${item.subtitle}` : '' }}</text>
              </view>
            </view>
            <button class="todo-refresh" :disabled="workflowSubmitting || loading" @click="refreshResidentTodo">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>{{ loading ? '刷新中' : '刷新' }}</text>
            </button>
          </view>
          <view v-if="currentMode === 'resident'" class="workbench-note">
            <text>设计主管工作台</text>
            <text>审批待办、审批详情和处理意见按主管角色收口。</text>
          </view>
          <view class="role-action-list">
            <button class="role-action-btn" @click="openDesignOrderPage">
              <view class="role-action-icon">
                <uni-icons type="list" size="17" color="#2563eb" />
              </view>
              <view class="role-action-body">
                <text>设计订单</text>
                <text>进入设计订单列表，查看图纸导入后的采购流转状态</text>
              </view>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </button>
            <button class="role-action-btn" @click="openOrderCenter">
              <view class="role-action-icon">
                <uni-icons type="list" size="17" color="#2563eb" />
              </view>
              <view class="role-action-body">
                <text>订单中心</text>
                <text>查看采购申请、订单、发货、入库和对账链路</text>
              </view>
              <uni-icons type="right" size="16" color="#94a3b8" />
            </button>
          </view>
          <view v-if="currentMode === 'chat'" class="guide-line">
            <view class="guide-card">
              <view class="guide-icon">
                <uni-icons type="checkbox" size="17" color="#2563eb" />
              </view>
              <text>可以读取设计主管审批待办，查看采购申请详情，并提交通过或驳回意见。</text>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'resident'" class="todo-page-heading">
          <view>
            <text class="todo-page-title">设计主管待办事项</text>
            <text class="todo-page-subtitle">当前待办任务与审批工具</text>
          </view>
          <view class="todo-notification-pill">
            <uni-icons type="notification" size="15" color="#2563eb" />
            <text>通知 {{ roleNotificationItems.length }}</text>
          </view>
        </view>

        <view id="todo-task-queue" v-if="currentMode === 'resident'" class="role-task-panel">
          <view class="role-task-head">
            <view>
              <text class="role-task-title">当前待办任务</text>
              <text class="role-task-subtitle">{{ currentTaskSubtitle }}</text>
            </view>
            <button class="role-task-refresh" :disabled="agentTaskLoading" @click="refreshAgentTasks">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>{{ agentTaskLoading ? '读取中' : '刷新' }}</text>
            </button>
          </view>
          <view v-if="currentTaskStats.activeTotal > 0" class="role-task-stats">
            <view>
              <text>待处理</text>
              <text>{{ currentTaskStats.pending }}</text>
            </view>
            <view>
              <text>处理中</text>
              <text>{{ currentTaskStats.inProgress }}</text>
            </view>
            <view>
              <text>外部等待</text>
              <text>{{ currentTaskStats.waitingExternal }}</text>
            </view>
          </view>
          <view v-if="agentTaskError" class="role-task-state error">
            <uni-icons type="info" size="18" color="#dc2626" />
            <view>
              <text>待办任务加载失败</text>
              <text>{{ agentTaskError }}</text>
            </view>
          </view>
          <view v-else-if="!agentTaskLoading && currentTaskStats.activeTotal === 0" class="role-task-state">
            <uni-icons type="checkbox" size="18" color="#64748b" />
            <view>
              <text>暂无待办任务</text>
              <text>当前角色没有需要及时处理的任务。</text>
            </view>
          </view>
          <view v-else class="role-task-list">
            <button
              v-for="(task, taskIndex) in currentTaskStats.activeTasks"
              :key="taskKey(task, taskIndex)"
              class="role-task-card"
              :disabled="workflowSubmitting"
              @click="openAgentTask(task)"
            >
              <view class="role-task-card-head">
                <view class="role-task-main">
                  <text class="role-task-card-title">{{ taskTitle(task) }}</text>
                  <text class="role-task-card-summary">{{ taskSummary(task) }}</text>
                </view>
                <text :class="['role-task-status', taskStatusClass(task.status)]">{{ taskStatusLabel(task.status) }}</text>
              </view>
              <view class="role-task-meta">
                <text>{{ taskDomainLabel(task) }}</text>
                <text>{{ formatTime(task.updated_at || task.updatedAt || task.created_at || task.createdAt) }}</text>
              </view>
            </button>
          </view>
        </view>

        <view id="todo-approval-tool" v-if="currentMode === 'resident'" class="role-task-panel approval-tool-panel">
          <view class="role-task-head">
            <view>
              <text class="role-task-title">审批工具</text>
              <text class="role-task-subtitle">{{ approvalToolSubtitle }}</text>
            </view>
            <button class="role-task-refresh" :disabled="workflowSubmitting" @click="refreshApprovalInbox">
              <uni-icons type="refreshempty" size="15" color="#334155" />
              <text>{{ workflowSubmitting ? '读取中' : '刷新' }}</text>
            </button>
          </view>
          <view v-if="!workflowSubmitting && !approvalToolRows.length" class="role-task-state">
            <uni-icons type="checkbox" size="18" color="#64748b" />
            <view>
              <text>暂无待办任务</text>
              <text>当前角色没有需要及时处理的审批任务。</text>
            </view>
          </view>
          <view v-else-if="workflowSubmitting && !approvalToolRows.length" class="role-task-state">
            <uni-icons type="refreshempty" size="18" color="#2563eb" />
            <view>
              <text>正在读取审批待办</text>
              <text>正在从 ERP 工作流读取当前审批任务。</text>
            </view>
          </view>
          <view v-else class="approval-current-list">
            <view class="approval-current-group-title">
              <view>
                <text>待审批单据</text>
                <text>点击单据进入审批详情</text>
              </view>
              <text>{{ approvalToolRows.length }} 项</text>
            </view>
            <button
              v-for="row in approvalToolRows"
              :key="`${row.requestId}:${row.taskId || ''}`"
              class="approval-current-card"
              :disabled="workflowSubmitting"
              @click="openApprovalTodoPopup(row)"
            >
              <view>
                <text>{{ row.requestNo }}</text>
                <text>{{ row.title || row.businessType || '审批待办' }}</text>
              </view>
              <uni-icons type="right" size="15" color="#94a3b8" />
            </button>
          </view>
        </view>

        <view v-if="currentMode === 'resident' && roleNotificationItems.length" class="todo-notification-panel">
          <view class="todo-notification-head">
            <text>通知</text>
            <text>{{ roleNotificationItems.length }} 条</text>
          </view>
          <button
            v-for="item in roleNotificationItems.slice(0, 3)"
            :key="item.id"
            class="todo-notification-item"
            @click="openRoleNotification(item)"
          >
            <view>
              <text>{{ item.title }}</text>
              <text>{{ item.content }}</text>
            </view>
            <text>{{ item.targetLabel }}</text>
          </button>
        </view>

        <view v-if="currentMode === 'orderCenter'" class="order-center-panel">
          <view class="order-center-head">
            <view>
              <text class="order-center-title">订单中心</text>
              <text class="order-center-subtitle">{{ orderTraceSummary.title }}</text>
            </view>
            <button class="order-center-refresh" :disabled="orderTraceLoading" @click="refreshOrderCenter">
              <uni-icons type="refreshempty" size="15" color="#334155" />
            </button>
          </view>
          <view class="order-center-search">
            <uni-icons type="search" size="15" color="#64748b" />
            <input v-model="orderTraceQueryDraft" confirm-type="search" placeholder="查询设计单、模号、采购申请、订单、零件" @confirm="applyOrderTraceQuery" />
            <button v-if="orderTraceQuery || orderTraceQueryDraft" class="order-center-clear" @click="clearOrderTraceQuery">
              <uni-icons type="clear" size="14" color="#64748b" />
            </button>
            <button class="order-center-query-btn" :disabled="orderTraceLoading" @click="applyOrderTraceQuery">查询</button>
          </view>
          <view class="order-trace-filters">
            <view>
              <text>范围</text>
              <picker :range="orderTraceViewOptions" range-key="label" :value="orderTraceViewIndex" @change="changeOrderTraceView">
                <view class="order-trace-picker">{{ orderTraceViewOptions[orderTraceViewIndex]?.label || '全部订单' }}</view>
              </picker>
            </view>
            <view>
              <text>发货</text>
              <picker :range="orderTraceShipmentOptions" range-key="label" :value="orderTraceShipmentIndex" @change="changeOrderTraceShipment">
                <view class="order-trace-picker">{{ orderTraceShipmentOptions[orderTraceShipmentIndex]?.label || '全部' }}</view>
              </picker>
            </view>
          </view>
          <view class="order-center-stats">
            <view v-for="stat in orderTraceStats" :key="stat.label">
              <text>{{ stat.label }}</text>
              <text>{{ stat.value }}</text>
            </view>
          </view>
          <view v-if="orderTraceError" class="order-center-state error">
            <text>{{ orderTraceError }}</text>
          </view>
          <view v-else-if="!orderTraceRows.length" class="order-center-state">
            <text>{{ orderTraceLoading ? '正在加载订单中心' : (orderTraceQuery ? '未找到匹配订单' : orderTraceSummary.emptyText) }}</text>
          </view>
          <view v-else class="order-trace-list">
            <button
              v-for="trace in orderTraceRows"
              :key="trace.trace_key || trace.id"
              :class="['order-trace-card', selectedOrderTraceKey === trace.trace_key ? 'active' : '']"
              @click="selectOrderTrace(trace.trace_key)"
            >
              <view class="order-trace-card-head">
                <view>
                  <text class="order-trace-title">{{ traceDocumentDisplay(trace).title }}</text>
                  <text class="order-trace-subtitle">{{ traceDocumentDisplay(trace).typeLabel }}{{ traceDocumentDisplay(trace).secondaryText ? ' / ' + traceDocumentDisplay(trace).secondaryText : '' }}</text>
                </view>
                <view>
                  <text class="order-trace-stage">{{ stageLabel(trace.current_stage) }}</text>
                  <text :class="['order-trace-status', traceDisplayState(trace).actionKind]">{{ traceDisplayState(trace).statusLabel }}</text>
                </view>
              </view>
              <text class="order-trace-next">{{ traceDisplayState(trace).actionText }}</text>
            </button>
          </view>
          <view v-if="selectedOrderTrace" class="order-trace-detail">
            <view class="order-trace-detail-title">
              <text>{{ traceDocumentDisplay(selectedOrderTrace).typeLabel }}</text>
              <text>{{ traceDocumentDisplay(selectedOrderTrace).title }}</text>
              <text>{{ traceDisplayState(selectedOrderTrace).actionText }}</text>
            </view>
            <view v-if="traceIdentifierItems(selectedOrderTrace).length" class="order-trace-detail-grid">
              <view v-for="item in traceIdentifierItems(selectedOrderTrace)" :key="item.key">
                <text>{{ item.label }}</text>
                <text>{{ item.value }}</text>
              </view>
            </view>
            <view v-if="traceDetailTimelineItems(traceEvents(selectedOrderTrace)).length" class="order-trace-timeline">
              <view v-for="item in traceDetailTimelineItems(traceEvents(selectedOrderTrace))" :key="item.id">
                <text>{{ item.label }}</text>
                <text>{{ item.actionText || '状态已更新' }}</text>
                <text>{{ formatTraceTime(item.occurredAt) }}</text>
              </view>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'chat' && loading && !messages.length" class="empty-state">
          <text>加载设计主管 AI 对话中...</text>
        </view>

        <view
          v-for="(message, index) in messages"
          :id="`msg-${index}`"
          :key="messageKey(message, index)"
          :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']"
        >
          <view class="avatar">
            <text>{{ message.role === 'user' ? '管' : 'AI' }}</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>{{ message.role === 'user' ? '设计主管' : '设计主管助手' }}</text>
              <text>{{ formatTime(message.createdAt) }}</text>
            </view>
            <view v-if="message.content" class="bubble">
              <text class="message-content">{{ message.content }}</text>
            </view>
            <view v-if="shouldShowDiagnostics(message)" class="diagnostic-card">
              <view class="diagnostic-head">
                <uni-icons type="gear" size="15" color="#64748b" />
                <text>{{ diagnosticsTitle(message) }}</text>
              </view>
              <text v-if="message.reasoningContent" class="diagnostic-text">{{ message.reasoningContent }}</text>
              <view v-if="metricsItems(message).length" class="diagnostic-metrics">
                <view v-for="item in metricsItems(message)" :key="item.label">
                  <text>{{ item.label }}</text>
                  <text>{{ item.value }}</text>
                </view>
              </view>
            </view>
            <view v-if="message.approvalDetail" class="approval-detail-card">
              <view class="detail-head">
                <text>{{ message.approvalDetail.title }}</text>
                <text>{{ message.approvalDetail.subtitle }}</text>
              </view>
              <view v-if="approvalDetailSections(message.approvalDetail).length" class="detail-section-list">
                <view
                  v-for="(section, sectionIndex) in approvalDetailSections(message.approvalDetail)"
                  :key="`approval-section-${sectionIndex}`"
                  class="detail-section"
                >
                  <view v-if="approvalDetailSectionTitle(section)" class="detail-section-head">
                    <text>{{ approvalDetailSectionTitle(section) }}</text>
                    <text v-if="approvalDetailSectionMeta(section)">{{ approvalDetailSectionMeta(section) }}</text>
                  </view>
                  <scroll-view v-if="getArray(section.rows).length" class="detail-table-scroll" scroll-x>
                    <view class="detail-table" :style="detailTableStyle(section)">
                      <view class="detail-row table-head" :style="detailRowStyle(section)">
                        <text v-for="column in section.columns" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view
                        v-for="(row, rowIndex) in getArray(section.rows).slice(0, 5)"
                        :key="`detail-${sectionIndex}-${rowIndex}`"
                        class="detail-row"
                        :style="detailRowStyle(section)"
                      >
                        <text v-for="column in section.columns" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                      </view>
                    </view>
                  </scroll-view>
                  <text v-else class="preview-empty">ERP 未返回明细</text>
                </view>
              </view>
              <view v-else>
                <scroll-view v-if="message.approvalDetail.rows.length" class="detail-table-scroll" scroll-x>
                  <view class="detail-table" :style="detailTableStyle(message.approvalDetail)">
                    <view class="detail-row table-head" :style="detailRowStyle(message.approvalDetail)">
                      <text v-for="column in message.approvalDetail.columns" :key="column.key">{{ column.label }}</text>
                    </view>
                    <view
                      v-for="(row, rowIndex) in message.approvalDetail.rows.slice(0, 5)"
                      :key="`detail-${rowIndex}`"
                      class="detail-row"
                      :style="detailRowStyle(message.approvalDetail)"
                    >
                      <text v-for="column in message.approvalDetail.columns" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                    </view>
                  </view>
                </scroll-view>
              </view>
              <view v-if="canSubmitApproval(message)" class="approval-actions">
                <button class="approve-btn" :disabled="workflowSubmitting" @click="submitApprovalFromMessage(message, 'approve')">通过</button>
                <button class="reject-btn" :disabled="workflowSubmitting" @click="submitApprovalFromMessage(message, 'reject')">驳回</button>
              </view>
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
                    <view class="ai-widget-table" :style="widgetTableStyle(section)">
                      <view class="ai-widget-row ai-widget-row-head" :style="widgetRowStyle(section)">
                        <text v-for="column in widgetColumns(section)" :key="column.key">{{ column.label }}</text>
                      </view>
                      <view
                        v-for="(row, rowIndex) in widgetRows(section)"
                        :key="`widget-row-${rowIndex}`"
                        class="ai-widget-row"
                        :style="widgetRowStyle(section)"
                      >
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
          </view>
        </view>

        <view v-if="isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar"><text>AI</text></view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>设计主管助手</text>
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

    <view v-if="currentMode === 'chat'" class="input-bar">
      <view class="textbox">
        <textarea
          v-model="inputText"
          class="message-input"
          auto-height
          :adjust-position="false"
          maxlength="-1"
          :show-confirm-bar="false"
          confirm-type="send"
          placeholder="可查询审批待办、查看申请详情或说明处理意见..."
          placeholder-class="message-input-placeholder"
        />
      </view>
      <button class="send-btn" :disabled="busy || !inputText.trim()" @click="sendMessage">
        {{ sending ? '发送中' : '发送' }}
      </button>
    </view>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">设计主管AI对话</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>
        <view class="drawer-nav">
          <button :class="currentMode === 'resident' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession">
            <uni-icons type="checkbox" size="17" color="#334155" />
            <text>待办事项</text>
          </button>
          <button :class="currentMode === 'orderCenter' ? 'drawer-link active' : 'drawer-link'" @click="openOrderCenter">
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
            <text>会话</text>
          </view>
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
                <text class="session-title">{{ item.title || '设计主管对话' }}</text>
                <text class="session-time">{{ formatRelativeTime(item.updatedAt) }}</text>
              </view>
              <button class="session-delete" @click.stop="deleteHistorySession(item)">
                <uni-icons type="trash" size="16" color="#94a3b8" />
              </button>
            </view>
          </view>
        </view>
        <view class="drawer-foot">
          <uni-icons type="gear" size="17" color="#64748b" />
          <text>设置</text>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="approvalPopup" type="bottom" background-color="#ffffff">
      <view class="approval-popup">
        <view class="popup-head">
          <view class="popup-title-wrap">
            <text class="popup-title">{{ approvalPopupTitle }}</text>
          </view>
          <button class="popup-close" @click="closeApprovalPopup">
            <uni-icons type="closeempty" size="20" color="#64748b" />
          </button>
        </view>
        <scroll-view class="popup-body" scroll-y :show-scrollbar="true">
          <view class="popup-body-inner">
            <view v-if="activeApprovalDetail" class="approval-detail-hero">
              <view>
                <text>{{ approvalBusinessLabel(activeApprovalDetail) }}</text>
                <text>{{ approvalHeadline(activeApprovalDetail) }}</text>
                <text>{{ approvalRequestNo(activeApprovalDetail) }}</text>
              </view>
              <text :class="['approval-status-pill', approvalStatusClass(activeApprovalStatus)]">{{ activeApprovalStatus }}</text>
            </view>

            <view v-if="approvalMetaItems.length" class="approval-detail-meta">
              <view v-for="item in approvalMetaItems" :key="item.label">
                <text>{{ item.label }}</text>
                <text>{{ item.value }}</text>
              </view>
            </view>

            <view class="approval-tool-section">
              <view class="approval-tool-section-title">
                <text>审批流程</text>
              </view>
              <view v-if="approvalWorkflowNodes.length" class="approval-workflow-timeline">
                <view
                  v-for="(node, nodeIndex) in approvalWorkflowNodes"
                  :key="`approval-node-${nodeIndex}`"
                  :class="['approval-workflow-node', workflowNodeTone(node)]"
                >
                  <text class="approval-workflow-dot"></text>
                  <view class="approval-workflow-card">
                    <view class="approval-workflow-card-head">
                      <view>
                        <text>{{ workflowNodeTitle(node, nodeIndex) }}</text>
                        <text>{{ workflowNodeStatus(node) }}</text>
                      </view>
                      <text v-if="workflowNodeTime(node)">{{ workflowNodeTime(node) }}</text>
                    </view>
                    <view v-if="workflowNodePeople(node)" class="approval-workflow-people">
                      <text>{{ workflowAvatarText(workflowNodePeople(node), workflowNodeStatus(node)) }}</text>
                      <view>
                        <text>{{ workflowNodePeople(node) }}</text>
                        <text>{{ workflowAssigneeStatus(node, nodeIndex) }}</text>
                      </view>
                      <button
                        v-if="nodeIndex === 0 && activeApprovalSections.length"
                        class="approval-material-btn"
                        @click="toggleApprovalMaterial"
                      >
                        <uni-icons type="paperclip" size="13" color="#2563eb" />
                        <text>物料明细</text>
                      </button>
                    </view>
                    <view v-if="workflowNodeComment(node)" class="approval-workflow-comment">
                      <text>意见</text>
                      <text>{{ workflowNodeComment(node) }}</text>
                    </view>
                  </view>
                </view>
              </view>
              <text v-else class="approval-drawer-empty">正在读取审批流程，或系统暂未返回 workflow progress。</text>
            </view>

            <view v-if="approvalRecordNodes.length" class="approval-tool-section">
              <view class="approval-tool-section-title">
                <text>审批记录</text>
              </view>
              <view class="approval-record-list">
                <view v-for="(record, recordIndex) in approvalRecordNodes" :key="`approval-record-${recordIndex}`">
                  <text>{{ workflowNodeTitle(record, recordIndex) }}</text>
                  <text>{{ workflowNodePeople(record) || '-' }} / {{ workflowNodeStatus(record) }}</text>
                  <text v-if="workflowNodeComment(record)">{{ workflowNodeComment(record) }}</text>
                  <text v-if="workflowNodeTime(record)">{{ workflowNodeTime(record) }}</text>
                </view>
              </view>
            </view>

            <view v-if="activeApprovalMaterialOpen && activeApprovalSections.length" class="detail-section-list approval-material-sections">
              <view
                v-for="(section, sectionIndex) in activeApprovalSections"
                :key="`popup-section-${sectionIndex}`"
                class="detail-section"
              >
                <view v-if="approvalDetailSectionTitle(section)" class="detail-section-head">
                  <text>{{ approvalDetailSectionTitle(section) }}</text>
                  <text v-if="approvalDetailSectionMeta(section)">{{ approvalDetailSectionMeta(section) }}</text>
                </view>
                <scroll-view v-if="getArray(section.rows).length" class="detail-table-scroll" scroll-x>
                  <view class="detail-table" :style="detailTableStyle(section)">
                    <view class="detail-row table-head" :style="detailRowStyle(section)">
                      <text v-for="column in section.columns" :key="column.key">{{ column.label }}</text>
                    </view>
                    <view
                      v-for="(row, rowIndex) in getArray(section.rows)"
                      :key="`popup-detail-${sectionIndex}-${rowIndex}`"
                      class="detail-row"
                      :style="detailRowStyle(section)"
                    >
                      <text v-for="column in section.columns" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                    </view>
                  </view>
                </scroll-view>
              </view>
            </view>
            <scroll-view v-else-if="activeApprovalRows.length" class="detail-table-scroll" scroll-x>
              <view class="detail-table" :style="detailTableStyle(activeApprovalDetail)">
                <view class="detail-row table-head" :style="detailRowStyle(activeApprovalDetail)">
                  <text v-for="column in activeApprovalDetail.columns" :key="column.key">{{ column.label }}</text>
                </view>
                <view
                  v-for="(row, rowIndex) in activeApprovalRows"
                  :key="`popup-detail-${rowIndex}`"
                  class="detail-row"
                  :style="detailRowStyle(activeApprovalDetail)"
                >
                  <text v-for="column in activeApprovalDetail.columns" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                </view>
              </view>
            </scroll-view>
            <text v-else class="preview-empty">ERP 未返回明细</text>
          </view>
        </scroll-view>
        <view v-if="activeApprovalInteraction" class="approval-actions popup-actions">
          <view class="approval-comment-box">
            <text>审批意见</text>
            <textarea
              v-model="activeApprovalComment"
              auto-height
              maxlength="300"
              placeholder="填写审批意见，提交后同步到审批记录。"
            />
          </view>
          <view class="approval-action-row">
            <button class="reject-btn" :disabled="workflowSubmitting" @click="submitActiveApproval('reject')">驳回</button>
            <button class="approve-btn" :disabled="workflowSubmitting" @click="submitActiveApproval('approve')">通过</button>
          </view>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, STORAGE_KEY_USER_INFO } from '../../../constants/app'
import { designManagerAiConversationApi } from '../../../api/design/managerAiConversation'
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
const workflowSubmitting = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const localSessions = ref([])
const sessionDrawer = ref(null)
const approvalPopup = ref(null)
const activeApprovalDetail = ref(null)
const activeApprovalInteraction = ref(null)
const activeApprovalMaterialOpen = ref(false)
const activeApprovalComment = ref('')
const roleQueueSummary = ref(null)
const agentTasks = ref([])
const agentTaskLoading = ref(false)
const agentTaskError = ref('')
const orderTraceRows = ref([])
const orderTraceLoading = ref(false)
const orderTraceError = ref('')
const orderTraceQuery = ref('')
const orderTraceQueryDraft = ref('')
const orderTraceView = ref('all')
const orderTraceShipmentStatus = ref('all')
const selectedOrderTraceKey = ref('')
const erpContext = ref(null)
const STORAGE_KEY = 'design_manager_ai_conversation_sessions'
const orderTraceViewOptions = [
  { label: '全部订单', value: 'all' },
  { label: '进行中', value: 'active' },
  { label: '已完成对账', value: 'reconciled' }
]
const orderTraceShipmentOptions = [
  { label: '全部', value: 'all' },
  { label: '已发货', value: 'shipped' },
  { label: '未发货', value: 'not_shipped' }
]

const busy = computed(() => sending.value || workflowSubmitting.value || agentTaskLoading.value)
const pageTitle = computed(() => {
  if (currentMode.value === 'resident') return '设计主管待办事项'
  if (currentMode.value === 'orderCenter') return '订单中心'
  return '设计主管 AI 对话'
})
const pageSubtitle = computed(() => {
  if (currentMode.value === 'resident') return '设计主管独立角色入口 · 当前待办任务 / 审批工作台'
  if (currentMode.value === 'orderCenter') return '采购申请、订单、发货、入库、对账链路追踪'
  return '待办事项 / 订单中心 / 新对话 · 设计审批、详情查看、处理意见'
})
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const roleQueueItems = computed(() => getArray(roleQueueSummary.value?.items))
const currentTaskStats = computed(() => summarizeAgentTasks(currentAgentTasks.value))
const currentTaskSubtitle = computed(() => {
  if (agentTaskLoading.value) return '正在读取'
  if (currentTaskStats.value.activeTotal > 0) return `${currentTaskStats.value.activeTotal} 项需要处理`
  return '没有需要处理的任务卡'
})
const currentAgentTasks = computed(() => dedupeAgentTasks(agentTasks.value.filter((task) => isTaskVisibleForDesignManager(task) && !isRoleWorkbenchCoveredTask(task))))
const roleFeatureLabels = computed(() => {
  const source = Object.keys(sessionState.value || {}).length ? sessionState.value : roleProfileState.value
  const resident = currentRoleResidentFromContext()
  const capabilities =
    getRecord(source?.roleCapabilities) ||
    getRecord(source?.roleProfile?.capabilities) ||
    getRecord(resident?.capabilities) ||
    getRecord(resident?.roleProfile?.capabilities) ||
    {}
  const skills = new Set([
    ...getArray(source?.allowedSkills || source?.roleProfile?.allowedSkills),
    ...getArray(resident?.allowedSkills || resident?.roleProfile?.allowedSkills)
  ].map((item) => compactText(item)).filter(Boolean))
  const labels = []
  if (capabilities.approvalProfile === 'design_manager') labels.push('设计审批')
  if (capabilities.warehouseQuery === true || skills.has('warehouse_query')) labels.push('库存查询')
  if (capabilities.partStatusQuery === true || skills.has('part_status_query')) labels.push('零件状态')
  if (capabilities.accountPermissionQuery === true || skills.has('account_permission_query')) labels.push('权限诊断')
  if (skills.has('procurement_query')) labels.push('采购查询')
  if (capabilities.proactiveConversation === true) labels.push('主动提醒')
  return labels.length ? labels : ['设计审批', '采购查询', '主动提醒']
})
const todoSummaryTitle = computed(() => {
  if (loading.value && currentMode.value === 'resident') return '待办读取中'
  const count = approvalInbox.value?.rows?.length || 0
  if (count > 0) return `${count} 项待处理事项`
  return '当前没有待处理事项'
})
const todoSummarySubtitle = computed(() => approvalInbox.value?.label || designManagerAiConversationApi.roleContext.label)
const approvalInbox = computed(() => currentApprovalInbox(sessionState.value))
const approvalToolRows = computed(() => approvalInbox.value?.rows || [])
const approvalToolSubtitle = computed(() => {
  if (workflowSubmitting.value && !approvalToolRows.value.length) return '正在读取审批待办'
  if (approvalToolRows.value.length) return `待处理 ${approvalToolRows.value.length} / ${approvalInbox.value?.total || approvalToolRows.value.length}`
  return '暂无待处理审批'
})
const todoSummaryItems = computed(() => {
  const rows = approvalInbox.value?.rows || []
  return rows.slice(0, 3).map((row) => ({
    id: row.requestId || row.requestNo,
    title: `设计审批：${row.requestNo}`,
    subtitle: row.title || ''
  }))
})
const orderTraceViewIndex = computed(() => Math.max(0, orderTraceViewOptions.findIndex((item) => item.value === orderTraceView.value)))
const orderTraceShipmentIndex = computed(() => Math.max(0, orderTraceShipmentOptions.findIndex((item) => item.value === orderTraceShipmentStatus.value)))
const orderTraceSummary = computed(() => buildOrderTraceSummary(orderTraceRows.value, orderTraceLoading.value, orderTraceError.value, orderTraceView.value))
const orderTraceStats = computed(() => [
  { label: '流程数', value: orderTraceSummary.value.total },
  { label: '模具数', value: orderTraceSummary.value.moldCount },
  { label: '待处理/阻塞', value: orderTraceSummary.value.blockerCount },
  { label: '最新状态', value: orderTraceSummary.value.latestStatus }
])
const roleNotificationItems = computed(() => buildRoleNotificationItems(sessionState.value))
const selectedOrderTrace = computed(() => orderTraceRows.value.find((trace) => trace.trace_key === selectedOrderTraceKey.value) || null)
const activeApprovalRows = computed(() => getArray(activeApprovalDetail.value?.rows))
const activeApprovalSections = computed(() => approvalMaterialSections(activeApprovalDetail.value))
const approvalWorkflowNodes = computed(() => approvalWorkflowRows(activeApprovalDetail.value))
const approvalRecordNodes = computed(() => approvalWorkflowNodes.value.filter((node, index) => workflowNodeRecordVisible(node, index)))
const activeApprovalStatus = computed(() => approvalStatusLabel(activeApprovalDetail.value, approvalWorkflowNodes.value))
const approvalMetaItems = computed(() => approvalDetailMetaItems(activeApprovalDetail.value, approvalWorkflowNodes.value))
const approvalPopupSubtitle = computed(() => approvalRequestNo(activeApprovalDetail.value) || activeApprovalDetail.value?.subtitle || '设计审批详情')
const approvalPopupTitle = computed(() => '审批详情')
const roleEntryLabel = computed(() => {
  const context = getRecord(erpContext.value) || getRecord(uni.getStorageSync(STORAGE_KEY_USER_INFO)) || {}
  const dept = getRecord(context.dept) || {}
  const actor = compactText(context.nickName || context.nick_name || context.userName || context.username)
  const deptName = compactText(dept.deptName || dept.dept_name || dept.name || context.departmentName || context.department)
  const suffix = [actor, deptName].filter(Boolean).join(' · ')
  return `ERP AI 管理入口 · 设计主管${suffix ? ` · ${suffix}` : ''}`
})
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

function normalizedTaskText(value) {
  return compactText(value).toLowerCase()
}

function isTaskVisibleForDesignManager(task = {}) {
  const payload = getRecord(task.payload) || {}
  const roleKey = normalizedTaskText(task.role_key || task.roleKey || payload.roleKey || payload.role_key)
  if (roleKey && roleKey !== designManagerAiConversationApi.roleContext.key) return false
  return true
}

function isRoleWorkbenchCoveredTask(task = {}) {
  if (normalizedTaskText(task.domain) === 'reconcile') return false
  return isApprovalWorkbenchCoveredTask(task) || isSupplierOrderCenterCoveredTask(task)
}

function isApprovalWorkbenchCoveredTask(task = {}) {
  const domain = normalizedTaskText(task.domain)
  const taskType = normalizedTaskText(task.task_type || task.taskType)
  const sourceBizType = normalizedTaskText(task.source_biz_type || task.sourceBizType)
  const title = normalizedTaskText(task.title)
  return domain === 'approval' || taskType.includes('approval') || sourceBizType.includes('approval') || title.includes('审批')
}

function isSupplierOrderCenterCoveredTask(task = {}) {
  const taskType = normalizedTaskText(task.task_type || task.taskType)
  const sourceBizType = normalizedTaskText(task.source_biz_type || task.sourceBizType)
  return taskType === 'supplier_order_response' || sourceBizType === 'supplier_order'
}

function dedupeAgentTasks(tasks = []) {
  const result = []
  const seen = new Set()
  tasks.forEach((task, index) => {
    const key = taskIdentityKey(task, index)
    if (seen.has(key)) return
    seen.add(key)
    result.push(task)
  })
  return result
}

function taskIdentityKey(task = {}, index = 0) {
  const payload = getRecord(task.payload) || {}
  const workflow = getRecord(payload.workflow) || {}
  return [
    task.id,
    task.domain,
    task.task_type || task.taskType,
    task.role_key || task.roleKey,
    task.status,
    task.source_biz_id || task.sourceBizId,
    payload.requestId,
    payload.businessId,
    payload.taskId,
    workflow.taskId || workflow.task_id,
    index
  ].map((item) => compactText(item)).join(':')
}

function summarizeAgentTasks(tasks = []) {
  const activeTasks = []
  let pending = 0
  let inProgress = 0
  let waitingExternal = 0
  tasks.forEach((task) => {
    const status = normalizedTaskText(task.status)
    if (!['pending', 'in_progress', 'waiting_external'].includes(status)) return
    activeTasks.push(task)
    if (status === 'pending') pending += 1
    if (status === 'in_progress') inProgress += 1
    if (status === 'waiting_external') waitingExternal += 1
  })
  return { activeTasks, activeTotal: activeTasks.length, pending, inProgress, waitingExternal }
}

function taskTitle(task = {}) {
  const payload = getRecord(task.payload) || {}
  return displayText(task.title || payload.title || task.source_biz_id || task.sourceBizId, '当前待办任务')
}

function taskSummary(task = {}) {
  const payload = getRecord(task.payload) || {}
  return displayText(task.summary || payload.summary || payload.businessNo || payload.requestNo || payload.orderNo, '请进入处理面板查看详情')
}

function taskStatusLabel(status) {
  return {
    pending: '待处理',
    in_progress: '处理中',
    waiting_external: '外部等待',
    completed: '已完成',
    cancelled: '已取消'
  }[normalizedTaskText(status)] || displayText(status, '待处理')
}

function taskStatusClass(status) {
  return `status-${normalizedTaskText(status).replace(/_/g, '-') || 'pending'}`
}

function taskDomainLabel(task = {}) {
  const domain = normalizedTaskText(task.domain)
  const type = normalizedTaskText(task.task_type || task.taskType)
  if (domain === 'approval' || type === 'approval_todo') return '审批任务'
  if (domain === 'workflow') return '流程任务'
  return displayText(task.domain || task.task_type || task.taskType, '角色任务')
}

function taskKey(task, index) {
  return taskIdentityKey(task, index)
}

function buildRoleNotificationItems(state = {}) {
  const roleKey = designManagerAiConversationApi.roleContext.key
  const allowedTopics = new Set(roleNotificationAllowedTopics())
  return getArray(state.role_notifications || state.roleNotifications)
    .map((item, index) => {
      const payload = getRecord(item.payload) || {}
      const profileKey = compactText(item.roleProfileKey || item.role_profile_key || item.roleKey || item.role_key || payload.roleProfileKey || payload.role_profile_key || payload.roleKey || payload.role_key)
      if (profileKey && profileKey !== roleKey) return null
      const topic = compactText(item.topic || payload.topic || 'system')
      if (!profileKey && allowedTopics.size > 0 && !allowedTopics.has(topic)) return null
      const content = compactText(item.content || item.message || payload.content || payload.message)
      if (!content) return null
      return {
        id: compactText(item.id) || `role-notification-${index}`,
        topic,
        title: roleNotificationTopicLabel(topic),
        content,
        targetLabel: roleNotificationTargetLabel(topic),
        createdAt: compactText(item.created_at || item.createdAt),
        type: 'role'
      }
    })
    .filter(Boolean)
    .sort((left, right) => (right.createdAt || '').localeCompare(left.createdAt || ''))
}

function roleNotificationAllowedTopics() {
  const resident = currentRoleResidentFromContext()
  const source = Object.keys(sessionState.value || {}).length ? sessionState.value : roleProfileState.value
  const topics = [
    ...getArray(resident?.proactiveTopics || resident?.proactive_topics || resident?.roleProfile?.proactiveTopics),
    ...getArray(source?.proactiveTopics || source?.roleProfile?.proactiveTopics)
  ].map(compactText).filter(Boolean)
  if (topics.length) return topics
  return ['design_approval_todo', 'design_approval_overdue', 'design_reject_followup']
}

function roleNotificationTopicLabel(topic) {
  const value = compactText(topic)
  const map = {
    buyer_task_created: '采购任务',
    supplier_quote_received: '供应商报价',
    quote_deadline_reached: '报价截止',
    delivery_exception: '交付异常',
    design_approval_todo: '设计审批待办',
    design_approval_overdue: '设计审批超期',
    design_reject_followup: '设计驳回跟进',
    purchase_approval_todo: '采购审批',
    inventory_check_needed: '库存核查',
    delivery_risk: '交期风险',
    schedule_followup: '排产跟进',
    reconcile_exception_followup: '对账异常跟进'
  }
  return map[value] || value || '角色提醒'
}

function roleNotificationTargetLabel(topic) {
  const value = compactText(topic)
  if (['design_approval_todo', 'design_approval_overdue', 'design_reject_followup'].includes(value)) return '审批工具'
  if (['buyer_task_created', 'supplier_quote_received', 'quote_deadline_reached', 'delivery_exception'].includes(value)) return '订单中心'
  return '当前待办'
}

function openRoleNotification(item = {}) {
  scrollIntoView.value = roleNotificationAnchor(item.topic)
  nextTick(() => {
    scrollIntoView.value = ''
  })
}

function roleNotificationAnchor(topic) {
  const value = compactText(topic)
  if (['design_approval_todo', 'design_approval_overdue', 'design_reject_followup'].includes(value)) return 'todo-approval-tool'
  return 'todo-task-queue'
}

function buildOrderTraceSummary(traces = [], loading = false, error = '', view = 'all') {
  if (loading) return { title: '正在同步订单流程', emptyText: '正在加载订单中心', total: '-', moldCount: '-', blockerCount: '-', latestStatus: '同步中' }
  if (error) return { title: '同步失败', emptyText: '订单中心同步失败', total: traces.length, moldCount: '-', blockerCount: '-', latestStatus: '异常' }
  const molds = new Set(traces.map(traceMoldNo).filter(Boolean))
  const blockerCount = traces.filter((trace) => traceDisplayState(trace).actionKind === 'blocker').length
  const suffix = view === 'reconciled' ? '条已完成对账，可按上方搜索快速定位' : view === 'active' ? '条进行中流程，可按上方搜索快速定位' : '条订单记录，可按上方搜索快速定位'
  return {
    title: traces.length > 0 ? `${traces.length} ${suffix}` : '按模号、申请号、订单号关联',
    emptyText: view === 'reconciled' ? '暂无已完成对账订单' : view === 'active' ? '暂无进行中订单流程' : '暂无订单记录',
    total: traces.length,
    moldCount: molds.size,
    blockerCount,
    latestStatus: traces[0] ? traceDisplayState(traces[0]).statusLabel : '-'
  }
}

function traceEvents(trace = {}) {
  return getArray(trace.events)
}

function traceMoldNo(trace = {}) {
  const identifiers = getRecord(trace.identifiers) || {}
  const direct = compactText(identifiers.moldNo || identifiers.mold_no)
  if (direct) return direct
  for (const event of [...traceEvents(trace)].reverse()) {
    const value = compactText(event.mold_no || event.moldNo)
    if (value) return value
  }
  return ''
}

function traceDocumentDisplay(trace = {}) {
  const identifiers = getRecord(trace.identifiers) || {}
  const orderNo = compactText(identifiers.orderNo || identifiers.order_no)
  const requestNo = compactText(identifiers.requestNo || identifiers.request_no)
  const partNo = compactText(identifiers.partNo || identifiers.part_no)
  return {
    title: orderNo || requestNo || trace.trace_key || '-',
    typeLabel: orderNo ? '订单' : requestNo ? '采购申请' : '流程单据',
    secondaryText: [partNo ? `零件 ${partNo}` : '', orderNo && requestNo ? `申请 ${requestNo}` : ''].filter(Boolean).join(' / ')
  }
}

function traceDisplayState(trace = {}) {
  const currentEvent = currentTraceEvent(traceEvents(trace))
  const statusLabel = compactText(currentEvent?.status_label || currentEvent?.statusLabel || trace.current_status_label || trace.currentStatusLabel) || '状态已更新'
  const blocker = compactText(currentEvent?.blocker || trace.blocker)
  const nextAction = blocker || compactText(currentEvent?.next_action || currentEvent?.nextAction || trace.next_action || trace.nextAction) || roleLabel(currentEvent?.responsible_role || currentEvent?.responsibleRole || trace.responsible_role || trace.responsibleRole)
  return { statusLabel, actionKind: blocker ? 'blocker' : 'next', actionText: nextAction }
}

function currentTraceEvent(events = []) {
  for (const event of [...events].reverse()) {
    if (!isSystemSyncEvent(event)) return event
  }
  return events[events.length - 1] || null
}

function traceIdentifierItems(trace = {}) {
  const identifiers = getRecord(trace.identifiers) || {}
  return [
    { key: 'mold', label: '模号', value: compactText(identifiers.moldNo || identifiers.mold_no) },
    { key: 'part', label: '零件', value: compactText(identifiers.partNo || identifiers.part_no) },
    { key: 'request', label: '申请', value: compactText(identifiers.requestNo || identifiers.request_no) },
    { key: 'order', label: '订单', value: compactText(identifiers.orderNo || identifiers.order_no) }
  ].filter((item) => item.value)
}

function traceDetailTimelineItems(events = []) {
  const seen = new Set()
  const rows = []
  for (const event of [...events].reverse()) {
    const label = compactText(event.status_label || event.statusLabel)
    if (!label) continue
    const key = `${event.stage}:${label}:${event.occurred_at || event.occurredAt}`
    if (seen.has(key)) continue
    seen.add(key)
    rows.push({
      id: event.id || key,
      label,
      actionText: compactText(event.blocker || event.next_action || event.nextAction),
      occurredAt: event.occurred_at || event.occurredAt
    })
    if (rows.length >= 5) break
  }
  return rows
}

function isSystemSyncEvent(event = {}) {
  return ['erp_callback_pending', 'erp_callback_retry', 'erp_callback_sent'].includes(compactText(event.stage))
}

function formatTraceTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return compactText(value).slice(0, 16)
  const pad = (number) => String(number).padStart(2, '0')
  return `${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function stageLabel(value) {
  const map = {
    inquiry: '询价',
    quote: '报价',
    price_approval: '价格审批',
    order: '订单',
    supplier_order: '供应商接单',
    delivery: '发货',
    inbound: '入库',
    reconcile: '对账',
    erp_callback_pending: 'ERP回写',
    erp_callback_retry: 'ERP回写',
    erp_callback_sent: 'ERP回写'
  }
  return map[compactText(value)] || compactText(value) || '流程'
}

function roleLabel(roleKey) {
  const normalized = compactText(roleKey)
  if (normalized === 'purchase_user') return '采购人员处理'
  if (normalized === 'supplier') return '供应商处理'
  if (normalized === 'warehouse_user') return '仓库处理'
  if (normalized === 'design_user') return '设计人员处理'
  if (normalized === 'design_manager') return '设计主管处理'
  return '等待下一步'
}

function currentRoleResidentFromContext() {
  const context = getRecord(erpContext.value) || {}
  const residents = getArray(context.availableRoleResidents || context.available_role_residents)
  return residents.find((item) => {
    const record = getRecord(item) || {}
    return compactText(record.key).toLowerCase() === designManagerAiConversationApi.roleContext.key
  }) || null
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

function normalizeMetrics(message = {}) {
  const source = getRecord(message.metrics) || message
  const hasMetrics = source !== message || [
    'model',
    'modelVersion',
    'model_version',
    'latencyMs',
    'latency_ms',
    'promptTokens',
    'prompt_tokens',
    'completionTokens',
    'completion_tokens',
    'totalTokens',
    'total_tokens',
    'finishReason',
    'finish_reason',
    'errorClass',
    'error_class'
  ].some((key) => source[key] !== undefined && source[key] !== null && String(source[key]).trim() !== '')
  if (!hasMetrics) return null
  return {
    model: compactText(source.model || source.modelVersion || source.model_version),
    latencyMs: source.latencyMs ?? source.latency_ms,
    promptTokens: source.promptTokens ?? source.prompt_tokens,
    completionTokens: source.completionTokens ?? source.completion_tokens,
    totalTokens: source.totalTokens ?? source.total_tokens,
    finishReason: compactText(source.finishReason || source.finish_reason),
    errorClass: compactText(source.errorClass || source.error_class)
  }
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
    'requestId',
    'requestNo',
    'orderNo',
    'status',
    'supplier',
    'name',
    'materialName',
    'materialNo',
    'materialMark',
    'specification',
    'quantity',
    'summary'
  ]
  return [
    ...preferred.filter((key) => keys.includes(key)),
    ...keys.filter((key) => !preferred.includes(key))
  ].slice(0, 8).map((key) => ({ key, label: smartColumnLabel(key) }))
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
    name: '名称',
    title: '标题',
    materialName: '名称',
    materialNo: '编号',
    materialMark: '材质',
    material: '材质',
    specification: '规格',
    quantity: '数量',
    unit: '单位',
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
    content: normalizeApprovalResultContent(displayText(message.content || message.assistant_message || message.message, '')),
    createdAt: message.createdAt || message.created_at || message.timestamp || '',
    reasoningContent: displayText(message.reasoningContent || message.reasoning_content || ''),
    metrics: normalizeMetrics(message),
    interaction: normalizeInteraction(message),
    uiActions: normalizeUiActions(message),
    widgets: normalizeMessageWidgets(message)
  }
  normalized.approvalDetail = approvalDetailFromMessage(normalized)
  return normalized
}

function approvalMessageProfile(message = {}) {
  const sources = [
    message.interaction?.id,
    message.interaction?.title,
    message.content,
    ...getArray(message.widgets).map((widget) => widget.type || '')
  ].filter(Boolean).join(' ')
  return sources.includes('design_manager_approval') || sources.includes('设计主管') ? 'design_manager' : ''
}

function isApprovalDetailWidget(widget = {}) {
  return [
    'procurement.design_manager_approval.detail',
    'procurement.purchase_manager_approval.detail',
    'procurement.outsource_order_approval.detail',
    'procurement.general_manager_price_approval.detail'
  ].includes(widget.type)
}

function isApprovalResultWidget(widget = {}) {
  return widget.type === 'procurement.design_manager_approval.result' || widget.type === 'procurement.purchase_manager_approval.result'
}

function isApprovalListMessage(message = {}) {
  const content = String(message.content || '').trim()
  return message.role === 'assistant' && (
    message.interaction?.actionType === 'procurement.approval.detail.open' ||
    /^已读取到\s+\d+\s+条设计主管审批待办/.test(content) ||
    /^当前没有待处理的设计主管审批待办。?$/.test(content)
  )
}

function isApprovalDetailMessage(message = {}) {
  const content = String(message.content || '').trim()
  return message.role === 'assistant' && (
    message.interaction?.actionType === 'procurement.approval.action' ||
    getArray(message.widgets).some(isApprovalDetailWidget) ||
    /^已(读取|打开)设计主管审批详情/.test(content)
  )
}

function isApprovalResultMessage(message = {}) {
  const content = String(message.content || '').trim()
  return message.role === 'assistant' && (
    getArray(message.widgets).some(isApprovalResultWidget) ||
    /^设计主管审批已/.test(content) ||
    /^设计主管已(通过|驳回)/.test(content)
  )
}

function compactApprovalMessages(rows = []) {
  const normalized = rows.map(normalizeMessage)
  const latestDetailIds = new Map()
  normalized.forEach((message) => {
    const profile = approvalMessageProfile(message)
    if (
      profile &&
      isApprovalDetailMessage(message) &&
      !message.content.trim() &&
      getArray(message.widgets).some(isApprovalDetailWidget)
    ) {
      latestDetailIds.set(profile, message.id)
    }
  })
  return normalized
    .filter((message) => {
      const profile = approvalMessageProfile(message)
      if (!profile) return true
      if (isApprovalListMessage(message)) return false
      if (isApprovalResultMessage(message)) return false
      if (isApprovalDetailMessage(message)) {
        return Boolean(!message.content.trim() && latestDetailIds.get(profile) === message.id && getArray(message.widgets).some(isApprovalDetailWidget))
      }
      return true
    })
    .map((message) => (isApprovalListMessage(message) || isApprovalDetailMessage(message)) ? { ...message, content: '' } : message)
    .filter(messageHasDisplayContent)
}

function messageHasDisplayContent(message) {
  return Boolean(
    message.content ||
    message.reasoningContent ||
    message.approvalDetail ||
    messageWidgetsToRender(message).length ||
    getArray(message.uiActions).length ||
    shouldShowInteractionCard(message)
  )
}

function normalFinishReason(value) {
  const reason = compactText(value).toLowerCase()
  return !reason || ['stop', 'completed', 'complete', 'success', 'done'].includes(reason)
}

function hasMetricWarning(metrics) {
  return Boolean(metrics?.errorClass || !normalFinishReason(metrics?.finishReason))
}

function shouldShowDiagnostics(message) {
  if (!message || message.role !== 'assistant') return false
  return Boolean(
    message.reasoningContent &&
    (
      !message.content ||
      message.approvalDetail ||
      messageWidgetsToRender(message).length ||
      getArray(message.uiActions).length ||
      shouldShowInteractionCard(message) ||
      hasMetricWarning(message.metrics)
    )
  ) || hasMetricWarning(message.metrics)
}

function diagnosticsTitle(message) {
  return hasMetricWarning(message?.metrics) ? '调用诊断' : '处理过程'
}

function metricsItems(message) {
  const metrics = getRecord(message?.metrics) || {}
  const items = [
    { label: '模型', value: metrics.model },
    { label: '耗时', value: metrics.latencyMs ? `${metrics.latencyMs} ms` : '' },
    { label: '输入', value: metrics.promptTokens },
    { label: '输出', value: metrics.completionTokens },
    { label: '合计', value: metrics.totalTokens },
    { label: '结束', value: metrics.finishReason },
    { label: '错误', value: metrics.errorClass }
  ]
  return items
    .map((item) => ({ label: item.label, value: displayText(item.value, '') }))
    .filter((item) => item.value)
}

function normalizeSessionSummary(session = {}) {
  return {
    sessionId: String(session.sessionId || session.session_id || ''),
    title: session.title || '设计主管对话',
    updatedAt: session.updatedAt || session.updated_at || new Date().toISOString()
  }
}

function loadLocalSessions() {
  const rows = uni.getStorageSync(STORAGE_KEY)
  localSessions.value = (Array.isArray(rows) ? rows : [])
    .map(normalizeSessionSummary)
    .filter((item) => item.sessionId)
    .sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime())
}

function saveLocalSessions() {
  uni.setStorageSync(STORAGE_KEY, localSessions.value.slice(0, 50))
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
    design_order_transfer: state.design_order_transfer || data.design_order_transfer
  }
  syncRoleProfileState(sessionState.value)
  messages.value = compactApprovalMessages(getArray(sessionState.value.messages))
  scrollBottom()
}

function applyApprovalStateOnly(payload = {}) {
  const data = getRecord(payload.data) || {}
  const state = getRecord(payload.state) || getRecord(data.state) || getRecord(payload) || {}
  sessionState.value = {
    ...sessionState.value,
    ...state,
    design_order_transfer: state.design_order_transfer || data.design_order_transfer || sessionState.value.design_order_transfer
  }
  syncRoleProfileState(sessionState.value)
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

function currentApprovalInbox(state = {}) {
  const approvalState = getRecord(state.design_order_transfer)
  if (!approvalState) return null
  const rows = approvalTodoRows(approvalState.rows)
  return {
    label: '设计主管审批',
    rows,
    total: Number(approvalState.total || rows.length || 0),
    updatedAt: approvalState.updatedAt || ''
  }
}

function approvalTodoRows(value) {
  return getArray(value).flatMap((row) => {
    if (!isDesignApprovalTodoRow(row)) return []
    const requestId = row.requestId || row.id || row.businessId
    if (!requestId) return []
    return [{
      requestId: String(requestId),
      requestNo: displayText(row.requestNo || row.businessNo || row.orderNo, `审批 ${requestId}`),
      title: displayText(row.title || row.moldCode || row.moldNo || row.applyUserName, ''),
      taskId: row.taskId ? String(row.taskId) : '',
      sourceMode: row.sourceMode ? String(row.sourceMode) : ''
    }]
  })
}

function isDesignApprovalTodoRow(row = {}) {
  const canApprove = boolOrNull(row.canDesignApprove ?? row.can_design_approve)
  if (canApprove !== null) return canApprove
  const status = displayText(row.approvalStatus || row.approval_status, '').toLowerCase()
  return ['design_pending', 'pending_design'].includes(status)
}

function boolOrNull(value) {
  if (typeof value === 'boolean') return value
  const text = String(value || '').trim().toLowerCase()
  if (['true', '1', 'yes', 'y'].includes(text)) return true
  if (['false', '0', 'no', 'n'].includes(text)) return false
  return null
}

function approvalDetailFromMessage(message) {
  const widget = message.widgets.find(isApprovalDetailWidget)
  if (!widget) return null
  const fallbackColumns = [
    { key: 'materialNo', label: '编号' },
    { key: 'materialName', label: '名称' },
    { key: 'materialMark', label: '材质' },
    { key: 'specification', label: '规格' },
    { key: 'quantity', label: '数量' }
  ]
  const sections = getArray(widget.sections).map((section) => {
    const columns = getArray(section.columns).length ? section.columns : fallbackColumns
    return {
      ...section,
      columns,
      rows: getArray(section.rows)
    }
  }).filter((section) => section.columns.length || section.rows.length)
  const section = sections[0] || { columns: fallbackColumns, rows: [] }
  return {
    title: widget.title || '设计审批详情',
    subtitle: getArray(widget.stats).map((item) => `${item.label || ''} ${item.value || ''}`.trim()).filter(Boolean).join(' · '),
    columns: section.columns,
    rows: section.rows,
    sections,
    widget,
    interaction: message.interaction || null,
    sourceDetail: widget
  }
}

function approvalDetailSections(detail = {}) {
  return getArray(detail?.sections).map((section) => {
    const columns = getArray(section.columns).length ? section.columns : getArray(detail.columns)
    return {
      ...section,
      columns,
      rows: getArray(section.rows)
    }
  }).filter((section) => section.columns.length && section.rows.length)
}

function approvalMaterialSections(detail = {}) {
  return approvalDetailSections(detail).filter((section) => !isApprovalWorkflowSection(section) && !isApprovalRecordSection(section))
}

function approvalWorkflowSections(detail = {}) {
  const source = getRecord(detail?.sourceDetail) || {}
  const directRows = [
    ...getArray(source.workflowProgress),
    ...getArray(source.workflow_progress),
    ...getArray(source.workflowRows),
    ...getArray(source.workflow_rows),
    ...getArray(source.approvalProgress),
    ...getArray(source.approval_progress)
  ].filter((row) => getRecord(row))
  const sections = approvalDetailSections(detail).filter(isApprovalWorkflowSection)
  if (sections.length) return sections
  if (directRows.length) {
    return [{ title: '审批流程', columns: [], rows: directRows }]
  }
  return []
}

function approvalWorkflowRows(detail = {}) {
  const rows = approvalWorkflowSections(detail).flatMap((section) => getArray(section.rows))
  if (!rows.length) return []
  if (isSubmitWorkflowRow(rows[0], 0)) return rows
  return [
    {
      nodeName: '设计上传提交',
      statusLabel: '已通过',
      approvers: approvalSubmitterName(detail),
      actionComment: '设计上传提交',
      actionTime: approvalSubmitTime(detail, rows),
      syntheticSubmitNode: true
    },
    ...rows
  ]
}

function isApprovalWorkflowSection(section = {}) {
  const title = approvalDetailSectionTitle(section)
  if (/审批流程|流程进度|workflow/i.test(title)) return true
  return getArray(section.rows).some((row) => {
    const record = getRecord(row) || {}
    return Boolean(record.nodeName || record.node_name || record.statusLabel || record.status_label || record.pendingUsers || record.approverUsers)
  })
}

function isApprovalRecordSection(section = {}) {
  const title = approvalDetailSectionTitle(section)
  return /审批记录|处理记录|approval record/i.test(title)
}

function approvalDetailSectionTitle(section = {}) {
  return compactText(section.title || section.label || section.name)
}

function approvalDetailSectionMeta(section = {}) {
  const explicit = compactText(section.meta || section.subtitle || section.description)
  if (explicit) return explicit
  const count = getArray(section.rows).length
  return count ? `${count} 条` : ''
}

function workflowNodeTitle(row = {}, index = 0) {
  const raw = displayText(row.nodeName || row.node_name || row.name || row.title, '审批节点')
  if (index === 0 && ['提交', '发起'].includes(raw.trim())) return '设计上传提交'
  return raw
}

function workflowNodeRawStatus(row = {}) {
  return displayText(row.status || row.state || row.nodeStatus || row.node_status, '').toLowerCase()
}

function workflowNodeStatus(row = {}) {
  const label = compactText(row.statusLabel || row.status_label)
  if (label) return label
  const raw = workflowNodeRawStatus(row)
  const labels = {
    approved: '已通过',
    completed: '已完成',
    done: '已完成',
    passed: '已通过',
    finished: '已完成',
    pending: '待审批',
    active: '待审批',
    current: '待审批',
    processing: '处理中',
    in_progress: '处理中',
    waiting: '待流转',
    wait: '待流转',
    not_started: '待流转',
    todo: '待流转',
    created: '待流转',
    rejected: '已驳回',
    reject: '已驳回',
    cancelled: '已取消',
    canceled: '已取消'
  }
  return labels[raw] || displayText(row.status || row.state, '待流转')
}

function workflowNodeTone(row = {}) {
  const raw = workflowNodeRawStatus(row)
  if (['approved', 'completed', 'done', 'passed', 'finished'].includes(raw)) return 'done'
  if (['pending', 'active', 'current', 'processing', 'in_progress'].includes(raw)) return 'active'
  if (['rejected', 'reject', 'cancelled', 'canceled', 'error'].includes(raw)) return 'error'
  const label = workflowNodeStatus(row)
  if (/已|通过|完成|结束/.test(label)) return 'done'
  if (/待审|处理中|当前/.test(label)) return 'active'
  if (/驳回|拒绝|取消/.test(label)) return 'error'
  return 'waiting'
}

function workflowNodePeople(row = {}) {
  const direct = compactText(row.approvers || row.actionUser || row.action_user || row.actionUserName || row.action_user_name || row.operator || row.userName || row.user_name)
  if (direct && direct !== '-') return direct
  const users = [
    ...getArray(row.pendingUsers || row.pending_users),
    ...getArray(row.approverUsers || row.approver_users)
  ].map((user) => {
    const record = getRecord(user) || {}
    return compactText(record.nickName || record.nick_name || record.userName || record.user_name || record.name)
  }).filter(Boolean)
  return Array.from(new Set(users)).join('、')
}

function workflowAvatarText(people = '', status = '') {
  const text = compactText(people)
  if (text.includes('设计') || text.includes('采购')) return '主管'
  if (text.includes('系统')) return '系统'
  return text.slice(0, 2) || compactText(status).slice(0, 2) || '审'
}

function workflowNodeComment(row = {}) {
  return compactText(row.actionComment || row.action_comment || row.comment || row.opinion)
}

function workflowNodeTime(row = {}) {
  return formatApprovalTime(row.actionTime || row.action_time || row.updatedAt || row.updated_at || row.createdAt || row.created_at || row.time)
}

function workflowAssigneeStatus(row = {}, index = 0) {
  const title = workflowNodeTitle(row, index)
  const tone = workflowNodeTone(row)
  if (isSubmitWorkflowRow(row, index)) return '已提交'
  if (title.includes('结束')) return tone === 'done' ? '已结束' : '待结束'
  if (tone === 'done') return '已处理'
  if (tone === 'active') return '待处理'
  if (tone === 'error') return '已退回'
  return '待流转'
}

function isSubmitWorkflowRow(row = {}, index = 0) {
  const title = workflowNodeTitle(row, index).trim()
  return title === '设计上传提交' || title === '提交' || title === '发起'
}

function workflowNodeRecordVisible(row = {}, index = 0) {
  if (isSubmitWorkflowRow(row, index)) return true
  const tone = workflowNodeTone(row)
  return tone === 'done' || tone === 'error' || Boolean(workflowNodeComment(row) || workflowNodeTime(row))
}

function formatApprovalTime(value) {
  const raw = compactText(value)
  if (!raw || raw === '-') return ''
  const normalized = raw.replace('T', ' ').replace(/\.\d+$/, '')
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/)
  return match ? `${match[1]}-${match[2]}-${match[3]} ${match[4]}:${match[5]}` : normalized
}

function currentWorkflowNode(rows = []) {
  return rows.find((row, index) => !isSubmitWorkflowRow(row, index) && workflowNodeTone(row) === 'active') ||
    rows.find((row, index) => !isSubmitWorkflowRow(row, index) && !workflowNodeTitle(row, index).includes('结束')) ||
    rows[0] ||
    null
}

function approvalStatusLabel(detail = {}, rows = []) {
  const node = currentWorkflowNode(rows)
  const status = node ? workflowNodeStatus(node) : ''
  if (/已.*通过|完成|结束/.test(status)) return '已通过'
  if (/驳回|拒绝/.test(status)) return '已驳回'
  return '审批中'
}

function approvalStatusClass(status = '') {
  if (status.includes('驳回')) return 'error'
  if (status.includes('通过')) return 'done'
  return 'active'
}

function approvalSubmitterName(detail = {}) {
  const source = getRecord(detail?.sourceDetail) || {}
  const values = getRecord(detail?.interaction?.values) || {}
  return displayText(
    values.submitterName || values.applyUserName || values.applicantName || values.creatorName || values.createBy || values.createdBy ||
      source.submitterName || source.applyUserName || source.applicantName || source.creatorName || source.createBy || source.createdBy,
    '超级管理员'
  )
}

function approvalSubmitTime(detail = {}, rows = []) {
  const source = getRecord(detail?.sourceDetail) || {}
  const values = getRecord(detail?.interaction?.values) || {}
  return formatApprovalTime(values.submitTime || values.createdAt || values.createTime || values.startedAt || source.submitTime || source.createdAt || source.createTime || rows[0]?.actionTime || rows[0]?.createdAt || rows[0]?.time)
}

function cleanApprovalTitle(value) {
  return compactText(value)
    .replace(/^设计审批详情[：:]\s*/, '')
    .replace(/^采购审批详情[：:]\s*/, '')
    .replace(/^价格审批详情[：:]\s*/, '')
}

function approvalBusinessLabel(detail = {}) {
  const source = `${detail?.title || ''} ${detail?.profile || ''} ${approvalHeadline(detail)}`
  if (source.includes('采购')) return '采购申请'
  if (source.includes('价格')) return '价格审批'
  return '设计订单'
}

function approvalHeadline(detail = {}) {
  const source = getRecord(detail?.sourceDetail) || {}
  return cleanApprovalTitle(source.title || detail?.headline || detail?.title || approvalRequestNo(detail) || '审批详情')
}

function approvalDetailMetaItems(detail = {}, rows = []) {
  const current = currentWorkflowNode(rows)
  const submit = rows[0] || {}
  return [
    { label: '流程名称', value: cleanApprovalTitle(detail?.title || '设计审批') || '-' },
    { label: '当前节点', value: current ? workflowNodeTitle(current, rows.indexOf(current)) : '-' },
    { label: '发起人', value: workflowNodePeople(submit) || approvalSubmitterName(detail) || '-' },
    { label: '发起时间', value: workflowNodeTime(submit) || approvalSubmitTime(detail, rows) || '-' }
  ]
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
  const selected = getRecord(detail.selected)
  if (selected) return selected
  const source = getRecord(detail.sourceDetail)
  if (source) {
    const sourceRequest = getRecord(source.request)
    if (sourceRequest) return sourceRequest
    return source
  }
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
  return firstValue(detail, ['requestNo', 'businessNo', 'orderNo']) || firstValue(request, ['requestNo', 'businessNo', 'orderNo', 'request_no', 'business_no', 'order_no']) || '-'
}

function approvalDetailFromState(stateValue = {}) {
  const state = getRecord(stateValue) || {}
  const detail = getRecord(state.detail)
  if (!detail) return null
  const requestNo = approvalRequestNo(detail)
  return {
    title: `设计审批详情：${requestNo}`,
    subtitle: `${approvalDetailRows(detail).length} 条明细`,
    sourceDetail: detail,
    selected: getRecord(state.selected) || {},
    columns: [
      { key: 'materialNo', label: '编号' },
      { key: 'materialName', label: '名称' },
      { key: 'materialMark', label: '材质' },
      { key: 'specification', label: '规格' },
      { key: 'quantity', label: '数量' }
    ],
    rows: approvalDetailRows(detail),
    sections: [
      {
        title: '采购明细',
        columns: [
          { key: 'materialNo', label: '编号' },
          { key: 'materialName', label: '名称' },
          { key: 'materialMark', label: '材质' },
          { key: 'specification', label: '规格' },
          { key: 'quantity', label: '数量' }
        ],
        rows: approvalDetailRows(detail)
      }
    ]
  }
}

function approvalActionInteractionFromState(stateValue = {}) {
  const state = getRecord(stateValue) || {}
  const selected = getRecord(state.selected) || {}
  const requestId = state.selectedRequestId || selected.requestId || selected.id
  if (!requestId) return null
  return {
    actionType: 'procurement.approval.action',
    values: {
      action: 'approve',
      requestId,
      requestNo: selected.requestNo || selected.businessNo || selected.orderNo,
      comment: '同意',
      rejectSupported: true
    }
  }
}

function approvalDetailFromResponse(response = {}) {
  const data = getRecord(response.data) || {}
  const state = getRecord(response.state) || getRecord(data.state) || {}
  const candidates = [
    response,
    data,
    data.message,
    ...getArray(response.messages).slice(-1),
    ...getArray(data.messages).slice(-1),
    ...getArray(state.messages).slice(-1)
  ].filter(Boolean)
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
  if (!message.interaction) {
    message.interaction = getRecord(response.interaction) || getRecord(data.interaction)
  }
  const interaction = message.interaction?.actionType === 'procurement.approval.action' ? message.interaction : approvalActionInteractionFromState(state.design_order_transfer)
  const detail = message.approvalDetail || approvalDetailFromState(state.design_order_transfer)
  if (detail && interaction && !detail.interaction) detail.interaction = interaction
  return {
    detail,
    interaction
  }
}

function mergeApprovalDetail(primaryDetail, fallbackDetail) {
  const primary = getRecord(primaryDetail)
  const fallback = getRecord(fallbackDetail)
  if (!primary) return fallback || null
  if (!fallback) return primary
  const primarySections = getArray(primary.sections)
  const fallbackSections = getArray(fallback.sections)
  const sections = mergeApprovalSections(primarySections, fallbackSections)
  return {
    ...fallback,
    ...primary,
    subtitle: primary.subtitle || fallback.subtitle,
    columns: getArray(primary.columns).length ? primary.columns : fallback.columns,
    rows: getArray(primary.rows).length ? primary.rows : fallback.rows,
    sections,
    sourceDetail: {
      ...(getRecord(fallback.sourceDetail) || {}),
      ...(getRecord(primary.sourceDetail) || {})
    },
    selected: getRecord(primary.selected) || getRecord(fallback.selected) || null,
    interaction: getRecord(primary.interaction) || getRecord(fallback.interaction) || null
  }
}

function mergeApprovalSections(primarySections = [], fallbackSections = []) {
  const result = []
  const seen = new Set()
  ;[...primarySections, ...fallbackSections].forEach((section, index) => {
    const record = getRecord(section)
    if (!record) return
    const title = approvalDetailSectionTitle(record)
    const kind = isApprovalWorkflowSection(record) ? 'workflow' : isApprovalRecordSection(record) ? 'record' : 'material'
    const key = `${kind}:${title || index}:${getArray(record.rows).length}`
    if (seen.has(key)) return
    seen.add(key)
    result.push(record)
  })
  return result
}

function canSubmitApproval(message) {
  return message.interaction?.actionType === 'procurement.approval.action'
}

function detailTableStyle(detail) {
  return { width: `${Math.max(detail?.columns?.length || 0, 4) * 180}rpx` }
}

function detailRowStyle(detail) {
  return { gridTemplateColumns: `repeat(${Math.max(detail?.columns?.length || 1, 1)}, minmax(0, 1fr))` }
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

function messageWidgetsToRender(message) {
  return getArray(message.widgets).filter((widget) => {
    if (!widget) return false
    if (message.approvalDetail && isApprovalDetailWidget(widget)) return false
    if (widget.type === 'procurement.design_manager_approval.list') return false
    if (widget.type === 'procurement.purchase_manager_approval.list') return false
    if (widget.type === 'procurement.design_manager_approval.result') return false
    if (widget.type === 'procurement.purchase_manager_approval.result') return false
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

function widgetColumns(section) {
  const rows = widgetRows(section)
  return normalizeWidgetColumns(section?.columns, rows)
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

function widgetTableStyle(section) {
  return { width: `${Math.max(widgetColumns(section).length, 4) * 176}rpx` }
}

function widgetRowStyle(section) {
  return { gridTemplateColumns: `repeat(${Math.max(widgetColumns(section).length || 1, 1)}, minmax(0, 1fr))` }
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
  inputText.value = uiActionPrompt(action)
  scrollBottom()
}

function openDesignOrderPage() {
  uni.navigateTo({ url: '/pages/design/order/index' })
}

async function openOrderCenter() {
  closeSessionDrawer()
  currentMode.value = 'orderCenter'
  sessionId.value = ''
  messages.value = []
  inputText.value = ''
  await refreshOrderCenter()
}

function shouldShowInteractionCard(message) {
  if (!message?.interaction) return false
  const actionType = compactText(message.interaction.actionType || message.interaction.action_type)
  if (actionType === 'procurement.approval.action' && message.approvalDetail) return false
  if (actionType === 'procurement.approval.detail.open') return false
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

function approvalOpenPayload(row) {
  return {
    requestId: row.requestId,
    requestNo: row.requestNo,
    taskId: row.taskId || undefined,
    sourceMode: row.sourceMode || undefined
  }
}

function normalizeApprovalResultContent(content) {
  const value = String(content || '').trim()
  if (value === '设计主管审批已通过，下一步请进入采购主管审批会话继续处理。') return '设计主管已通过。'
  return content
}

async function ensureCurrentSession(title = '设计主管对话', options = {}) {
  if (currentMode.value === 'chat' && sessionId.value) return sessionId.value
  const applyCreatedSession = options.applyCreatedSession !== false
  const res = await designManagerAiConversationApi.createChatSession(title)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '创建设计主管 AI 对话失败')
    return ''
  }
  sessionId.value = res.data?.session_id || ''
  currentMode.value = 'chat'
  roleQueueSummary.value = null
  upsertLocalSession({ sessionId: sessionId.value, title: res.data?.title || title, updatedAt: new Date().toISOString() })
  if (applyCreatedSession) applySession(res)
  return sessionId.value
}

async function ensureResidentSession(options = {}) {
  const res = await designManagerAiConversationApi.getResidentSession()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载设计主管 AI 对话失败')
    return ''
  }
  residentSessionId.value = res.data?.session_id || residentSessionId.value
  sessionId.value = ''
  currentMode.value = options.mode || 'resident'
  applyApprovalStateOnly(res)
  messages.value = []
  return residentSessionId.value
}

async function loadRoleQueueSummary() {
  const res = await designManagerAiConversationApi.getRoleQueueSummary()
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载设计主管待办失败')
    roleQueueSummary.value = null
    return
  }
  roleQueueSummary.value = res.data || null
}

async function loadErpContext() {
  const res = await designManagerAiConversationApi.getErpContext()
  if (res.code === API_CODE_SUCCESS) {
    erpContext.value = res.data || null
  }
}

async function refreshResidentTodo() {
  loading.value = true
  try {
    await Promise.all([ensureResidentSession(), loadErpContext()])
    if (residentSessionId.value) {
      await Promise.all([refreshApprovalInbox(), refreshAgentTasks()])
    }
  } finally {
    loading.value = false
  }
}

async function refreshAgentTasks() {
  agentTaskLoading.value = true
  agentTaskError.value = ''
  try {
    const res = await designManagerAiConversationApi.listAgentTasks({
      role_key: designManagerAiConversationApi.roleContext.key,
      limit: 100
    })
    if (res.code !== API_CODE_SUCCESS) {
      agentTasks.value = []
      agentTaskError.value = res.message || '当前待办任务加载失败'
      return
    }
    agentTasks.value = getArray(res.data)
  } catch (error) {
    agentTasks.value = []
    agentTaskError.value = error?.message || '当前待办任务加载失败'
  } finally {
    agentTaskLoading.value = false
  }
}

async function loadOrderTraces() {
  orderTraceLoading.value = true
  orderTraceError.value = ''
  try {
    const res = await designManagerAiConversationApi.listProcurementTraces({
      q: orderTraceQuery.value || null,
      role_key: designManagerAiConversationApi.roleContext.key,
      limit: orderTraceQuery.value ? 80 : 160,
      completed_only: true,
      search_payload: false,
      include_reconcile: orderTraceView.value !== 'active',
      reconcile_only: orderTraceView.value === 'reconciled',
      shipment_status: orderTraceShipmentStatus.value === 'all' ? null : orderTraceShipmentStatus.value
    })
    if (res.code !== API_CODE_SUCCESS) {
      orderTraceRows.value = []
      selectedOrderTraceKey.value = ''
      orderTraceError.value = res.message || '订单中心加载失败'
      return
    }
    orderTraceRows.value = getArray(res.data)
    if (!orderTraceRows.value.some((trace) => trace.trace_key === selectedOrderTraceKey.value)) {
      selectedOrderTraceKey.value = orderTraceRows.value[0]?.trace_key || ''
    }
  } finally {
    orderTraceLoading.value = false
  }
}

async function refreshOrderCenter() {
  loading.value = true
  try {
    await ensureResidentSession({ mode: 'orderCenter' })
    await loadOrderTraces()
  } finally {
    loading.value = false
  }
}

function applyOrderTraceQuery() {
  orderTraceQuery.value = compactText(orderTraceQueryDraft.value)
  loadOrderTraces()
}

function clearOrderTraceQuery() {
  orderTraceQuery.value = ''
  orderTraceQueryDraft.value = ''
  loadOrderTraces()
}

function changeOrderTraceView(event) {
  const index = Number(event?.detail?.value || 0)
  orderTraceView.value = orderTraceViewOptions[index]?.value || 'all'
  loadOrderTraces()
}

function changeOrderTraceShipment(event) {
  const index = Number(event?.detail?.value || 0)
  orderTraceShipmentStatus.value = orderTraceShipmentOptions[index]?.value || 'all'
  loadOrderTraces()
}

function selectOrderTrace(traceKey) {
  selectedOrderTraceKey.value = traceKey || ''
}

async function loadCurrentSession({ stateOnly = false } = {}) {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  const res = await designManagerAiConversationApi.getSession(id)
  if (res.code !== API_CODE_SUCCESS) {
    toast.showErrorToast(res.message || '加载会话失败')
    return
  }
  if (stateOnly) {
    applyApprovalStateOnly(res)
  } else {
    applySession(res)
  }
}

async function refreshApprovalInbox() {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id) return
  workflowSubmitting.value = true
  try {
    const res = await designManagerAiConversationApi.bootstrapApproval(id)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '审批待办刷新失败')
      return
    }
    applyApprovalStateOnly(res)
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
    const res = await designManagerAiConversationApi.openApprovalDetail(id, approvalOpenPayload(row))
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '审批详情打开失败')
      return
    }
    if (popup) {
      const result = approvalDetailFromResponse(res)
      await loadCurrentSession({ stateOnly: true })
      const stateDetail = approvalDetailFromState(sessionState.value.design_order_transfer)
      activeApprovalDetail.value = mergeApprovalDetail(result.detail, stateDetail)
      activeApprovalInteraction.value = result.interaction || approvalActionInteractionFromState(sessionState.value.design_order_transfer)
      activeApprovalMaterialOpen.value = false
      activeApprovalComment.value = ''
    } else {
      await loadCurrentSession()
    }
    if (popup) {
      approvalPopup.value?.open('bottom')
    }
  } finally {
    workflowSubmitting.value = false
  }
}

async function openApprovalTodoPopup(row) {
  await openApprovalTodo(row, { popup: true })
}

async function openAgentTask(task = {}) {
  const payload = getRecord(task.payload) || {}
  const routeQuery = getRecord(payload.routeQuery || payload.route_query) || {}
  const requestId = payload.requestId || payload.request_id || payload.businessId || payload.business_id || task.source_biz_id || task.sourceBizId
  const requestNo = payload.requestNo || payload.request_no || payload.businessNo || payload.business_no || payload.orderNo || payload.order_no
  const taskId = payload.taskId || payload.task_id || routeQuery.taskId || routeQuery.task_id
  const taskType = normalizedTaskText(task.task_type || task.taskType)
  const domain = normalizedTaskText(task.domain)
  if (domain === 'approval' || taskType === 'approval_todo' || requestId || requestNo) {
    await openApprovalTodoPopup({
      requestId: requestId || requestNo || task.id,
      requestNo: displayText(requestNo || taskTitle(task), `审批 ${requestId || task.id}`),
      title: taskSummary(task),
      taskId: taskId ? String(taskId) : '',
      sourceMode: routeQuery.sourceMode || routeQuery.source_mode || 'workflow'
    })
    return
  }
  toast.showToast('该任务暂无移动端处理面板，已为你打开设计订单。')
  openDesignOrderPage()
}

function closeApprovalPopup() {
  approvalPopup.value?.close()
}

function toggleApprovalMaterial() {
  activeApprovalMaterialOpen.value = !activeApprovalMaterialOpen.value
}

async function submitApprovalWithInteraction(interaction, action) {
  const id = currentMode.value === 'resident' ? residentSessionId.value : sessionId.value
  if (!id || interaction?.actionType !== 'procurement.approval.action') return
  workflowSubmitting.value = true
  try {
    const values = getRecord(interaction.values) || {}
    const defaultComment = action === 'reject' ? '设计主管驳回' : '设计主管通过'
    const payload = { ...values, action, approved: action === 'approve', comment: compactText(activeApprovalComment.value) || defaultComment }
    const res = await designManagerAiConversationApi.submitApprovalAction(id, payload)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '审批提交失败')
      return
    }
    closeApprovalPopup()
    if (currentMode.value === 'resident') {
      applyApprovalStateOnly(res)
      await loadCurrentSession({ stateOnly: true })
    } else {
      await loadCurrentSession()
    }
    toast.showSuccessToast(action === 'approve' ? '已通过' : '已驳回')
  } finally {
    workflowSubmitting.value = false
  }
}

async function submitApprovalFromMessage(message, action) {
  if (!canSubmitApproval(message)) return
  await submitApprovalWithInteraction(message.interaction, action)
}

async function submitActiveApproval(action) {
  await submitApprovalWithInteraction(activeApprovalInteraction.value, action)
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || busy.value) return
  const shouldResetMessages = currentMode.value !== 'chat' || !sessionId.value
  const optimisticMessage = { role: 'user', content, createdAt: new Date().toISOString() }
  sending.value = true
  inputText.value = ''
  messages.value = shouldResetMessages ? [optimisticMessage] : [...messages.value, optimisticMessage]
  scrollBottom()
  try {
    const id = await ensureCurrentSession(content.slice(0, 30) || '设计主管对话', { applyCreatedSession: false })
    if (!id) return
    const res = await designManagerAiConversationApi.sendMessage(id, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      return
    }
    await loadCurrentSession()
    if (currentMode.value === 'chat') {
      upsertLocalSession({ sessionId: sessionId.value, title: content.slice(0, 30) || '设计主管对话', updatedAt: new Date().toISOString() })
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
  currentMode.value = 'resident'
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
  nextTick(() => {
    ensureCurrentSession('设计主管对话').then((id) => {
      if (id) refreshApprovalInbox()
    })
  })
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
  const res = await designManagerAiConversationApi.deleteSession(item.sessionId)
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
  const ok = await authGuard(['ai:procurementConversation:designManager', 'design:order:approve'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await refreshResidentTodo()
}

onLoad(initPage)
onShow(() => {
  if (initialized.value) {
    if (currentMode.value === 'resident') refreshResidentTodo()
    else if (currentMode.value === 'orderCenter') refreshOrderCenter()
    else if (sessionId.value) loadCurrentSession()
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
.todo-summary-items { margin-top:12rpx; display:flex; flex-wrap:wrap; gap:8rpx; }
.todo-summary-items text { max-width:100%; padding:6rpx 12rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#1d4ed8; font-size:20rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; box-sizing:border-box; }
.todo-refresh { flex:0 0 auto; height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.todo-refresh text { color:#334155; font-size:22rpx; }
.todo-items { margin-top:12rpx; display:grid; gap:10rpx; }
.todo-item { padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; }
.todo-item text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.todo-item text:last-child { display:block; margin-top:4rpx; color:#64748b; font-size:21rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.workbench-note { margin-top:12rpx; padding:16rpx; border:1rpx solid #d9e2ef; border-radius:12rpx; background:#fff; box-shadow:0 10rpx 24rpx rgba(15,23,42,.04); }
.workbench-note text:first-child { display:block; color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; }
.workbench-note text:last-child { display:block; margin-top:5rpx; color:#64748b; font-size:21rpx; line-height:1.45; }
.role-action-list { margin-top:12rpx; display:grid; gap:10rpx; }
.role-action-btn { width:100%; min-height:76rpx; margin:0; padding:14rpx 16rpx; border:1rpx solid #bfdbfe; border-radius:12rpx; background:#eff6ff; display:flex; align-items:center; gap:12rpx; text-align:left; box-sizing:border-box; }
.role-action-icon { flex:0 0 auto; width:42rpx; height:42rpx; border-radius:10rpx; background:#dbeafe; display:flex; align-items:center; justify-content:center; }
.role-action-body { flex:1; min-width:0; display:grid; gap:3rpx; }
.role-action-body text:first-child { color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; }
.role-action-body text:last-child { color:#64748b; font-size:21rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.guide-line { margin-top:18rpx; }
.guide-card { display:flex; align-items:flex-start; gap:12rpx; padding:16rpx 18rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eef6ff; box-sizing:border-box; }
.guide-icon { flex:0 0 auto; width:38rpx; height:38rpx; border-radius:10rpx; background:#dbeafe; display:flex; align-items:center; justify-content:center; }
.guide-card text { flex:1; min-width:0; color:#0f172a; font-size:24rpx; line-height:1.55; }
.section-label { display:block; margin-top:10rpx; color:#0f172a; font-size:24rpx; font-weight:900; }
.approval-panel { margin:0 32rpx 24rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.approval-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.approval-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.approval-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.approval-refresh { flex:0 0 auto; width:56rpx; height:56rpx; min-height:56rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; }
.approval-list { margin-top:14rpx; display:flex; flex-wrap:wrap; gap:10rpx; }
.approval-item { flex:0 1 auto; max-width:100%; min-height:58rpx; margin:0; padding:0 18rpx; border:1rpx solid #bfdbfe; border-radius:10rpx; background:#eff6ff; text-align:left; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; }
.approval-item text { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-item text:first-child { color:#1d4ed8; font-size:23rpx; font-weight:900; }
.approval-item text:last-child { color:#64748b; font-size:20rpx; }
.todo-page-heading { margin:0 32rpx 18rpx; display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.todo-page-heading > view:first-child { flex:1; min-width:0; }
.todo-page-title { display:block; color:#0f172a; font-size:36rpx; line-height:1.25; font-weight:900; }
.todo-page-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.todo-notification-pill { flex:0 0 auto; min-width:118rpx; height:56rpx; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; display:flex; align-items:center; justify-content:center; gap:6rpx; box-sizing:border-box; }
.todo-notification-pill text { color:#2563eb; font-size:21rpx; font-weight:900; white-space:nowrap; }
.todo-notification-panel { margin:0 32rpx 18rpx; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.todo-notification-head { display:flex; align-items:center; justify-content:space-between; gap:12rpx; margin-bottom:10rpx; }
.todo-notification-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.todo-notification-head text:last-child { color:#64748b; font-size:20rpx; }
.todo-notification-item { width:100%; min-height:68rpx; margin:0 0 8rpx; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; text-align:left; box-sizing:border-box; }
.todo-notification-item:last-child { margin-bottom:0; }
.todo-notification-item view { flex:1; min-width:0; display:grid; gap:4rpx; }
.todo-notification-item view text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.todo-notification-item view text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; word-break:break-word; }
.todo-notification-item > text { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eaf2ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.role-task-panel { margin:0 32rpx 24rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.role-task-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; }
.role-task-title { display:block; color:#0f172a; font-size:26rpx; font-weight:900; }
.role-task-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.role-task-refresh { flex:0 0 auto; min-width:104rpx; height:56rpx; min-height:56rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; display:flex; align-items:center; justify-content:center; gap:6rpx; }
.role-task-refresh text { color:#334155; font-size:22rpx; font-weight:800; }
.role-task-stats { margin-top:14rpx; display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:8rpx; }
.role-task-stats view { min-width:0; padding:12rpx 8rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; text-align:center; }
.role-task-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.role-task-stats text:first-child { color:#64748b; font-size:19rpx; }
.role-task-stats text:last-child { margin-top:4rpx; color:#0f172a; font-size:28rpx; font-weight:900; }
.role-task-state { margin-top:14rpx; padding:18rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; display:flex; align-items:flex-start; gap:12rpx; }
.role-task-state.error { border-color:#fecaca; background:#fff7f7; }
.role-task-state view { flex:1; min-width:0; display:grid; gap:4rpx; }
.role-task-state text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.role-task-state text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.role-task-list { margin-top:14rpx; display:grid; gap:12rpx; }
.role-task-card { width:100%; min-height:96rpx; margin:0; padding:16rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; text-align:left; box-sizing:border-box; }
.role-task-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.role-task-main { flex:1; min-width:0; display:grid; gap:5rpx; }
.role-task-card-title { color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.role-task-card-summary { color:#64748b; font-size:21rpx; line-height:1.4; word-break:break-word; }
.role-task-status { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.role-task-status.status-in-progress { background:#fff7ed; color:#c2410c; }
.role-task-status.status-waiting-external { background:#fefce8; color:#a16207; }
.role-task-meta { margin-top:12rpx; display:flex; align-items:center; justify-content:space-between; gap:10rpx; }
.role-task-meta text { min-width:0; color:#94a3b8; font-size:20rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-current-list { margin-top:14rpx; display:grid; gap:10rpx; }
.approval-current-group-title { padding:12rpx 14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.approval-current-group-title view { flex:1; min-width:0; display:grid; gap:4rpx; }
.approval-current-group-title view text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.approval-current-group-title view text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; }
.approval-current-group-title > text { flex:0 0 auto; padding:4rpx 10rpx; border-radius:999rpx; background:#eaf2ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.approval-current-card { width:100%; min-height:78rpx; margin:0; padding:14rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:12rpx; text-align:left; box-sizing:border-box; }
.approval-current-card view { flex:1; min-width:0; display:grid; gap:4rpx; }
.approval-current-card text:first-child { color:#1d4ed8; font-size:24rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-current-card text:last-child { color:#64748b; font-size:21rpx; line-height:1.35; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-center-panel { margin:0 24rpx 24rpx; padding:0; border:0; background:transparent; box-shadow:none; }
.order-center-head { display:flex; align-items:center; justify-content:space-between; gap:16rpx; padding:2rpx 4rpx 0; }
.order-center-title { display:block; color:#0f172a; font-size:30rpx; line-height:1.32; font-weight:900; }
.order-center-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.order-center-refresh { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; justify-content:center; box-shadow:0 6rpx 16rpx rgba(15,23,42,.05); }
.order-center-search { margin-top:18rpx; min-height:70rpx; padding:0 10rpx 0 16rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; box-shadow:0 6rpx 16rpx rgba(15,23,42,.04); }
.order-center-search input { flex:1; min-width:0; height:60rpx; color:#0f172a; font-size:23rpx; }
.order-center-clear { flex:0 0 auto; width:42rpx; height:42rpx; min-height:42rpx; margin:0; padding:0; border:0; border-radius:50%; background:transparent; display:flex; align-items:center; justify-content:center; }
.order-center-query-btn { flex:0 0 auto; height:50rpx; min-height:50rpx; margin:0; padding:0 18rpx; border:0; border-radius:11rpx; background:#2563eb; color:#fff; font-size:21rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.order-trace-filters { margin-top:12rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:10rpx; }
.order-trace-filters > view { min-width:0; padding:12rpx 14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 6rpx 16rpx rgba(15,23,42,.035); box-sizing:border-box; }
.order-trace-filters text { display:block; margin-bottom:7rpx; color:#64748b; font-size:19rpx; font-weight:800; }
.order-trace-picker { min-height:34rpx; color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-center-stats { margin-top:14rpx; display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8rpx; }
.order-center-stats view { min-width:0; padding:12rpx 6rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; text-align:center; box-shadow:0 6rpx 16rpx rgba(15,23,42,.035); }
.order-center-stats text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-center-stats text:first-child { color:#64748b; font-size:18rpx; }
.order-center-stats text:last-child { margin-top:4rpx; color:#0f172a; font-size:23rpx; font-weight:900; }
.order-center-state { margin-top:16rpx; padding:28rpx 14rpx; border:1rpx dashed #cbd5e1; border-radius:14rpx; background:#f8fafc; text-align:center; }
.order-center-state.error { border-color:#fecaca; background:#fff7f7; }
.order-center-state text { color:#64748b; font-size:23rpx; line-height:1.4; }
.order-trace-list { margin-top:16rpx; display:grid; gap:12rpx; }
.order-trace-card { width:100%; margin:0; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; text-align:left; box-sizing:border-box; box-shadow:0 6rpx 16rpx rgba(15,23,42,.04); }
.order-trace-card.active { border-color:#93c5fd; background:#f8fbff; box-shadow:0 8rpx 20rpx rgba(37,99,235,.08); }
.order-trace-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.order-trace-card-head > view:first-child { flex:1; min-width:0; display:grid; gap:4rpx; }
.order-trace-card-head > view:last-child { flex:0 0 auto; display:grid; justify-items:end; gap:5rpx; }
.order-trace-title { color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.order-trace-subtitle { color:#64748b; font-size:21rpx; line-height:1.35; word-break:break-word; }
.order-trace-stage { color:#64748b; font-size:19rpx; font-weight:800; }
.order-trace-status { padding:4rpx 10rpx; border-radius:999rpx; background:#dcfce7; color:#166534; font-size:19rpx; font-weight:900; }
.order-trace-status.blocker { background:#fee2e2; color:#b91c1c; }
.order-trace-next { display:block; margin-top:12rpx; color:#334155; font-size:22rpx; line-height:1.4; word-break:break-word; }
.order-trace-detail { margin-top:16rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 6rpx 16rpx rgba(15,23,42,.04); }
.order-trace-detail-title { display:grid; gap:4rpx; }
.order-trace-detail-title text:first-child { color:#2563eb; font-size:20rpx; font-weight:900; }
.order-trace-detail-title text:nth-child(2) { color:#0f172a; font-size:25rpx; font-weight:900; }
.order-trace-detail-title text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; }
.order-trace-detail-grid { margin-top:12rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.order-trace-detail-grid view { min-width:0; padding:10rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#fff; }
.order-trace-detail-grid text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.order-trace-detail-grid text:first-child { color:#64748b; font-size:19rpx; }
.order-trace-detail-grid text:last-child { margin-top:3rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.order-trace-timeline { margin-top:12rpx; display:grid; gap:8rpx; }
.order-trace-timeline view { padding:10rpx 12rpx; border-left:4rpx solid #bfdbfe; background:#fff; border-radius:0 10rpx 10rpx 0; display:grid; gap:3rpx; }
.order-trace-timeline text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.order-trace-timeline text:nth-child(2),.order-trace-timeline text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; }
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
.diagnostic-card { margin-top:12rpx; padding:13rpx 14rpx; border-radius:14rpx; border:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.diagnostic-head { display:flex; align-items:center; gap:8rpx; }
.diagnostic-head text { color:#475569; font-size:21rpx; font-weight:900; }
.diagnostic-text { display:block; margin-top:8rpx; color:#64748b; font-size:21rpx; line-height:1.45; white-space:pre-wrap; word-break:break-word; }
.diagnostic-metrics { margin-top:8rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.diagnostic-metrics view { min-width:0; padding:8rpx 10rpx; border-radius:10rpx; background:#fff; border:1rpx solid #e2e8f0; }
.diagnostic-metrics text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.diagnostic-metrics text:first-child { color:#94a3b8; font-size:18rpx; }
.diagnostic-metrics text:last-child { margin-top:2rpx; color:#334155; font-size:21rpx; font-weight:800; }
.approval-detail-card { margin-top:12rpx; padding:14rpx; border-radius:16rpx; background:#fff; border:1rpx solid #dbe4ef; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.detail-head text:first-child { display:block; color:#0f172a; font-size:24rpx; font-weight:900; }
.detail-head text:last-child { display:block; margin-top:4rpx; color:#64748b; font-size:20rpx; }
.detail-section-list { margin-top:12rpx; display:grid; gap:12rpx; }
.detail-section { min-width:0; display:grid; gap:8rpx; }
.detail-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.detail-section-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.detail-section-head text:last-child { flex:0 0 auto; color:#64748b; font-size:20rpx; line-height:1.35; }
.detail-table-scroll { width:100%; margin-top:12rpx; }
.detail-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; box-sizing:border-box; }
.detail-row { display:grid; gap:8rpx; padding:12rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; }
.detail-row:last-child { border-bottom:0; }
.detail-row text { min-width:0; color:#334155; font-size:22rpx; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.detail-row.table-head { background:#f8fafc; }
.detail-row.table-head text { color:#64748b; font-weight:900; }
.approval-actions { display:flex; justify-content:flex-end; gap:10rpx; margin-top:12rpx; }
.popup-actions { flex:0 0 auto; margin:0 -24rpx calc(-24rpx - env(safe-area-inset-bottom)); padding:16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom)); border-top:1rpx solid #e2e8f0; background:rgba(255,255,255,.98); box-shadow:0 -10rpx 28rpx rgba(15,23,42,.08); display:grid; gap:12rpx; }
.approval-comment-box { display:grid; gap:8rpx; }
.approval-comment-box > text { color:#334155; font-size:22rpx; font-weight:900; }
.approval-comment-box textarea { width:100%; min-height:76rpx; max-height:160rpx; padding:14rpx; border:1rpx solid #cbd5e1; border-radius:12rpx; background:#fff; color:#0f172a; font-size:22rpx; line-height:1.45; box-sizing:border-box; }
.approval-action-row { display:flex; justify-content:flex-end; gap:10rpx; }
.approve-btn,.reject-btn { height:60rpx; min-height:60rpx; margin:0; padding:0 22rpx; border-radius:12rpx; font-size:23rpx; font-weight:900; }
.approve-btn { border:0; background:#2f7d68; color:#fff; }
.reject-btn { border:1rpx solid #fecaca; background:#fef2f2; color:#b91c1c; }
.widget-stack { width:100%; margin-top:12rpx; display:grid; gap:12rpx; }
.ai-widget-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-card.widget-type-procurement-order-list { padding:0; overflow:hidden; }
.ai-widget-card.widget-type-procurement-design_manager_approval-detail .ai-widget-table { width:760rpx !important; }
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
.typing-row { margin-bottom:24rpx; }
.typing-bubble { min-width:104rpx; padding:22rpx 24rpx; }
.typing-dots { height:18rpx; display:flex; align-items:center; gap:8rpx; }
.typing-dot { width:10rpx; height:10rpx; border-radius:50%; background:#94a3b8; animation:typingPulse 1.2s ease-in-out infinite; }
.typing-dot:nth-child(2) { animation-delay:.16s; }
.typing-dot:nth-child(3) { animation-delay:.32s; }
@keyframes typingPulse {
  0%,80%,100% { opacity:.35; transform:translateY(0); }
  40% { opacity:1; transform:translateY(-5rpx); }
}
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
.approval-popup { height:78vh; max-height:78vh; padding:24rpx 24rpx calc(24rpx + env(safe-area-inset-bottom)); border-radius:24rpx 24rpx 0 0; background:#fff; box-sizing:border-box; display:flex; flex-direction:column; overflow:hidden; }
.popup-head { flex:0 0 auto; display:flex; align-items:flex-start; gap:16rpx; padding-bottom:18rpx; border-bottom:1rpx solid #e2e8f0; }
.popup-title-wrap { flex:1; min-width:0; }
.popup-title { display:block; color:#0f172a; font-size:29rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.popup-subtitle { display:block; margin-top:6rpx; color:#64748b; font-size:22rpx; line-height:1.35; }
.popup-close { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin:0; padding:0; border:0; border-radius:50%; background:#f1f5f9; display:flex; align-items:center; justify-content:center; }
.popup-body { flex:1; min-height:0; height:0; overflow:hidden; }
.popup-body-inner { padding:18rpx 0 42rpx; }
.approval-detail-hero { padding:18rpx; border:1rpx solid #bfdbfe; border-radius:16rpx; background:#f8fbff; display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.approval-detail-hero view { flex:1; min-width:0; display:grid; gap:5rpx; }
.approval-detail-hero view text:first-child { color:#2563eb; font-size:20rpx; line-height:1.35; font-weight:900; }
.approval-detail-hero view text:nth-child(2) { color:#0f172a; font-size:28rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.approval-detail-hero view text:last-child { color:#64748b; font-size:21rpx; line-height:1.35; word-break:break-word; }
.approval-status-pill { flex:0 0 auto; padding:6rpx 12rpx; border-radius:999rpx; background:#fff7ed; color:#c2410c; font-size:20rpx; line-height:1.35; font-weight:900; }
.approval-status-pill.done { background:#dcfce7; color:#166534; }
.approval-status-pill.error { background:#fee2e2; color:#b91c1c; }
.approval-detail-meta { margin-top:12rpx; display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8rpx; }
.approval-detail-meta view { min-width:0; padding:12rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; box-sizing:border-box; }
.approval-detail-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-detail-meta text:first-child { color:#64748b; font-size:19rpx; }
.approval-detail-meta text:last-child { margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.approval-tool-section { margin-top:14rpx; display:grid; gap:12rpx; }
.approval-tool-section-title { display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.approval-tool-section-title text { color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; }
.approval-workflow-timeline { display:grid; gap:12rpx; }
.approval-workflow-node { position:relative; display:flex; align-items:flex-start; gap:12rpx; }
.approval-workflow-dot { flex:0 0 auto; width:18rpx; height:18rpx; margin-top:22rpx; border:4rpx solid #cbd5e1; border-radius:50%; background:#fff; box-sizing:border-box; }
.approval-workflow-node.done .approval-workflow-dot { border-color:#22c55e; background:#dcfce7; }
.approval-workflow-node.active .approval-workflow-dot { border-color:#2563eb; background:#dbeafe; }
.approval-workflow-node.error .approval-workflow-dot { border-color:#ef4444; background:#fee2e2; }
.approval-workflow-card { flex:1; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-sizing:border-box; }
.approval-workflow-card-head { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.approval-workflow-card-head view { flex:1; min-width:0; display:grid; gap:4rpx; }
.approval-workflow-card-head view text:first-child { color:#0f172a; font-size:24rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.approval-workflow-card-head view text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; }
.approval-workflow-card-head > text { flex:0 0 auto; color:#94a3b8; font-size:19rpx; line-height:1.35; }
.approval-workflow-people { margin-top:10rpx; display:flex; align-items:center; gap:10rpx; }
.approval-workflow-people > text { flex:0 0 auto; width:42rpx; height:42rpx; border-radius:50%; background:#eaf2ff; color:#2563eb; font-size:18rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.approval-workflow-people view { flex:1; min-width:0; display:grid; gap:2rpx; }
.approval-workflow-people view text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.approval-workflow-people view text:last-child { color:#64748b; font-size:19rpx; }
.approval-material-btn { flex:0 0 auto; min-width:116rpx; height:46rpx; min-height:46rpx; margin:0; padding:0 12rpx; border:0; border-radius:10rpx; background:#eaf2ff; display:flex; align-items:center; justify-content:center; gap:5rpx; }
.approval-material-btn text { color:#2563eb; font-size:19rpx; font-weight:900; white-space:nowrap; }
.approval-workflow-comment { margin-top:10rpx; padding:10rpx 12rpx; border-radius:10rpx; background:#f8fafc; display:grid; gap:4rpx; }
.approval-workflow-comment text:first-child { color:#64748b; font-size:19rpx; font-weight:900; }
.approval-workflow-comment text:last-child { color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.approval-drawer-empty { display:block; padding:18rpx; border:1rpx dashed #cbd5e1; border-radius:12rpx; background:#f8fafc; color:#64748b; font-size:22rpx; line-height:1.45; text-align:center; }
.approval-record-list { display:grid; gap:8rpx; }
.approval-record-list view { padding:12rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#fff; display:grid; gap:4rpx; }
.approval-record-list text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.approval-record-list text { color:#64748b; font-size:20rpx; line-height:1.35; word-break:break-word; }
.approval-material-sections { margin-top:14rpx; }
.preview-empty { display:block; padding:30rpx 0; color:#94a3b8; font-size:24rpx; text-align:center; }
button::after { border:0; }
</style>
