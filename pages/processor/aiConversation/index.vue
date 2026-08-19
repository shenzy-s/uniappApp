<template>
  <view class="page">
    <workbench-reminder />
    <view class="chat-head">
      <button class="icon-btn back-btn" @click="goBack">
        <uni-icons type="left" size="22" color="#334155" />
      </button>
      <button class="icon-btn menu-btn" @click="openSessionDrawer">
        <uni-icons type="bars" size="22" color="#334155" />
      </button>
      <view class="chat-title-wrap">
        <text class="chat-title">加工商 AI 对话</text>
        <text class="chat-subtitle">{{ currentMode === 'todo' ? '加工商常驻会话' : '新对话 / 历史会话' }} · 加工任务、进度反馈、异常协同</text>
      </view>
      <view class="head-actions">
        <button class="icon-btn" @click="startNewChat">
          <uni-icons type="plusempty" size="18" color="#2563eb" />
        </button>
        <agent-notification-bell
          ref="notificationBell"
          role-resident="processor"
          :role-notifications="processorRoleNotifications"
          :mark-role-notification-read="markProcessorRoleNotificationRead"
          :clear-role-notification-list="clearProcessorRoleNotifications"
          :refresh-role-notification-list="refreshProcessorRoleNotifications"
          @open="handleNotificationOpen"
        />
      </view>
    </view>

    <view class="mode-tabs">
      <button :class="modeClass('todo')" @click="openResidentSession">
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

    <scroll-view
      class="message-scroll"
      scroll-y
      :scroll-into-view="scrollIntoView"
      :scroll-with-animation="true"
    >
      <view class="message-content-inner">
        <template v-if="currentMode === 'todo'">
        <view class="processor-todo-page">
          <view class="processor-page-head">
            <view>
              <text class="processor-page-title">加工商待办事项</text>
              <text class="processor-page-subtitle">{{ processorTodoSummaryText }}</text>
            </view>
            <button class="small-action" :disabled="loading || processorTodoLoading" @click="loadTodoPage">刷新</button>
          </view>

          <view v-if="todoTaskWidgets.length" class="processor-widget-list">
            <view v-for="(widget, widgetIndex) in todoTaskWidgets" :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`" :class="['ai-widget-card', widgetTypeClass(widget)]">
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
                    <view v-for="(row, rowIndex) in widgetRows(section)" :key="`todo-widget-row-${rowIndex}`" class="ai-widget-row" :style="widgetRowStyle(section)">
                      <text v-for="column in widgetColumns(section)" :key="column.key">{{ cellText(row[column.key], column.key) }}</text>
                    </view>
                  </view>
                </scroll-view>
                <text v-else class="ai-widget-empty">{{ widgetEmptyText(section) }}</text>
              </view>
            </view>
          </view>

          <external-reconcile-task-panel
            ref="externalReconcilePanel"
            :tasks="processorReconcileTasks"
            :loading="processorReconcileLoading"
            @refresh="loadTodoPage"
          />

          <view v-if="qualityDispatchTodos.length" class="quality-dispatch-mobile-panel">
            <view class="quality-dispatch-mobile-head">
              <view>
                <text>品质分发待办</text>
                <text>{{ qualityDispatchLoading ? '正在读取' : `${qualityDispatchTodos.length} 条待处理 · 含时间节点` }}</text>
              </view>
              <button class="small-action" :disabled="qualityDispatchLoading" @click="loadQualityDispatchTodos">刷新</button>
            </view>
            <view v-if="qualityDispatchError" class="empty-state inline-state">
              <text>{{ qualityDispatchError }}</text>
            </view>
            <view v-else-if="!qualityDispatchLoading && !qualityDispatchTodos.length" class="processor-empty-card">
              <uni-icons type="list" size="18" color="#64748b" />
              <view>
                <text>暂无品质分发待办</text>
                <text>当前没有网页端品质分发待处理数据。</text>
              </view>
            </view>
            <view v-if="qualityDispatchTodos.length" class="quality-dispatch-mobile-list">
              <view v-for="item in qualityDispatchTodos" :key="qualityDispatchKey(item)" class="quality-dispatch-mobile-card">
                <view class="quality-dispatch-mobile-top">
                  <view>
                    <text>{{ qualityDispatchRepairNo(item) }}</text>
                    <text>{{ qualityDispatchStageLabel(item) }}</text>
                  </view>
                  <button @click="openQualityDispatchTodo(item)">跟进中</button>
                </view>
                <text class="quality-dispatch-mobile-desc">{{ qualityDispatchContent(item) }}</text>
                <view v-if="qualityDispatchMeta(item).length" class="quality-dispatch-mobile-meta">
                  <view v-for="meta in qualityDispatchMeta(item)" :key="meta.label">
                    <text>{{ meta.label }}</text>
                    <text>{{ meta.value }}</text>
                  </view>
                </view>
                <view v-if="qualityDispatchAttachments(item).length" class="quality-dispatch-mobile-attachments">
                  <text>附件（{{ qualityDispatchAttachments(item).length }}）</text>
                  <view>
                    <button v-for="attachment in qualityDispatchAttachments(item)" :key="attachment.url || attachment.name" @click="openQualityAttachment(attachment)">
                      {{ attachment.name || '查看附件' }}
                    </button>
                  </view>
                </view>
                <view class="quality-dispatch-mobile-timeline">
                  <view v-for="(step, index) in qualityDispatchWorkflowSteps(item)" :key="step.key" :class="qualityDispatchStepClass(item, index)">
                    <text>{{ step.label }}</text>
                    <text v-if="index === qualityDispatchStageIndex(item)">到达 {{ formatDateTime(firstText(item.updatedAt, item.updated_at, item.createdAt, item.created_at)) }}{{ qualityDispatchDueTime(item) ? ` · 截止 ${qualityDispatchDueTime(item)}` : '' }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>

          <view class="queue-panel processor-todo-panel">
            <view class="queue-head">
              <view>
                <text class="queue-title">加工方待办</text>
                <text class="queue-subtitle">{{ processorTodoLoading ? '正在读取' : `${processorTodos.length} 项待处理` }}</text>
              </view>
            </view>

            <view v-if="processorTodoError" class="empty-state inline-state">
              <text>{{ processorTodoError }}</text>
            </view>
            <view v-else-if="!processorTodoLoading && !processorTodos.length" class="processor-empty-card">
              <uni-icons type="list" size="18" color="#64748b" />
              <view>
                <text>暂无加工待办</text>
                <text>当前没有需要报价、接单、回复、上报进度或确认来料的任务。</text>
              </view>
            </view>

            <view v-if="processorTodos.length" class="processor-todo-list">
              <view v-for="todo in processorTodos" :key="todo.id" class="processor-todo-card">
                <view class="processor-todo-main">
                  <text class="processor-todo-eyebrow">{{ todoTypeLabel(todo.todoType) }}{{ todo.remindCount > 0 ? ` · 已催办 ${todo.remindCount} 次` : '' }}</text>
                  <text class="processor-todo-title">{{ todo.title }}</text>
                  <text v-if="todo.description" class="processor-todo-desc">{{ todo.description }}</text>
                </view>
                <view class="processor-todo-side">
                  <text>{{ todo.dueAt ? `截止 ${formatDateTime(todo.dueAt)}` : '待处理' }}</text>
                  <button class="primary-action compact" @click="openProcessorTodo(todo)">去处理</button>
                </view>
              </view>
            </view>
          </view>
        </view>

        </template>

        <view v-else-if="currentMode === 'orderCenter'" class="processor-order-page">
          <view class="processor-page-head">
            <view>
              <text class="processor-page-title">我的委外工单</text>
              <text class="processor-page-subtitle">进行中的委外工单按模号分组查看，可按发货状态筛选。</text>
            </view>
            <view class="processor-page-actions">
              <button class="small-action" :disabled="processorOrderLoading" @click="refreshOrderCenter">刷新</button>
              <button class="primary-action processor-top-ship-action" @click="openProcessorProductShip()">发货</button>
            </view>
          </view>
          <view class="processor-order-toolbar">
            <view class="processor-order-search">
              <uni-icons type="search" size="16" color="#64748b" />
              <input v-model="processorOrderKeyword" confirm-type="search" placeholder="按模号、工单号或项目号查询" @confirm="refreshOrderCenter" />
              <button @click="refreshOrderCenter">查询</button>
            </view>
            <scroll-view class="processor-order-filters" scroll-x>
              <button v-for="item in processorShipmentFilters" :key="item.value" :class="{ active: processorShipmentStatus === item.value }" @click="selectProcessorShipmentStatus(item.value)">
                {{ item.label }}
              </button>
            </scroll-view>
          </view>
          <view class="processor-order-count">{{ processorOrderSummaryText }}</view>
          <view v-if="processorOrderError" class="empty-state inline-state">
            <text>{{ processorOrderError }}</text>
          </view>
          <view v-else-if="!processorOrderLoading && !processorOrderRows.length" class="processor-empty-card trace-empty">
            <uni-icons type="list" size="18" color="#64748b" />
            <view>
              <text>暂无匹配的委外工单</text>
              <text>可调整查询条件或发货状态后重试。</text>
            </view>
          </view>
          <view v-if="processorOrderGroups.length" class="processor-trace-groups">
            <view v-for="group in processorOrderGroups" :key="group.key" class="processor-trace-group">
              <button class="processor-trace-group-head" @click="toggleProcessorOrderGroup(group.key)">
                <view><text>模号</text><text>{{ group.moldNo }}</text></view>
                <view><text>{{ group.orders.length }} 单</text><text>{{ group.statusText }}</text></view>
              </button>
              <view v-if="expandedProcessorOrderGroups[group.key] !== false" class="processor-trace-list">
                <view v-for="order in group.orders" :key="order.id" class="processor-trace-card">
                  <button class="processor-trace-card-head" @click="toggleProcessorOrder(order.id)">
                    <view>
                      <text>委外工单号</text>
                      <text>{{ order.orderNo || `#${order.id}` }}</text>
                      <text>{{ processorOrderMetaText(order) }}</text>
                    </view>
                    <view>
                      <text>{{ processorOrderStatusLabel(order) }}</text>
                      <text>{{ processorOrderStageLabel(order.stage) }}</text>
                    </view>
                  </button>
                  <view v-if="expandedProcessorOrderIds[order.id]" class="processor-trace-detail">
                    <view class="processor-trace-meta">
                      <view v-for="item in processorOrderDetailItems(order)" :key="item.label">
                        <text>{{ item.label }}</text>
                        <text>{{ item.value }}</text>
                      </view>
                    </view>
                    <text v-if="order.shipBlockedReason && !order.canProductShip" class="processor-trace-error">{{ order.shipBlockedReason }}</text>
                  </view>
                </view>
              </view>
            </view>
          </view>
        </view>

        <view v-else-if="currentMode === 'chat' && !messages.length" class="processor-chat-home">
          <view class="processor-chat-title-wrap">
            <text class="processor-chat-title">有什么我能帮你的吗？</text>
            <text class="processor-chat-subtitle">AI 可能会犯错，请核实重要信息。</text>
          </view>
          <view class="processor-prompt-groups">
            <view v-for="group in processorPromptGroups" :key="group.title" class="processor-prompt-group">
              <text class="processor-prompt-title">{{ group.title }}</text>
              <view class="processor-prompt-list">
                <button v-for="prompt in group.items" :key="prompt" @click="sendPrompt(prompt)">{{ prompt }}</button>
              </view>
            </view>
          </view>
        </view>

        <view v-if="currentMode === 'chat' && loading && !messages.length" class="empty-state">
          <text>加载加工商 AI 对话中...</text>
        </view>

        <view v-if="currentMode === 'chat'" v-for="(message, index) in messages" :id="`msg-${index}`" :key="messageKey(message, index)" :class="['message-row', message.role === 'user' ? 'is-user' : 'is-assistant']">
          <view class="avatar">
            <text>{{ message.role === 'user' ? '加' : 'AI' }}</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>{{ message.role === 'user' ? '加工商' : '加工助手' }}</text>
              <text>{{ formatTime(message.createdAt) }}</text>
            </view>
            <view v-if="message.content" class="bubble">
              <text class="message-content">{{ message.content }}</text>
            </view>

            <view v-if="messageWidgetsToRender(message).length" class="widget-stack">
              <view v-for="(widget, widgetIndex) in messageWidgetsToRender(message)" :key="widget.id || `${widget.type || 'widget'}-${widgetIndex}`" :class="['ai-widget-card', widgetTypeClass(widget)]">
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
              <view v-for="(action, actionIndex) in getArray(message.uiActions)" :key="action.id || `${action.actionType || 'action'}-${actionIndex}`" :class="['ui-action-chip', uiActionClass(action), canRunUiAction(action) ? 'clickable' : '']" @click="handleUiAction(action)">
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
                <button v-for="(option, optionIndex) in interactionOptions(message.interaction)" :key="`${option.value}-${optionIndex}`" class="interaction-option" :disabled="!canSubmitInteraction(message.interaction)" @click="submitInteraction(message.interaction, option.value)">
                  <text>{{ option.label }}</text>
                  <text v-if="option.description">{{ option.description }}</text>
                </button>
              </view>
              <view v-else-if="canSubmitInteraction(message.interaction)" class="card-actions">
                <button class="primary-action" @click="submitInteraction(message.interaction, true)">{{ interactionSubmitLabel(message.interaction) }}</button>
              </view>
              <text class="interaction-foot">该确认项已单独展示，请按提示在 ERP 或对应业务页面继续处理。</text>
            </view>
          </view>
        </view>
        <view v-if="currentMode === 'chat' && isAwaitingAiReply" class="message-row is-assistant typing-row">
          <view class="avatar">
            <text>AI</text>
          </view>
          <view class="bubble-wrap">
            <view class="message-meta">
              <text>加工助手</text>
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

    <view v-if="currentMode === 'chat'" class="processor-composer-wrap">
      <view v-if="processorToolsOpen" class="processor-tool-popover">
        <view class="processor-tool-head">
          <text>快捷查询</text>
          <text>加工商</text>
        </view>
        <view class="processor-tool-grid">
          <button
            v-for="tool in processorQueryTools"
            :key="tool.id"
            class="processor-tool-item"
            @click="runProcessorTool(tool)"
          >
            <view class="processor-tool-icon">
              <uni-icons :type="tool.icon" size="15" color="#3f7f70" />
            </view>
            <view>
              <text>{{ tool.label }}</text>
              <text>{{ tool.description }}</text>
            </view>
          </button>
        </view>
        <view class="processor-tool-section">
          <text>常用操作</text>
          <view class="processor-tool-grid">
            <button
              v-for="tool in processorActionTools"
              :key="tool.id"
              class="processor-tool-item"
              @click="runProcessorTool(tool)"
            >
              <view class="processor-tool-icon">
                <uni-icons :type="tool.icon" size="15" color="#3f7f70" />
              </view>
              <view>
                <text>{{ tool.label }}</text>
                <text>{{ tool.description }}</text>
              </view>
            </button>
          </view>
        </view>
      </view>
      <view class="composer-toolbar">
        <button class="composer-tool-btn" @click="toggleProcessorTools">
          <uni-icons type="settings" size="15" color="#334155" />
          <text>工具</text>
        </button>
      </view>
    </view>

    <view v-if="currentMode === 'chat'" class="input-bar">
      <view class="textbox">
        <textarea
          v-model="inputText"
          class="message-input"
          auto-height
          :adjust-position="true"
          maxlength="-1"
          :show-confirm-bar="false"
          confirm-type="send"
          placeholder="可跟进加工任务、交期或异常反馈..."
          placeholder-class="message-input-placeholder"
        />
      </view>
      <button class="send-btn" :disabled="sending || !inputText.trim()" @click="sendMessage">
        {{ sending ? '发送中' : '发送' }}
      </button>
    </view>

    <processor-quote-dialog
      :todo="activeQuoteTodo"
      :open-request="quoteOpenRequest"
      @saved="handleQuoteHandled"
      @submitted="handleQuoteHandled"
    />
    <processor-order-dialog
      v-if="orderDialogVisible"
      :todo="activeOrderTodo"
      @accepted="handleOrderHandled"
      @rejected="handleOrderHandled"
      @close="closeOrderDialog"
    />
    <processor-material-receipt-dialog
      v-if="materialReceiptDialogVisible"
      :todo="activeMaterialReceiptTodo"
      @received="handleMaterialReceiptHandled"
      @close="closeMaterialReceiptDialog"
    />

    <uni-popup ref="processorShipPopup" type="bottom" background-color="#ffffff">
      <view class="processor-ship-sheet">
        <view class="processor-ship-sheet-head">
          <view>
            <text>发货登记</text>
            <text>勾选本次需要发货的零件</text>
          </view>
          <button @click="closeProcessorShipPopup"><uni-icons type="closeempty" size="22" color="#64748b" /></button>
        </view>
        <view class="processor-ship-fields">
          <input v-model="processorShipForm.logisticsCompany" placeholder="物流公司（可选）" />
          <input v-model="processorShipForm.trackingNo" placeholder="物流单号（可选）" />
          <input v-model="processorShipForm.shipFrom" placeholder="发货地（可选）" />
          <input v-model="processorShipForm.shipTo" placeholder="收货地" />
        </view>
        <scroll-view class="processor-ship-list" scroll-y>
          <view v-if="processorShipLoading" class="processor-ship-empty">正在加载可发货零件...</view>
          <view v-else-if="processorShipLoadError" class="processor-ship-empty error">{{ processorShipLoadError }}</view>
          <view v-else-if="!processorShippableParts.length" class="processor-ship-empty">当前没有可发货零件</view>
          <view v-else-if="processorShipBlockedOrderCount" class="processor-ship-warning">
            {{ processorShipBlockedOrderCount }} 张工单存在 ERP 关联异常，已禁止勾选；其他工单可正常发货。
          </view>
          <view v-for="group in processorShipGroups" :key="group.orderId" :class="group.validationError ? 'processor-ship-group error' : 'processor-ship-group'">
            <view class="processor-ship-group-head">
              <view>
                <text>{{ group.moldNo }}</text>
                <text>{{ group.orderNo }}</text>
                <text v-if="group.validationError" class="processor-ship-group-error">ERP 关联异常：{{ group.validationError }}</text>
              </view>
              <button :class="group.validationError ? 'disabled' : ''" @click="toggleProcessorShipGroup(group)">{{ group.validationError ? '不可发货' : (processorShipGroupSelected(group) ? '取消全选' : '全选') }}</button>
            </view>
            <view v-for="part in group.parts" :key="part.key" :class="part.validationError ? 'processor-ship-part disabled' : (processorShipPartSelected(part) ? 'processor-ship-part active' : 'processor-ship-part')" @click="toggleProcessorShipPart(part)">
              <view class="processor-ship-check"><uni-icons v-if="processorShipPartSelected(part)" type="checkmarkempty" size="15" color="#fff" /></view>
              <view><text>{{ part.partNo }} · {{ part.partName || '未命名零件' }}</text><text>模号 {{ part.moldCode || group.moldNo }} · 剩余 {{ part.remainingQty }} 件</text></view>
            </view>
          </view>
        </scroll-view>
        <view class="processor-ship-sheet-foot">
          <text>已选 {{ processorSelectedShipParts.length }} 个零件 · {{ processorSelectedShipQty }} 件</text>
          <button class="primary-action" :disabled="processorShipSubmitting || !processorSelectedShipParts.length" @click="submitProcessorShipment">
            {{ processorShipSubmitting ? '提交中...' : `登记发货（${processorSelectedShipParts.length}）` }}
          </button>
        </view>
      </view>
    </uni-popup>

    <uni-popup ref="sessionDrawer" type="left" background-color="#ffffff">
      <view class="session-drawer">
        <view class="drawer-head">
          <text class="drawer-title">加工商 AI 对话</text>
          <button class="icon-btn" @click="closeSessionDrawer">
            <uni-icons type="closeempty" size="19" color="#64748b" />
          </button>
        </view>

        <view class="drawer-nav">
          <button :class="currentMode === 'todo' ? 'drawer-link active' : 'drawer-link'" @click="openResidentSession">
            <uni-icons type="compose" size="17" color="#334155" />
            <text>常驻会话</text>
          </button>
          <button :class="currentMode === 'chat' && !sessionId ? 'drawer-link active' : 'drawer-link'" @click="startNewChat">
            <uni-icons type="plusempty" size="17" color="#334155" />
            <text>新对话</text>
          </button>
          <button :class="currentMode === 'orderCenter' ? 'drawer-link active' : 'drawer-link'" @click="openOrderCenter">
            <uni-icons type="list" size="17" color="#334155" />
            <text>订单中心</text>
          </button>
        </view>

        <scroll-view class="drawer-section session-scroll" scroll-y :show-scrollbar="true">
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
                <text class="session-title">{{ item.title || '加工商对话' }}</text>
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
        </scroll-view>

        <view class="drawer-foot">
          <uni-icons type="gear" size="17" color="#64748b" />
          <text>设置</text>
        </view>
      </view>
    </uni-popup>
  </view>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import { onHide, onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import { API_CODE_SUCCESS, STORAGE_KEY_USER_INFO } from '../constants/app'
import { processorAiConversationApi } from '../api/processor/aiConversation'
import { processorApi } from '../api/processor/processor'
import { authGuard } from '../router/guard'
import { useToast } from '../hooks/useToast'
import { normalizeAiMessage as contractNormalizeMessage, resolveSessionId, resolveSessionState } from '../utils/aiConversationContract'
import { AI_ACTION_FALLBACK_MESSAGE, executeAiAction } from '../services/aiActionRouter'
import { openAiNotification } from '../services/aiNotificationRouter'
import { useRoleAiConversation } from '../hooks/useRoleAiConversation'
import ExternalReconcileTaskPanel from '../../../components/external-reconcile-task-panel/external-reconcile-task-panel.vue'

const toast = useToast()
const sessionId = ref('')
const residentSessionId = ref('')
const messages = ref([])
const inputText = ref('')
const loading = ref(false)
const sending = ref(false)
const initialized = ref(false)
const scrollIntoView = ref('')
const currentMode = ref('todo')
const sessionDrawer = ref(null)
const sessionState = ref({})
const notificationBell = ref(null)
const processorTodos = ref([])
const processorTodoLoading = ref(false)
const processorTodoError = ref('')
const activeQuoteTodo = ref({})
const quoteOpenRequest = ref(0)
const activeOrderTodo = ref({})
const orderDialogVisible = ref(false)
const activeMaterialReceiptTodo = ref({})
const materialReceiptDialogVisible = ref(false)
const processorReconcileTasks = ref([])
const externalReconcilePanel = ref(null)
const processorReconcileLoading = ref(false)
const qualityDispatchTodos = ref([])
const qualityDispatchLoading = ref(false)
const qualityDispatchError = ref('')
const processorOrderRows = ref([])
const processorOrderTotal = ref(0)
const processorOrderLoading = ref(false)
const processorOrderError = ref('')
const processorOrderKeyword = ref('')
const processorShipmentStatus = ref('all')
const expandedProcessorOrderGroups = ref({})
const expandedProcessorOrderIds = ref({})
const processorShipPopup = ref(null)
const processorShipLoading = ref(false)
const processorShipSubmitting = ref(false)
const processorShippableParts = ref([])
const processorShipLoadError = ref('')
const selectedProcessorShipParts = ref({})
const processorShipQrDraft = ref({})
const processorShipForm = reactive({
  logisticsCompany: '',
  trackingNo: '',
  shipFrom: '',
  shipTo: '青岛瑞利杰金属有限公司'
})
const processorShipmentFilters = [
  { value: 'all', label: '全部' },
  { value: 'not_shipped', label: '未发货' },
  { value: 'shipped', label: '已发货' },
  { value: 'delivered', label: '已送达' }
]
const processorToolsOpen = ref(false)
let queueTimer = null
let queueRefreshing = false
const STORAGE_KEY_PROCESSOR_AI_SESSIONS = 'processor_ai_conversation_sessions'
const PROCESSOR_ROLE_NOTIFICATION_TOPICS = new Set([
  'processor_inquiry_received',
  'processor_inquiry_tax_prompt',
  'processor_inquiry_delivery_prompt',
  'processor_delivery_review_rejected',
  'processor_inquiry_needed',
  'processor_formal_quote_urge',
  'processor_quote_time_closed',
  'processor_order_pending_accept',
  'processor_order_accepted',
  'processor_order_rejected',
  'processor_order_cancelled',
  'processor_quote_submitted',
  'processor_material_shipped',
  'processor_material_receipt_confirmed',
  'processor_followup_remind',
  'processor_task_received',
  'processor_delivery_risk',
  'processor_exception_reported',
  'processor_drawing_anomaly_reported',
  'processor_progress_reported',
  'reconcile_external_confirm_todo',
  'reconcile_dispute_result',
  'mold_repair_drawing_changed'
])
const {
  sessions: localSessions,
  readCache: readHistoryCache,
  syncHistory: syncSharedHistory,
  upsertSession: sharedUpsertSession,
  removeSession: sharedRemoveSession,
  togglePinned: sharedTogglePinned
} = useRoleAiConversation({ roleKey: 'processor', storageKey: STORAGE_KEY_PROCESSOR_AI_SESSIONS })

const processorPromptGroups = [
  {
    title: '项目对话',
    items: ['查看我接单的全部委外项目', '查看待报价的询价邀请', '查看成品未发货项目']
  },
  {
    title: '通用对话',
    items: ['上报进度', '异常上报', '查看零件图纸']
  },
  {
    title: '委外状态查询',
    items: ['查一下 E26-0002 的项目状态', '查看我需要回复的询价', '哪些委外订单交期临近？']
  }
]

const processorToolbarTools = [
  {
    id: 'view-projects',
    label: '查看所有项目',
    prompt: '查看我接单的全部委外项目',
    description: '列出当前加工商已接单的全部委外项目',
    kind: 'query',
    icon: 'list'
  },
  {
    id: 'view-pending-product-shipment',
    label: '查看成品未发货项目',
    prompt: '查看成品未发货项目',
    description: '列出待发回瑞利杰本厂（成品库）的项目',
    kind: 'query',
    icon: 'folder-add'
  },
  {
    id: 'report-progress',
    label: '上报进度',
    prompt: '上报进度',
    description: '打开生产进度填报表单',
    kind: 'action',
    icon: 'paperplane',
    route: '/pages/processor/progress/index'
  },
  {
    id: 'product-ship',
    label: '成品发货',
    prompt: '成品发货',
    description: '打开成品发货表单，发回瑞利杰本厂（成品库）',
    kind: 'action',
    icon: 'upload',
    route: '/pages/processor/product-ship/index'
  },
  {
    id: 'report-exception',
    label: '异常上报',
    prompt: '异常上报',
    description: '上报委外加工异常',
    kind: 'action',
    icon: 'info',
    route: '/pages/entrust/exceptionReport/index'
  }
]

const processorQueryTools = computed(() => processorToolbarTools.filter((tool) => tool.kind === 'query'))
const processorActionTools = computed(() => processorToolbarTools.filter((tool) => tool.kind === 'action'))

const busy = computed(() => sending.value || loading.value)
const isAwaitingAiReply = computed(() => sending.value && messages.value[messages.value.length - 1]?.role === 'user')
const processorRoleNotifications = computed(() => {
  const state = getRecord(sessionState.value) || {}
  const viewerKey = roleNotificationViewerKey(state)
  const readIds = actorRoleNotificationIds(state, 'role_notification_read_by_actor', viewerKey)
  const dismissedIds = actorRoleNotificationIds(state, 'role_notification_dismissed_by_actor', viewerKey)
  const seen = new Set()
  return getArray(state.role_notifications || state.roleNotifications)
    .map((notification, index) => {
      const record = getRecord(notification)
      if (!record) return null
      const payload = getRecord(record.payload) || {}
      const id = firstText(record.id) || legacyRoleNotificationId(record, index)
      const topic = firstText(record.topic, record.notificationType, record.notification_type, 'system')
      const roleProfileKey = firstText(
        record.roleProfileKey,
        record.role_profile_key,
        record.roleKey,
        record.role_key,
        payload.roleProfileKey,
        payload.role_profile_key,
        payload.roleKey,
        payload.role_key
      ).toLowerCase()
      return {
        ...record,
        id,
        topic,
        content: firstText(record.content, record.message, payload.message, payload.summary),
        createdAt: firstText(record.createdAt, record.created_at) || null,
        payload,
        roleProfileKey
      }
    })
    .filter(Boolean)
    .filter((notification) => {
      if (!notification.content || seen.has(notification.id)) return false
      seen.add(notification.id)
      if (notification.read === true || readIds.has(notification.id) || dismissedIds.has(notification.id)) return false
      if (notification.roleProfileKey) return notification.roleProfileKey === 'processor'
      return PROCESSOR_ROLE_NOTIFICATION_TOPICS.has(notification.topic)
    })
    .sort((left, right) => String(right.createdAt || '').localeCompare(String(left.createdAt || '')))
})
const todoTaskWidgets = computed(() => messages.value.flatMap((message) => messageWidgetsToRender(message)).filter(isProcessorTodoWidget))
const processorTodoSummaryText = computed(() => {
  const widgetCount = todoTaskWidgets.value.reduce((total, widget) => total + widgetSections(widget).reduce((sum, section) => sum + widgetRows(section).length, 0), 0)
  const todoCount = processorTodos.value.length + qualityDispatchTodos.value.length + processorReconcileTasks.value.length
  if (loading.value || processorTodoLoading.value || processorReconcileLoading.value || qualityDispatchLoading.value) return '正在同步网页端加工商待办'
  if (widgetCount || todoCount) return `${widgetCount + todoCount} 项待处理`
  return '暂无需要处理的加工任务'
})
const processorOrderGroups = computed(() => groupProcessorOrders(processorOrderRows.value))
const processorOrderEntries = computed(() => processorOrderGroups.value)
const processorShipGroups = computed(() => {
  const groups = new Map()
  processorShippableParts.value.forEach((part) => {
    if (!groups.has(part.orderId)) groups.set(part.orderId, { orderId: part.orderId, orderNo: part.orderNo, moldNo: part.moldCode || part.moldNo || '未标明模号', validationError: part.validationError, parts: [] })
    groups.get(part.orderId).parts.push(part)
  })
  return Array.from(groups.values())
})
const processorShipBlockedOrderCount = computed(() => processorShipGroups.value.filter((group) => group.validationError).length)
const processorSelectedShipParts = computed(() => processorShippableParts.value.filter((part) => !part.validationError && selectedProcessorShipParts.value[part.key]))
const processorSelectedShipQty = computed(() => processorSelectedShipParts.value.reduce((total, part) => total + part.remainingQty, 0))
const processorOrderSummaryText = computed(() => {
  if (processorOrderLoading.value && !processorOrderRows.value.length) return '正在加载委外工单'
  return `${processorOrderTotal.value || processorOrderRows.value.length} 单`
})
const groupedLocalSessions = computed(() => {
  const groups = []
  const labels = ['今天', '昨天', '近七天', '更早']
  labels.forEach((label) => {
    const sessions = localSessions.value.filter((item) => dateGroup(item.updatedAt) === label)
    if (sessions.length) groups.push({ label, sessions })
  })
  return groups
})

function modeClass(mode) {
  return currentMode.value === mode ? 'mode-tab active' : 'mode-tab'
}

function displayText(value, fallback = '-') {
  const text = value === undefined || value === null ? '' : String(value).trim()
  return text || fallback
}

function getRecord(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : null
}

function getArray(value) {
  return Array.isArray(value) ? value : []
}

function text(value, fallback = '') {
  const result = value === undefined || value === null ? '' : String(value).trim()
  return result || fallback
}

function compactText(value) {
  return text(value, '')
}

function firstText(...values) {
  for (const value of values) {
    const result = compactText(value)
    if (result) return result
  }
  return ''
}

function responseRows(value) {
  const record = getRecord(value) || {}
  if (Array.isArray(value)) return value
  if (Array.isArray(record.items)) return record.items
  if (Array.isArray(record.rows)) return record.rows
  if (Array.isArray(getRecord(record.data)?.items)) return getRecord(record.data).items
  if (Array.isArray(getRecord(record.data)?.rows)) return getRecord(record.data).rows
  if (Array.isArray(record.data)) return record.data
  return []
}

function normalizeProcessorTodo(value) {
  const row = getRecord(value)
  const id = Number(row?.id)
  if (!row || !Number.isFinite(id)) return null
  return {
    id,
    todoType: compactText(row.todoType || row.todo_type),
    title: compactText(row.title) || '加工待办',
    description: compactText(row.description),
    refType: compactText(row.refType || row.ref_type),
    refId: row.refId ?? row.ref_id ?? null,
    payload: getRecord(row.payload) || {},
    dueAt: compactText(row.dueAt || row.due_at),
    remindCount: Number(row.remindCount ?? row.remind_count ?? 0) || 0
  }
}

function todoTypeLabel(value) {
  return {
    inquiry_response: '询价回复',
    order_accept: '工单接单',
    followup_response: '催单回复',
    progress_report: '进度上报',
    material_receipt_confirm: '来料确认'
  }[compactText(value)] || '加工任务'
}

function qualityDispatchKey(item = {}) {
  return firstText(item.repairOrderId, item.repair_order_id, item.repairNo, item.repair_no, item.exceptionId, item.exception_id, JSON.stringify(item).slice(0, 80))
}

function qualityDispatchRepairNo(item = {}) {
  return firstText(item.repairNo, item.repair_no, item.requestNo, item.request_no, item.exceptionNo, item.exception_no, '品质分发单')
}

function qualityDispatchStage(item = {}) {
  return firstText(item.stage, item.currentNode, item.current_node, item.status, 'pending_quality_dispatch')
}

function qualityDispatchStageLabel(item = {}) {
  return {
    pending_quality_dispatch: '待品质分发',
    pending_solution: '待填解决方法',
    pending_procurement_review: '待采购发起',
    pending_supplier_reply: '待供应商回复',
    pending_buyer_confirmation: '待采购确认',
    pending_supplier_ack: '待供应商确认',
    pending_procurement_archive: '待采购归档',
    pending_reporter_confirm: '待上报方确认',
    pending_quality_archive: '待品质归档'
  }[qualityDispatchStage(item)] || '品质处理'
}

function qualityDispatchContent(item = {}) {
  return displayText(firstText(item.abnormalReason, item.abnormal_reason, item.abnormalDesc, item.abnormal_desc, item.description, item.remark), '品质分发待处理')
}

function qualityDispatchMeta(item = {}) {
  const rows = [
    { label: '上报方', value: [firstText(item.reporterDeptName, item.reporter_dept_name), firstText(item.reporterUserName, item.reporter_user_name)].filter(Boolean).join(' / ') },
    { label: '项目号', value: firstText(item.projectNo, item.project_no, item.projectCode, item.project_code) },
    { label: '关联单号', value: firstText(item.relatedDocNo, item.related_doc_no, item.sourceNo, item.source_no) },
    { label: '责任供应商', value: firstText(item.supplierName, item.supplier_name, getRecord(item.supplierCollaboration)?.supplierName, getRecord(item.supplier_collaboration)?.supplier_name) },
    { label: '采购单', value: firstText(item.orderNo, item.order_no, getRecord(item.supplierCollaboration)?.orderNo, getRecord(item.supplier_collaboration)?.order_no) },
    { label: '模具/零件', value: [firstText(item.moldNo, item.mold_no), firstText(item.partNo, item.part_no, item.partName, item.part_name)].filter(Boolean).join(' / ') },
    { label: '异常类型', value: qualityExceptionTypeLabel(firstText(item.exceptionType, item.exception_type)) },
    { label: '严重程度', value: qualityExceptionLevelLabel(firstText(item.exceptionLevel, item.exception_level, item.severity, item.severityLabel, item.severity_label)) },
    { label: '来源模块', value: firstText(item.sourceModule, item.source_module, item.sourceType, item.source_type) },
    { label: '异常编号', value: firstText(item.exceptionId, item.exception_id) ? `#${firstText(item.exceptionId, item.exception_id)}` : '' },
    { label: '责任处理', value: [firstText(item.dispatchDeptLabel, item.dispatch_dept_label, item.responsibleDeptName, item.responsible_dept_name), firstText(item.responsibleUserName, item.responsible_user_name)].filter(Boolean).join(' / ') },
    { label: '解决方法', value: qualityDispatchStage(item) !== 'pending_quality_dispatch' ? firstText(item.solutionContent, item.solution_content) : '' }
  ]
  return rows.filter((entry) => firstText(entry.value)).map((entry) => ({ ...entry, value: displayText(entry.value) }))
}

function qualityExceptionTypeLabel(value) {
  return {
    outsourcing_delay: '委外延期',
    outsourcing_quality_issue: '委外质量异常',
    outsourcing_issue: '委外单据异常',
    outsourcing_material_margin: '材料余量异常',
    outsourcing_material_tolerance: '材料公差异常',
    outsourcing_material_quality: '材料材质异常',
    outsourcing_material_can_use: '材料可用性确认',
    outsourcing_material_issue: '委外材料异常',
    machine_fault: '机台故障',
    quality_issue: '质量异常',
    other_issue: '其他异常',
    mold_repair_modify: '修图改图-修改'
  }[value] || value
}

function qualityExceptionLevelLabel(value) {
  return { normal: '一般', important: '重要', urgent: '紧急' }[value] || value
}

function qualityDispatchAttachments(item = {}) {
  const raw = item.attachments || item.attachment || item.files || ''
  if (Array.isArray(raw)) {
    return raw.map((entry) => {
      const record = getRecord(entry) || {}
      return { name: firstText(record.name, record.fileName, record.file_name, record.title, record.url), url: firstText(record.url, record.href, record.path) }
    }).filter((entry) => entry.name || entry.url)
  }
  return compactText(raw).split(',').map((url) => url.trim()).filter(Boolean).map((url) => ({ name: url.split('/').pop() || url, url }))
}

function qualityDispatchWorkflowType(item = {}) {
  const collaboration = getRecord(item.supplierCollaboration || item.supplier_collaboration)
  return collaboration ? 'supplier_collaboration' : 'department'
}

function qualityDispatchWorkflowSteps(item = {}) {
  if (qualityDispatchWorkflowType(item) === 'supplier_collaboration') {
    return [
      { key: 'pending_quality_dispatch', label: '待品质分发' },
      { key: 'pending_procurement_review', label: '待采购发起' },
      { key: 'pending_supplier_reply', label: '待供应商回复' },
      { key: 'pending_buyer_confirmation', label: '待采购确认' },
      { key: 'pending_supplier_ack', label: '待供应商确认' },
      { key: 'pending_procurement_archive', label: '待采购归档' },
      { key: 'pending_quality_archive', label: '待品质归档' }
    ]
  }
  return [
    { key: 'pending_quality_dispatch', label: '待品质分发' },
    { key: 'pending_solution', label: '待填解决方法' },
    { key: 'pending_reporter_confirm', label: '待上报方确认' },
    { key: 'pending_quality_archive', label: '待品质归档' }
  ]
}

function qualityDispatchStageIndex(item = {}) {
  const index = qualityDispatchWorkflowSteps(item).findIndex((step) => step.key === qualityDispatchStage(item))
  return index >= 0 ? index : 0
}

function qualityDispatchStepClass(item = {}, index) {
  const current = qualityDispatchStageIndex(item)
  if (index < current) return 'done'
  if (index === current) return 'active'
  return ''
}

function qualityDispatchDueTime(item = {}) {
  return firstText(item.dueTime, item.due_time) ? formatDateTime(firstText(item.dueTime, item.due_time)) : ''
}

function isProcessorTodoWidget(widget = {}) {
  const type = compactText(widget.type || widget.widgetType || widget.widget_type).toLowerCase()
  const title = compactText(widget.title || widget.name)
  return type === 'processor-task-board' || type === 'processor_task_board' || title.includes('加工商待办') || title.includes('品质分发待办')
}

function normalizeProcessorOrder(value) {
  const row = getRecord(value)
  if (!row) return null
  const id = Number(row.id ?? row.orderId ?? row.order_id)
  if (!Number.isFinite(id)) return null
  return {
    id,
    orderNo: compactText(row.orderNo || row.order_no),
    projectNo: compactText(row.projectNo || row.project_no),
    projectName: compactText(row.projectName || row.project_name),
    moldNo: compactText(row.moldNo || row.mold_no) || '未标明模号',
    moldNos: getArray(row.moldNos || row.mold_nos).map(compactText).filter(Boolean),
    stage: compactText(row.stage),
    status: compactText(row.status),
    totalQty: Number(row.totalQty ?? row.total_qty ?? 0) || 0,
    shippedQty: Number(row.shippedQty ?? row.shipped_qty ?? 0) || 0,
    pendingQty: Number(row.pendingQty ?? row.pending_qty ?? 0) || 0,
    pendingPartCount: Number(row.pendingPartCount ?? row.pending_part_count ?? 0) || 0,
    fulfillmentStatus: compactText(row.fulfillmentStatus || row.fulfillment_status),
    canProductShip: Boolean(row.canProductShip ?? row.can_product_ship),
    shipBlockedReason: compactText(row.shipBlockedReason || row.ship_blocked_reason),
    updatedAt: compactText(row.updatedAt || row.updated_at)
  }
}

function normalizeProcessorShipPart(value) {
  const row = getRecord(value)
  if (!row) return null
  const id = Number(row.orderPartId ?? row.order_part_id ?? row.id)
  const orderId = Number(row.orderId ?? row.order_id)
  const remainingQty = Number(row.remainingQty ?? row.remaining_qty ?? 0) || 0
  if (!Number.isFinite(id) || id <= 0 || !Number.isFinite(orderId) || orderId <= 0 || remainingQty <= 0) return null
  return {
    key: compactText(row.rowKey || row.row_key) || `${orderId}-${id}`,
    id,
    orderId,
    orderNo: compactText(row.orderNo || row.order_no),
    moldNo: compactText(row.moldNo || row.mold_no) || '未标明模号',
    moldCode: compactText(row.moldCode || row.mold_code || row.moldNo || row.mold_no),
    partNo: compactText(row.partNo || row.part_no),
    partName: compactText(row.partName || row.part_name),
    remainingQty,
    validationError: ''
  }
}

function processorShipErrorText(value, fallback = 'ERP 关联校验失败') {
  return compactText(value).replace(/:\s*https?:\/\/\S+$/i, '') || fallback
}

function groupProcessorOrders(rows = []) {
  const groups = new Map()
  rows.forEach((order) => {
    const moldNo = compactText(order.moldNo) || '未标明模号'
    const key = moldNo.toLowerCase()
    const existing = groups.get(key)
    if (existing) {
      existing.orders.push(order)
      return
    }
    groups.set(key, {
      key,
      moldNo,
      orders: [order],
      statusText: processorOrderStatusLabel(order)
    })
  })
  return Array.from(groups.values()).map((group) => ({
    ...group,
    orders: group.orders.sort((left, right) => String(right.updatedAt).localeCompare(String(left.updatedAt)))
  }))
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
    summaryItems: getArray(raw.summaryItems || raw.summary_items),
    summaryFields: getArray(raw.summaryFields || raw.summary_fields),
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
      ? [{ title: record.title || '明细', rows, columns: record.columns, total: rows.length, unit: record.unit || '项' }]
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
  const preferred = [
    'orderNo',
    'outsourceOrderNo',
    'batchNo',
    'projectNo',
    'moldNo',
    'partNo',
    'partName',
    'operationName',
    'processName',
    'progress',
    'quantity',
    'finishedQuantity',
    'deliveryDate',
    'expectedDate',
    'statusLabel',
    'status'
  ]
  return [...preferred.filter((key) => keys.includes(key)), ...keys.filter((key) => !preferred.includes(key))]
    .slice(0, 8)
    .map((key) => ({ key, label: smartColumnLabel(key) }))
}

function smartColumnLabel(key) {
  const labels = {
    orderNo: '订单号',
    order_no: '订单号',
    outsourceOrderNo: '委外单号',
    outsource_order_no: '委外单号',
    batchNo: '批次号',
    batch_no: '批次号',
    projectNo: '项目号',
    project_no: '项目号',
    moldNo: '模具号',
    mold_no: '模具号',
    partNo: '零件号',
    part_no: '零件号',
    partName: '零件',
    part_name: '零件',
    operationName: '工序',
    operation_name: '工序',
    processName: '工序',
    process_name: '工序',
    materialNo: '物料号',
    material_no: '物料号',
    materialName: '物料',
    material_name: '物料',
    specification: '规格',
    spec: '规格',
    quantity: '数量',
    qty: '数量',
    finishedQuantity: '完成数',
    finished_qty: '完成数',
    progress: '进度',
    progressPercent: '进度',
    progress_percent: '进度',
    deliveryDate: '交期',
    delivery_date: '交期',
    expectedDate: '预计交期',
    expected_date: '预计交期',
    exceptionType: '异常类型',
    exception_type: '异常类型',
    followupStatus: '跟进状态',
    followup_status: '跟进状态',
    statusLabel: '状态',
    status_label: '状态',
    status: '状态',
    action: '动作',
    success: '结果',
    message: '返回信息',
    value: '内容',
    label: '字段'
  }
  return labels[key] || key
}

function normalizeMessage(message = {}, fallbackRole = 'assistant') {
  const normalized = contractNormalizeMessage({ role: fallbackRole, ...message })
  return { ...normalized, interaction: normalizeInteraction(normalized), uiActions: normalizeUiActions(normalized), widgets: normalizeMessageWidgets(normalized) }
}

function loadLocalSessions() {
  readHistoryCache()
}

function upsertLocalSession(session = {}) {
  sharedUpsertSession(session)
}

function removeLocalSession(sessionIdValue) {
  sharedRemoveSession(sessionIdValue)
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
  if (diffMinutes < 10080) return `${Math.floor(diffMinutes / 1440)} 天`
  return `${date.getMonth() + 1}/${date.getDate()}`
}

function stableRoleNotificationDigest(value = '') {
  let hash = 0
  const content = String(value || '')
  for (let index = 0; index < content.length; index += 1) {
    hash = (hash * 31 + content.charCodeAt(index)) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function legacyRoleNotificationId(notification = {}, index = 0) {
  const topic = firstText(notification.topic, 'system')
  const createdAt = firstText(notification.createdAt, notification.created_at)
  const content = firstText(notification.content)
  return `legacy:${topic}:${createdAt}:${stableRoleNotificationDigest(content)}:${index}`
}

function roleNotificationViewerKey(state = {}) {
  const existing = firstText(state.roleNotificationViewerKey, state.role_notification_viewer_key)
  if (existing) return existing
  const profile = getRecord(uni.getStorageSync(STORAGE_KEY_USER_INFO)) || {}
  const userId = firstText(profile.userId, profile.user_id, profile.id)
  return userId ? `erp:${userId}:role:processor` : ''
}

function actorRoleNotificationIds(state = {}, key, viewerKey) {
  if (!viewerKey) return new Set()
  const byActor = getRecord(state[key]) || {}
  return new Set(getArray(byActor[viewerKey]).map((id) => firstText(id)).filter(Boolean))
}

function applyRoleNotificationResponse(data = {}, options = {}) {
  const current = getRecord(sessionState.value) || {}
  const viewerKey = firstText(data.viewerKey, data.viewer_key, roleNotificationViewerKey(current))
  const readIds = getArray(data.readNotificationIds || data.read_notification_ids)
  const dismissedIds = getArray(data.dismissedNotificationIds || data.dismissed_notification_ids)
  const roleNotifications = getArray(data.roleNotifications || data.role_notifications)
  sessionState.value = {
    ...current,
    role_notifications: roleNotifications.length ? roleNotifications : getArray(current.role_notifications || current.roleNotifications),
    roleNotificationViewerKey: viewerKey,
    role_notification_viewer_key: viewerKey,
    role_notification_read_by_actor: {
      ...(getRecord(current.role_notification_read_by_actor) || {}),
      ...(viewerKey ? { [viewerKey]: readIds } : {})
    },
    role_notification_dismissed_by_actor: {
      ...(getRecord(current.role_notification_dismissed_by_actor) || {}),
      ...(viewerKey ? { [viewerKey]: dismissedIds } : {})
    },
    ...(options.cleared ? { role_notifications_cleared_at: new Date().toISOString() } : {})
  }
}

function applySessionMessages(state = {}) {
  const stateMessages = Array.isArray(state.messages) ? state.messages : []
  sessionState.value = { ...state }
  messages.value = stateMessages.map((message) => normalizeMessage(message)).filter(messageHasDisplayContent)
  scrollBottom()
}

function messageHasDisplayContent(message = {}) {
  return Boolean(message.content || getArray(message.widgets).length || getArray(message.uiActions).length || message.interaction)
}

function openSessionDrawer() {
  loadLocalSessions()
  sessionDrawer.value?.open('left')
}

function goBack() {
  const pages = typeof getCurrentPages === 'function' ? getCurrentPages() : []
  if (pages.length > 1) {
    uni.navigateBack({ delta: 1 })
    return
  }
  uni.reLaunch({ url: '/pages/index/index' })
}

function closeSessionDrawer() {
  sessionDrawer.value?.close()
}

async function openResidentSession() {
  currentMode.value = 'todo'
  closeSessionDrawer()
  await loadTodoPage()
}

async function openOrderCenter() {
  currentMode.value = 'orderCenter'
  sessionId.value = ''
  messages.value = []
  closeSessionDrawer()
  await syncSidebarSummaries()
  await refreshOrderCenter()
}

function startNewChat() {
  currentMode.value = 'chat'
  sessionId.value = ''
  sessionState.value = {}
  messages.value = []
  inputText.value = ''
  processorToolsOpen.value = false
  closeSessionDrawer()
}

async function sendPrompt(prompt) {
  processorToolsOpen.value = false
  inputText.value = prompt
  await sendMessage()
}

function toggleProcessorTools() {
  processorToolsOpen.value = !processorToolsOpen.value
}

async function runProcessorTool(tool = {}) {
  processorToolsOpen.value = false
  if (tool.kind === 'query') {
    await sendPrompt(tool.prompt || tool.label)
    return
  }
  if (tool.route) {
    uni.navigateTo({ url: tool.route })
    return
  }
  await sendPrompt(tool.prompt || tool.label)
}

async function openProcessorTodo(todo = {}) {
  if (todo.todoType === 'inquiry_response') {
    activeQuoteTodo.value = todo
    quoteOpenRequest.value += 1
    return
  }
  if (todo.todoType === 'order_accept') {
    activeOrderTodo.value = todo
    orderDialogVisible.value = true
    return
  }
  if (todo.todoType === 'material_receipt_confirm') {
    activeMaterialReceiptTodo.value = todo
    materialReceiptDialogVisible.value = true
    return
  }
  const route = {
    followup_response: '/pages/processor/order/index',
    progress_report: '/pages/processor/progress/index'
  }[todo.todoType] || '/pages/processor/order/index'
  uni.navigateTo({ url: route })
}

async function handleQuoteHandled(event = {}) {
  const handledTodoId = compactText(event.todoId || event.todo_id)
  if (handledTodoId) {
    processorTodos.value = processorTodos.value.filter(
      (todo) => compactText(todo.id) !== handledTodoId
    )
  }
  await Promise.all([
    loadProcessorTodos(),
    loadResidentSession(),
    notificationBell.value?.refresh?.()
  ])
}

async function handleOrderHandled() {
  orderDialogVisible.value = false
  await Promise.all([
    loadProcessorTodos(),
    refreshOrderCenter(),
    loadResidentSession(),
    notificationBell.value?.refresh?.()
  ])
}

function closeOrderDialog() {
  orderDialogVisible.value = false
}

async function handleMaterialReceiptHandled() {
  materialReceiptDialogVisible.value = false
  activeMaterialReceiptTodo.value = {}
  await Promise.all([
    loadProcessorTodos(),
    refreshOrderCenter(),
    loadResidentSession(),
    notificationBell.value?.refresh?.()
  ])
}

function closeMaterialReceiptDialog() {
  materialReceiptDialogVisible.value = false
  activeMaterialReceiptTodo.value = {}
}

function openQualityDispatchTodo(item = {}) {
  const prompt = `${qualityDispatchRepairNo(item)} ${qualityDispatchStageLabel(item)}：${qualityDispatchContent(item)}。请协助跟进这个品质分发待办。`
  currentMode.value = 'chat'
  inputText.value = prompt
  closeSessionDrawer()
}

function openQualityAttachment(attachment = {}) {
  const url = compactText(attachment.url)
  if (!url) return
  if (typeof uni.openDocument === 'function' && (url.startsWith('http') || url.startsWith('file'))) {
    uni.downloadFile({
      url,
      success: (res) => {
        if (res.tempFilePath) uni.openDocument({ filePath: res.tempFilePath, showMenu: true, fail: () => toast.showToast('附件链接已获取，当前端暂不支持预览') })
      },
      fail: () => uni.setClipboardData({ data: url, success: () => toast.showToast('附件链接已复制') })
    })
    return
  }
  uni.setClipboardData({ data: url, success: () => toast.showToast('附件链接已复制') })
}

async function openHistorySession(item = {}) {
  if (!item.sessionId) return
  currentMode.value = 'chat'
  closeSessionDrawer()
  loading.value = true
  try {
    const res = await processorAiConversationApi.getSession(item.sessionId)
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载会话失败')
      if (res.code === 404 || String(res.message || '').includes('SESSION_NOT_FOUND')) removeLocalSession(item.sessionId)
      return
    }
    sessionId.value = resolveSessionId(res) || item.sessionId
    applySessionMessages(resolveSessionState(res))
    await processorAiConversationApi.markSessionRead(item.sessionId)
    upsertLocalSession({
      sessionId: sessionId.value,
      title: res.data?.title || item.title,
      updatedAt: new Date().toISOString()
    })
  } finally {
    loading.value = false
  }
}

async function deleteHistorySession(item = {}) {
  if (!item.sessionId) return
  const res = await processorAiConversationApi.deleteSession(item.sessionId)
  if (res.code !== API_CODE_SUCCESS && !String(res.message || '').includes('SESSION_NOT_FOUND')) {
    toast.showErrorToast(res.message || '删除会话失败')
    return
  }
  removeLocalSession(item.sessionId)
  if (sessionId.value === item.sessionId) startNewChat()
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

function formatDateTime(value) {
  const textValue = compactText(value)
  if (!textValue) return '-'
  return textValue.replace('T', ' ').slice(0, 16)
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
  return getArray(message.widgets).filter(Boolean)
}

function widgetTypeClass(widget) {
  const type = compactText(widget?.type).replace(/[^A-Za-z0-9_-]+/g, '-')
  return type ? `widget-type-${type}` : 'widget-type-default'
}

function widgetTitle(widget) {
  return compactText(widget?.title || widget?.name) || '加工商业务卡片'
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
  return `${rows.length} ${unit}`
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

function canRunUiAction() { return true }

async function handleUiAction(action) {
  if (busy.value) return
  const result = await executeAiAction({
    roleKey: 'processor', sessionId: sessionId.value, action,
    sendPrompt: async (prompt) => { inputText.value = prompt; if (currentMode.value !== 'chat') startNewChat(); inputText.value = prompt; await sendMessage() },
    handlers: {
      'processor.followup_response.open': handleFollowupResponse,
      'processor.quote_time.open': handleQuoteTime,
      'processor.order.accept': handleAcceptOrder,
      'processor.order.reject': handleRejectOrder,
      'processor.order_response.submit': handleOrderResponse,
      'processor.followup_response.submit': handleFollowupResponse,
      'processor.quote_time.submit': handleQuoteTime
    }
  })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
  if (result.handled) await refreshAfterAction()
}

async function archiveHistorySession(item = {}) {
  const response = await processorAiConversationApi.archiveSession(item.sessionId, !item.archived)
  if (response.code !== API_CODE_SUCCESS) { toast.showErrorToast(response.message || '归档会话失败'); return }
  await syncSidebarSummaries()
}
function togglePinnedSession(item) { sharedTogglePinned(item.sessionId) }

function shouldShowInteractionCard(message) {
  return Boolean(message?.interaction)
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
  const summaryItems = getArray(interaction?.summaryItems || interaction?.summary_items)
    .map((item) => getRecord(item))
    .filter(Boolean)
    .map((item, index) => ({
      label: compactText(item.label || item.name || item.key) || `字段 ${index + 1}`,
      value: cellText(item.value, item.key)
    }))
    .filter((item) => item.value !== '-')
  if (summaryItems.length) return summaryItems.slice(0, 6)
  const summaryFields = getArray(interaction?.summaryFields || interaction?.summary_fields).map((item) => compactText(item)).filter(Boolean)
  if (summaryFields.length) {
    return summaryFields
      .slice(0, 6)
      .map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
      .filter((item) => item.value !== '-')
  }
  const schema = getArray(interaction?.schema)
  if (schema.length) {
    return schema.slice(0, 6).map((field, index) => {
      const record = getRecord(field) || {}
      const key = compactText(record.name || record.prop || `field_${index}`)
      return { label: compactText(record.label || key) || `字段 ${index + 1}`, value: cellText(values[key], key) }
    }).filter((item) => item.value !== '-')
  }
  return Object.keys(values)
    .filter((key) => !['idempotencyKey', 'idempotency_key'].includes(key))
    .slice(0, 6)
    .map((key) => ({ label: smartColumnLabel(key), value: cellText(values[key], key) }))
}

function canSubmitInteraction() { return true }

function interactionSubmitLabel(interaction) {
  return compactText(interaction?.submitLabel || interaction?.submit_label) || '提交'
}

async function submitInteraction(interaction, value) { await handleUiAction({ ...interaction, selectedValue: value }) }

function promptModal(title, placeholder) {
  return new Promise((resolve) => uni.showModal({ title, editable: true, placeholderText: placeholder, success: (result) => resolve(result.confirm ? String(result.content || '').trim() : '') }))
}

function chooseDeliveryImpact() {
  return new Promise((resolve) => uni.showActionSheet({ itemList: ['不影响交期', '影响交期'], success: (result) => resolve(result.tapIndex === 1), fail: () => resolve(null) }))
}

async function chooseOrderRejectReason() {
  const response = await processorApi.listOrderRejectReasons()
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '加载拒单原因失败')
  const options = (Array.isArray(response.data) ? response.data : [])
    .map((item) => ({ code: compactText(item?.code), label: compactText(item?.label) }))
    .filter((item) => item.code && item.label)
  if (!options.length) throw new Error('暂无可用拒单原因，请联系管理员配置')
  const selectedIndex = await new Promise((resolve) => {
    uni.showActionSheet({
      itemList: options.map((item) => item.label),
      success: (result) => resolve(result.tapIndex),
      fail: () => resolve(-1),
    })
  })
  return selectedIndex >= 0 ? options[selectedIndex] : null
}

function confirmModal(title, content) {
  return new Promise((resolve) => uni.showModal({ title, content, success: (result) => resolve(Boolean(result.confirm)), fail: () => resolve(false) }))
}

async function handleFollowupResponse({ action }) {
  const values = getRecord(action.values) || {}
  const todoId = compactText(action.payload?.todoId || action.payload?.todo_id || values.todoId || values.todo_id)
  if (!todoId) throw new Error('催单任务缺少 todoId')
  const affectsDelivery = await chooseDeliveryImpact()
  if (affectsDelivery === null) return { handled: true, cancelled: true }
  const newDeliveryDate = affectsDelivery ? await promptModal('新的预计交期', '例如：2026-07-30') : ''
  if (affectsDelivery && !newDeliveryDate) return { handled: true, cancelled: true }
  const remark = await promptModal('催单回复', '填写补充说明；无说明可输入“无”')
  if (!remark) return { handled: true, cancelled: true }
  const response = await processorApi.respondFollowup(todoId, { affects_delivery: affectsDelivery, new_delivery_date: newDeliveryDate || null, remark: remark === '无' ? null : remark })
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '催单回复失败')
  toast.showSuccessToast('催单回复已提交')
  return { refreshConversation: true, refreshNotifications: true }
}

async function handleQuoteTime({ action }) {
  const values = getRecord(action.values) || {}
  const invitationId = compactText(action.payload?.invitationId || action.payload?.invitation_id || action.payload?.id || values.invitationId || values.invitation_id)
  if (!invitationId) throw new Error('报价任务缺少 invitationId')
  const value = await promptModal('报价时限', '输入 1～1440 分钟')
  if (!value) return { handled: true, cancelled: true }
  const minutes = Number(value)
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) throw new Error('报价时限必须为 1～1440 分钟')
  const response = await processorApi.commitQuoteTime(invitationId, { minutes })
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '报价时限提交失败')
  toast.showSuccessToast('报价时限已提交')
  return { refreshConversation: true, refreshNotifications: true }
}

async function handleAcceptOrder({ action }) {
  const values = getRecord(action.values) || {}
  const orderId = compactText(action.payload?.orderId || action.payload?.order_id || values.orderId || values.order_id)
  if (!orderId) throw new Error('订单缺少 orderId')
  const confirmed = await confirmModal('确认接单', `确认接受订单 ${compactText(action.payload?.orderNo || values.orderNo) || orderId}？`)
  if (!confirmed) return { handled: true, cancelled: true }
  const response = await processorApi.acceptOrder(orderId)
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '接单失败')
  toast.showSuccessToast('接单成功')
  return { refreshTasks: true, refreshNotifications: true }
}

async function handleRejectOrder({ action }) {
  const values = getRecord(action.values) || {}
  const orderId = compactText(action.payload?.orderId || action.payload?.order_id || values.orderId || values.order_id)
  if (!orderId) throw new Error('订单缺少 orderId')
  const reason = await chooseOrderRejectReason()
  if (!reason) return { handled: true, cancelled: true }
  const orderNo = compactText(action.payload?.orderNo || values.orderNo) || orderId
  const confirmed = await confirmModal('拒绝订单', `确认拒绝订单 ${orderNo}？\n原因：${reason.label}`)
  if (!confirmed) return { handled: true, cancelled: true }
  const response = await processorApi.rejectOrder(orderId, reason.code)
  if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || '拒单失败')
  toast.showSuccessToast('已拒绝订单')
  return { refreshTasks: true, refreshNotifications: true }
}

async function handleOrderResponse({ action }) {
  const value = compactText(action.selectedValue || action.value).toLowerCase()
  const values = getRecord(action.values) || {}
  const enriched = { ...action, payload: { ...values, ...getRecord(action.payload) } }
  if (['reject', 'rejected', 'decline', 'false', '0'].includes(value)) return handleRejectOrder({ action: enriched })
  return handleAcceptOrder({ action: enriched })
}

async function refreshAfterAction() {
  await Promise.all([sessionId.value ? refreshCurrentSessionMessages() : Promise.resolve(), loadTodoPage(), notificationBell.value?.refresh?.()])
}

function scrollBottom() {
  nextTick(() => {
    scrollIntoView.value = ''
    nextTick(() => {
      scrollIntoView.value = 'message-bottom'
    })
  })
}

async function loadResidentSession() {
  loading.value = true
  try {
    const res = await processorAiConversationApi.getResidentSession()
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || '加载加工商 AI 对话失败')
      return
    }
    residentSessionId.value = resolveSessionId(res) || residentSessionId.value
    if (currentMode.value === 'todo') sessionId.value = residentSessionId.value || sessionId.value
    const state = resolveSessionState(res)
    if (currentMode.value === 'todo') applySessionMessages(state)
  } finally {
    loading.value = false
  }
}

async function loadProcessorTodos() {
  processorTodoLoading.value = true
  processorTodoError.value = ''
  try {
    const res = await processorApi.listTodos({ status: 'pending', page_num: 1, page_size: 50 })
    if (res.code !== API_CODE_SUCCESS) {
      processorTodos.value = []
      console.warn('[processor-ai] load processor todos ignored:', res.message || res.code)
      return
    }
    processorTodos.value = responseRows(res).map(normalizeProcessorTodo).filter(Boolean)
  } catch (error) {
    processorTodos.value = []
    console.warn('[processor-ai] load processor todos ignored:', error?.message || error)
  } finally {
    processorTodoLoading.value = false
  }
}

async function loadProcessorReconcileTasks() {
  processorReconcileLoading.value = true
  try {
    const res = await processorAiConversationApi.getRoleQueueSummary({ itemLimit: 200 })
    if (res.code !== API_CODE_SUCCESS) {
      processorReconcileTasks.value = []
      console.warn('[processor-ai] load reconcile tasks ignored:', res.message || res.code)
      return
    }
    processorReconcileTasks.value = responseRows(res.data || res)
      .filter((task) => {
        const payload = getRecord(task.payload) || {}
        const viewCode = firstText(payload.viewCode, payload.view_code)
        return firstText(task.taskType, task.task_type) === 'reconcile_statement_external_confirm'
          || viewCode === 'reconcile_external_confirm'
          || viewCode === 'reconcile_external_progress'
      })
  } catch (error) {
    processorReconcileTasks.value = []
    console.warn('[processor-ai] load reconcile tasks ignored:', error?.message || error)
  } finally {
    processorReconcileLoading.value = false
  }
}

async function loadQualityDispatchTodos() {
  qualityDispatchLoading.value = true
  qualityDispatchError.value = ''
  try {
    const res = await processorApi.listQualityDispatchTodos(50)
    if (res.code !== API_CODE_SUCCESS) {
      qualityDispatchTodos.value = []
      qualityDispatchError.value = res.message || '加载品质分发待办失败'
      return
    }
    qualityDispatchTodos.value = responseRows(res).filter((row) => getRecord(row))
  } catch (error) {
    qualityDispatchTodos.value = []
    qualityDispatchError.value = error?.message || '加载品质分发待办失败'
  } finally {
    qualityDispatchLoading.value = false
  }
}

async function loadTodoPage() {
  await Promise.all([
    loadResidentSession(),
    loadProcessorTodos(),
    loadProcessorReconcileTasks(),
    loadQualityDispatchTodos(),
    externalReconcilePanel.value?.refreshArchivedReconcileRecords?.() || Promise.resolve()
  ])
}

async function refreshOrderCenter() {
  processorOrderLoading.value = true
  processorOrderError.value = ''
  try {
    const res = await processorApi.listOrderCenter({
      keyword: compactText(processorOrderKeyword.value) || undefined,
      shipmentStatus: processorShipmentStatus.value === 'all' ? undefined : processorShipmentStatus.value,
      includeDetails: true
    })
    if (res.code !== API_CODE_SUCCESS) {
      processorOrderRows.value = []
      processorOrderTotal.value = 0
      processorOrderError.value = res.message || '加载委外工单失败'
      return
    }
    processorOrderRows.value = responseRows(res).map(normalizeProcessorOrder).filter(Boolean)
    processorOrderTotal.value = Number(res.total ?? res.dictContent?.total ?? processorOrderRows.value.length) || 0
  } catch (error) {
    processorOrderRows.value = []
    processorOrderTotal.value = 0
    processorOrderError.value = error?.message || '加载委外工单失败'
  } finally {
    processorOrderLoading.value = false
  }
}

function selectProcessorShipmentStatus(value) {
  if (processorShipmentStatus.value === value) return
  processorShipmentStatus.value = value
  refreshOrderCenter()
}

function toggleProcessorOrderGroup(key) {
  expandedProcessorOrderGroups.value = {
    ...expandedProcessorOrderGroups.value,
    [key]: expandedProcessorOrderGroups.value[key] === false
  }
}

function toggleProcessorOrder(id) {
  expandedProcessorOrderIds.value = {
    ...expandedProcessorOrderIds.value,
    [id]: !expandedProcessorOrderIds.value[id]
  }
}

function processorOrderStageLabel(stage) {
  return ({ accepted: '已接单', material_receiving: '收料中', producing: '生产中', shipping: '发货中', delivered: '已送达' })[stage] || stage || '进行中'
}

function processorOrderStatusLabel(order = {}) {
  if (order.fulfillmentStatus === 'delivered' || order.stage === 'delivered') return '已送达'
  if (order.stage === 'shipping' || ['shipped', 'partial'].includes(order.fulfillmentStatus) || order.shippedQty > 0) {
    return order.shippedQty > 0 ? `发货中 · 已发${order.shippedQty}件` : '发货中'
  }
  if (order.pendingQty > 0) return order.canProductShip ? '待发货' : '待发受限'
  return processorOrderStageLabel(order.stage)
}

function processorOrderMetaText(order = {}) {
  return [formatDateTime(order.updatedAt), processorOrderStageLabel(order.stage), order.pendingPartCount ? `${order.pendingPartCount} 条明细` : '', order.projectNo, order.projectName, order.pendingQty ? `待发 ${order.pendingQty} 件` : ''].filter(Boolean).join(' · ')
}

function processorOrderDetailItems(order = {}) {
  return [
    { label: '项目号', value: order.projectNo || '-' },
    { label: '项目名称', value: order.projectName || '-' },
    { label: '总数量', value: order.totalQty },
    { label: '已发 / 待发', value: `${order.shippedQty} / ${order.pendingQty}` }
  ]
}

async function openProcessorProductShip() {
  processorShipPopup.value?.open()
  processorShipLoading.value = true
  processorShippableParts.value = []
  processorShipLoadError.value = ''
  selectedProcessorShipParts.value = {}
  processorShipQrDraft.value = {}
  try {
    const contextResponse = await processorApi.getProductShipmentContext()
    if (contextResponse.code !== API_CODE_SUCCESS) throw new Error(contextResponse.message || '加载可发货工单失败')
    const context = getRecord(contextResponse.data) || {}
    const shipper = getRecord(context.shipper) || {}
    const qrDraft = getRecord(context.qrDraft || context.qr_draft) || {}
    const contextParts = getArray(context.rows).map(normalizeProcessorShipPart).filter(Boolean)
    const orderIds = Array.from(new Set(contextParts.map((part) => part.orderId)))
    const validationResults = await Promise.allSettled(orderIds.map(async (orderId) => {
      const response = await processorApi.getOrderParts(orderId)
      if (response.code !== API_CODE_SUCCESS) throw new Error(response.message || `工单 ${orderId} ERP 关联校验失败`)
      return orderId
    }))
    const validationErrors = new Map()
    validationResults.forEach((result, index) => {
      if (result.status === 'rejected') validationErrors.set(orderIds[index], processorShipErrorText(result.reason?.message))
    })
    processorShippableParts.value = contextParts.map((part) => ({ ...part, validationError: validationErrors.get(part.orderId) || '' }))
    selectedProcessorShipParts.value = Object.fromEntries(processorShippableParts.value.filter((part) => !part.validationError).map((part) => [part.key, true]))
    processorShipForm.shipFrom = compactText(shipper.address)
    processorShipForm.shipTo = compactText(context.defaultShipTo || context.default_ship_to) || '青岛瑞利杰金属有限公司'
    processorShipQrDraft.value = qrDraft
  } catch (error) {
    processorShipLoadError.value = processorShipErrorText(error?.message, '加载可发货零件失败')
    toast.showErrorToast(processorShipLoadError.value)
  } finally {
    processorShipLoading.value = false
  }
}

function closeProcessorShipPopup() {
  processorShipPopup.value?.close()
}

function processorShipPartSelected(part = {}) {
  return !part.validationError && Boolean(selectedProcessorShipParts.value[part.key])
}

function toggleProcessorShipPart(part = {}) {
  if (part.validationError) return
  selectedProcessorShipParts.value = {
    ...selectedProcessorShipParts.value,
    [part.key]: !processorShipPartSelected(part)
  }
}

function processorShipGroupSelected(group = {}) {
  return !group.validationError && group.parts?.length > 0 && group.parts.every(processorShipPartSelected)
}

function toggleProcessorShipGroup(group = {}) {
  if (group.validationError) return
  const selected = processorShipGroupSelected(group)
  const next = { ...selectedProcessorShipParts.value }
  group.parts.forEach((part) => { next[part.key] = !selected })
  selectedProcessorShipParts.value = next
}

async function submitProcessorShipment() {
  if (!processorSelectedShipParts.value.length) return
  const grouped = processorSelectedShipParts.value.reduce((result, part) => {
    if (!result[part.orderId]) result[part.orderId] = []
    result[part.orderId].push({ order_part_id: part.id, qty: part.remainingQty })
    return result
  }, {})
  processorShipSubmitting.value = true
  try {
    const response = await processorApi.createProductShipmentBatch({
      orders: Object.entries(grouped).map(([orderId, lines]) => ({ order_id: Number(orderId), lines })),
      logistics_company: compactText(processorShipForm.logisticsCompany) || null,
      tracking_no: compactText(processorShipForm.trackingNo) || null,
      ship_from: compactText(processorShipForm.shipFrom) || null,
      ship_to: compactText(processorShipForm.shipTo) || null,
      qr_token: compactText(processorShipQrDraft.value.token) || null,
      qr_version: Number(processorShipQrDraft.value.version) || null
    })
    if (response.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(response.message || '发货登记失败')
      return
    }
    toast.showSuccessToast('发货登记成功')
    closeProcessorShipPopup()
    await refreshOrderCenter()
  } catch (error) {
    toast.showErrorToast(error?.message || '发货登记失败')
  } finally {
    processorShipSubmitting.value = false
  }
}

async function refreshCurrentSessionMessages() {
  if (!sessionId.value) return false
  const res = await processorAiConversationApi.getSession(sessionId.value)
  if (res.code !== API_CODE_SUCCESS) return false
  applySessionMessages(resolveSessionState(res))
  return true
}

async function sendMessage() {
  const content = inputText.value.trim()
  if (!content || sending.value) return
  sending.value = true
  messages.value = [...messages.value, { role: 'user', content, createdAt: new Date().toISOString() }]
  inputText.value = ''
  scrollBottom()
  try {
    if (!sessionId.value || currentMode.value !== 'todo') {
      if (!sessionId.value) {
        const created = await processorAiConversationApi.createChatSession(content.slice(0, 30) || '加工商对话')
        if (created.code !== API_CODE_SUCCESS) {
          toast.showErrorToast(created.message || '创建加工商 AI 对话失败')
          inputText.value = content
          return
        }
        sessionId.value = resolveSessionId(created)
        if (!sessionId.value) throw new Error('创建会话成功，但响应缺少 session_id')
        currentMode.value = 'chat'
        upsertLocalSession({
          sessionId: sessionId.value,
          title: created.data?.title || content.slice(0, 30) || '加工商对话',
          updatedAt: new Date().toISOString()
        })
      }
    }
    const res = await processorAiConversationApi.sendMessage(sessionId.value, content, [])
    if (res.code !== API_CODE_SUCCESS) {
      toast.showErrorToast(res.message || 'AI 回复失败')
      inputText.value = content
      return
    }
    if (currentMode.value === 'chat') {
      const existing = localSessions.value.find((item) => item.sessionId === sessionId.value)
      upsertLocalSession({
        sessionId: sessionId.value,
        title: existing?.title || content.slice(0, 30) || '加工商对话',
        updatedAt: new Date().toISOString()
      })
    }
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
    scrollBottom()
  } catch (error) {
    inputText.value = content
    toast.showErrorToast(error?.message || '发送加工商 AI 消息失败')
  } finally {
    sending.value = false
  }
}

async function syncSidebarSummaries() {
  await syncSharedHistory()
}

async function markProcessorRoleNotificationRead(notification = {}) {
  const id = firstText(notification.id)
  if (!id) return { code: 500, message: '提醒缺少 notificationId' }
  const result = await processorAiConversationApi.markRoleNotificationRead(id, residentSessionId.value)
  if (result.code === API_CODE_SUCCESS) {
    applyRoleNotificationResponse(getRecord(result.data) || {})
  }
  return result
}

async function refreshProcessorRoleNotifications() {
  const result = await processorAiConversationApi.getResidentSession()
  if (result.code !== API_CODE_SUCCESS) return result
  const state = resolveSessionState(result)
  sessionState.value = { ...state }
  residentSessionId.value = resolveSessionId(result) || residentSessionId.value
  if (currentMode.value === 'todo') {
    sessionId.value = residentSessionId.value || sessionId.value
  }
  return result
}

async function clearProcessorRoleNotifications() {
  const result = await processorAiConversationApi.clearRoleNotifications(residentSessionId.value)
  if (result.code === API_CODE_SUCCESS) {
    applyRoleNotificationResponse(getRecord(result.data) || {}, { cleared: true })
  }
  return result
}

async function handleNotificationOpen(notification, complete) {
  if (notification?.__notificationSource === 'role') {
    currentMode.value = 'chat'
    sessionId.value = residentSessionId.value || sessionId.value
    applySessionMessages(sessionState.value)
    processorToolsOpen.value = false
    closeSessionDrawer()
    scrollBottom()
    await complete?.(true)
    return
  }
  const result = await openAiNotification(notification, { roleKey: 'processor' })
  if (!result.handled) (result.error ? toast.showErrorToast(result.error.message || AI_ACTION_FALLBACK_MESSAGE) : toast.showToast(AI_ACTION_FALLBACK_MESSAGE))
  await complete?.(result.handled)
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

async function initPage() {
  const ok = await authGuard([
    'ai:procurementConversation:processor',
    'entrust:processor:view',
    'entrust:processor:order',
    'entrust:progress:list'
  ], ['processor'])
  if (!ok) return
  initialized.value = true
  loadLocalSessions()
  await processorApi.syncMaterialNotifications()
  await loadTodoPage()
  await syncSidebarSummaries()
  startPolling()
}

onLoad(initPage)
onShow(() => {
  if (!initialized.value) return
  if (currentMode.value === 'todo') loadTodoPage()
  else if (currentMode.value === 'orderCenter') refreshOrderCenter()
  else if (sessionId.value) refreshCurrentSessionMessages()
  syncSidebarSummaries()
  notificationBell.value?.refresh?.()
  startPolling()
})
onHide(stopPolling)
onUnload(stopPolling)
</script>

<style scoped>
.page { height: calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); min-height:0; background:#eef2f7; display:flex; flex-direction:column; overflow:hidden; }
.chat-head { flex:0 0 auto; gap:12rpx; padding:20rpx 24rpx; background:#fff; border-bottom:1rpx solid #dbe4ef; display:flex; align-items:center; justify-content:flex-start; }
.chat-title-wrap { flex:1; min-width:0; }
.chat-title { display:block; font-size:31rpx; font-weight:800; color:#0f172a; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.chat-subtitle { display:block; margin-top:6rpx; font-size:23rpx; color:#64748b; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.mode-tabs { flex:0 0 auto; padding:14rpx 20rpx; background:#eef3f9; border-bottom:1rpx solid #dbe4ef; display:grid; grid-template-columns:repeat(3,1fr); gap:10rpx; }
.mode-tab { min-width:0; height:70rpx; min-height:70rpx; margin:0; padding:0 8rpx; border:0; border-radius:14rpx; background:transparent; display:flex; align-items:center; justify-content:center; gap:8rpx; }
.mode-tab text { color:#334155; font-size:24rpx; font-weight:800; }
.mode-tab.active { background:#dde7f3; }
.icon-btn { width:64rpx; height:64rpx; min-height:64rpx; margin:0; padding:0; border:0; border-radius:50%; background:#eff6ff; display:flex; align-items:center; justify-content:center; }
.menu-btn { flex:0 0 auto; width:58rpx; height:58rpx; min-height:58rpx; margin-left:-6rpx; border-radius:14rpx; background:transparent; }
.menu-btn:active { background:#eef4ff; }
.message-scroll { flex:1 1 0; height:0; min-height:0; box-sizing:border-box; }
.message-content-inner { min-height:100%; padding:26rpx 0 20rpx; box-sizing:border-box; }
.processor-todo-page { margin:0 24rpx; }
.processor-page-head { display:flex; align-items:center; justify-content:space-between; gap:14rpx; padding:8rpx 0 18rpx; }
.processor-page-title { display:block; color:#0f172a; font-size:30rpx; font-weight:900; }
.processor-page-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.processor-widget-list { display:grid; gap:14rpx; margin-bottom:18rpx; }
.processor-todo-panel { margin:0 0 22rpx; }
.processor-empty-card { min-height:110rpx; margin-top:14rpx; padding:20rpx; border:1rpx dashed #bfdbfe; border-radius:14rpx; background:#f8fafc; display:flex; align-items:center; gap:14rpx; box-sizing:border-box; }
.processor-empty-card view { flex:1; min-width:0; display:grid; gap:5rpx; }
.processor-empty-card text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.processor-empty-card text:last-child { color:#64748b; font-size:21rpx; line-height:1.4; }
.trace-empty { margin:0 0 18rpx; }
.processor-todo-list { margin-top:14rpx; display:grid; gap:12rpx; }
.processor-todo-card { padding:16rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; box-sizing:border-box; }
.processor-todo-main { flex:1; min-width:0; display:grid; gap:6rpx; }
.processor-todo-eyebrow { color:#2563eb; font-size:20rpx; line-height:1.35; font-weight:800; }
.processor-todo-title { color:#0f172a; font-size:25rpx; line-height:1.35; font-weight:900; word-break:break-word; }
.processor-todo-desc { color:#64748b; font-size:21rpx; line-height:1.45; word-break:break-word; }
.processor-todo-side { flex:0 0 142rpx; display:grid; justify-items:end; gap:10rpx; }
.processor-todo-side > text { color:#64748b; font-size:20rpx; line-height:1.35; text-align:right; }
.primary-action.compact { width:auto; height:52rpx; min-height:52rpx; padding:0 16rpx; font-size:21rpx; border-radius:10rpx; }
.quality-dispatch-mobile-panel { margin:0 0 18rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.quality-dispatch-mobile-head { display:flex; align-items:flex-start; justify-content:space-between; gap:14rpx; }
.quality-dispatch-mobile-head view { flex:1; min-width:0; display:grid; gap:5rpx; }
.quality-dispatch-mobile-head text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; }
.quality-dispatch-mobile-head text:last-child { color:#64748b; font-size:21rpx; }
.quality-dispatch-mobile-list { margin-top:14rpx; display:grid; gap:14rpx; }
.quality-dispatch-mobile-card { padding:16rpx; border:1rpx solid #dbe4ef; border-left:5rpx solid #0f172a; border-radius:14rpx; background:#fff; display:grid; gap:12rpx; box-sizing:border-box; }
.quality-dispatch-mobile-top { display:flex; align-items:flex-start; justify-content:space-between; gap:12rpx; }
.quality-dispatch-mobile-top view { flex:1; min-width:0; display:flex; align-items:center; flex-wrap:wrap; gap:8rpx; }
.quality-dispatch-mobile-top text:first-child { color:#0f172a; font-size:25rpx; font-weight:900; line-height:1.35; }
.quality-dispatch-mobile-top text:last-child { padding:4rpx 10rpx; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:19rpx; font-weight:900; }
.quality-dispatch-mobile-top button { flex:0 0 auto; width:auto; height:48rpx; min-height:48rpx; margin:0; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; font-weight:900; }
.quality-dispatch-mobile-desc { color:#334155; font-size:22rpx; line-height:1.45; word-break:break-word; }
.quality-dispatch-mobile-meta { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:8rpx; }
.quality-dispatch-mobile-meta view { min-width:0; padding:10rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }
.quality-dispatch-mobile-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.quality-dispatch-mobile-meta text:first-child { color:#64748b; font-size:19rpx; }
.quality-dispatch-mobile-meta text:last-child { margin-top:4rpx; color:#0f172a; font-size:21rpx; font-weight:900; }
.quality-dispatch-mobile-attachments { display:grid; gap:8rpx; }
.quality-dispatch-mobile-attachments > text { color:#64748b; font-size:20rpx; }
.quality-dispatch-mobile-attachments view { display:flex; flex-wrap:wrap; gap:8rpx; }
.quality-dispatch-mobile-attachments button { width:auto; max-width:100%; min-height:44rpx; margin:0; padding:6rpx 13rpx; border:1rpx solid #bfdbfe; border-radius:999rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; line-height:1.35; }
.quality-dispatch-mobile-timeline { display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8rpx; }
.quality-dispatch-mobile-timeline view { min-width:0; padding-top:10rpx; border-top:3rpx solid #cbd5e1; display:grid; gap:4rpx; }
.quality-dispatch-mobile-timeline view.done,
.quality-dispatch-mobile-timeline view.active { border-top-color:#0f172a; }
.quality-dispatch-mobile-timeline text:first-child { color:#0f172a; font-size:19rpx; font-weight:900; }
.quality-dispatch-mobile-timeline text:last-child { color:#64748b; font-size:18rpx; line-height:1.35; }
.home-panel,.workflow-panel { margin:0 24rpx 20rpx; padding:24rpx; border:1rpx solid #d9e2ef; border-radius:16rpx; background:#fff; box-shadow:0 12rpx 30rpx rgba(15,23,42,.06); }
.role-mark { width:72rpx; height:72rpx; margin:0 auto 12rpx; border-radius:20rpx; border:1rpx solid #d9e2ef; display:flex; align-items:center; justify-content:center; }
.home-badge { display:block; align-self:center; max-width:100%; margin:0 auto 10rpx; padding:6rpx 18rpx; border-radius:999rpx; background:#eaf2ff; border:1rpx solid #93c5fd; color:#1d4ed8; font-size:22rpx; font-weight:800; text-align:center; box-sizing:border-box; }
.home-title { display:block; text-align:center; font-size:42rpx; line-height:1.25; font-weight:900; color:#0f172a; }
.home-desc { display:block; margin-top:10rpx; text-align:center; font-size:24rpx; line-height:1.5; color:#64748b; }
.lane-grid { display:grid; grid-template-columns:1fr 1fr; gap:14rpx; margin-top:24rpx; }
.lane-card { min-width:0; padding:18rpx; border-radius:12rpx; border:1rpx solid #dbe4ef; }
.lane-title { display:block; font-size:25rpx; font-weight:800; color:#0f172a; }
.lane-desc { display:block; margin-top:6rpx; font-size:21rpx; line-height:1.4; color:#64748b; }
.feature-row { display:flex; gap:10rpx; flex-wrap:wrap; margin-top:14rpx; }
.feature-row text { padding:7rpx 14rpx; border-radius:999rpx; border:1rpx solid #dbe4ef; color:#64748b; font-size:21rpx; }
.workflow-head { display:flex; justify-content:space-between; align-items:center; }
.workflow-title { display:block; font-size:29rpx; font-weight:900; color:#0f172a; }
.workflow-subtitle { display:block; margin-top:6rpx; font-size:22rpx; color:#64748b; }
.workflow-section { margin-top:22rpx; }
.section-title { display:flex; justify-content:space-between; align-items:flex-end; gap:16rpx; }
.section-title text:first-child { font-size:26rpx; font-weight:900; color:#0f172a; }
.section-title text:last-child { flex:1; min-width:0; text-align:right; font-size:21rpx; color:#94a3b8; }
.task-tabs { display:grid; gap:12rpx; margin-top:14rpx; }
.task-tab { width:100%; margin:0; padding:18rpx; border:0; border-radius:14rpx; background:#f8fafc; text-align:left; box-sizing:border-box; }
.task-tab[disabled] { opacity:.72; }
.task-tab text { display:block; color:#64748b; font-size:22rpx; line-height:1.35; }
.task-tab text:first-child { color:#0f172a; font-size:26rpx; font-weight:900; }
.queue-panel { margin:0 24rpx 22rpx; padding:18rpx; border:1rpx solid #dbe4ef; border-radius:16rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; }
.queue-head { display:flex; align-items:flex-start; justify-content:space-between; gap:16rpx; }
.queue-title { display:block; color:#0f172a; font-size:26rpx; line-height:1.35; font-weight:900; }
.queue-subtitle { display:block; margin-top:5rpx; color:#64748b; font-size:22rpx; }
.queue-list { margin-top:14rpx; display:grid; gap:10rpx; }
.queue-item { min-width:0; padding:13rpx 14rpx; border:1rpx solid #e2e8f0; border-radius:12rpx; background:#f8fafc; box-sizing:border-box; }
.queue-item text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.queue-item text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.queue-item text:last-child { margin-top:4rpx; color:#64748b; font-size:20rpx; line-height:1.35; }
.processor-order-page { margin:0 24rpx; }
.small-action { width:auto; height:56rpx; min-height:56rpx; margin:0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:12rpx; background:#fff; color:#334155; font-size:22rpx; }
.processor-page-actions { flex-shrink:0; display:flex; align-items:center; gap:10rpx; }
.processor-top-ship-action { width:auto; height:56rpx; min-height:56rpx; margin:0; padding:0 20rpx; }
.processor-ship-sheet { height:82vh; max-height:1100rpx; padding-bottom:env(safe-area-inset-bottom); background:#f8fafc; display:flex; flex-direction:column; box-sizing:border-box; }
.processor-ship-sheet-head { padding:20rpx 24rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:center; justify-content:space-between; }
.processor-ship-sheet-head > view { display:grid; gap:5rpx; }
.processor-ship-sheet-head text:first-child { color:#0f172a; font-size:29rpx; font-weight:900; }
.processor-ship-sheet-head text:last-child { color:#64748b; font-size:21rpx; }
.processor-ship-sheet-head button { width:54rpx; height:54rpx; min-height:54rpx; margin:0; padding:0; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#fff; }
.processor-ship-fields { padding:16rpx 24rpx; border-bottom:1rpx solid #dbe4ef; background:#fff; display:grid; grid-template-columns:1fr 1fr; gap:10rpx; }
.processor-ship-fields input { height:62rpx; padding:0 14rpx; border:1rpx solid #cbd5e1; border-radius:10rpx; background:#fff; font-size:22rpx; box-sizing:border-box; }
.processor-ship-list { flex:1; min-height:0; height:0; padding:18rpx 24rpx; box-sizing:border-box; }
.processor-ship-empty { padding:60rpx 20rpx; color:#64748b; font-size:23rpx; text-align:center; }
.processor-ship-empty.error { color:#b42318; }
.processor-ship-warning { margin-bottom:14rpx; padding:14rpx 16rpx; border:1rpx solid #f5c2c0; border-radius:10rpx; background:#fff5f5; color:#b42318; font-size:21rpx; line-height:1.5; }
.processor-ship-group { margin-bottom:14rpx; border:1rpx solid #dbe4ef; border-radius:13rpx; background:#fff; overflow:hidden; }
.processor-ship-group.error { border-color:#f5c2c0; }
.processor-ship-group-head { padding:14rpx 16rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; display:flex; align-items:center; justify-content:space-between; gap:12rpx; }
.processor-ship-group-head > view { min-width:0; display:grid; gap:3rpx; }
.processor-ship-group-head text:first-child { color:#0f172a; font-size:24rpx; font-weight:900; }
.processor-ship-group-head text:last-child { color:#64748b; font-size:20rpx; }
.processor-ship-group-head .processor-ship-group-error { color:#b42318; font-size:20rpx; line-height:1.45; }
.processor-ship-group-head button { width:auto; height:46rpx; min-height:46rpx; margin:0; padding:0 14rpx; border:1rpx solid #bfdbfe; border-radius:9rpx; background:#eff6ff; color:#2563eb; font-size:20rpx; }
.processor-ship-group-head button.disabled { border-color:#e2e8f0; background:#f1f5f9; color:#94a3b8; }
.processor-ship-part { padding:14rpx 16rpx; border-bottom:1rpx solid #eef2f7; display:flex; align-items:center; gap:12rpx; }
.processor-ship-part:last-child { border-bottom:0; }
.processor-ship-part.active { background:#f0fdf4; }
.processor-ship-part.disabled { background:#fffafa; opacity:.72; }
.processor-ship-check { width:32rpx; height:32rpx; flex:0 0 32rpx; border:1rpx solid #94a3b8; border-radius:6rpx; display:flex; align-items:center; justify-content:center; }
.processor-ship-part.active .processor-ship-check { border-color:#2f6f5f; background:#2f6f5f; }
.processor-ship-part.disabled .processor-ship-check { border-color:#cbd5e1; background:#f1f5f9; }
.processor-ship-part > view:last-child { min-width:0; display:grid; gap:4rpx; }
.processor-ship-part text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.processor-ship-part text:last-child { color:#64748b; font-size:20rpx; }
.processor-ship-sheet-foot { padding:16rpx 24rpx; border-top:1rpx solid #dbe4ef; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:14rpx; }
.processor-ship-sheet-foot > text { color:#334155; font-size:21rpx; }
.processor-ship-sheet-foot button { width:auto; min-width:210rpx; height:62rpx; min-height:62rpx; margin:0; padding:0 18rpx; }
.processor-order-toolbar { margin-bottom:14rpx; display:grid; gap:12rpx; }
.processor-order-search { height:66rpx; padding-left:16rpx; border:1rpx solid #cbd5e1; border-radius:12rpx; background:#fff; display:flex; align-items:center; gap:10rpx; overflow:hidden; }
.processor-order-search input { flex:1; min-width:0; height:64rpx; font-size:23rpx; }
.processor-order-search button { width:92rpx; height:52rpx; min-height:52rpx; margin:0 7rpx 0 0; padding:0; border:1rpx solid #dbe4ef; border-radius:9rpx; background:#fff; color:#334155; font-size:21rpx; }
.processor-order-filters { width:100%; white-space:nowrap; }
.processor-order-filters button { display:inline-flex; width:auto; height:52rpx; min-height:52rpx; margin:0 10rpx 0 0; padding:0 18rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#475569; font-size:21rpx; align-items:center; }
.processor-order-filters button.active { border-color:#93c5fd; background:#eff6ff; color:#1d4ed8; font-weight:900; }
.processor-order-count { margin-bottom:12rpx; color:#334155; font-size:22rpx; font-weight:900; }
.processor-trace-groups { display:grid; gap:14rpx; }
.processor-trace-group { border:1rpx solid #dbe4ef; border-radius:15rpx; background:#fff; overflow:hidden; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); }
.processor-trace-group-head,
.processor-trace-card-head { width:100%; margin:0; padding:16rpx; border:0; border-radius:0; background:#fff; display:flex; align-items:center; justify-content:space-between; gap:14rpx; text-align:left; box-sizing:border-box; }
.processor-trace-group-head view,
.processor-trace-card-head view { min-width:0; display:grid; gap:5rpx; }
.processor-trace-group-head view:last-child,
.processor-trace-card-head view:last-child { flex:0 0 188rpx; justify-items:end; text-align:right; }
.processor-trace-group-head text,
.processor-trace-card-head text { display:block; color:#64748b; font-size:20rpx; line-height:1.35; word-break:break-word; }
.processor-trace-group-head text:nth-child(2),
.processor-trace-card-head view:first-child text:nth-child(2) { color:#0f172a; font-size:25rpx; font-weight:900; }
.processor-trace-card-head view:last-child text:first-child { color:#2563eb; font-weight:900; }
.processor-trace-list { padding:0 12rpx 12rpx; display:grid; gap:10rpx; }
.processor-trace-card { border:1rpx solid #e2e8f0; border-radius:13rpx; background:#fff; overflow:hidden; }
.processor-trace-detail { padding:0 14rpx 14rpx; display:grid; gap:12rpx; }
.processor-trace-meta { display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:8rpx; }
.processor-trace-meta view { min-width:0; padding:10rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; }
.processor-trace-meta text { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.processor-trace-meta text:first-child { color:#64748b; font-size:19rpx; }
.processor-trace-meta text:last-child { margin-top:4rpx; color:#0f172a; font-size:22rpx; font-weight:900; }
.processor-trace-error { display:block; padding:12rpx; border-radius:10rpx; background:#fff7ed; color:#c2410c; font-size:21rpx; line-height:1.4; }
.processor-trace-events { display:grid; gap:8rpx; }
.processor-trace-events > text:first-child { color:#0f172a; font-size:22rpx; font-weight:900; }
.processor-trace-event { padding:10rpx 0 10rpx 18rpx; border-left:3rpx solid #bfdbfe; display:grid; gap:4rpx; }
.processor-trace-event text:first-child { color:#0f172a; font-size:21rpx; font-weight:900; }
.processor-trace-event text:nth-child(2) { color:#334155; font-size:21rpx; line-height:1.4; }
.processor-trace-event text:last-child { color:#94a3b8; font-size:19rpx; }
.processor-trace-empty { display:block; padding:14rpx; border-radius:10rpx; background:#f8fafc; color:#94a3b8; font-size:21rpx; text-align:center; }
.processor-chat-home { min-height:calc(100vh - 300rpx); margin:0 24rpx; display:flex; flex-direction:column; justify-content:center; }
.processor-chat-title-wrap { padding:32rpx 0 22rpx; text-align:center; }
.processor-chat-title { display:block; color:#0f172a; font-size:42rpx; line-height:1.25; font-weight:900; }
.processor-chat-subtitle { display:block; margin-top:8rpx; color:#94a3b8; font-size:20rpx; }
.processor-prompt-groups { display:grid; gap:14rpx; }
.processor-prompt-group { display:grid; grid-template-columns:150rpx minmax(0,1fr); gap:12rpx; padding:12rpx 0; border-bottom:1rpx solid #e2e8f0; align-items:start; }
.processor-prompt-title { padding-top:12rpx; color:#2563eb; font-size:22rpx; font-weight:900; }
.processor-prompt-list { display:flex; flex-wrap:wrap; gap:10rpx; }
.processor-prompt-list button { width:auto; max-width:100%; min-height:52rpx; margin:0; padding:10rpx 16rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#334155; font-size:21rpx; line-height:1.3; text-align:left; }
.card-actions { margin-top:14rpx; display:flex; justify-content:flex-end; gap:10rpx; }
.primary-action { height:58rpx; min-height:58rpx; margin:0; padding:0 18rpx; border:0; border-radius:12rpx; background:#2563eb; color:#fff; font-size:22rpx; font-weight:900; }
.primary-action[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
.empty-state { min-height:140rpx; display:flex; align-items:center; justify-content:center; color:#94a3b8; font-size:24rpx; }
.message-row,.input-bar { display:flex; align-items:center; }
.message-row { align-items:flex-start; margin-bottom:28rpx; padding:0 16rpx; }
.message-row.is-user { flex-direction:row-reverse; }
.avatar { width:64rpx; height:64rpx; margin:0 14rpx; border-radius:50%; background:#94a3b8; display:flex; align-items:center; justify-content:center; }
.is-user .avatar { background:#2563eb; }
.avatar text { color:#fff; font-size:23rpx; font-weight:900; }
.bubble-wrap { max-width:72%; min-width:0; }
.is-user .bubble-wrap { display:flex; flex-direction:column; align-items:flex-end; }
.message-meta { display:flex; gap:10rpx; margin-bottom:8rpx; }
.is-user .message-meta { justify-content:flex-end; }
.message-meta text { font-size:21rpx; color:#64748b; }
.bubble { display:inline-block; max-width:100%; padding:19rpx 23rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; }
.is-user .bubble { background:#2563eb; }
.message-content { display:block; font-size:27rpx; line-height:1.55; color:#334155; white-space:pre-wrap; word-break:break-word; }
.is-user .message-content { color:#fff; }
.widget-stack { width:100%; margin-top:12rpx; display:grid; gap:12rpx; }
.ai-widget-card { width:100%; min-width:0; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 8rpx 20rpx rgba(15,23,42,.04); box-sizing:border-box; display:grid; gap:12rpx; }
.ai-widget-card.widget-type-procurement-order-list,
.ai-widget-card.widget-type-outsource-order-list,
.ai-widget-card.widget-type-processor-task-board,
.ai-widget-card.widget-type-followup-status-result { padding:0; overflow:hidden; }
.ai-widget-head { min-width:0; display:flex; align-items:flex-start; gap:10rpx; }
.widget-type-procurement-order-list .ai-widget-head,
.widget-type-outsource-order-list .ai-widget-head,
.widget-type-processor-task-board .ai-widget-head,
.widget-type-followup-status-result .ai-widget-head { padding:14rpx; border-bottom:1rpx solid #e2e8f0; background:#f8fafc; }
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
.widget-type-procurement-order-list .ai-widget-section,
.widget-type-outsource-order-list .ai-widget-section,
.widget-type-processor-task-board .ai-widget-section,
.widget-type-followup-status-result .ai-widget-section { gap:0; }
.ai-widget-section-head { display:flex; align-items:baseline; justify-content:space-between; gap:12rpx; }
.widget-type-procurement-order-list .ai-widget-section-head,
.widget-type-outsource-order-list .ai-widget-section-head,
.widget-type-processor-task-board .ai-widget-section-head,
.widget-type-followup-status-result .ai-widget-section-head { padding:12rpx 14rpx; border-bottom:1rpx solid #e2e8f0; background:#fff; }
.ai-widget-section-head text:first-child { color:#0f172a; font-size:23rpx; line-height:1.35; font-weight:900; }
.ai-widget-section-head text:last-child { flex:0 0 auto; color:#64748b; font-size:20rpx; line-height:1.35; }
.ai-widget-table-scroll { width:100%; min-width:0; }
.ai-widget-table { min-width:100%; border:1rpx solid #e2e8f0; border-radius:10rpx; overflow:hidden; background:#fff; box-sizing:border-box; }
.widget-type-procurement-order-list .ai-widget-table,
.widget-type-outsource-order-list .ai-widget-table,
.widget-type-processor-task-board .ai-widget-table,
.widget-type-followup-status-result .ai-widget-table { width:720rpx !important; border:0; border-radius:0; }
.ai-widget-row { display:grid; min-height:58rpx; border-bottom:1rpx solid #e2e8f0; }
.ai-widget-row:last-child { border-bottom:0; }
.ai-widget-row text { min-width:0; padding:12rpx 10rpx; border-right:1rpx solid #e2e8f0; color:#334155; font-size:21rpx; line-height:1.4; word-break:break-word; }
.ai-widget-row text:last-child { border-right:0; }
.ai-widget-row-head { background:#f8fafc; }
.ai-widget-row-head text { color:#64748b; font-size:20rpx; font-weight:900; white-space:nowrap; }
.widget-type-procurement-order-list .ai-widget-row text,
.widget-type-outsource-order-list .ai-widget-row text,
.widget-type-processor-task-board .ai-widget-row text,
.widget-type-followup-status-result .ai-widget-row text { padding:14rpx 12rpx; font-size:22rpx; }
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
.interaction-option { width:100%; min-height:64rpx; margin:0; padding:10rpx 12rpx; border:1rpx solid #e2e8f0; border-radius:10rpx; background:#f8fafc; text-align:left; box-sizing:border-box; }
.interaction-option[disabled] { opacity:.72; }
.interaction-option text:first-child { display:block; color:#0f172a; font-size:22rpx; font-weight:900; }
.interaction-option text:last-child { display:block; margin-top:3rpx; color:#64748b; font-size:20rpx; line-height:1.4; }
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
.processor-composer-wrap { position:relative; flex:0 0 auto; padding:0 26rpx; border-top:1rpx solid #dbe4ef; background:#f8fafc; box-sizing:border-box; }
.composer-toolbar { height:58rpx; display:flex; align-items:center; justify-content:flex-start; }
.composer-tool-btn { width:auto; height:38rpx; min-height:38rpx; margin:0; padding:0 16rpx; border:1rpx solid #dbe4ef; border-radius:999rpx; background:#fff; color:#334155; font-size:22rpx; font-weight:800; display:flex; align-items:center; gap:8rpx; box-sizing:border-box; }
.processor-tool-popover { position:absolute; left:26rpx; bottom:58rpx; z-index:20; width:min(690rpx, calc(100vw - 52rpx)); max-height:70vh; padding:14rpx; border:1rpx solid #dbe4ef; border-radius:14rpx; background:#fff; box-shadow:0 22rpx 60rpx rgba(15,23,42,.18); box-sizing:border-box; overflow-y:auto; }
.processor-tool-head { height:42rpx; padding:0 4rpx 12rpx; border-bottom:1rpx solid #e2e8f0; display:flex; align-items:center; justify-content:space-between; box-sizing:border-box; }
.processor-tool-head text:first-child { color:#0f172a; font-size:23rpx; font-weight:900; }
.processor-tool-head text:last-child { color:#64748b; font-size:21rpx; }
.processor-tool-grid { display:grid; gap:10rpx; padding-top:12rpx; }
.processor-tool-section { padding-top:14rpx; }
.processor-tool-section > text { display:block; color:#64748b; font-size:22rpx; font-weight:900; }
.processor-tool-item { width:100%; min-height:84rpx; margin:0; padding:12rpx 14rpx; border:1rpx solid #dbe4ef; border-radius:10rpx; background:#f8fafc; display:flex; align-items:center; gap:12rpx; text-align:left; box-sizing:border-box; }
.processor-tool-icon { flex:0 0 48rpx; width:48rpx; height:48rpx; border-radius:10rpx; background:#e6f4ef; display:flex; align-items:center; justify-content:center; }
.processor-tool-item view:last-child { flex:1; min-width:0; display:grid; gap:4rpx; }
.processor-tool-item text:first-child { color:#0f172a; font-size:23rpx; line-height:1.3; font-weight:900; }
.processor-tool-item text:last-child { color:#64748b; font-size:20rpx; line-height:1.35; word-break:break-word; }
.input-bar { flex:0 0 auto; align-items:flex-end; gap:18rpx; padding:0 26rpx calc(20rpx + env(safe-area-inset-bottom)); border-top:0; background:#f8fafc; box-sizing:border-box; }
.textbox { flex:1; min-width:0; min-height:40px; max-height:220px; padding:10rpx 16rpx; border-radius:18rpx; background:#fff; box-sizing:border-box; overflow-y:auto; display:flex; flex-direction:column; align-items:stretch; }
.message-input { width:100%; height:24px; min-height:24px; padding:0; border:0; background:transparent; font-size:27rpx; line-height:24px; color:#0f172a; box-sizing:border-box; }
.message-input-placeholder { color:#94a3b8; font-size:27rpx; line-height:24px; }
.send-btn { flex:0 0 auto; width:132rpx; height:40px; min-height:40px; margin:0; padding:0; border:0; border-radius:16rpx; background:#2563eb; color:#fff; font-size:27rpx; font-weight:900; display:flex; align-items:center; justify-content:center; }
.send-btn[disabled] { background:#e5e7eb; color:#94a3b8; opacity:1; }
.head-actions { display:flex; align-items:center; gap:10rpx; }
.session-drawer { width:560rpx; max-width:82vw; height:calc(100vh - var(--window-top, 0px) - var(--window-bottom, 0px)); padding:24rpx 20rpx calc(24rpx + env(safe-area-inset-bottom)); background:#f8fafc; box-sizing:border-box; display:flex; flex-direction:column; }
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
.order-center input { height:66rpx; margin-bottom:12rpx; padding:0 16rpx; border:2rpx solid #dbe4ef; border-radius:12rpx; background:#f8fafc; font-size:23rpx; }
button::after { border:0; }
.back-btn {
  position: fixed;
  left: 16rpx;
  top: 16rpx;
  z-index: 1000;
  width: 58rpx;
  height: 58rpx;
  min-width: 58rpx;
  min-height: 58rpx;
  margin: 0;
  padding: 0;
  border: 1rpx solid #dbe4ef;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 6rpx 18rpx rgba(15, 23, 42, .12);
  display: flex;
  align-items: center;
  justify-content: center;
  line-height: 1;
  box-sizing: border-box;
  overflow: visible;
  -webkit-appearance: none;
  appearance: none;
}
.back-btn::after {
  border: 0;
}
.back-btn :deep(uni-icons) {
  display: block;
  line-height: 1;
}
</style>
